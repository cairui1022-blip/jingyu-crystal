import type { PreviewCatalog } from "./catalog";

// 文艺命名词：按水晶种类取寓意化的两字词，避免直接用商品名。
const LITERARY_TOKENS: Record<string, string> = {
  "紫水晶": "紫韵",
  "白水晶": "澄光",
  "黄水晶": "金辉",
  "粉水晶": "粉黛",
  "绿幽灵": "青影",
  "黑曜石": "玄墨",
  "海蓝宝": "海蓝",
  "草莓晶": "星粉",
  "月光石": "月华",
  "石榴石": "绯红",
  "虎眼石": "金目",
  "青金石": "帝青",
};

export function generateDesignTitle(beads: number[], catalog: PreviewCatalog): string {
  const counts = new Map<string, number>();
  for (const id of beads) {
    const name = catalog.beads[id]?.title;
    if (!name) continue;
    counts.set(name, (counts.get(name) || 0) + 1);
  }
  const top = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([name]) => LITERARY_TOKENS[name] || name.slice(0, 2));
  if (!top.length) return "我的专属水晶手串";
  return [...new Set(top)].join("·") + "手串";
}
