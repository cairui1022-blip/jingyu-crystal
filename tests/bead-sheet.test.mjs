import assert from "node:assert/strict";
import test from "node:test";

import { fixture } from "./fixture.mjs";

const sheet = (name, rows) => ({ name, rows });
const DIY_PROFILE = "水晶档案";
const DIY_BEAD = "珠子SKU";
const DIY_CORD = "线材";
const ACCESSORY = "配件列表";

test("diy export round-trips through parse without issues", () => {
  const f = fixture();
  try {
    const sheetLib = f.load("lib/bead-sheet");
    const data = sheetLib.buildDiyData(f.content);
    const parsed = sheetLib.parseDiy(data, f.content);
    assert.equal(parsed.issues.length, 0);
    assert.equal(parsed.profiles.length, f.content.diy.crystalProfiles.length);
    assert.equal(parsed.beads.length, f.content.diy.beads.length);
    assert.equal(parsed.cords.length, f.content.diy.cords.length);
    assert.equal(JSON.stringify(parsed.present), JSON.stringify({ profiles: true, beads: true, cords: true }));
  } finally { f.close(); }
});

test("diy and accessory templates parse cleanly", () => {
  const f = fixture();
  try {
    const sheetLib = f.load("lib/bead-sheet");
    const diy = sheetLib.parseDiy(sheetLib.buildDiyTemplate(), f.content);
    assert.equal(diy.issues.length, 0);
    assert.equal(diy.profiles.length, 2);
    assert.equal(diy.beads.length, 3);
    assert.equal(diy.cords.length, 2);
    const accessory = sheetLib.parseAccessory(sheetLib.buildAccessoryTemplate());
    assert.equal(accessory.issues.length, 0);
    assert.equal(accessory.items.length, 2);
  } finally { f.close(); }
});

test("parseDiy reports validation issues and drops bad rows", () => {
  const f = fixture();
  try {
    const sheetLib = f.load("lib/bead-sheet");
    const data = { sheets: [
      sheet(DIY_PROFILE, [
        { 水晶名称: "绿发晶", 档案ID: "", 色泽: "绿色发丝", 通透度: "透明", 质感: "丝绢光泽", 适合风格: "简约治愈", 对应偏好: "财运", 象征寓意: "生机" },
        { 水晶名称: "绿发晶", 档案ID: "", 色泽: "绿色发丝", 通透度: "透明", 质感: "丝绢光泽", 适合风格: "简约治愈", 对应偏好: "财运", 象征寓意: "生机" },
      ]),
      sheet(DIY_BEAD, [
        { 水晶名称: "绿发晶", 规格: "8mm", 价格: "10", 图片: "" },
        { 水晶名称: "绿发晶", 规格: "abc", 价格: "10", 图片: "" },
        { 水晶名称: "绿发晶", 规格: "10mm", 价格: "-1", 图片: "" },
        { 水晶名称: "绿发晶", 规格: "8mm", 价格: "10", 图片: "" },
        { 水晶名称: "不存在晶", 规格: "8mm", 价格: "10", 图片: "" },
      ]),
    ] };
    const parsed = sheetLib.parseDiy(data, f.content);
    assert.equal(parsed.profiles.length, 1);
    assert.equal(parsed.beads.length, 1);
    assert.equal(parsed.beads[0].size, "8mm");
    assert.ok(parsed.issues.length >= 5);
    assert.ok(parsed.issues.some(issue => issue.sheet === DIY_PROFILE && issue.row === 2));
    assert.ok(parsed.issues.some(issue => issue.sheet === DIY_BEAD && issue.message.includes("规格")));
    assert.ok(parsed.issues.some(issue => issue.message.includes("重复")));
    assert.ok(parsed.issues.some(issue => issue.message.includes("不存在")));
  } finally { f.close(); }
});

test("mergeDiy add mode appends only new rows and links crystalId", () => {
  const f = fixture();
  try {
    const sheetLib = f.load("lib/bead-sheet");
    const data = { sheets: [
      sheet(DIY_PROFILE, [{ 水晶名称: "绿发晶", 档案ID: "green-rutile", 色泽: "绿色发丝", 通透度: "透明", 质感: "丝绢光泽", 适合风格: "简约治愈", 对应偏好: "财运", 象征寓意: "生机" }]),
      sheet(DIY_BEAD, [
        { 水晶名称: "绿发晶", 规格: "8", 价格: "10", 图片: "" },
        { 水晶名称: "绿发晶", 规格: "10mm", 价格: "16", 图片: "" },
        { 水晶名称: "紫水晶", 规格: "12mm", 价格: "99", 图片: "" },
      ]),
      sheet(DIY_CORD, [{ 名称: "黑色皮绳", 价格: "10", 说明: "复古", 颜色: "#222222", 线条样式: "实线" }]),
    ] };
    const parsed = sheetLib.parseDiy(data, f.content);
    assert.equal(parsed.issues.length, 0);
    const next = sheetLib.mergeDiy(f.content, parsed, "add");
    assert.equal(next.diy.crystalProfiles.length, f.content.diy.crystalProfiles.length + 1);
    assert.equal(next.diy.beads.length, f.content.diy.beads.length + 2);
    assert.equal(next.diy.cords.length, f.content.diy.cords.length + 1);
    const added = next.diy.beads.filter(bead => bead.colorGroup === "绿发晶");
    assert.equal(added.length, 2);
    assert.equal(added[0].size, "8mm");
    assert.equal(added[0].crystalId, "green-rutile");
    assert.ok(next.diy.beads.some(bead => bead.title === "紫水晶" && bead.size === "12mm" && bead.price === 16));
    assert.ok(!next.diy.beads.some(bead => bead.title === "紫水晶" && bead.size === "12mm" && bead.price === 99));
  } finally { f.close(); }
});

test("mergeDiy replace mode replaces present sheets and keeps absent ones", () => {
  const f = fixture();
  try {
    const sheetLib = f.load("lib/bead-sheet");
    const data = { sheets: [
      sheet(DIY_PROFILE, [{ 水晶名称: "绿发晶", 档案ID: "", 色泽: "绿色发丝", 通透度: "透明", 质感: "丝绢光泽", 适合风格: "简约治愈", 对应偏好: "财运", 象征寓意: "生机" }]),
      sheet(DIY_BEAD, [{ 水晶名称: "绿发晶", 规格: "8mm", 价格: "10", 图片: "" }]),
    ] };
    const parsed = sheetLib.parseDiy(data, f.content);
    const next = sheetLib.mergeDiy(f.content, parsed, "replace");
    assert.equal(next.diy.crystalProfiles.length, 1);
    assert.equal(next.diy.crystalProfiles[0].id, "绿发晶");
    assert.equal(next.diy.beads.length, 1);
    assert.equal(next.diy.beads[0].crystalId, "绿发晶");
    assert.deepEqual(next.diy.cords, f.content.diy.cords);
  } finally { f.close(); }
});

test("accessory merge add appends per kind and replace rebuilds groups", () => {
  const f = fixture();
  try {
    const sheetLib = f.load("lib/bead-sheet");
    const data = { sheets: [
      sheet(ACCESSORY, [
        { 类别: "扣头", 名称: "银扣头", 价格: "8", 说明: "", 图片: "" },
        { 类别: "包装", 名称: "绒布袋", 价格: "6", 说明: "", 图片: "" },
      ]),
    ] };
    const parsed = sheetLib.parseAccessory(data);
    assert.equal(parsed.issues.length, 0);
    const before = f.content.accessories.groups.length;
    const added = sheetLib.mergeAccessory(f.content, parsed, "add");
    assert.equal(added.accessories.groups.length, before + 1);
    assert.ok(added.accessories.groups.find(group => group.kind === "clasp").items.some(item => item.title === "银扣头"));
    assert.ok(added.accessories.groups.find(group => group.kind === "package").items.some(item => item.title === "绒布袋"));
    const replaced = sheetLib.mergeAccessory(f.content, parsed, "replace");
    assert.equal(JSON.stringify(replaced.accessories.groups.map(group => group.kind)), JSON.stringify(["clasp", "package"]));
    assert.equal(replaced.accessories.groups[0].title, f.content.accessories.groups.find(group => group.kind === "clasp").title);
    assert.equal(replaced.accessories.groups[1].title, "包装");
  } finally { f.close(); }
});

test("matchImages pairs rows with zip file names and lists extras", () => {
  const f = fixture();
  try {
    const sheetLib = f.load("lib/bead-sheet");
    const keys = [sheetLib.beadImageKey("紫水晶", "8mm"), sheetLib.beadImageKey("粉晶", "8mm")];
    const result = sheetLib.matchImages(keys, ["extra", "粉晶-8mm", "紫水晶-8mm"]);
    assert.equal(JSON.stringify(result.matched), JSON.stringify([{ index: 0, file: "紫水晶-8mm" }, { index: 1, file: "粉晶-8mm" }]));
    assert.equal(JSON.stringify(result.unmatchedFiles), JSON.stringify(["extra"]));
  } finally { f.close(); }
});

test("uploaded images override exported URLs and absent profile sheet preserves links", () => {
  const f = fixture();
  try {
    const lib = f.load("lib/bead-sheet");
    const bead = f.content.diy.beads[0];
    const parsed = lib.parseDiy({ sheets: [sheet(DIY_BEAD, [{ 水晶名称: bead.colorGroup || bead.title, 规格: bead.size, 价格: "10", 图片: "/old.png" }])] }, f.content);
    const next = lib.mergeDiy(f.content, parsed, "replace", ["/api/media/new.png"]);
    assert.equal(next.diy.beads[0].image, "/api/media/new.png");
    assert.equal(next.diy.beads[0].crystalId, f.content.diy.crystalProfiles.find(p => p.name === (bead.colorGroup || bead.title)).id);
    const accessory = lib.parseAccessory({ sheets: [sheet(ACCESSORY, [{ 类别: "扣头", 名称: "新扣头", 价格: "1", 图片: "/old.png" }])] });
    assert.equal(lib.mergeAccessory(f.content, accessory, "replace", ["/new.png"]).accessories.groups[0].items[0].image, "/new.png");
    assert.equal(lib.mergeAccessory(f.content, accessory, "add", ["/new.png"]).accessories.groups.find(g => g.kind === "clasp").items.find(i => i.title === "新扣头").image, "/new.png");
  } finally { f.close(); }
});

test("path matching takes precedence and ambiguous legacy accessory names are not reused", () => {
  const f = fixture();
  try {
    const lib = f.load("lib/bead-sheet");
    const files = ["images/custom.png", "紫水晶-8mm.png", "扣头-银件.png", "隔珠-银件.webp", "银件.png"];
    const result = lib.matchImagePaths([
      { image: "images/custom.png", key: "紫水晶-8mm" },
      { image: "", key: "扣头-银件", legacyKey: "银件" },
      { image: "", key: "隔珠-银件", legacyKey: "银件" },
    ], files);
    assert.equal(result.matched.map(i => i.file).join(","), "images/custom.png,扣头-银件.png,隔珠-银件.webp");
    assert.equal(lib.matchImagePaths([{ image: "", key: "扣头-x", legacyKey: "x" }, { image: "", key: "隔珠-x", legacyKey: "x" }], ["x.png"]).matched.length, 0);
    assert.throws(() => lib.matchImagePaths([{ image: "missing.png", key: "x" }], []), /未在 ZIP/);
    assert.throws(() => lib.matchImagePaths([{ image: "", key: "x" }], ["a/x.png", "b/x.png"]), /同名/);
    assert.equal(lib.matchImagePaths([{ image: "images/a.png", key: "a" }], ["folder/images/a.png"], "folder/data.xlsx").matched[0].file, "folder/images/a.png");
    assert.equal(lib.safeImageName('../a/b:*?'), "-a-b---");
    assert.equal(lib.buildDiyTemplate().sheets.length, 4);
  } finally { f.close(); }
});
