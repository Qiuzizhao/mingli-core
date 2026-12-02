import { Ecliptic, Spherical, VectorFromSphere } from "#astronomy";
import { DEG, J2000, norm360, obliquity, precessLongitude } from "./astro/julian.js";
import { MANSION_STARS } from "./astro/mansion-stars.js";
import { timeFromTT } from "./astro/precision.js";

/** 二十八宿距星在 J2000 平黄道的黄经。 */
const defaultMansions = MANSION_STARS.map(([name, star, hr, ra, dec]) => {
  const eps = obliquity(0) * DEG;
  const longitude = norm360(Math.atan2(
    Math.sin(ra * DEG) * Math.cos(eps) + Math.tan(dec * DEG) * Math.sin(eps),
    Math.cos(ra * DEG)
  ) / DEG);
  return { name, star, hr, longitude };
});

const copyMansions = (table) => table.map((entry) => ({ ...entry }));
export const MANSIONS_J2000 = copyMansions(defaultMansions);
let customTable = null;

/** 自订宿界以 J2000 黄经为准。 */
export function setMansionTable(table) {
  if (!Array.isArray(table) || table.length !== 28) throw new TypeError("宿度表必须是 28 项数组");
  const entries = Array.from(table);
  if (!entries.every((entry) => entry && typeof entry.name === "string" && entry.name &&
      typeof entry.star === "string" && Number.isFinite(entry.longitude))) {
    throw new TypeError("宿度表每项需要宿名、距星与有限黄经");
  }
  if (new Set(entries.map((entry) => entry.name)).size !== 28 ||
      new Set(entries.map((entry) => norm360(entry.longitude))).size !== 28) {
    throw new RangeError("宿名及宿界黄经必须互不重复");
  }
  const isDefault = entries.every(({ name, star, hr, longitude }, i) => {
    const builtIn = defaultMansions[i];
    return name === builtIn.name && star === builtIn.star && hr === builtIn.hr && longitude === builtIn.longitude;
  });
  customTable = isDefault ? null : copyMansions(entries);
  return getMansionTable();
}
export const getMansionTable = () => copyMansions(customTable ?? defaultMansions);
export const resetMansionTable = () => {
  customTable = null;
  return getMansionTable();
};

/** 内置距星按自行、岁差和章动转到当日真黄道，按黄经排序。 */
export function mansionBoundaries(t) {
  if (!Number.isFinite(t)) throw new RangeError("宿界历元须为有限数值");
  if (customTable) {
    return customTable
      .map((m, i) => ({ name: m.name, star: m.star, index: i, start: precessLongitude(m.longitude, t) }))
      .sort((a, b) => a.start - b.start);
  }
  const time = timeFromTT(J2000 + t * 36525);
  const years = t * 100;
  return MANSION_STARS.map(([name, star, , ra, dec, pmRa, pmDec], index) => {
    const raOfDate = ra + years * pmRa / (3600 * Math.cos(dec * DEG));
    const decOfDate = dec + years * pmDec / 3600;
    const vector = VectorFromSphere(new Spherical(decOfDate, norm360(raOfDate), 1), time);
    return { name, star, index, start: Ecliptic(vector).elon };
  }).sort((a, b) => a.start - b.start);
}

// 只在显示舍入会碰到上界时向下调整。归类始终用未经舍入的角度。
function displayDegree(offset, span) {
  const scale = 1000;
  return Math.min(Math.round(offset * scale), Math.max(0, Math.ceil(span * scale) - 1)) / scale;
}

function boundaryFor(offset, span, lower, upper, tolerance) {
  if (!Number.isFinite(tolerance) || tolerance < 0) throw new RangeError("临界容差须为非负有限角度");
  const toUpper = span - offset;
  const towardLower = offset <= toUpper;
  const distance = towardLower ? offset : toUpper;
  const nearest = towardLower ? lower : upper;
  return { nearBoundary: distance <= tolerance, distance, tolerance, longitude: nearest.start, adjacent: nearest.name };
}

/** 用同一时刻的距星界线排多个曜，避免重复计算坐标。 */
export function mansionFromBoundaries(longitude, bounds, tolerance) {
  if (!Number.isFinite(longitude)) throw new RangeError("黄经须为有限数值");
  const lon = norm360(longitude);
  let i = bounds.length - 1;
  for (let index = bounds.length - 1; index >= 0; index--) {
    if (bounds[index].start <= lon) {
      i = index;
      break;
    }
  }
  const cur = bounds[i];
  const next = bounds[(i + 1) % bounds.length];
  const prev = bounds[(i + bounds.length - 1) % bounds.length];
  const span = norm360(next.start - cur.start);
  const offset = norm360(lon - cur.start);
  return {
    name: cur.name, star: cur.star, start: cur.start,
    degree: displayDegree(offset, span), span,
    phase: offset > span / 2 ? "不及" : "已入",
    ...(tolerance === undefined ? {} : {
      boundary: boundaryFor(offset, span, { start: cur.start, name: prev.name }, next, tolerance),
    }),
  };
}

/** 黄经所在宿。可传角度容差，返回最近宿界与相邻宿。 */
export function mansionOf(longitude, t, tolerance) {
  return mansionFromBoundaries(longitude, mansionBoundaries(t), tolerance);
}

/** 十二宫（回归黄道 30° 等分，白羊 0° 起） */
export const TWELVE_SIGNS = [
  { name: "白羊", en: "Aries", start: 0 },
  { name: "金牛", en: "Taurus", start: 30 },
  { name: "双子", en: "Gemini", start: 60 },
  { name: "巨蟹", en: "Cancer", start: 90 },
  { name: "狮子", en: "Leo", start: 120 },
  { name: "处女", en: "Virgo", start: 150 },
  { name: "天秤", en: "Libra", start: 180 },
  { name: "天蝎", en: "Scorpio", start: 210 },
  { name: "人马", en: "Sagittarius", start: 240 },
  { name: "摩羯", en: "Capricorn", start: 270 },
  { name: "宝瓶", en: "Aquarius", start: 300 },
  { name: "双鱼", en: "Pisces", start: 330 },
];

/** 十二次（古称，与十二宫对应） */
export const TWELVE_CI = [
  "降娄", "大梁", "实沈", "鹑首", "鹑火", "鹑尾",
  "寿星", "大火", "析木", "星纪", "玄枵", "娵訾",
];

/** 黄经所在宫。可传角度容差，返回最近宫界与相邻宫。 */
export function signOf(longitude, tolerance) {
  if (!Number.isFinite(longitude)) throw new RangeError("黄经须为有限数值");
  const lon = norm360(longitude);
  // 与宫首直接比较，避免紧贴 360° 或整宫边界时除法进位。
  const index = TWELVE_SIGNS.filter((entry) => entry.start <= lon).length - 1;
  const sign = TWELVE_SIGNS[index];
  const offset = lon - sign.start;
  const next = TWELVE_SIGNS[(index + 1) % 12];
  const prev = TWELVE_SIGNS[(index + 11) % 12];
  return {
    index, name: sign.name, en: sign.en, ci: TWELVE_CI[index],
    degree: displayDegree(offset, 30),
    ...(tolerance === undefined ? {} : {
      boundary: boundaryFor(offset, 30, { start: sign.start, name: prev.name }, next, tolerance),
    }),
  };
}
