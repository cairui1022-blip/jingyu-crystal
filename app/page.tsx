"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ContentProvider, useContent, useContentReady, useContentStatus, useUpdateContent, fetchCurrentContent, type SiteContent } from "./content";
import { Asset } from "./asset";
import { UiIcon, type IconName } from "./ui-icon";
import { BraceletPreview } from "./bracelet-preview";
import { catalogVersion, accessoryCatalog, couponDiscount, couponMinimum, beadDiameter, previewCatalog, type PreviewCatalog } from "@/lib/catalog";
import { H5Dialog } from "./h5-dialog";
import "./h5.css";
import "./atelier.css";
import type { BaziReading, GeneratedPlan, QuizAnswers } from "@/lib/ai-types";
import { BEAD_ELEMENT, ELEMENT_COLORS, FIVE_ELEMENTS, type FiveElement } from "@/lib/bazi";
import { hotProductScheme, inspirationBatch, inspirationTabs, schemePartPositions, type Scheme, type InspirationTab } from "@/lib/inspiration";
import { useH5Navigation } from "./use-h5-navigation";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/order-status";
import { loadJSON, saveJSON } from "@/lib/h5-storage";
import { braceletLayout } from "@/lib/bracelet-layout";
import { braceletFit, adjustBraceletFit } from "@/lib/bracelet-fit";
import { generateDesignTitle } from "@/lib/design-title";
import { AccountDialog, accountRequest, useAccountSync, type SignedAccount } from "./account-access";
import type { AccountData, AccountSnapshot } from "@/lib/account-types";

const I = "/assets/icons";
const U = "/assets/uploaded";

function Topbar({ title, onBack, action }: { title: string; onBack?: () => void; action?: React.ReactNode }) {
  return (
    <>
      <header className="topbar">
        {onBack ? <button className="icon-button" onClick={onBack} aria-label="返回"><UiIcon name="back"/></button> : <span className="icon-button" aria-hidden="true" />}
        <h1>{title}</h1>
        <div className="top-action">{action}</div>
      </header>
    </>
  );
}

function PrimaryButton({ children, onClick, className = "", disabled = false }: { children: React.ReactNode; onClick?: () => void; className?: string; disabled?:boolean }) {
  return <button className={`primary ${className}`} onClick={onClick} disabled={disabled}>{children}</button>;
}

function AppNav({ active, onHome, onDiy, onInspiration, onMine }: { active: string; onHome: () => void; onDiy: () => void; onInspiration: () => void; onMine: () => void }) {
  const labels=useContent().navigation;
  const items = [
    ["19-bottom-nav-1.png", labels.home, onHome],
    ["20-bottom-nav-2.png", labels.diy, onDiy],
    ["21-bottom-nav-3.png", labels.inspiration, onInspiration],
    ["23-bottom-nav-5.png", labels.mine, onMine],
  ] as const;
  return <nav className="bottom-nav uploaded-nav" aria-label="底部导航">{items.map(([icon, label, action]) => <button key={label} className={active === label ? "selected" : ""} aria-current={active === label ? "page" : undefined} onClick={action}><Asset src={`${U}/01-home/${icon}`} /><span>{label}</span></button>)}</nav>;
}

function BrandHeader({ compact = false }: { compact?: boolean }) {
  const brand=useContent().brand;
  return <div className={`jingyu-brand ${compact ? "compact" : ""}`}><Asset className="brand-mark" src="/assets/brand/mark.svg" alt=""/><div><strong>{brand.name}</strong><span>{brand.englishName}</span></div></div>;
}

function OriginalHome({ start, quiz, diy, recommendations, designs, gift, inspiration, product }: { start: () => void; quiz: () => void; diy: () => void; recommendations: () => void; designs: () => void; gift: () => void; inspiration:()=>void; product?:(index:number)=>void }) {
  const content=useContent(); const home=content.home;
  const heroImage=/\/02-hero-editorial(?:-[\da-f]+)?\.webp$/.test(home.heroImage)?`${U}/01-home/02-hero-silk-20261027.webp`:home.heroImage;
  const featureActions:Record<string,()=>void>={quiz,diy,recommendations,gift};
  return <main className="screen original-home">
    <header className="home-head"><BrandHeader /><span className="brand-signature">为你而作</span></header>
    <section className="home-hero editorial-hero">
      <div className="hero-copy"><span className="hero-eyebrow">为你而作 · 水晶手作</span><h1>{home.heroTitle.split("\n").map((line,index)=><span key={line}>{line}{index<home.heroTitle.split("\n").length-1&&<br/>}</span>)}</h1><p>{home.heroSubtitle}</p><PrimaryButton onClick={start}>测一测，获取搭配<UiIcon name="arrow"/></PrimaryButton><button className="hero-direct text-action" onClick={diy}>直接 DIY <UiIcon name="next"/></button></div>
      <figure className="hero-visual"><Asset src={heroImage} alt="暖金自然光与丝绸上的天然水晶手串" priority /></figure>
    </section>
     <section className="feature-strip card">{home.features.filter(item=>item.tag!=="community").map((item) => <button key={item.title} onClick={featureActions[item.tag||""]||recommendations}><span className={`feature-symbol feature-symbol-${item.tag||"default"}`} aria-hidden="true"><UiIcon name={item.tag==="quiz"?"ai":item.tag==="diy"?"edit":item.tag==="recommendations"?"layers":"coupon"}/></span><strong>{item.tag==="gift"?"搭配优惠":item.title}</strong><span>{item.tag==="gift"?"公开满减优惠":item.subtitle}</span></button>)}</section>
     <section className="home-section"><div className="section-title"><h2>{home.hotTitle}</h2><button onClick={recommendations}>查看更多 <UiIcon name="next"/></button></div><div className="hot-grid">{home.hotProducts.map((item,index) => {const scheme=hotProductScheme(content,index);return <button onClick={()=>product?product(index):recommendations()} key={item.title} className="card"><div className="hot-image" aria-label={`${item.title}白底成品图`}>{scheme?<BraceletPreview fill className="white-product-preview" beads={scheme.beads} parts={scheme.parts} partPositions={schemePartPositions(scheme)} cord={scheme.cord}/>:<span className="hot-unavailable">暂未上架</span>}</div><strong>{item.title}</strong><span className="hot-price">{scheme?`¥${schemeTotal(content,scheme).toFixed(2)}`:"暂无报价"}</span></button>;})}</div></section>
    <div className="service-notes" aria-label="定制服务特色"><span>天然水晶</span><span>手作定制</span><span>安心服务</span></div>
    <AppNav active={content.navigation.home} onHome={() => {}} onDiy={diy} onInspiration={inspiration} onMine={designs} />
  </main>;
}



function AiQuiz({ back, generate, home, diy, mine, initial, inspiration, profile, onDraft }: { back: () => void; generate: (answers: QuizAnswers) => void; home: () => void; diy: () => void; mine: () => void; initial: QuizAnswers | null; inspiration:()=>void; profile: BirthProfile; onDraft:(answers:QuizAnswers)=>void }) {
  const content=useContent(); const quizContent=content.quiz;
  const [selected, setSelected] = useState<string[]>(initial?.energies || [quizContent.energies[0]?.title || "好运"]);
  const [style, setStyle] = useState(initial?.style || quizContent.styles[1] || quizContent.styles[0] || "");
  const [color, setColor] = useState(initial?.color || quizContent.colors[0] || "#8846ac");
  const [wrist, setWrist] = useState(initial ? quizContent.wristSizes.includes(`${initial.wristSize}cm`) ? `${initial.wristSize}cm` : "其他" : quizContent.wristSizes[2] || quizContent.wristSizes[0]);
  const [customWrist, setCustomWrist] = useState(initial?.wristSize || 16);
  const [validationError, setValidationError] = useState("");
   const [cultureEnabled,setCultureEnabled]=useState(!!profile.birthDate&&(initial?.cultureEnabled??profile.cultureEnabled));
  useEffect(()=>{
    onDraft({energies:selected,style,color,wristSize:wrist==="其他"?customWrist:Number.parseFloat(wrist||""),birthDate:profile.birthDate||undefined,birthHour:profile.birthHour,cultureEnabled});
  },[selected,style,color,wrist,customWrist,profile.birthDate,profile.birthHour,cultureEnabled,onDraft]);
  const submit = () => {
    const wristSize = wrist === "其他" ? customWrist : Number.parseFloat(wrist || "");
    if (!selected.length || !style || !color || !Number.isFinite(wristSize) || wristSize < 10 || wristSize > 25) {
      setValidationError("请选择偏好方向、风格、颜色及 10–25cm 的手围");
      window.requestAnimationFrame(() => document.querySelector(".quiz-error")?.scrollIntoView({ block: "center", behavior: "smooth" }));
      return;
    }
    setValidationError(""); generate({ energies: selected, style, color, wristSize, birthDate:cultureEnabled?profile.birthDate:undefined,birthHour:cultureEnabled?profile.birthHour:undefined,cultureEnabled });
  };
  const toggle = (item: string) => setSelected((old) => old.includes(item) ? old.filter((v) => v !== item) : [...old, item]);
  return <main className="screen quiz-screen">
    <header className="quiz-head"><BrandHeader compact /><h1>AI测一测</h1></header>
    <section className="quiz-intro"><div><small>从此刻的心愿开始</small><h2>{quizContent.title}</h2><p>选择色彩、风格与手围，让搭配更贴近你。</p></div></section>
    <section className="quiz-card card"><h3>你希望在哪些方面获得能量提升？</h3><small>（可多选）</small><div className="energy-grid">{quizContent.energies.map((item) => <button key={item.title} aria-pressed={selected.includes(item.title)} className={selected.includes(item.title) ? "selected" : ""} onClick={() => toggle(item.title)}><UiIcon name={({"财运":"sun","桃花":"heart","情绪疗愈":"leaf","睡眠":"moon","学业事业":"book","人际关系":"people"} as Record<string,IconName>)[item.title]||"sparkle"}/><span>{item.title}</span><i>{selected.includes(item.title) ? <UiIcon name="check"/> : null}</i></button>)}</div></section>
    <section className="quiz-mini card"><h3>喜欢的风格</h3><div>{quizContent.styles.map((v) => <button aria-pressed={style === v} onClick={() => setStyle(v)} className={style === v ? "selected" : ""} key={v}>{v}</button>)}</div></section>
    <section className="quiz-mini card"><h3>喜欢的颜色</h3><div className="color-row">{quizContent.colors.map((c) => <button aria-pressed={color === c} aria-label={`选择颜色 ${c}`} className={color === c ? "selected-color" : ""} onClick={() => setColor(c)} key={c} style={{background:c}} />)}<label className="color-picker" aria-label="自定义颜色"><UiIcon name="plus"/><input type="color" aria-label="自定义颜色" value={color} onChange={event => setColor(event.target.value)} /></label></div></section>
    <section className="quiz-mini card"><h3>手围尺寸</h3><div>{quizContent.wristSizes.map((v) => <button aria-pressed={wrist === v} onClick={() => setWrist(v)} className={wrist === v ? "selected" : ""} key={v}>{v}</button>)}</div></section>
    {wrist === "其他" && <label className="custom-wrist">手围（cm）<input type="number" min="10" max="25" step="0.5" value={customWrist} onChange={event => setCustomWrist(Number(event.target.value))} /></label>}
    <section className="quiz-mini card"><h3>传统文化搭配参考（可选）</h3>{profile.birthDate?<><label className="culture-opt"><input type="checkbox" checked={cultureEnabled} onChange={event=>setCultureEnabled(event.target.checked)}/>结合已填写的出生资料</label><p className="muted">{profile.birthDate} · {profile.birthHour===undefined?"时辰未知，不推算时柱":"已填写时辰"} · 按北京时间解读</p></>:<button className="outline" onClick={mine}>去「我的信息」填写出生资料</button>}<p className="muted">仅作传统文化与审美参考：给出五行喜用方向、推荐色系与未来三个月主题建议，不是运势预测或健康建议。不填写也可正常生成。</p></section>
    {validationError && <p className="quiz-error" role="alert">{validationError}</p>}
    <button className="plain-back" onClick={back}>返回</button>
    <div className="quiz-sticky"><span>已选 {selected.length} 项能量 · {style} · {wrist === "其他" ? `${customWrist}cm` : wrist}</span><PrimaryButton onClick={submit}>{quizContent.submitText.replace(/\s*[✨✦]+/gu, "")}</PrimaryButton></div>
    <AppNav active="" onHome={home} onDiy={diy} onInspiration={inspiration} onMine={mine} />
  </main>;
}

const ELEMENT_SWATCH: Record<FiveElement, string> = { 木: "#5f8f5a", 火: "#c05e5a", 土: "#c39a55", 金: "#a8adb6", 水: "#4d6f92" };
const COLOR_HEX: Record<string, string> = {
  黑: "#3a3b40", 蓝: "#4d6f92", 灰: "#a0a5ab",
  青: "#4e7d6b", 绿: "#5f8f5a",
  红: "#c05e5a", 橙: "#d08a4e", 紫: "#8a6fae",
  黄: "#c9a24a", 棕: "#8a6a4f", 米: "#d9c9a6",
  白: "#f4f2ee", 银: "#c3c7cd", 金: "#d4af5a",
};

function BaziPanel({ bazi }: { bazi: BaziReading }) {
  const rows: Array<{ label: string; elements: FiveElement[]; tone: string }> = [
    { label: "喜用", elements: bazi.favorable, tone: "fav" },
    { label: "调候", elements: bazi.tiaohou, tone: "tiaohou" },
    { label: "忌神", elements: bazi.taboo, tone: "avoid" },
  ];
  return <div className="bazi-panel">
    <div className="bazi-head"><strong>日主 {bazi.dayMaster.stem}{bazi.dayMaster.element}</strong><span>{bazi.strength.level}</span></div>
    <div className="element-bars">{FIVE_ELEMENTS.map(element => <div key={element} className="element-bar"><small>{element}</small><div className="element-track"><span style={{ width: `${bazi.elements[element]}%`, background: ELEMENT_SWATCH[element] }} /></div><em>{bazi.elements[element]}%</em>{element === bazi.dayMaster.element ? <i className="day-tag">日主</i> : null}</div>)}</div>
    <div className="bazi-chips">{rows.map(row => <div key={row.label} className={`bazi-chip-row ${row.tone}`}><small>{row.label}</small>{row.elements.length ? row.elements.map(element => <span key={element} title={ELEMENT_COLORS[element].join("/")}>{element}<span className="color-dots">{ELEMENT_COLORS[element].map(color => <i key={color} style={{ background: COLOR_HEX[color] }} />)}</span></span>) : <span>无</span>}</div>)}</div>
    {bazi.conflicts.map(item => <p key={item.element} className="bazi-conflict">{item.note}</p>)}
    <p className="bazi-summary">{bazi.summary}</p>
  </div>;
}

function AiResult({ back, edit, regenerate, save, saved, plan, applying, applyError, quizAnswers }: { back: () => void; edit: () => void; regenerate: () => void; save: () => void; saved: boolean; plan: GeneratedPlan | null; applying:boolean; applyError:string; quizAnswers: QuizAnswers | null }) {
  if (!plan) return <main className="screen result-screen"><Topbar title="AI 生成手串" onBack={back} /><section className="ai-empty card"><h2>还没有生成方案</h2><p>选择你的偏好，让 AI 为你搭配一条手串。</p><PrimaryButton onClick={back}>开始测评</PrimaryButton></section></main>;
  const bazi = plan.cultureReading?.bazi;
  const primaryBead = (() => {
    if (!bazi) return undefined;
    const counts = new Map<number, number>();
    for (const id of plan.beads) counts.set(id, (counts.get(id) ?? 0) + 1);
    const primaryId = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    const detail = plan.beadDetails.find(item => item.beadId === primaryId);
    if (!detail) return undefined;
    return { name: detail.title, element: BEAD_ELEMENT[detail.title] };
  })();
  const matchNote = bazi && primaryBead?.element
    ? (bazi.favorable.includes(primaryBead.element) ? "正合喜用方向" : bazi.tiaohou.includes(primaryBead.element) ? "取调候所需" : "")
    : "";
  return <main className="screen result-screen generated-result">
    <Topbar title="AI 生成手串" onBack={back} />
    <section className="result-heading"><h2>你的专属搭配已生成</h2>{quizAnswers&&<p className="result-prefs">你的偏好：{quizAnswers.energies.join("、")} · {quizAnswers.style}</p>}<p>{plan.wristSize}cm 手围 · {plan.beads.length} 颗珠子</p></section>
    <DesignMiniPreview beads={plan.beads} parts={plan.parts} partPositions={plan.partPositions} cord={plan.cord} catalog={plan.catalog}/>
    {bazi&&<div className="match-strip"><UiIcon name="sparkle" /><div><small>为你匹配</small><p>日主{bazi.dayMaster.stem}{bazi.dayMaster.element} · {bazi.strength.level} · 喜用{bazi.favorable.join("、")}{primaryBead?` → 主珠 ${primaryBead.name}${matchNote?`，${matchNote}`:""}`:""}</p></div></div>}
    <section className="result-name"><h2>{plan.title}</h2><div className="result-actions"><button onClick={regenerate}><UiIcon name="refresh"/>重新生成</button><button onClick={save} disabled={saved}>{saved?<><UiIcon name="check"/>已收藏</>:<><UiIcon name="heart"/>收藏</>}</button></div></section>
    <div className="tags">{plan.tags.map((tag,index)=><span key={`${tag}-${index}`}>{tag}</span>)}</div>
    <section className="explain-card card"><h3>搭配说明</h3><p>{plan.explanation}</p></section>
    {plan.cultureReading&&<section className="culture-reading card"><h3>你的传统文化搭配参考</h3><div className="pillar-row">{[plan.cultureReading.calendar.yearPillar,plan.cultureReading.calendar.monthPillar,plan.cultureReading.calendar.dayPillar,plan.cultureReading.calendar.hourPillar||"时辰未知"].map((pillar,index)=><span key={index}>{["年柱","月柱","日柱","时柱"][index]}<strong>{pillar}</strong></span>)}</div>{bazi&&<BaziPanel bazi={bazi}/>}<p>{plan.cultureReading.summary}</p>{plan.cultureReading.themes.map(theme=><article key={theme.month}><small>{theme.month}</small><h4>{theme.theme}</h4><p>{theme.suggestion}</p></article>)}<p className="tip">{plan.cultureReading.disclaimer} 水晶是提醒物，真正的开运是作息、选择与行动。</p></section>}
    <section className="crystal-composition"><header><h3>这套方案的珠子</h3><span>{plan.beadDetails.length} 种规格 · {plan.beads.length} 颗</span></header><div className="crystal-recommendations">{plan.beadDetails.map(item=><article key={item.beadId} className="crystal-recommendation card" data-bead-id={item.beadId}><Asset src={item.image} alt={`${item.title} ${item.size}`} /><div><h4>{item.title}</h4><strong>{item.size} × {item.count}</strong><span>{item.transparency}</span></div><p className="crystal-traits">{item.appearance} · {item.texture}</p><p className="crystal-symbolism">象征寓意：{item.symbolism}</p><p className="crystal-reason"><b>入选理由</b>{item.reason}</p></article>)}</div></section>
    {applyError&&<p className="ai-apply-error" role="alert">{applyError}</p>}
    <footer className="result-footer"><div>方案总价：<strong>¥{plan.total.toFixed(2)}</strong><small>含珠子、配件和线材</small></div><PrimaryButton onClick={edit} disabled={applying}>{applying?"正在同步商品库…":"去定制"}</PrimaryButton></footer>
  </main>;
}

function schemeTotal(content:SiteContent, scheme:Pick<Scheme,"beads"|"parts"|"cord">) {
  const beads=content.diy.beads; const parts=accessoryCatalog(content); const cords=content.diy.cords;
  return scheme.beads.reduce((sum,index)=>sum+(beads[index]?.price??0),0)
    + scheme.parts.reduce((sum,index)=>sum+(parts[index-1]?.price??8),0)
    + (cords[scheme.cord]?.price??0);
}

function Recommendations({ apply, home, diy, inspiration, mine, quiz, result, hasPlan, batch, setBatch, tab, setTab }: { apply: (scheme: Scheme) => void; home: () => void; diy: () => void; inspiration: () => void; quiz: () => void; result: () => void; hasPlan: boolean; mine: () => void; batch:number;setBatch:(batch:number)=>void;tab:InspirationTab;setTab:(tab:InspirationTab)=>void }) {
  const content=useContent();
  const ordered=useMemo(()=>inspirationBatch(content,batch,tab),[content,batch,tab]);
  return <main className="screen original-recs"><header className="rec-brand"><BrandHeader /><div><h1>灵感搭配</h1><p>按水晶色泽与风格，为你精选不同组合</p></div><button onClick={()=>setBatch(batch+1)}>⟳ 换一批方案</button></header><section className="inspiration-intro card"><div><strong>{hasPlan?"你的 AI 专属方案已就绪":"先看看灵感搭配"}</strong><p>{hasPlan?"查看 AI 为你生成的专属搭配，或继续浏览下方灵感方案。":"完成测一测后，这里会展示你的 AI 专属方案。"}</p></div><button onClick={hasPlan?result:quiz}>{hasPlan?"查看我的方案 ›":"去测一测 ›"}</button></section><div className="rec-tabs">{inspirationTabs.map(name=><button aria-pressed={tab===name} className={tab===name?"selected":""} onClick={()=>setTab(name)} key={name}>{name}</button>)}</div><section className="scheme-list" aria-live="polite" aria-label="当前批次搭配方案">{ordered.map((item,index) => {
    const display=item.contentIndex===undefined?undefined:content.recommendations.items[item.contentIndex];
    const applied={...item,title:display?.title||item.title};
    return <article className="scheme-card card" key={item.id} data-scheme-id={item.id}><div><small>{item.category} · 方案 {index+1}</small><h2>{applied.title.split("·").map((part,index)=><span key={`${part}-${index}`}>{part.trim()}</span>)}</h2><p>{applied.desc}</p><div className="mini-beads">{Array.from(new Set(item.beads)).map(id=><Asset key={id} src={content.diy.beads[id]?.renderImage||content.diy.beads[id]?.image||""} alt={content.diy.beads[id]?.title||"珠子"}/>)}</div><strong>¥{schemeTotal(content,item).toFixed(2)}</strong></div><div className="scheme-visual"><DesignMiniPreview beads={item.beads} parts={item.parts} partPositions={schemePartPositions(item)} cord={item.cord}/><PrimaryButton onClick={()=>apply(applied)}>用这款继续设计</PrimaryButton></div></article>;
  })}</section>{!ordered.length&&<p className="tip">商品库暂时没有可搭配的珠子，请稍后再来。</p>}<p className="tip" role="status">第 {batch+1} 批 · {tab} · {ordered.length} 款搭配<br/>换一批会同步更新全部分类，可一键带入当前搭配。</p><AppNav active={content.navigation.inspiration} onHome={home} onDiy={diy} onInspiration={inspiration} onMine={mine} /></main>;
}

const diyBeads = [
  ["紫水晶","8mm · ¥8"],["紫水晶","10mm · ¥12"],["紫水晶","12mm · ¥16"],["紫水晶","14mm · ¥22"],
  ["白水晶","8mm · ¥6"],["白水晶","10mm · ¥12"],["白水晶","12mm · ¥18"],["黄水晶","8mm · ¥8"],
  ["黄水晶","10mm · ¥13"],["黄水晶","12mm · ¥18"],["粉水晶","8mm · ¥8"],["粉水晶","10mm · ¥13"],
];

const diyPrices = [8, 12, 16, 22, 6, 12, 18, 8, 13, 18, 8, 13];
const cordOptions = [
  { name:"透明弹力线", note:"柔软隐形", color:"#d7cbe0", style:"solid", price:6 },
  { name:"紫色弹力线", note:"温柔紫调", color:"#9b69b8", style:"solid", price:8 },
  { name:"金色编织线", note:"精致闪耀", color:"#c99a4b", style:"dashed", price:12 },
  { name:"银色钢丝线", note:"稳固耐用", color:"#aeb4bd", style:"double", price:15 },
] as const;

function partMeta(index: number) {
  if (index <= 5) return { prefix:"clasp", item:index, name:"扣头" };
  if (index <= 10) return { prefix:"spacer", item:index-5, name:"隔珠" };
  if (index <= 15) return { prefix:"pendant", item:index-10, name:"吊坠" };
  if (index <= 20) return { prefix:"metal", item:index-15, name:"金属配件" };
  if (index <= 25) return { prefix:"extension", item:index-20, name:"延长链" };
  return { prefix:"package", item:index-25, name:"包装" };
}

function partSrc(index: number) {
  const meta = partMeta(index);
  return `${U}/05-accessories/${String(index).padStart(2,"0")}-${meta.prefix}-${meta.item}.png`;
}

type DiyHistory = { beads: number[]; parts: number[]; partPositions: number[]; cord: number; selected: number; selectedPart: number };
type EditorView = { selected:number; selectedPart:number; filter:string; catalog:string; filterScroll:number; catalogScroll:number; signature:string };
const fitDisclaimer="按珠径与穿线配件估算，不含结扣与弹性；实际尺寸由手作师确认。";
const crystalDisclaimer="天然水晶的颜色、纹理与通透度会有差异，预览仅为搭配示意，非实物照片。";
function fitAdvice(inner:number,wrist:number) {
  return inner<wrist?"当前估算偏紧，建议增加主珠。":inner>wrist+1?"当前估算偏松，建议减少主珠。":"估算接近目标";
}

function DiyEditor({ back, preview, beads, setBeads, parts, setParts, partPositions, setPartPositions, cord, setCord, designId, wristSize, setWristSize, toast, storageScope = "", view, rememberView }: { back: () => void; preview: () => void; beads: number[]; setBeads: React.Dispatch<React.SetStateAction<number[]>>; parts: number[]; setParts: React.Dispatch<React.SetStateAction<number[]>>; partPositions:number[]; setPartPositions:React.Dispatch<React.SetStateAction<number[]>>; cord: number; setCord: React.Dispatch<React.SetStateAction<number>>;designId:string;wristSize:number;setWristSize:(value:number)=>void;toast:(msg:string)=>void;storageScope?:string;view?:EditorView;rememberView:(view:EditorView)=>void }) {
  const content=useContent(); const beadCatalog=content.diy.beads; const accessoryItems=accessoryCatalog(content); const cords=content.diy.cords.map(item=>({name:item.title,note:item.subtitle||"",color:item.color,style:item.style,price:item.price||0}));
  const signature=JSON.stringify([beads,parts,partPositions,cord]);
  const [selected, setSelected] = useState(view?.signature===signature&&view.selected<beads.length?view.selected:-1);
  const [selectedPart, setSelectedPart] = useState(view?.signature===signature&&view.selectedPart<parts.length?view.selectedPart:-1);
  const [history, setHistory] = useState<DiyHistory[]>(()=>loadJSON(`history.${designId}`,(value):value is DiyHistory[]=>Array.isArray(value)&&value.every(item=>isIndexArray(item.beads)&&isIndexArray(item.parts)&&isIndexArray(item.partPositions)),storageScope)??[]);
  const [future, setFuture] = useState<DiyHistory[]>([]);
  const [filter, setFilter] = useState(view?.filter&&beadCatalog.some(item=>item.colorGroup===view.filter)?view.filter:"全部");
  const [catalog, setCatalog] = useState(view?.catalog||"珠子");
  const editorRoot=useRef<HTMLElement>(null);
  const [replacingFor,setReplacingFor]=useState(-1);
  const replacing=replacingFor===selected&&selected>=0;
  const [guideSeen,setGuideSeen]=useState(()=>loadJSON("editorGuideSeen",(value):value is boolean=>value===true)??false);
  const dismissGuide=()=>{if(!guideSeen){setGuideSeen(true);saveJSON("editorGuideSeen",true);}};
  const leave=(action:()=>void)=>{rememberView({selected,selectedPart,filter,catalog,signature,filterScroll:editorRoot.current?.querySelector(".filter-tabs")?.scrollLeft??0,catalogScroll:editorRoot.current?.querySelector(".catalog-tabs")?.scrollLeft??0});action();};
  useEffect(()=>{const filters=editorRoot.current?.querySelector(".filter-tabs");const tabs=editorRoot.current?.querySelector(".catalog-tabs");if(filters)filters.scrollLeft=view?.filterScroll??0;if(tabs)tabs.scrollLeft=view?.catalogScroll??0;},[]);
  const [locked,setLocked]=useState<number[]>([]);
  const [diceOpen,setDiceOpen]=useState(false);
  const [clearOpen,setClearOpen]=useState(false);
  const [measureOpen,setMeasureOpen]=useState(false);
  const [diceGuideSeen,setDiceGuideSeen]=useState<boolean>(()=>loadJSON("diceGuideSeen",(value):value is boolean=>value===true)??false);
  const dragRemembered=useRef(false);
  useEffect(()=>{saveJSON(`history.${designId}`,history,storageScope);},[history,designId,storageScope]);
  const [hint, setHint] = useState(beads.length ? "点击珠子或配件，可移动或删除" : content.diy.emptyHint);
  const total = beads.reduce((sum, index) => sum + (beadCatalog[index]?.price??0), 0) + parts.reduce((sum,index)=>sum+(accessoryItems[index-1]?.price??8),0) + (cords[cord]?.price??0);
  const fitCatalog=previewCatalog(content);
  const estimatedInner=braceletFit(beads,parts,fitCatalog);
  const remember = () => { setHistory((old) => [...old.slice(-19), { beads: [...beads], parts:[...parts], partPositions:[...partPositions], cord, selected, selectedPart }]); setFuture([]); };
  const replace = (next: number[], nextSelected = -1, message = "设计已更新") => { remember(); setBeads(next); setSelected(nextSelected); setSelectedPart(-1); setHint(message); };
  const add = (index: number) => {
    if(replacing&&selected>=0&&selected<beads.length){const next=[...beads];next[selected]=index;replace(next,selected,"已替换选中珠子，可撤销");setReplacingFor(-1);return;}
    if (beads.length >= 60) { setHint("一条手串最多放置 60 颗珠子"); return; }
    replace([...beads, index], beads.length, `${beadCatalog[index]?.title??diyBeads[index][0]}已加入手串`);
  };
   const restore = (state: DiyHistory) => { setLocked([]); setBeads(state.beads); setParts(state.parts); setPartPositions(state.partPositions); setCord(state.cord); setSelected(state.selected); setSelectedPart(state.selectedPart); };
  const snapshot = (): DiyHistory => ({ beads:[...beads], parts:[...parts], partPositions:[...partPositions], cord, selected, selectedPart });
  const undo = () => { const state = history.at(-1); if (!state) { setHint("暂无可撤销操作"); return; } setFuture((old) => [snapshot(), ...old]); restore(state); setHistory((old) => old.slice(0,-1)); setHint("已撤销上一步"); };
  const redo = () => { const state = future[0]; if (!state) { setHint("暂无可重做操作"); return; } setHistory((old) => [...old, snapshot()]); restore(state); setFuture((old) => old.slice(1)); setHint("已重做"); };
  const remove = () => { if (selectedPart >= 0) { remember(); setParts(parts.filter((_,i)=>i!==selectedPart)); setPartPositions(partPositions.filter((_,i)=>i!==selectedPart)); setSelectedPart(-1); setHint("已移除选中的配件"); return; } if (selected < 0) { setHint("请先点击手串上的元素"); return; } const next = beads.filter((_, i) => i !== selected); const nextSelected=next.length?Math.min(selected,next.length-1):-1; replace(next,nextSelected,nextSelected<0?"已删除最后一颗珠子":`已删除，已选中第 ${nextSelected+1} 颗；可继续删除或撤销`); setPartPositions(partPositions.map(slot => slot > selected ? slot - 1 : Math.min(slot, Math.max(next.length - 1, 0)))); };
  const removeDragged=(type:"bead"|"part",position:number)=>{
    if(!dragRemembered.current){remember();dragRemembered.current=true;}
    if(type==="part"){setParts(parts.filter((_,i)=>i!==position));setPartPositions(partPositions.filter((_,i)=>i!==position));}
    else {const next=beads.filter((_,i)=>i!==position);setBeads(next);setPartPositions(partPositions.map(slot=>slot>position?slot-1:Math.min(slot,Math.max(0,next.length-1))));}
    setSelected(-1);setSelectedPart(-1);setLocked([]);setReplacingFor(-1);setHint("已删除，可撤销恢复");
  };
  const randomize = () => {
    if (!beads.length) { setHint("请先添加珠子"); return; }
    const size=locked.length?beadDiameter(beadCatalog[beads[locked[0]]]??beadCatalog[0]):beadDiameter(beadCatalog[beads[Math.floor(Math.random()*beads.length)]]??beadCatalog[0]);
    const count=locked.length?beads.length:Math.min(60,Math.max(3,Math.round((wristSize*10+Math.PI*size+8)/size)));
    const candidates=beadCatalog.map((item,index)=>({item,index})).filter(({item})=>beadDiameter(item)===size);
    if(!candidates.length){setHint("暂无同规格珠子可搭配");return;}
    const groups=new Map<string,number[]>();
    for(const {item,index} of candidates){const list=groups.get(item.colorGroup)||[];list.push(index);groups.set(item.colorGroup,list);}
    const groupNames=[...groups.keys()];
    const anchor=locked.length?beadCatalog[beads[locked[0]]]?.colorGroup:groupNames[Math.floor(Math.random()*groupNames.length)];
    const chosen=[anchor];
    if(groupNames.length>1&&Math.random()<0.35){const rest=groupNames.filter(name=>name!==anchor);chosen.push(rest[Math.floor(Math.random()*rest.length)]);}
    const pool:number[]=[];
    for(const name of chosen){const block=[...(groups.get(name)||[])];for(let i=block.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[block[i],block[j]]=[block[j],block[i]];}pool.push(...block);}
    let cursor=0;
    const next=Array.from({length:count},(_,index)=>locked.includes(index)?beads[index]:pool[cursor++%pool.length]);
    replace(next,-1,`骰子已掷出：保留 ${locked.length} 颗心意珠`);
    toast(`已保留 ${locked.length} 颗心意珠，重新搭配 ${count-locked.length} 颗`);
    setPartPositions(partPositions.map(slot=>Math.min(slot,count-1)));
    setLocked([]);
    setDiceOpen(false);
    if (!diceGuideSeen) { setDiceGuideSeen(true); saveJSON("diceGuideSeen", true); }
  };
  const closeDice = () => { setDiceOpen(false); if (!diceGuideSeen) { setDiceGuideSeen(true); saveJSON("diceGuideSeen", true); } };
  const reorder = (type: "bead" | "part", from: number, to: number) => {
    if (!dragRemembered.current) { remember(); dragRemembered.current = true; }
    if (type === "bead") { setBeads(old => { const next = [...old]; const [moved] = next.splice(from, 1); next.splice(to, 0, moved); return next; }); setSelected(to);setSelectedPart(-1); }
    else {setPartPositions(old => old.map((slot, index) => (index === from ? to : slot)));setSelectedPart(from);setSelected(-1);}
  };
  const addPart = (index:number) => { const kind=accessoryItems[index-1]?.kind||"metal"; remember(); const single=["clasp","pendant","extension","package"].includes(kind); const retained=parts.map((value,i)=>({value,slot:partPositions[i]??0})).filter(({value})=>!single||accessoryItems[value-1]?.kind!==kind); const slot=selected>=0&&beads.length?selected:(retained.length%Math.max(beads.length,1)); const next=[...retained,{value:index,slot}].slice(-12); setParts(next.map(item=>item.value)); setPartPositions(next.map(item=>item.slot)); setSelectedPart(next.length-1); setSelected(-1); setHint(`${accessoryItems[index-1]?.title||"配饰"}已加入${beads.length?`第 ${slot+1} 颗珠子附近`:"手串"}`); };
  const clearParts = () => { if (!parts.length) { setHint("当前没有已选配饰"); return; } remember(); setParts([]); setPartPositions([]); setSelectedPart(-1); setHint("已清空全部配饰，珠子与线材保持不变"); };
  const clearAll = () => { remember(); setBeads([]); setParts([]); setPartPositions([]); setSelected(-1); setSelectedPart(-1); setHint("已清空手串，可点击撤销恢复"); };
  const chooseCord = (index:number) => { remember(); setCord(index); setHint(`已更换为${cords[index].name}`); };
  const visible = beadCatalog.map((item, index) => ({item,index})).filter(({item}) => filter === "全部" || item.colorGroup === filter);
  const catalogParts=accessoryItems.flatMap((item,index)=>{const matches=catalog==="配饰"?["clasp","metal","extension"].includes(item.kind):catalog==="吊坠"?item.kind==="pendant":catalog==="隔珠"?item.kind==="spacer":false;return matches?[index+1]:[];});
  return <main ref={editorRoot} className="screen uploaded-diy" onClickCapture={dismissGuide}>
    <Topbar title={content.diy.title} onBack={()=>leave(back)} action={<button type="button" className="dice-trigger" aria-label="灵感骰子" aria-haspopup="dialog" onClick={() => setDiceOpen(true)}><UiIcon name="dice"/></button>} />
    {!guideSeen&&<p className="editor-guide">点材料添加 · 点手串选中 · 拖动调整顺序</p>}
    <div className="diy-price"><div className="diy-wrist-group"><label className="diy-wrist">手围 <select aria-label="DIY目标手围" value={wristSize} onChange={event=>setWristSize(Number(event.target.value))}>{Array.from({length:31},(_,i)=>10+i/2).map(value=><option value={value} key={value}>{value}cm</option>)}</select></label><button type="button" className="measure-toggle" aria-label="测量手围" title="如何测量手围" aria-expanded={measureOpen} onClick={()=>setMeasureOpen(!measureOpen)}><UiIcon name="ruler"/></button></div><div><button onClick={undo} disabled={!history.length}><UiIcon name="undo"/><small>撤销</small></button><button onClick={redo} disabled={!future.length}><UiIcon name="redo"/><small>重做</small></button></div></div>
           <BraceletPreview className="diy-stage" beads={beads} parts={parts} partPositions={partPositions} cord={cord} selectedBead={selected} selectedPart={selectedPart} onRemove={removeDragged} onDragStart={()=>{dragRemembered.current=false;}} onReorder={reorder} onDragEnd={()=>{}} onSelect={(type,position)=>{if(type==="bead"){const next=selected===position?-1:position;setSelected(next);setSelectedPart(-1);setHint(next<0?"已取消选择":`已选中第 ${position+1} 颗`);}else{const next=selectedPart===position?-1:position;setSelectedPart(next);setSelected(-1);setHint(next<0?"已取消选择":`已选中${accessoryItems[parts[position]-1]?.title||"配饰"}`);}}}><strong>{beads.length?`${beads.length} 颗 · ${parts.filter(id=>accessoryItems[id-1]?.kind!=="package").length} 配饰`:"空绳"}</strong><small>{cords[cord]?.name}</small></BraceletPreview>
    <p className="selection-summary" role="status">{selectedPart>=0?`${accessoryItems[parts[selectedPart]-1]?.title} · 可拖动或移动`:selected>=0?`${beadCatalog[beads[selected]]?.title} · ${beadCatalog[beads[selected]]?.size} · 第 ${selected+1} 颗`:hint}</p>
    <div className="diy-order-tools"><button aria-label="复制一颗" title="复制一颗" disabled={selected<0||beads.length>=60} onClick={()=>{const next=[...beads];next.splice(selected+1,0,beads[selected]);replace(next,selected+1,"已复制一颗珠子，可撤销");setPartPositions(old=>old.map(slot=>slot>selected?slot+1:slot));}}><UiIcon name="copy"/></button><button aria-label="替换选中" title="替换选中" disabled={selected<0} aria-pressed={replacing&&selected>=0} onClick={()=>{setReplacingFor(replacing?-1:selected);setCatalog("珠子");}}><UiIcon name="refresh"/></button><button aria-label="删除选中" title="删除选中" disabled={selected<0&&selectedPart<0} onClick={()=>{setLocked([]);remove();}}><UiIcon name="trash"/></button><button aria-label="清空全部" title="清空全部" disabled={!beads.length&&!parts.length} onClick={()=>setClearOpen(true)}><UiIcon name="close"/></button></div>
    {replacing&&selected>=0&&<p className="editor-guide" role="status">点击下方材料，替换第 {selected+1} 颗珠子；数量与配饰位置不变。</p>}
    {measureOpen&&<H5Dialog title="如何测量手围" centered onClose={()=>setMeasureOpen(false)} footer={<PrimaryButton onClick={()=>setMeasureOpen(false)}>知道了</PrimaryButton>}><ol className="measure-steps"><li>用软尺或细绳绕过手掌根部（手腕最宽处）一圈</li><li>软尺直接读数；细绳则拉直后用尺子量出长度</li><li>把数值填入上方手围，即可查看尺寸松紧建议</li></ol><p className="measure-advice" role="status">{fitAdvice(estimatedInner,wristSize)}</p><small className="measure-note">{fitDisclaimer}</small></H5Dialog>}
    <section className="diy-catalog card"><div className="catalog-tabs">{["珠子","配饰","吊坠","隔珠","线材"].map((name)=><button aria-pressed={catalog===name} className={catalog===name?"selected":""} onClick={()=>setCatalog(name)} key={name}>{name}</button>)}</div>{catalog==="珠子" ? <><div className="filter-tabs">{["全部",...Array.from(new Set(beadCatalog.map(item=>item.colorGroup)))].map((name) => <button aria-pressed={filter===name} className={filter===name?"selected":""} onClick={() => setFilter(name)} key={name}>{name}</button>)}</div><div className="bead-grid">{visible.map(({item,index:i}) => <button key={`${item.title}-${item.size}-${i}`} onClick={() => add(i)}><Asset src={item.image||""} /><strong>{item.title}</strong><span>{item.size} · ¥{item.price}</span><i>＋</i></button>)}</div></> : catalog==="线材" ? <div className="cord-grid">{cords.map((option,index)=><button aria-pressed={cord===index} className={cord===index?"selected":""} onClick={()=>chooseCord(index)} key={option.name}><i style={{borderColor:option.color,borderStyle:option.style as React.CSSProperties["borderStyle"]}}/><strong>{option.name}</strong><span>{option.note} · ¥{option.price}</span></button>)}</div> : <><div className="part-selection-bar"><span>已选配饰 {parts.length} 件</span><button onClick={clearParts}>清空已选</button></div><div className="part-grid">{catalogParts.map((index)=>{const item=accessoryItems[index-1];return <button aria-pressed={parts.includes(index)} className={parts.includes(index)?"selected":""} onClick={()=>addPart(index)} key={index}><Asset src={item?.image||partSrc(index)} /><strong>{item?.title||`${partMeta(index).name} ${partMeta(index).item}`}</strong><span>{selected>=0?`加入第 ${selected+1} 颗附近`:"点击加入手串"} · ¥{item?.price??8}</span><i>{parts.includes(index)?"✓":"＋"}</i></button>})}</div></>}</section>
    <footer className="diy-footer"><div>珠子 <strong>{beads.length}</strong> · 配件 <strong>{parts.length}</strong><br />当前总价：<strong>¥{total}</strong></div><PrimaryButton disabled={!beads.length} onClick={()=>leave(preview)}>预览配置清单</PrimaryButton></footer>
    {clearOpen&&<H5Dialog title="清空当前搭配？" centered onClose={()=>setClearOpen(false)} footer={<PrimaryButton onClick={()=>{setLocked([]);clearAll();setClearOpen(false);}}>确认清空</PrimaryButton>}><p>珠子与配饰将全部移除，线材保持不变。清空后可以撤销恢复。</p></H5Dialog>}
    {diceOpen&&<H5Dialog title="灵感骰子" centered className="dice-dialog" onClose={closeDice} footer={<PrimaryButton disabled={!beads.length} onClick={randomize}>掷出新灵感</PrimaryButton>}>
      <h3 className="dice-title">选一颗喜欢的珠子，掷出新灵感</h3>
      {!diceGuideSeen?<ol className="dice-guide"><li>点击手串上的珠子即可锁定，再点一次取消</li><li>点击「掷出新灵感」，未锁定的珠子会重新搭配，锁定的珠子与配饰保持不变</li><li>掷出后弹窗自动关闭，可点「撤销」恢复</li></ol>:<p className="muted">点击珠子锁定后掷出新灵感</p>}
      <BraceletPreview className="dice-stage" beads={beads} parts={parts} partPositions={partPositions} cord={cord} lockedBeads={locked} onSelect={(type,position)=>{if(type!=="bead")return;setLocked(old=>old.includes(position)?old.filter(index=>index!==position):[...old,position]);}}/>
      <p className="muted">已锁定 {locked.length} 颗 · 结果直接应用到当前草稿</p>
    </H5Dialog>}
  </main>;
}

function DesignMiniPreview({ beads,parts,partPositions,cord,catalog }: { beads:number[];parts:number[];partPositions:number[];cord:number;catalog?:PreviewCatalog }) {
  return <BraceletPreview fill className="design-mini-preview" beads={beads} parts={parts} partPositions={partPositions} cord={cord} catalog={catalog}/>;
}

function ProductPreview({ back, checkout, edit, beads, parts, partPositions, cord, title, wristSize = 16, setWristSize, setBeads, setPartPositions, designId, storageScope, onRename }: { back: () => void; checkout: () => void; edit: () => void; beads:number[]; parts:number[]; partPositions:number[]; cord:number; title:string; wristSize?:number; setWristSize:(value:number)=>void; setBeads:React.Dispatch<React.SetStateAction<number[]>>; setPartPositions:React.Dispatch<React.SetStateAction<number[]>>;designId:string;storageScope:string;onRename?:(title:string)=>void }) {
  const content=useContent(); const beadsCatalog=content.diy.beads; const accessoryItems=accessoryCatalog(content); const cordItem=content.diy.cords[cord];
  const [wristDraft,setWristDraft]=useState(String(wristSize));
  const [wristError,setWristError]=useState("");
  const [zoomOpen,setZoomOpen]=useState(false);
  const [renameOpen,setRenameOpen]=useState(false);
  const [renameDraft,setRenameDraft]=useState("");
  const fitCatalog=previewCatalog(content);
  const estimatedInner=braceletFit(beads,parts,fitCatalog);
  const draftWrist=Number(wristDraft);
  const validWrist=!!wristDraft.trim()&&Number.isFinite(draftWrist)&&draftWrist>=10&&draftWrist<=25&&Number.isInteger(draftWrist*2);
  const adjustFit=()=>{
    if(!validWrist){setWristError("请输入 10–25cm 的手围，间隔为 0.5cm");wristInput.current?.focus();return;}
    const next=adjustBraceletFit(beads,parts,partPositions,fitCatalog,draftWrist);
    if(!next)return;
    saveJSON(`history.${designId}`,[],storageScope);
    setBeads(next.beads);setPartPositions(next.partPositions);setWristSize(draftWrist);
    setDragHint(next.beads.length===beads.length?"当前珠数已接近参考尺寸":"已按手围调整主珠数量，点缀与配饰保留");
  };
  const wristInput=useRef<HTMLInputElement>(null);
  const confirmDesign=()=>{
    const value=Number(wristDraft);
    if(!wristDraft.trim()||!Number.isFinite(value)||value<10||value>25||!Number.isInteger(value*2)){
      setWristError("请输入 10–25cm 的手围，间隔为 0.5cm");
      wristInput.current?.focus();
      return;
    }
    setWristSize(value);
    setWristError("");
    checkout();
  };
  const [dragHint,setDragHint]=useState("");
  const beadCounts=Array.from(new Set(beads)).map(id=>({id,count:beads.filter(value=>value===id).length}));
  const partCounts=Array.from(new Set(parts)).map(id=>({id,count:parts.filter(value=>value===id).length}));
  const rows=[...beadCounts.map(({id,count})=>[beadsCatalog[id]?.image||"",beadsCatalog[id]?.title||"珠子",beadsCatalog[id]?.size||"",`× ${count}`]),...partCounts.map(({id,count})=>[accessoryItems[id-1]?.image||"",accessoryItems[id-1]?.title||"配饰",accessoryItems[id-1]?.kind==="package"?"包装":"",`× ${count}`]),[`${U}/07-preview/08-config-wire.png`,"线材",cordItem?.title||cordOptions[cord]?.name||"线材",""]];
  const total=beads.reduce((sum,index)=>sum+(beadsCatalog[index]?.price??diyPrices[index]??0),0)+parts.reduce((sum,index)=>sum+(accessoryItems[index-1]?.price??8),0)+(cordItem?.price??cordOptions[cord]?.price??0);
  const profiles=content.diy.crystalProfiles;
  const designBeads=Array.from(new Set(beads)).map(id=>beadsCatalog[id]).filter(Boolean);
  const beadImages=designBeads.filter((bead,index)=>designBeads.findIndex(other=>other.image===bead.image)===index).slice(0,8);
  const originList=Array.from(new Set(designBeads.map(bead=>{const profile=profiles.find(item=>item.id===bead.crystalId||item.name===bead.title||item.name===bead.colorGroup);return profile?.origin?`${bead.colorGroup||bead.title} · ${profile.origin}`:"";}))).filter(Boolean);
  return <main className="screen preview-screen"><Topbar title="成品预览与下单" onBack={back}/><section className="preview-stack"><div className="preview-block white"><header><span>01</span><div><strong>{title}</strong></div>{onRename&&<button type="button" className="preview-rename" aria-label="改名" title="改名" onClick={()=>{setRenameDraft(title);setRenameOpen(true);}}><UiIcon name="edit"/></button>}</header><BraceletPreview className="preview-stage" beads={beads} parts={parts} partPositions={partPositions} cord={cord} onDragStart={()=>{setDragHint("");saveJSON(`history.${designId}`,[],storageScope);}} onReorder={(type,from,to)=>{if(type==="bead"){setBeads(old=>{const next=[...old];const [moved]=next.splice(from,1);next.splice(to,0,moved);return next;});}else setPartPositions(old=>old.map((slot,index)=>index===from?to:slot));}} onDragEnd={moved=>{if(moved)setDragHint("已调整位置");}}/></div>{dragHint&&<p className="preview-drag-hint" role="status">{dragHint} · 可点「编辑」继续调整</p>}</section><section className="config-card card"><header><h2>配置清单</h2><button onClick={edit}>编辑</button></header>{rows.map(([icon,name,spec,count],index)=><div key={`${name}-${index}`}><Asset src={icon} alt={name}/><strong>{name}</strong><em>{spec}</em><span>{count}</span></div>)}</section>
    <section className="trust-card card" aria-label="品质与信任"><header><h2>品质与信任</h2></header><div className="trust-grid"><div className="trust-item"><span className="trust-icon"><UiIcon name="shield"/></span><div><strong>鉴定证书</strong><p>每件作品随附天然水晶鉴定证书</p></div></div><div className="trust-item"><span className="trust-icon"><UiIcon name="pin"/></span><div><strong>产地溯源</strong><p>{originList.length?originList.join("；"):"天然水晶，产地信息以随附证书为准"}</p></div></div><div className="trust-item"><span className="trust-icon"><UiIcon name="crystal"/></span><div><strong>微距细节</strong><p>实拍珠体纹理与光泽</p></div><div className="trust-macro-row">{beadImages.map(bead=><Asset key={bead.image} src={bead.image||""} alt={bead.title}/>)}</div></div><div className="trust-item"><span className="trust-icon"><UiIcon name="refresh"/></span><div><strong>断线免费重穿</strong><p>1 年内非人为断线，凭订单免费重穿</p></div></div></div></section>
    <form className="wrist-editor card" noValidate onSubmit={event=>{event.preventDefault();confirmDesign();}}>
      <label>手围（cm）<input ref={wristInput} aria-label="目标手围" aria-invalid={!!wristError} aria-describedby="wrist-guidance" type="number" min="10" max="25" step="0.5" value={wristDraft} onChange={event=>{setWristDraft(event.target.value);setWristError("");}}/></label>
      <p id="wrist-guidance" role={wristError?"alert":undefined}>{wristError||"按实际手围填写，下一步自动保存。"}</p>
      <div className="fit-summary"><strong>估算内围约 {estimatedInner.toFixed(1)}cm</strong><p>{validWrist?fitAdvice(estimatedInner,draftWrist):"填写有效手围后可查看尺寸建议。"}</p><button type="button" className="outline fit-adjust" onClick={adjustFit} disabled={!beads.length}>按手围调整珠数</button><small>参考松量为手围 +0.5cm，仅增减主珠。{fitDisclaimer}</small></div>
    </form>
    <p className="material-note">{crystalDisclaimer}</p>
    <button className="outline preview-zoom-trigger" onClick={()=>setZoomOpen(true)}>放大查看成品图</button>
    {zoomOpen&&<H5Dialog title={title} centered className="product-zoom" onClose={()=>setZoomOpen(false)}><BraceletPreview fill className="preview-stage" beads={beads} parts={parts} partPositions={partPositions} cord={cord}/><p className="material-note">{title} · {crystalDisclaimer}</p></H5Dialog>}
    {renameOpen&&onRename&&<H5Dialog title="给作品起个名字" onClose={()=>setRenameOpen(false)}><form onSubmit={event=>{event.preventDefault();const value=renameDraft.trim();if(!value)return;onRename(value);setRenameOpen(false);}}><input aria-label="作品名称" maxLength={40} value={renameDraft} onChange={event=>setRenameDraft(event.target.value)}/><PrimaryButton>保存名称</PrimaryButton></form></H5Dialog>}
    <footer className="preview-footer"><div className="preview-total">总价：<strong>¥{total.toFixed(2)}</strong></div><PrimaryButton onClick={confirmDesign}>下一步，填写定制信息</PrimaryButton></footer></main>;
}

function AiGenerating({ pending, error, retry, back, culture }: { pending: boolean; error: string; retry: () => void; back: () => void; culture: boolean }) {
  const hero=useContent().home.heroImage;
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!pending) return;
    const id = window.setInterval(() => setElapsed(value => value + 1), 1000);
    return () => window.clearInterval(id);
  }, [pending]);
  return <main className="screen ai-screen">
    <Topbar title="AI 生成手串" onBack={back} />
    <section className="ai-hero"><Asset src={hero} alt="自然光下的水晶手串搭配" /></section>
    {pending ? <>
      <section className="center-copy"><h2>正在为你搭配手串</h2><p>按你的偏好选择珠子、配件和线材</p></section>
      <section className="step-card card" role="status"><div className="process-row done"><Asset src={`${I}/01-ai-generating/02-step-parse-complete.png`} /><div><strong>测评已提交</strong><small>风格、颜色和手围已送达</small></div><span>✓</span></div><div className="process-line" />{culture&&<><div className="process-row done"><UiIcon name="ai" /><div><strong>五行喜用已解析</strong><small>按出生资料推算喜用方向</small></div><span>✓</span></div><div className="process-line" /></>}<div className="process-row active"><Asset src={`${I}/01-ai-generating/03-step-crystal-energy.png`} /><div><strong>正在生成方案</strong><small>搭配结果完成后会自动展示</small></div></div></section>
      <div className="ai-wait"><span className="ai-spinner" aria-hidden="true" /><p>已等待 {elapsed} 秒{elapsed > 20 ? "，请再稍等一会儿" : ""}</p><button onClick={back}>取消并返回测评</button></div>
    </> : <section className="ai-failure card"><h2>{error ? "暂时未能生成" : "请先完成测评"}</h2><p role={error ? "alert" : undefined}>{error || "选择你的偏好后即可生成手串方案。"}</p>{error && <PrimaryButton onClick={retry}>重新尝试</PrimaryButton>}<button className="plain-back" onClick={back}>返回修改偏好</button></section>}
  </main>;
}

type Address = { id:string; name:string; phone:string; detail:string };
type Blessing = { enabled:boolean; text:string };
type SavedDesign = { beads:number[]; parts:number[]; partPositions:number[]; cord:number; title:string; titleTouched?:boolean; wristSize:number; catalog?:PreviewCatalog };
type StoredDesign = SavedDesign & {id:string;updatedAt:number;catalog:PreviewCatalog};
type BirthProfile = { birthDate:string;birthHour?:number;cultureEnabled:boolean };
const emptyProfile:BirthProfile={birthDate:"",cultureEnabled:false};
// Partial remap: materials whose identity (title+size+image) still exists in
// the latest catalog are kept, the rest are dropped and counted. Returning
// null means nothing recoverable remained. Callers decide: the transient guest
// draft keeps what survives (with a toast), while saved works stay all-or-
// nothing so a persistent design is never silently rewritten.
function remapDesign(work:SavedDesign,catalog:PreviewCatalog):{design:SavedDesign;dropped:number}|null {
  if(!work.catalog)return {design:work,dropped:0};
  const old=work.catalog;
  const remap=(oldItems:Record<string,{title:string;image?:string;size?:string}>,latest:Record<string,{title:string;image?:string;size?:string}>,id:number)=>Number(Object.entries(latest).find(([,item])=>item.title===oldItems[id]?.title&&item.size===oldItems[id]?.size&&item.image===oldItems[id]?.image)?.[0]??-1);
  let dropped=0;
  const beadMap:number[]=[];
  const beads:number[]=[];
  work.beads.forEach((id,oldIndex)=>{
    const next=remap(old.beads,catalog.beads,id);
    if(next<0){dropped+=1;return;}
    beadMap[oldIndex]=beads.length;
    beads.push(next);
  });
  const parts:number[]=[];
  const partPositions:number[]=[];
  work.parts.forEach((id,j)=>{
    const nextPart=remap(old.parts,catalog.parts,id);
    const nextPos=beads.length?beadMap[work.partPositions[j]]:undefined;
    if(nextPart<0||nextPos===undefined){dropped+=1;return;}
    parts.push(nextPart);
    partPositions.push(nextPos);
  });
  if(!beads.length&&!parts.length)return null;
  const cord=remap(old.cords,catalog.cords,work.cord);
  return {design:{...work,beads,parts,partPositions,cord:cord<0?0:cord,catalog},dropped};
}
type SavedSession = { addresses:Address[]; index:number; coupons:number[]; orders:string[] };
const isIndexArray = (value:unknown):value is number[] => Array.isArray(value)&&value.every(item=>Number.isInteger(item)&&item>=0);
const isAddress = (value:unknown):value is Address => !!value&&typeof value==="object"&&typeof (value as Address).id==="string"&&typeof (value as Address).name==="string"&&typeof (value as Address).phone==="string"&&typeof (value as Address).detail==="string";
let addressSeq = 0;
const makeAddressId = () => `addr-${Date.now().toString(36)}-${++addressSeq}`;

function ProfileEditor({profile,onSave,cloud=false}:{profile:BirthProfile;onSave:(value:BirthProfile)=>void;cloud?:boolean}) {
  const [draft,setDraft]=useState(profile);
  const [error,setError]=useState("");
  return <form className="profile-editor card" onSubmit={event=>{event.preventDefault();if(draft.birthDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(draft.birthDate)||draft.birthDate>new Date().toISOString().slice(0,10)||draft.birthDate<"1900-01-01")){setError("请填写1900年至今的有效公历日期");return;}if(draft.cultureEnabled&&!draft.birthDate){setError("启用文化参考前，请填写出生日期");return;}setError(cloud?"信息已更新，正在同步到账号":"已保存到当前设备");onSave(draft);}}><h3>我的信息</h3><label>出生日期（公历，可选）<input type="date" min="1900-01-01" max={new Date().toISOString().slice(0,10)} value={draft.birthDate} onChange={event=>setDraft({...draft,birthDate:event.target.value})}/></label><label>出生时辰（北京时间，可选）<select value={draft.birthHour??""} onChange={event=>setDraft({...draft,birthHour:event.target.value===""?undefined:Number(event.target.value)})}><option value="">未知 / 不填写</option>{["子时 23–01","丑时 01–03","寅时 03–05","卯时 05–07","辰时 07–09","巳时 09–11","午时 11–13","未时 13–15","申时 15–17","酉时 17–19","戌时 19–21","亥时 21–23"].map((label,index)=><option key={index} value={index*2}>{label}</option>)}</select></label><label className="culture-opt"><input type="checkbox" checked={draft.cultureEnabled} onChange={event=>setDraft({...draft,cultureEnabled:event.target.checked})}/>允许用于传统文化搭配参考</label><p className="muted">{cloud?"资料保存在当前账号，可跨设备同步。":"资料仅保存在当前浏览器。"}仅在你启用测评参考时传给生成服务；不用于订单。未填写时辰不推算时柱，不预测健康或确定运势。</p>{error&&<p role="status">{error}</p>}<div className="profile-actions"><button type="button" className="outline" onClick={()=>{setDraft(emptyProfile);onSave(emptyProfile);setError("已清除出生资料");}}>清除资料</button><PrimaryButton>保存信息</PrimaryButton></div></form>;
}

function StoryCard({design}:{design:SavedDesign}) {
  const content=useContent();
  const [poster,setPoster]=useState("");const [busy,setBusy]=useState(false);const [error,setError]=useState("");
   const catalog=design.catalog??previewCatalog(content);
   const crystals=[...new Set(design.beads.map(index=>catalog.beads[index]?.title).filter(Boolean))];
  const profiles=content.diy.crystalProfiles.filter(profile=>crystals.includes(profile.name));
  const generate=async()=>{
    setBusy(true);setError("");
    try {
      const canvas=document.createElement("canvas");canvas.width=750;canvas.height=1000;const ctx=canvas.getContext("2d");if(!ctx)throw new Error("当前浏览器无法生成图片");
      ctx.fillStyle="#FAF8F4";ctx.fillRect(0,0,750,1000);ctx.fillStyle="#51463d";ctx.textAlign="center";ctx.font="600 38px sans-serif";ctx.fillText("晶予 · 我的水晶故事",375,90);
       const scene=braceletLayout(design.beads,design.parts,design.partPositions,catalog);
       ctx.strokeStyle=catalog.cords[design.cord]?.color||"#c8b6d3";ctx.lineWidth=3;ctx.beginPath();ctx.arc(75+scene.centerX*6,145+scene.centerY*6,scene.radius*6,0,Math.PI*2);ctx.stroke();
      for(const piece of scene.pieces){const image=await new Promise<HTMLImageElement>((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error("手串图片加载失败，请重试"));img.src=piece.image;});const b=piece.spec.bounds;ctx.save();ctx.translate(75+piece.x*6,145+piece.y*6);ctx.rotate(piece.angle*Math.PI/180);const w=piece.width*6,h=piece.height*6;ctx.drawImage(image,b.x*image.width,b.y*image.height,b.width*image.width,b.height*image.height,-w/2,-h/2,w,h);ctx.restore();}
      ctx.fillStyle="#51463d";ctx.font="600 34px sans-serif";ctx.fillText(design.title.slice(0,18),375,800);ctx.font="24px sans-serif";ctx.fillText(crystals.slice(0,4).join(" · "),375,855);ctx.fillStyle="#75695e";ctx.font="21px sans-serif";ctx.fillText("把喜欢的色彩，戴进日常。",375,912);setPoster(canvas.toDataURL("image/png"));
    }catch(cause){setError(cause instanceof Error?cause.message:"生成失败，请重试");}finally{setBusy(false);}
  };
  return <section className="story-card card"><small>CRYSTAL STORY</small><h3>{design.title}</h3><p>每一颗色彩，都藏着一份你为自己选择的心意。</p><div className="tags">{crystals.map(name=><span key={name}>{name}</span>)}</div>{profiles.map(profile=><p key={profile.id}><strong>{profile.name}</strong> · {profile.symbolism}</p>)}<PrimaryButton disabled={busy||!design.beads.length} onClick={()=>void generate()}>{busy?"正在绘制你的手串…":"生成我的故事卡"}</PrimaryButton>{error&&<p role="alert">{error}</p>}{poster&&<H5Dialog title="我的水晶故事卡" centered onClose={()=>setPoster("")}><img className="poster-img" src={poster} alt={`${design.title} 水晶故事卡`}/><a className="story-download" href={poster} download="jingyu-story.png">下载故事卡</a><p className="tip">也可长按图片保存，卡片不包含订单号或个人资料。</p></H5Dialog>}</section>;
}

function AddressEditor({ value, onSave, onCancel }: { value:Address; onSave:(address:Address)=>void; onCancel:()=>void }) {
  const [draft,setDraft]=useState(value);
  const [error,setError]=useState("");
  const id=useId();
  return <form className="address-editor card" onSubmit={event=>{
    event.preventDefault();
    const next={...draft,name:draft.name.trim(),phone:draft.phone.trim(),detail:draft.detail.trim()};
    const invalid=!next.name?"name":!next.phone||(next.phone!==value.phone&&!/^1\d{10}$/.test(next.phone))?"phone":!next.detail?"detail":"";
    if(invalid){setError(invalid==="name"?"请填写收货人姓名":invalid==="phone"?"请填写有效的 11 位手机号":"请填写详细收货地址");event.currentTarget.querySelector<HTMLElement>(`[name="${invalid}"]`)?.focus();return;}
    setError("");onSave(next);
  }} noValidate><h3>{value.detail?"修改收货地址":"新增收货地址"}</h3>
    <label htmlFor={`${id}-name`}>收货人<input id={`${id}-name`} name="name" autoComplete="name" maxLength={40} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})} placeholder="收货人姓名" required/></label>
    <label htmlFor={`${id}-phone`}>手机号<input id={`${id}-phone`} name="phone" autoComplete="tel" value={draft.phone} onChange={e=>setDraft({...draft,phone:e.target.value})} placeholder="11 位手机号" inputMode="tel" maxLength={11} required/></label>
    <label htmlFor={`${id}-detail`}>详细地址<textarea id={`${id}-detail`} name="detail" autoComplete="street-address" maxLength={200} value={draft.detail} onChange={e=>setDraft({...draft,detail:e.target.value})} placeholder="省市区、街道及门牌号" required/></label>
    {error&&<p className="address-error" role="alert">{error}</p>}<div><button type="button" onClick={onCancel}>取消</button><PrimaryButton>保存地址</PrimaryButton></div>
  </form>;
}

function AddressBook({ addresses, addressIndex, onSelect, onAdd, onEdit, onRemove, onClose }: { addresses:Address[]; addressIndex:number; onSelect:(index:number)=>void; onAdd:()=>void; onEdit:(address:Address)=>void; onRemove:(id:string)=>void; onClose:()=>void }) {
  const [deleting,setDeleting]=useState<Address|null>(null);
  return (
    <section className="address-book card">
      <header className="address-book-head"><h3>收货地址</h3><button className="text-action" onClick={onClose}>完成</button></header>
      <div className="address-list">
        {addresses.map((item,index)=>(
          <article className={`address-item ${index===addressIndex?"selected":""}`} key={item.id}>
            <button className="address-main" onClick={()=>onSelect(index)} aria-pressed={index===addressIndex}>
              <span className="address-radio" aria-hidden="true">{index===addressIndex?"✓":""}</span>
              <span className="address-text">
                <span className="address-line"><strong>{item.name}</strong><span>{item.phone}</span>{index===addressIndex&&<em className="address-default">默认</em>}</span>
                <span className="address-detail">{item.detail}</span>
              </span>
            </button>
            <span className="address-actions"><button onClick={()=>onEdit(item)}>编辑</button><button onClick={()=>setDeleting(item)}>删除</button></span>
          </article>
        ))}
        {!addresses.length&&<p className="tip">还没有收货地址，点击下方新增。</p>}
      </div>
      <PrimaryButton className="address-add" onClick={onAdd}>＋ 新增收货地址</PrimaryButton>
      {deleting&&<H5Dialog title="删除这个地址？" centered onClose={()=>setDeleting(null)} footer={<PrimaryButton onClick={()=>{onRemove(deleting.id);setDeleting(null);}}>确认删除</PrimaryButton>}><p>{deleting.name} · {deleting.detail}</p><p className="muted">已提交订单的收货资料不受影响。</p></H5Dialog>}
    </section>
  );
}

function Checkout({ back, gift, pay, beads, parts, partPositions, cord, title, address, setAddress, giftIndex, blessing, wristSize = 16, note, setNote, claimedCoupons, couponIndex, setCouponIndex, claimCoupon, submitting=false, submitError="" }: { back: () => void; gift: () => void; pay: () => void; beads:number[]; parts:number[]; partPositions:number[]; cord:number; title:string; address:Address; setAddress:(address:Address)=>void; giftIndex:number; blessing:Blessing; wristSize?:number; note:string; setNote:(value:string)=>void; claimedCoupons:number[]; couponIndex:number; setCouponIndex:(index:number)=>void;claimCoupon?:(index:number)=>void;submitting?:boolean;submitError?:string }) {
  const siteContent=useContent(); const checkoutContent=siteContent.checkout; const beadCatalog=siteContent.diy.beads; const accessoryItems=accessoryCatalog(siteContent); const cordItem=siteContent.diy.cords[cord]; const selectedGift=checkoutContent.gifts[giftIndex];
  const [panel,setPanel]=useState("");
  const productTotal=beads.reduce((sum,index)=>sum+(beadCatalog[index]?.price??0),0)+parts.reduce((sum,index)=>sum+(accessoryItems[index-1]?.price??8),0)+(cordItem?.price??cordOptions[cord]?.price??0);
  const giftPrice=selectedGift?.price??giftOptions[giftIndex]?.price??0;
  const discount=couponDiscount(siteContent,couponIndex,productTotal);
  const total=productTotal+giftPrice-discount;
  const eligibleCoupons=siteContent.newcomer.coupons.map((_,index)=>index).filter(index=>productTotal>=couponMinimum(siteContent,index));
  return (
    <main className="screen checkout-screen">
       <Topbar title={checkoutContent.title} onBack={submitting?undefined:back} />
       <fieldset className="checkout-fields" disabled={submitting}>
       <button className="address-card card" onClick={()=>setPanel("address")}><Asset src={`${I}/04-checkout/02-address-pin.png`} /><div><strong>{address.detail?`${address.name}　${address.phone}`:"请填写收货地址"}</strong><span>{address.detail||"填写姓名、手机号与详细地址后才能提交订单"}</span></div><b>{address.detail?"修改":"新增"} ›</b></button>
      {panel==="address"&&<AddressEditor value={address} onSave={value=>{setAddress(value);setPanel("");}} onCancel={()=>setPanel("")}/>} 
      <section className="product-card dynamic card"><div className="product-design"><DesignMiniPreview beads={beads} parts={parts} partPositions={partPositions} cord={cord}/></div><div><h3>{title}</h3><p>手围{wristSize}cm · {beads.length}颗 · {cordItem?.title||cordOptions[cord]?.name||"线材"}</p><strong>¥{productTotal}</strong><span className="badge">专属定制</span></div><b>× 1</b></section>
      <section className="checkout-options card">
        <button onClick={()=>setPanel(panel==="custom"?"":"custom")}><Asset src={`${I}/04-checkout/03-custom-note.png`} /><span>定制说明</span><em>{panel==="custom"?"收起":"制作安排以确认为准"}</em></button>
        {panel==="custom"&&<div className="checkout-inline-panel">{checkoutContent.productionNote}</div>}
        <button className="gift-row" onClick={gift}><Asset className="gift-thumb" src={selectedGift?.image||`${I}/04-checkout/04-gift.png`} alt={selectedGift?.title||"礼盒包装"} /><span>礼盒包装</span><em>{selectedGift?.title||giftOptions[giftIndex]?.name||"礼盒"} +¥{giftPrice}　›</em></button>
        <button onClick={()=>setPanel(panel==="note"?"":"note")}><Asset src={`${I}/04-checkout/05-order-note.png`} /><span>订单备注</span><em>{note||"选填，给手作师留言"}</em></button>
        {panel==="note"&&<input className="checkout-note-input" value={note} onChange={(e)=>setNote(e.target.value)} maxLength={40} placeholder="例如：吊坠靠近扣头放置" />}
      </section>
      {blessing.enabled && blessing.text && <p className="blessing-preview">祝福卡：{blessing.text}</p>}
      <section className="coupon-row card" ><button className="coupon-entry" onClick={()=>setPanel(panel==="coupon"?"":"coupon")}><Asset src={`${I}/04-checkout/06-coupon.png`} /><span>优惠券</span><em>{couponIndex>=0&&discount>0?`已减 ¥${discount}　›`:`已领取 ${claimedCoupons.length} 张 · 当前可用 ${eligibleCoupons.length} 张　›`}</em></button>
       {panel==="coupon"&&<div className="coupon-panel">{[...siteContent.newcomer.coupons.map((_,index)=>index),-1].map(index=>{const shortfall=couponMinimum(siteContent,index)-productTotal;return <button key={index} disabled={index>=0&&shortfall>0} className={couponIndex===index?"selected":""} onClick={()=>{if(index>=0&&!claimedCoupons.includes(index))claimCoupon?.(index);setCouponIndex(index);setPanel("");}}>{index<0?"不使用优惠券":`满 ¥${couponMinimum(siteContent,index)} 减 ¥${siteContent.newcomer.coupons[index]?.price??0}${shortfall>0?` · 还差 ¥${shortfall.toFixed(2)}`:claimedCoupons.includes(index)?" · 使用":" · 领取并使用"}`}</button>;})}<p className="tip">公开优惠，可直接领取并使用，不含礼盒费用。</p></div>}</section>
      <section className="summary-card card"><p><span>商品金额</span><b>¥{productTotal}</b></p><p><span>礼盒包装</span><b>¥{giftPrice}</b></p><p><span>运费</span><b>¥0</b></p>{discount>0&&<p><span>优惠券减免</span><b>-¥{discount}</b></p>}<hr /><p className="total"><span>合计</span><b>¥{total}</b></p></section>
      </fieldset>
      <p className="submission-note">仅提交定制需求，不会扣款。主理人确认配置、金额与付款方式后再制作。</p>
      <p className="material-note">{crystalDisclaimer}</p>
      {submitError&&<p className="submit-error" role="alert">{submitError} · 请重试，重复提交不会产生重复订单。</p>}
       <footer className="checkout-footer"><div>订单金额：<strong>¥{total.toFixed(2)}</strong></div><PrimaryButton disabled={submitting} onClick={()=>{if(!address.name.trim()||!/^1\d{10}$/.test(address.phone)||!address.detail.trim()){setPanel("address");return;}if(couponIndex>=0&&(!siteContent.newcomer.coupons[couponIndex]||productTotal<couponMinimum(siteContent,couponIndex))){setCouponIndex(-1);setPanel("coupon");return;}pay();}}>{submitting?"正在提交…":"提交定制需求"}</PrimaryButton></footer>
    </main>
  );
}

const giftOptions = [
  { name: "简约束口袋", note: "轻便环保", price: 6, image: "01-pink-drawstring-pouch.png" },
  { name: "晶予经典礼盒", note: "丝带包装 · 附赠祝福卡", price: 12, image: "02-classic-lavender-gift-box.png" },
  { name: "紫韵臻选礼盒", note: "高级绒布内衬 · 附赠祝福卡", price: 18, image: "03-premium-purple-gift-box.png" },
];

function GiftSheet({ back, confirm, checkoutProps }: { back: () => void; confirm: (selected:number, blessing:Blessing) => void; checkoutProps:React.ComponentProps<typeof Checkout> }) {
  const gifts=useContent().checkout.gifts;
  const [selected, setSelected] = useState(checkoutProps.giftIndex);
  const [card, setCard] = useState(checkoutProps.blessing.enabled);
  const [blessingText, setBlessingText] = useState(checkoutProps.blessing.text.slice(0,30));
  return <H5Dialog title="选择礼盒包装" onClose={back} className="gift-sheet" footer={<PrimaryButton onClick={()=>confirm(selected, { enabled:card, text:blessingText })}>确认选择 · ¥{gifts[selected]?.price}</PrimaryButton>}>
    <div className="gift-list">{gifts.map((item, index) => <button aria-pressed={selected===index} className={`gift-option ${selected === index ? "selected" : ""}`} key={item.title} onClick={() => setSelected(index)}><Asset src={item.image||""} alt="" /><div>{index === 2 && <small>推荐</small>}<strong>{item.title}</strong><span>{item.subtitle}</span><b>¥{item.price}</b></div><i aria-hidden="true">{selected === index ? "✓" : ""}</i></button>)}</div>
    <div className="blessing"><div><strong>代写祝福卡</strong><button aria-label="代写祝福卡" role="switch" aria-checked={card} className={`switch ${card ? "on" : ""}`} onClick={() => setCard(!card)}><i /></button></div>{card && <><label className="blessing-label" htmlFor="blessing-text">祝福内容</label><div className="blessing-editor"><textarea id="blessing-text" aria-describedby="blessing-limit" value={blessingText} onChange={event=>setBlessingText(event.target.value.slice(0,30))} maxLength={30} placeholder="写下你的祝福"/><span id="blessing-limit" className="blessing-limit" aria-live="polite">{blessingText.length}/30 字</span></div></>}</div>
  </H5Dialog>;
}


function PaymentSuccess({ orders, home, beads, parts, partPositions, cord, title, giftIndex, orderNo, couponIndex, snapshot, submitted }: { orders: () => void; home: () => void; beads:number[]; parts:number[]; partPositions:number[]; cord:number; title:string; giftIndex:number; orderNo:string; couponIndex:number;snapshot:PublicOrder|null;submitted:SavedDesign|null }) {
  const content=useContent(); const gift=content.checkout.gifts[giftIndex]; const beadCatalog=content.diy.beads; const accessoryItems=accessoryCatalog(content); const cordItem=content.diy.cords[cord];
  const productTotal=beads.reduce((sum,index)=>sum+(beadCatalog[index]?.price??0),0)+parts.reduce((sum,index)=>sum+(accessoryItems[index-1]?.price??8),0)+(cordItem?.price??cordOptions[cord]?.price??0);
  const discount=couponDiscount(content,couponIndex,productTotal);
  const total=snapshot?.total??productTotal-discount+(gift?.price??giftOptions[giftIndex]?.price??0);
  return (
    <main className="screen success-screen">
      <Topbar title="订单已提交" onBack={home} />
      <section className="success-hero"><div className="success-mark"><UiIcon name="check"/></div><h2>定制需求已收到</h2><p>尚未付款，等待主理人确认后安排制作</p></section>
       <section className="success-product dynamic card"><div className="product-design"><DesignMiniPreview beads={submitted?.beads??beads} parts={submitted?.parts??parts} partPositions={submitted?.partPositions??partPositions} cord={submitted?.cord??cord} catalog={submitted?.catalog}/></div><div><h3>{submitted?.title??title}</h3><span className="order-number">订单号：{orderNo||"—"}</span><strong>订单金额　¥{total.toFixed(2)}</strong><small>{snapshot?.giftName||gift?.title||"礼盒"}</small></div></section>
      <section className="order-progress card"><h3>{ORDER_STATUS_LABELS[(snapshot?.status||"submitted") as OrderStatus]}</h3><ol className="success-next"><li><span className="step-num">1</span><strong>核对材料</strong></li><li><span className="step-num">2</span><strong>确认配置</strong></li><li><span className="step-num">3</span><strong>安排制作</strong></li></ol></section>
      <div className="success-actions"><button className="outline" onClick={orders}>查看订单</button><PrimaryButton onClick={home}>返回首页</PrimaryButton></div>
       {orderNo&&snapshot&&submitted&&<StoryCard design={submitted}/>}
      <p className="reassure">每一颗都用心 · 支持进度查询</p>
    </main>
  );
}

function MyDesigns({ back, home, inspiration, cart, restart, gift, orders, addresses, addressIndex, onSelectAddress, onAddAddress, onUpdateAddress, onRemoveAddress, works, onOpen, onRename, onCopy, onDelete, profile, onProfile, account, onAccount, copiedId }: { back: () => void; home:()=>void; inspiration: () => void; cart:()=>void; restart: () => void; gift:()=>void; orders:()=>void; addresses:Address[]; addressIndex:number; onSelectAddress:(index:number)=>void; onAddAddress:(address:Address)=>void; onUpdateAddress:(address:Address)=>void; onRemoveAddress:(id:string)=>void; works:StoredDesign[]; onOpen:(design:StoredDesign)=>void;onRename:(id:string,title:string)=>void;onCopy:(design:StoredDesign)=>void;onDelete:(id:string)=>void;profile:BirthProfile;onProfile:(profile:BirthProfile)=>void;account:SignedAccount|null;onAccount:()=>void;copiedId:string }) {
  const { navigation: nav, brand } = useContent();
  const [selectedIds,setSelectedIds]=useState<string[]>([]);
  const [manage,setManage]=useState(false);
  const [rename,setRename]=useState<StoredDesign|null>(null);
  const [name,setName]=useState("");
  const [confirmDelete,setConfirmDelete]=useState(false);
  const [addressView,setAddressView]=useState<""|"list"|"form">("");
  const [formAddress,setFormAddress]=useState<Address|null>(null);
  const entries=[
    {key:"cart",label:nav.cart,image:`${U}/01-home/22-bottom-nav-4.png`,onClick:cart},
    {key:"address",label:"收货地址",image:`${I}/04-checkout/02-address-pin.png`,onClick:()=>setAddressView("list")},
    {key:"orders",label:"我的订单",image:`${I}/04-checkout/05-order-note.png`,onClick:orders},
    {key:"coupon",label:"优惠券",image:`${I}/04-checkout/06-coupon.png`,onClick:gift},
  ];
  return (
    <main className="screen designs-screen">
      <Topbar title="我的" onBack={back} />
      <section className="account-bar">
        <button className="account-avatar-button" aria-label={account?"管理我的账号":"注册或登录账号"} onClick={onAccount}><Asset className="account-avatar" src={brand.logo} alt="" /></button>
        <div className="account-info"><strong>{account?account.user.username:"我的灵感空间"}</strong>{account&&<span>账号专属空间 · 跨设备同步</span>}<button className="text-action" onClick={onAccount}>{account?"管理账号":"注册 / 登录"}<UiIcon name="next"/></button></div>
      </section>
      <nav className="quick-entries" aria-label="我的快捷入口">
        {entries.map(({key,label,image,onClick}) => <button key={key} onClick={onClick}><span className="quick-icon"><Asset src={image}/></span><span className="quick-label">{label}</span></button>)}
      </nav>
      <details className="profile-summary card"><summary><span><strong>我的信息</strong><small>选填 · 用于传统文化搭配参考</small></span></summary><ProfileEditor cloud={!!account} profile={profile} onSave={onProfile}/></details>
      {addressView==="list"&&<AddressBook addresses={addresses} addressIndex={addressIndex} onSelect={onSelectAddress} onAdd={()=>{setFormAddress({id:makeAddressId(),name:"",phone:"",detail:""});setAddressView("form");}} onEdit={item=>{setFormAddress(item);setAddressView("form");}} onRemove={onRemoveAddress} onClose={()=>setAddressView("")}/>}
      {addressView==="form"&&formAddress&&<AddressEditor value={formAddress} onSave={value=>{if(addresses.some(item=>item.id===value.id))onUpdateAddress(value);else onAddAddress(value);setAddressView("list");}} onCancel={()=>setAddressView("list")}/>}
      <section className="my-designs">
        <header className="my-designs-head"><h2>我的设计 · {works.length}</h2>{works.length>0&&<button className="text-action" onClick={()=>{setManage(v=>!v);setSelectedIds([]);}}>{manage?"完成":"管理"}</button>}</header>
        {manage&&<div className="manage-toolbar"><button className="outline" onClick={()=>setSelectedIds(selectedIds.length===works.length?[]:works.map(item=>item.id))}>全选 / 取消</button><button className="outline" disabled={!selectedIds.length} onClick={()=>setConfirmDelete(true)}>删除选中 {selectedIds.length} 款</button></div>}
        <div className="design-list">{works.map(item=><article className={`design-card card ${manage?"managing":""} ${item.id===copiedId?"just-copied":""}`} key={item.id}>
          <button className="work-open" aria-label={manage?`选择作品：${item.title}`:`编辑作品：${item.title}`} aria-pressed={manage?selectedIds.includes(item.id):undefined} onClick={()=>manage?setSelectedIds(old=>old.includes(item.id)?old.filter(id=>id!==item.id):[...old,item.id]):onOpen(item)}/>
          <div className="product-design"><DesignMiniPreview beads={item.beads} parts={item.parts} partPositions={item.partPositions} cord={item.cord} catalog={item.catalog}/></div>
          <div className="work-info"><h3>{item.title}</h3><p>{item.beads.length} 颗 · {item.wristSize}cm</p><span>{new Date(item.updatedAt).toLocaleDateString("zh-CN")}</span>{manage&&<label className="work-selection"><input type="checkbox" checked={selectedIds.includes(item.id)} onChange={()=>setSelectedIds(old=>old.includes(item.id)?old.filter(id=>id!==item.id):[...old,item.id])}/>选择作品</label>}</div>
          {!manage&&<div className="work-actions"><button aria-label="改名" title="改名" onClick={()=>{setRename(item);setName(item.title);}}><UiIcon name="edit"/></button><button aria-label="复制" title="复制" onClick={()=>onCopy(item)}><UiIcon name="copy"/></button></div>}
        </article>)}</div>
        {!works.length&&<p className="tip">还没有作品，创建第一款手串，编辑会自动保存。</p>}
      </section>
      <PrimaryButton className="floating-add" onClick={restart}>＋ 新建设计</PrimaryButton>
      <AppNav active={nav.mine} onHome={home} onDiy={restart} onInspiration={inspiration} onMine={()=>{}} />
      {rename&&<H5Dialog title="给作品起个名字" onClose={()=>setRename(null)}><form onSubmit={event=>{event.preventDefault();if(!name.trim())return;onRename(rename.id,name.trim());setRename(null);}}><input aria-label="作品名称" maxLength={40} value={name} onChange={event=>setName(event.target.value)}/><PrimaryButton>保存名称</PrimaryButton></form></H5Dialog>}
      {confirmDelete&&<H5Dialog title="删除选中的作品？" centered onClose={()=>setConfirmDelete(false)}><p>将删除 {selectedIds.length} 款{account?"账号作品":"本机草稿"}，不影响已经提交的订单。</p><PrimaryButton onClick={()=>{selectedIds.forEach(onDelete);setSelectedIds([]);setConfirmDelete(false);}}>确认删除</PrimaryButton></H5Dialog>}
    </main>
  );
}

function Cart({back,edit,checkout,beads,parts,partPositions,cord,title,wristSize}: {back:()=>void;edit:()=>void;checkout:()=>void;beads:number[];parts:number[];partPositions:number[];cord:number;title:string;wristSize:number}) {
  const content=useContent();
  const total=schemeTotal(content,{beads,parts,cord});
  return <main className="screen cart-screen"><Topbar title={content.navigation.cart} onBack={back}/>{beads.length?<><section className="cart-design card"><DesignMiniPreview beads={beads} parts={parts} partPositions={partPositions} cord={cord}/><div><span className="badge">专属定制</span><h2>{title}</h2><p>{beads.length} 颗珠子 · {parts.length} 件配饰 · 手围 {wristSize}cm</p><strong>¥{total.toFixed(2)}</strong><button className="outline" onClick={edit}>继续编辑</button></div></section><p className="cart-note">结算时可选择礼盒、祝福语与收货地址。</p><section className="cart-checkout card"><div>合计<strong>¥{total.toFixed(2)}</strong></div><PrimaryButton onClick={checkout}>去结算</PrimaryButton></section></>:<section className="cart-empty card"><Asset src={`${U}/01-home/22-bottom-nav-4.png`}/><h2>购物车还没有搭配</h2><p>挑选喜欢的水晶，完成你的第一款专属设计。</p><PrimaryButton onClick={edit}>去设计手串</PrimaryButton></section>}</main>;
}

function NewcomerBenefits({ back, claimed, toggle }: { back: () => void; claimed: number[]; toggle: (index: number) => void }) {
  const content=useContent(); const newcomer=content.newcomer;
  return <main className="screen newcomer-screen">
     <Topbar title="搭配优惠" onBack={back} />
     <section className="newcomer-hero"><Asset src={`${U}/01-home/11-feature-icon-5.png`} alt="" /><div><h2>搭配优惠</h2><p>向所有用户开放，保存后在结算时选用。</p></div></section>
     <section className="coupon-list" aria-label="公开减免券">{newcomer.coupons.map((coupon,index)=>{const isClaimed=claimed.includes(index);return <article className={`coupon-card card ${isClaimed?"claimed":""}`} key={`${coupon.title}-${index}`}><div className="coupon-amount"><strong>¥{coupon.price??0}</strong><span>减免券</span></div><div className="coupon-info"><h3>满 ¥{couponMinimum(content,index)} 减 ¥{coupon.price??0}</h3><p>按商品金额计算，不含礼盒费用</p><small>公开优惠 · 无新人资格限制</small></div><button className="coupon-claim" disabled={isClaimed} aria-pressed={isClaimed} onClick={()=>toggle(index)}>{isClaimed?"已领取":"立即领取"}</button></article>;})}</section>
    <p className="tip">公开优惠，可保存到当前设备后在结算选用。满减门槛以券标题和商品金额为准；不核验新人资格，不核销，不设虚构有效期。</p>
  </main>;
}

type PublicOrder = { orderNo: string; shortCode?: string; status: string; title: string; total: number; createdAt: number; statusUpdatedAt?:number; itemCount: number; giftName: string; items?:{name:string;spec:string;price:number;count:number}[];design?:{wristSize:number;productTotal:number;giftPrice:number;discount:number;couponName:string} };

function MyOrders({ back, orderNos, cloud=false }: { back: () => void; orderNos: string[]; cloud?:boolean }) {
  const [rows,setRows]=useState<Record<string,PublicOrder|string>>({});
  const [nonce,setNonce]=useState(0);
  const [copyMessage,setCopyMessage]=useState("");
  useEffect(()=>{
    let cancelled=false;
    void (async()=>{
      const entries=await Promise.all(orderNos.map(async (orderNo)=>{
        try {
          const response=await fetch(`/api/orders/${orderNo}`,{cache:"no-store"});
          const result=await response.json();
          if(!response.ok)return [orderNo,String(result.error||"查询失败")] as [string,PublicOrder|string];
          return [orderNo,result as PublicOrder] as [string,PublicOrder|string];
        } catch { return [orderNo,"网络异常，请稍后重试"] as [string,PublicOrder|string]; }
      }));
      if(!cancelled)setRows(Object.fromEntries(entries));
    })();
    return ()=>{cancelled=true;};
  },[orderNos,nonce]);
  return <main className="screen orders-screen">
    <Topbar title="我的订单" onBack={back} action={<button className="pill" onClick={()=>{setRows({});setNonce(value=>value+1);}}>刷新</button>} />
    {!orderNos.length&&<section className="cart-empty card"><Asset src={`${U}/01-home/22-bottom-nav-4.png`} alt="" /><h2>还没有订单</h2><p>完成一次定制后，可在这里查询制作进度。</p></section>}
    <section className="order-list">{orderNos.map(orderNo=>{
      const row=rows[orderNo];
      const code=typeof row==="object"?(row.shortCode||orderNo.slice(-6)):orderNo.slice(-6);
      return <article className="order-card card" key={orderNo}>
        <header><span>{code}</span>{typeof row==="object"?<em className={`order-status order-status-${row.status}`}>{ORDER_STATUS_LABELS[row.status as OrderStatus]||row.status}</em>:row===undefined?<em className="order-status">查询中…</em>:null}
        </header>
        {typeof row==="object"?<><h3>{row.title}</h3><div className="order-price-row"><strong>¥{row.total.toFixed(2)}</strong><em>尚未付款</em></div><p>{row.itemCount} 颗珠子 · {row.giftName} · {new Date(row.createdAt).toLocaleString("zh-CN",{hour12:false})}</p><details><summary>查看配置与金额明细</summary>{row.items?.map((item,index)=><p key={index}>{item.name} · {item.spec} × {item.count} · ¥{(item.price*item.count).toFixed(2)}</p>)}{row.design&&<><p>手围 {row.design.wristSize}cm · 商品 ¥{row.design.productTotal.toFixed(2)}</p><p>礼盒 ¥{row.design.giftPrice.toFixed(2)} · 优惠 -¥{row.design.discount.toFixed(2)}</p></>}{row.statusUpdatedAt&&<p>状态更新：{new Date(row.statusUpdatedAt).toLocaleString("zh-CN",{hour12:false})}</p>}</details><div className="order-card-actions"><button className="outline order-copy" onClick={()=>void navigator.clipboard.writeText(code).then(()=>setCopyMessage("订单号已复制")).catch(()=>setCopyMessage("无法自动复制，请长按上方订单号选择复制"))}>复制订单号</button></div></>:typeof row==="string"?<p className="address-error">{row}</p>:<p className="tip">查询中…</p>}
      </article>;
    })}</section>
    {copyMessage&&<p className="tip" role="status">{copyMessage}</p>}<p className="tip">{cloud?"新订单关联当前账号，可登录后跨设备查询。访客历史订单不会自动认领。":"订单记录保存在当前设备浏览器中；换设备可凭订单号向主理人查询。"}未接入在线支付，付款方式请与主理人确认。</p>
  </main>;
}

function HomeExperience({ account, onAccountChange }: { account: SignedAccount | null; onAccountChange: (next: AccountSnapshot) => void }) {
  const scope=account?`account.${account.user.id}.`:"";
  const readLocal=<T,>(key:string,validate:(value:unknown)=>value is T)=>loadJSON(key,validate,scope);
  const writeLocal=(key:string,value:unknown)=>saveJSON(key,value,scope);
  const [accountOpen,setAccountOpen]=useState(false);
  const content=useContent();
  const updateContent=useUpdateContent();
  const [applying,setApplying]=useState(false);
  const [applyError,setApplyError]=useState("");
  const applyRequest=useRef<AbortController|null>(null);
  const {page,navigate:setPage,goBack,returnTo}=useH5Navigation();
  const [recommendationBatch,setRecommendationBatch]=useState(0);
  const [recommendationTab,setRecommendationTab]=useState<InspirationTab>("推荐方案");
  const [savedDraft]=useState(()=>{const stored=account?null:readLocal("design",(value):value is SavedDesign=>{
    if(!value||typeof value!=="object")return false;
    const d=value as Record<string,unknown>;
    return isIndexArray(d.beads)&&isIndexArray(d.parts)&&isIndexArray(d.partPositions)&&Number.isInteger(d.cord)&&typeof d.title==="string"&&(d.titleTouched===undefined||typeof d.titleTouched==="boolean")&&typeof d.wristSize==="number"&&d.wristSize>=10&&d.wristSize<=25;
  });const remapped=stored?remapDesign(stored,previewCatalog(content)):null;return [remapped?remapped.design:null,remapped?.dropped??0] as const;});
  const savedDesign=savedDraft[0];
  const remapDropped=savedDraft[1];
  const [savedSession]=useState(()=>account?null:readLocal("session",(value):value is SavedSession=>{
    if(!value||typeof value!=="object")return false;
    const s=value as Record<string,unknown>;
    return Array.isArray(s.addresses)&&s.addresses.every(isAddress)&&Number.isInteger(s.index)&&isIndexArray(s.coupons)&&Array.isArray(s.orders)&&s.orders.every(orderNo=>typeof orderNo==="string"&&(/^(?:JY(?:\d{14}|\d{8}[a-f0-9]{32})|[a-hjkmnp-z2-9]{6})$/.test(orderNo)));
  }));
  const [diyDesign, setDiyDesign] = useState<number[]>(savedDesign?.beads??[]);
  const [diyParts, setDiyParts] = useState<number[]>(savedDesign?.parts??[]);
  const [diyPartPositions,setDiyPartPositions]=useState<number[]>(savedDesign?.partPositions??[]);
  const [diyCord, setDiyCord] = useState(savedDesign?.cord??0);
  const [designTitle,setDesignTitle]=useState(savedDesign?.title||"我的专属水晶手串");
  const [titleTouched,setTitleTouched]=useState(savedDesign?.titleTouched??(savedDesign?![ "","未命名设计","我的专属水晶手串"].includes(savedDesign.title):false));
  const [addresses,setAddresses]=useState<Address[]>(account?.data.addresses??savedSession?.addresses?.filter(item=>/^1\d{10}$/.test(item.phone))??[]);
  const [addressIndex,setAddressIndex]=useState(account?.data.index??savedSession?.index??0);
  const [selectedGift,setSelectedGift]=useState(2);
  const [blessing,setBlessing]=useState<Blessing>({enabled:true,text:""});
  const [claimedCoupons,setClaimedCoupons]=useState<number[]>(account?.data.coupons??savedSession?.coupons??[]);
  const [couponIndex,setCouponIndex]=useState(-1);
  const [orderNos,setOrderNos]=useState<string[]>(account?.orders??savedSession?.orders??[]);
  const toggleCoupon=(index:number)=>{setClaimedCoupons(old=>old.includes(index)?old:[...old,index]);setToast("优惠已保存，结算时可选用");};
  const address=addresses[addressIndex]??addresses[0]??{id:"",name:"",phone:"",detail:""};
  const updateAddress=(next:Address)=>setAddresses(old=>old.some(item=>item.id===next.id)?old.map(item=>item.id===next.id?next:item):[...old,{...next,id:next.id||makeAddressId()}]);
  const addAddress=(next:Address)=>setAddresses(old=>[...old,next]);
  const removeAddress=(id:string)=>{const index=addresses.findIndex(item=>item.id===id);const next=addresses.filter(item=>item.id!==id);setAddresses(next);setAddressIndex(prev=>prev>index?prev-1:Math.min(prev,Math.max(next.length-1,0)));};
  const selectAddress=(index:number)=>setAddressIndex(index);
  const [quizAnswers, setQuizAnswers] = useState<QuizAnswers | null>(()=>readLocal("quiz",(value):value is QuizAnswers=>{
    if(!value||typeof value!=="object")return false;
    const q=value as Record<string,unknown>;
    return Array.isArray(q.energies)&&q.energies.every(item=>typeof item==="string")&&typeof q.style==="string"&&typeof q.color==="string"&&typeof q.wristSize==="number";
  }));
  const [wristSize, setWristSize] = useState(savedDesign?.wristSize??16);
  const [profile,setProfile]=useState<BirthProfile>(()=>account?.data.profile??readLocal("profile",(value):value is BirthProfile=>!!value&&typeof value==="object"&&typeof (value as BirthProfile).birthDate==="string"&&typeof (value as BirthProfile).cultureEnabled==="boolean"&&((value as BirthProfile).birthHour===undefined||Number.isInteger((value as BirthProfile).birthHour)))??emptyProfile);
  const [works,setWorks]=useState<StoredDesign[]>(()=>account?.data.works??readLocal("works",(value):value is StoredDesign[]=>Array.isArray(value)&&value.every(item=>item&&typeof item.id==="string"&&typeof item.title==="string"&&(item.titleTouched===undefined||typeof item.titleTouched==="boolean")&&isIndexArray(item.beads)&&isIndexArray(item.parts)&&isIndexArray(item.partPositions)&&typeof item.cord==="number"&&typeof item.wristSize==="number"&&item.catalog?.beads&&item.catalog?.parts&&item.catalog?.cords))??[]);
  const [activeId,setActiveId]=useState(()=>account?crypto.randomUUID():readLocal("active",(value):value is string=>typeof value==="string")??"current");
  const [editorViews,setEditorViews]=useState<Record<string,EditorView>>({});
  const [copiedId,setCopiedId]=useState("");
  useEffect(()=>{if(!copiedId)return;const timer=window.setTimeout(()=>setCopiedId(""),3000);return()=>window.clearTimeout(timer);},[copiedId]);
  useEffect(()=>{saveJSON("profile",profile,scope);},[profile,scope]);
  useEffect(()=>{saveJSON("works",works,scope);},[works,scope]);
  useEffect(()=>{saveJSON("active",activeId,scope);},[activeId,scope]);
  const applyAccountData=(next:AccountData)=>{setWorks(next.works);setAddresses(next.addresses);setAddressIndex(next.index);setProfile(next.profile);setClaimedCoupons(next.coupons);setDiyDesign([]);setDiyParts([]);setDiyPartPositions([]);setDiyCord(0);setDesignTitle("我的专属水晶手串");setTitleTouched(false);setActiveId(crypto.randomUUID());setQuizAnswers(null);};
  const accountSync=useAccountSync(account,{works,addresses,index:addressIndex,profile,coupons:claimedCoupons},applyAccountData);
  useEffect(()=>{
    if(!diyDesign.length&&!diyParts.length)return;
    const catalog=previewCatalog(content);
    const timer=window.setTimeout(()=>setWorks(old=>{
      const previous=old.find(item=>item.id===activeId);
      const data={beads:diyDesign,parts:diyParts,partPositions:diyPartPositions,cord:diyCord,title:designTitle,titleTouched,wristSize,catalog};
      if(previous&&JSON.stringify({beads:previous.beads,parts:previous.parts,partPositions:previous.partPositions,cord:previous.cord,title:previous.title,titleTouched:previous.titleTouched,wristSize:previous.wristSize,catalog:previous.catalog})===JSON.stringify(data))return old;
      return [{...data,id:activeId,updatedAt:Date.now()},...old.filter(item=>item.id!==activeId)];
    }),0);
    return ()=>window.clearTimeout(timer);
  },[diyDesign,diyParts,diyPartPositions,diyCord,designTitle,titleTouched,wristSize,content,activeId]);
  useEffect(()=>{
    if(!diyDesign.length||titleTouched)return;
    const timer=window.setTimeout(()=>setDesignTitle(generateDesignTitle(diyDesign,previewCatalog(content))),0);
    return ()=>window.clearTimeout(timer);
  },[diyDesign,titleTouched,content]);
  const newDesign=()=>{setActiveId(crypto.randomUUID());setDiyDesign([]);setDiyParts([]);setDiyPartPositions([]);setDiyCord(0);setDesignTitle("未命名设计");setTitleTouched(false);setWristSize(16);setPage(5);};
  const openWork=(work:StoredDesign)=>{
    const remapped=remapDesign(work,previewCatalog(content));
    // Saved works are persistent: never silently rewrite them. Any dropped
    // material blocks opening until the user copies the work or the catalog is
    // reconciled (the transient guest draft below is the exception).
    if(!remapped||remapped.dropped>0){setToast("作品中有下架或变更的材料，请先复制留存，联系主理人确认");return;}
    const next=remapped.design;
    if(JSON.stringify([work.beads,work.parts,work.cord])!==JSON.stringify([next.beads,next.parts,next.cord]))writeLocal(`history.${work.id}`,[]);
    setActiveId(work.id);setDiyDesign(next.beads);setDiyParts(next.parts);setDiyPartPositions(next.partPositions);setDiyCord(next.cord);setDesignTitle(next.title);setTitleTouched(next.titleTouched??true);setWristSize(next.wristSize);setPage(5);
  };
  const renameWork=(id:string,title:string)=>{setWorks(old=>old.map(item=>item.id===id?{...item,title,titleTouched:true,updatedAt:Date.now()}:item));if(id===activeId){setDesignTitle(title);setTitleTouched(true);}};
  const copyWork=(work:StoredDesign)=>{const copyId=crypto.randomUUID();const copyTitle=`${work.title.slice(0,35)} · 副本`;setWorks(old=>[{...work,id:copyId,title:copyTitle,titleTouched:true,updatedAt:Date.now()},...old]);setCopiedId(copyId);setToast(`已复制：${copyTitle}`);};
  const saveProfile=(next:BirthProfile)=>{setProfile(next);setQuizAnswers(old=>old?{...old,birthDate:next.birthDate||undefined,birthHour:next.birthHour,cultureEnabled:next.cultureEnabled&&!!next.birthDate}:old);};
  const deleteWork=(id:string)=>{setWorks(old=>old.filter(item=>item.id!==id));if(id===activeId){setDiyDesign([]);setDiyParts([]);setDiyPartPositions([]);setDiyCord(0);setDesignTitle("我的专属水晶手串");setTitleTouched(false);setActiveId(crypto.randomUUID());}setToast("作品已删除，订单不受影响");};
  const [orderNote, setOrderNote] = useState("");
  const [lastOrderNo, setLastOrderNo] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError,setSubmitError]=useState("");
  const requestId=useRef({key:"",payload:""});
  const submissionLock=useRef(false);
  const [orderSnapshot,setOrderSnapshot]=useState<PublicOrder|null>(null);
  const [submittedDesign,setSubmittedDesign]=useState<SavedDesign|null>(null);
  const [aiPlan, setAiPlan] = useState<GeneratedPlan | null>(()=>readLocal("aiPlan",(value):value is GeneratedPlan=>{
    if(!value||typeof value!=="object")return false;
    const p=value as Record<string,unknown>;
    return Array.isArray(p.beads)&&p.beads.length>0&&typeof p.catalogVersion==="string"&&!!p.catalog&&Array.isArray(p.beadDetails)&&typeof p.title==="string"&&typeof p.wristSize==="number";
  }));
  const [aiState, setAiState] = useState<"idle" | "loading" | "error">("idle");
  const [aiError, setAiError] = useState("");
  const [planVariant, setPlanVariant] = useState(0);
  const aiRequest = useRef<AbortController | null>(null);
  useEffect(() => () => {aiRequest.current?.abort();applyRequest.current?.abort();}, []);
  useEffect(()=>{
    if(page!==2){aiRequest.current?.abort();aiRequest.current=null;}
    if(page!==3)applyRequest.current?.abort("navigation");
  },[page]);
  useEffect(()=>{saveJSON("design",{beads:diyDesign,parts:diyParts,partPositions:diyPartPositions,cord:diyCord,title:designTitle,titleTouched,wristSize,catalog:previewCatalog(content)},scope);},[diyDesign,diyParts,diyPartPositions,diyCord,designTitle,titleTouched,wristSize,content,scope]);
  useEffect(()=>{saveJSON("session",{addresses,index:addressIndex,coupons:claimedCoupons,orders:orderNos},scope);},[addresses,addressIndex,claimedCoupons,orderNos,scope]);
  useEffect(()=>{if(quizAnswers)saveJSON("quiz",quizAnswers,scope);},[quizAnswers,scope]);
  useEffect(()=>{if(aiPlan)saveJSON("aiPlan",aiPlan,scope);},[aiPlan,scope]);
  const cancelGeneration = () => { aiRequest.current?.abort(); aiRequest.current = null; setAiState("idle"); goBack(); };
  const generatePlan = async (answers: QuizAnswers, variant = 0) => {
    aiRequest.current?.abort();applyRequest.current?.abort();applyRequest.current=null;setApplying(false);setApplyError("");
    const controller = new AbortController(); aiRequest.current = controller;
    controller.signal.addEventListener("abort",()=>{if(aiRequest.current===controller)setAiState("idle");},{once:true});
    setToast(""); setQuizAnswers(answers); setAiPlan(null); setAiState("loading"); setAiError(""); setPage(2,page===2||page===3);
    const timer = window.setTimeout(() => {
      if (aiRequest.current !== controller) return;
      setAiError("请求等待过久，请检查网络后重试"); setAiState("error"); aiRequest.current = null; controller.abort();
    }, 135000);
    try {
      const response = await fetch("/api/ai/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...answers, variant }), signal: controller.signal });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "生成失败，请重试");
      if (!result.plan || !Array.isArray(result.plan.beads) || !result.plan.beads.length || !result.plan.catalogVersion || !result.plan.catalog || !Array.isArray(result.plan.beadDetails)) throw new Error("方案返回不完整，请重试");
      if (aiRequest.current !== controller) return;
      setAiPlan(result.plan); setAiState("idle"); setPage(3,true);
    } catch (error) {
      if (controller.signal.aborted || aiRequest.current !== controller) return;
      setAiError(error instanceof Error ? error.message : "网络连接失败，请重试"); setAiState("error");
    } finally { window.clearTimeout(timer); if (aiRequest.current === controller) aiRequest.current = null; }
  };
  const applyAiPlan = async () => {
    if (!aiPlan) { setPage(1); return; }
    applyRequest.current?.abort();
    const controller=new AbortController();applyRequest.current=controller;setApplying(true);setApplyError("");
    const timer=window.setTimeout(()=>controller.abort(),15000);
    try {
      const latest=await fetchCurrentContent(controller.signal);
      if(await catalogVersion(latest)!==aiPlan.catalogVersion)throw new Error("商品库已更新，请重新生成方案后再编辑");
      if(controller.signal.aborted||applyRequest.current!==controller)return;
      updateContent(latest);
      setActiveId(crypto.randomUUID());setDiyDesign([...aiPlan.beads]);setDiyParts([...aiPlan.parts]);setDiyPartPositions([...aiPlan.partPositions]);setDiyCord(aiPlan.cord);setDesignTitle(aiPlan.title);setTitleTouched(true);setWristSize(aiPlan.wristSize);setPage(5);
    } catch(error) {
      if(applyRequest.current===controller)setApplyError(controller.signal.reason==="navigation"?"":controller.signal.aborted?"同步商品库超时，请重试":error instanceof Error?error.message:"同步失败，请重试");
    } finally {window.clearTimeout(timer);if(applyRequest.current===controller){applyRequest.current=null;setApplying(false);}}
  };
  const leaveResult=()=>{applyRequest.current?.abort();applyRequest.current=null;setApplying(false);setApplyError("");goBack();};
  const regeneratePlan=()=>{ if(!quizAnswers){setPage(1);return;} const next=planVariant+1; setPlanVariant(next); void generatePlan(quizAnswers,next); };
  const aiSaved=!!aiPlan&&works.some(work=>JSON.stringify([work.beads,work.parts,work.partPositions,work.cord,work.title])===JSON.stringify([aiPlan.beads,aiPlan.parts,aiPlan.partPositions,aiPlan.cord,aiPlan.title]));
  const saveAiPlanToWorks=()=>{ if(!aiPlan||aiSaved)return; setWorks(old=>{ const work:StoredDesign={beads:[...aiPlan.beads],parts:[...aiPlan.parts],partPositions:[...aiPlan.partPositions],cord:aiPlan.cord,title:aiPlan.title,titleTouched:true,wristSize:aiPlan.wristSize,catalog:aiPlan.catalog,id:crypto.randomUUID(),updatedAt:Date.now()}; return [work,...old]; }); setToast("已收藏到我的作品"); };
  const openInspiration=()=>setPage(4);
  const [toast, setToast] = useState("");
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(""), 1600);
    return () => window.clearTimeout(id);
  }, [toast]);
  // The guest draft is the only unbacked-up copy of a visitor's design, so
  // when catalog changes forced materials out of it on restore, say so instead
  // of silently starting from an empty bracelet.
  useEffect(() => {
    if (remapDropped > 0) setToast(`部分材料已更新或下架，已从草稿中移除 ${remapDropped} 件`);
  }, [remapDropped, setToast]);
  const requireDesign=(target:number)=>{if(!diyDesign.length){setToast("请先添加珠子完成手串设计");setPage(5);return;}setPage(target);};
  const applyScheme=(scheme:Scheme,target=5)=>{setActiveId(crypto.randomUUID());setDiyDesign([...scheme.beads]);setDiyParts([...scheme.parts]);setDiyPartPositions(schemePartPositions(scheme));setDiyCord(scheme.cord);setDesignTitle(scheme.title);setTitleTouched(true);setPage(target);};
  const submitOrder = async () => {
    if (submissionLock.current) return;
    submissionLock.current=true;
    setSubmitting(true);
    setSubmitError("");
    const payload={title:designTitle,wristSize,beads:diyDesign,parts:diyParts,partPositions:diyPartPositions,cord:diyCord,giftIndex:selectedGift,blessing,address,note:orderNote,couponIndex,expectedUserId:account?.user.id??null};
    const signature=JSON.stringify(payload);
    if(requestId.current.payload!==signature)requestId.current={key:crypto.randomUUID(),payload:signature};
    try {
      const response = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({...payload,requestId:requestId.current.key,catalogVersion:await catalogVersion(content)}) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "下单失败，请重试");
      setLastOrderNo(result.orderNo || "");
      setOrderSnapshot(result);
      setSubmittedDesign({beads:[...diyDesign],parts:[...diyParts],partPositions:[...diyPartPositions],cord:diyCord,title:designTitle,wristSize,catalog:previewCatalog(content)});
      if (result.orderNo) setOrderNos(old => [result.orderNo as string, ...old.filter(value => value !== result.orderNo)].slice(0, 20));
      setPage(13, true);
      requestId.current={key:"",payload:""};
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "网络异常，下单失败");
    } finally {
      setSubmitting(false);
      submissionLock.current=false;
    }
  };
   const basePage = page === 11 ? 10 : page;
  const phoneFrame = useRef<HTMLElement>(null);
  const scrollPositions=useRef<Record<number,number>>({});
  useEffect(() => {
    const frame=phoneFrame.current;
    // On mobile the phone frame is height:auto with overflow:hidden, so the
    // window scrolls instead of the frame. The frame is the scroll target only
    // when it actually scrolls (overflow-y auto/scroll); everything else
    // (visible, hidden) means the window owns the scroll position.
    const windowScroll=!frame||!["auto","scroll"].includes(getComputedStyle(frame).overflowY);
    const target=windowScroll?window:frame;
    target?.scrollTo({top:scrollPositions.current[basePage]||0,behavior:"instant"});
    const remember=()=>{scrollPositions.current[basePage]=windowScroll?window.scrollY:frame?.scrollTop||0;};
    target?.addEventListener("scroll",remember,{passive:true});
    return ()=>target?.removeEventListener("scroll",remember);
  }, [basePage]);
  const view = [
    <OriginalHome product={index=>{const scheme=hotProductScheme(content,index);if(!scheme){setToast("这款水晶暂未上架，可先浏览其他灵感");setPage(4);return;}applyScheme(scheme,9);setToast("已打开同款白底成品预览，可编辑后定制");}} inspiration={openInspiration} key="home" start={() => setPage(1)} quiz={() => setPage(1)} diy={() => setPage(5)} recommendations={() => setPage(4)} designs={() => setPage(14)} gift={() => setPage(16)} />,
    <AiQuiz profile={profile} onDraft={setQuizAnswers} inspiration={openInspiration} key="quiz" back={goBack} generate={answers => { setPlanVariant(0); void generatePlan(answers, 0); }} initial={quizAnswers} home={() => setPage(0)} diy={() => setPage(5)} mine={() => setPage(14)} />,
    <AiGenerating key={`ai-${aiState}`} pending={aiState === "loading"} error={aiError} retry={() => quizAnswers ? void generatePlan(quizAnswers, planVariant) : setPage(1)} back={cancelGeneration} culture={!!quizAnswers?.cultureEnabled && !!quizAnswers?.birthDate} />,
    <AiResult key="result" back={leaveResult} edit={()=>void applyAiPlan()} applying={applying} applyError={applyError} plan={aiPlan} regenerate={regeneratePlan} save={saveAiPlanToWorks} saved={aiSaved} quizAnswers={quizAnswers} />,
    <Recommendations batch={recommendationBatch} setBatch={setRecommendationBatch} tab={recommendationTab} setTab={setRecommendationTab} inspiration={openInspiration} key="recommendations" apply={(scheme) => {applyScheme(scheme);setToast(`${scheme.title} 已完整应用`);}} home={() => setPage(0)} diy={() => setPage(5)} quiz={() => setPage(1)} result={() => setPage(3)} hasPlan={!!aiPlan} mine={() => setPage(14)} />,
     <DiyEditor setWristSize={setWristSize} view={editorViews[activeId]} rememberView={view=>{setEditorViews(old=>({...old,[activeId]:view}));}} storageScope={scope} designId={activeId} wristSize={wristSize} key={activeId} back={goBack} preview={() => setPage(9)} beads={diyDesign} setBeads={setDiyDesign} parts={diyParts} setParts={setDiyParts} partPositions={diyPartPositions} setPartPositions={setDiyPartPositions} cord={diyCord} setCord={setDiyCord} toast={setToast} />,
    null,
    null,
    null,
    <ProductPreview designId={activeId} storageScope={scope} key="preview" back={goBack} edit={() => returnTo(5)} checkout={() => requireDesign(10)} beads={diyDesign} parts={diyParts} partPositions={diyPartPositions} cord={diyCord} title={designTitle} wristSize={wristSize} setWristSize={setWristSize} setBeads={setDiyDesign} setPartPositions={setDiyPartPositions} onRename={(next)=>renameWork(activeId,next)} />,
     <Checkout key="checkout" back={goBack} gift={() => requireDesign(11)} pay={() => void submitOrder()} submitting={submitting} submitError={submitError} claimCoupon={toggleCoupon} beads={diyDesign} parts={diyParts} partPositions={diyPartPositions} cord={diyCord} title={designTitle} address={address} setAddress={updateAddress} giftIndex={selectedGift} blessing={blessing} wristSize={wristSize} note={orderNote} setNote={setOrderNote} claimedCoupons={claimedCoupons} couponIndex={couponIndex} setCouponIndex={setCouponIndex} />,
    <GiftSheet key="gift" back={goBack} confirm={(index, nextBlessing) => {setSelectedGift(index);setBlessing(nextBlessing);setToast(`已选择${content.checkout.gifts[index]?.title||giftOptions[index]?.name||"礼盒"}`);goBack();}} checkoutProps={{back:goBack,gift:()=>{},pay:()=>{},beads:diyDesign,parts:diyParts,partPositions:diyPartPositions,cord:diyCord,title:designTitle,address,setAddress:updateAddress,giftIndex:selectedGift,blessing,wristSize,note:orderNote,setNote:setOrderNote,claimedCoupons,couponIndex,setCouponIndex}} />,
    null,
    <PaymentSuccess submitted={submittedDesign} snapshot={orderSnapshot} key="success" orders={() => setPage(17)} home={() => setPage(0)} beads={diyDesign} parts={diyParts} partPositions={diyPartPositions} cord={diyCord} title={designTitle} giftIndex={selectedGift} orderNo={lastOrderNo} couponIndex={couponIndex} />,
     <MyDesigns copiedId={copiedId} account={account} onAccount={()=>setAccountOpen(true)} works={works} profile={profile} onProfile={saveProfile} onOpen={openWork} onRename={renameWork} onCopy={copyWork} onDelete={deleteWork} key="designs" back={goBack} home={()=>setPage(0)} inspiration={openInspiration} cart={()=>setPage(15)} restart={newDesign} gift={() => setPage(16)} orders={async () => { if(account){try{const latest=await accountRequest();if(latest.user&&latest.user.id===account.user.id)setOrderNos(latest.orders);}catch{setToast("暂时无法刷新账号订单");}}setPage(17); }} addresses={addresses} addressIndex={addressIndex} onSelectAddress={selectAddress} onAddAddress={addAddress} onUpdateAddress={updateAddress} onRemoveAddress={removeAddress} />,
    <Cart key="cart" back={goBack} edit={()=>returnTo(5)} checkout={()=>requireDesign(10)} beads={diyDesign} parts={diyParts} partPositions={diyPartPositions} cord={diyCord} title={designTitle} wristSize={wristSize}/>,
    <NewcomerBenefits key="newcomer" back={goBack} claimed={claimedCoupons} toggle={toggleCoupon} />,
     <MyOrders cloud={!!account} key="orders" back={goBack} orderNos={orderNos} />,
  ];
  return (
    <div className="site-shell">
      <section ref={phoneFrame} className="phone-frame">
        <div className="page-enter" key={basePage}>{view[basePage]}
          {account&&basePage===14&&<section className="account-sync card">
            <p role="status">{accountSync.status}</p>
            {accountSync.error&&<p role="alert">{accountSync.error}</p>}
            {accountSync.recovery&&<p>此设备有待恢复的账号修改。不会自动覆盖最新数据；请先恢复，或下载后丢弃缓存，再继续编辑。</p>}
            {(accountSync.error||accountSync.recovery||accountSync.conflict)&&<div>{!accountSync.conflict&&!accountSync.recovery&&<button className="outline" onClick={()=>void accountSync.flush()}>重试同步</button>}<button className="outline" onClick={()=>void accountSync.reload()}>载入最新版本</button>
              {(accountSync.recovery||accountSync.conflict)&&<button className="outline" onClick={accountSync.downloadRecovery}>下载待同步数据</button>}
              {accountSync.recovery&&<><button className="outline" onClick={accountSync.recover}>恢复本机修改</button><button className="outline" onClick={accountSync.discardRecovery}>丢弃待恢复缓存</button></>}
            </div>}
          </section>}
        </div>
        {page !== basePage && view[page]}{toast && <div className="global-toast" role="status">{toast}</div>}
        {accountOpen&&<AccountDialog account={account} onChange={onAccountChange} onClose={()=>setAccountOpen(false)}/>}
      </section>
    </div>
  );
}

export default function Home() {
  return <ContentProvider><ReadyExperience /></ContentProvider>;
}
function ReadyExperience(){
  const ready=useContentReady();
  const {error,retry}=useContentStatus();
  if(ready)return <AccountExperience/>;
  const noop=()=>{};
  return <div className="site-shell"><section className="phone-frame" aria-busy={!error}><div inert aria-hidden="true"><OriginalHome start={noop} quiz={noop} diy={noop} recommendations={noop} designs={noop} gift={noop} inspiration={noop}/></div><section className="content-gate card" role={error?"alert":"status"}>{!error&&<span className="content-spinner" aria-hidden="true"/>}<strong>{error?"暂时无法读取商品":"正在同步商品"}</strong><p>{error||"马上就好，正在为你准备最新的珠子与搭配。"}</p>{error&&<PrimaryButton onClick={retry}>重新加载</PrimaryButton>}</section></section></div>;
}

function AccountExperience(){
  const [snapshot,setSnapshot]=useState<AccountSnapshot|null>(null);
  const [error,setError]=useState("");
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{const controller=new AbortController();const timer=window.setTimeout(()=>controller.abort(),10000);void accountRequest("",undefined,controller.signal).then(setSnapshot).catch(cause=>{if(!controller.signal.aborted)setError(cause instanceof Error?cause.message:"无法读取账号");else setError("读取账号超时，请重试");}).finally(()=>window.clearTimeout(timer));return()=>{window.clearTimeout(timer);controller.abort();};},[attempt]);
  if(error&&!snapshot)return <div className="site-shell"><section className="phone-frame"><section className="content-gate card" role="alert"><strong>暂时无法读取账号</strong><p>{error}</p><PrimaryButton onClick={()=>{setError("");setAttempt(value=>value+1);}}>重新加载</PrimaryButton></section></section></div>;
  return <HomeExperience key={snapshot?.user?.id??"guest"} account={snapshot?.user?snapshot:null} onAccountChange={setSnapshot}/>;
}
