"use client";

import * as XLSX from "xlsx";
import JSZip from "jszip";
import { safeImageName, SHEET_BEAD, SHEET_ACCESSORY, type SheetRow, type WorkbookData } from "@/lib/bead-sheet";
import { MAX_IMAGE_BYTES } from "@/lib/image-guidelines";

export type ZipImage = { file: string; key: string; blob: Blob };
export type ZipLoad = { workbook: WorkbookData; workbookPath: string; images: ZipImage[] };
export type IoProgress = (message: string) => void;
const MAX_INPUT = 64 * 1024 * 1024;
const MAX_EXPANDED = 128 * 1024 * 1024;
const MAX_ENTRIES = 2000;
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function rowsFromSheet(ws: XLSX.WorkSheet): SheetRow[] {
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "" }).map(row =>
    Object.fromEntries(Object.entries(row).map(([key, value]) => [key, String(value ?? "").trim()])));
}

export async function readWorkbook(file: Blob): Promise<WorkbookData> {
  const workbook = XLSX.read(await file.arrayBuffer());
  return { sheets: workbook.SheetNames.map(name => ({ name, rows: rowsFromSheet(workbook.Sheets[name]) })) };
}

export function validateZipDirectory(buffer: ArrayBuffer): { bytes: number; count: number } {
  const view = new DataView(buffer);
  let end = -1;
  for (let i = buffer.byteLength - 22; i >= Math.max(0, buffer.byteLength - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50 && i + 22 + view.getUint16(i + 20, true) === buffer.byteLength) { end = i; break; }
  }
  if (end < 0) throw new Error("ZIP 目录损坏");
  const count = view.getUint16(end + 10, true);
  let position = view.getUint32(end + 16, true);
  if (view.getUint16(end + 4, true) || view.getUint16(end + 6, true) || count === 65535 || position === 0xffffffff) throw new Error("不支持分卷或 ZIP64 压缩包");
  if (count > MAX_ENTRIES) throw new Error("ZIP 条目不能超过 2000 个");
  const names = new Set<string>();
  let bytes = 0;
  for (let i = 0; i < count; i++) {
    if (position + 46 > end || view.getUint32(position, true) !== 0x02014b50) throw new Error("ZIP 目录损坏");
    const size = view.getUint32(position + 24, true);
    const length = view.getUint16(position + 28, true);
    const extra = view.getUint16(position + 30, true);
    const comment = view.getUint16(position + 32, true);
    if (position + 46 + length + extra + comment > end || size === 0xffffffff) throw new Error("ZIP 目录损坏或包含超大文件");
    const name = new TextDecoder().decode(new Uint8Array(buffer, position + 46, length)).normalize("NFC");
    if (!name || /[\\\u0000-\u001f]/.test(name) || name.startsWith("/") || /^[a-z]:/i.test(name) || name.split("/").some(part => part === "." || part === "..")) throw new Error(`ZIP 含不安全路径：${name}`);
    const key = name.toLowerCase();
    if (names.has(key)) throw new Error(`ZIP 含重复路径：${name}`);
    names.add(key);
    if (view.getUint16(position + 8, true) & 1) throw new Error("不支持加密 ZIP");
    bytes += size;
    if (bytes > MAX_EXPANDED) throw new Error("ZIP 解压内容不能超过 128MB");
    position += 46 + length + extra + comment;
  }
  return { bytes, count };
}

export async function imageFormat(blob: Blob): Promise<{ mime: string; extension: string }> {
  const b = new Uint8Array(await blob.slice(0, 512).arrayBuffer());
  if (b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71) return { mime: "image/png", extension: "png" };
  if (b[0] === 255 && b[1] === 216 && b[2] === 255) return { mime: "image/jpeg", extension: "jpg" };
  const text = new TextDecoder().decode(b);
  if (text.startsWith("RIFF") && text.slice(8, 12) === "WEBP") return { mime: "image/webp", extension: "webp" };
  if (text.startsWith("GIF87a") || text.startsWith("GIF89a")) return { mime: "image/gif", extension: "gif" };
  if (text.slice(4, 8) === "ftyp" && /avif|avis/.test(text.slice(8, 40))) return { mime: "image/avif", extension: "avif" };
  throw new Error("图片格式不支持或文件损坏（支持 PNG、JPEG、WebP、GIF、AVIF）");
}

export async function readImportFiles(files: File[], progress: IoProgress = () => {}): Promise<ZipLoad> {
  if (!files.length) throw new Error("请选择 xlsx 或 ZIP 文件");
  if (files.reduce((sum, file) => sum + file.size, 0) > MAX_INPUT) throw new Error("所选文件合计不能超过 64MB");
  const workbooks: Array<{ blob: Blob; path: string }> = [];
  const images: ZipImage[] = [];
  const paths = new Set<string>();
  let expanded = 0;
  let count = 0;
  for (const file of files) {
    progress(`正在解析 ${file.name}`);
    if (/\.xlsx$/i.test(file.name)) { workbooks.push({ blob: file, path: "" }); continue; }
    if (!/\.zip$/i.test(file.name)) throw new Error(`不支持文件「${file.name}」，请选择 xlsx 或 ZIP`);
    const buffer = await file.arrayBuffer();
    const directory = validateZipDirectory(buffer);
    expanded += directory.bytes;
    count += directory.count;
    if (expanded > MAX_EXPANDED || count > MAX_ENTRIES) throw new Error("所有 ZIP 合计解压内容不能超过 128MB、2000 个条目");
    const zip = await JSZip.loadAsync(buffer, { checkCRC32: true });
    for (const entry of Object.values(zip.files)) {
      if (entry.dir) continue;
      const path = entry.name.normalize("NFC");
      const key = path.toLowerCase();
      if (paths.has(key)) throw new Error(`多个 ZIP 含重复路径：${path}`);
      paths.add(key);
      if (/\.xlsx$/i.test(path)) { workbooks.push({ blob: await entry.async("blob"), path }); continue; }
      if (!/\.(png|jpe?g|webp|gif|avif)$/i.test(path)) continue;
      const blob = await entry.async("blob");
      if (blob.size > MAX_IMAGE_BYTES) throw new Error(`图片「${path}」不能超过 8MB`);
      const format = await imageFormat(blob);
      images.push({ file: path, key: path.split("/").pop()!.replace(/\.[^.]+$/, ""), blob: new Blob([blob], { type: format.mime }) });
    }
  }
  if (workbooks.length !== 1) throw new Error(workbooks.length ? "发现多份 xlsx，请只保留一份 Excel 文件后重新选择" : "未找到 xlsx，请同时选择 Excel，或使用包含 Excel 的 ZIP");
  return { workbook: await readWorkbook(workbooks[0].blob), workbookPath: workbooks[0].path, images };
}

export async function readZip(file: File): Promise<ZipLoad> {
  return readImportFiles([file]);
}

function workbookBytes(data: WorkbookData) {
  const workbook = XLSX.utils.book_new();
  for (const sheet of data.sheets) {
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(sheet.rows, { header: Object.keys(sheet.rows[0] ?? {}) }), sheet.name);
  }
  return XLSX.write(workbook, { bookType: "xlsx", type: "array" });
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function writeWorkbook(data: WorkbookData, filename: string) {
  download(new Blob([workbookBytes(data)], { type: XLSX_MIME }), filename);
}

export async function buildWorkbookZip(data: WorkbookData, progress: IoProgress = () => {}): Promise<Blob> {
  const copy = structuredClone(data);
  const zip = new JSZip();
  const rows = copy.sheets.filter(sheet => sheet.name === SHEET_BEAD || sheet.name === SHEET_ACCESSORY).flatMap(sheet => sheet.rows);
  const imageRows = rows.filter(row => row.图片);
  if (imageRows.length + 3 > MAX_ENTRIES) throw new Error("导出图片过多，请拆分为少于 1998 张图片的批次");
  const names = new Set<string>();
  let total = 0;
  for (const [index, row] of imageRows.entries()) {
    progress(`正在下载素材 ${index + 1}/${imageRows.length}`);
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 30000);
      let blob: Blob;
      try {
        const response = await fetch(row.图片, { signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        if (Number(response.headers.get("content-length")) > MAX_IMAGE_BYTES) throw new Error("图片超过 8MB");
        blob = await response.blob();
      } finally { clearTimeout(timer); }
      if (blob.size > MAX_IMAGE_BYTES) throw new Error("图片超过 8MB");
      total += blob.size;
      if (total > MAX_EXPANDED) throw new Error("导出素材合计超过 128MB");
      const format = await imageFormat(blob);
      const base = safeImageName(row.水晶名称 ? `${row.水晶名称}-${row.规格}` : `${row.类别}-${row.名称}`);
      let name = `images/${base}.${format.extension}`;
      let suffix = 2;
      while (names.has(name.toLowerCase())) name = `images/${base}-${suffix++}.${format.extension}`;
      names.add(name.toLowerCase());
      zip.file(name, await blob.arrayBuffer());
      row.图片 = name;
    } catch (error) {
      throw new Error(`素材「${row.水晶名称 || row.名称}」下载失败，已取消导出，未生成不完整包：${error instanceof Error ? error.message : "网络错误"}`);
    }
  }
  zip.file("商品数据.xlsx", workbookBytes(copy));
  zip.file("README.txt", "商品数据.xlsx 与 images/ 请保持相对路径。可直接导入整个 ZIP，也可同时选择 xlsx 和纯图片 ZIP。图片列路径优先匹配；模板仍为 xlsx。\n");
  const output = await zip.generateAsync({ type: "blob", compression: "DEFLATE" }, metadata => progress(`正在打包 ${Math.round(metadata.percent)}%`));
  if (output.size > MAX_INPUT) throw new Error("导出 ZIP 超过 64MB，请缩小图片或拆分导出，未生成无法重新导入的包");
  return output;
}

export async function exportWorkbookZip(data: WorkbookData, filename: string, progress?: IoProgress) {
  download(await buildWorkbookZip(data, progress), filename);
}

export async function uploadImage(blob: Blob, name: string): Promise<string> {
  if (blob.size > MAX_IMAGE_BYTES) throw new Error("图片不能超过 8MB");
  const format = await imageFormat(blob);
  const form = new FormData();
  form.append("file", new File([blob], `${safeImageName(name.replace(/\.[^.]+$/, ""))}.${format.extension}`, { type: format.mime }));
  const response = await fetch("/api/upload", { method: "POST", body: form });
  const result = await response.json();
  if (!response.ok || typeof result.url !== "string") throw new Error(result.error || "图片上传失败");
  return result.url;
}
