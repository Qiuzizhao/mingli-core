import { Body, KM_PER_AU, e_tilt } from "#astronomy";
import { centuries, norm360 } from "./julian.js";
import { geocentricOfDate, timeFromTT, ttFromUt1 } from "./precision.js";

/** 月球地心位置，黄经以当日平春分点为零。 */
export function moonPosition(jdTT) {
  const time = timeFromTT(jdTT);
  const moon = geocentricOfDate(Body.Moon, time);
  const t = centuries(jdTT);
  const meanElongation = norm360(297.8501921 + 445267.1114034 * t -
    0.0018819 * t ** 2 + t ** 3 / 545868 - t ** 4 / 113065000);
  return {
    longitude: norm360(moon.longitude - e_tilt(time).dpsi / 3600),
    latitude: moon.latitude,
    distanceKm: moon.distanceAu * KM_PER_AU,
    meanElongation,
  };
}

/** 月亮当日真黄道黄经，输入力学时儒略日。 */
export function moonApparentLongitude(jdTT) {
  return geocentricOfDate(Body.Moon, timeFromTT(jdTT)).longitude;
}

/** 月亮当日真黄道黄经，输入 UT1 儒略日。 */
export function moonLongitude(jdUT) {
  return moonApparentLongitude(ttFromUt1(jdUT));
}
