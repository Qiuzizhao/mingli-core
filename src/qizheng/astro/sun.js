import { Body } from "#astronomy";
import { DEG, norm360 } from "./julian.js";
import { geocentricOfDate, timeFromTT, ttFromUt1 } from "./precision.js";

/**
 * 太阳视黄经使用 Astronomy Engine。太阳几何黄经及简化章动仍供独立调用。
 */

/** 太阳几何黄经、平近点角、中心差、真黄经、日地距离（AU） */
export function sunGeometric(t) {
  const l0 = norm360(280.46646 + 36000.76983 * t + 0.0003032 * t * t);
  const m = norm360(357.52911 + 35999.05029 * t - 0.0001537 * t * t);
  const c =
    (1.914602 - 0.004817 * t - 0.000014 * t * t) * Math.sin(m * DEG) +
    (0.019993 - 0.000101 * t) * Math.sin(2 * m * DEG) +
    0.000289 * Math.sin(3 * m * DEG);
  const trueLong = norm360(l0 + c);
  const v = m + c;
  const r = (1.000001018 * (1 - 0.016708634 ** 2)) / (1 + 0.016708634 * Math.cos(v * DEG));
  return { l0, m, c, trueLong, v, r };
}

/** 章动黄经 Δψ（度，简化式） */
export function nutationInLongitude(t) {
  const omega = 125.04452 - 1934.136261 * t;
  return (
    -17.2 * Math.sin(omega * DEG) -
    1.32 * Math.sin(2 * (280.4665 + 36000.7698 * t) * DEG) -
    0.23 * Math.sin(2 * (218.3165 + 481267.8813 * t) * DEG) -
    0.21 * Math.sin(2 * omega * DEG)
  ) / 3600;
}

/** 太阳视黄经（度，含光行差与章动），输入力学时 */
export function sunApparentLongitude(jdTT) {
  return geocentricOfDate(Body.Sun, timeFromTT(jdTT)).longitude;
}

/** 太阳视黄经（输入儒略日 UT，内部自动改算力学时） */
export function sunLongitude(jdUT) {
  return sunApparentLongitude(ttFromUt1(jdUT));
}
