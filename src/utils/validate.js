/** 输入校验：让非法输入立刻抛出可读错误，而不是产出看似合理的错误结果。 */

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 断言 dateStr 形如 YYYY-MM-DD 且是真实存在的日期，返回年月日数字 */
export function assertDateStr(dateStr) {
  const m = typeof dateStr === "string" ? dateStr.match(DATE_RE) : null;
  if (!m) throw new TypeError(`日期格式应为 YYYY-MM-DD，收到: ${JSON.stringify(dateStr)}`);
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12) throw new RangeError(`月份超出范围: ${dateStr}`);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day < 1 || day > daysInMonth) throw new RangeError(`日期超出范围: ${dateStr}`);
  return { year, month, day };
}

/** 断言小时合法（0-23），返回整数小时 */
export function assertHour(hour) {
  const h = Number(hour);
  if (!Number.isInteger(h) || h < 0 || h > 23) {
    throw new RangeError(`小时应为 0-23 的整数，收到: ${JSON.stringify(hour)}`);
  }
  return h;
}

/** 解析 "HH:mm" / "H:mm"，缺省 12:00 */
export function parseTime(time) {
  if (time === undefined || time === null || time === "") return { hour: 12, minute: 0 };
  const m = String(time).match(/^(\d{1,2}):(\d{1,2})$/);
  if (!m) throw new TypeError(`时间格式应为 HH:mm，收到: ${JSON.stringify(time)}`);
  const hour = assertHour(Number(m[1]));
  const minute = Number(m[2]);
  if (minute < 0 || minute > 59) throw new RangeError(`分钟超出范围: ${time}`);
  return { hour, minute };
}
