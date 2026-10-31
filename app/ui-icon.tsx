import type { CSSProperties } from "react";

const paths = {
  home: "M3 10 12 3l9 7M5 9v12h5v-7h4v7h5V9",
  crystal: "m12 2 7 6-2 10-5 4-5-4L5 8l7-6Zm0 0-3 6 3 14 3-14-3-6ZM5 8h14",
  sparkle: "m12 3 2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6L12 3Zm7-1v4m-2-2h4",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a8 8 0 0 1 16 0v2",
  cart: "M2 3h3l3 13h11l3-10H6M10 21h.01M18 21h.01",
  pin: "M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  order: "M8 3H5v18l3-2 4 2 4-2 3 2V3h-3M8 2h8v4H8V2Zm0 9h8m-8 4h5",
  coupon: "M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4V5Zm11 0v3m0 3v2m0 3v3",
  gift: "M3 8h18v4H3V8Zm2 4v9h14v-9M12 8v13m0-13H8a3 3 0 1 1 3-3l1 3Zm0 0h4a3 3 0 1 0-3-3l-1 3Z",
  edit: "m14 4 6 6m-16 10 1-5L16 4a3 3 0 0 1 4 4L9 19l-5 1Z",
  copy: "M11 9h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1",
  heart: "M20 5a5 5 0 0 0-8 1 5 5 0 0 0-8-1c-5 5 3 12 8 16 5-4 13-11 8-16Z",
  leaf: "M20 3C10 2 3 6 4 14c1 6 8 8 12 3 3-4 4-9 4-14ZM4 21 16 9",
  ai: "M8 5h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3ZM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3M8 14l2-5 2 5m-3-2h2m4-3v5",
  layers: "m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5",
  bracelet: "M9 4a8 8 0 1 0 6 0M9 4l3-2 3 2-3 4-3-4ZM5 7h.01M4 12h.01M6 17h.01M12 20h.01M18 17h.01M20 12h.01M19 7h.01",
  bulb: "M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0l-1 4H9l-1-4Zm4-5v9",
  lock: "M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5V10Zm7 5v2",
  moon: "M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z",
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5",
  book: "M12 5C9 3 5 3 2 4v16c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1Zm0 0v16",
  people: "M10 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm10 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM1 21v-3a6 6 0 0 1 12 0v3m0-8a6 6 0 0 1 10 5v3",
  shield: "m12 2 8 3v7c0 5-8 10-8 10S4 17 4 12V5l8-3Zm-4 10 3 3 5-6",
  check: "m5 12 4 4L19 6",
  close: "m6 6 12 12M6 18 18 6",
  back: "m15 5-7 7 7 7",
  next: "m9 5 7 7-7 7",
  arrow: "M6 18 18 6M6 6h12v12",
  left: "M20 12H4m6-6-6 6 6 6",
  right: "M4 12h16m-6-6 6 6-6 6",
  plus: "M12 5v14M5 12h14",
  refresh: "M20 7v5h-5M4 17v-5h5m-4-4a8 8 0 0 1 14-3l1 7M4 12l1 7a8 8 0 0 0 14-3",
  undo: "M9 4 3 10l6 6M3 10h10a7 7 0 0 1 7 10",
  redo: "m15 4 6 6-6 6m6-6H11a7 7 0 0 0-7 10",
  dice: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM7 7h.01M17 7h.01M12 12h.01M7 17h.01M17 17h.01",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7",
  ruler: "M3 8h18v8H3zM7 8v3m4-3v3m4-3v3m4-3v3",
} as const;

export type IconName = keyof typeof paths;

export function UiIcon({ name, className = "", style }: { name: IconName; className?: string; style?: CSSProperties }) {
  return <svg className={`ui-icon ${className}`} data-icon={name} style={style} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={paths[name]} /></svg>;
}

// Only built-in UI assets are replaced; catalog and custom-upload URLs stay intact.
export function builtinIcon(source: string): IconName | undefined {
  if (source.startsWith("/assets/uploaded/01-home/")) {
    const file = source.split("/").at(-1);
    return ({ "07-feature-icon-1.png": "ai", "08-feature-icon-2.png": "edit", "09-feature-icon-3.png": "layers", "11-feature-icon-5.png": "coupon", "19-bottom-nav-1.png": "home", "20-bottom-nav-2.png": "bracelet", "21-bottom-nav-3.png": "bulb", "22-bottom-nav-4.png": "cart", "23-bottom-nav-5.png": "user" } as Record<string, IconName>)[file || ""];
  }
  if (!source.startsWith("/assets/icons/")) return;
  const file = source.split("/").at(-1) || "";
  if (file.includes("address")) return "pin";
  if (file.includes("coupon")) return "coupon";
  if (file.includes("gift")) return "gift";
  if (file.includes("shield")) return "shield";
  if (file.includes("parse-complete")) return "check";
  if (file.includes("making") || file.includes("custom-note")) return "crystal";
  if (file.includes("order-note")) return "order";
  if (file.includes("crystal-energy")) return "sparkle";
  if (file.includes("brand-crystal")) return "crystal";
}
