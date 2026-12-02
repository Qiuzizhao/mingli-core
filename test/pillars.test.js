import test from "node:test";
import assert from "node:assert/strict";
import {
  baziPillars,
  baziChart,
  baziChartDisplay,
  tenGod,
  hourZhiIndex,
  hourZhi,
  gzDay,
  gzYear,
  gzHour,
  lunarOf,
  yearGanZhi,
  assertHour,
  wuXingOfGan,
  yinYangOfGan,
} from "../src/index.js";

test("公历和干支查询拒绝非法日期、时刻与干支参数", () => {
  for (const get of [gzDay, gzYear, lunarOf]) assert.throws(() => get("2026-02-30"), RangeError);
  assert.throws(() => yearGanZhi(NaN), RangeError);
  assert.throws(() => gzHour("错", 12), RangeError);
  for (const hour of [24, false, null, ""]) assert.throws(() => assertHour(hour), RangeError);
  assert.throws(() => hourZhiIndex(24), RangeError);
  assert.equal(assertHour("08"), 8);
});

test("四柱：手工可验算的样本", () => {
  // 1995 = 乙亥年；8/15 在立秋(8/8)后 → 申月；乙年五虎遁「乙庚之岁戊为头」→ 寅戊…申甲 = 甲申
  // 戊日 14:30 属未时；五鼠遁「戊癸何方发，壬子是真途」→ 子壬 丑癸 寅甲 卯乙 辰丙 巳丁 午戊 未己 = 己未
  assert.deepEqual(baziPillars("1995-08-15", 14), {
    yearGZ: "乙亥",
    monthGZ: "甲申",
    dayGZ: "戊寅",
    hourGZ: "己未",
  });

  // 2000-01-01 未过立春 → 仍属己卯年；子月（大雪后）；戊日 0 时 = 壬子
  assert.deepEqual(baziPillars("2000-01-01", 0), {
    yearGZ: "己卯",
    monthGZ: "丙子",
    dayGZ: "戊午",
    hourGZ: "壬子",
  });

  // 1984-02-02 未过立春 → 癸亥年（甲子年从 1984 立春起）
  assert.equal(baziPillars("1984-02-02", 12).yearGZ, "癸亥");
  // 2026-02-04 立春当日 → 丙午年、寅月
  // 23 点为晚子时：默认取次日日干起时柱（主流），"same" 为旧口径
  assert.deepEqual(baziPillars("2026-02-04", 23, { lateZiHour: "same" }), {
    yearGZ: "丙午",
    monthGZ: "庚寅",
    dayGZ: "己酉",
    hourGZ: "甲子",
  });
  assert.deepEqual(baziPillars("2026-02-04", 23), {
    yearGZ: "丙午",
    monthGZ: "庚寅",
    dayGZ: "己酉",
    hourGZ: "丙子",
  });
});

test("时支：23 点归子时（当日日柱，不做晚子时换日）", () => {
  assert.equal(hourZhiIndex(23), 0);
  assert.equal(hourZhiIndex(0), 0);
  assert.equal(hourZhiIndex(1), 1);
  assert.equal(hourZhiIndex(13), 7);
  assert.equal(hourZhi(14), "未");
  assert.equal(hourZhi(23), "子");
});

test("十神：以甲日干为例的十种关系全部正确", () => {
  const expected = {
    甲: "比肩", 乙: "劫财",
    丙: "食神", 丁: "伤官",
    戊: "偏财", 己: "正财",
    庚: "七杀", 辛: "正官",
    壬: "偏印", 癸: "正印",
  };
  for (const [gan, god] of Object.entries(expected)) {
    assert.equal(tenGod("甲", gan), god, `甲日干见${gan}`);
  }
});

test("五行与阴阳基础表", () => {
  assert.equal(wuXingOfGan("甲"), "木");
  assert.equal(wuXingOfGan("壬"), "水");
  assert.equal(yinYangOfGan("甲"), "阳");
  assert.equal(yinYangOfGan("乙"), "阴");
});

test("排盘：四柱 + 十神 + 藏干 + 副星 + 五行统计", () => {
  const chart = baziChart({ date: "1995-08-15", time: "14:30", name: "林晓彤", sex: "female" });

  assert.equal(chart.pillars.dayGZ, "戊寅");
  assert.equal(chart.dayMaster.gan, "戊");
  assert.equal(chart.dayMaster.wuXing, "土");
  assert.equal(chart.monthLing.zhi, "申");

  assert.deepEqual(chart.columns.map((c) => c.name), ["年柱", "月柱", "日柱", "时柱"]);
  assert.equal(chart.columns[2].tenGod, "日主");
  assert.equal(chart.columns[3].gz, "己未");
  assert.equal(chart.columns[3].tenGod, "劫财"); // 己土 与 戊土 同五行、异阴阳

  // 日支寅藏 甲丙戊 → 对戊(土)日主：
  //   甲木克土 = 克我(官杀)，甲阳戊阳同阴阳 → 七杀
  //   丙火生土 = 生我(印)，丙阳戊阳同阴阳 → 偏印
  //   戊土同我 → 比肩
  assert.deepEqual(chart.columns[2].hidden.map((h) => h.gan), ["甲", "丙", "戊"]);
  assert.deepEqual(chart.columns[2].hidden.map((h) => h.tenGod), ["七杀", "偏印", "比肩"]);

  // 乙亥 甲申 戊寅 己未 → 木3 土3 水1 金1 火0
  assert.deepEqual(chart.wuXingCount, { 木: 3, 火: 0, 土: 3, 金: 1, 水: 1 });
  assert.deepEqual(chart.missingWuXing, ["火"]);
});

test("chartDisplay：与结果页渲染器 schema 严格同构", () => {
  const display = baziChartDisplay(baziChart({ date: "1995-08-15", time: "14:30" }));
  assert.deepEqual(Object.keys(display), ["年柱", "月柱", "日柱", "时柱"]);
  assert.deepEqual(Object.keys(display["年柱"]), ["主星", "天干", "地支", "藏干", "副星"]);
  assert.equal(display["日柱"]["主星"], "日主");
  assert.equal(display["日柱"]["天干"], "戊");
  assert.equal(display["日柱"]["地支"], "寅");
  assert.deepEqual(display["日柱"]["藏干"], ["甲", "丙", "戊"]);
});

test("排盘：缺省时间 12:00，非法输入报错", () => {
  assert.equal(baziChart({ date: "1995-08-15" }).input.time, "12:00");
  assert.throws(() => baziChart({ date: "1995-08-15", time: "25:00" }), RangeError);
  assert.throws(() => baziPillars("1995-08-15", 24), RangeError);
});
