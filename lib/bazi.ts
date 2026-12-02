// lunar-javascript has no bundled declarations; keep its narrow API typed here.
// @ts-expect-error The package publishes JavaScript only.
import lunar from "lunar-javascript";

export type FiveElement = "木" | "火" | "土" | "金" | "水";
export const FIVE_ELEMENTS: readonly FiveElement[] = ["木", "火", "土", "金", "水"];

const GAN_ELEMENT: Record<string, FiveElement> = {
  甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水",
};
const ZHI_MAIN_ELEMENT: Record<string, FiveElement> = {
  子: "水", 丑: "土", 寅: "木", 卯: "木", 辰: "土", 巳: "火", 午: "火", 未: "土", 申: "金", 酉: "金", 戌: "土", 亥: "水",
};
const GENERATES: Record<FiveElement, FiveElement> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const CONTROLS: Record<FiveElement, FiveElement> = { 木: "土", 火: "金", 土: "水", 金: "木", 水: "火" };
const HIDE_WEIGHTS = [0.6, 0.3, 0.1];

// 五行→色系，口径同 bazi-crystal/references/crystal-rules.md
export const ELEMENT_COLORS: Record<FiveElement, string[]> = {
  木: ["青", "绿"],
  火: ["红", "橙", "紫"],
  土: ["黄", "棕", "米"],
  金: ["白", "银", "金"],
  水: ["黑", "蓝", "灰"],
};

// 穷通宝典调候用神表（日干×月支→首用干，常用简化版）
const TIAOHOU: Record<string, Record<string, string[]>> = {
  甲: { 寅: ["庚", "丙", "戊"], 卯: ["庚", "丙", "戊"], 辰: ["庚", "壬", "癸"], 巳: ["壬", "癸", "庚"], 午: ["壬", "癸", "庚"], 未: ["壬", "癸", "庚"], 申: ["庚", "丁", "丙"], 酉: ["庚", "丁", "丙"], 戌: ["庚", "壬", "癸"], 亥: ["庚", "丁", "丙"], 子: ["庚", "丁", "丙"], 丑: ["庚", "丁", "丙"] },
  乙: { 寅: ["丙", "戊"], 卯: ["丙", "戊"], 辰: ["丙", "戊", "庚"], 巳: ["丙", "戊", "壬", "癸"], 午: ["壬", "癸", "丙"], 未: ["壬", "癸", "丙"], 申: ["丙", "戊", "壬"], 酉: ["丙", "戊", "壬", "癸"], 戌: ["丙", "戊", "壬", "癸"], 亥: ["丙", "戊"], 子: ["丙", "戊", "庚"], 丑: ["丙", "戊", "庚"] },
  丙: { 寅: ["壬", "甲"], 卯: ["壬", "甲"], 辰: ["壬", "甲"], 巳: ["壬", "癸"], 午: ["壬", "癸"], 未: ["壬", "癸"], 申: ["甲", "壬"], 酉: ["甲", "壬"], 戌: ["甲", "壬"], 亥: ["戊", "己"], 子: ["戊", "己"], 丑: ["戊", "己"] },
  丁: { 寅: ["甲", "壬", "庚"], 卯: ["甲", "壬", "庚"], 辰: ["甲", "壬", "庚"], 巳: ["甲", "壬", "庚"], 午: ["甲", "壬", "庚"], 未: ["甲", "壬", "庚"], 申: ["甲", "壬", "庚"], 酉: ["甲", "壬", "庚"], 戌: ["甲", "壬", "庚"], 亥: ["庚", "甲"], 子: ["庚", "甲"], 丑: ["庚", "甲"] },
  戊: { 寅: ["甲", "丙", "壬"], 卯: ["甲", "丙", "壬"], 辰: ["甲", "丙", "癸"], 巳: ["甲", "丙", "癸"], 午: ["甲", "丙", "癸"], 未: ["甲", "丙", "癸"], 申: ["甲", "丙", "壬"], 酉: ["甲", "丙", "壬"], 戌: ["甲", "丙", "壬"], 亥: ["甲", "丙", "壬"], 子: ["甲", "丙", "壬"], 丑: ["甲", "丙", "壬"] },
  己: { 寅: ["甲", "丙", "癸"], 卯: ["甲", "丙", "癸"], 辰: ["甲", "丙", "癸"], 巳: ["甲", "丙", "癸"], 午: ["甲", "丙", "癸"], 未: ["甲", "丙", "癸"], 申: ["甲", "丙", "壬"], 酉: ["甲", "丙", "壬"], 戌: ["甲", "丙", "壬"], 亥: ["甲", "丙", "壬"], 子: ["甲", "丙", "壬"], 丑: ["甲", "丙", "壬"] },
  庚: { 寅: ["戊", "甲", "壬"], 卯: ["戊", "甲", "壬"], 辰: ["甲", "壬", "戊"], 巳: ["甲", "壬", "戊"], 午: ["甲", "壬", "戊"], 未: ["甲", "壬", "戊"], 申: ["甲", "壬", "丙"], 酉: ["甲", "壬", "丙"], 戌: ["甲", "壬", "丙"], 亥: ["甲", "丙", "壬"], 子: ["甲", "丙", "壬"], 丑: ["甲", "丙", "壬"] },
  辛: { 寅: ["甲", "壬", "戊"], 卯: ["甲", "壬", "戊"], 辰: ["甲", "壬", "戊"], 巳: ["甲", "壬", "戊"], 午: ["甲", "壬", "戊"], 未: ["甲", "壬", "戊"], 申: ["甲", "壬", "戊"], 酉: ["甲", "壬", "戊"], 戌: ["甲", "壬", "戊"], 亥: ["甲", "壬", "戊"], 子: ["甲", "壬", "戊"], 丑: ["甲", "壬", "戊"] },
  壬: { 寅: ["戊", "甲", "丙"], 卯: ["戊", "甲", "丙"], 辰: ["戊", "甲", "丙"], 巳: ["戊", "甲", "丙"], 午: ["戊", "甲", "丙"], 未: ["戊", "甲", "丙"], 申: ["戊", "甲", "丙"], 酉: ["戊", "甲", "丙"], 戌: ["戊", "甲", "丙"], 亥: ["戊", "甲", "丙"], 子: ["戊", "甲", "丙"], 丑: ["戊", "甲", "丙"] },
  癸: { 寅: ["甲", "丙", "戊"], 卯: ["甲", "丙", "戊"], 辰: ["甲", "丙", "戊"], 巳: ["甲", "丙", "戊"], 午: ["甲", "丙", "戊"], 未: ["甲", "丙", "戊"], 申: ["甲", "丙", "戊"], 酉: ["甲", "丙", "戊"], 戌: ["甲", "丙", "戊"], 亥: ["甲", "丙", "戊"], 子: ["甲", "丙", "戊"], 丑: ["甲", "丙", "戊"] },
};

// 商品库 colorGroup → 五行（数据驱动，新增珠子时同步维护）
export const BEAD_ELEMENT: Record<string, FiveElement> = {
  绿幽灵: "木", 葡萄石: "木", 孔雀石: "木", 萤石: "木",
  紫水晶: "火", 粉水晶: "火", 草莓晶: "火", 石榴石: "火", 碧玺: "火", 粉碧玺: "火", 日光石: "火", 蔷薇辉石: "火", 菱锰矿: "火", 紫锂辉: "火", 摩根石: "火", 铜发晶: "火",
  黄水晶: "土", 虎眼石: "土", 金发晶: "土", 烟晶: "土",
  白水晶: "金", 月光石: "金", 银发晶: "金", 欧泊: "金",
  黑曜石: "水", 海蓝宝: "水", 青金石: "水", 黑发晶: "水", 磷灰石: "水", 蓝砂石: "水", 蓝纹玛瑙: "水", 绿松石: "水",
};

export type BaziChart = {
  yearPillar: string;
  monthPillar: string;
  dayPillar: string;
  hourPillar?: string;
  timeKnown: boolean;
  dayMaster: { stem: string; element: FiveElement };
  strength: { level: "身旺" | "身弱" | "从强" | "从弱"; note: string };
  elements: Record<FiveElement, number>;
  favorable: FiveElement[];
  tiaohou: FiveElement[];
  taboo: FiveElement[];
  conflicts: Array<{ element: FiveElement; note: string }>;
  colors: { primary: string[]; accent: string[]; avoid: string[] };
  summary: string;
};

function generatesMe(me: FiveElement): FiveElement {
  return FIVE_ELEMENTS.find(element => GENERATES[element] === me)!;
}

function controlsMe(me: FiveElement): FiveElement {
  return FIVE_ELEMENTS.find(element => CONTROLS[element] === me)!;
}

export function baziChart(birthDate: string, birthHour?: number): BaziChart {
  const [year, month, day] = birthDate.split("-").map(Number);
  const eight = lunar.Solar.fromYmdHms(year, month, day, birthHour ?? 12, 0, 0).getLunar().getEightChar();
  eight.setSect(2);
  const timeKnown = birthHour !== undefined;
  const gans: string[] = [eight.getYearGan(), eight.getMonthGan(), eight.getDayGan(), ...(timeKnown ? [eight.getTimeGan()] : [])];
  const zhis: string[] = [eight.getYearZhi(), eight.getMonthZhi(), eight.getDayZhi(), ...(timeKnown ? [eight.getTimeZhi()] : [])];
  const hides: string[][] = [eight.getYearHideGan(), eight.getMonthHideGan(), eight.getDayHideGan(), ...(timeKnown ? [eight.getTimeHideGan()] : [])];
  const dayGan = eight.getDayGan();
  const monthZhi = eight.getMonthZhi();
  const me = GAN_ELEMENT[dayGan];

  const raw: Record<FiveElement, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  for (const gan of gans) raw[GAN_ELEMENT[gan]] += 1;
  zhis.forEach((zhi, index) => {
    hides[index].forEach((gan, j) => { raw[GAN_ELEMENT[gan]] += HIDE_WEIGHTS[j] ?? 0.1; });
  });
  raw[ZHI_MAIN_ELEMENT[monthZhi]] += 1;
  const total = FIVE_ELEMENTS.reduce((sum, element) => sum + raw[element], 0);
  const elements = {} as Record<FiveElement, number>;
  let assigned = 0;
  FIVE_ELEMENTS.forEach((element, index) => {
    if (index === FIVE_ELEMENTS.length - 1) { elements[element] = Math.round((100 - assigned) * 10) / 10; return; }
    const value = Math.round((raw[element] / total) * 1000) / 10;
    elements[element] = value;
    assigned += value;
  });

  const support = raw[generatesMe(me)] + raw[me];
  const supportRatio = support / total;
  const inSeason = ZHI_MAIN_ELEMENT[monthZhi] === me || GENERATES[ZHI_MAIN_ELEMENT[monthZhi]] === me;
  const strongest = FIVE_ELEMENTS.reduce((a, b) => (raw[a] >= raw[b] ? a : b));
  const weakest = FIVE_ELEMENTS.reduce((a, b) => (raw[a] <= raw[b] ? a : b));
  const drainStrong = FIVE_ELEMENTS.filter(element => element !== me && element !== generatesMe(me)).reduce((a, b) => (raw[a] >= raw[b] ? a : b));

  let level: BaziChart["strength"]["level"];
  if (supportRatio <= 0.15) level = raw[drainStrong] / total >= 0.55 ? "从强" : "从弱";
  else if (inSeason && supportRatio >= 0.4) level = "身旺";
  else if (supportRatio >= 0.55) level = "身旺";
  else level = "身弱";

  let favorable: FiveElement[];
  if (level === "从强") favorable = [drainStrong, generatesMe(drainStrong)];
  else if (level === "从弱") favorable = [me, generatesMe(me)];
  else if (level === "身旺") favorable = [GENERATES[me], CONTROLS[me], controlsMe(me)];
  else favorable = [generatesMe(me), me];

  const tiaohouStems = TIAOHOU[dayGan]?.[monthZhi] ?? [];
  const tiaohou: FiveElement[] = [...new Set(tiaohouStems.map(gan => GAN_ELEMENT[gan]))];
  const conflicts = tiaohou
    .filter(element => !favorable.includes(element))
    .map(element => ({ element, note: "该色系属扶抑忌神，但为本局调候所需。古法先调候后扶抑，可少量点缀，不宜作主色。" }));
  const taboo = FIVE_ELEMENTS.filter(element => !favorable.includes(element) && !tiaohou.includes(element));

  const colors = {
    primary: favorable.flatMap(element => ELEMENT_COLORS[element]),
    accent: tiaohou.filter(element => !favorable.includes(element)).flatMap(element => ELEMENT_COLORS[element]),
    avoid: taboo.flatMap(element => ELEMENT_COLORS[element]),
  };

  const note = level === "身旺"
    ? `日主${me}得令且生扶较多，身旺，宜泄、耗、克，取${favorable.join("、")}方向。`
    : level === "身弱"
      ? `日主${me}生扶较少，身弱，宜生扶，取${favorable.join("、")}方向。`
      : level === "从强"
        ? `日主${me}极弱无依，作从强论，顺势取${drainStrong}气最旺的方向。`
        : `日主${me}极弱，作从弱论，宜以${favorable.join("、")}扶身。`;

  return {
    yearPillar: eight.getYear(),
    monthPillar: eight.getMonth(),
    dayPillar: eight.getDay(),
    ...(timeKnown ? { hourPillar: eight.getTime() } : {}),
    timeKnown,
    dayMaster: { stem: dayGan, element: me },
    strength: { level, note },
    elements,
    favorable,
    tiaohou,
    taboo,
    conflicts,
    colors,
    summary: `日主${dayGan}${me}，生于${monthZhi}月；局中${strongest}气偏旺、${weakest}气偏弱，取${favorable.join("、")}为喜用方向，${tiaohou.join("、")}为调候，${taboo.join("、") || "无"}为忌。`,
  };
}

export type BaziReading = Omit<BaziChart, "yearPillar" | "monthPillar" | "dayPillar" | "hourPillar" | "timeKnown">;

export function toReading(chart: BaziChart): BaziReading {
  return {
    dayMaster: chart.dayMaster,
    strength: chart.strength,
    elements: chart.elements,
    favorable: chart.favorable,
    tiaohou: chart.tiaohou,
    taboo: chart.taboo,
    conflicts: chart.conflicts,
    colors: chart.colors,
    summary: chart.summary,
  };
}

export function recommendBeads(chart: BaziChart, beads: Array<{ colorGroup: string }>) {
  const primary: number[] = [];
  const accent: number[] = [];
  const avoid: number[] = [];
  beads.forEach((bead, id) => {
    const element = BEAD_ELEMENT[bead.colorGroup];
    if (!element) return;
    if (chart.favorable.includes(element)) primary.push(id);
    else if (chart.tiaohou.includes(element)) accent.push(id);
    else if (chart.taboo.includes(element)) avoid.push(id);
  });
  return { primary, accent, avoid };
}
