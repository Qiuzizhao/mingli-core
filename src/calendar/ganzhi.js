import { Solar } from "lunar-javascript";
import { GAN, ZHI, JIE_TO_ZHI } from "./constants.js";
import { jieDatesFor, lastJieBefore } from "./jieqi.js";
import { assertDateStr, assertHour } from "../utils/validate.js";

/** 取模（对负数也返回非负结果，与干支循环语义一致） */
const mod = (n, m) => ((n % m) + m) % m;

/**
 * 公历年份 → 干支（以立春为界的"命理年"序，甲子 = 1984）
 * @param {number} year 命理年份（已按立春调整过）
 */
export function yearGanZhi(year) {
  if (!Number.isSafeInteger(year)) throw new RangeError("干支年份须为整数");
  return GAN[mod(year - 4, 10)] + ZHI[mod(year - 4, 12)];
}

/**
 * 年柱：立春**当日**换年（日期级）。
 * 例：2026-02-03 → 乙巳年；2026-02-04（立春）→ 丙午年。
 */
export function gzYear(dateStr) {
  const { year: y } = assertDateStr(dateStr);
  const lichun = jieDatesFor(y).立春?.[0];
  const effectiveYear = lichun && dateStr >= lichun ? y : y - 1;
  return yearGanZhi(effectiveYear);
}

/**
 * 月柱：十二"节"当日换月 + 五虎遁定月干。
 *
 * 五虎遁（年上起月）：寅月之干 = (2 × 年干序 + 2) % 10
 *   甲己之年丙作首 / 乙庚之岁戊为头 / 丙辛必定寻庚起 / 丁壬壬位顺行流 / 戊癸何方发，甲寅之上好追求
 * 其余各月由寅月顺推：(寅月干 + 月支距寅的步数) % 10
 */
export function gzMonth(dateStr, yGZ) {
  const yearGanIndex = GAN.indexOf(yGZ?.[0]);
  if (yearGanIndex < 0) throw new RangeError("月柱需要有效的年干");
  const { name } = lastJieBefore(dateStr);
  const monthZhi = JIE_TO_ZHI[name] || "丑";
  const yinMonthGan = (2 * yearGanIndex + 2) % 10;
  const monthGan = (yinMonthGan + mod(ZHI.indexOf(monthZhi) - 2, 12)) % 10;
  return GAN[monthGan] + monthZhi;
}

/** 日柱：标准万年历 60 甲子（由 lunar-javascript 提供） */
export function gzDay(dateStr) {
  const { year: y, month: m, day: d } = assertDateStr(dateStr);
  return Solar.fromYmd(y, m, d).getLunar().getDayInGanZhi();
}

/**
 * 时支序号：子 = 0（23:00-00:59 归子时）。
 * 注意本库不处理"晚子时换日"——23 点后日柱仍取当日（时柱口径见 hourPillar 的 lateZiHour）。
 */
export const hourZhiIndex = (hour) => Math.floor(((assertHour(hour) + 1) % 24) / 2);

/**
 * 时柱：五鼠遁（日上起时）。
 *   甲己还加甲 / 乙庚丙作初 / 丙辛从戊起 / 丁壬庚子居 / 戊癸何方发，壬子是真途
 * 即：时干 = (2 × 日干序 + 时支序) % 10
 */
export function gzHour(dayGan, hour) {
  const dayGanIndex = GAN.indexOf(dayGan);
  if (dayGanIndex < 0) throw new RangeError("时柱需要有效的日干");
  const zhiIndex = hourZhiIndex(hour);
  const ganIndex = (2 * dayGanIndex + zhiIndex) % 10;
  return GAN[ganIndex] + ZHI[zhiIndex];
}
