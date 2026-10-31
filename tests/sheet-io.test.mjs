import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import JSZip from "jszip";
import * as XLSX from "xlsx";

const require = createRequire(import.meta.url);
const ts = require("typescript");
function loadIo(fetcher = fetch) {
  const cache = new Map();
  function load(name) {
    if (cache.has(name)) return cache.get(name);
    const mod = { exports: {} };
    const code = ts.transpileModule(readFileSync(new URL(`../${name}.ts`, import.meta.url), "utf8"), { compilerOptions: { esModuleInterop: true, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023 } }).outputText;
    vm.runInNewContext(code, { module: mod, exports: mod.exports, require: n => n.startsWith("@/") ? load(n.slice(2)) : require(n), Blob, File, FormData, TextDecoder, URL, AbortController, setTimeout, clearTimeout, structuredClone, fetch: fetcher });
    cache.set(name, mod.exports);
    return mod.exports;
  }
  const io = load("app/admin/sheet-io");
  io.guidelines = load("lib/image-guidelines");
  return io;
}
const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
function excel() {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ 水晶名称: "紫水晶", 规格: "8mm", 价格: "8", 图片: "images/a.png" }]), "珠子SKU");
  return new File([XLSX.write(wb, { type: "array", bookType: "xlsx" })], "data.xlsx");
}
async function archive(entries) {
  const zip = new JSZip();
  for (const [name, bytes] of entries) zip.file(name, bytes);
  return new File([await zip.generateAsync({ type: "uint8array" })], "images.zip");
}
test("multi-file Excel + image ZIP, combined ZIP and duplicate Excel validation", async () => {
  const io = loadIo();
  const file = excel();
  const zip = await archive([["images/a.png", png]]);
  const result = await io.readImportFiles([file, zip]);
  assert.equal(result.images[0].blob.type, "image/png");
  assert.equal(result.images[0].file, "images/a.png");
  assert.equal(result.workbook.sheets[0].rows.length, 1);
  const combined = await archive([["data.xlsx", await file.arrayBuffer()], ["images/a.png", png]]);
  assert.equal((await io.readImportFiles([combined])).workbook.sheets.length, 1);
  assert.equal((await io.readImportFiles([file])).images.length, 0);
  await assert.rejects(io.readImportFiles([file, combined]), /多份 xlsx/);
  await assert.rejects(io.readImportFiles([zip]), /未找到 xlsx/);
  await assert.rejects(io.readImportFiles([file, zip, zip]), /重复路径/);
});
test("ZIP rejects traversal, duplicate directory entries and oversized images", async () => {
  const io = loadIo();
  await assert.rejects(io.readImportFiles([excel(), await archive([["../escape.png", png]])]), /不安全路径/);
  const duplicate = await archive([["a.png", png], ["b.png", png]]);
  const buffer = new Uint8Array(await duplicate.arrayBuffer());
  for (let i = 0; i < buffer.length - 4; i++) {
    if (buffer[i] === 98 && buffer[i + 1] === 46 && buffer[i + 2] === 112 && buffer[i + 3] === 110 && buffer[i + 4] === 103) buffer[i] = 97;
  }
  assert.throws(() => io.validateZipDirectory(buffer.buffer), /重复路径/);
  await assert.rejects(io.readImportFiles([excel(), await archive([["large.png", new Uint8Array(8 * 1024 * 1024 + 1)]])]), /8MB/);
});
test("ZIP export uses detected formats, unique safe paths and cancels on fetch failure", async () => {
  const io = loadIo(async () => new Response(png, { headers: { "Content-Type": "application/octet-stream" } }));
  const data = { sheets: [{ name: "配件列表", rows: [{ 类别: "扣头", 名称: "a/b", 图片: "/a.jpg" }, { 类别: "扣头", 名称: "a:b", 图片: "/b.jpg" }] }] };
  const out = await io.buildWorkbookZip(data);
  const zip = await JSZip.loadAsync(await out.arrayBuffer());
  assert.ok(zip.file("images/扣头-a-b.png"));
  assert.ok(zip.file("images/扣头-a-b-2.png"));
  assert.ok(zip.file("README.txt"));
  const workbook = XLSX.read(await zip.file("商品数据.xlsx").async("uint8array"));
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets["配件列表"]);
  assert.equal(rows[0].图片, "images/扣头-a-b.png");
  assert.equal(data.sheets[0].rows[0].图片, "/a.jpg");
  await assert.rejects(loadIo(async () => new Response("", { status: 404 })).buildWorkbookZip(data), /取消导出/);
});

test("ZIP preflight rejects declared expansion limits and too many entries", async () => {
  const io = loadIo();
  const archiveFile = await archive([["a.png", png]]);
  const buffer = new Uint8Array(await archiveFile.arrayBuffer());
  const view = new DataView(buffer.buffer);
  for (let i = 0; i < buffer.length - 46; i++) {
    if (view.getUint32(i, true) === 0x02014b50) { view.setUint32(i + 24, 128 * 1024 * 1024 + 1, true); break; }
  }
  assert.throws(() => io.validateZipDirectory(buffer.buffer), /128MB/);
  const original = await archiveFile.arrayBuffer();
  const directory = new DataView(original);
  directory.setUint16(original.byteLength - 22 + 10, 2001, true);
  assert.throws(() => io.validateZipDirectory(original), /2000/);
});

test("image MIME is repaired on upload and recommendations are non-blocking", async () => {
  let sent;
  const io = loadIo(async (_url, options) => { sent = options.body.get("file"); return Response.json({ url: "/api/media/new.png" }); });
  assert.equal(await io.uploadImage(new Blob([png]), "photo.jpg"), "/api/media/new.png");
  assert.equal(sent.type, "image/png");
  assert.equal(sent.name, "photo.png");
  const guidelines = io.guidelines;
  assert.match(guidelines.imageDimensionAdvice("bead", 300, 300), /实际 300×300px.*可上传/);
  assert.match(guidelines.imageDimensionAdvice("banner", 1600, 1200), /符合尺寸建议/);
  assert.equal(guidelines.imageKindForPath(["home", "heroImage"]), "banner");
  assert.equal(guidelines.imageKindForPath(["brand", "logo"]), "logo");
  assert.equal(guidelines.imageKindForPath(["diy", "beads", 0, "image"]), "bead");
});
