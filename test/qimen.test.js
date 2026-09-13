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
} from "../src/index.js";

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
  assert.deepEqual(pan.kong.zhi, ["申", "酉"]);
  assert.equal(pan.yiMa.zhi, "申");
});

test("结构不变量：九宫元素各出现一次", () => {
  for (const [date, time] of [["2026-02-10", "12:00"], ["1995-08-15", "14:30"], ["2024-06-21", "03:00"], ["2000-01-01", "23:30"]]) {
    const pan = qimenPan({ date, time });
    assert.deepEqual(pan.cells.map((c) => c.earthGan).sort(), [...YI_QI_ORDER].sort(), `${date} 地盘`);
    assert.deepEqual(pan.cells.map((c) => c.skyGan).sort(), [...YI_QI_ORDER].sort(), `${date} 天盘`);
    assert.deepEqual(pan.cells.map((c) => c.star).sort(), Object.values(NUM_STAR).sort(), `${date} 九星`);
    assert.deepEqual(pan.cells.filter((c) => c.door).map((c) => c.door).sort(), Object.values(NUM_DOOR).sort(), `${date} 八门`);
    assert.deepEqual(pan.cells.filter((c) => c.shen).map((c) => c.shen).sort(), [...SHEN8].sort(), `${date} 八神`);
    assert.equal(pan.byNum[5].door, "", "中宫无门");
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
  // 值符星必须落在旬首六仪所在地盘宫，值使门即该宫之门
  const seat = b.cells.find((c) => c.earthGan === b.xunYi);
  assert.equal(seat.num, b.zhiFu.num);
  assert.equal(b.zhiShi.door, b.byNum[b.zhiFu.seat].door);
  assert.throws(() => qimenPanByNumber(10, { date: "2026-02-10", time: "12:00" }), RangeError);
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
  for (const cell of board) {
    assert.deepEqual(Object.keys(cell), [
      "men", "num", "gong", "kong", "shen", "star", "di_pan", "men_po", "ji_xing", "xing_mu", "yin_gan", "tian_pan", "labels",
    ]);
  }
});
