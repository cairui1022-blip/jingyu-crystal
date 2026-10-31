"use client";

import { useRef, useState } from "react";
import {
  beadImageKey, accessoryImageKey, matchImagePaths, mergeAccessory, mergeDiy, parseAccessory, parseDiy, SHEET_ACCESSORY,
  type AccessoryParse, type DiyParse, type ImportMode,
} from "@/lib/bead-sheet";
import type { SiteContent } from "@/app/content";
import { readImportFiles, uploadImage, type ZipImage } from "./sheet-io";
import { IMAGE_GUIDELINES, inspectImageDimensions } from "@/lib/image-guidelines";

type Parsed = { diy: DiyParse | null; accessory: AccessoryParse | null; images: ZipImage[]; matched: Array<{ index: number; file: string }>; unmatched: string[]; advice: string[] };

export function ImportDialog({ kind, content, onApply, onClose }: { kind: "diy" | "accessory"; content: SiteContent; onApply: (next: SiteContent) => void; onClose: () => void }) {
  const [phase, setPhase] = useState<"pick" | "reading" | "preview" | "working" | "done">("pick");
  const [mode, setMode] = useState<ImportMode>("add");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const [summary, setSummary] = useState("");
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: File[]) => {
    if (!files.length) return;
    setError("");
    setPhase("reading");
    try {
      const { workbook, workbookPath, images } = await readImportFiles(files, setProgress);
      if (kind === "accessory" && !workbook.sheets.some(sheet => sheet.name === SHEET_ACCESSORY)) throw new Error("Excel 缺少「配件列表」工作表");
      const diy = kind === "diy" ? parseDiy(workbook, content) : null;
      const accessory = kind === "accessory" ? parseAccessory(workbook) : null;
      if (diy && !Object.values(diy.present).some(Boolean)) throw new Error("Excel 缺少水晶档案、珠子SKU或线材工作表");
      const rows = diy ? diy.beads.map(bead => ({ image: bead.image, key: beadImageKey(bead.crystal, bead.size) })) : (accessory ? accessory.items.map(item => ({ image: item.image, key: accessoryImageKey(item.kind, item.title), legacyKey: item.title })) : []);
      const { matched, unmatchedFiles } = matchImagePaths(rows, images.map(image => image.file), workbookPath);
      const advice: string[] = [];
      for (const image of images) {
        try { advice.push(`${image.file}：${await inspectImageDimensions(image.blob, kind === "diy" ? "bead" : "accessory")}`); }
        catch { advice.push(`${image.file}：暂无法读取实际尺寸，上传不受影响`); }
      }
      const count = diy ? `${diy.profiles.length} 个水晶档案、${diy.beads.length} 条珠子规格、${diy.cords.length} 条线材` : `${accessory?.items.length ?? 0} 条配件`;
      setSummary(count);
      setParsed({ diy, accessory, images, matched, unmatched: unmatchedFiles, advice });
      setPhase("preview");
    } catch (e) {
      setError(e instanceof Error ? e.message : "文件解析失败，请检查格式");
      setPhase("pick");
    }
  };

  const issues = parsed ? (parsed.diy?.issues ?? parsed.accessory?.issues ?? []) : [];

  const confirm = async () => {
    if (!parsed) return;
    setPhase("working");
    setError("");
    try {
      const urls: Array<string | null> = new Array(parsed.diy ? parsed.diy.beads.length : parsed.accessory?.items.length ?? 0).fill(null);
      for (const [position, item] of parsed.matched.entries()) {
        const image = parsed.images.find(entry => entry.file === item.file);
        if (!image) throw new Error(`图片「${item.file}」丢失，请重新选择文件`);
        setProgress(`正在上传图片 ${position + 1}/${parsed.matched.length}…`);
        urls[item.index] = await uploadImage(image.blob, image.file);
      }
      const next = parsed.diy
        ? mergeDiy(content, parsed.diy, mode, urls)
        : mergeAccessory(content, parsed.accessory!, mode, urls);
      onApply(next);
      setSummary(`已导入：${parsed.diy ? `${parsed.diy.profiles.length} 个档案、${parsed.diy.beads.length} 条珠子、${parsed.diy.cords.length} 条线材` : `${parsed.accessory?.items.length ?? 0} 条配件`}，上传 ${parsed.matched.length} 张图片`);
      setPhase("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "导入失败，请重试");
      setPhase("preview");
    }
  };

  return <div className="import-overlay" role="dialog" aria-modal="true" aria-label="导入商品数据">
    <div className="import-card">
      <header><h3>导入商品数据</h3><button type="button" aria-label="关闭" disabled={phase === "working" || phase === "reading"} onClick={onClose}>×</button></header>
      {phase === "pick" && <div className="import-pick import-drop-zone" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); void handleFiles(Array.from(event.dataTransfer.files)); }}>
        <p>拖入或多选 <b>xlsx + 纯图片 ZIP</b>；也支持单个 xlsx 或内含 xlsx 的 ZIP。每次只允许一份 Excel，图片列路径优先匹配。</p>
        <p>{IMAGE_GUIDELINES[kind === "diy" ? "bead" : "accessory"]}</p>
        <button type="button" className="import-pick-btn" onClick={() => inputRef.current?.click()}>选择一个或多个文件…</button>
        {error && <p className="import-error" role="alert">{error}</p>}
      </div>}
      {phase === "preview" && parsed && <div className="import-preview">
        <p className="import-summary">{summary}</p>
        {issues.length ? <div className="import-issues" role="alert"><strong>以下 {issues.length} 行有问题，修正文件后重新导入：</strong><ul>{issues.map((issue, index) => <li key={index}>{issue.sheet} 第 {issue.row} 行：{issue.message}</li>)}</ul></div> : null}
        {parsed.images.length > 0 && <p className="import-images">图片匹配 {parsed.matched.length}/{parsed.images.length}{parsed.unmatched.length ? `，未匹配：${parsed.unmatched.join("、")}` : ""}</p>}
        {parsed.advice.length > 0 && <details className="image-advice-list"><summary>图片实际尺寸与优化建议（不阻止导入）</summary>{parsed.advice.map((item, index) => <p key={index}>{item}</p>)}</details>}
        <div className="import-mode">
          <label><input type="radio" name="import-mode" value="add" checked={mode === "add"} onChange={() => setMode("add")} />批量新增（已有组合跳过，只追加新数据）</label>
          <label><input type="radio" name="import-mode" value="replace" checked={mode === "replace"} onChange={() => setMode("replace")} />全量替换（整体替换对应工作表，重置俯拍展示校准）</label>
        </div>
        {error && <p className="import-error" role="alert">{error}</p>}
        <footer><button type="button" onClick={() => { setParsed(null); setError(""); setPhase("pick"); }}>重新选择</button><button type="button" onClick={onClose}>取消</button><button type="button" className="import-confirm" disabled={issues.length > 0} onClick={() => void confirm()}>确认导入</button></footer>
      </div>}
      {(phase === "working" || phase === "reading") && <p className="import-working" role="status">{progress || "正在处理…"}</p>}
      {phase === "done" && <div className="import-done">
        <p>{summary}</p>
        <p className="import-done-hint">导入结果已载入编辑区，点击「保存并同步前台」后生效。</p>
        <footer><button type="button" className="import-confirm" onClick={onClose}>完成</button></footer>
      </div>}
      <input ref={inputRef} type="file" accept=".xlsx,.zip" multiple hidden onChange={event => { const files = Array.from(event.target.files ?? []); void handleFiles(files); event.target.value = ""; }} />
    </div>
  </div>;
}
