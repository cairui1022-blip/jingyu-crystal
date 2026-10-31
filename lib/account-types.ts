import type { PreviewCatalog } from "./catalog";

export type AccountUser = { id: string; username: string };
export type StoredDesign = {
  id: string; updatedAt: number; title: string; titleTouched?: boolean; wristSize: number;
  beads: number[]; parts: number[]; partPositions: number[]; cord: number; catalog: PreviewCatalog;
};
export type AccountData = {
  works: StoredDesign[];
  addresses: { id: string; name: string; phone: string; detail: string }[];
  index: number;
  profile: { birthDate: string; birthHour?: number; cultureEnabled: boolean };
  coupons: number[];
};
export type AccountSnapshot = { user: null } | {
  user: AccountUser; data: AccountData; version: number; orders: string[]; storage: "cloud" | "local-preview";
};

export function emptyAccountData(): AccountData {
  return { works: [], addresses: [], index: 0, profile: { birthDate: "", cultureEnabled: false }, coupons: [] };
}

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown, max: number, min = 0) => typeof value === "string" && value.length >= min && value.length <= max;
const integer = (value: unknown, min: number, max: number): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const keys = (value: Record<string, unknown>, allowed: string[]) => Object.keys(value).every(key => allowed.includes(key));
const ids = (value: unknown, max: number, min = 0): value is number[] => Array.isArray(value) && value.length <= max && value.every(id => integer(id, min, 10000));

function validCatalog(value: unknown): value is PreviewCatalog {
  if (!record(value) || !keys(value, ["beads", "parts", "cords"])) return false;
  return ["beads", "parts", "cords"].every(group => {
    const entries = value[group];
    if (!record(entries) || Object.keys(entries).length > 1000) return false;
    return Object.entries(entries).every(([id, item]) => {
      if (!/^(0|[1-9]\d{0,4})$/.test(id) || !record(item)
        || !keys(item, ["title", "subtitle", "image", "price", "tag", "renderImage", "renderSpec", "size", "colorGroup", "crystalId", "kind", "color", "style"])
        || !text(item.title, 200, 1)) return false;
      for (const field of ["subtitle", "tag", "size", "colorGroup", "crystalId", "color", "style"]) {
        if (item[field] !== undefined && !text(item[field], 500)) return false;
      }
      for (const field of ["image", "renderImage"]) {
        if (item[field] !== undefined && (!text(item[field], 2048) || (item[field] !== "" && !/^(\/[^/]|https?:\/\/)/.test(item[field] as string)))) return false;
      }
      if (item.price !== undefined && (typeof item.price !== "number" || !Number.isFinite(item.price) || item.price < 0 || item.price > 1000000)) return false;
      if (group === "beads" && (!text(item.size, 100, 1) || !text(item.colorGroup, 100))) return false;
      if (group === "parts" && !["clasp", "spacer", "pendant", "metal", "extension", "package"].includes(item.kind as string)) return false;
      if (group === "cords" && (!text(item.color, 100) || !text(item.style, 100))) return false;
      if (item.renderSpec !== undefined) {
        const spec = item.renderSpec;
        if (!record(spec) || !keys(spec, ["widthMm", "heightMm", "spanMm", "bounds", "anchorX", "anchorY", "rotation"])) return false;
        for (const field of ["widthMm", "heightMm", "spanMm", "anchorX", "anchorY", "rotation"]) {
          if (typeof spec[field] !== "number" || !Number.isFinite(spec[field]) || Math.abs(spec[field] as number) > 1000) return false;
        }
        if ((spec.widthMm as number) <= 0 || (spec.heightMm as number) <= 0 || (spec.spanMm as number) < 0) return false;
        const bounds = spec.bounds;
        if (!record(bounds) || !keys(bounds, ["x", "y", "width", "height"]) || !["x", "y", "width", "height"].every(field => typeof bounds[field] === "number" && Number.isFinite(bounds[field]) && (bounds[field] as number) >= 0 && (bounds[field] as number) <= 1) || !(Number(bounds.width) > 0) || !(Number(bounds.height) > 0)) return false;
      }
      return true;
    });
  });
}

export function validAccountData(value: unknown): value is AccountData {
  if (!record(value) || !keys(value, ["works", "addresses", "index", "profile", "coupons"])) return false;
  if (!Array.isArray(value.works) || value.works.length > 100 || !value.works.every(work => {
    if (!record(work) || !keys(work, ["id", "updatedAt", "title", "titleTouched", "wristSize", "beads", "parts", "partPositions", "cord", "catalog"])
      || !text(work.id, 100, 1) || !integer(work.updatedAt, 0, 8640000000000000) || !text(work.title, 80, 1)
      || (work.titleTouched !== undefined && typeof work.titleTouched !== "boolean")
      || typeof work.wristSize !== "number" || !Number.isFinite(work.wristSize) || work.wristSize < 10 || work.wristSize > 25
      || !ids(work.beads, 60) || !ids(work.parts, 12, 1) || !ids(work.partPositions, 12) || work.parts.length !== work.partPositions.length
      || !integer(work.cord, 0, 10000) || !validCatalog(work.catalog)) return false;
    const beads = work.beads;
    const catalog = work.catalog;
    return work.partPositions.every(id => id < beads.length) && beads.every(id => catalog.beads[id]) && work.parts.every(id => catalog.parts[id]) && !!catalog.cords[work.cord];
  }) || new Set(value.works.map(work => work.id)).size !== value.works.length) return false;
  if (!Array.isArray(value.addresses) || value.addresses.length > 30 || !value.addresses.every(address => record(address) && keys(address, ["id", "name", "phone", "detail"]) && text(address.id, 100, 1) && text(address.name, 40, 1) && typeof address.phone === "string" && /^1\d{10}$/.test(address.phone) && text(address.detail, 200, 1)) || new Set(value.addresses.map(address => address.id)).size !== value.addresses.length) return false;
  if (!integer(value.index, 0, Math.max(0, value.addresses.length - 1)) || !ids(value.coupons, 100) || new Set(value.coupons).size !== value.coupons.length) return false;
  const profile = value.profile;
  if (!record(profile) || !keys(profile, ["birthDate", "birthHour", "cultureEnabled"]) || typeof profile.cultureEnabled !== "boolean" || !text(profile.birthDate, 10) || (profile.birthHour !== undefined && !integer(profile.birthHour, 0, 23))) return false;
  if (profile.birthDate !== "") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(profile.birthDate as string)) return false;
    const date = new Date(`${profile.birthDate}T00:00:00Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== profile.birthDate || (profile.birthDate as string) < "1900-01-01" || date.getTime() > Date.now()) return false;
  }
  return !profile.cultureEnabled || profile.birthDate !== "";
}
