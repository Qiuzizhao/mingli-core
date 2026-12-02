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
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  if (day < 1 || day > daysInMonth) throw new RangeError(`日期超出范围: ${dateStr}`);
  return { year, month, day };
}

const timeComponent = (value) => typeof value === "string" && /^\d{1,2}$/.test(value.trim()) ? Number(value) : value;

/** 断言小时合法（0-23），返回整数小时 */
export function assertHour(hour) {
  const h = timeComponent(hour);
  if (!Number.isInteger(h) || h < 0 || h > 23) {
    throw new RangeError(`小时应为 0-23 的整数，收到: ${JSON.stringify(hour)}`);
  }
  return h;
}

/** 断言分钟合法（0-59） */
export function assertMinute(minute) {
  const value = timeComponent(minute);
  if (!Number.isInteger(value) || value < 0 || value > 59) {
    throw new RangeError(`分钟应为 0-59 的整数，收到: ${JSON.stringify(minute)}`);
  }
  return value;
}

export function assertLateZiHour(value = "next") {
  if (value !== "next" && value !== "same") throw new RangeError("晚子时口径应为 next 或 same");
  return value;
}

/** 解析 "HH:mm" / "H:mm"，缺省 12:00 */
export function parseTime(time) {
  if (time === undefined || time === null || time === "") return { hour: 12, minute: 0 };
  const m = String(time).match(/^(\d{1,2}):(\d{1,2})$/);
  if (!m) throw new TypeError(`时间格式应为 HH:mm，收到: ${JSON.stringify(time)}`);
  const hour = assertHour(Number(m[1]));
  return { hour, minute: assertMinute(m[2]) };
}

/** 解析到秒；仅提供时分时取该分钟的起点。 */
export function parseClockTime(time) {
  const parts = typeof time === "string" ? time.split(":") : [];
  const hasSeconds = parts.length === 3;
  const { hour, minute } = parseTime(hasSeconds ? parts.slice(0, 2).join(":") : time);
  if (hasSeconds && !/^\d{2}$/.test(parts[2])) throw new TypeError(`秒应为两位数字: ${time}`);
  const second = hasSeconds ? Number(parts[2]) : 0;
  if (second > 59) throw new RangeError(`秒超出范围: ${time}`);
  const normalized = [hour, minute, ...(hasSeconds ? [second] : [])]
    .map((value) => String(value).padStart(2, "0")).join(":");
  return { hour, minute, second, time: normalized };
}
