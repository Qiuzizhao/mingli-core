import { ZHI } from "../calendar/constants.js";

/**
 * 神煞（表驱动，只收录各流派定义一致的部分）。
 *
 * 说明：神煞在命理界流派差异较大，本表采用最常见的一种取法，并以 source 标注
 * 是按"年支"还是"日支"起的，便于使用者核对与自己所用流派是否一致。
 */

/** 天乙贵人（甲戊庚牛羊 / 乙己鼠猴乡 / 丙丁猪鸡位 / 壬癸兔蛇藏 / 辛逢虎马） */
const TIAN_YI = {
  甲: ["丑", "未"], 戊: ["丑", "未"], 庚: ["丑", "未"],
  乙: ["子", "申"], 己: ["子", "申"],
  丙: ["亥", "酉"], 丁: ["亥", "酉"],
  壬: ["卯", "巳"], 癸: ["卯", "巳"],
  辛: ["午", "寅"],
};

/** 文昌贵人 */
const WEN_CHANG = {
  甲: "巳", 乙: "午", 丙: "申", 丁: "酉", 戊: "申",
  己: "酉", 庚: "亥", 辛: "子", 壬: "寅", 癸: "卯",
};

/** 禄神（临官位） */
const LU_SHEN = {
  甲: "寅", 乙: "卯", 丙: "巳", 丁: "午", 戊: "巳",
  己: "午", 庚: "申", 辛: "酉", 壬: "亥", 癸: "子",
};

/** 羊刃（阳干帝旺、阴干冠带以外的对宫取法） */
const YANG_REN = {
  甲: "卯", 乙: "寅", 丙: "午", 丁: "巳", 戊: "午",
  己: "巳", 庚: "酉", 辛: "申", 壬: "子", 癸: "亥",
};

/** 三合局 → 桃花 / 驿马 / 华盖 / 将星 */
const TRIAD = {
  申: "shen", 子: "shen", 辰: "shen",
  寅: "yin", 午: "yin", 戌: "yin",
  巳: "si", 酉: "si", 丑: "si",
  亥: "hai", 卯: "hai", 未: "hai",
};

const TAO_HUA = { shen: "酉", yin: "卯", si: "午", hai: "子" };
const YI_MA = { shen: "寅", yin: "申", si: "亥", hai: "巳" };
const HUA_GAI = { shen: "辰", yin: "戌", si: "丑", hai: "未" };
const JIANG_XING = { shen: "子", yin: "午", si: "酉", hai: "卯" };

const byYearOrDay = (zhi, table) => (table[TRIAD[zhi]] ? [table[TRIAD[zhi]]] : []);

/**
 * 排神煞。
 * @param {object} chart baziChart 结果
 * @returns {Array<{name:string, source:string, zhi:string[], hits:string[]}>}
 *          hits 为命中的柱名（年柱/月柱/日柱/时柱）
 */
export function shenShaOf(chart) {
  const dayGan = chart.dayMaster.gan;
  const yearZhi = chart.columns[0].zhi;
  const dayZhi = chart.columns[2].zhi;
  const pillars = chart.columns;
  const hitsOf = (zhiList) =>
    pillars.filter((p) => zhiList.includes(p.zhi)).map((p) => p.name);

  const entries = [];
  const push = (name, source, zhi) => {
    const list = Array.isArray(zhi) ? zhi : [zhi];
    if (!list.length || !list[0]) return;
    entries.push({ name, source, zhi: list, hits: hitsOf(list) });
  };

  push("天乙贵人", "日干", TIAN_YI[dayGan] || []);
  push("文昌贵人", "日干", WEN_CHANG[dayGan] || []);
  push("禄神", "日干", LU_SHEN[dayGan] || []);
  push("羊刃", "日干", YANG_REN[dayGan] || []);
  push("桃花", "年支", byYearOrDay(yearZhi, TAO_HUA));
  push("驿马", "年支", byYearOrDay(yearZhi, YI_MA));
  push("华盖", "年支", byYearOrDay(yearZhi, HUA_GAI));
  push("将星", "年支", byYearOrDay(yearZhi, JIANG_XING));
  if (dayZhi !== yearZhi) {
    push("桃花", "日支", byYearOrDay(dayZhi, TAO_HUA));
    push("驿马", "日支", byYearOrDay(dayZhi, YI_MA));
    push("华盖", "日支", byYearOrDay(dayZhi, HUA_GAI));
    push("将星", "日支", byYearOrDay(dayZhi, JIANG_XING));
  }
  // 去重（年支与日支可能给出同一结果）
  const seen = new Set();
  return entries.filter((e) => {
    const key = `${e.name}|${e.source}|${e.zhi.join("")}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** 供外部扩展用的基础表 */
export const SHEN_SHA_TABLES = {
  天乙贵人: TIAN_YI,
  文昌贵人: WEN_CHANG,
  禄神: LU_SHEN,
  羊刃: YANG_REN,
  桃花: TAO_HUA,
  驿马: YI_MA,
  华盖: HUA_GAI,
  将星: JIANG_XING,
  ZHI,
};
