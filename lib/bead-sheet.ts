import type { SiteContent } from "./site-content";
import type { AccessoryKind, CrystalProfile } from "./product-types";

export type Path = Array<string | number>;
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export type SheetRow = Record<string, string>;
export type SheetData = { name: string; rows: SheetRow[] };
export type WorkbookData = { sheets: SheetData[] };

export const SHEET_PROFILE = "水晶档案";
export const SHEET_BEAD = "珠子SKU";
export const SHEET_CORD = "线材";
export const SHEET_ACCESSORY = "配件列表";
export const SHEET_README = "说明";

export const PROFILE_HEADERS = ["水晶名称", "档案ID", "色泽", "通透度", "质感", "产地", "适合风格", "对应偏好", "象征寓意"];
export const BEAD_HEADERS = ["水晶名称", "规格", "价格", "图片"];
export const CORD_HEADERS = ["名称", "价格", "说明", "颜色", "线条样式"];
export const ACCESSORY_HEADERS = ["类别", "名称", "价格", "说明", "图片"];

export const ACCESSORY_KINDS: AccessoryKind[] = ["clasp", "spacer", "pendant", "metal", "extension", "package"];
export const ACCESSORY_KIND_LABELS: Record<AccessoryKind, string> = { clasp: "扣头", spacer: "隔珠", pendant: "吊坠", metal: "金属配件", extension: "延长链", package: "包装" };
export const CORD_STYLES = ["solid", "dashed", "double", "dotted"];
export const CORD_STYLE_LABELS: Record<string, string> = { solid: "实线", dashed: "虚线", double: "双线", dotted: "点线" };

export type ParseIssue = { sheet: string; row: number; message: string };
export type ParsedBead = { crystal: string; size: string; price: number; image: string };
export type ParsedCord = { title: string; price: number; subtitle: string; color: string; style: string };
export type ParsedAccessory = { kind: AccessoryKind; title: string; price: number; subtitle: string; image: string };
export type DiyParse = {
  profiles: CrystalProfile[];
  beads: ParsedBead[];
  cords: ParsedCord[];
  present: { profiles: boolean; beads: boolean; cords: boolean };
  issues: ParseIssue[];
};
export type AccessoryParse = { items: ParsedAccessory[]; issues: ParseIssue[] };
export type ImportMode = "add" | "replace";

const cell = (row: SheetRow, key: string) => (row[key] ?? "").trim();
const splitList = (value: string) => value.split(/[、,，]/).map(item => item.trim()).filter(Boolean);

function parsePrice(value: string): number | null {
  if (!value) return null;
  const price = Number(value);
  return Number.isFinite(price) && price >= 0 ? price : null;
}

export function parseSize(value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  const number = Number.parseFloat(text);
  if (!Number.isFinite(number) || number <= 0) return null;
  return /^\d+(\.\d+)?$/.test(text) ? `${text}mm` : text;
}

function parseColor(value: string): string | null {
  if (!value) return "";
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(value) ? value : null;
}

function parseCordStyle(value: string): string | null {
  if (!value) return "solid";
  const byLabel = Object.entries(CORD_STYLE_LABELS).find(([, label]) => label === value)?.[0];
  if (byLabel) return byLabel;
  return CORD_STYLES.includes(value) ? value : null;
}

function parseAccessoryKind(value: string): AccessoryKind | null {
  const byLabel = (Object.entries(ACCESSORY_KIND_LABELS) as Array<[AccessoryKind, string]>).find(([, label]) => label === value)?.[0];
  if (byLabel) return byLabel;
  return (ACCESSORY_KINDS as string[]).includes(value) ? (value as AccessoryKind) : null;
}

function sheetOf(data: WorkbookData, name: string): SheetRow[] | null {
  const sheet = data.sheets.find(item => item.name === name);
  return sheet ? sheet.rows : null;
}

function readmeRows(kind: "diy" | "accessory"): SheetRow[] {
  const rows: SheetRow[] = [
    { 项目: "必填列", 说明: "带 * 的列必填；其余列可留空。" },
    { 项目: "规格", 说明: "珠子直径数字，如 8mm 或 8（纯数字自动补 mm）。" },
    { 项目: "价格", 说明: "不小于 0 的数字，可带小数。" },
    { 项目: "适合风格 / 对应偏好", 说明: "多个值用顿号分隔，如：清新淡雅、简约治愈。" },
    { 项目: "图片", 说明: "可填已有图片 URL 或 ZIP 内相对路径（如 images/紫水晶-8mm.png）；路径优先匹配，上传后的新 URL 优先于原 URL。" },
    { 项目: "ZIP 批量传图", 说明: kind === "diy" ? "可多选 xlsx + 图片 ZIP，或选内含 xlsx 的 ZIP；珠子图命名 <水晶名>-<规格>.png。" : "可多选 xlsx + 图片 ZIP，或选内含 xlsx 的 ZIP；配件图命名 <类别>-<名称>.png（如 扣头-银扣头.png）；兼容唯一旧名称。" },
    { 项目: "文件限制", 说明: "仅允许一份 xlsx；单图 8MB，压缩包合计 64MB，解压合计 128MB，最多 2000 个条目；不允许重复或越界路径。" },
    { 项目: "图片建议", 说明: kind === "diy" ? "珠子建议 800–1600px 正方形透明 PNG。" : "配件建议长边 800–1600px，正方形透明画布，保留真实比例。" },
    { 项目: "批量新增", 说明: "已存在的组合（水晶+规格 / 名称）跳过，只追加新数据。" },
    { 项目: "全量替换", 说明: "用文件内容整体替换对应工作表的数据，并重置俯拍展示校准（回到默认校准）。" },
  ];
  return rows;
}

export function buildDiyData(content: SiteContent): WorkbookData {
  const profiles = content.diy.crystalProfiles.map(profile => ({
    水晶名称: profile.name, 档案ID: profile.id, 色泽: profile.appearance, 通透度: profile.transparency,
    质感: profile.texture, 产地: profile.origin || "", 适合风格: profile.styles.join("、"), 对应偏好: profile.preferences.join("、"), 象征寓意: profile.symbolism,
  }));
  const beads = content.diy.beads.map(bead => ({
    水晶名称: bead.colorGroup || bead.title, 规格: bead.size, 价格: String(bead.price ?? ""), 图片: bead.image || "",
  }));
  const cords = content.diy.cords.map(cord => ({
    名称: cord.title, 价格: String(cord.price ?? ""), 说明: cord.subtitle || "", 颜色: cord.color || "", 线条样式: CORD_STYLE_LABELS[cord.style] || cord.style,
  }));
  return { sheets: [
    { name: SHEET_PROFILE, rows: profiles },
    { name: SHEET_BEAD, rows: beads },
    { name: SHEET_CORD, rows: cords },
    { name: SHEET_README, rows: readmeRows("diy") },
  ] };
}

export function buildDiyTemplate(): WorkbookData {
  return { sheets: [
    { name: SHEET_PROFILE, rows: [
      { 水晶名称: "紫水晶", 档案ID: "amethyst", 色泽: "紫色，呈柔和的深浅层次", 通透度: "透明至半透明", 质感: "晶莹光泽与自然内含纹理", 产地: "乌拉圭、巴西", 适合风格: "清新淡雅、简约治愈", 对应偏好: "情绪疗愈、睡眠", 象征寓意: "安定、专注与内在平衡的文化象征" },
      { 水晶名称: "粉晶", 档案ID: "", 色泽: "柔和的浅粉色", 通透度: "半透明", 质感: "柔润光泽与轻微雾感", 产地: "巴西、马达加斯加", 适合风格: "温柔浪漫、清新淡雅", 对应偏好: "桃花、人际关系", 象征寓意: "温柔、关怀与亲密关系的文化象征" },
    ] },
    { name: SHEET_BEAD, rows: [
      { 水晶名称: "紫水晶", 规格: "8mm", 价格: "8", 图片: "" },
      { 水晶名称: "紫水晶", 规格: "10mm", 价格: "12", 图片: "" },
      { 水晶名称: "粉晶", 规格: "8mm", 价格: "8", 图片: "" },
    ] },
    { name: SHEET_CORD, rows: [
      { 名称: "透明弹力线", 价格: "6", 说明: "柔软隐形", 颜色: "#d7cbe0", 线条样式: "实线" },
      { 名称: "金色编织线", 价格: "12", 说明: "精致闪耀", 颜色: "#c99a4b", 线条样式: "虚线" },
    ] },
    { name: SHEET_README, rows: readmeRows("diy") },
  ] };
}

export function buildAccessoryData(content: SiteContent): WorkbookData {
  const items = content.accessories.groups.flatMap(group => group.items.map(item => ({
    类别: ACCESSORY_KIND_LABELS[group.kind || "metal"] || group.kind || "", 名称: item.title, 价格: String(item.price ?? ""), 说明: item.subtitle || "", 图片: item.image || "",
  })));
  return { sheets: [
    { name: SHEET_ACCESSORY, rows: items },
    { name: SHEET_README, rows: readmeRows("accessory") },
  ] };
}

export function buildAccessoryTemplate(): WorkbookData {
  return { sheets: [
    { name: SHEET_ACCESSORY, rows: [
      { 类别: "扣头", 名称: "银扣头", 价格: "8", 说明: "简约银扣", 图片: "" },
      { 类别: "隔珠", 名称: "银隔珠", 价格: "10", 说明: "间隔装饰", 图片: "" },
    ] },
    { name: SHEET_README, rows: readmeRows("accessory") },
  ] };
}

export function parseDiy(data: WorkbookData, existing: SiteContent): DiyParse {
  const issues: ParseIssue[] = [];
  const profileRows = sheetOf(data, SHEET_PROFILE);
  const beadRows = sheetOf(data, SHEET_BEAD);
  const cordRows = sheetOf(data, SHEET_CORD);
  const profiles: CrystalProfile[] = [];
  const seenNames = new Map<string, number>();
  const seenIds = new Set<string>();
  for (const [index, row] of (profileRows ?? []).entries()) {
    const rowNo = index + 1;
    const name = cell(row, "水晶名称");
    if (!name) { issues.push({ sheet: SHEET_PROFILE, row: rowNo, message: "水晶名称不能为空" }); continue; }
    if (seenNames.has(name)) { issues.push({ sheet: SHEET_PROFILE, row: rowNo, message: `水晶「${name}」在文件内重复` }); continue; }
    seenNames.set(name, rowNo);
    const id = cell(row, "档案ID");
    if (id && seenIds.has(id)) { issues.push({ sheet: SHEET_PROFILE, row: rowNo, message: `档案ID「${id}」在文件内重复` }); continue; }
    if (id) seenIds.add(id);
    const appearance = cell(row, "色泽");
    const transparency = cell(row, "通透度");
    const texture = cell(row, "质感");
    const origin = cell(row, "产地");
    const symbolism = cell(row, "象征寓意");
    const styles = splitList(cell(row, "适合风格"));
    const preferences = splitList(cell(row, "对应偏好"));
    if (!appearance || !transparency || !texture || !symbolism || !styles.length || !preferences.length) {
      issues.push({ sheet: SHEET_PROFILE, row: rowNo, message: `「${name}」需完整填写色泽、通透度、质感、适合风格、对应偏好、象征寓意` });
      continue;
    }
    profiles.push({ id: id || name, name, appearance, transparency, texture, origin: origin || undefined, styles, symbolism, preferences });
  }
  const beads: ParsedBead[] = [];
  const seenBeads = new Map<string, number>();
  const knownCrystals = new Set([...profiles.map(profile => profile.name), ...existing.diy.crystalProfiles.map(profile => profile.name)]);
  for (const [index, row] of (beadRows ?? []).entries()) {
    const rowNo = index + 1;
    const crystal = cell(row, "水晶名称");
    if (!crystal) { issues.push({ sheet: SHEET_BEAD, row: rowNo, message: "水晶名称不能为空" }); continue; }
    const size = parseSize(cell(row, "规格"));
    if (!size) { issues.push({ sheet: SHEET_BEAD, row: rowNo, message: `「${crystal}」规格需为直径数字（如 8mm）` }); continue; }
    const price = parsePrice(cell(row, "价格"));
    if (price === null) { issues.push({ sheet: SHEET_BEAD, row: rowNo, message: `「${crystal} ${size}」价格需为不小于 0 的数字` }); continue; }
    const key = `${crystal}|${size}`;
    if (seenBeads.has(key)) { issues.push({ sheet: SHEET_BEAD, row: rowNo, message: `「${crystal} ${size}」在文件内重复` }); continue; }
    seenBeads.set(key, rowNo);
    if (!knownCrystals.has(crystal)) { issues.push({ sheet: SHEET_BEAD, row: rowNo, message: `水晶「${crystal}」不存在，请先在水晶档案表中填写` }); continue; }
    beads.push({ crystal, size, price, image: cell(row, "图片") });
  }
  const cords: ParsedCord[] = [];
  const seenCords = new Map<string, number>();
  for (const [index, row] of (cordRows ?? []).entries()) {
    const rowNo = index + 1;
    const title = cell(row, "名称");
    if (!title) { issues.push({ sheet: SHEET_CORD, row: rowNo, message: "线材名称不能为空" }); continue; }
    if (seenCords.has(title)) { issues.push({ sheet: SHEET_CORD, row: rowNo, message: `线材「${title}」在文件内重复` }); continue; }
    seenCords.set(title, rowNo);
    const price = parsePrice(cell(row, "价格"));
    if (price === null) { issues.push({ sheet: SHEET_CORD, row: rowNo, message: `「${title}」价格需为不小于 0 的数字` }); continue; }
    const color = parseColor(cell(row, "颜色"));
    if (color === null) { issues.push({ sheet: SHEET_CORD, row: rowNo, message: `「${title}」颜色需为 # 开头的 hex 值` }); continue; }
    const style = parseCordStyle(cell(row, "线条样式"));
    if (style === null) { issues.push({ sheet: SHEET_CORD, row: rowNo, message: `「${title}」线条样式需为 实线/虚线/双线/点线` }); continue; }
    cords.push({ title, price, subtitle: cell(row, "说明"), color, style });
  }
  return { profiles, beads, cords, present: { profiles: !!profileRows, beads: !!beadRows, cords: !!cordRows }, issues };
}

export function parseAccessory(data: WorkbookData): AccessoryParse {
  const issues: ParseIssue[] = [];
  const items: ParsedAccessory[] = [];
  const seen = new Map<string, number>();
  for (const [index, row] of (sheetOf(data, SHEET_ACCESSORY) ?? []).entries()) {
    const rowNo = index + 1;
    const kind = parseAccessoryKind(cell(row, "类别"));
    if (!kind) { issues.push({ sheet: SHEET_ACCESSORY, row: rowNo, message: `类别需为 ${Object.values(ACCESSORY_KIND_LABELS).join("/")}` }); continue; }
    const title = cell(row, "名称");
    if (!title) { issues.push({ sheet: SHEET_ACCESSORY, row: rowNo, message: "配件名称不能为空" }); continue; }
    const price = parsePrice(cell(row, "价格"));
    if (price === null) { issues.push({ sheet: SHEET_ACCESSORY, row: rowNo, message: `「${title}」价格需为不小于 0 的数字` }); continue; }
    const key = `${kind}|${title}`;
    if (seen.has(key)) { issues.push({ sheet: SHEET_ACCESSORY, row: rowNo, message: `「${ACCESSORY_KIND_LABELS[kind]} ${title}」在文件内重复` }); continue; }
    seen.set(key, rowNo);
    items.push({ kind, title, price, subtitle: cell(row, "说明"), image: cell(row, "图片") });
  }
  return { items, issues };
}

function beadFromRow(row: ParsedBead, profiles: CrystalProfile[]) {
  const profile = profiles.find(item => item.name === row.crystal);
  return { title: row.crystal, colorGroup: row.crystal, size: row.size, price: row.price, image: row.image, crystalId: profile?.id ?? "" };
}

export function mergeDiy(content: SiteContent, parsed: DiyParse, mode: ImportMode, imageUrls: Array<string | null> = []): SiteContent {
  const urlFor = (index: number) => imageUrls[index] || "";
  if (mode === "replace") {
    const profiles = parsed.present.profiles ? parsed.profiles.map(profile => ({ ...profile })) : content.diy.crystalProfiles;
    const beads = parsed.beads.map((row, index) => beadFromRow({ ...row, image: urlFor(index) || row.image }, profiles));
    const cords = parsed.cords.map(row => ({ title: row.title, subtitle: row.subtitle, price: row.price, color: row.color, style: row.style }));
    return {
      ...content,
      diy: {
        ...content.diy,
        crystalProfiles: parsed.present.profiles ? profiles : content.diy.crystalProfiles,
        beads: parsed.present.beads ? beads : content.diy.beads,
        cords: parsed.present.cords ? cords : content.diy.cords,
      },
    };
  }
  const profiles = [...content.diy.crystalProfiles];
  for (const profile of parsed.profiles) {
    if (!profiles.some(item => item.name === profile.name)) profiles.push({ ...profile });
  }
  const beads = [...content.diy.beads];
  parsed.beads.forEach((row, index) => {
    if (beads.some(item => (item.colorGroup || item.title) === row.crystal && item.size === row.size)) return;
    beads.push(beadFromRow({ ...row, image: urlFor(index) || row.image }, profiles));
  });
  const cords = [...content.diy.cords];
  parsed.cords.forEach(row => {
    if (cords.some(item => item.title === row.title)) return;
    cords.push({ title: row.title, subtitle: row.subtitle, price: row.price, color: row.color, style: row.style });
  });
  return { ...content, diy: { ...content.diy, crystalProfiles: profiles, beads, cords } };
}

export function mergeAccessory(content: SiteContent, parsed: AccessoryParse, mode: ImportMode, imageUrls: Array<string | null> = []): SiteContent {
  const urlFor = (index: number) => imageUrls[index] || "";
  const labelOf = (kind: AccessoryKind) => ACCESSORY_KIND_LABELS[kind];
  if (mode === "replace") {
    const groups = ACCESSORY_KINDS.map(kind => ({
      title: content.accessories.groups.find(group => group.kind === kind)?.title || labelOf(kind),
      kind,
      items: parsed.items.filter(item => item.kind === kind).map(item => ({ title: item.title, subtitle: item.subtitle, price: item.price, image: urlFor(parsed.items.indexOf(item)) || item.image })),
    })).filter(group => group.items.length);
    return { ...content, accessories: { ...content.accessories, groups } };
  }
  const groups = content.accessories.groups.map(group => ({ ...group, items: [...group.items] }));
  for (const item of parsed.items) {
    const index = parsed.items.indexOf(item);
    const group = groups.find(value => value.kind === item.kind);
    if (group && group.items.some(value => value.title === item.title)) continue;
    const entry = { title: item.title, subtitle: item.subtitle, price: item.price, image: urlFor(index) || item.image };
    if (group) group.items.push(entry);
    else groups.splice(ACCESSORY_KINDS.indexOf(item.kind), 0, { title: labelOf(item.kind), kind: item.kind, items: [entry] });
  }
  return { ...content, accessories: { ...content.accessories, groups } };
}

export function beadImageKey(crystal: string, size: string) {
  return `${crystal}-${size}`;
}

export function accessoryImageKey(kind: AccessoryKind, title: string) {
  return `${ACCESSORY_KIND_LABELS[kind]}-${title}`;
}

export function safeImageName(name: string): string {
  return name.normalize("NFC").replace(/[\u0000-\u001f\u007f/\\:*?"<>|]/g, "-").replace(/^[.\s]+|[.\s]+$/g, "").slice(0, 120) || "image";
}

export function matchImagePaths(rows: Array<{ image: string; key: string; legacyKey?: string }>, files: string[], workbookPath = "") {
  const matched: Array<{ index: number; file: string }> = [];
  const used = new Set<string>();
  const folder = workbookPath.includes("/") ? workbookPath.slice(0, workbookPath.lastIndexOf("/") + 1) : "";
  rows.forEach((row, index) => {
    const path = row.image.replace(/\\/g, "/").replace(/^\.\//, "");
    let hit = files.find(file => file === folder + path) || files.find(file => file === path);
    if (!hit && path && !/^(https?:|\/|data:)/i.test(path)) throw new Error(`第 ${index + 1} 条图片路径「${row.image}」未在 ZIP 中找到`);
    if (!hit) {
      for (const key of [row.key, row.legacyKey].filter(Boolean)) {
        if (key === row.legacyKey && rows.filter(value => value.legacyKey === key).length > 1) continue;
        const candidates = files.filter(file => file.split("/").pop()?.replace(/\.[^.]+$/, "") === key);
        if (candidates.length > 1) throw new Error(`图片「${key}」存在多个同名文件，请在图片列填写完整路径`);
        if (candidates.length === 1) { hit = candidates[0]; break; }
      }
    }
    if (hit) { matched.push({ index, file: hit }); used.add(hit); }
  });
  return { matched, unmatchedFiles: files.filter(file => !used.has(file)) };
}

export function matchImages(keys: string[], files: string[]): { matched: Array<{ index: number; file: string }>; unmatchedFiles: string[] } {
  const used = new Set<string>();
  const matched: Array<{ index: number; file: string }> = [];
  keys.forEach((key, index) => {
    const hit = files.find(file => !used.has(file) && file === key);
    if (hit) { used.add(hit); matched.push({ index, file: hit }); }
  });
  return { matched, unmatchedFiles: files.filter(file => !used.has(file)) };
}
