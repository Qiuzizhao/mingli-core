import { centuries, norm360 } from "./julian.js";

/**
 * 四余：罗睺、计都、月孛、紫气。
 *
 * - 罗睺 / 计都 = 月亮轨道与黄道的升 / 降交点（真实天文点，平均交点公式）
 * - 月孛 = 月亮轨道远地点（真实天文点 = 平均近地点 + 180°）
 * - 紫气 = 传统"木星之余"，约 28 年一周天的约定点
 *
 * ⚠️ 紫气历代各家取值不一（周期有 28 / 28.8 年，方向有顺有逆）。本库给出的是
 *    **可配置的约定实现**（默认 28 年顺行、J2000 为历元），并非天文实测点；
 *    要贴合某一流派请用 setZiQiConfig() 覆盖。
 */

/** 月亮平均升交点黄经（Meeus 47.7），约 18.6 年逆行一周 */
export function meanAscendingNode(t) {
  return norm360(125.0445479 - 1934.1362891 * t + 0.0020754 * t * t + t ** 3 / 467441 - t ** 4 / 60616000);
}

/** 月亮平均近地点黄经（Meeus 47.8），约 8.85 年顺行一周 */
export function meanPerigee(t) {
  return norm360(83.3532465 + 4069.0137287 * t - 0.0103200 * t * t - t ** 3 / 80053 + t ** 4 / 18999000);
}

let ziQiConfig = { periodYears: 28, retrograde: false, epochJd: 2451545.0, epochLongitude: 0 };

/** 覆盖紫气的约定（周期 / 方向 / 历元） */
export function setZiQiConfig(config) {
  if (!config || typeof config !== "object" || Array.isArray(config)) throw new TypeError("紫气配置须为对象");
  const { periodYears, retrograde, epochJd, epochLongitude } = { ...ziQiConfig, ...config };
  if (!Number.isFinite(periodYears) || periodYears <= 0) throw new RangeError("紫气周期须为正的有限年数");
  if (typeof retrograde !== "boolean") throw new TypeError("紫气逆行标记须为布尔值");
  if (!Number.isFinite(epochJd) || !Number.isFinite(epochLongitude)) throw new RangeError("紫气历元与历元黄经须为有限数值");
  ziQiConfig = { periodYears, retrograde, epochJd, epochLongitude };
  return getZiQiConfig();
}
export const getZiQiConfig = () => ({ ...ziQiConfig });

/** 四余黄经（度），输入力学时儒略日 */
export function fourRemainders(jdTT) {
  const t = centuries(jdTT);
  const node = meanAscendingNode(t);
  const perigee = meanPerigee(t);
  const { periodYears, retrograde, epochJd, epochLongitude } = ziQiConfig;
  const years = (jdTT - epochJd) / 365.2422;
  const phase = (years % periodYears) / periodYears * 360;
  const ziQi = norm360(norm360(epochLongitude) + (retrograde ? -phase : phase));
  return {
    罗睺: norm360(node),
    计都: norm360(node + 180),
    月孛: norm360(perigee + 180),
    紫气: ziQi,
  };
}

/** 日月黄经差（0-360，用于朔望判定） */
export const elongation = (sunLon, moonLon) => norm360(moonLon - sunLon);
