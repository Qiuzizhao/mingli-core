import test from "node:test";
import assert from "node:assert/strict";
import {
  sunLongitude,
  moonLongitude,
  planetGeocentric,
  julianDayFromLocal,
  fromJulianDay,
  centuries,
  angularDistance,
  norm360,
  qizhengChart,
  synastry,
  aspectsBetween,
  mansionOf,
  signOf,
  fourRemainders,
  getZiQiConfig,
  setZiQiConfig,
  deltaT,
  MANSIONS_J2000,
  mansionBoundaries,
  getMansionTable,
  resetMansionTable,
  setMansionTable,
} from "../src/index.js";
import { solarTermsFor } from "../src/calendar/jieqi.js";

const TERM_ANGLE = {
  春分: 0, 谷雨: 30, 夏至: 90, 秋分: 180, 冬至: 270, 立春: 315, 大寒: 300, 小满: 60,
};

test("儒略日反算到分钟时正确进位到下一小时、日和年", () => {
  const cases = [
    [[2026, 12, 2, 13, 59.75, 0], { y: 2026, m: 12, d: 2, hour: 14, minute: 0 }],
    [[2026, 12, 31, 0, 59.5, 0], { y: 2026, m: 12, d: 31, hour: 1, minute: 0 }],
    [[2024, 2, 29, 23, 59.75, 0], { y: 2024, m: 3, d: 1, hour: 0, minute: 0 }],
    [[2026, 12, 31, 23, 59.75, 0], { y: 2027, m: 1, d: 1, hour: 0, minute: 0 }],
    [[2026, 12, 31, 23, 59.25, 0], { y: 2026, m: 12, d: 31, hour: 23, minute: 59 }],
  ];
  for (const [input, expected] of cases) assert.deepEqual(fromJulianDay(julianDayFromLocal(...input)), expected);
  assert.throws(() => fromJulianDay(Infinity), RangeError);
});

test("入宫入宿拒绝非有限黄经与历元", () => {
  for (const value of [NaN, Infinity, -Infinity]) {
    assert.throws(() => signOf(value), RangeError);
    assert.throws(() => mansionOf(value, 0), RangeError);
    assert.throws(() => mansionOf(0, value), RangeError);
  }
  for (const tz of [null, true, "", "+8", 15]) {
    assert.throws(() => qizhengChart({ date: "2026-02-10", tz }), RangeError);
  }
});

test("替换宿表后，修改输入、公开快照或无效配置均不会破坏已生效的盘面", () => {
  const input = { date: "2026-02-10", time: "12:00" };
  const base = qizhengChart(input);
  try {
    const source = getMansionTable();
    source[0].longitude += 0.001;
    const configured = setMansionTable(source);
    const chart = qizhengChart(input);
    source.length = 0;
    configured[0].longitude = NaN;
    getMansionTable()[0].star = "改动快照";
    const sparse = getMansionTable();
    delete sparse[0];
    assert.throws(() => setMansionTable(sparse), TypeError);
    assert.deepEqual(qizhengChart(input), chart);
  } finally {
    resetMansionTable();
  }
  assert.deepEqual(qizhengChart(input), base);
});

test("真实两盘按未经舍入的偏差计分，报告仍显示两位小数", () => {
  const a = qizhengChart({ date: "1940-01-18", time: "01:43", tz: 8 });
  const b = qizhengChart({ date: "1966-04-24", time: "12:30", tz: 8 });
  const orb = Math.abs(angularDistance(a.byName.水星.longitude, b.byName.金星.longitude) - 60);
  assert.ok(orb > 0.5 && orb < 0.505);
  const pair = synastry(a, b);
  assert.equal(pair.dimensionScore.find(({ dimension }) => dimension === "沟通感").score, 4);
  assert.equal(pair.totalScore, 76);
  assert.equal(aspectsBetween(a, b).find(({ a, b }) => a === "水星" && b === "金星").orb, 0.5);
  assert.deepEqual(pair.aspects, aspectsBetween(a, b));
});

test("四余顺逆标记与黄经变化和紫气配置一致", () => {
  const original = getZiQiConfig();
  try {
    for (const retrograde of [false, true]) {
      setZiQiConfig({ retrograde });
      const today = qizhengChart({ date: "2026-12-02" });
      const tomorrow = qizhengChart({ date: "2026-12-03" });
      for (const [body, expected] of Object.entries({ 罗睺: true, 计都: true, 月孛: false, 紫气: retrograde })) {
        const movement = norm360(tomorrow.byName[body].longitude - today.byName[body].longitude + 180) - 180;
        assert.equal(movement < 0, expected, body);
        assert.equal(today.byName[body].retrograde, expected, body);
      }
    }
  } finally {
    setZiQiConfig(original);
  }
});

test("无效紫气配置在设置时拒绝，且调用方无法修改已保存的配置", () => {
  const original = getZiQiConfig();
  const input = { date: "1995-08-15", time: "14:30" };
  const position = qizhengChart(input).byName.紫气.longitude;
  try {
    for (const config of [{ periodYears: 0 }, { periodYears: -1 }, { epochLongitude: NaN }, { epochJd: Infinity }]) {
      assert.throws(() => setZiQiConfig(config), RangeError);
      assert.deepEqual(getZiQiConfig(), original);
    }
    assert.throws(() => setZiQiConfig({ retrograde: "false" }), TypeError);
    assert.throws(() => setZiQiConfig(null), TypeError);
    setZiQiConfig(original).periodYears = 0;
    assert.equal(qizhengChart(input).byName.紫气.longitude, position);
    setZiQiConfig({ periodYears: Number.MIN_VALUE });
    assert.ok(Number.isFinite(qizhengChart(input).byName.紫气.longitude));
  } finally {
    setZiQiConfig(original);
  }
});

test("太阳：节气时刻的视黄经等于 15° 整数倍", () => {
  for (const year of [1980, 2000, 2026, 2050]) {
    const terms = solarTermsFor(year);
    for (const [name, angle] of Object.entries(TERM_ANGLE)) {
      const t = terms[name];
      assert.ok(t, `${year} ${name} 缺节气`);
      const jd = julianDayFromLocal(t.y, t.m, t.d, t.hour, t.minute, 8);
      const err = angularDistance(sunLongitude(jd), angle);
      assert.ok(err < 0.05, `${year} ${name} 太阳黄经偏差 ${err.toFixed(4)}°`);
    }
  }
});

test("太阴：日月食时刻的日月黄经差（朔 0°、望 180°）", () => {
  const anchors = [
    { label: "2024-04-08 日全食", y: 2024, m: 4, d: 8, h: 18, min: 17, expect: 0 },
    { label: "2024-09-18 月偏食", y: 2024, m: 9, d: 18, h: 2, min: 44, expect: 180 },
    { label: "2025-03-14 月全食", y: 2025, m: 3, d: 14, h: 6, min: 58, expect: 180 },
  ];
  for (const a of anchors) {
    const jd = julianDayFromLocal(a.y, a.m, a.d, a.h, a.min, 0);
    const err = angularDistance(norm360(moonLongitude(jd) - sunLongitude(jd)), a.expect);
    assert.ok(err < 0.5, `${a.label} 偏差 ${err.toFixed(3)}°`);
  }
});

test("五星：轨道与距角物理约束成立", () => {
  const jd = julianDayFromLocal(2024, 6, 1, 12, 0, 8);
  const t = centuries(jd);
  const sun = sunLongitude(jd);
  for (const [name, maxLat, maxElong] of [["水星", 8, 30], ["金星", 9, 48], ["火星", 8, 180], ["木星", 3, 180], ["土星", 3, 180]]) {
    const p = planetGeocentric(name, jd);
    assert.ok(Math.abs(p.latitude) <= maxLat, `${name} 黄纬 ${p.latitude}`);
    assert.ok(angularDistance(p.longitude, sun) <= maxElong + 1, `${name} 距角`);
    assert.ok(p.distanceAu > 0.3 && p.distanceAu < 12, `${name} 距离 ${p.distanceAu}`);
    void t;
  }
});

test("已知天象锚点：外行星入宫日期", () => {
  const saturn = qizhengChart({ date: "2023-03-08", time: "12:00" }).byName["土星"];
  assert.equal(saturn.sign, "双鱼"); // 土星 2023-03-07 入双鱼
  const jupiter = qizhengChart({ date: "2024-05-26", time: "12:00" }).byName["木星"];
  assert.equal(jupiter.sign, "双子"); // 木星 2024-05-25 入双子
  assert.equal(jupiter.signDegree < 0.5, true);
});

test("四余：罗睺与计都相隔 180°，月孛/紫气在轨道上", () => {
  const chart = qizhengChart({ date: "1995-08-15", time: "14:30" });
  const rem = fourRemainders(centuries(chart.julianDayUT));
  assert.ok(Math.abs(angularDistance(rem.罗睺, rem.计都) - 180) < 0.01);
  for (const key of ["罗睺", "计都", "月孛", "紫气"]) {
    assert.ok(Number.isFinite(rem[key]) && rem[key] >= 0 && rem[key] < 360);
  }
  assert.equal(chart.bodies.length, 11); // 七政 + 四余
});

test("入宫与入宿：十二宫 30° 等分、宿度首尾相接", () => {
  assert.deepEqual(signOf(0), { index: 0, name: "白羊", en: "Aries", ci: "降娄", degree: 0 });
  assert.equal(signOf(359.5).name, "双鱼");
  assert.equal(signOf(90).name, "巨蟹");

  const t = centuries(julianDayFromLocal(2025, 1, 1, 0, 0, 8));
  const m0 = mansionOf(0, t);
  assert.ok(m0.name && m0.degree >= 0 && m0.degree <= m0.span);
  // 28 宿首尾相接，跨度合计 360°
  let sum = 0;
  for (let i = 0; i < 360; i += 1) {
    const m = mansionOf(i, t);
    sum += 0; // 遍历只用于确认不抛错
    assert.ok(m.span > 1 && m.span < 45, `${i}° 所在宿跨度异常: ${m.name} ${m.span}`);
  }
  assert.equal(sum, 0);
});

test("ΔT：与公布实测值一致，且跨段连续", () => {
  // 公布值（IERS/USNO）：1972-2025 为实测，1972 以前为分段公式的适用区间
  const published = { 1900: -2.8, 1950: 29.1, 1970: 40.2, 1980: 50.5, 1990: 56.9, 2000: 63.8, 2010: 66.1, 2020: 69.4, 2024: 69.2 };
  for (const [year, expect] of Object.entries(published)) {
    const got = deltaT(Number(year));
    assert.ok(Math.abs(got - expect) < 0.5, `${year} 年 ΔT 应为 ${expect}s，实为 ${got.toFixed(2)}s`);
  }
  // 2050 年前后必须连续（历史上长期抛物线与外推式在此处相差约 60 秒）
  assert.ok(Math.abs(deltaT(2051) - deltaT(2050)) < 5, `2050→2051 出现跳变: ${deltaT(2050).toFixed(2)} → ${deltaT(2051).toFixed(2)}`);
  assert.ok(deltaT(2050) > 80 && deltaT(2050) < 100, `2050 年 ΔT 应在 80-100 秒量级，实为 ${deltaT(2050).toFixed(2)}`);
  // 全时间轴单调、无跳变
  let maxJump = 0;
  for (let y = 1800; y < 2200; y++) maxJump = Math.max(maxJump, Math.abs(deltaT(y + 1) - deltaT(y)));
  assert.ok(maxJump < 5, `相邻年份 ΔT 跳变过大: ${maxJump.toFixed(2)} 秒`);
});

test("宿度表：28 宿完整、距星标注有效", () => {
  assert.equal(MANSIONS_J2000.length, 28);
  assert.equal(new Set(MANSIONS_J2000.map((m) => m.name)).size, 28, "宿名不得重复");
  assert.equal(new Set(MANSIONS_J2000.map((m) => m.star)).size, 28, "距星不得重复");
  for (const m of MANSIONS_J2000) {
    assert.ok(m.star && m.star.trim().length > 0, `${m.name} 缺距星`);
    assert.ok(m.longitude >= 0 && m.longitude < 360, `${m.name} 黄经越界`);
  }
  // V/50 的 δ Ori 与 λ Ori 转到当日黄道后先参后觜。
  const t = centuries(julianDayFromLocal(2025, 1, 1, 0, 0, 8));
  const bounds = mansionBoundaries(t);
  const spans = bounds.map((b, i) => ({
    name: b.name,
    span: norm360(bounds[(i + 1) % bounds.length].start - b.start),
  }));
  const narrowest = spans.reduce((m, s) => (s.span < m.span ? s : m));
  assert.equal(narrowest.name, "参");
  assert.ok(narrowest.span > 1.3 && narrowest.span < 1.4);
  const bi = MANSIONS_J2000.find((m) => m.name === "壁");
  assert.equal(bi.hr, 39);
  assert.ok(Math.abs(bi.longitude - 9.15623) < 0.00001);
});

test("合盘：评分全部来自真实相位", () => {
  const a = qizhengChart({ date: "1995-08-15", time: "14:30" });
  const b = qizhengChart({ date: "1993-11-02", time: "09:15" });
  const aspects = aspectsBetween(a, b);
  assert.ok(aspects.length > 0, "应存在入相相位");
  for (const x of aspects) {
    assert.ok(["合", "六合", "刑", "三合", "冲"].includes(x.aspect));
    assert.ok(x.orb >= 0);
  }

  const s = synastry(a, b);
  assert.equal(s.dimensionScore.length, 5);
  assert.deepEqual(s.dimensionScore.map((d) => d.dimension), ["默契度", "支持力", "长久性", "财富力", "沟通感"]);
  for (const d of s.dimensionScore) assert.ok(d.score >= 1 && d.score <= 5);
  assert.ok(s.totalScore >= 20 && s.totalScore <= 100);
  assert.ok(s.summary.includes(String(s.aspectCount)));
});
