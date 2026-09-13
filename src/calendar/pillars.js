import { Solar } from "lunar-javascript";
import {
  GAN,
  ZHI,
  CANG_GAN,
  WUXING_OF_GAN,
  WUXING_OF_ZHI,
  WUXING_ORDER,
} from "./constants.js";
import { gzYear, gzMonth, gzDay, gzHour, hourZhiIndex } from "./ganzhi.js";
import { tenGod, yinYangOfGan, yinYangOfZhi } from "./wuxing.js";
import { assertDateStr, assertHour, parseTime } from "../utils/validate.js";
import { naYin } from "../bazi/nayin.js";
import { xunShou, xunKong, xunKongText } from "../bazi/xun.js";
import { diShi } from "../bazi/changsheng.js";
import { shenShaOf } from "../bazi/shensha.js";

/** 四柱名称 */
export const PILLAR_NAMES = ["年柱", "月柱", "日柱", "时柱"];

/** 地支藏干（本气在首位） */
export const hiddenStems = (zhi) => CANG_GAN[zhi] || [];

/** 日期加天数（纯公历计算） */
const shiftDate = (dateStr, days) => {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
};

/**
 * 时柱（含"晚子时"口径）。
 *
 * 23:00-23:59 属子时，而子时按惯例归属次日，所以时干该用哪个日干是命理界的老争议：
 *   lateZiHour: "next"（默认）→ 时干按**次日**日干起（主流排盘软件与 lunar-javascript 的做法）
 *   lateZiHour: "same"        → 时干按**当日**日干起（旧口径）
 * 两者只在 23 点这一个时辰内不同。
 */
export function hourPillar(dateStr, hour, lateZiHour = "next") {
  const h = assertHour(hour);
  let dayGan = gzDay(dateStr)[0];
  if (h === 23 && lateZiHour !== "same") dayGan = gzDay(shiftDate(dateStr, 1))[0];
  return gzHour(dayGan, h);
}

/**
 * 八字四柱（轻量版，只算干支；日期级换柱）。
 * @param {string} dateStr YYYY-MM-DD
 * @param {number} [hour] 0-23，缺省 12（午时）
 * @param {{lateZiHour?: "next"|"same"}} [opts]
 * @returns {{yearGZ:string, monthGZ:string, dayGZ:string, hourGZ:string}}
 */
export function baziPillars(dateStr, hour = 12, opts = {}) {
  assertDateStr(dateStr);
  const h = assertHour(hour);
  const yearGZ = gzYear(dateStr);
  const monthGZ = gzMonth(dateStr, yearGZ);
  const dayGZ = gzDay(dateStr);
  return { yearGZ, monthGZ, dayGZ, hourGZ: hourPillar(dateStr, h, opts.lateZiHour === "same" ? "same" : "next") };
}

/**
 * 传统八字四柱：按**交节时刻**换年柱/月柱。
 *
 * 与 baziPillars 的差别：后者是"节令当日即换柱"（日期级，与日签口径一致），
 * 这里是传统八字通用的时刻级口径。两者只在交节当天会给出不同结果。
 */
export function baziPillarsExact(dateStr, hour = 12, minute = 0, opts = {}) {
  assertDateStr(dateStr);
  const h = assertHour(hour);
  const [y, m, d] = dateStr.split("-").map(Number);
  const lunar = Solar.fromYmdHms(y, m, d, h, minute, 0).getLunar();
  const dayGZ = lunar.getDayInGanZhi();
  return {
    yearGZ: lunar.getYearInGanZhiExact(),
    monthGZ: lunar.getMonthInGanZhiExact(),
    dayGZ,
    hourGZ: hourPillar(dateStr, h, opts.lateZiHour === "same" ? "same" : "next"),
  };
}

/** 五合（天干五合）：甲己、乙庚、丙辛、丁壬、戊癸 */
const HE_GAN = { 甲: "己", 己: "甲", 乙: "庚", 庚: "乙", 丙: "辛", 辛: "丙", 丁: "壬", 壬: "丁", 戊: "癸", 癸: "戊" };
/** 六合（地支六合） */
const HE_ZHI = { 子: "丑", 丑: "子", 寅: "亥", 亥: "寅", 卯: "戌", 戌: "卯", 辰: "酉", 酉: "辰", 巳: "申", 申: "巳", 午: "未", 未: "午" };

/** 月支序（1 起，寅 = 1；命宫/身宫取法使用） */
const MONTH_ZHI_1 = ["", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑"];
const GAN_1 = ["", ...GAN];
const ZHI_1 = ["", ...ZHI];

/**
 * 命宫 / 胎元 / 身宫 / 胎息（四柱之外的"副柱"）。
 * 取法采用主流的一种，并与 lunar-javascript 的 EightChar 做过对拍（见 tools/parity-check.mjs）。
 */
export function gongWei(pillars, yearGZ) {
  const monthZhi = pillars.monthGZ[1];
  const timeZhi = pillars.hourGZ[1];
  const monthGanIndex = GAN.indexOf(pillars.monthGZ[0]);

  // 胎元：月干进一位、月支进三位
  const taiYuan = GAN[(monthGanIndex + 1) % 10] + ZHI[(ZHI.indexOf(monthZhi) + 3) % 12];

  // 命宫：月支序 + 时支序，和 ≥14 取 26 减，否则取 14 减
  const mIdx = MONTH_ZHI_1.indexOf(monthZhi);
  const tIdx = MONTH_ZHI_1.indexOf(timeZhi);
  let offset = mIdx + tIdx;
  offset = (offset >= 14 ? 26 : 14) - offset;
  let mingGanIndex = (GAN.indexOf(yearGZ[0]) + 1) * 2 + offset;
  while (mingGanIndex > 10) mingGanIndex -= 10;
  const mingGong = GAN_1[mingGanIndex] + MONTH_ZHI_1[offset];

  // 身宫：月支序 + 时支序（子起），超过 12 减 12
  let shenOffset = mIdx + ZHI_1.indexOf(timeZhi);
  if (shenOffset > 12) shenOffset -= 12;
  let shenGanIndex = (GAN.indexOf(yearGZ[0]) + 1) * 2 + shenOffset;
  while (shenGanIndex > 10) shenGanIndex -= 10;
  const shenGong = GAN_1[shenGanIndex] + MONTH_ZHI_1[shenOffset];

  // 胎息：日柱天干五合 + 地支六合
  const taiXi = HE_GAN[pillars.dayGZ[0]] + HE_ZHI[pillars.dayGZ[1]];

  return {
    胎元: taiYuan,
    命宫: mingGong,
    身宫: shenGong,
    胎息: taiXi,
    naYin: {
      胎元: naYin(taiYuan),
      命宫: naYin(mingGong),
      身宫: naYin(shenGong),
      胎息: naYin(taiXi),
    },
  };
}

/**
 * 八字排盘（完整版）：
 *   四柱 + 十神 + 藏干/副星 + 五行统计 + 纳音 + 旬空 + 十二长生 + 神煞 + 命宫胎元身宫胎息
 *
 * 大运/流年/起运需要性别，见 bazi/yun.js 的 baziYun()。
 *
 * @param {object} input
 * @param {string} input.date YYYY-MM-DD
 * @param {string} [input.time] "HH:mm"，与 input.hour 二选一
 * @param {number} [input.hour]
 * @param {number} [input.minute]
 * @param {string} [input.name]
 * @param {string} [input.sex] "male" | "female"
 * @param {string} [input.place]
 * @param {object} [opts]
 * @param {"date"|"exact"} [opts.termBoundary] 换柱口径：date = 节令当日（默认）；exact = 交节时刻
 * @param {"next"|"same"} [opts.lateZiHour] 晚子时时干取次日（默认，主流）还是当日
 */
export function baziChart(input = {}, opts = {}) {
  const { date } = input;
  const { year, month, day } = assertDateStr(date);
  const { hour, minute } =
    input.time !== undefined
      ? parseTime(input.time)
      : { hour: assertHour(input.hour ?? 12), minute: Number(input.minute ?? 0) };

  const termBoundary = opts.termBoundary === "exact" ? "exact" : "date";
  const lateZiHour = opts.lateZiHour === "same" ? "same" : "next";
  const { yearGZ, monthGZ, dayGZ, hourGZ } =
    termBoundary === "exact"
      ? baziPillarsExact(date, hour, minute, { lateZiHour })
      : baziPillars(date, hour, { lateZiHour });

  const dayMaster = dayGZ[0];
  const gzList = [yearGZ, monthGZ, dayGZ, hourGZ];

  const columns = gzList.map((gz, i) => {
    const gan = gz[0];
    const zhi = gz[1];
    const isDayPillar = i === 2;
    const hidden = hiddenStems(zhi).map((g) => ({
      gan: g,
      wuXing: WUXING_OF_GAN[g],
      tenGod: tenGod(dayMaster, g),
    }));
    return {
      name: PILLAR_NAMES[i],
      gz,
      gan,
      zhi,
      ganWuXing: WUXING_OF_GAN[gan],
      zhiWuXing: WUXING_OF_ZHI[zhi],
      ganYinYang: yinYangOfGan(gan),
      zhiYinYang: yinYangOfZhi(zhi),
      tenGod: isDayPillar ? "日主" : tenGod(dayMaster, gan),
      hidden,
      naYin: naYin(gz),
      xun: xunShou(gz),
      xunKong: xunKong(gz),
      xunKongText: xunKongText(gz),
      diShi: diShi(dayMaster, zhi),
    };
  });

  const wuXingCount = Object.fromEntries(WUXING_ORDER.map((w) => [w, 0]));
  for (const gz of gzList) {
    wuXingCount[WUXING_OF_GAN[gz[0]]] += 1;
    wuXingCount[WUXING_OF_ZHI[gz[1]]] += 1;
  }

  const chart = {
    input: {
      name: input.name || "",
      sex: input.sex || "",
      place: input.place || "",
      date,
      time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    },
    solar: { year, month, day, hour, minute },
    lunar: lunarOf(date),
    pillars: { yearGZ, monthGZ, dayGZ, hourGZ },
    columns,
    dayMaster: {
      gan: dayMaster,
      wuXing: WUXING_OF_GAN[dayMaster],
      yinYang: yinYangOfGan(dayMaster),
    },
    monthLing: { zhi: monthGZ[1], wuXing: WUXING_OF_ZHI[monthGZ[1]] },
    wuXingCount,
    missingWuXing: WUXING_ORDER.filter((w) => wuXingCount[w] === 0),
    termBoundary,
    lateZiHour,
    naYin: {
      年柱: columns[0].naYin,
      月柱: columns[1].naYin,
      日柱: columns[2].naYin,
      时柱: columns[3].naYin,
    },
    changSheng: {
      年柱: columns[0].diShi,
      月柱: columns[1].diShi,
      日柱: columns[2].diShi,
      时柱: columns[3].diShi,
    },
    xunKong: {
      年柱: columns[0].xunKongText,
      月柱: columns[1].xunKongText,
      日柱: columns[2].xunKongText,
      时柱: columns[3].xunKongText,
    },
    gongWei: gongWei({ yearGZ, monthGZ, dayGZ, hourGZ }, yearGZ),
  };
  chart.shenSha = shenShaOf(chart);
  return chart;
}

/**
 * 结果页渲染器同构视图（chartDisplay）。
 *
 * 字段名固定为 主星/天干/地支/藏干/副星，与命理产品结果页的渲染器严格对齐；
 * 需要对接既有前端时用这个函数，避免前端改动。
 */
export function baziChartDisplay(chart) {
  const out = {};
  for (const col of chart.columns) {
    out[col.name] = {
      主星: col.tenGod,
      天干: col.gan,
      地支: col.zhi,
      藏干: col.hidden.map((h) => h.gan),
      副星: col.hidden.map((h) => h.tenGod),
    };
  }
  return out;
}

/** 农历信息（月/日中文 + 生肖年 + 节气日标记） */
export function lunarOf(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const lunar = Solar.fromYmd(y, m, d).getLunar();
  const jieQi = lunar.getJieQi();
  return {
    monthInChinese: lunar.getMonthInChinese(),
    dayInChinese: lunar.getDayInChinese(),
    text: lunar.getMonthInChinese() + "月" + lunar.getDayInChinese(),
    yearInGanZhi: lunar.getYearInGanZhi(),
    jieQi: jieQi || "",
  };
}

/** 时支（用于展示，如 14 点 → 未时） */
export function hourZhi(hour) {
  return ZHI[hourZhiIndex(assertHour(hour))];
}
