import { AstroTime, Body, Ecliptic, EclipticGeoMoon, GeoVector, e_tilt } from "#astronomy";
import { J2000, deltaT } from "./julian.js";

export const timeFromTT = (jdTT) => AstroTime.FromTerrestrialTime(jdTT - J2000);
export const ttFromUt1 = (jdUT) => jdUT + deltaT(2000 + (jdUT - J2000) / 365.2425) / 86400;

// USNO tai-utc.dat: UTC before leap seconds used both rate and offset changes.
// Before 1962 the civil input is interpreted as UT1, as in Horizons observer tables.
const EARLY_UTC = [
  [37665, 1.845858, 37665, 0.0011232], [38334, 1.945858, 37665, 0.0011232],
  [38395, 3.240130, 38761, 0.001296], [38486, 3.340130, 38761, 0.001296],
  [38639, 3.440130, 38761, 0.001296], [38761, 3.540130, 38761, 0.001296],
  [38820, 3.640130, 38761, 0.001296], [38942, 3.740130, 38761, 0.001296],
  [39004, 3.840130, 38761, 0.001296], [39126, 4.313170, 39126, 0.002592],
  [39887, 4.213170, 39126, 0.002592],
];
const LEAP_DATES = [
  "1972-07-01", "1973-01-01", "1974-01-01", "1975-01-01", "1976-01-01", "1977-01-01",
  "1978-01-01", "1979-01-01", "1980-01-01", "1981-07-01", "1982-07-01", "1983-07-01",
  "1985-07-01", "1988-01-01", "1990-01-01", "1991-01-01", "1992-07-01", "1993-07-01",
  "1994-07-01", "1996-01-01", "1997-07-01", "1999-01-01", "2006-01-01", "2009-01-01",
  "2012-07-01", "2015-07-01", "2017-01-01",
].map((date) => Date.parse(date) / 86400000 + 40587);

export function civilTimeToTT(jd) {
  const mjd = jd - 2400000.5;
  if (mjd < EARLY_UTC[0][0]) return ttFromUt1(jd);
  let taiMinusUtc = 10;
  if (mjd < 41317) {
    for (const [start, offset, epoch, rate] of EARLY_UTC) {
      if (mjd < start) break;
      taiMinusUtc = offset + (mjd - epoch) * rate;
    }
  } else {
    // Beyond the last published leap date, continue with the last known offset.
    for (const start of LEAP_DATES) {
      if (mjd < start) break;
      taiMinusUtc++;
    }
  }
  return jd + (32.184 + taiMinusUtc) / 86400;
}

export function geocentricOfDate(body, time) {
  if (body === Body.Moon) {
    const { lon, lat, dist } = EclipticGeoMoon(time);
    return { longitude: lon, latitude: lat, distanceAu: dist };
  }
  const vector = GeoVector(body, time, true);
  const { elon, elat } = Ecliptic(vector);
  return { longitude: elon, latitude: elat, distanceAu: vector.Length() };
}

export const trueObliquity = (time) => e_tilt(time).tobl;
