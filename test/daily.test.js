import test from "node:test";
import assert from "node:assert/strict";
import { getDailyCheckin, verifyDaily, getLookups } from "../src/index.js";

/**
 * 基准样本取自线上真实输出（2026-02-08 ~ 02-11 四天），
 * 因此这些断言是"对照真实线上结果"，而不是"对照上一次跑出来的结果"。
 */
const SITE_SAMPLES = {
  "2026-02-08": { ganzhi: "丙午年 庚寅月 癸丑日", chongSha: "冲羊煞南", jianChu: "闭", wuxing: "水" },
  "2026-02-09": { ganzhi: "丙午年 庚寅月 甲寅日", chongSha: "冲猴煞东", jianChu: "建", wuxing: "木" },
  "2026-02-10": {
    ganzhi: "丙午年 庚寅月 乙卯日",
    chongSha: "冲鸡煞北",
    jianChu: "除",
    wuxing: "木",
    aura: "破除、清理、去旧迎新、容易冲突",
  },
  "2026-02-11": { ganzhi: "丙午年 庚寅月 丙辰日", chongSha: "冲狗煞西", jianChu: "满", wuxing: "火" },
};

test("日签：与真实抓取样本逐字段一致", () => {
  for (const [date, expected] of Object.entries(SITE_SAMPLES)) {
    const r = getDailyCheckin(date);
    assert.equal(r.ganzhi, expected.ganzhi, `${date} 干支`);
    assert.equal(r.chongSha, expected.chongSha, `${date} 冲煞`);
    assert.equal(r.jianChu, expected.jianChu, `${date} 建除`);
    assert.equal(r.luckyColor.wuxing, expected.wuxing, `${date} 日干五行`);
    if (expected.aura) assert.equal(r.aura, expected.aura, `${date} 气场`);
  }
});

test("年柱：立春当日换年（日期级，不是时刻级）", () => {
  assert.equal(getDailyCheckin("2026-02-03").ganzhi, "乙巳年 己丑月 戊申日");
  assert.equal(getDailyCheckin("2026-02-04").ganzhi, "丙午年 庚寅月 己酉日");
});

test("月柱：十二节当日换月", () => {
  assert.equal(getDailyCheckin("2026-03-04").ganzhi.split(" ")[1], "庚寅月");
  assert.equal(getDailyCheckin("2026-03-05").ganzhi.split(" ")[1], "辛卯月"); // 惊蛰当日
});

test("幸运色：主色取日干五行色，辅色取生我五行色", () => {
  const r = getDailyCheckin("2026-02-10"); // 乙卯日，日干乙木
  assert.deepEqual(r.luckyColor.mainColors, ["青色", "绿色"]);
  assert.deepEqual(r.luckyColor.supportColors, ["黑色", "蓝色"]);
  assert.equal(r.luckyColor.reason, "水生木");
  assert.equal(r.luckyColor.text, "青色、绿色，可搭配黑色、蓝色");
});

test("宜忌：确定性抽取，且始终落在语料池内", () => {
  const a = getDailyCheckin("2026-02-10");
  const b = getDailyCheckin("2026-02-10");
  assert.deepEqual(a.yi, b.yi, "同日期同结果（可复现）");
  assert.deepEqual(a.ji, b.ji);
  assert.equal(a.yi.length, 3);
  assert.equal(a.ji.length, 3);
  assert.equal(new Set(a.yi).size, 3, "不重复");

  const pool = getLookups().yiJiPool[`${a.jianChu}|乙`];
  for (const x of a.yi) assert.ok(pool.yi.includes(x), `${x} 应在宜池中`);
  for (const x of a.ji) assert.ok(pool.ji.includes(x), `${x} 应在忌池中`);

  assert.notDeepEqual(getDailyCheckin("2026-02-09").yi, a.yi, "不同建除/日干应给出不同子集");
});

test("verifyDaily：结构等价即可通过（宜忌顺序不可复现）", () => {
  const mine = getDailyCheckin("2026-02-10");
  const siteLike = { ...mine, yi: [...mine.yi].reverse(), ji: [...mine.ji].reverse() };
  const checks = verifyDaily("2026-02-10", siteLike);
  assert.equal(checks.all, true);
  assert.equal(checks.yiInPool, true);
  const reordered = Object.fromEntries(Object.entries(mine.luckyColor).reverse());
  assert.equal(verifyDaily("2026-02-10", { ...mine, luckyColor: reordered }).all, true);
  assert.equal(verifyDaily("2026-02-10", { ...mine, luckyColor: { ...reordered, mainColors: [] } }).luckyColor, false);

  const broken = verifyDaily("2026-02-10", { ...mine, ganzhi: "丙午年 庚寅月 甲子日" });
  assert.equal(broken.ganzhi, false);
  assert.equal(broken.all, false);
  assert.equal(verifyDaily("2026-02-10", { ...mine, yi: [] }).yiInPool, false);
  assert.equal(verifyDaily("2026-02-10", { ...mine, ji: undefined }).jiInPool, false);
  assert.equal(verifyDaily("2026-02-10", { ...mine, yi: [mine.yi[0], mine.yi[0], mine.yi[2]] }).yiInPool, false);
});

test("输入校验：非法日期立即报错", () => {
  assert.throws(() => getDailyCheckin("2026-2-10"), TypeError);
  assert.throws(() => getDailyCheckin("2026-02-30"), RangeError);
  assert.throws(() => getDailyCheckin(undefined), TypeError);
});
