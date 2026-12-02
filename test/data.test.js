import test from "node:test";
import assert from "node:assert/strict";
import {
  getLookups,
  setLookups,
  resetLookups,
  getDailyCheckin,
  pickSeeded,
  fnv1a,
  mulberry32,
  builtinLookups,
} from "../src/index.js";

test("配置输入、读取快照和日签色组相互隔离，无效配置保留旧值", () => {
  const date = "2026-02-10";
  const original = getDailyCheckin(date);
  try {
    const setup = getLookups();
    setup.aura["除|乙"] = "更换成功";
    const saved = setLookups(setup);
    setup.aura["除|乙"] = "输入端修改";
    saved.aura["除|乙"] = "返回值修改";
    getLookups().aura["除|乙"] = "读取端修改";
    const daily = getDailyCheckin(date);
    daily.luckyColor.mainColors[0] = "外部修改";
    daily.luckyColor.supportColors.length = 0;
    assert.equal(getDailyCheckin(date).aura, "更换成功");
    assert.deepEqual(getDailyCheckin(date).luckyColor, original.luckyColor);
    assert.throws(() => setLookups({}), TypeError);
    assert.throws(() => setLookups({ ...getLookups(), yiJiPool: { "除|乙": { yi: ["a", "a"], ji: [] } } }), TypeError);
    assert.equal(getDailyCheckin(date).aura, "更换成功");
    assert.throws(() => { builtinLookups.aura["除|乙"] = "修改内置数据"; }, TypeError);
  } finally {
    resetLookups();
  }
  assert.deepEqual(getDailyCheckin(date), original);
});

test("语料可整包替换（换写成自有话术）", () => {
  const original = getLookups();
  try {
    setLookups({
      ...original,
      aura: { "除|乙": "自有话术：今日宜清理与收尾" },
    });
    assert.equal(getDailyCheckin("2026-02-10").aura, "自有话术：今日宜清理与收尾");
  } finally {
    resetLookups();
  }
  assert.equal(getDailyCheckin("2026-02-10").aura, original.aura["除|乙"]);
  assert.throws(() => setLookups(null), TypeError);
});

test("内置语料规模：气场/宜忌各 120 键（建除 12 × 日干 10）", () => {
  const lookups = getLookups();
  assert.equal(Object.keys(lookups.aura).length, 120);
  assert.equal(Object.keys(lookups.yiJiPool).length, 120);
  // 实测池子大小：宜池 7-10 项、忌池 5-8 项
  // （文档里写的"7-10 项"只对宜池成立，忌池下限实际是 5）
  for (const pool of Object.values(lookups.yiJiPool)) {
    assert.ok(pool.yi.length >= 7 && pool.yi.length <= 10, `宜池大小异常: ${pool.yi.length}`);
    assert.ok(pool.ji.length >= 5 && pool.ji.length <= 8, `忌池大小异常: ${pool.ji.length}`);
  }
});

test("确定性随机：同种子同结果，不同种子不同序", () => {
  const list = ["a", "b", "c", "d", "e", "f", "g", "h"];
  assert.deepEqual(pickSeeded(list, 3, 12345), pickSeeded(list, 3, 12345));
  assert.notDeepEqual(pickSeeded(list, 3, 12345), pickSeeded(list, 3, 54321));
  assert.equal(new Set(pickSeeded(list, 3, 7)).size, 3);
  assert.equal(fnv1a("2026-02-10|除|乙"), fnv1a("2026-02-10|除|乙"));

  const rnd = mulberry32(42);
  const values = [rnd(), rnd(), rnd()];
  const again = mulberry32(42);
  assert.deepEqual(values, [again(), again(), again()]);
  for (const v of values) assert.ok(v >= 0 && v < 1);
});
