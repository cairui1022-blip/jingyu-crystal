"use client";

import { useEffect, useMemo, useState } from "react";
import { DEFAULT_CONTENT, type SiteContent } from "@/app/content";
import { normalizeSiteContent } from "@/lib/catalog";
import type { CrystalProfile } from "@/lib/product-types";
import { ModelSettingsPanel } from "./model-settings";
import { OrdersPanel } from "./orders";
import { AccessoryManager } from "./accessory-manager";
import { BeadManager } from "./bead-manager";
import type { JsonValue, Path } from "@/lib/bead-sheet";
import { IMAGE_GUIDELINES, imageKindForPath, imageDimensionAdvice, inspectImageDimensions, MAX_IMAGE_BYTES } from "@/lib/image-guidelines";
import { uploadImage } from "./sheet-io";
import { UiIcon, type IconName } from "../ui-icon";

const moduleNames: Record<keyof SiteContent, string> = {
  brand: "品牌信息", home: "首页运营", quiz: "AI 测评", result: "AI 结果页",
  recommendations: "推荐方案", diy: "DIY 商品库", accessories: "配件商品库",
  checkout: "订单与礼盒", newcomer: "新人福利", navigation: "导航名称",
};

const labels: Record<string, string> = {
  name: "品牌名称", englishName: "英文名称", logo: "品牌 Logo", heroTitle: "主标题", heroSubtitle: "副标题",
  heroImage: "主视觉图片", heroButton: "主按钮文字", features: "快捷功能", hotTitle: "推荐区标题",
  hotProducts: "热门商品", title: "名称 / 标题",
  subtitle: "副标题 / 说明", image: "图片", price: "价格", tag: "标签 / 动作", energies: "能量方向",
  styles: "风格选项", colors: "颜色选项", wristSizes: "手围选项", submitText: "提交按钮文字",
  heading: "页面标题", planTitle: "方案名称", explanation: "方案解读", braceletImage: "手串主图",
  description: "方案描述", items: "项目列表", emptyHint: "空绳提示", beads: "珠子商品",
  cords: "线材商品", size: "规格", colorGroup: "分类", color: "颜色", style: "线条样式",
  groups: "配件分组", productionNote: "制作说明", couponText: "优惠券提示", paymentButton: "支付按钮",
  crystalProfiles: "水晶特色档案", crystalId: "关联水晶档案", id: "档案 ID", appearance: "色泽特色", transparency: "通透度", texture: "质感", origin: "产地", symbolism: "象征寓意（文化表达）", preferences: "对应偏好", renderImage: "俯拍透明 PNG", renderSpec: "俯拍展示校准", widthMm: "主体宽度（mm）", heightMm: "主体高度（mm）", spanMm: "环线占位长度（mm）", bounds: "主体边界（0–1）", x: "左边界", y: "上边界", width: "边界宽度", height: "边界高度", anchorX: "连接点横坐标（0–1）", anchorY: "连接点纵坐标（0–1）", rotation: "基础朝向（角度）", kind: "配件类别",
  gifts: "礼盒商品", coupons: "减免券", home: "首页", diy: "DIY", inspiration: "灵感", cart: "购物车", mine: "我的",
};

function setAt(root: JsonValue, path: Path, next: JsonValue): JsonValue {
  if (!path.length) return next;
  const [head, ...tail] = path;
  if (Array.isArray(root)) return root.map((value, index) => index === head ? setAt(value, tail, next) : value);
  return { ...(root as Record<string, JsonValue>), [head]: setAt((root as Record<string, JsonValue>)[head], tail, next) };
}

function ImageAdvice({ source, path }: { source: string; path: Path }) {
  const [measurement, setMeasurement] = useState({ source: "", kind: "", advice: "" });
  const kind = imageKindForPath(path);
  useEffect(() => {
    if (!source) return;
    const image = new Image();
    image.onload = () => setMeasurement({ source, kind, advice: imageDimensionAdvice(kind, image.naturalWidth, image.naturalHeight) });
    image.onerror = () => setMeasurement({ source, kind, advice: "暂无法读取实际尺寸" });
    image.src = source;
    return () => { image.onload = null; image.onerror = null; };
  }, [source, kind]);
  const actual = measurement.source === source && measurement.kind === kind ? measurement.advice : "";
  return <small className="image-guideline">{IMAGE_GUIDELINES[kind]}{actual && <span className="image-actual">{actual}</span>}</small>;
}

function EditorField({ name, value, path, update, upload, busy, profiles }: { profiles:CrystalProfile[]; name: string; value: JsonValue; path: Path; update: (path: Path, value: JsonValue) => void; upload: (path: Path, file: File) => void; busy: string }) {
  if (path.length === 2 && path[0] === "home" && ["community", "communityTitle"].includes(name)) return null;
  const imageField = /image|logo/i.test(name);
  const profileField=path.includes("crystalProfiles");
  const label=name==="name"&&profileField?"水晶名称":labels[name]||name;
  if(profileField&&["styles","preferences"].includes(name)&&Array.isArray(value))return <label className="admin-field"><span>{name==="styles"?"适合风格":"对应偏好"}（用顿号分隔）</span><input value={value.join("、")} onChange={e=>update(path,e.target.value.split(/[、,，]/).map(item=>item.trim()))}/></label>;
  if(name==="renderSpec"&&value&&typeof value==="object"&&!Array.isArray(value))return <details className="render-spec-editor"><summary>俯拍展示校准 · 尺寸、边界与连接点</summary><div className="admin-object">{Object.entries(value).map(([key,child])=><EditorField key={key} name={key} value={child} path={[...path,key]} update={update} upload={upload} busy={busy} profiles={profiles}/>)}</div></details>;
  if(name==="crystalId")return <label className="admin-field"><span>关联水晶档案</span><select value={String(value||"")} onChange={e=>update(path,e.target.value)}><option value="">暂不参与 AI 推荐</option>{profiles.map(profile=><option key={profile.id} value={profile.id}>{profile.name} · {profile.id}</option>)}</select></label>;
  if(name==="kind")return <label className="admin-field"><span>配件类别</span><select value={String(value)} onChange={e=>update(path,e.target.value)}>{[["clasp","扣头"],["spacer","隔珠"],["pendant","吊坠"],["metal","穿线金属件"],["extension","延长链"],["package","包装"]].map(([id,title])=><option key={id} value={id}>{title}</option>)}</select></label>;
  if (Array.isArray(value)) {
    // Keep persisted indices so hiding retired shortcuts does not alter other fields.
    const visible = value.map((item, index) => ({ item, index })).filter(({ item }) => {
      if (path.length !== 2 || path[0] !== "home" || name !== "features" || !item || typeof item !== "object" || Array.isArray(item)) return true;
      return item.tag !== "community" && item.title !== "用户晒单";
    });
    return <section className="admin-array"><div className="array-heading"><h3>{label}</h3><span>{visible.length} 项</span></div>{visible.map(({ item, index }, position) => <article className="array-item" key={index}><div className="item-tools"><b>第 {position + 1} 项</b><button disabled={position === 0} onClick={() => { const previous=visible[position-1].index;const list=[...value];[list[previous],list[index]]=[list[index],list[previous]];update(path,list); }}>↑</button><button disabled={position === visible.length-1} onClick={() => { const next=visible[position+1].index;const list=[...value];[list[next],list[index]]=[list[index],list[next]];update(path,list); }}>↓</button><button onClick={() => update(path, value.filter((_, i) => i !== index))}>删除</button></div><EditorField name={name} value={item} path={[...path,index]} update={update} upload={upload} busy={busy} profiles={profiles}/></article>)}<button className="add-row" onClick={() => update(path, [...value, name==="crystalProfiles" ? {...structuredClone((visible.at(-1)?.item||{appearance:"",transparency:"",texture:"",origin:"",symbolism:"",styles:[],preferences:[]}) as Record<string,JsonValue>),id:crypto.randomUUID(),name:"新水晶"} : structuredClone(visible.at(-1)?.item ?? "新项目")])}>＋ 新增一项</button></section>;
  }
  if (value && typeof value === "object") return <div className="admin-object">{Object.entries(value).map(([key, child]) => <EditorField key={key} name={key} value={child} path={[...path,key]} update={update} upload={upload} busy={busy} profiles={profiles}/>)}</div>;
  if (typeof value === "boolean") return <label className="admin-field switch-field"><span>{label}</span><input type="checkbox" checked={value} onChange={e=>update(path,e.target.checked)}/></label>;
  return <label className={`admin-field ${imageField ? "image-field" : ""}`}><span>{label}</span>{imageField && typeof value === "string" && value && <img src={value} alt="当前图片"/>}<div><input type={typeof value === "number" ? "number" : "text"} value={String(value ?? "")} onChange={e=>update(path,typeof value === "number" ? Number(e.target.value) : e.target.value)}/>{imageField && <><input id={`upload-${path.join("-")}`} hidden type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0];if(file)upload(path,file);e.target.value="";}}/><button type="button" disabled={busy===path.join(".")} onClick={()=>document.getElementById(`upload-${path.join("-")}`)?.click()}>{busy===path.join(".")?"上传中…":"上传图片"}</button></>}</div>{imageField && <ImageAdvice source={String(value || "")} path={path} />}</label>;
}

export function AdminClient({ userName, initialModule }: { userName: string; initialModule?: "model" | "orders" }) {
  const [content,setContent]=useState<SiteContent>(()=>normalizeSiteContent(DEFAULT_CONTENT));
  const [active,setActive]=useState<keyof SiteContent | "model" | "orders">(initialModule || "home");
  const [status,setStatus]=useState("正在读取前台内容…");
  const [dirty,setDirty]=useState(false);
  const [busy,setBusy]=useState("");
  const [previewKey,setPreviewKey]=useState(0);
  useEffect(()=>{fetch("/api/content",{cache:"no-store"}).then(r=>r.json()).then(value=>{setContent(normalizeSiteContent(value));setStatus(value?"内容已同步":"已载入默认内容");}).catch(()=>setStatus("已载入默认内容"));},[]);
  const counts=useMemo(()=>({products:content.home.hotProducts.length+content.recommendations.items.length+content.diy.beads.length,images:JSON.stringify(content).match(/\/assets\/|\/api\/media\//g)?.length||0}),[content]);
  const update=(path:Path,value:JsonValue)=>{setContent(old=>setAt(old as unknown as JsonValue,path,value) as unknown as SiteContent);setDirty(true);setStatus("有未保存修改");};
  const save=async()=>{setStatus("正在保存并同步前台…");const response=await fetch("/api/content",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(content)});const result=await response.json();if(!response.ok){setStatus(result.error||"保存失败");return;}setDirty(false);setStatus("已保存，前台内容已更新");setPreviewKey(v=>v+1);};
  const reset=async()=>{if(!confirm("确定恢复系统默认内容吗？"))return;const response=await fetch("/api/content",{method:"DELETE"});if(response.ok){setContent(normalizeSiteContent(DEFAULT_CONTENT));setDirty(false);setStatus("已恢复默认内容");setPreviewKey(v=>v+1);}else{const result=await response.json().catch(()=>({}));setStatus(result.error||"恢复默认失败，请重试");}};
  const upload=async(path:Path,file:File)=>{
    const key=path.join(".");setBusy(key);
    try {
      if(file.size>MAX_IMAGE_BYTES)throw new Error("图片不能超过 8MB");
      const advice=await inspectImageDimensions(file,imageKindForPath(path)).catch(()=>"暂无法读取实际尺寸");
      const url=await uploadImage(file,file.name);
      update(path,url);setStatus(`图片已上传，保存后同步前台；${advice}`);
    } catch(error) { setStatus(error instanceof Error?error.message:"图片上传失败，请重试"); }
    finally { setBusy(""); }
  };
  const logout=async()=>{await fetch("/api/admin/logout",{method:"POST"});window.location.href="/admin";};
  const activeName = active === "model" ? "DS 模型配置" : active === "orders" ? "订单管理" : moduleNames[active];
  const entries = [...Object.entries(moduleNames), ["orders", "订单管理"], ["model", "DS 模型配置"]];
  return <main className="admin-shell">
    <aside className="admin-sidebar"><div className="admin-brand"><span>晶</span><div><strong>晶予管理端</strong><small>JING YU CMS</small></div></div>
      <nav>{entries.map(([key, name]) => <button className={active === key ? "active" : ""} onClick={() => setActive(key as keyof SiteContent | "model" | "orders")} key={key}><UiIcon name={({brand:"crystal",home:"home",quiz:"sparkle",result:"order",recommendations:"heart",diy:"crystal",accessories:"gift",checkout:"cart",newcomer:"coupon",navigation:"people",orders:"order",model:"sparkle"} as Record<string,IconName>)[key]||"edit"}/>{name}</button>)}</nav>
      <div className="admin-sidebar-foot"><a href="/" target="_blank" rel="noreferrer"><UiIcon name="arrow"/>打开前台 H5</a><button className="admin-logout" onClick={logout}>退出登录</button></div>
    </aside>
    <section className="admin-main"><header className="admin-top"><div><h1>{activeName}</h1><p>{active === "model" ? "配置 H5 AI 定制使用的模型与生成参数" : active === "orders" ? "查看顾客订单记录，标记制作、发货等流转状态" : "修改文字、价格、图片及列表顺序，保存后同步前台"}</p></div><div className="admin-user"><span>{userName.slice(0,1)}</span><div><strong>{userName}</strong><small>内容管理员</small></div></div></header>
      <section className="admin-stats"><article><span>可管理模块</span><strong>{entries.length}</strong></article><article><span>商品与方案</span><strong>{counts.products}</strong></article><article><span>图片资源</span><strong>{counts.images}</strong></article><article className={dirty ? "warning" : "ok"}><span>内容状态</span><strong>{dirty ? "待保存" : "已同步"}</strong></article></section>
      {active === "model" ? <div className="model-workspace"><ModelSettingsPanel /></div> : active === "orders" ? <div className="model-workspace"><OrdersPanel /></div> : <div className="admin-workspace"><section className="editor-panel"><div className="panel-head"><div><h2>{activeName}</h2><span>{status}</span></div><div><button className="ghost" onClick={reset}>恢复默认</button><button className="save" disabled={!dirty} onClick={save}>保存并同步前台</button></div></div>{active === "diy" ? <BeadManager content={content} update={update} upload={upload} busy={busy} /> : active === "accessories" ? <AccessoryManager content={content} update={update} upload={upload} busy={busy} /> : <EditorField name={active} value={content[active] as unknown as JsonValue} path={[active]} update={update} upload={upload} busy={busy} profiles={content.diy.crystalProfiles} />}</section><aside className="live-preview"><div><strong>前台预览</strong><button onClick={() => setPreviewKey(v=>v+1)}>刷新</button></div><iframe key={previewKey} src="/" title="前台实时预览" /></aside></div>}
    </section>
  </main>;
}
