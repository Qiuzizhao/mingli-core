import test from "node:test";
import assert from "node:assert/strict";
import {
  baziChart,
  baziPillarsExact,
  baziYun,
  naYin,
  xunShou,
  xunKong,
  xunKongText,
  diShi,
  jiaZiIndex,
  shiftGanZhi,
  qiYun,
  adjacentJie,
  daYunOfYear,
  daYunOfDate,
  normalizeSex,
} from "../src/index.js";

test("相邻节气按同一套公历日期和时分规则校验", () => {
  assert.throws(() => adjacentJie("2026-02-30", "12:00"), RangeError);
  assert.throws(() => adjacentJie("2026-02-28", "12:60"), RangeError);
  assert.throws(() => adjacentJie("2026-02-28", "12:00:01"), TypeError);
  assert.deepEqual(adjacentJie("2026-02-28"), adjacentJie("2026-02-28", "12:00"));
});

test("大运和流年步数拒绝无效数字及超出支持范围的日期", () => {
  const chart = baziChart({ date: "1995-08-15", sex: "female" });
  for (const count of [-1, NaN, 1.5, Infinity]) {
    assert.throws(() => baziYun(chart, { daYunCount: count }), RangeError);
    assert.throws(() => baziYun(chart, { liuNianPerDaYun: count }), RangeError);
  }
  assert.throws(() => baziYun(chart, { daYunCount: 1000 }), RangeError);
  assert.equal(baziYun(chart, { daYunCount: 0 }).daYun.length, 1);
  assert.throws(() => qiYun("1995-08-15", "12:00", true, 3), RangeError);
  assert.throws(() => qiYun("1995-08-15", "12:00", "false"), TypeError);
  assert.throws(() => baziChart({ date: "1995-08-15" }, { termBoundary: "typo" }), RangeError);
  assert.throws(() => baziChart({ date: "1995-08-15" }, { lateZiHour: "typo" }), RangeError);
});

test("八字校验分项分钟，避免无效时间流入四柱及大运", () => {
  const date = "1995-08-15";
  for (const minute of [-1, 60, 99, 1.5, NaN]) {
    assert.throws(() => baziChart({ date, hour: 12, minute }), RangeError);
    assert.throws(() => baziPillarsExact(date, 12, minute), RangeError);
  }
  assert.equal(baziChart({ date, hour: 12, minute: 59 }).input.time, "12:59");
});

test("六十甲子与纳音", () => {
  assert.equal(jiaZiIndex("甲子"), 0);
  assert.equal(jiaZiIndex("癸亥"), 59);
  assert.equal(shiftGanZhi("甲申", 1), "乙酉");
  assert.equal(shiftGanZhi("甲申", -1), "癸未");
  assert.equal(naYin("甲子"), "海中金");
  assert.equal(naYin("乙丑"), "海中金");
  assert.equal(naYin("乙亥"), "山头火");
  assert.equal(naYin("戊寅"), "城头土");
  assert.equal(naYin("己未"), "天上火");
  assert.equal(naYin("壬戌"), "大海水");
});

test("旬与旬空", () => {
  assert.equal(xunShou("戊寅"), "甲戌");
  assert.deepEqual(xunKong("甲戌"), ["申", "酉"]);
  assert.equal(xunKongText("戊寅"), "申酉");
  assert.equal(xunKongText("甲子"), "戌亥");
});

test("十二长生：阳干顺行、阴干逆行", () => {
  assert.equal(diShi("甲", "亥"), "长生");
  assert.equal(diShi("甲", "子"), "沐浴");
  assert.equal(diShi("乙", "午"), "长生");
  assert.equal(diShi("乙", "巳"), "沐浴");
  assert.equal(diShi("戊", "寅"), "长生");
  assert.equal(diShi("丙", "寅"), "长生");
  assert.equal(diShi("辛", "子"), "长生");
  // 1995-08-15 日主戊，年支亥 → 绝（与 lunar-javascript 对拍一致）
  assert.equal(diShi("戊", "亥"), "绝");
});

test("排盘扩展字段：纳音 / 旬空 / 长生 / 神煞 / 命宫", () => {
  const chart = baziChart({ date: "1995-08-15", time: "14:30", sex: "female" });
  assert.deepEqual(chart.naYin, { 年柱: "山头火", 月柱: "泉中水", 日柱: "城头土", 时柱: "天上火" });
  assert.deepEqual(chart.xunKong, { 年柱: "申酉", 月柱: "午未", 日柱: "申酉", 时柱: "子丑" });
  assert.deepEqual(chart.changSheng, { 年柱: "绝", 月柱: "病", 日柱: "长生", 时柱: "衰" });
  assert.equal(chart.gongWei.胎元, "乙亥");
  assert.equal(chart.gongWei.命宫, "戊寅");
  assert.equal(chart.gongWei.身宫, "庚辰");
  assert.equal(chart.gongWei.胎息, "癸亥");
  assert.ok(chart.shenSha.some((s) => s.name === "天乙贵人" && s.hits.includes("时柱")));
  assert.ok(chart.shenSha.some((s) => s.name === "文昌贵人" && s.hits.includes("月柱")));
});

test("起运与大运：阳男阴女顺行、阴男阳女逆行", () => {
  const chart = baziChart({ date: "1995-08-15", time: "14:30", sex: "female" });
  const yun = baziYun(chart); // 乙年（阴）+ 女 → 顺行
  assert.equal(yun.forward, true);
  assert.equal(yun.startAgeText, "7年11个月10天");
  assert.equal(yun.startSolar, "2003-07-25");
  assert.deepEqual(yun.daYun.filter((d) => d.ganZhi).slice(0, 4).map((d) => d.ganZhi), ["乙酉", "丙戌", "丁亥", "戊子"]);
  assert.equal(yun.daYun[1].startYear, 2003);
  assert.equal(yun.daYun[1].endYear, 2012);
  assert.equal(yun.daYun[1].startAge, 9);

  const male = baziYun(chart, { sex: "male" }); // 阴男 → 逆行
  assert.equal(male.forward, false);
  assert.equal(male.startAgeText, "2年5个月0天");
  assert.deepEqual(male.daYun.filter((d) => d.ganZhi).slice(0, 2).map((d) => d.ganZhi), ["癸未", "壬午"]);
});

test("流年与大运定位", () => {
  const chart = baziChart({ date: "1995-08-15", time: "14:30", sex: "female" });
  const yun = baziYun(chart, { untilYear: 2030 });
  const cur = daYunOfYear(yun, 2026);
  assert.equal(cur.ganZhi, "丁亥");
  const liuNian2026 = cur.liuNian.find((x) => x.year === 2026);
  assert.equal(liuNian2026.ganZhi, "丙午"); // 2026 年干支（立春为界）
  assert.equal(liuNian2026.age, 32); // 虚岁
});

test("流年止于各运的末年，按日期以交运日为界", () => {
  const chart = baziChart({ date: "1995-08-15", time: "14:30", sex: "female" });
  const yun = baziYun(chart, { liuNianPerDaYun: 20 });
  assert.deepEqual(yun.daYun[0].liuNian.map((x) => x.year), [1995, 1996, 1997, 1998, 1999, 2000, 2001, 2002]);
  assert.equal(yun.daYun[1].liuNian.at(-1).year, 2012);
  assert.equal(daYunOfDate(yun, "1995-08-14"), null);
  assert.equal(daYunOfDate(yun, "2003-07-24").index, 0);
  assert.equal(daYunOfDate(yun, "2003-07-25").ganZhi, "乙酉");
  assert.equal(daYunOfDate(yun, "2013-07-24").ganZhi, "乙酉");
  assert.equal(daYunOfDate(yun, "2013-07-25").ganZhi, "丙戌");

  const sameYear = baziYun(baziChart({ date: "2026-02-04", time: "04:02", sex: "male" }));
  assert.deepEqual(sameYear.daYun[0].liuNian, []);
});

test("起运折算：sect2 精确到分钟", () => {
  const s1 = qiYun("1995-08-15", "14:30", true, 1);
  assert.equal(s1.year, 7);
  assert.equal(s1.month, 11);
  assert.equal(qiYun("1995-08-15", "14:00", true, 2).startSolar, "2003-07-29");
  assert.deepEqual(qiYun("1995-08-15", "14:59", true, 2), {
    forward: true, year: 7, month: 11, day: 9, hour: 2, startSolar: "2003-07-24", sect: 2,
  });
  assert.deepEqual(qiYun("1995-08-15", "14:59", false, 2), {
    forward: false, year: 2, month: 5, day: 5, hour: 16, startSolar: "1998-01-21", sect: 2,
  });
  // 逆行折算的 18 小时会跨到次日。
  assert.equal(qiYun("1995-08-15", "14:00", false, 2).startSolar, "1998-01-16");
});

test("晚子时口径：next（默认，主流）与 same（旧口径）", () => {
  const next = baziChart({ date: "1950-01-01", time: "23:30" });
  const same = baziChart({ date: "1950-01-01", time: "23:30" }, { lateZiHour: "same" });
  assert.equal(next.pillars.dayGZ, "丙申");
  assert.equal(next.pillars.hourGZ, "庚子"); // 时干取次日丁日 → 庚子
  assert.equal(same.pillars.hourGZ, "戊子"); // 时干取当日丙日 → 戊子
  assert.equal(next.lateZiHour, "next");
});

test("换柱口径：date（节令当日）与 exact（交节时刻）", () => {
  // 2026 立春在 2/4 04:02
  const dateMode = baziChart({ date: "2026-02-04", time: "00:30" });
  const exactMode = baziChart({ date: "2026-02-04", time: "00:30" }, { termBoundary: "exact" });
  assert.equal(dateMode.pillars.yearGZ, "丙午");
  assert.equal(dateMode.pillars.monthGZ, "庚寅");
  assert.equal(exactMode.pillars.yearGZ, "乙巳");
  assert.equal(exactMode.pillars.monthGZ, "己丑");
  // 过了交节时刻后两者一致
  assert.equal(baziChart({ date: "2026-02-04", time: "05:00" }, { termBoundary: "exact" }).pillars.yearGZ, "丙午");
});

test("性别归一化", () => {
  assert.equal(normalizeSex("男"), "male");
  assert.equal(normalizeSex("FEMALE"), "female");
  assert.equal(normalizeSex("f"), "female");
  assert.equal(normalizeSex(""), "");
  assert.throws(() => baziYun(baziChart({ date: "1995-08-15", time: "14:30" })), TypeError);
});
