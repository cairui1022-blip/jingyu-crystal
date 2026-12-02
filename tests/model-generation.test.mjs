import assert from "node:assert/strict";
import test from "node:test";

import { fixture } from "./fixture.mjs";

test("公历出生信息服务器验证、明确opt-in且缺时辰不编时柱", async () => {
  const f = fixture();
  try {
    for (const birth of [{ birthDate: "2023-02-29" }, { birthDate: "1899-12-31" }, { birthDate: "2999-01-01" }, { cultureEnabled: true }, { birthDate: "2000-01-01", birthHour: 24 }, { birthDate: "2000-01-01", birthHour: "0" }]) {
      assert.equal((await f.generate.POST(f.request("/api/ai/generate", { ...f.preferences, ...birth }))).status, 400);
    }
    const disabled = f.provider.validateAnswers({ ...f.preferences, birthDate: "2000-01-01", birthHour: 0, cultureEnabled: false }, f.content);
    assert.equal(disabled.birthDate, undefined);
    const answers = f.provider.validateAnswers({ ...f.preferences, birthDate: "2000-01-01", cultureEnabled: true }, f.content);
    const response = await f.generate.POST(f.request("/api/ai/generate", answers));
    assert.equal(response.status, 200);
    const { plan } = await response.json();
    assert.equal(plan.cultureReading.calendar.yearPillar, "己卯");
    assert.equal(plan.cultureReading.calendar.monthPillar, "丙子");
    assert.equal(plan.cultureReading.calendar.dayPillar, "戊午");
    assert.equal(plan.cultureReading.calendar.hourPillar, undefined);
    assert.equal(plan.cultureReading.calendar.timeKnown, false);
    assert.equal(plan.cultureReading.themes.length, 3);
    assert.match(plan.cultureReading.disclaimer, /不是科学预测/);
    const known = f.load("lib/culture").cultureCalendar({ ...answers, birthHour: 0 });
    assert.equal(known.hourPillar, "壬子");
    const prompt = f.provider.buildPlanMessages(answers, f.content, "");
    assert.match(prompt[0].content, /不補|不补未知时柱/); assert.match(prompt[0].content, /非确定/);
    assert.doesNotMatch(prompt[1].content, /2000-01-01|birthDate/);
    await assert.rejects(f.provider.validatePlan(f.plan, f.content, answers), error => error.status === 502);
    await assert.rejects(f.provider.validatePlan({ ...f.plan, cultureReading: plan.cultureReading }, f.content, f.preferences), error => error.status === 502);
    const invalid = structuredClone(plan.cultureReading); invalid.themes[0].month = "1900-01";
    await assert.rejects(f.provider.validatePlan({ ...f.plan, cultureReading: invalid }, f.content, answers), error => error.status === 502);
  } finally { f.close(); }
});

test("文化解读注入服务端五行分析，主珠硬约束喜用/调候并拒绝忌神主珠", async () => {
  const f = fixture();
  try {
    const answers = f.provider.validateAnswers({ ...f.preferences, birthDate: "2000-01-01", cultureEnabled: true }, f.content);
    const prompt = f.provider.buildPlanMessages(answers, f.content, "");
    const input = JSON.parse(prompt[1].content);
    assert.ok(input.traditionalCulture.bazi, "提示词应包含服务端五行分析");
    assert.equal(input.traditionalCulture.bazi.favorable.join(","), "金,水,木");
    assert.ok(input.traditionalCulture.recommendedBeads.primary.includes(4), "白水晶应属喜用主色桶");
    assert.ok(input.traditionalCulture.recommendedBeads.avoid.includes(7), "黄水晶应属忌神桶");
    assert.match(prompt[0].content, /数量最多的主珠必须从 primary 中选/);
    assert.match(prompt[0].content, /avoid 不得作为主珠/);
    const months = f.load("lib/culture").cultureMonths();
    const cultureReading = { summary: "呼应喜用金水木方向的搭配解读。", themes: months.map(month => ({ month, theme: "整理节奏", suggestion: "以水晶色泽作为审美提醒。" })) };
    const plan = await f.provider.validatePlan({ ...f.plan, cultureReading }, f.content, answers);
    assert.ok(plan.cultureReading.bazi, "cultureReading 应带服务端五行分析");
    assert.equal(plan.cultureReading.bazi.dayMaster.stem, "戊");
    assert.equal(plan.cultureReading.bazi.strength.level, "身旺");
    assert.deepEqual([...plan.cultureReading.bazi.conflicts].map(item => item.element), ["火"]);
    const avoidMain = Array.from({ length: 16 }, () => 7);
    await assert.rejects(f.provider.validatePlan({ ...f.plan, beads: avoidMain, parts: [], partPositions: [], beadReasons: [{ beadId: 7, reason: "忌神主珠" }], cultureReading }, f.content, answers), error => error.status === 502);
    const offSet = Array.from({ length: 16 }, (_, index) => index % 2 ? 8 : 7);
    await assert.rejects(f.provider.validatePlan({ ...f.plan, beads: offSet, parts: [], partPositions: [], beadReasons: [{ beadId: 7, reason: "忌神主珠" }, { beadId: 8, reason: "忌神辅珠" }], cultureReading }, f.content, answers), error => error.status === 502);
    const fireEarth = structuredClone(f.content);
    fireEarth.diy.beads = fireEarth.diy.beads.filter(bead => ["紫水晶", "黄水晶"].includes(bead.colorGroup));
    const fallback = await f.provider.validatePlan({ ...f.plan, beads: Array.from({ length: 16 }, () => 0), parts: [], partPositions: [], beadReasons: [{ beadId: 0, reason: "库缺喜用色系，回退偏好" }], cultureReading }, fireEarth, answers);
    assert.ok(fallback.cultureReading.bazi, "primary 为空时回退偏好不校验主珠");
  } finally { f.close(); }
});

test("settings require editor identity, hide keys and preserve an unchanged key", async () => {
  const f = fixture();
  try {
    const denied = await f.settings.GET(new Request(`${f.platform}/api/admin/model`, { headers: { "oai-authenticated-user-email": "viewer@example.com" } }));
    assert.equal(denied.status, 401);
    const saved = await f.save(); assert.equal(saved.status, 200);
    assert.doesNotMatch(await saved.text(), /fixture-key|"apiKey"/);
    assert.equal((await f.save({ apiKey: "" })).status, 200);
    const response = await f.generate.POST(f.request("/api/ai/generate", f.preferences));
    assert.equal(response.status, 200); assert.equal(f.upstream.calls[0].authenticated, true);
    const view = await f.settings.GET(new Request(`${f.platform}/api/admin/model`, { headers: { "oai-authenticated-user-email": "editor@example.com" } }));
    const body = await view.json(); assert.equal(body.hasApiKey, true); assert.equal(body.apiKey, undefined);
  } finally { f.close(); }
});

test("generation passes preferences and current catalog, returns validated server prices", async () => {
  const f = fixture();
  try {
    await f.save();
    const response = await f.generate.POST(f.request("/api/ai/generate", f.preferences));
    assert.equal(response.status, 200);
    const { plan } = await response.json();
    assert.equal(plan.wristSize, 17); assert.ok(plan.beads.length >= 8 && plan.beads.length <= 60);
    const { braceletFit } = f.load("lib/bracelet-fit");
    const fitCatalog = f.catalog.previewCatalog(f.content);
    assert.ok(Math.abs(braceletFit(plan.beads, plan.parts, fitCatalog) - 17.5) <= 0.65, "估算内围应接近目标手围+0.5");
    const partItems = f.load("lib/catalog").accessoryCatalog(f.content);
    assert.equal(plan.total, Math.round((plan.beads.reduce((sum, id) => sum + f.content.diy.beads[id].price, 0) + plan.parts.reduce((sum, id) => sum + partItems[id - 1].price, 0) + f.content.diy.cords[plan.cord].price) * 100) / 100);
    const body = f.upstream.calls[0].body;
    assert.equal(body.model, f.config.model); assert.equal(body.response_format.type, "json_object");
    const input = JSON.parse(body.messages[1].content);
    assert.equal(input.preferences.wristSize, 17); assert.equal(input.catalog.beads[0].price, 8);
    assert.equal(input.catalog.beads[0].crystal.appearance,f.content.diy.crystalProfiles[0].appearance);
    assert.equal(plan.beadDetails.length,2);assert.equal(plan.beadDetails[0].count,plan.beads.filter(id=>id===0).length);assert.equal(plan.beadDetails[0].image,f.content.diy.beads[0].image);
    assert.equal(plan.catalogVersion,await f.catalog.catalogVersion(f.content));assert.equal(Object.keys(plan.catalog.beads).length,2);
    assert.equal(input.catalog.parts.some(part => part.group === "package"), false);
  } finally { f.close(); }
});

test("disabled service falls back to a local plan; invalid preferences never call provider", async () => {
  const f = fixture();
  try {
    await f.save({ enabled: false });
    const fallback = await f.generate.POST(f.request("/api/ai/generate", f.preferences));
    assert.equal(fallback.status, 200);
    const { plan } = await fallback.json();
    assert.equal(plan.wristSize, 17);
    assert.ok(plan.beads.length >= 8 && plan.beads.length <= 20);
    assert.ok(plan.total > 0);
    assert.equal(f.upstream.calls.length, 0);
    await f.save();
    assert.equal((await f.generate.POST(f.request("/api/ai/generate", { ...f.preferences, energies: [] }))).status, 400);
    assert.equal((await f.generate.POST(f.request("/api/ai/generate", { ...f.preferences, wristSize: 100 }))).status, 400);
    assert.equal(f.upstream.calls.length, 0);
  } finally { f.close(); }
});

test("rejects invalid model results and handles upstream authentication failure", async () => {
  const f = fixture();
  try {
    await f.save(); f.upstream.response = { ...f.plan, beads: [999], total: 1 };
    assert.equal((await f.generate.POST(f.request("/api/ai/generate", f.preferences))).status, 502);
    f.upstream.status = 401;
    const response = await f.generate.POST(f.request("/api/ai/generate", f.preferences));
    assert.equal(response.status, 502); assert.match((await response.json()).error, /认证失败/);
  } finally { f.close(); }
});

test("enforces same-origin writes, official API URLs and key clearing", async () => {
  const f = fixture();
  try {
    assert.equal((await f.save({ baseUrl: "http://127.0.0.1:8080" })).status, 400);
    assert.equal((await f.save({ baseUrl: "invalid" })).status, 400);
    assert.equal((await f.save({ temperature: -1 })).status, 400);
    const crossSite = await f.settings.PUT(new Request(`${f.platform}/api/admin/model`, { method: "PUT", headers: { Origin: "https://evil.example", "oai-authenticated-user-email": "editor@example.com" }, body: "{}" }));
    assert.equal(crossSite.status, 403);
    await f.save(); assert.equal((await f.save({ apiKey: "", clearApiKey: true })).status, 400);
    assert.equal((await f.save({ apiKey: "", clearApiKey: true, enabled: false })).status, 200);
  } finally { f.close(); }
});

test("limits anonymous generation requests before exceeding provider budget", async () => {
  const f = fixture();
  try {
    await f.save();
    for (let i = 0; i < 5; i++) assert.equal((await f.generate.POST(f.request("/api/ai/generate", f.preferences))).status, 200);
    assert.equal((await f.generate.POST(f.request("/api/ai/generate", f.preferences))).status, 429);
    assert.equal(f.upstream.calls.length, 5);
  } finally { f.close(); }
});

test("provider timeout returns an actionable error", async () => {
  const f = fixture();
  try {
    const fetcher = (_url, { signal }) => new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true }));
    await assert.rejects(f.provider.callDeepSeek({ ...f.config, timeoutSeconds: 0.01 }, "fixture-key", [], fetcher), error => error.status === 504);
  } finally { f.close(); }
});


test("connection test validates the current draft without saving it", async () => {
  const f = fixture();
  try {
    f.upstream.response = { ok: true };
    const response = await f.connectionTest.POST(f.platformRequest("/api/admin/model/test", { ...f.config, apiKey: "fixture-key", model: "deepseek-v4-pro" }, { "oai-authenticated-user-email": "editor@example.com" }));
    assert.equal(response.status, 200);
    assert.equal(f.upstream.calls[0].body.model, "deepseek-v4-pro");
    assert.equal(f.upstream.calls[0].body.max_tokens, 512);
    const view = await f.settings.GET(new Request(`${f.platform}/api/admin/model`, { headers: { "oai-authenticated-user-email": "editor@example.com" } }));
    const config = await view.json();
    assert.equal(config.hasApiKey, false); assert.equal(config.model, f.config.model);
  } finally { f.close(); }
});


test("rejects missing, duplicate and unrelated bead reasons",async()=>{
 const f=fixture();try{
  for(const beadReasons of [[],[{beadId:0,reason:"主珠"},{beadId:0,reason:"重复"}],[{beadId:0,reason:"主珠"},{beadId:1,reason:"未入选"}],[{beadId:0,reason:"主珠"},{beadId:4,reason:""}]])
   await assert.rejects(f.provider.validatePlan({...f.plan,beadReasons},f.content,f.preferences),error=>error.status===502);
   const result=await f.provider.validatePlan({...f.plan,image:"https://invalid.example/product.png",total:1},f.content,f.preferences);
   const partItems=f.load("lib/catalog").accessoryCatalog(f.content);
   assert.equal(result.total,Math.round((result.beads.reduce((sum,id)=>sum+f.content.diy.beads[id].price,0)+result.parts.reduce((sum,id)=>sum+partItems[id-1].price,0)+f.content.diy.cords[result.cord].price)*100)/100);
   assert.equal(result.beadDetails[0].image,f.content.diy.beads[0].image);
 }finally{f.close();}
});

test("old catalog gains profiles and clean builtins while preserving custom data",async()=>{
 const f=fixture();try{
  const old=structuredClone(f.load("lib/site-content").DEFAULT_CONTENT);delete old.diy.crystalProfiles;
  old.diy.beads[1]={...old.diy.beads[1],image:"/api/media/custom-photo",price:42};
  old.accessories.groups[0].items[0].image="/api/media/custom-clasp";
  const result=f.catalog.normalizeSiteContent(old);
   assert.equal(result.diy.crystalProfiles.length,f.load("lib/site-content").DEFAULT_CRYSTAL_PROFILES.length);assert.match(result.diy.beads[0].image,/^\/assets\//);
  assert.equal(result.diy.beads[1].image,"/api/media/custom-photo");assert.equal(result.diy.beads[1].price,42);
  assert.equal(result.accessories.groups[0].items[0].image,"/api/media/custom-clasp");
  assert.equal(result.diy.beads[1].crystalId,"amethyst");assert.equal(result.diy.beads[1].renderSpec.widthMm,10);
  const version=await f.catalog.catalogVersion(result);
  assert.equal(await f.catalog.catalogVersion(f.catalog.normalizeSiteContent(result)),version);
  const changed=structuredClone(result);changed.diy.beads.reverse();assert.notEqual(await f.catalog.catalogVersion(changed),version);
  const plan=await f.provider.validatePlan(f.plan,result,f.preferences);result.diy.beads[0].image="/api/media/new";
  assert.notEqual(plan.catalog.beads[0].image,result.diy.beads[0].image);
 }finally{f.close();}
});

test("invalid profile references and render geometry are rejected before saving",()=>{
 const f=fixture();try{
  const catalog=structuredClone(f.content);catalog.diy.beads[0].crystalId="missing";
  assert.throws(()=>f.catalog.validateProductContent(catalog),/档案不存在/);
  catalog.diy.beads[0].crystalId="amethyst";catalog.diy.beads[0].renderSpec.bounds.width=0;
  assert.throws(()=>f.catalog.validateProductContent(catalog),/主体边界/);
 }finally{f.close();}
});

test("topdown layout preserves bead ratios, embeds hardware, anchors charms and excludes packaging",()=>{
 const f=fixture();try{
   const layout=f.load("lib/bracelet-layout").braceletLayout;
   const packaged=f.catalog.normalizeSiteContent({...f.content,accessories:{...f.content.accessories,groups:[...f.content.accessories.groups,{title:"包装",kind:"package",items:[{title:"礼盒",price:10,image:""}]}]}});
    const catalog=f.catalog.previewCatalog(packaged);
    const beads=[0,3,4,9,11,1,0,3,4,9,11,1];
    const byKind=kind=>Object.entries(catalog.parts).find(([,p])=>p.kind===kind)?.[0];
    const parts=[byKind("spacer"),byKind("spacer"),byKind("metal"),byKind("clasp"),byKind("pendant"),byKind("extension"),byKind("package")].filter(id=>id!==undefined);
    const partPositions=parts.map((_,index)=>index%beads.length);
    const threaded=new Set(["clasp","spacer","metal"]);
    const threadedCount=parts.filter(id=>threaded.has(catalog.parts[id].kind)).length;
    const externalCount=parts.filter(id=>!threaded.has(catalog.parts[id].kind)&&catalog.parts[id].kind!=="package").length;
    const scene=layout(beads,parts,partPositions,catalog);
   assert.equal(scene.pieces.length,beads.length+threadedCount+externalCount);assert.equal(scene.packages,1);assert.equal(scene.links.length,externalCount);
  const small=scene.pieces.find(piece=>piece.type==="bead"&&piece.id===0),large=scene.pieces.find(piece=>piece.type==="bead"&&piece.id===3);
  assert.ok(Math.abs(large.width/small.width-14/8)<1e-10);
  for(const piece of scene.pieces){assert.ok(piece.x>0&&piece.x<100&&piece.y>0&&piece.y<100);assert.ok(Number.isFinite(piece.angle));}
  const pendant=scene.pieces.find(piece=>piece.kind==="pendant");assert.ok(Math.hypot(pendant.x-scene.centerX,pendant.y-scene.centerY)>scene.radius);
  for(const size of [0,1,2])assert.ok(Number.isFinite(layout(beads.slice(0,size),[],[],catalog).radius));
 }finally{f.close();}
});

test("adding the first beads keeps a stable scale and leaves room on the cord",()=>{
 const f=fixture();try{
  const layout=f.load("lib/bracelet-layout").braceletLayout;
  const catalog=f.catalog.previewCatalog(f.content);
  const first=layout([0],[],[],catalog),next=layout([0,0],[],[],catalog),mixed=layout([0,3,4],[],[],catalog);
  assert.ok(first.pieces[0].width<=8);
  assert.equal(first.pieces[0].width,next.pieces[0].width);
  assert.equal(first.pieces[0].width,mixed.pieces[0].width);
  assert.ok(Math.hypot(next.pieces[0].x-next.pieces[1].x,next.pieces[0].y-next.pieces[1].y)>next.pieces[0].width);
  assert.ok(mixed.pieces.find(piece=>piece.id===3).width<=14+1e-8);
 }finally{f.close();}
});


test("content JSON saves crystal profiles and render calibration without schema changes",async()=>{
 const f=fixture();try{
  const route=f.load("app/api/content/route");const draft=structuredClone(f.content);draft.diy.crystalProfiles[0].appearance="紫色层次与自然絮状纹理";draft.accessories.groups[2].items[0].renderSpec.anchorX=.45;
  const saved=await route.PUT(new Request("http://localhost/api/content",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(draft)}));assert.equal(saved.status,200);
  const restored=await (await route.GET()).json();assert.equal(restored.diy.crystalProfiles[0].appearance,draft.diy.crystalProfiles[0].appearance);assert.equal(restored.accessories.groups[2].items[0].renderSpec.anchorX,.45);
  const request=f.provider.buildPlanMessages(f.preferences,restored,"");assert.equal(JSON.parse(request[1].content).catalog.beads[0].crystal.appearance,draft.diy.crystalProfiles[0].appearance);
  const custom=f.catalog.normalizeSiteContent({...draft,diy:{...draft.diy,beads:[{...draft.diy.beads[0],renderImage:"/api/media/custom",renderSpec:undefined}]}});
  assert.equal(custom.diy.beads[0].renderImage,"/api/media/custom");assert.equal(custom.diy.beads[0].renderSpec.bounds.width,1);
 }finally{f.close();}
});
