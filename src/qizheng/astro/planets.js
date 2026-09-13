import { DEG, centuries, deltaT, norm360, precessLongitude } from "./julian.js";
import { sunGeometric, nutationInLongitude } from "./sun.js";

/**
 * 五星（水金火木土）地心黄经/黄纬。
 *
 * 轨道根数取 JPL "Keplerian Elements for Approximate Positions of the Major Planets"
 * （Standish，适用 1800–2050，行星黄经误差约 1–2 角分）；地球用 EM Bary 根数；
 * 地心位置做一次光行时迭代。超出 1800–2050 仍可计算，精度随时间缓降。
 */

/** [a(AU), e, I(°), L(°), ϖ(°), Ω(°)] 及每儒略世纪变化率 */
export const ELEMENTS = {
  水星: {
    base: [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593],
    rate: [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  },
  金星: {
    base: [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255],
    rate: [0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418],
  },
  火星: {
    base: [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
    rate: [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  },
  木星: {
    base: [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909],
    rate: [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  },
  土星: {
    base: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448],
    rate: [-0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  },
  地球: {
    base: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0],
    rate: [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0],
  },
};

/** 由开普勒根数求日心黄道直角坐标（J2000 黄道） */
export function heliocentric(name, t) {
  const el = ELEMENTS[name];
  if (!el) throw new TypeError(`未知星体: ${name}`);
  const { base, rate } = el;
  const a = base[0] + rate[0] * t;
  const e = base[1] + rate[1] * t;
  const inc = (base[2] + rate[2] * t) * DEG;
  const l = base[3] + rate[3] * t;
  const wBar = base[4] + rate[4] * t;
  const omega = (base[5] + rate[5] * t) * DEG;

  const w = wBar * DEG - omega; // 近日点角距
  const m = norm360(l - (base[4] + rate[4] * t)) * DEG; // 平近点角

  let ea = m;
  for (let k = 0; k < 20; k++) {
    const dE = (ea - e * Math.sin(ea) - m) / (1 - e * Math.cos(ea));
    ea -= dE;
    if (Math.abs(dE) < 1e-12) break;
  }

  const xp = a * (Math.cos(ea) - e);
  const yp = a * Math.sqrt(1 - e * e) * Math.sin(ea);

  const cosw = Math.cos(w), sinw = Math.sin(w);
  const coso = Math.cos(omega), sino = Math.sin(omega);
  const cosi = Math.cos(inc), sini = Math.sin(inc);

  const x = (cosw * coso - sinw * sino * cosi) * xp + (-sinw * coso - cosw * sino * cosi) * yp;
  const y = (cosw * sino + sinw * coso * cosi) * xp + (-sinw * sino + cosw * coso * cosi) * yp;
  const z = sinw * sini * xp + cosw * sini * yp;

  return { x, y, z, r: Math.sqrt(x * x + y * y + z * z) };
}

/**
 * 行星地心黄经/黄纬（度）。
 * @param {string} name 水星|金星|火星|木星|土星
 * @param {number} jdTT 力学时儒略日
 */
export function planetGeocentric(name, jdTT) {
  if (!ELEMENTS[name] || name === "地球") throw new TypeError(`未知行星: ${name}`);
  const t = centuries(jdTT);
  const earth = heliocentric("地球", t);
  let p = heliocentric(name, t);
  let dx = p.x - earth.x;
  let dy = p.y - earth.y;
  let dz = p.z - earth.z;
  let dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

  // 光行时迭代（一次即可达角分级精度）
  const lightDays = dist * 0.0057755183;
  p = heliocentric(name, centuries(jdTT - lightDays));
  dx = p.x - earth.x;
  dy = p.y - earth.y;
  dz = p.z - earth.z;
  dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

  // 根数是 J2000 黄道坐标系，需加岁差平移到当日黄道（否则与日月不在同一参考系，
  // 2000 年代约差 0.3°，足以让入宫日期差数天）
  const longitude = norm360(precessLongitude(Math.atan2(dy, dx) / DEG, t) + nutationInLongitude(t));
  const latitude = Math.atan2(dz, Math.sqrt(dx * dx + dy * dy)) / DEG;
  return { longitude, latitude, distanceAu: dist };
}

/** 行星地心黄经（输入儒略日 UT） */
export function planetLongitude(name, jdUT) {
  const year = 2000 + (jdUT - 2451545.0) / 365.25;
  return planetGeocentric(name, jdUT + deltaT(year) / 86400);
}

/** 是否逆行：比较 ±0.5 日的地心黄经变化 */
export function isRetrograde(name, jdTT) {
  const a = planetGeocentric(name, jdTT - 0.5).longitude;
  const b = planetGeocentric(name, jdTT + 0.5).longitude;
  let d = b - a;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d < 0;
}

/** 太阳的地心黄经（供统一取用） */
export function sunLongitudeFromGeo(jdTT) {
  return sunGeometric(centuries(jdTT)).trueLong;
}

export const PLANET_NAMES = ["水星", "金星", "火星", "木星", "土星"];
