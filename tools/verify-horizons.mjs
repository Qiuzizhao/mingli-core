import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { angularDistance, centuries, mansionOf, qizhengChart, signOf } from "../src/index.js";

const fixture = JSON.parse(await readFile(new URL("../test/fixtures/horizons.json", import.meta.url), "utf8"));
// 1900–2100 对拍独立误差阈值，单位为度。
const budgets = {
  太阳: [0.001, 0.001], 太阴: [0.003, 0.001], 水星: [0.004, 0.004],
  金星: [0.012, 0.006], 火星: [0.008, 0.007], 木星: [0.006, 0.007], 土星: [0.006, 0.009],
};
assert.equal(fixture.center, "500@399");
assert.equal(fixture.quantity, 31);
assert.equal(fixture.timeType, "UT");
assert.deepEqual(Object.keys(fixture.bodies), Object.keys(budgets));
assert.ok(fixture.times[0].startsWith("1900") && fixture.times.at(-1).startsWith("2100"));

const charts = fixture.times.map((iso) => {
  const [date, time] = iso.split("T");
  return qizhengChart({ date, time, tz: 0 });
});
let flaggedDifferences = 0;
for (const [body, [maxLon, maxLat]] of Object.entries(budgets)) {
  const { positions, kernel } = fixture.bodies[body];
  assert.equal(positions.length, charts.length);
  let lonMax = 0;
  let latMax = 0;
  for (const [i, [refLon, refLat]] of positions.entries()) {
    const chart = charts[i];
    const actual = chart.byName[body];
    const lonError = angularDistance(actual.longitude, refLon);
    const latError = Math.abs(actual.latitude - refLat);
    const context = `${body} ${fixture.times[i]}`;
    assert.ok(lonError <= maxLon, `${context} longitude error ${lonError} > ${maxLon}`);
    assert.ok(latError <= maxLat, `${context} latitude error ${latError} > ${maxLat}`);
    lonMax = Math.max(lonMax, lonError);
    latMax = Math.max(latMax, latError);
    const refSign = signOf(refLon).name;
    if (actual.sign !== refSign) {
      assert.ok(actual.signBoundary.nearBoundary, `${context} sign differs without a boundary flag`);
      console.log(`[Horizons] ${context} sign ${actual.sign}/${refSign}, near boundary`);
      flaggedDifferences++;
    }
    const refMansion = mansionOf(refLon, centuries(chart.julianDayTT)).name;
    if (actual.mansion !== refMansion) {
      assert.ok(actual.mansionBoundary.nearBoundary, `${context} mansion differs without a boundary flag`);
      console.log(`[Horizons] ${context} mansion ${actual.mansion}/${refMansion}, near boundary`);
      flaggedDifferences++;
    }
  }
  console.log(`[Horizons] ${body} ${kernel}: max |Δλ| ${lonMax.toFixed(6)}°, max |Δβ| ${latMax.toFixed(6)}°`);
}
console.log(`[Horizons] ✅ ${Object.keys(budgets).length * charts.length} records, ${flaggedDifferences} placement differences flagged as near-boundary`);
