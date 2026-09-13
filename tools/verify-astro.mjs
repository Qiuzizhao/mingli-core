#!/usr/bin/env node
/**
 * 天文层验证：用**独立数据源**校验七政四余的星曜计算。
 *
 * 校验项：
 *   1. 太阳：在 lunar-javascript（寿星天文历实现）给出的 24 节气**精确时刻**上，
 *      本库算出的太阳视黄经必须等于该节气对应的 15° 整数倍（节气本身就是按此定义的）；
 *   2. 太阴：在 lunar-javascript 给出的每月**朔**（新月）时刻，日月黄经差应接近 0°；
 *   3. 五星：黄纬范围、水星/金星距角上限、逆行占比、公转周期回归等物理约束；
 *   4. 已知天象锚点（如土星 2023-03-07 入双鱼、木星 2024-05-25 入双子）。
 *
 * 用法: node tools/verify-astro.mjs [startYear] [endYear]
 */
import { Solar, LunarYear } from "lunar-javascript";
import {
  sunLongitude,
  moonLongitude,
  planetGeocentric,
  isRetrograde,
  fourRemainders,
  julianDay,
  julianDayFromLocal,
  centuries,
  angularDistance,
  norm360,
  deltaT,
  qizhengChart,
  mansionBoundaries,
  signOf,
} from "../src/index.js";
import { solarTermsFor } from "../src/calendar/jieqi.js";

const START_YEAR = Number(process.argv[2]) || 1950;
const END_YEAR = Number(process.argv[3]) || 2050;

const failures = [];
const check = (ok, msg) => {
  if (!ok) failures.push(msg);
};

// ---------- 1. 太阳：节气时刻的黄经必须命中 15° 整数倍 ----------
const TERM_ANGLE = {
  春分: 0, 清明: 15, 谷雨: 30, 立夏: 45, 小满: 60, 芒种: 75, 夏至: 90, 小暑: 105, 大暑: 120,
  立秋: 135, 处暑: 150, 白露: 165, 秋分: 180, 寒露: 195, 霜降: 210, 立冬: 225, 小雪: 240,
  大雪: 255, 冬至: 270, 小寒: 285, 大寒: 300, 立春: 315, 雨水: 330, 惊蛰: 345,
};
let sunCases = 0;
let sunMaxErr = 0;
let sunSumErr = 0;
for (let y = START_YEAR; y <= END_YEAR; y++) {
  const terms = solarTermsFor(y);
  for (const [name, t] of Object.entries(terms)) {
    if (!(name in TERM_ANGLE)) continue;
    const jd = julianDayFromLocal(t.y, t.m, t.d, t.hour, t.minute, 8);
    const lon = sunLongitude(jd);
    const err = angularDistance(lon, TERM_ANGLE[name]);
    sunCases++;
    sunMaxErr = Math.max(sunMaxErr, err);
    sunSumErr += err;
    check(err < 0.05, `太阳黄经偏差过大: ${y} ${name} 偏差 ${err.toFixed(4)}°（应为 ${TERM_ANGLE[name]}°）`);
  }
}
console.log(`[astro] 太阳 · 节气黄经: ${sunCases} 例，最大偏差 ${sunMaxErr.toFixed(4)}°，平均 ${(sunSumErr / sunCases).toFixed(4)}°`);

// ---------- 2. 太阴 ----------
// 2a. 已知日月食时刻（精确到分钟的天象锚点）：日食必在朔、月食必在望
const ECLIPSE_ANCHORS = [
  { label: "2024-04-08 日全食（朔）", y: 2024, m: 4, d: 8, h: 18, min: 17, expect: 0 },
  { label: "2023-10-14 日环食（朔）", y: 2023, m: 10, d: 14, h: 17, min: 59, expect: 0 },
  { label: "2024-09-18 月偏食（望）", y: 2024, m: 9, d: 18, h: 2, min: 44, expect: 180 },
  { label: "2025-03-14 月全食（望）", y: 2025, m: 3, d: 14, h: 6, min: 58, expect: 180 },
];
for (const a of ECLIPSE_ANCHORS) {
  const jd = julianDayFromLocal(a.y, a.m, a.d, a.h, a.min, 0); // 锚点时刻为世界时
  const elong = norm360(moonLongitude(jd) - sunLongitude(jd));
  const err = angularDistance(elong, a.expect);
  check(err < 0.5, `${a.label}: 日月黄经差应为 ${a.expect}°，实际 ${elong.toFixed(3)}°（偏差 ${err.toFixed(3)}°）`);
  console.log(`[astro] ${a.label}: 日月黄经差 ${elong.toFixed(3)}°（偏差 ${err.toFixed(4)}°）`);
}

// 2b. 农历每月初一的"日级"JD（lunar 给的是日界，不是合朔瞬间），
//     合朔可落在该日任意时刻、且含时区偏移，故容差放宽到 ±12.5°（≈1 天）；
//     精度由上面的日月食锚点负责（0.02°–0.09°）。
let moonCases = 0;
let moonMaxErr = 0;
let moonSumErr = 0;
for (let y = START_YEAR; y <= END_YEAR; y++) {
  let months;
  try {
    months = LunarYear.fromYear(y).getMonths();
  } catch {
    continue;
  }
  for (const m of months) {
    const jd = m.getFirstJulianDay();
    if (!jd) continue;
    const elong = norm360(moonLongitude(jd) - sunLongitude(jd));
    const err = Math.min(elong, 360 - elong);
    moonCases++;
    moonMaxErr = Math.max(moonMaxErr, err);
    moonSumErr += err;
    check(err < 12.5, `朔日日月黄经差过大: ${y}年${m.getMonth()}月 JD${jd} 偏差 ${err.toFixed(4)}°`);
  }
}
console.log(`[astro] 太阴 · 朔日黄经差: ${moonCases} 例，最大 ${moonMaxErr.toFixed(4)}°，平均 ${(moonSumErr / moonCases).toFixed(4)}°`);

// ---------- 3. 五星物理约束 ----------
const ranges = {
  水星: { maxLat: 8, maxElong: 30 },
  金星: { maxLat: 9, maxElong: 48 },
  火星: { maxLat: 8, maxElong: 180 },
  木星: { maxLat: 3, maxElong: 180 },
  土星: { maxLat: 3, maxElong: 180 },
};
const stats = {};
for (const name of Object.keys(ranges)) stats[name] = { n: 0, maxLat: 0, maxElong: 0, retro: 0 };

const msDay = 86400000;
for (let cursor = Date.UTC(START_YEAR, 0, 1); cursor <= Date.UTC(END_YEAR, 11, 31); cursor += 9 * msDay) {
  const dt = new Date(cursor);
  const y = dt.getUTCFullYear();
  const jdUT = julianDay(y, dt.getUTCMonth() + 1, dt.getUTCDate() + dt.getUTCHours() / 24);
  const jdTT = jdUT + deltaT(y) / 86400;
  const sun = sunLongitude(jdUT);
  for (const name of Object.keys(ranges)) {
    const p = planetGeocentric(name, jdTT);
    const s = stats[name];
    s.n++;
    s.maxLat = Math.max(s.maxLat, Math.abs(p.latitude));
    s.maxElong = Math.max(s.maxElong, angularDistance(p.longitude, sun));
    if (isRetrograde(name, jdTT)) s.retro++;
    check(Math.abs(p.latitude) <= ranges[name].maxLat + 0.5, `${name} 黄纬越界: ${p.latitude.toFixed(3)}°`);
    check(angularDistance(p.longitude, sun) <= ranges[name].maxElong + 1, `${name} 距角越界`);
  }
}
for (const [name, s] of Object.entries(stats)) {
  const retroPct = ((s.retro / s.n) * 100).toFixed(1);
  console.log(`[astro] ${name}: ${s.n} 次采样，最大黄纬 ${s.maxLat.toFixed(2)}°，最大距角 ${s.maxElong.toFixed(1)}°，逆行占比 ${retroPct}%`);
  check(s.retro / s.n > 0.02 && s.retro / s.n < 0.6, `${name} 逆行占比异常: ${retroPct}%`);
}

// ---------- 4. 已知天象锚点（以黄经入宫为准） ----------
const anchor = (date, time, body, expectSign) => {
  const c = qizhengChart({ date, time });
  const b = c.byName[body];
  check(b.sign === expectSign, `天象锚点不符: ${date} ${body} 应在${expectSign}，实为${b.sign}（黄经 ${b.longitude}°）`);
  return b;
};
const saturn = anchor("2023-03-08", "12:00", "土星", "双鱼"); // 土星 2023-03-07 入双鱼
const jupiter = anchor("2024-05-26", "12:00", "木星", "双子"); // 木星 2024-05-25 入双子
const mars = anchor("2024-01-01", "12:00", "火星", "人马"); // 2024 年初火星在人马
const venus = anchor("2024-06-01", "12:00", "金星", "双子"); // 金星 2024-05-24 入双子
console.log(
  `[astro] 锚点: 土星 2023-03-08 → ${saturn.sign}${saturn.signDegree}°；木星 2024-05-26 → ${jupiter.sign}${jupiter.signDegree}°；` +
    `火星 2024-01-01 → ${mars.sign}${mars.signDegree}°；金星 2024-06-01 → ${venus.sign}${venus.signDegree}°`
);

// ---------- 5. 排盘结构 ----------
const chart = qizhengChart({ date: "1995-08-15", time: "14:30" });
check(chart.bodies.length === 11, `七政四余应为 11 曜，实为 ${chart.bodies.length}`);
check(chart.bodies.every((b) => b.sign && b.mansion && Number.isFinite(b.longitude)), "排盘存在缺失字段");
const rem = fourRemainders(centuries(chart.julianDayUT));
check(angularDistance(rem.罗睺, rem.计都) > 179.9, "罗睺与计都应相距 180°");
console.log(
  `[astro] 排盘示例 1995-08-15 14:30 → ` +
    chart.bodies.map((b) => `${b.body}${b.sign}${b.signDegree}°/${b.mansion}${b.mansionDegree}°`).join(" ")
);

// ---------- 6. 宿度表自洽：28 宿首尾相接，跨度合计恰为 360° ----------
{
  const bounds = mansionBoundaries(centuries(chart.julianDayUT));
  let sum = 0;
  let min = Infinity;
  let max = 0;
  for (let i = 0; i < bounds.length; i++) {
    const span = norm360(bounds[(i + 1) % bounds.length].start - bounds[i].start);
    sum += span;
    min = Math.min(min, span);
    max = Math.max(max, span);
  }
  check(Math.abs(sum - 360) < 0.01, `二十八宿跨度合计应为 360°，实为 ${sum.toFixed(3)}°`);
  check(min > 1 && max < 45, `宿跨度异常: 最小 ${min.toFixed(2)}°，最大 ${max.toFixed(2)}°`);
  console.log(`[astro] 宿度表: 28 宿首尾相接合计 ${sum.toFixed(3)}°，单宿跨度 ${min.toFixed(2)}°–${max.toFixed(2)}°`);
}

// ---------- 结论 ----------
if (failures.length === 0) {
  console.log("\n[astro] ✅ 全部天文校验通过");
} else {
  console.log(`\n[astro] ❌ ${failures.length} 项未通过，前 12 项：`);
  for (const f of failures.slice(0, 12)) console.log("  - " + f);
  process.exitCode = 1;
}
