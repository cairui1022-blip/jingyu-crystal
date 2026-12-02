import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";

import { fixture } from "./fixture.mjs";

// fixture 的 load() 在独立 VM realm 执行 TS 模块，跨 realm 的数组/对象原型不同，
// deepEqual 会误判；统一展开到当前 realm 再比较。
const arr = (value) => [...value];
const same = (actual, expected) => assert.deepEqual(arr(actual), expected);

function paiPanPillars(args) {
  const out = execFileSync("python3", ["bazi-crystal/scripts/pai_pan.py", ...args], { encoding: "utf8" });
  const row = (label) => out.split("\n").find(line => line.startsWith(`| ${label}`))
    .split("|").map(cell => cell.trim()).filter(Boolean).slice(1);
  const gans = row("天干");
  const zhis = row("地支");
  return gans.map((gan, index) => gan === "未知" ? undefined : `${gan}${zhis[index]}`);
}

test("四柱与 pai_pan.py 对拍（含早子时、立春交界、未知时辰）", (t) => {
  const f = fixture();
  try {
    const cases = [
      { date: "1990-05-15", hour: 12, args: ["--solar", "1990-05-15", "--hour", "12:00", "--sex", "男"], expected: ["庚午", "辛巳", "庚辰", "壬午"] },
      { date: "1990-05-15", hour: 0, args: ["--solar", "1990-05-15", "--hour", "00:30", "--sex", "男"], expected: ["庚午", "辛巳", "庚辰", "丙子"] },
      { date: "1990-02-04", hour: 8, args: ["--solar", "1990-02-04", "--hour", "08:00", "--sex", "女"], expected: ["己巳", "丁丑", "庚子", "庚辰"] },
      { date: "2000-01-01", hour: undefined, args: ["--solar", "2000-01-01", "--sex", "男"], expected: ["己卯", "丙子", "戊午", undefined] },
    ];
    const bazi = f.load("lib/bazi");
    for (const item of cases) {
      const chart = bazi.baziChart(item.date, item.hour);
      assert.equal(chart.yearPillar, item.expected[0]);
      assert.equal(chart.monthPillar, item.expected[1]);
      assert.equal(chart.dayPillar, item.expected[2]);
      assert.equal(chart.hourPillar, item.expected[3]);
      assert.equal(chart.timeKnown, item.hour !== undefined);
      let script;
      try { script = paiPanPillars(item.args); } catch { t.skip("python3 不可用，跳过脚本对拍"); continue; }
      assert.deepEqual([chart.yearPillar, chart.monthPillar, chart.dayPillar, chart.hourPillar], script);
    }
    // 夜子时窗口（23:00–24:00）：H5 约定子正换日（日柱仍取当日，时柱按次日干起），
    // 与 pai_pan.py 的 23:00 换日有意不同，此处只断言 H5 口径。
    const night = bazi.baziChart("1990-05-15", 23);
    assert.equal(night.dayPillar, "庚辰");
    assert.equal(night.hourPillar, "戊子");
  } finally { f.close(); }
});

test("五行分布、旺衰与喜用（庚金巳月身弱取土金）", () => {
  const f = fixture();
  try {
    const chart = f.load("lib/bazi").baziChart("1990-05-15", 12);
    const total = arr(["木", "火", "土", "金", "水"]).reduce((sum, element) => sum + chart.elements[element], 0);
    assert.ok(Math.abs(total - 100) < 0.2, `五行百分比合计应为100，实际${total}`);
    assert.ok(chart.elements["金"] > chart.elements["木"]);
    assert.equal(chart.dayMaster.stem, "庚");
    assert.equal(chart.dayMaster.element, "金");
    assert.equal(chart.strength.level, "身弱");
    same(chart.favorable, ["土", "金"]);
    same(chart.tiaohou, ["木", "水", "土"]);
    same(chart.taboo, ["火"]);
    same(chart.conflicts.map(item => item.element), ["木", "水"]);
    assert.match(chart.conflicts[0].note, /先调候后扶抑/);
    assert.ok(chart.colors.primary.includes("黄") && chart.colors.primary.includes("白"));
    assert.ok(chart.colors.accent.includes("绿") && chart.colors.accent.includes("黑"));
    same(chart.colors.avoid, ["红", "橙", "紫"]);
    assert.match(chart.summary, /日主庚金/);
  } finally { f.close(); }
});

test("戊土子月身旺、调候火与忌神冲突按先调候处理", () => {
  const f = fixture();
  try {
    const chart = f.load("lib/bazi").baziChart("2000-01-01");
    assert.equal(chart.timeKnown, false);
    assert.equal(chart.strength.level, "身旺");
    same(chart.favorable, ["金", "水", "木"]);
    same(chart.tiaohou, ["木", "火", "水"]);
    same(chart.conflicts.map(item => item.element), ["火"]);
    same(chart.taboo, ["土"]);
    assert.ok(chart.colors.accent.includes("红"));
    same(chart.colors.avoid, ["黄", "棕", "米"]);
  } finally { f.close(); }
});

test("辛金巳月身旺取水木火、丑月庚金无冲突", () => {
  const f = fixture();
  try {
    const bazi = f.load("lib/bazi");
    const chart = bazi.baziChart("1990-05-15", 23);
    assert.equal(chart.strength.level, "身旺");
    same(chart.favorable, ["水", "木", "火"]);
    same(chart.conflicts.map(item => item.element), ["土"]);
    same(chart.taboo, ["金"]);
    const winter = bazi.baziChart("1990-02-04", 8);
    assert.equal(winter.strength.level, "身旺");
    same(winter.favorable, ["水", "木", "火"]);
    assert.equal(winter.conflicts.length, 0);
    same(winter.taboo, ["土", "金"]);
  } finally { f.close(); }
});

test("推荐珠子按喜用/调候/忌神分桶，覆盖商品库全部 colorGroup", () => {
  const f = fixture();
  try {
    const bazi = f.load("lib/bazi");
    const chart = bazi.baziChart("1990-05-15", 12);
    const rec = bazi.recommendBeads(chart, f.content.diy.beads);
    assert.ok(rec.primary.includes(7) && rec.primary.includes(4), "黄水晶/白水晶应属喜用主色");
    assert.ok(rec.accent.includes(12) && rec.accent.includes(14), "绿幽灵/黑曜石应属调候点缀");
    assert.ok(rec.avoid.includes(0), "紫水晶属忌神火系");
    const covered = new Set([...rec.primary, ...rec.accent, ...rec.avoid]);
    for (const [id, bead] of f.content.diy.beads.entries()) {
      if (bazi.BEAD_ELEMENT[bead.colorGroup]) assert.ok(covered.has(id), `${bead.title} ${bead.colorGroup} 应被分桶`);
    }
    assert.equal(covered.size, rec.primary.length + rec.accent.length + rec.avoid.length, "各桶不应重叠");
  } finally { f.close(); }
});

test("cultureCalendar 与 baziChart 四柱一致", () => {
  const f = fixture();
  try {
    const bazi = f.load("lib/bazi");
    const culture = f.load("lib/culture");
    for (const [date, hour] of [["2000-01-01", undefined], ["1990-05-15", 12], ["1990-05-15", 23]]) {
      const chart = bazi.baziChart(date, hour);
      const calendar = culture.cultureCalendar({ cultureEnabled: true, birthDate: date, ...(hour !== undefined ? { birthHour: hour } : {}) });
      assert.equal(calendar.yearPillar, chart.yearPillar);
      assert.equal(calendar.monthPillar, chart.monthPillar);
      assert.equal(calendar.dayPillar, chart.dayPillar);
      assert.equal(calendar.hourPillar, chart.hourPillar);
      assert.equal(calendar.timeKnown, chart.timeKnown);
    }
  } finally { f.close(); }
});
