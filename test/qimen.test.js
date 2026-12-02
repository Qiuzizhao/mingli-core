import test from "node:test";
import assert from "node:assert/strict";
import {
  qimenPan,
  qimenPanByNumber,
  earthPlate,
  dingJu,
  fuTou,
  toRendererBoard,
  YI_QI_ORDER,
  NUM_STAR,
  NUM_DOOR,
  SHEN8,
  JU_TABLE,
  qimenPrompts,
  solarTermsFor,
  jieDatesFor,
  gzYear,
  clearJieQiCache,
  shiftDate,
  daysBetween,
} from "../src/index.js";

test("公历工具拒绝不存在的日期，起局选项拒绝拼错的口径", () => {
  assert.equal(shiftDate("0000-02-28", 1), "0000-02-29");
  assert.equal(daysBetween("0099-12-31", "0100-01-01"), 1);
  assert.throws(() => shiftDate("2026-02-30", 1), RangeError);
  assert.throws(() => daysBetween("2026-02-30", "2026-03-01"), RangeError);
  assert.throws(() => earthPlate(0, true), RangeError);
  assert.throws(() => earthPlate(1, "false"), TypeError);
  assert.throws(() => qimenPanByNumber(true, { date: "2026-12-22" }), RangeError);
  assert.equal(qimenPanByNumber(" 6 ", { date: "2026-12-22" }).ju, 6);
  assert.throws(() => dingJu("2026-12-22", "04:50:15", { method: "误写" }), RangeError);
  assert.throws(() => qimenPan({ date: "2026-12-22", time: "23:00" }, { lateZiHour: "typo" }), RangeError);
});

test("节气查询快照的修改不会影响后续定局或年柱", () => {
  const input = { date: "2026-12-22", time: "04:50:15" };
  try {
    assert.throws(() => solarTermsFor("2026"), RangeError);
    const terms = solarTermsFor(2026);
    terms.冬至.time = "2026-12-23 00:00:00";
    assert.equal(qimenPan(input).term.name, "冬至");
    delete terms.冬至;
    assert.equal(qimenPan(input).term.name, "冬至");
    const dates = jieDatesFor(2026);
    dates.立春.splice(0);
    assert.equal(gzYear("2026-02-04"), "丙午");
    assert.deepEqual(jieDatesFor(2026).立春, ["2026-02-04"]);
  } finally {
    clearJieQiCache();
  }
});

test("二十四节气三元局数表（口诀校验）", () => {
  assert.deepEqual(JU_TABLE.冬至, [1, 7, 4]);
  assert.deepEqual(JU_TABLE.立春, [8, 5, 2]);
  assert.deepEqual(JU_TABLE.夏至, [9, 3, 6]);
  assert.deepEqual(JU_TABLE.大雪, [4, 7, 1]);
  assert.equal(Object.keys(JU_TABLE).length, 24);
});

test("符头与三元：子午卯酉上元、寅申巳亥中元、辰戌丑未下元", () => {
  assert.equal(fuTou("2026-02-10").gz, "甲寅");
  assert.equal(fuTou("2026-02-10").yuanName, "中元");
  assert.equal(fuTou("2026-02-10").daysBefore, 1);
});

test("定局：节气 + 三元 + 阴阳遁", () => {
  const ju = dingJu("2026-02-10", "12:00");
  assert.equal(ju.term.name, "立春");
  assert.equal(ju.yuan, "中元");
  assert.equal(ju.dun, "阳遁");
  assert.equal(ju.ju, 5); // 立春八五二 → 中元 5 局
  assert.equal(ju.relation, "接气");

  const summer = dingJu("2026-07-10", "12:00");
  assert.equal(summer.dun, "阴遁"); // 夏至后行阴遁
});

test("地盘三奇六仪：阳遁顺布、阴遁逆布", () => {
  assert.deepEqual(earthPlate(1, true), { 1: "戊", 2: "己", 3: "庚", 4: "辛", 5: "壬", 6: "癸", 7: "丁", 8: "丙", 9: "乙" });
  assert.deepEqual(earthPlate(1, false), { 1: "戊", 2: "乙", 3: "丙", 4: "丁", 5: "癸", 6: "壬", 7: "辛", 8: "庚", 9: "己" });
});

test("排盘：值符 / 值使 / 天盘 / 八门 / 八神", () => {
  const pan = qimenPan({ date: "2026-02-10", time: "12:00" });
  assert.equal(pan.dayGZ, "乙卯");
  assert.equal(pan.hourGZ, "壬午");
  assert.equal(pan.xunShou, "甲戌");
  assert.equal(pan.xunYi, "己");
  assert.equal(pan.zhiFu.num, 6); // 己落乾六宫
  assert.equal(pan.zhiFu.star, "天心");
  assert.equal(pan.zhiShi.door, "开门");
  assert.equal(pan.hourGanPalace.palace, "离"); // 时干壬在地盘九宫
  // 值符随时干：天心星必落在时干宫
  assert.equal(pan.cells.find((c) => c.star === "天心").num, pan.hourGanPalace.num);
  assert.equal(pan.zhiFu.landingNum, 9);
  assert.equal(pan.zhiShi.landingNum, 2); // 自乾六顺数八步到中五，寄坤二
  assert.equal(pan.byNum[9].shen, "值符");
  assert.match(qimenPrompts({ question: "测试", pan }).user, /值符天心落离宫，值使开门落坤宫/);
  assert.deepEqual(pan.kong.zhi, ["申", "酉"]);
  assert.equal(pan.yiMa.zhi, "申");
});

test("结构不变量：九宫元素各出现一次", () => {
  for (const [date, time] of [["2026-02-10", "12:00"], ["1995-08-15", "14:30"], ["2024-06-21", "03:00"], ["2000-01-01", "23:30"]]) {
    const pan = qimenPan({ date, time });
    assert.deepEqual(pan.cells.map((c) => c.earthGan).sort(), [...YI_QI_ORDER].sort(), `${date} 地盘`);
    assert.deepEqual(pan.cells.flatMap((c) => [c.skyGan, c.guestSkyGan]).filter(Boolean).sort(), [...YI_QI_ORDER].sort(), `${date} 天盘`);
    assert.deepEqual(pan.cells.flatMap((c) => [c.star, c.guestStar]).filter(Boolean).sort(), Object.values(NUM_STAR).sort(), `${date} 九星`);
    assert.deepEqual(pan.cells.filter((c) => c.door).map((c) => c.door).sort(), Object.values(NUM_DOOR).sort(), `${date} 八门`);
    assert.deepEqual(pan.cells.filter((c) => c.shen).map((c) => c.shen).sort(), [...SHEN8].sort(), `${date} 八神`);
    assert.equal(pan.byNum[5].door, "", "中宫无门");
    assert.equal(pan.byNum[5].skyGan, "", "中宫天盘干随天禽寄转");
    assert.equal(pan.cells.find((c) => c.guestStar === "天禽").star, "天芮");
    assert.equal(pan.zhiFu.seat !== 5, true, "值符座位不落中宫");
  }
});

test("报数起局：以数定局，符使按该局地盘与时辰推", () => {
  const a = qimenPan({ date: "2026-02-10", time: "12:00" });
  const b = qimenPanByNumber(6, { date: "2026-02-10", time: "12:00" });
  assert.equal(b.ju, 6);
  assert.equal(b.dun, a.dun);
  assert.equal(b.dayGZ, a.dayGZ, "日时不变");
  assert.equal(b.hourGZ, a.hourGZ);
  assert.notEqual(b.ju, a.ju, "报数与按节气定局可以不同局");
  // 旬首宫定值符星与值使门，再各自起落宫。
  const seat = b.cells.find((c) => c.earthGan === b.xunYi);
  assert.equal(seat.num, b.zhiFu.num);
  assert.equal(b.zhiShi.door, b.byNum[b.zhiShi.landingNum].door);
  assert.throws(() => qimenPanByNumber(10, { date: "2026-02-10", time: "12:00" }), RangeError);
});

test("《遁甲演义》白入荧条：清明上元阳四局，甲己日壬申时", () => {
  // 古例给的是局、日干组和时柱，故以己酉日壬申时复盘，直接指定阳四局。
  const pan = qimenPan({ date: "2026-02-04", time: "15:00" }, { ju: 4, dun: "阳遁" });
  assert.equal(pan.hourGZ, "壬申");
  assert.equal(pan.zhiFu.star, "天辅");
  assert.equal(pan.zhiFu.landingNum, 8);
  assert.deepEqual([pan.byNum[2].star, pan.byNum[2].skyGan, pan.byNum[2].earthGan], ["天心", "庚", "丙"]);

  // 按上述定点及八卦环序手排，宫号从一到九，末列为八神。
  assert.deepEqual(pan.cells.map((c) => [c.star, c.skyGan, c.guestSkyGan, c.door, c.shen]), [
    ["天冲", "乙", "", "生门", "九天"],
    ["天心", "庚", "", "惊门", "白虎"],
    ["天英", "癸", "", "杜门", "腾蛇"],
    ["天芮", "丙", "己", "景门", "太阴"],
    ["", "", "", "", ""],
    ["天任", "壬", "", "休门", "九地"],
    ["天蓬", "丁", "", "开门", "玄武"],
    ["天辅", "戊", "", "伤门", "值符"],
    ["天柱", "辛", "", "死门", "六合"],
  ]);
});

test("《遁甲演义》万历二十六年大雪：己卯起上元，甲午重排大雪三元", () => {
  const expected = [
    ["1598-11-25", "大雪", "上元", 4, false],
    ["1598-12-09", "大雪", "下元", 1, false],
    ["1598-12-10", "大雪", "上元", 4, true],
    ["1598-12-15", "大雪", "中元", 7, true],
    ["1598-12-20", "大雪", "下元", 1, true],
    ["1598-12-24", "大雪", "下元", 1, true],
    ["1598-12-25", "冬至", "上元", 1, false],
  ];
  assert.deepEqual(expected.map(([date]) => {
    const { usedTerm, yuan, ju, leap } = dingJu(date, "12:00", { method: "置闰" });
    return [date, usedTerm, yuan, ju, leap];
  }), expected);
  assert.equal(dingJu("1598-12-24", "12:00").usedTerm, "冬至");
});

test("晚子时跨术数日界，交节仍按原时刻比较到秒", () => {
  const before = qimenPan({ date: "2026-12-21", time: "23:00" });
  assert.equal(before.judgeDate, "2026-12-22");
  assert.equal(before.term.name, "大雪");
  assert.equal(before.dun, "阴遁");
  assert.equal(qimenPan({ date: "2026-12-22", time: "04:50" }).term.name, "大雪");
  assert.equal(qimenPan({ date: "2026-12-22", time: "04:50:13" }).term.name, "大雪");
  const at = qimenPan({ date: "2026-12-22", time: "04:50:14" });
  assert.equal(at.term.name, "冬至");
  assert.equal(at.dun, "阳遁");
  assert.equal(qimenPan({ date: "2026-02-04", time: "9:05" }).time, "09:05");
  assert.throws(() => qimenPan({ date: "2026-02-04", time: "09:60" }), RangeError);
});

test("晚子时按次日（奇门通行做法）", () => {
  const late = qimenPan({ date: "2026-02-10", time: "23:30" });
  assert.equal(late.lateZiHour, true);
  assert.equal(late.judgeDate, "2026-02-11");
  assert.equal(late.dayGZ, "丙辰");
  const same = qimenPan({ date: "2026-02-10", time: "23:30" }, { lateZiHour: "same" });
  assert.equal(same.judgeDate, "2026-02-10");
});

test("结果页同构输出：9 格且字段齐全", () => {
  const board = toRendererBoard(qimenPan({ date: "2026-02-10", time: "12:00" }));
  assert.equal(board.length, 9);
  assert.deepEqual(board.map((c) => c.gong), ["巽", "离", "坤", "震", "中", "兑", "艮", "坎", "乾"]);
  assert.equal(board[3].star.name, "天芮、天禽");
  assert.deepEqual(board[3].tian_pan.map((stem) => stem.name), ["丁", "戊"]);
  assert.deepEqual(board[4].tian_pan, []);
  for (const cell of board) {
    assert.deepEqual(Object.keys(cell), [
      "men", "num", "gong", "kong", "shen", "star", "di_pan", "men_po", "ji_xing", "xing_mu", "yin_gan", "tian_pan", "labels",
    ]);
  }
});
