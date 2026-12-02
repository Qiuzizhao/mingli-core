import test from "node:test";
import assert from "node:assert/strict";
import {
  qizhengChart, qizhengNatal, qizhengNatalFromShoushi, qizhengLimitAtAge, qizhengMinorLimit, qizhengPrompts,
} from "../src/index.js";

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} ≠ ${expected}`);
const position = (mansion, degree) => ({ mansion, degree });
const moon = position("箕", 4); // 为原文未载月度的安命示例补一个可手算的输入。
const fromShoushi = (mansion, degree, hour) =>
  qizhengNatalFromShoushi({ sun: position(mansion, degree), moon, hour });

test("《张果星宗一·安命度法》子宫酉时生，虚六对午宫星五，女三对午宫柳四", () => {
  const fromXu = fromShoushi("虚", 6, 18);
  const fromNu = fromShoushi("女", 3, 18);
  assert.equal(fromXu.coordinateSystem, "shoushi");
  assert.equal(fromXu.circle, 365.2575);
  assert.equal(fromXu.birthHourBranch, "酉");
  assert.equal(fromXu.ming.branch, "午");
  assert.equal(fromXu.ming.mansion, "星");
  // 《授时历》宫尾对宫尾。星五和柳四为原文记到整古度的结果。
  near(fromXu.ming.mansionDegree, 5.914);
  near(fromNu.ming.mansionDegree, 4.794);
  assert.equal(fromXu.ming.palaceLord, "太阳");
  assert.equal(fromXu.ming.mansionLord, "太阳");
  assert.equal(fromNu.ming.mansion, "柳");
  assert.equal(fromNu.ming.mansionLord, "土星");
  assert.deepEqual(
    [fromXu.shen.branch, fromXu.shen.palaceLord, fromXu.shen.mansion, fromXu.shen.mansionDegree, fromXu.shen.mansionLord],
    ["寅", "木星", "箕", 4, "水星"]
  );
});

test("《张果星宗一》午宫星五十五岁起限，张十二二十岁起限，童限十五还命", () => {
  const star5 = fromShoushi("星", 5, 6);
  assert.equal(star5.limits.exitChildAge, 15);
  assert.equal(qizhengLimitAtAge(star5, 14.999).major.house, "命宫");
  const transition = qizhengLimitAtAge(star5, 15);
  assert.equal(transition.child, null);
  assert.equal(transition.major.house, "相貌");
  assert.equal(transition.position.branch, "未");
  assert.equal(transition.position.palaceLord, "太阴");
  assert.equal(transition.position.mansionLord, "土星");

  const late = fromShoushi("张", 12, 6);
  assert.equal(late.limits.exitChildAge, 20);
  assert.deepEqual(late.limits.child.slice(0, 7).map((entry) => entry.house),
    ["命宫", "财帛", "疾厄", "妻妾", "福德", "官禄", "迁移"]);
  assert.deepEqual(late.limits.child.slice(14).map((entry) => entry.house),
    ["命宫", "命宫", "命宫", "命宫", "命宫"]);
  assert.deepEqual(late.limits.major.map(({ years }) => years), [19, 10, 11, 15, 8, 7, 11, 4.5, 4.5, 4.5, 5, 5]);
  assert.equal(qizhengLimitAtAge(late, 86.499).major.house, "奴仆");
  assert.equal(qizhengLimitAtAge(late, 86.5).major.house, "男女");
  assert.equal(qizhengLimitAtAge(late, 105.5), null);
});

test("《星学大成·起大限》巳宫翼十度，命丑十三岁出童限入寅", () => {
  // 原例可由相貌寅反推命丑。选能从日躔巳立命于丑的未时。
  const natal = fromShoushi("翼", 10, 14);
  assert.equal(natal.ming.branch, "丑");
  assert.equal(natal.ming.mansion, "斗");
  near(natal.ming.mansionDegree, 12.2641);
  assert.equal(natal.limits.exitChildAge, 13);
  assert.equal(qizhengLimitAtAge(natal, 13).major.branch, "寅");
  assert.equal(qizhengLimitAtAge(natal, 23).major.branch, "卯");
});

test("《张果星宗一·定小限例》甲子年生、寅宫坐命，壬辰年小限在戌", () => {
  const natal = fromShoushi("箕", 4, 6);
  assert.deepEqual(natal.houses.slice(0, 8).map((entry) => entry.branch), ["寅", "丑", "子", "亥", "戌", "酉", "申", "未"]);
  assert.equal(qizhengMinorLimit(natal, "子", "辰").branch, "戌");
  assert.equal(qizhengMinorLimit(natal, "子", "子").house, "命宫");
  assert.throws(() => qizhengMinorLimit(natal, "甲", "辰"), RangeError);
});

test("现代星盘用同一历元的日月黄经与宿界安命身，行限可以从存盘复算", () => {
  const chart = qizhengChart({ date: "1995-08-15", time: "14:30" });
  const { natal } = chart;
  assert.equal(natal.coordinateSystem, "tropical");
  assert.equal(natal.birthHourBranch, "未");
  assert.equal(natal.ming.branch, "寅"); // 太阳午宫，未到卯顺数八步。
  assert.equal(natal.ming.mansion, "尾");
  assert.equal(natal.ming.palaceLord, "木星");
  assert.equal(natal.ming.mansionLord, "火星");
  assert.ok(Math.abs(natal.ming.position - (chart.日曜.longitude + 120)) < 0.00005);
  assert.equal(natal.shen.branch, chart.月曜.palaceBranch);
  assert.equal(natal.shen.mansion, chart.月曜.mansion);
  assert.equal(natal.shen.mansionLord, chart.月曜.mansionLord);
  assert.equal(natal.limits.exitChildAge, 18);
  const restored = JSON.parse(JSON.stringify(natal));
  assert.deepEqual(qizhengLimitAtAge(restored, 21.5), qizhengLimitAtAge(natal, 21.5));
  assert.equal(chart.input.timeAssumed, false);

  const defaultChart = qizhengChart({ date: "1995-08-15" });
  const { user } = qizhengPrompts({ people: [], relationship: "romance", charts: [defaultChart] });
  assert.equal(defaultChart.input.timeAssumed, true);
  assert.match(user, /以午时暂排.*安命.*宫主.*度主.*安身/);
});

test("行限在半开区间及地支边界仍连续，第一岁从实际命度开始", () => {
  const natal = qizhengNatal({ sunLongitude: 357, moonLongitude: -360, hour: 6 });
  assert.equal(natal.ming.branch, "亥");
  assert.equal(natal.shen.position, 0);
  assert.equal(natal.limits.exitChildAge, 20);
  assert.equal(qizhengLimitAtAge(natal, 1).position.position, 357);
  assert.equal(qizhengLimitAtAge(natal, 1).child.house, "命宫");
  assert.equal(qizhengLimitAtAge(natal, 30).position.branch, "丑");
  assert.equal(qizhengLimitAtAge(natal, 30).position.position, 300);
  near(qizhengLimitAtAge(natal, 35).position.position, 300 - 30 * 5 / 11);
  assert.throws(() => qizhengLimitAtAge(natal, 0), RangeError);
  assert.throws(() => fromShoushi("觜", 1, 6), RangeError);

  const clipped = fromShoushi("张", 15.5, 14);
  assert.equal(clipped.ming.branch, "丑");
  assert.equal(clipped.mingClipped, true);
  assert.equal(clipped.ming.palaceDegree, 0);
  near(clipped.ming.mansionDegree, 3.7685);
});
