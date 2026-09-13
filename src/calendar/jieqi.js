import { Solar } from "lunar-javascript";
import { JIE_TO_ZHI, PINYIN_JIE } from "./constants.js";

/**
 * 节气日期表（**日期级**）。
 *
 * 为什么不用 lunar-javascript 的现成接口：
 *   lunar 的 getYearInGanZhiExact / getMonthInGanZhiExact 是**时刻级**换柱，
 *   而命理产品的算法是**节令当日即换柱**（立春当天出生即算新年柱）。
 *   因此这里只取节气"日期"，忽略交节时刻。
 *
 * 实现要点：
 *   - getJieQiTable() 同时返回中文键与拼音键，且两套日期可能不一致 → 取并集；
 *   - 用 1/1、6/30、12/31 三个探针日期取表，合并后只保留落在本年的日期；
 *   - 结果按年缓存，避免重复计算。
 */

const jieCache = new Map(); // "yyyy" -> { 节名: ["YYYY-MM-DD", ...] }

/** 二十四节气名（按公历年内出现顺序，从立春起） */
export const SOLAR_TERMS = [
  "立春", "雨水", "惊蛰", "春分", "清明", "谷雨",
  "立夏", "小满", "芒种", "夏至", "小暑", "大暑",
  "立秋", "处暑", "白露", "秋分", "寒露", "霜降",
  "立冬", "小雪", "大雪", "冬至", "小寒", "大寒",
];

const TERM_SET = new Set(SOLAR_TERMS);
const termsCache = new Map();

/** 取 year 年的全部"节"日期（按节名分组、升序、去重） */
export function jieDatesFor(year) {
  const key = String(year);
  if (jieCache.has(key)) return jieCache.get(key);

  const out = {};
  for (const probe of [`${key}-01-01`, `${key}-06-30`, `${key}-12-31`]) {
    const [y, m, d] = probe.split("-").map(Number);
    const table = Solar.fromYmd(y, m, d).getLunar().getJieQiTable();
    for (const [name, solar] of Object.entries(table)) {
      const cn = PINYIN_JIE[name] || name;
      if (!JIE_TO_ZHI[cn]) continue;
      const sd = solar.toYmd();
      if (sd.startsWith(key)) (out[cn] ||= new Set()).add(sd);
    }
  }

  const res = {};
  for (const [name, set] of Object.entries(out)) res[name] = [...set].sort();
  jieCache.set(key, res);
  return res;
}

/** 清空节气缓存（长驻进程跨年后可选调用；不影响计算结果） */
export function clearJieQiCache() {
  jieCache.clear();
  termsCache.clear();
}

/**
 * 二十四节气（含中气）的**精确交节时刻**。
 *
 * 与 jieDatesFor 的区别：那个只取十二"节"且精确到日（换柱用），
 * 这个取全部 24 节气并带时分（奇门定局、起运折算用）。
 *
 * @returns {Record<string, {y:number,m:number,d:number,hour:number,minute:number,date:string,time:string}>}
 */
export function solarTermsFor(year) {
  const key = String(year);
  if (termsCache.has(key)) return termsCache.get(key);

  const out = {};
  // lunar 的节气表按"农历年"给出（中文键为本周期的 24 节气，拼音键为下一周期的前 7 个），
  // 因此要把相邻农历年的表并起来、再按公历年过滤，才能拿到完整 24 节气。
  const probes = [
    `${key}-01-01`, `${key}-05-01`, `${key}-09-01`, `${key}-12-31`,
    `${year + 1}-02-15`, `${year + 1}-08-01`,
  ];
  for (const probe of probes) {
    const [y, m, d] = probe.split("-").map(Number);
    const table = Solar.fromYmd(y, m, d).getLunar().getJieQiTable();
    for (const [name, solar] of Object.entries(table)) {
      const cn = PINYIN_JIE[name] || name;
      if (!TERM_SET.has(cn)) continue;
      if (solar.getYear() !== year) continue;
      out[cn] = {
        y: solar.getYear(),
        m: solar.getMonth(),
        d: solar.getDay(),
        hour: solar.getHour(),
        minute: solar.getMinute(),
        date: solar.toYmd(),
        time: solar.toYmdHms(),
      };
    }
  }
  termsCache.set(key, out);
  return out;
}

/**
 * 取"距离指定时刻最近的、不晚于该时刻的节气"（含中气，用于奇门定局）。
 * @param {string} dateStr YYYY-MM-DD
 * @param {string} [timeStr] HH:mm
 */
export function lastSolarTermBefore(dateStr, timeStr = "00:00") {
  const year = Number(dateStr.slice(0, 4));
  const stamp = `${dateStr} ${timeStr}`;
  let best = null;
  for (let y = year - 1; y <= year + 1; y++) {
    for (const [name, t] of Object.entries(solarTermsFor(y))) {
      const s = `${t.date} ${String(t.hour).padStart(2, "0")}:${String(t.minute).padStart(2, "0")}`;
      if (s <= stamp && (!best || s > best.stamp)) best = { name, ...t, stamp: s };
    }
  }
  return best;
}

/**
 * 取"距离 dateStr 最近的、不晚于该日的节"名称。
 * 会同时查看前一年与本年的节日期，因此 1 月初的日期也能正确落在子月/丑月。
 * @returns {{ name: string, date: string }}
 */
export function lastJieBefore(dateStr) {
  const year = Number(dateStr.slice(0, 4));
  let best = "";
  let bestDate = "";
  for (let y = year - 1; y <= year; y++) {
    for (const [name, dates] of Object.entries(jieDatesFor(y))) {
      for (const sd of dates) {
        if (sd <= dateStr && sd > bestDate) {
          bestDate = sd;
          best = name;
        }
      }
    }
  }
  return { name: best, date: bestDate };
}
