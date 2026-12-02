/**
 * 时间与坐标基础：儒略日、力学时、黄赤交角、岁差、黄道坐标。
 * 算法取自 Meeus《Astronomical Algorithms》(2nd ed.) 的常用公式。
 */

export const J2000 = 2451545.0;
export const DEG = Math.PI / 180;

export const sinD = (deg) => Math.sin(deg * DEG);
export const cosD = (deg) => Math.cos(deg * DEG);
export function norm360(deg) {
  const wrapped = deg % 360;
  if (wrapped === 0) return 0;
  return wrapped < 0 ? (wrapped + 360) % 360 : wrapped;
}

/**
 * 公历（格里历）日期 → 儒略日。
 * @param {number} year
 * @param {number} month 1-12
 * @param {number} day 可含小数
 */
export function julianDay(year, month, day) {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5;
}

/** 儒略日 → 公历日期时间（世界时） */
export function fromJulianDay(jd) {
  if (!Number.isFinite(jd)) throw new RangeError("儒略日须为有限数值");
  const civilDay = jd + 0.5;
  const midnight = Math.floor(civilDay);
  const minutesPerDay = 24 * 60;
  // Exact half-minute clock readings may fall below the tie when stored as a floating-point JD.
  const halfUlpMinutes = 2 ** (Math.floor(Math.log2(Math.abs(civilDay))) - 53) * minutesPerDay;
  const roundedMinutes = Math.round((civilDay - midnight) * minutesPerDay + halfUlpMinutes);
  const z = midnight + Math.floor(roundedMinutes / minutesPerDay);
  const minutes = roundedMinutes % minutesPerDay;
  const alpha = Math.floor((z - 1867216.25) / 36524.25);
  const a = z + 1 + alpha - Math.floor(alpha / 4);
  const b = a + 1524;
  const c = Math.floor((b - 122.1) / 365.25);
  const d = Math.floor(365.25 * c);
  const e = Math.floor((b - d) / 30.6001);
  const day = b - d - Math.floor(30.6001 * e);
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? c - 4716 : c - 4715;
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return { y: year, m: month, d: day, hour, minute };
}

/** 由本地日期时间构造儒略日（世界时 = 本地时间 − 时区偏移） */
export function julianDayFromLocal(year, month, day, hour = 0, minute = 0, tzHours = 8) {
  const dayFrac = day + (hour + minute / 60 - tzHours) / 24;
  return julianDay(year, month, dayFrac);
}

/** 儒略世纪数 T（自 J2000 起） */
export const centuries = (jd) => (jd - J2000) / 36525;

/**
 * 实测 ΔT 年表（TT − UT1，秒；1972–2025）。取 IERS / USNO 公布值，
 * 段内做线性插值。**为什么不用公式代替**：ΔT 依赖地球自转，2005 年以后实测值
 * 明显低于当年的外推预测（地球自转没有按预测减速），用实测值可把误差压到 0.1 秒量级。
 */
const DELTA_T_MEASURED = [
  [1972, 42.23], [1975, 45.48], [1980, 50.54], [1985, 54.34], [1990, 56.86],
  [1995, 60.78], [2000, 63.83], [2005, 64.69], [2010, 66.07], [2015, 67.64],
  [2020, 69.36], [2025, 69.19],
];

const MEASURED_FROM = DELTA_T_MEASURED[0][0];
const MEASURED_TO = DELTA_T_MEASURED[DELTA_T_MEASURED.length - 1][0];
const MEASURED_LAST = DELTA_T_MEASURED[DELTA_T_MEASURED.length - 1][1];

/** Espenak–Meeus 2005–2050 外推式（原本是预测式，这里只用于 2025 年之后） */
const em2005 = (t) => 62.92 + 0.32217 * t + 0.005589 * t * t;

/**
 * 2025 年之后的外推：沿用上式的形状，但用 2025 年实测值做连续性修正，
 * 避免把已知的系统偏差（近年约 +5 秒）带进未来。
 */
const FUTURE_OFFSET = MEASURED_LAST - em2005(MEASURED_TO - 2000);

/**
 * 长期抛物线与 2050 年处的外推式差了约 60 秒（Espenak–Meeus 模型自带的不连续）。
 * 这里给抛物线加一个常数偏移，让 ΔT 在 2050 年前后连续，避免星历在跨年时跳变。
 */
const FAR_OFFSET = em2005(50) + FUTURE_OFFSET - (-20 + 32 * ((2050 - 1820) / 100) ** 2);

/** 实测表内线性插值 */
function measuredDeltaT(y) {
  for (let i = 1; i < DELTA_T_MEASURED.length; i++) {
    const [y1, v1] = DELTA_T_MEASURED[i];
    if (y <= y1) {
      const [y0, v0] = DELTA_T_MEASURED[i - 1];
      return v0 + ((v1 - v0) * (y - y0)) / (y1 - y0);
    }
  }
  return MEASURED_LAST;
}

/**
 * ΔT（TT − UT1，秒）。
 *
 * 分段策略：
 *   1972–2025  实测值线性插值（误差 ≲ 0.1 秒）
 *   2026–2050  外推式 + 2025 年连续性修正
 *   2050 以后  Espenak–Meeus 长期抛物线
 *   1972 以前  Espenak–Meeus 分段多项式（与实测值差异 < 0.1 秒，见 test 断言）
 *
 * 影响量级：ΔT 差 1 秒 → 月亮黄经差约 0.5 角秒（月亮相对太阳约 12.19°/天）。
 */
export function deltaT(year) {
  const y = year;
  if (y >= MEASURED_FROM && y <= MEASURED_TO) return measuredDeltaT(y);
  if (y > MEASURED_TO && y <= 2050) {
    const t = y - 2000;
    return em2005(t) + FUTURE_OFFSET;
  }
  if (y > 2050) {
    const u = (y - 1820) / 100;
    return -20 + 32 * u * u + FAR_OFFSET;
  }
  if (y >= 1961 && y < MEASURED_FROM) {
    const t = y - 1975;
    return 45.45 + 1.067 * t - t * t / 260 - t ** 3 / 718;
  }
  if (y >= 1941 && y < 1961) {
    const t = y - 1950;
    return 29.07 + 0.407 * t - t * t / 233 + t ** 3 / 2547;
  }
  if (y >= 1920 && y < 1941) {
    const t = y - 1920;
    return 21.2 + 0.84493 * t - 0.0761 * t * t + 0.0020936 * t ** 3;
  }
  if (y >= 1900 && y < 1920) {
    const t = y - 1900;
    return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t ** 3 - 0.000197 * t ** 4;
  }
  if (y >= 1860 && y < 1900) {
    const t = y - 1860;
    return 7.62 + 0.5737 * t - 0.251754 * t * t + 0.01680668 * t ** 3 - 0.0004473624 * t ** 4 + t ** 5 / 233174;
  }
  if (y >= 1800 && y < 1860) {
    const t = y - 1800;
    return 13.72 - 0.332447 * t + 0.0068612 * t * t + 0.0041116 * t ** 3 - 0.00037436 * t ** 4 +
      0.0000121272 * t ** 5 - 0.0000001699 * t ** 6 + 0.000000000875 * t ** 7;
  }
  const u = (y - 1820) / 100;
  return -20 + 32 * u * u;
}

/** 黄赤交角 ε（度，含长周期项） */
export function obliquity(t) {
  return 23.439291111 - 0.0130041667 * t - 1.638889e-7 * t * t + 5.036111e-7 * t ** 3;
}

/** 岁差：把 J2000 黄经平移到 t 世纪（黄经总岁差 ≈ 1.3969713°/世纪） */
export function precessLongitude(lambdaJ2000, t) {
  return norm360(lambdaJ2000 + 1.3969713 * t + 0.0003086 * t * t);
}

/** 黄道坐标（λ, β）→ 赤道坐标（α, δ），单位：度 */
export function eclipticToEquatorial(lambda, beta, eps) {
  const l = lambda * DEG;
  const b = beta * DEG;
  const e = eps * DEG;
  const sinDec = Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l);
  const dec = Math.asin(sinDec) / DEG;
  const y = Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e);
  const x = Math.cos(l);
  let ra = Math.atan2(y, x) / DEG;
  if (ra < 0) ra += 360;
  return { ra, dec };
}

/** 两黄经之间的角距离（0-180） */
export function angularDistance(a, b) {
  const d = Math.abs(norm360(a) - norm360(b));
  return d > 180 ? 360 - d : d;
}
