import { Solar } from "lunar-javascript";
import { GAN, ZHI } from "../calendar/constants.js";
import { hourZhiIndex } from "../calendar/ganzhi.js";
import { assertDateStr, parseTime } from "../utils/validate.js";
import { civilDateUtc, MILLIS_PER_DAY } from "../calendar/civil.js";
import { jiaZiIndex, shiftGanZhi } from "./jiazi.js";
import { naYin } from "./nayin.js";
import { xunShou, xunKong, xunKongText } from "./xun.js";
import { diShi } from "./changsheng.js";

/**
 * 大运 / 流年 / 起运。
 *
 * 规则（子平法主流）：
 *   1. 顺逆：阳年干男、阴年干女 → 顺行；阴年干男、阳年干女 → 逆行。
 *      （"阳年"以立春为界的年干阴阳为准）
 *   2. 起运：顺行数到**下一个节**，逆行数到**上一个节**；
 *      3 日折 1 年、1 日折 4 个月、1 时辰（2 小时）折 10 日。
 *   3. 大运干支：自**月柱**起，按顺/逆每步进一位，每步管十年。
 *   4. 流年：以立春为界逐年推六十甲子。
 *
 * sect=1（默认）用"天数 + 时辰数"的经典折算；sect=2 用"分钟数"精确折算
 * （后者把 3 日 = 1 年精算到分钟，避免时辰取整误差）。
 */

/** 归一化性别：male/female/男/女/1/0 */
export function normalizeSex(sex) {
  const s = String(sex ?? "").trim().toLowerCase();
  if (["male", "m", "男", "1", "boy"].includes(s)) return "male";
  if (["female", "f", "女", "0", "girl"].includes(s)) return "female";
  return "";
}

const timeZhiIndexOf = (hour) => (hour === 23 ? 11 : hourZhiIndex(hour));

const daysBetween = (aYmd, bYmd) =>
  (civilDateUtc(bYmd.y, bYmd.m, bYmd.d) - civilDateUtc(aYmd.y, aYmd.m, aYmd.d)) / MILLIS_PER_DAY;

/** 日历加法：先加年、再加月、最后加日（与常见历法库一致） */
export function addYMD({ y, m, d }, addYears, addMonths, addDays) {
  let year = y + addYears;
  let month = m - 1 + addMonths;
  year += Math.floor(month / 12);
  month = ((month % 12) + 12) % 12;
  const dt = civilDateUtc(year, month + 1, d);
  dt.setUTCDate(dt.getUTCDate() + addDays);
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

/**
 * 取某个出生时刻前后的"节"（十二节，非中气）——用于起运折算计时。
 * @returns {{prev:{name:string,date:string,y:number,m:number,d:number,hour:number}, next:{...}}}
 */
export function adjacentJie(dateStr, timeStr) {
  const date = assertDateStr(dateStr);
  const { hour, minute } = parseTime(timeStr);
  return adjacentJieAt(date, hour, minute);
}

function adjacentJieAt({ year, month, day }, hour, minute) {
  const lunar = Solar.fromYmdHms(year, month, day, hour, minute, 0).getLunar();
  const wrap = (jie) => {
    const s = jie.getSolar();
    return { name: jie.getName(), date: s.toYmd(), y: s.getYear(), m: s.getMonth(), d: s.getDay(), hour: s.getHour(), minute: s.getMinute() };
  };
  return { prev: wrap(lunar.getPrevJie()), next: wrap(lunar.getNextJie()) };
}

/**
 * 起运：算出起运的"年 / 月 / 日"以及交运公历日期。
 * @returns {{forward:boolean, year:number, month:number, day:number, hour:number, startSolar:string, sect:number}}
 */
export function qiYun(dateStr, timeStr, forward, sect = 1) {
  if (typeof forward !== "boolean") throw new TypeError("起运顺逆须为布尔值");
  if (sect !== 1 && sect !== 2) throw new RangeError("起运折算法应为 1 或 2");
  const date = assertDateStr(dateStr);
  const { year: y, month: m, day: d } = date;
  const { hour: h, minute: mi } = parseTime(timeStr);
  const birth = { y, m, d, hour: h, minute: mi };
  const { prev, next } = adjacentJieAt(date, h, mi);

  const start = forward ? birth : prev;
  const end = forward ? next : birth;

  let year;
  let month;
  let day;
  let hour = 0;

  if (sect === 2) {
    // 精确到分钟：3 日 = 1 年 → 4320 分钟 = 1 年
    const startMs = civilDateUtc(start.y, start.m, start.d, start.hour, start.minute);
    const endMs = civilDateUtc(end.y, end.m, end.d, end.hour, end.minute);
    let minutes = Math.round((endMs - startMs) / 60000);
    year = Math.floor(minutes / 4320);
    minutes -= year * 4320;
    month = Math.floor(minutes / 360);
    minutes -= month * 360;
    day = Math.floor(minutes / 12);
    hour = (minutes % 12) * 2;
  } else {
    // 经典折算：日数 × 4 月 + 时辰数 × 10 日
    const endZhi = timeZhiIndexOf(end.hour ?? 12);
    const startZhi = timeZhiIndexOf(start.hour ?? 12);
    let hourDiff = endZhi - startZhi;
    let dayDiff = daysBetween(start, end);
    if (hourDiff < 0) {
      hourDiff += 12;
      dayDiff -= 1;
    }
    const monthDiff = Math.floor((hourDiff * 10) / 30);
    month = dayDiff * 4 + monthDiff;
    day = hourDiff * 10 - monthDiff * 30;
    year = Math.floor(month / 12);
    month -= year * 12;
  }

  const startSolar = Solar.fromYmdHms(y, m, d, h, mi, 0)
    .nextYear(year).nextMonth(month).next(day).nextHour(hour).toYmd();
  return { forward, year, month, day, hour, startSolar, sect };
}

/**
 * 大运 / 流年全盘。
 *
 * @param {object} chart baziChart 结果
 * @param {object} [opts]
 * @param {string} [opts.sex] 性别（缺省取 chart.input.sex）
 * @param {1|2} [opts.sect] 起运折算法
 * @param {number} [opts.daYunCount] 大运步数（默认 10 步 = 100 年）
 * @param {number} [opts.liuNianPerDaYun] 每步大运列出的流年数（默认 10）
 * @param {number} [opts.untilYear] 只返回 cover 到该年的流年（可选，用于精简输出）
 */
export function baziYun(chart, opts = {}) {
  const sex = normalizeSex(opts.sex ?? chart.input.sex);
  if (!sex) throw new TypeError("大运需要性别：请传入 sex: 'male' | 'female'");
  const { sect = 1 } = opts;
  const daYunCount = opts.daYunCount ?? 10;
  const liuNianPerDaYun = opts.liuNianPerDaYun ?? 10;
  if (!Number.isSafeInteger(daYunCount) || daYunCount < 0) throw new RangeError("大运步数须为非负整数");
  if (!Number.isSafeInteger(liuNianPerDaYun) || liuNianPerDaYun < 0) throw new RangeError("每步流年数须为非负整数");

  const yearGan = chart.pillars.yearGZ[0];
  const yangYear = GAN.indexOf(yearGan) % 2 === 0;
  const male = sex === "male";
  const forward = (yangYear && male) || (!yangYear && !male);

  const start = qiYun(chart.input.date, chart.input.time, forward, sect);
  const birthYear = Number(chart.input.date.slice(0, 4));
  const [startYear, startMonth, startDay] = start.startSolar.split("-").map(Number);
  if (startYear + 10 * daYunCount > 9999) throw new RangeError("大运日期超出四位公历年份范围");
  const solarStart = Solar.fromYmd(startYear, startMonth, startDay);
  const dayGan = chart.dayMaster.gan;

  const daYun = [];
  for (let i = 0; i <= daYunCount; i++) {
    const isPre = i === 0; // 起运前的"小运"段：不排大运干支
    const ganZhi = isPre ? "" : shiftGanZhi(chart.pillars.monthGZ, forward ? i : -i);
    const sYear = isPre ? birthYear : startYear + (i - 1) * 10;
    const eYear = isPre ? startYear - 1 : sYear + 9;
    const liuNian = [];
    for (let k = 0; k < liuNianPerDaYun && sYear + k <= eYear; k++) {
      const yy = sYear + k;
      if (opts.untilYear && yy > opts.untilYear) break;
      liuNian.push({
        year: yy,
        age: yy - birthYear + 1,
        ganZhi: jiaZiIndexOfYear(yy),
      });
    }
    daYun.push({
      index: i,
      ganZhi,
      naYin: ganZhi ? naYin(ganZhi) : "",
      xun: ganZhi ? xunShou(ganZhi) : "",
      xunKong: ganZhi ? xunKong(ganZhi) : [],
      xunKongText: ganZhi ? xunKongText(ganZhi) : "",
      diShi: ganZhi ? diShi(dayGan, ganZhi[1]) : "",
      startYear: sYear,
      endYear: eYear,
      startDate: isPre ? chart.input.date : solarStart.nextYear((i - 1) * 10).toYmd(),
      endDate: solarStart.nextYear(i * 10).next(-1).toYmd(),
      startAge: sYear - birthYear + 1,
      endAge: eYear - birthYear + 1,
      liuNian,
    });
  }

  return {
    sex,
    forward,
    sect,
    qiYun: start,
    startSolar: start.startSolar,
    startAgeText: `${start.year}年${start.month}个月${start.day}天${start.hour ? `${start.hour}小时` : ""}`,
    daYun,
  };
}

/** 某公历年对应的年柱（以立春为界） */
function jiaZiIndexOfYear(year) {
  const GAN_ = GAN;
  const ZHI_ = ZHI;
  const i = (((year - 4) % 60) + 60) % 60;
  return GAN_[i % 10] + ZHI_[i % 12];
}

/** 取指定公历年所在的大运（用于报告"当前大运"） */
export function daYunOfYear(yun, year) {
  return yun.daYun.find((d) => year >= d.startYear && year <= d.endYear) || null;
}

/** 按公历日查运，交运当日归入新运。 */
export function daYunOfDate(yun, date) {
  const { year } = assertDateStr(date);
  const [y, m, d] = yun.startSolar.split("-").map(Number);
  const start = Solar.fromYmd(y, m, d);
  return yun.daYun.find((item) => {
    const from = item.startDate ?? (item.index === 0 ? `${item.startYear}-01-01` : start.nextYear((item.index - 1) * 10).toYmd());
    const to = item.endDate ?? start.nextYear(item.index * 10).next(-1).toYmd();
    return year >= item.startYear && date >= from && date <= to;
  }) || null;
}

export { jiaZiIndex };
