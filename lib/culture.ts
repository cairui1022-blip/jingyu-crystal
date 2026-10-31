import type { QuizAnswers, CultureReading } from "./ai-types";
// lunar-javascript has no bundled declarations; keep its narrow API typed here.
// @ts-expect-error The package publishes JavaScript only.
import lunar from "lunar-javascript";

export const CULTURE_DISCLAIMER = "传统文化象征解读，不是科学预测，不保证运势，不构成医疗、投资或人生决策建议。";

export function validateBirth(data: Record<string, unknown>) {
  if (data.cultureEnabled !== undefined && typeof data.cultureEnabled !== "boolean") throw new Error("文化解读开关格式不正确");
  const cultureEnabled = data.cultureEnabled === true;
  const birthDate = data.birthDate === "" ? undefined : data.birthDate;
  const birthHour = data.birthHour === "" ? undefined : data.birthHour;
  if (birthDate !== undefined) {
    if (typeof birthDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) throw new Error("出生日期须为公历 YYYY-MM-DD");
    const date = new Date(`${birthDate}T00:00:00Z`);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== birthDate || birthDate < "1900-01-01" || birthDate > today) throw new Error("出生日期须为1900年至今的有效公历日期");
  }
  if (birthHour !== undefined && (typeof birthHour !== "number" || !Number.isInteger(birthHour) || birthHour < 0 || birthHour > 23)) throw new Error("出生时辰须为0至23的整数小时");
  if ((cultureEnabled || birthHour !== undefined) && birthDate === undefined) throw new Error("请填写公历出生日期，或关闭文化解读");
  // Explicit opt-in is the only route by which birth data reaches the provider.
  return cultureEnabled ? { cultureEnabled, birthDate: birthDate as string, ...(birthHour !== undefined ? { birthHour: birthHour as number } : {}) } : {};
}

export function cultureCalendar(answers: QuizAnswers): CultureReading["calendar"] | undefined {
  if (!answers.cultureEnabled || !answers.birthDate) return;
  const [year, month, day] = answers.birthDate.split("-").map(Number);
  const timeKnown = answers.birthHour !== undefined;
  const eight = lunar.Solar.fromYmdHms(year, month, day, answers.birthHour ?? 12, 0, 0).getLunar().getEightChar();
  eight.setSect(2);
  return { calendar: "gregorian", timezone: "Asia/Shanghai", yearPillar: eight.getYear(), monthPillar: eight.getMonth(), dayPillar: eight.getDay(), ...(timeKnown ? { hourPillar: eight.getTime() } : {}), timeKnown, convention: "节气定年月柱；子正换日；未知时辰以公历当日三柱参考，节气交界月柱可能有差异，不推算时柱" };
}

export function cultureMonths(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit" }).formatToParts(now);
  const year = Number(parts.find(part => part.type === "year")!.value);
  const month = Number(parts.find(part => part.type === "month")!.value);
  return Array.from({ length: 3 }, (_, i) => { const date = new Date(Date.UTC(year, month + i, 1)); return date.toISOString().slice(0, 7); });
}
