import { Solar } from "lunar-javascript";
import { GAN, ZHI, ANIMALS, JIAN_CHU, SHA_DIR5, WEEKDAYS } from "./constants.js";
import { gzYear, gzMonth } from "./ganzhi.js";
import { activeLookups } from "../data/store.js";
import { pickSeeded, fnv1a } from "../utils/random.js";
import { assertDateStr } from "../utils/validate.js";

/**
 * 每日日签（每日签到）——确定性引擎的主入口。
 *
 * 每个字段的来源：
 *   solarDate  公历日期 + 星期
 *   lunarDate  农历（月名 + 月 + 日名，如"腊月廿三")
 *   ganzhi     年柱（立春当日换年）/ 月柱（十二节当日换月 + 五虎遁）/ 日柱（60 甲子）
 *   chongSha   冲 = 日支六冲；煞方向 = 日干 % 5 查表（本库取法，与传统三煞不同）
 *   jianChu    建除十二神 = (日支 − 月支 + 12) % 12
 *   luckyColor 主色 = 日干五行色；辅色 = 生我五行色；text/reason 由语料拼装
 *   aura       语料查表："建除|日干"（120 键）
 *   yi / ji    从 "建除|日干" 对应池中**确定性抽取**（同日期同结果，可复现）
 *
 * @param {string} dateStr YYYY-MM-DD
 */
export function getDailyCheckin(dateStr) {
  const { year: y, month: m, day: d } = assertDateStr(dateStr);
  const lookups = activeLookups();

  const solar = Solar.fromYmd(y, m, d);
  const lunar = solar.getLunar();

  const dayGZ = lunar.getDayInGanZhi();
  const yearGZ = gzYear(dateStr);
  const monthGZ = gzMonth(dateStr, yearGZ);

  const dayGan = dayGZ[0];
  const dayGanIndex = GAN.indexOf(dayGan);
  const dayZhiIndex = ZHI.indexOf(dayGZ[1]);
  const monthZhiIndex = ZHI.indexOf(monthGZ[1]);

  const wuXing = lookups.wuxingOfGan[dayGan];
  const jianChu = JIAN_CHU[((dayZhiIndex - monthZhiIndex + 12) % 12)];
  const chongZhiIndex = (dayZhiIndex + 6) % 12;

  const key = `${jianChu}|${dayGan}`;
  const pool = lookups.yiJiPool[key] || { yi: [], ji: [] };
  const seed = fnv1a(dateStr + "|" + key);
  const yi = pickSeeded(pool.yi, 3, seed);
  const ji = pickSeeded(pool.ji, 3, seed ^ 0x9e3779b9);

  const main = lookups.colorMain[wuXing] || [];
  const support = lookups.colorSupport[wuXing] || [];

  return {
    solarDate: `${y}年${m}月${d}日 星期${WEEKDAYS[solar.getWeek()]}`,
    lunarDate: lunar.getMonthInChinese() + "月" + lunar.getDayInChinese(),
    ganzhi: `${yearGZ}年 ${monthGZ}月 ${dayGZ}日`,
    chongSha: `冲${ANIMALS[chongZhiIndex]}煞${SHA_DIR5[dayGanIndex % 5]}`,
    jianChu,
    luckyColor: {
      base: "日干",
      wuxing: wuXing,
      mainColors: main.slice(),
      supportColors: support.slice(),
      reason: `${lookups.shengWo[wuXing]}生${wuXing}`,
      text: `${main.join("、")}，可搭配${support.join("、")}`,
    },
    aura: lookups.aura[key] || "",
    yi,
    ji,
  };
}

/**
 * 用基准数据校验本地结果。
 *
 * 宜忌校验条目数量、唯一性和语料池成员资格（池内子集与顺序不参与比较），
 * 其余字段做严格相等比较。
 *
 * @param {string} dateStr
 * @param {object} expected 基准响应（与 getDailyCheckin 同构）
 */
export function verifyDaily(dateStr, expected) {
  const mine = getDailyCheckin(dateStr);
  const lookups = activeLookups();
  const jianChu = mine.jianChu;
  const dayGan = mine.ganzhi.split(" ")[2][0];
  const pool = lookups.yiJiPool[`${jianChu}|${dayGan}`] || { yi: [], ji: [] };
  const poolYi = new Set(pool.yi);
  const poolJi = new Set(pool.ji);
  const inPool = (items, actual, valid) =>
    Array.isArray(items) && items.length === actual.length && new Set(items).size === items.length &&
    items.every((item) => valid.has(item)) && actual.every((item) => valid.has(item));
  const color = expected.luckyColor;
  const colorEntries = Object.entries(mine.luckyColor);
  const sameColor = color && Object.keys(color).length === colorEntries.length && colorEntries.every(([key, value]) => {
    const other = color[key];
    if (!Array.isArray(value)) return value === other;
    return Array.isArray(other) && value.length === other.length && value.every((item, index) => item === other[index]);
  });

  const checks = {
    solarDate: mine.solarDate === expected.solarDate,
    lunarDate: mine.lunarDate === expected.lunarDate,
    ganzhi: mine.ganzhi === expected.ganzhi,
    chongSha: mine.chongSha === expected.chongSha,
    jianChu: mine.jianChu === expected.jianChu,
    luckyColor: Boolean(sameColor),
    aura: mine.aura === expected.aura,
    yiInPool: inPool(expected.yi, mine.yi, poolYi),
    jiInPool: inPool(expected.ji, mine.ji, poolJi),
  };
  checks.all = Object.values(checks).every(Boolean);
  return checks;
}
