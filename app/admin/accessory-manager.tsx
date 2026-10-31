"use client";

import { useRef, useState } from "react";
import type { SiteContent } from "@/app/content";
import type { AccessoryKind } from "@/lib/product-types";
import { ACCESSORY_KINDS, ACCESSORY_KIND_LABELS, buildAccessoryData, buildAccessoryTemplate, type JsonValue, type Path } from "@/lib/bead-sheet";
import { exportWorkbookZip, writeWorkbook } from "./sheet-io";
import { IMAGE_GUIDELINES, imageDimensionAdvice } from "@/lib/image-guidelines";
import { ImportDialog } from "./import-dialog";

const stamp = () => new Date().toISOString().slice(0, 10).replace(/-/g, "");

export function AccessoryManager({ content, update, upload, busy }: {
  content: SiteContent;
  update: (path: Path, value: JsonValue) => void;
  upload: (path: Path, file: File) => void;
  busy: string;
}) {
  const [importOpen, setImportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState("");
  const [exportError, setExportError] = useState("");
  const [newItem, setNewItem] = useState<{ kind: AccessoryKind; title: string; price: string }>({ kind: "clasp", title: "", price: "" });
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadTarget = useRef<Path>([]);

  const groups = content.accessories.groups;
  const rows = groups.flatMap((group, groupIndex) => group.items.map((item, itemIndex) => ({ groupIndex, itemIndex, kind: group.kind || "metal" as AccessoryKind, item })));
  const pickImage = (path: Path) => { uploadTarget.current = path; fileRef.current?.click(); };
  const exportData = async () => {
    setExporting(true); setExportError("");
    try { await exportWorkbookZip(buildAccessoryData(content), `晶予配件商品-${stamp()}.zip`, setExportStatus); setExportStatus("ZIP 已下载，包含 Excel 与所有图片"); }
    catch (error) { setExportError(error instanceof Error ? error.message : "导出失败"); setExportStatus(""); }
    finally { setExporting(false); }
  };

  const changeKind = (groupIndex: number, itemIndex: number, kind: AccessoryKind) => {
    const next = groups.map(group => ({ ...group, items: [...group.items] }));
    const [moved] = next[groupIndex].items.splice(itemIndex, 1);
    let target = next.find(group => group.kind === kind);
    if (!target) { target = { title: ACCESSORY_KIND_LABELS[kind], kind, items: [] }; next.splice(ACCESSORY_KINDS.indexOf(kind), 0, target); }
    target.items.push(moved);
    update(["accessories", "groups"], next);
  };

  const addItem = () => {
    const title = newItem.title.trim();
    const price = Number(newItem.price);
    if (!title || !Number.isFinite(price) || price < 0) { alert("请填写配件名称与有效价格"); return; }
    const next = groups.map(group => ({ ...group, items: [...group.items] }));
    let target = next.find(group => group.kind === newItem.kind);
    if (!target) { target = { title: ACCESSORY_KIND_LABELS[newItem.kind], kind: newItem.kind, items: [] }; next.splice(ACCESSORY_KINDS.indexOf(newItem.kind), 0, target); }
    target.items.push({ title, subtitle: "", price, image: "" });
    update(["accessories", "groups"], next);
    setNewItem(old => ({ ...old, title: "", price: "" }));
  };

  const removeItem = (groupIndex: number, itemIndex: number) => {
    const item = groups[groupIndex].items[itemIndex];
    if (!confirm(`删除配件「${item.title}」？`)) return;
    const next = groups.map((group, index) => index === groupIndex ? { ...group, items: group.items.filter((_, i) => i !== itemIndex) } : { ...group, items: [...group.items] });
    update(["accessories", "groups"], next.filter(group => group.items.length > 0));
  };

  return <div className="sheet-manager">
    <input ref={fileRef} type="file" accept="image/*" hidden onChange={event => { const file = event.target.files?.[0]; if (file) upload(uploadTarget.current, file); event.target.value = ""; }} />
    <div className="sheet-toolbar">
      <button type="button" disabled={exporting} onClick={() => void exportData()}>{exporting ? "正在导出…" : "导出数据 ZIP"}</button>
      <button type="button" onClick={() => writeWorkbook(buildAccessoryTemplate(), "晶予配件商品模版.xlsx")}>下载模版</button>
      <button type="button" onClick={() => setImportOpen(true)}>导入…</button>
      <span className="sheet-hint">数据导出含 Excel 与图片的 ZIP；模版为 xlsx，可多选 Excel + 图片 ZIP 导入。</span>
    </div>
    {exportStatus && <p className="sheet-note" role="status">{exportStatus}</p>}
    {exportError && <p className="import-error" role="alert">{exportError}</p>}
    <div className="sheet-basic">
      <label className="admin-field"><span>模块标题</span><input value={content.accessories.title} onChange={event => update(["accessories", "title"], event.target.value)} /></label>
    </div>
    <section className="sheet-section">
      <div className="sheet-section-head"><h3>配件列表（{rows.length}）</h3></div>
      <p className="sheet-note">隔珠、穿线金属件与扣头占据环线；吊坠、延长链通过连接点向环外展开；包装单独展示。俯拍校准可在全量替换后自动回到默认比例。</p>
      <p className="sheet-note">{IMAGE_GUIDELINES.accessory}</p>
      <div className="sheet-add-row">
        <select value={newItem.kind} onChange={event => setNewItem(old => ({ ...old, kind: event.target.value as AccessoryKind }))}>{ACCESSORY_KINDS.map(kind => <option key={kind} value={kind}>{ACCESSORY_KIND_LABELS[kind]}</option>)}</select>
        <input placeholder="配件名称" value={newItem.title} onChange={event => setNewItem(old => ({ ...old, title: event.target.value }))} />
        <input placeholder="价格" type="number" min="0" value={newItem.price} onChange={event => setNewItem(old => ({ ...old, price: event.target.value }))} />
        <button type="button" className="sheet-add-btn" onClick={addItem}>＋ 新增配件</button>
      </div>
      <div className="sheet-table-wrap"><table className="sheet-table">
        <thead><tr><th>类别</th><th>名称</th><th>说明</th><th>价格</th><th>图片</th><th></th></tr></thead>
        <tbody>{rows.map(({ groupIndex, itemIndex, kind, item }) => <tr key={`${groupIndex}-${itemIndex}`}>
          <td><select value={kind} onChange={event => changeKind(groupIndex, itemIndex, event.target.value as AccessoryKind)}>{ACCESSORY_KINDS.map(value => <option key={value} value={value}>{ACCESSORY_KIND_LABELS[value]}</option>)}</select></td>
          <td><input value={item.title} onChange={event => update(["accessories", "groups", groupIndex, "items", itemIndex, "title"], event.target.value)} /></td>
          <td><input value={item.subtitle || ""} onChange={event => update(["accessories", "groups", groupIndex, "items", itemIndex, "subtitle"], event.target.value)} /></td>
          <td><input type="number" min="0" value={item.price ?? ""} onChange={event => update(["accessories", "groups", groupIndex, "items", itemIndex, "price"], Number(event.target.value))} /></td>
          <td className="sheet-image-cell">
            {item.image ? <img className="sheet-thumb" src={item.image} alt="" onLoad={event => { const img = event.currentTarget; img.title = imageDimensionAdvice("accessory", img.naturalWidth, img.naturalHeight); const hint = img.parentElement?.querySelector(".image-actual"); if (hint) hint.textContent = img.title; }} /> : <span className="sheet-thumb sheet-thumb-empty">无图</span>}
            <button type="button" className="sheet-mini-btn" disabled={busy === `accessories.groups.${groupIndex}.items.${itemIndex}.image`} onClick={() => pickImage(["accessories", "groups", groupIndex, "items", itemIndex, "image"])}>{busy === `accessories.groups.${groupIndex}.items.${itemIndex}.image` ? "上传中" : item.image ? "替换" : "上传"}</button>
            {item.image && <small className="image-actual" />}
          </td>
          <td><button type="button" className="sheet-mini-btn danger" onClick={() => removeItem(groupIndex, itemIndex)}>删除</button></td>
        </tr>)}</tbody>
      </table></div>
    </section>
    {importOpen && <ImportDialog kind="accessory" content={content} onApply={next => update([], next as unknown as JsonValue)} onClose={() => setImportOpen(false)} />}
  </div>;
}
