import { gzDay } from "../calendar/ganzhi.js";
import { lastSolarTermBefore, SOLAR_TERMS } from "../calendar/jieqi.js";

/**
 * 奇门遁甲定局（时家奇门）。
 *
 * 三个要素：
 *   1. **节气**：以交节时刻为界，取最近的一个节气（含中气，24 节气全部参与）；
 *   2. **三元**：由"符头"（最近的一个甲日或己日）的地支决定 ——
 *      子午卯酉上元、寅申巳亥中元、辰戌丑未下元；
 *   3. **阴阳遁**：冬至到芒种用阳遁，夏至到大雪用阴遁。
 *
 * 局数取自通行的"二十四节气三元局数表"（口诀：冬至一七四、小寒二八五、大寒三九六、
 * 立春八五二、雨水九六三、惊蛰一七四、春分三九六、清明四一七、谷雨五二八、立夏四一七、
 * 小满五二八、芒种六三九；阴遁起夏至九三六，逆行对称）。
 *
 * 关于"超接置闰"：符头与节气不能整除，会出现
 *   符头早于节气（**超神**）、晚于节气（**接气**）、正好同日（**正授**）三种情况。
 * 本库实现两种通行处理法，由 opts.method 指定：
 *   "拆补"（默认）——以节气为界，交节即换节气，元按符头就近判定，不做额外调整；
 *   "置闰"        —— 当超神达到 9 天及以上时置闰（借用上一个节气的局数），
 *                    古法将闰元置于芒种、大雪之后。
 * 两种方法在多数日期给出相同结果，只在超神接近/超过 9 天时不同；返回值里带
 * `chaoshenDays`（超神天数，负数为超神）便于自行核对所在流派。
 */

/** 二十四节气三元局数表：[上元, 中元, 下元] */
export const JU_TABLE = {
  // 阳遁（冬至 → 芒种）
  冬至: [1, 7, 4],
  小寒: [2, 8, 5],
  大寒: [3, 9, 6],
  立春: [8, 5, 2],
  雨水: [9, 6, 3],
  惊蛰: [1, 7, 4],
  春分: [3, 9, 6],
  清明: [4, 1, 7],
  谷雨: [5, 2, 8],
  立夏: [4, 1, 7],
  小满: [5, 2, 8],
  芒种: [6, 3, 9],
  // 阴遁（夏至 → 大雪）
  夏至: [9, 3, 6],
  小暑: [8, 2, 5],
  大暑: [7, 1, 4],
  立秋: [2, 5, 8],
  处暑: [1, 4, 7],
  白露: [9, 3, 6],
  秋分: [7, 1, 4],
  寒露: [6, 9, 3],
  霜降: [5, 8, 2],
  立冬: [6, 9, 3],
  小雪: [5, 8, 2],
  大雪: [4, 7, 1],
};

/** 阳遁节气（冬至起、芒种止） */
export const YANG_DUN_TERMS = new Set([
  "冬至", "小寒", "大寒", "立春", "雨水", "惊蛰",
  "春分", "清明", "谷雨", "立夏", "小满", "芒种",
]);

/** 三元名 */
export const YUAN_NAMES = ["上元", "中元", "下元"];

/** 符头地支 → 三元 */
const YUAN_BY_ZHI = {
  子: 0, 午: 0, 卯: 0, 酉: 0,
  寅: 1, 申: 1, 巳: 1, 亥: 1,
  辰: 2, 戌: 2, 丑: 2, 未: 2,
};

const MS_DAY = 86400000;

/** 日期加减天数（纯公历） */
export function shiftDate(dateStr, days) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export const daysBetween = (a, b) =>
  Math.round((Date.UTC(...b.split("-").map((v, i) => (i === 1 ? Number(v) - 1 : Number(v)))) -
    Date.UTC(...a.split("-").map((v, i) => (i === 1 ? Number(v) - 1 : Number(v))))) / MS_DAY);

/**
 * 符头：往前找最近的一个"甲日或己日"（含当日）。
 * 六十甲子以 5 天一候、甲己为符头，符头决定三元。
 */
export function fuTou(dateStr) {
  for (let i = 0; i <= 9; i++) {
    const date = i === 0 ? dateStr : shiftDate(dateStr, -i);
    const gz = gzDay(date);
    if (gz[0] === "甲" || gz[0] === "己") {
      return { gz, date, yuan: YUAN_BY_ZHI[gz[1]], yuanName: YUAN_NAMES[YUAN_BY_ZHI[gz[1]]], daysBefore: i };
    }
  }
  throw new Error(`无法定位符头: ${dateStr}`);
}

/** 节气在 24 节气序列中的位置（奇门阴阳遁与置闰判断用） */
export const termIndex = (name) => SOLAR_TERMS.indexOf(name);

/**
 * 定局。
 * @param {string} dateStr YYYY-MM-DD
 * @param {string} [timeStr] HH:mm（交节时刻判界用）
 * @param {object} [opts]
 * @param {"拆补"|"置闰"} [opts.method] 默认"拆补"
 * @param {number} [opts.ju] 直接指定局数（报数起局用）
 * @param {"阳遁"|"阴遁"} [opts.dun] 直接指定阴阳遁
 */
export function dingJu(dateStr, timeStr = "00:00", opts = {}) {
  const term = lastSolarTermBefore(dateStr, timeStr);
  if (!term) throw new Error(`无法定位节气: ${dateStr} ${timeStr}`);
  const fu = fuTou(dateStr);
  const chaoshenDays = daysBetween(term.date, fu.date); // 负数 = 超神（符头先到）
  const method = opts.method === "置闰" ? "置闰" : "拆补";

  let termName = term.name;
  let leap = false;
  if (method === "置闰" && chaoshenDays <= -9) {
    // 置闰：超神满九天，借上一节气的局数（古法闰元置于芒种、大雪之后）
    const i = termIndex(term.name);
    termName = SOLAR_TERMS[(i - 1 + 24) % 24];
    leap = true;
  }

  const yang = opts.dun ? opts.dun === "阳遁" : YANG_DUN_TERMS.has(termName);
  const ju = opts.ju ?? JU_TABLE[termName][fu.yuan];

  return {
    date: dateStr,
    time: timeStr,
    term: { name: term.name, date: term.date, time: term.time, index: termIndex(term.name) },
    usedTerm: termName,
    yuan: fu.yuanName,
    yuanIndex: fu.yuan,
    fuTou: fu,
    chaoshenDays,
    relation: chaoshenDays === 0 ? "正授" : chaoshenDays < 0 ? "超神" : "接气",
    leap,
    method,
    dun: yang ? "阳遁" : "阴遁",
    yang,
    ju,
  };
}
