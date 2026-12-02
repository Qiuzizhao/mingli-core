import { Body, KM_PER_AU } from "#astronomy";
import { J2000, centuries, deltaT, julianDayFromLocal, norm360, angularDistance, eclipticToEquatorial } from "./astro/julian.js";
import { civilTimeToTT, geocentricOfDate, timeFromTT, trueObliquity } from "./astro/precision.js";
import { planetGeocentric, isRetrograde, PLANET_NAMES } from "./astro/planets.js";
import { fourRemainders, getZiQiConfig } from "./astro/remainders.js";
import { mansionBoundaries, mansionFromBoundaries, signOf } from "./mansions.js";
import { qizhengNatal, SIGN_BRANCHES, PALACE_LORDS, mansionLordOf } from "./natal.js";
import { assertDateStr, parseClockTime, assertHour, assertMinute } from "../utils/validate.js";

/**
 * 七政四余命盘：以**真实天文位置**排盘。
 *
 * 七政 = 日、月 + 水金火木土五星；四余 = 罗睺、计都、月孛、紫气。
 * 每曜给出：地心黄经/黄纬、入十二宫（并在宫内的度数）、入二十八宿（入宿度）、
 * 是否逆行（行星）、庙旺平陷（按传统庙旺表）、赤经赤纬。
 */

/** 庙旺平陷：以十二宫（回归黄道）为准的传统表（同一曜可有多宫庙/旺） */
export const DIGNITY = {
  太阳: { 庙: ["狮子"], 旺: ["白羊"], 陷: ["宝瓶"], 弱: ["天秤"] },
  太阴: { 庙: ["巨蟹"], 旺: ["金牛"], 陷: ["摩羯"], 弱: ["天蝎"] },
  水星: { 庙: ["双子", "处女"], 旺: ["处女"], 陷: ["人马", "双鱼"], 弱: ["双鱼"] },
  金星: { 庙: ["金牛", "天秤"], 旺: ["双鱼"], 陷: ["天蝎", "白羊"], 弱: ["处女"] },
  火星: { 庙: ["白羊", "天蝎"], 旺: ["摩羯"], 陷: ["天秤", "金牛"], 弱: ["巨蟹"] },
  木星: { 庙: ["人马", "双鱼"], 旺: ["巨蟹"], 陷: ["双子", "处女"], 弱: ["摩羯"] },
  土星: { 庙: ["摩羯", "宝瓶"], 旺: ["天秤"], 陷: ["巨蟹", "狮子"], 弱: ["白羊"] },
};

/** 相位（容许度，度） */
export const ASPECTS = [
  { name: "合", angle: 0, orb: 8 },
  { name: "六合", angle: 60, orb: 4 },
  { name: "刑", angle: 90, orb: 6 },
  { name: "三合", angle: 120, orb: 6 },
  { name: "冲", angle: 180, orb: 8 },
];

// 1900–2100 对拍误差之上的预警阈值，单位为黄经度。
const LONGITUDE_TOLERANCE = { 太阳: 0.001, 太阴: 0.003, 水星: 0.004, 金星: 0.012, 火星: 0.008, 木星: 0.006, 土星: 0.006 };
const MANSION_TOLERANCE = 0.003;

const dignityOf = (body, signName) => {
  const table = DIGNITY[body];
  if (!table) return "";
  for (const [level, signs] of Object.entries(table)) {
    if (signs.includes(signName)) return level;
  }
  return "平";
};

/**
 * 排一张七政四余盘。
 * @param {object} input
 * @param {string} input.date YYYY-MM-DD（本地日期）
 * @param {string} [input.time] HH:mm 或 HH:mm:ss
 * @param {number} [input.hour]
 * @param {number} [input.minute]
 * @param {number} [input.tz] 时区偏移（小时），默认 +8（中国）
 */
export function qizhengChart(input = {}) {
  const { date } = input;
  const { year, month, day } = assertDateStr(date);
  const suppliedTime = input.time ?? (input.hour == null && input.minute == null
    ? undefined : `${assertHour(input.hour ?? 12)}:${assertMinute(input.minute ?? 0)}`);
  const { hour, minute, second, time } = parseClockTime(suppliedTime);
  const tz = input.tz === undefined ? 8 : input.tz;
  if (!Number.isFinite(tz) || Math.abs(tz) > 14) throw new RangeError("时区偏移应在 -14 至 +14 小时之间");

  const jdUT = julianDayFromLocal(year, month, day, hour, minute + second / 60, tz);
  const jdTT = civilTimeToTT(jdUT);
  const t = centuries(jdTT);
  const astroTime = timeFromTT(jdTT);
  const eps = trueObliquity(astroTime);

  const sun = geocentricOfDate(Body.Sun, astroTime);
  const moon = geocentricOfDate(Body.Moon, astroTime);
  const remainders = fourRemainders(jdTT);
  const remainderRetrograde = { 罗睺: true, 计都: true, 月孛: false, 紫气: getZiQiConfig().retrograde };
  const mansionLimits = mansionBoundaries(t);

  const raw = [
    { body: "太阳", longitude: sun.longitude, latitude: sun.latitude, retrograde: false },
    { body: "太阴", longitude: moon.longitude, latitude: moon.latitude, retrograde: false, extra: { distanceKm: Number((moon.distanceAu * KM_PER_AU).toFixed(1)) } },
    ...PLANET_NAMES.map((name) => {
      const p = planetGeocentric(name, jdTT);
      return { body: name, longitude: p.longitude, latitude: p.latitude, retrograde: isRetrograde(name, jdTT), extra: { distanceAu: Number(p.distanceAu.toFixed(4)) } };
    }),
    ...Object.entries(remainders).map(([name, longitude]) => ({
      body: name, longitude, latitude: 0, retrograde: remainderRetrograde[name], isRemainder: true,
    })),
  ];

  const bodies = raw.map((r) => {
    const lon = norm360(r.longitude);
    const longitudeTolerance = LONGITUDE_TOLERANCE[r.body] ?? null;
    const sign = signOf(lon, longitudeTolerance ?? 0);
    const palaceBranch = SIGN_BRANCHES[sign.index];
    const mansion = mansionFromBoundaries(lon, mansionLimits, (longitudeTolerance ?? 0) + MANSION_TOLERANCE);
    const eq = eclipticToEquatorial(lon, r.latitude, eps);
    return {
      body: r.body,
      isRemainder: Boolean(r.isRemainder),
      longitude: lon,
      longitudeTolerance,
      latitude: Number(r.latitude.toFixed(4)),
      sign: sign.name,
      signCi: sign.ci,
      signDegree: sign.degree,
      signBoundary: sign.boundary,
      palaceBranch,
      palaceLord: PALACE_LORDS[palaceBranch],
      mansion: mansion.name,
      mansionDegree: mansion.degree,
      mansionBoundary: mansion.boundary,
      mansionStar: mansion.star,
      mansionLord: mansionLordOf(mansion.name),
      retrograde: r.retrograde,
      dignity: dignityOf(r.body, sign.name),
      ra: Number(eq.ra.toFixed(4)),
      dec: Number(eq.dec.toFixed(4)),
      ...(r.extra || {}),
    };
  });

  const byName = Object.fromEntries(bodies.map((b) => [b.body, b]));
  const natal = qizhengNatal({ sunLongitude: sun.longitude, moonLongitude: moon.longitude, hour, t });
  natal.ming.signBoundary = signOf(natal.ming.position, LONGITUDE_TOLERANCE.太阳).boundary;
  natal.ming.mansionBoundary = mansionFromBoundaries(natal.ming.position, mansionLimits,
    LONGITUDE_TOLERANCE.太阳 + MANSION_TOLERANCE).boundary;
  natal.shen.signBoundary = byName.太阴.signBoundary;
  natal.shen.mansionBoundary = byName.太阴.mansionBoundary;

  return {
    input: {
      date, time, tz,
      timeAssumed: input.time == null ? input.hour == null : input.time === "",
    },
    julianDayUT: Number(jdUT.toFixed(6)),
    julianDayTT: jdTT,
    ttOffsetSeconds: Number(((jdTT - jdUT) * 86400).toFixed(3)),
    deltaTSeconds: Number(deltaT(2000 + (jdUT - J2000) / 365.2425).toFixed(1)),
    obliquity: Number(eps.toFixed(5)),
    bodies,
    byName,
    natal,
    日曜: byName["太阳"],
    月曜: byName["太阴"],
    elongation: Number(norm360(moon.longitude - sun.longitude).toFixed(3)),
  };
}

function rawAspectsBetween(a, b) {
  const out = [];
  for (const x of a.bodies) {
    for (const y of b.bodies) {
      const dist = angularDistance(x.longitude, y.longitude);
      for (const asp of ASPECTS) {
        const orb = Math.abs(dist - asp.angle);
        if (orb <= asp.orb) {
          out.push({
            a: x.body,
            b: y.body,
            aspect: asp.name,
            angle: asp.angle,
            orb,
            exact: orb < 1,
          });
          break;
        }
      }
    }
  }
  return out.sort((m, n) => m.orb - n.orb);
}

const displayOrb = (orb) => Number(orb.toFixed(2));
const displayAspect = (aspect) => ({ ...aspect, orb: displayOrb(aspect.orb) });

/** 两盘相位：返回所有落在容许度内的角度关系，偏差保留两位小数用于显示。 */
export function aspectsBetween(a, b) {
  return rawAspectsBetween(a, b).map(displayAspect);
}

/** 相位权重（吉相加分、凶相减分） */
export const ASPECT_WEIGHT = { 合: 1, 三合: 0.9, 六合: 0.8, 刑: -0.7, 冲: -0.8 };

/**
 * 各评分维度关注的关键星曜组合（传统合盘的"要角相接"）：
 * 只有双方指定星曜之间的相位才计入该维度，避免被一堆随机相位平均掉。
 */
export const SYNASTRY_RULES = {
  默契度: [["水星", "水星"], ["太阴", "太阴"], ["太阳", "水星"], ["太阴", "太阳"]],
  支持力: [["太阳", "木星"], ["太阴", "木星"], ["太阳", "太阳"], ["太阴", "太阴"]],
  长久性: [["土星", "太阳"], ["土星", "太阴"], ["土星", "土星"], ["金星", "土星"]],
  财富力: [["金星", "木星"], ["金星", "金星"], ["木星", "木星"], ["金星", "土星"]],
  沟通感: [["太阴", "水星"], ["金星", "水星"], ["水星", "太阳"], ["水星", "水星"]],
};

const pairKey = (a, b) => `${a}|${b}`;

/**
 * 合盘（双人星曜关系）——把**真实相位**折算成维度评分。
 * 评分只依赖真实角度差（含容许度衰减），不含任何模型打分。
 */
export function synastry(a, b) {
  const aspects = rawAspectsBetween(a, b);
  const valueOf = (x) => (ASPECT_WEIGHT[x.aspect] || 0) * (1 - x.orb / 8);

  const dims = Object.entries(SYNASTRY_RULES).map(([dimension, rules]) => {
    const keys = new Set(rules.map(([x, y]) => pairKey(x, y)));
    const matched = aspects
      .filter((x) => keys.has(pairKey(x.a, x.b)) || keys.has(pairKey(x.b, x.a)))
      .map((x) => ({ ...x, value: valueOf(x) }))
      .sort((m, n) => Math.abs(n.value) - Math.abs(m.value));
    // 取最强的三组"要角相接"求均值（传统合盘以关键相接论，而非全盘平均）
    const top = matched.slice(0, 3);
    const v = top.length ? top.reduce((s, x) => s + x.value, 0) / top.length : 0;
    const score = Math.max(1, Math.min(5, Math.round(3 + v * 2)));
    const detail = top.map((x) => `${x.a}–${x.b}${x.aspect}(差${displayOrb(x.orb)}°)`).join("、");
    return {
      dimension,
      score,
      basis: detail || "无关键相接",
      analysis: detail ? `${detail} → ${score}/5` : `双方无关键相接，取中位 ${score}/5`,
    };
  });

  const total = Math.round((dims.reduce((s, d) => s + d.score, 0) / (dims.length * 5)) * 100);
  const key = aspects.filter((x) => Math.abs(valueOf(x)) > 0.6).slice(0, 12);
  const assumedPeople = [a, b].flatMap((chart, index) => chart.input?.timeAssumed ? [index + 1] : []);
  const estimated = assumedPeople.length > 0;
  return {
    totalScore: total,
    estimated,
    assumedPeople,
    dimensionScore: dims,
    aspects: aspects.map(displayAspect),
    keyAspects: key.map(displayAspect),
    aspectCount: aspects.length,
    summary: `以双方星曜相位统计：共 ${aspects.length} 组入相（其中关键相接 ${key.length} 组），综合匹配度${estimated ? "暂估" : ""} ${total}/100。`,
  };
}
