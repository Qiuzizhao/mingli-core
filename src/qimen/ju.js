import { gzDay } from "../calendar/ganzhi.js";
import { lastSolarTermBefore, solarTermsFor, SOLAR_TERMS } from "../calendar/jieqi.js";
import { assertLateZiHour, parseClockTime } from "../utils/validate.js";
import { daysBetween, shiftDate } from "../calendar/civil.js";
export { daysBetween, shiftDate };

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
 *   "置闰" —— 按《遁甲演义》由上元符头连续推局，每节十五日。
 *              芒种或大雪的上元早于本节十个公历日以上时，重排该节三元十五日。
 * 两法均公开天文节气与实际用局节气。chaoshenDays 为符头日减交节日，负数为超神。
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

// 《遁甲演义》万历二十六年以己卯起大雪上元，十五日后甲午重起闰大雪。
// 以公历 1598-11-25 己卯为首个可复算的上元，实际交节采用本库定气历。
const LEAP_EPOCH = "1598-11-25";
const leapCalendar = [{ start: LEAP_EPOCH, name: "大雪", year: 1598, leap: false }];

function leapTermOn(judgeDate) {
  if (judgeDate < LEAP_EPOCH) throw new RangeError(`置闰起局日期须在 ${LEAP_EPOCH} 或之后`);
  let last = leapCalendar.at(-1);
  let nextStart = shiftDate(last.start, 15);
  while (nextStart <= judgeDate) {
    const repeat = !last.leap && (last.name === "芒种" || last.name === "大雪") &&
      daysBetween(last.start, solarTermsFor(last.year)[last.name].date) >= 10;
    const name = repeat ? last.name : SOLAR_TERMS[(termIndex(last.name) + 1) % SOLAR_TERMS.length];
    const year = last.year + (name === "小寒" ? 1 : 0);
    last = { start: nextStart, name, year, leap: repeat };
    leapCalendar.push(last);
    nextStart = shiftDate(last.start, 15);
  }
  let low = 0;
  let high = leapCalendar.length - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (leapCalendar[mid].start <= judgeDate) low = mid;
    else high = mid - 1;
  }
  return leapCalendar[low];
}

/**
 * 定局。
 * @param {string} dateStr YYYY-MM-DD
 * @param {string} [timeStr] HH:mm 或 HH:mm:ss
 * @param {object} [opts]
 * @param {"拆补"|"置闰"} [opts.method] 默认"拆补"
 * @param {number} [opts.ju] 直接指定局数（报数起局用）
 * @param {"阳遁"|"阴遁"} [opts.dun] 直接指定阴阳遁
 * @param {"next"|"same"} [opts.lateZiHour] 23 点后的术数日界，默认取次日
 */
export function dingJu(dateStr, timeStr = "00:00", opts = {}) {
  const lateZiHour = assertLateZiHour(opts.lateZiHour);
  const { method = "拆补" } = opts;
  if (method !== "拆补" && method !== "置闰") throw new RangeError("奇门起局方法应为拆补或置闰");
  const { hour, time } = parseClockTime(timeStr);
  const term = lastSolarTermBefore(dateStr, time);
  if (!term) throw new Error(`无法定位节气: ${dateStr} ${timeStr}`);
  const judgeDate = hour === 23 && lateZiHour === "next" ? shiftDate(dateStr, 1) : dateStr;
  const fu = fuTou(judgeDate);
  const scheduled = method === "置闰" ? leapTermOn(judgeDate) : null;
  const termName = scheduled?.name ?? term.name;
  const termDate = scheduled ? solarTermsFor(scheduled.year)[termName].date : term.date;
  const chaoshenDays = daysBetween(termDate, scheduled?.start ?? fu.date);

  if (opts.ju != null && (!Number.isInteger(opts.ju) || opts.ju < 1 || opts.ju > 9)) {
    throw new RangeError("局数应为 1-9 的整数");
  }
  if (opts.dun != null && opts.dun !== "阳遁" && opts.dun !== "阴遁") {
    throw new RangeError("阴阳遁应为阳遁或阴遁");
  }

  const yang = opts.dun ? opts.dun === "阳遁" : YANG_DUN_TERMS.has(termName);
  const ju = opts.ju ?? JU_TABLE[termName][fu.yuan];

  return {
    date: dateStr,
    judgeDate,
    time,
    term: { name: term.name, date: term.date, time: term.time, index: termIndex(term.name) },
    usedTerm: termName,
    yuan: fu.yuanName,
    yuanIndex: fu.yuan,
    fuTou: fu,
    chaoshenDays,
    relation: chaoshenDays === 0 ? "正授" : chaoshenDays < 0 ? "超神" : "接气",
    leap: scheduled?.leap ?? false,
    method,
    dun: yang ? "阳遁" : "阴遁",
    yang,
    ju,
  };
}
