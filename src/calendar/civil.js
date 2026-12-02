import { assertDateStr } from "../utils/validate.js";

export const MILLIS_PER_DAY = 86400000;

export function civilDateUtc(year, month, day, hour = 0, minute = 0) {
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute));
  if (year >= 0 && year < 100) {
    // Date.UTC shifts years 0–99 into 1900–1999. Set all date fields again
    // because the two centuries differ in whether their first year is a leap year.
    date.setUTCFullYear(year, month - 1, day);
  }
  return date;
}

export function shiftDate(dateStr, days) {
  const { year, month, day } = assertDateStr(dateStr);
  if (!Number.isSafeInteger(days)) throw new RangeError("公历日期的偏移天数须为整数");
  const date = civilDateUtc(year, month, day + days);
  const shifted = date.getUTCFullYear();
  if (!Number.isFinite(shifted) || shifted < 0 || shifted > 9999) throw new RangeError("公历日期超出四位年份范围");
  return date.toISOString().slice(0, 10);
}

export function daysBetween(a, b) {
  const first = assertDateStr(a);
  const last = assertDateStr(b);
  return (civilDateUtc(last.year, last.month, last.day) - civilDateUtc(first.year, first.month, first.day)) / MILLIS_PER_DAY;
}
