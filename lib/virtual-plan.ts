import type { QuizAnswers } from "./ai-types";
import type { SiteContent } from "./site-content";
import type { CrystalProfile } from "./product-types";
import { accessoryCatalog, beadDiameter, previewCatalog } from "./catalog";
import { adjustBraceletFit } from "./bracelet-fit";
import { AIError } from "./deepseek";
import { BEAD_ELEMENT, baziChart, recommendBeads, toReading } from "./bazi";
import { cultureCalendar, cultureMonths } from "./culture";

type Bead = SiteContent["diy"]["beads"][number];
type Cord = SiteContent["diy"]["cords"][number];
type Linked = { bead: Bead; id: number; profile: CrystalProfile };

// Deterministic, provider-free plan generator. It returns the same raw shape a
// model would, so the result flows through validatePlan() unchanged and gets
// real server-side prices, catalog and bead details. Used as a graceful
// fallback for the quiz→result DIY flow when no AI model/key is configured.
export function virtualPlan(answers: QuizAnswers, content: SiteContent, variant = 0) {
  const beads = content.diy.beads;
  const cords = content.diy.cords;
  if (!beads.length || !cords.length) throw new AIError("商品库缺少珠子或线材，请联系管理员", 503);
  const profiles = new Map(content.diy.crystalProfiles.map(profile => [profile.id, profile]));
  const linked: Linked[] = beads.flatMap((bead, id) => {
    const profile = profiles.get(bead.crystalId || "");
    return profile ? [{ bead, id, profile }] : [];
  });
  if (!linked.length) throw new AIError("商品库尚未关联水晶特色资料，请联系管理员", 503);

  // Rank crystals by how well their preferences/styles match the answers.
  const ranked = [...new Map(linked.map(entry => [entry.profile.id, entry.profile])).values()]
    .map(profile => ({ profile, score: profile.preferences.filter(item => answers.energies.includes(item)).length * 3 + (profile.styles.includes(answers.style) ? 2 : 0) }))
    .sort((a, b) => b.score - a.score || a.profile.name.localeCompare(b.profile.name));
  // 启用文化解读时，主珠限喜用色系、辅珠限调候色系（桶为空则回退偏好排序）。
  const calendar = cultureCalendar(answers);
  const chart = calendar ? baziChart(answers.birthDate!, answers.birthHour) : undefined;
  const rec = chart ? recommendBeads(chart, beads) : undefined;
  const inBucket = (ids: number[]) => {
    const set = new Set(ids);
    const matched = ranked.filter(entry => linked.some(e => e.profile.id === entry.profile.id && set.has(e.id)));
    return matched.length ? matched : ranked;
  };
  const primaryPool = rec ? inBucket(rec.primary) : ranked;
  const accentPool = rec ? inBucket(rec.accent) : primaryPool;
  const primary = primaryPool[variant % primaryPool.length].profile;
  const secondary = accentPool[(variant + 1) % accentPool.length]?.profile ?? primary;

  // Bead diameter follows the wrist; build a primary-dominant rhythm to length.
  const diameter = answers.wristSize <= 14 ? 8 : answers.wristSize <= 16 ? 10 : 12;
  const closest = (profileId: string) => linked
    .filter(entry => entry.profile.id === profileId)
    .sort((a, b) => Math.abs(beadDiameter(a.bead) - diameter) - Math.abs(beadDiameter(b.bead) - diameter))[0].id;
  const primaryId = closest(primary.id);
  const secondaryId = closest(secondary.id);
  const count = Math.min(60, Math.max(8, Math.round((answers.wristSize * 10+Math.PI*diameter+5) / diameter)));
  const stride = chart ? 6 + (variant % 3) : 3 + (variant % 3);
  let sequence = Array.from({ length: count }, (_, index) => index % stride === stride - 1 ? secondaryId : primaryId);

  // A spacer always; a pendant for romantic/premium styles. Never packaging.
  const accessories = accessoryCatalog(content);
  const pickPart = (kind: string, offset: number) => {
    const ids = accessories.flatMap((item, id) => item.kind === kind ? [id + 1] : []);
    return ids.length ? ids[offset % ids.length] : undefined;
  };
  const parts: number[] = [];
  const spacer = pickPart("spacer", primaryId + variant);
  if (spacer !== undefined) parts.push(spacer);
  if (answers.style === "温柔浪漫" || answers.style === "高级气场" || variant % 3 === 1) {
    const pendant = pickPart("pendant", secondaryId + variant);
    if (pendant !== undefined) parts.push(pendant);
  }
  let partPositions = parts.map((_, index) => index === 0 ? Math.floor(sequence.length / 2) : Math.floor(sequence.length * 0.7));
  const fitted=adjustBraceletFit(sequence,parts,partPositions,previewCatalog(content),answers.wristSize);
  if(fitted){sequence=fitted.beads;partPositions=fitted.partPositions;}

  const cord = chooseCord(cords, answers.color);
  const unique = [...new Set(sequence)];
  const beadReasons = unique.map(beadId => {
    const profile = profiles.get(beads[beadId].crystalId || "")!;
    const match = profile.preferences.find(item => answers.energies.includes(item)) ?? answers.energies[0];
    const element = BEAD_ELEMENT[beads[beadId].colorGroup];
    const culturePart = chart && element ? `按传统参考，日主${chart.dayMaster.stem}${chart.dayMaster.element}${chart.strength.level}，喜用${chart.favorable.join("、")}，${profile.name}属${element}系；` : "";
    return { beadId, reason: `${culturePart}${profile.name}${profile.appearance}，${profile.texture}；以「${profile.symbolism}」的文化象征呼应你对「${match}」的期待，契合${answers.style}风格。`.slice(0, 240) };
  });

  const energyText = answers.energies.slice(0, 3).join("、");
  const title = `${primary.name} · ${answers.style}定制款`.slice(0, 60);
  const explanation = `围绕你期待的「${energyText}」，以${primary.name}为主珠（${primary.appearance}），搭配${secondary.name}调和层次，整体呼应${answers.style}风格与你偏好的色调。按 ${answers.wristSize}cm 手围估算约 ${sequence.length} 颗 ${diameter}mm 珠，贴合日常佩戴。${primary.symbolism}；寓意仅作文化象征表达，不声称医疗效果或运势保证。`.slice(0, 1500);
  const tags = [...new Set([...answers.energies.slice(0, 3), answers.style])].slice(0, 6).map(tag => tag.slice(0, 20));

  const primaryElement = BEAD_ELEMENT[beads[primaryId].colorGroup];
  const cultureReading = calendar && chart ? {
    bazi: toReading(chart),
    summary: `以${calendar.yearPillar}年、${calendar.monthPillar}月、${calendar.dayPillar}日${calendar.timeKnown ? "、" + calendar.hourPillar : ""}的传统干支为参考：日主${chart.dayMaster.stem}${chart.dayMaster.element}，${chart.strength.level}，喜用${chart.favorable.join("、")}、调候${chart.tiaohou.join("、")}。${primary.name}${primaryElement ? `属${primaryElement}系` : ""}作为主珠呼应喜用方向${calendar.timeKnown ? "" : "；未填写时辰，不推算时柱"}。以下主题是自我关照建议，不是运势预测。`,
    themes: cultureMonths().map((month, index) => ({ month, theme: ["整理节奏", "表达与连接", "回顾与更新"][index], suggestion: ["选择一件可持续的小事，记录日常感受，以水晶色泽作为审美提醒。", "安排一次轻松交流，用喜欢的搭配表达心意，不把结果寄托于饰品。", "回顾近期习惯，保留适合自己的安排，让佩戴成为生活仪式而非预测依据。"][index] })),
  } : undefined;
  return { title, explanation, tags, beads: sequence, parts, partPositions, cord, beadReasons, ...(cultureReading ? { cultureReading } : {}) };
}

// Pick the cord whose color sits closest to the visitor's chosen color.
function chooseCord(cords: Cord[], color: string) {
  const parse = (value: string) => {
    const match = /^#?([0-9a-f]{6})$/i.exec((value || "").trim());
    if (!match) return null;
    const int = Number.parseInt(match[1], 16);
    return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
  };
  const target = parse(color);
  if (!target) return 0;
  let best = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  cords.forEach((cord, id) => {
    const value = parse(cord.color);
    if (!value) return;
    const distance = (value[0] - target[0]) ** 2 + (value[1] - target[1]) ** 2 + (value[2] - target[2]) ** 2;
    if (distance < bestDistance) { bestDistance = distance; best = id; }
  });
  return best;
}
