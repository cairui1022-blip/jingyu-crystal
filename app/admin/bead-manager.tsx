"use client";

import { useRef, useState } from "react";
import type { SiteContent } from "@/app/content";
import { beadDiameter } from "@/lib/catalog";
import { buildDiyData, buildDiyTemplate, CORD_STYLES, CORD_STYLE_LABELS, parseSize, type JsonValue, type Path } from "@/lib/bead-sheet";
import { exportWorkbookZip, writeWorkbook } from "./sheet-io";
import { IMAGE_GUIDELINES, imageDimensionAdvice } from "@/lib/image-guidelines";
import { ImportDialog } from "./import-dialog";

const stamp = () => new Date().toISOString().slice(0, 10).replace(/-/g, "");
const splitList = (value: string) => value.split(/[、,，]/).map(item => item.trim()).filter(Boolean);

export function BeadManager({ content, update, upload, busy }: {
  content: SiteContent;
  update: (path: Path, value: JsonValue) => void;
  upload: (path: Path, file: File) => void;
  busy: string;
}) {
  const [importOpen, setImportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState("");
  const [exportError, setExportError] = useState("");
  const [crystalFilter, setCrystalFilter] = useState("全部");
  const [newBead, setNewBead] = useState({ crystal: "", size: "", price: "" });
  const [newCord, setNewCord] = useState({ title: "", price: "", color: "#8846ac", style: "solid" });
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadTarget = useRef<Path>([]);

  const diy = content.diy;
  const profiles = diy.crystalProfiles;
  const beads = diy.beads;
  const cords = diy.cords;
  const crystals = ["全部", ...Array.from(new Set(beads.map(bead => bead.colorGroup || bead.title)))];
  const beadRows = beads
    .map((bead, index) => ({ bead, index }))
    .filter(({ bead }) => crystalFilter === "全部" || (bead.colorGroup || bead.title) === crystalFilter)
    .sort((a, b) => (a.bead.colorGroup || a.bead.title).localeCompare(b.bead.colorGroup || b.bead.title, "zh") || beadDiameter(a.bead) - beadDiameter(b.bead));

  const linked = (bead: typeof beads[number]) => profiles.some(profile => profile.name === bead.title || profile.name === (bead.colorGroup || ""));
  const linkedCount = (id: string, name: string) => beads.filter(bead => bead.crystalId === id || bead.title === name || bead.colorGroup === name).length;
  const pickImage = (path: Path) => { uploadTarget.current = path; fileRef.current?.click(); };
  const exportData = async () => {
    setExporting(true); setExportError("");
    try { await exportWorkbookZip(buildDiyData(content), `晶予DIY商品-${stamp()}.zip`, setExportStatus); setExportStatus("ZIP 已下载，包含 Excel 与所有图片"); }
    catch (error) { setExportError(error instanceof Error ? error.message : "导出失败"); setExportStatus(""); }
    finally { setExporting(false); }
  };

  const addProfile = () => update(["diy", "crystalProfiles"], [...profiles, { id: crypto.randomUUID(), name: "新水晶", appearance: "", transparency: "", texture: "", origin: "", styles: [], preferences: [], symbolism: "" }]);
  const removeProfile = (index: number) => {
    const profile = profiles[index];
    if (!confirm(`删除水晶档案「${profile.name}」？关联珠子会保留，但不再参与 AI 推荐。`)) return;
    update(["diy", "crystalProfiles"], profiles.filter((_, i) => i !== index));
    update(["diy", "beads"], beads.map(bead => bead.crystalId === profile.id ? { ...bead, crystalId: "" } : bead));
  };

  const addBead = () => {
    const crystal = newBead.crystal;
    const size = parseSize(newBead.size);
    const price = Number(newBead.price);
    if (!crystal || !size || !Number.isFinite(price) || price < 0) { alert("请选择水晶并填写有效规格与价格"); return; }
    update(["diy", "beads"], [...beads, { title: crystal, colorGroup: crystal, size, price, image: "", crystalId: profiles.find(profile => profile.name === crystal)?.id ?? "" }]);
    setNewBead({ crystal: "", size: "", price: "" });
  };
  const removeBead = (index: number) => {
    const bead = beads[index];
    if (!confirm(`删除珠子「${bead.title} ${bead.size}」？`)) return;
    update(["diy", "beads"], beads.filter((_, i) => i !== index));
  };

  const addCord = () => {
    const title = newCord.title.trim();
    const price = Number(newCord.price);
    if (!title || !Number.isFinite(price) || price < 0) { alert("请填写线材名称与有效价格"); return; }
    update(["diy", "cords"], [...cords, { title, subtitle: "", price, color: newCord.color, style: newCord.style }]);
    setNewCord({ title: "", price: "", color: "#8846ac", style: "solid" });
  };
  const removeCord = (index: number) => {
    if (!confirm(`删除线材「${cords[index].title}」？`)) return;
    update(["diy", "cords"], cords.filter((_, i) => i !== index));
  };

  return <div className="sheet-manager">
    <input ref={fileRef} type="file" accept="image/*" hidden onChange={event => { const file = event.target.files?.[0]; if (file) upload(uploadTarget.current, file); event.target.value = ""; }} />
    <div className="sheet-toolbar">
      <button type="button" disabled={exporting} onClick={() => void exportData()}>{exporting ? "正在导出…" : "导出数据 ZIP"}</button>
      <button type="button" onClick={() => writeWorkbook(buildDiyTemplate(), "晶予DIY商品模版.xlsx")}>下载模版</button>
      <button type="button" onClick={() => setImportOpen(true)}>导入…</button>
      <span className="sheet-hint">数据导出含 Excel 与图片的 ZIP；模版为 xlsx，可多选 Excel + 图片 ZIP 导入。</span>
    </div>
    {exportStatus && <p className="sheet-note" role="status">{exportStatus}</p>}
    {exportError && <p className="import-error" role="alert">{exportError}</p>}
    <div className="sheet-basic">
      <label className="admin-field"><span>模块标题</span><input value={diy.title} onChange={event => update(["diy", "title"], event.target.value)} /></label>
      <label className="admin-field"><span>空绳提示</span><input value={diy.emptyHint} onChange={event => update(["diy", "emptyHint"], event.target.value)} /></label>
    </div>
    <section className="sheet-section">
      <div className="sheet-section-head"><h3>水晶档案（{profiles.length}）</h3><button type="button" className="sheet-add-btn" onClick={addProfile}>＋ 新增水晶</button></div>
      <p className="sheet-note">AI 推荐依据色泽、通透度、质感、适合风格与对应偏好；象征寓意仅作文化表达。删除档案不会删除珠子。</p>
      <div className="sheet-table-wrap"><table className="sheet-table">
        <thead><tr><th>水晶名称</th><th>档案ID</th><th>色泽</th><th>通透度</th><th>质感</th><th>产地</th><th>适合风格</th><th>对应偏好</th><th>象征寓意</th><th>关联珠子</th><th></th></tr></thead>
        <tbody>{profiles.map((profile, index) => <tr key={profile.id || index}>
          <td><input value={profile.name} onChange={event => update(["diy", "crystalProfiles", index, "name"], event.target.value)} /></td>
          <td><input value={profile.id} onChange={event => update(["diy", "crystalProfiles", index, "id"], event.target.value)} /></td>
          <td><input value={profile.appearance} onChange={event => update(["diy", "crystalProfiles", index, "appearance"], event.target.value)} /></td>
          <td><input value={profile.transparency} onChange={event => update(["diy", "crystalProfiles", index, "transparency"], event.target.value)} /></td>
          <td><input value={profile.texture} onChange={event => update(["diy", "crystalProfiles", index, "texture"], event.target.value)} /></td>
          <td><input value={profile.origin || ""} placeholder="如 巴西、马达加斯加" onChange={event => update(["diy", "crystalProfiles", index, "origin"], event.target.value)} /></td>
          <td><input value={profile.styles.join("、")} onChange={event => update(["diy", "crystalProfiles", index, "styles"], splitList(event.target.value))} /></td>
          <td><input value={profile.preferences.join("、")} onChange={event => update(["diy", "crystalProfiles", index, "preferences"], splitList(event.target.value))} /></td>
          <td><input value={profile.symbolism} onChange={event => update(["diy", "crystalProfiles", index, "symbolism"], event.target.value)} /></td>
          <td className="sheet-count">{linkedCount(profile.id, profile.name)}</td>
          <td><button type="button" className="sheet-mini-btn danger" onClick={() => removeProfile(index)}>删除</button></td>
        </tr>)}</tbody>
      </table></div>
    </section>
    <section className="sheet-section">
      <div className="sheet-section-head"><h3>珠子规格（{beads.length}）</h3>
        <select className="sheet-filter" value={crystalFilter} onChange={event => setCrystalFilter(event.target.value)}>{crystals.map(name => <option key={name} value={name}>{name}</option>)}</select>
      </div>
      <p className="sheet-note">{IMAGE_GUIDELINES.bead}</p>
      <div className="sheet-add-row">
        <select value={newBead.crystal} onChange={event => setNewBead(old => ({ ...old, crystal: event.target.value }))}><option value="">选择水晶…</option>{profiles.map(profile => <option key={profile.id || profile.name} value={profile.name}>{profile.name}</option>)}</select>
        <input placeholder="规格，如 8mm" value={newBead.size} onChange={event => setNewBead(old => ({ ...old, size: event.target.value }))} />
        <input placeholder="价格" type="number" min="0" value={newBead.price} onChange={event => setNewBead(old => ({ ...old, price: event.target.value }))} />
        <button type="button" className="sheet-add-btn" onClick={addBead}>＋ 新增规格</button>
      </div>
      <div className="sheet-table-wrap"><table className="sheet-table">
        <thead><tr><th>图片</th><th>水晶名称</th><th>规格</th><th>价格</th><th>AI 推荐</th><th></th></tr></thead>
        <tbody>{beadRows.map(({ bead, index }) => <tr key={index}>
          <td className="sheet-image-cell">
            {bead.image ? <img className="sheet-thumb" src={bead.image} alt="" onLoad={event => { const img = event.currentTarget; img.title = imageDimensionAdvice("bead", img.naturalWidth, img.naturalHeight); const hint = img.parentElement?.querySelector(".image-actual"); if (hint) hint.textContent = img.title; }} /> : <span className="sheet-thumb sheet-thumb-empty">无图</span>}
            <button type="button" className="sheet-mini-btn" disabled={busy === `diy.beads.${index}.image`} onClick={() => pickImage(["diy", "beads", index, "image"])}>{busy === `diy.beads.${index}.image` ? "上传中" : bead.image ? "替换" : "上传"}</button>
            {bead.image && <small className="image-actual" />}
          </td>
          <td><input value={bead.title} onChange={event => { update(["diy", "beads", index, "title"], event.target.value); update(["diy", "beads", index, "colorGroup"], event.target.value); }} /></td>
          <td><input value={bead.size} onChange={event => update(["diy", "beads", index, "size"], event.target.value)} /></td>
          <td><input type="number" min="0" value={bead.price} onChange={event => update(["diy", "beads", index, "price"], Number(event.target.value))} /></td>
          <td>{linked(bead) ? <span className="sheet-badge">已关联</span> : <span className="sheet-badge sheet-badge-off">未关联</span>}</td>
          <td><button type="button" className="sheet-mini-btn danger" onClick={() => removeBead(index)}>删除</button></td>
        </tr>)}</tbody>
      </table></div>
    </section>
    <section className="sheet-section">
      <div className="sheet-section-head"><h3>线材（{cords.length}）</h3></div>
      <div className="sheet-add-row">
        <input placeholder="线材名称" value={newCord.title} onChange={event => setNewCord(old => ({ ...old, title: event.target.value }))} />
        <input placeholder="价格" type="number" min="0" value={newCord.price} onChange={event => setNewCord(old => ({ ...old, price: event.target.value }))} />
        <input type="color" value={newCord.color} onChange={event => setNewCord(old => ({ ...old, color: event.target.value }))} aria-label="线材颜色" />
        <select value={newCord.style} onChange={event => setNewCord(old => ({ ...old, style: event.target.value }))}>{CORD_STYLES.map(style => <option key={style} value={style}>{CORD_STYLE_LABELS[style] || style}</option>)}</select>
        <button type="button" className="sheet-add-btn" onClick={addCord}>＋ 新增线材</button>
      </div>
      <div className="sheet-table-wrap"><table className="sheet-table">
        <thead><tr><th>名称</th><th>说明</th><th>颜色</th><th>线条样式</th><th>价格</th><th></th></tr></thead>
        <tbody>{cords.map((cord, index) => <tr key={index}>
          <td><input value={cord.title} onChange={event => update(["diy", "cords", index, "title"], event.target.value)} /></td>
          <td><input value={cord.subtitle || ""} onChange={event => update(["diy", "cords", index, "subtitle"], event.target.value)} /></td>
          <td><input type="color" value={/^#[0-9a-fA-F]{6}$/.test(cord.color) ? cord.color : "#8846ac"} onChange={event => update(["diy", "cords", index, "color"], event.target.value)} aria-label="线材颜色" /></td>
          <td><select value={cord.style} onChange={event => update(["diy", "cords", index, "style"], event.target.value)}>{CORD_STYLES.map(style => <option key={style} value={style}>{CORD_STYLE_LABELS[style] || style}</option>)}</select></td>
          <td><input type="number" min="0" value={cord.price} onChange={event => update(["diy", "cords", index, "price"], Number(event.target.value))} /></td>
          <td><button type="button" className="sheet-mini-btn danger" onClick={() => removeCord(index)}>删除</button></td>
        </tr>)}</tbody>
      </table></div>
    </section>
    {importOpen && <ImportDialog kind="diy" content={content} onApply={next => update([], next as unknown as JsonValue)} onClose={() => setImportOpen(false)} />}
  </div>;
}
