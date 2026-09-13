/**
 * 时间与坐标基础：儒略日、力学时、黄赤交角、岁差、黄道坐标。
 * 算法取自 Meeus《Astronomical Algorithms》(2nd ed.) 的常用公式。
 */

export const J2000 = 2451545.0;
export const DEG = Math.PI / 180;

export const sinD = (deg) => Math.sin(deg * DEG);
export const cosD = (deg) => Math.cos(deg * DEG);
export const norm360 = (deg) => ((deg % 360) + 360) % 360;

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
  const z = Math.floor(jd + 0.5);
  const f = jd + 0.5 - z;
  const alpha = Math.floor((z - 1867216.25) / 36524.25);
  const a = z + 1 + alpha - Math.floor(alpha / 4);
  const b = a + 1524;
  const c = Math.floor((b - 122.1) / 365.25);
  const d = Math.floor(365.25 * c);
  const e = Math.floor((b - d) / 30.6001);
  const dayWithFrac = b - d - Math.floor(30.6001 * e) + f;
  const day = Math.floor(dayWithFrac);
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? c - 4716 : c - 4715;
  const hourFrac = (dayWithFrac - day) * 24;
  const hour = Math.floor(hourFrac);
  const minute = Math.round((hourFrac - hour) * 60);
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
 * ΔT（TT − UT，秒）。Espenak & Meeus 分段多项式；
 * 1900 年后误差数秒，折算到黄经 < 0.001°。
 */
export function deltaT(year) {
  const y = year;
  if (y >= 2005 && y < 2050) {
    const t = y - 2000;
    return 62.92 + 0.32217 * t + 0.005589 * t * t;
  }
  if (y >= 1986 && y < 2005) {
    const t = y - 2000;
    return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5;
  }
  if (y >= 1961 && y < 1986) {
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
