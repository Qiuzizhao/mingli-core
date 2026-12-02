import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  angularDistance, centuries, mansionBoundaries, mansionOf, norm360, qizhengChart, qizhengPrompts, signOf,
} from "../src/index.js";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/horizons.json", import.meta.url), "utf8"));
function reference(body, iso) {
  const i = fixture.times.indexOf(iso);
  assert.ok(i >= 0, `Missing Horizons fixture: ${iso}`);
  return fixture.bodies[body].positions[i][0];
}

test("Horizons 回归：2024-05-26 北京时间 07:30 的木星已入双子", () => {
  const chart = qizhengChart({ date: "2024-05-26", time: "07:30", tz: 8 });
  const jupiter = chart.byName.木星;
  const ref = reference("木星", "2024-05-25T23:30");
  assert.ok(angularDistance(jupiter.longitude, ref) < 0.0015);
  assert.equal(signOf(ref).name, "双子");
  assert.equal(jupiter.sign, "双子");
  assert.equal(jupiter.signBoundary.nearBoundary, true);
  assert.equal(jupiter.signBoundary.adjacent, "金牛");
  const { user } = qizhengPrompts({ people: [], relationship: "romance", charts: [chart] });
  assert.match(user, /木星双子[^\n]*临金牛界/);

  const earlier = qizhengChart({ date: "2024-05-26", time: "07:00", tz: 8 }).byName.木星;
  assert.equal(signOf(reference("木星", "2024-05-25T23:00")).name, "金牛");
  assert.equal(earlier.sign, "金牛");
  assert.equal(earlier.signBoundary.adjacent, "双子");
  const close = qizhengChart({ date: "2024-05-26", time: "07:16", tz: 8 }).byName.木星;
  assert.ok(Math.abs(reference("木星", "2024-05-25T23:16") - 60) < 0.001);
  assert.equal(close.signBoundary.nearBoundary, true);
});

test("Horizons 回归：太阴跨尾箕宿界，最近宿和距离与实际落点一致", () => {
  const cases = [
    ["18:28", "尾", "箕", false],
    ["18:29", "箕", "尾", true],
    ["18:30", "箕", "尾", false],
  ];
  for (const [time, expected, adjacent, near] of cases) {
    const chart = qizhengChart({ date: "2024-05-25", time, tz: 0 });
    const moon = chart.月曜;
    const ref = reference("太阴", `2024-05-25T${time}`);
    const t = centuries(chart.julianDayTT);
    assert.equal(mansionOf(ref, t).name, expected);
    assert.equal(moon.mansion, expected);
    assert.equal(moon.mansionBoundary.adjacent, adjacent);
    assert.equal(moon.mansionBoundary.nearBoundary, near);
    assert.ok(angularDistance(moon.longitude, ref) < 0.001);
  }
});

test("整宫与距星边界：上界进下一宫宿，边界前的显示值不会提前进位", () => {
  assert.equal(signOf(59.99999, 0.001).name, "金牛");
  assert.equal(signOf(59.99999, 0.001).degree, 29.999);
  assert.equal(signOf(60, 0.001).name, "双子");
  assert.equal(signOf(60, 0.001).degree, 0);
  const beforeZero = 360 - 1e-12;
  assert.equal(norm360(beforeZero), beforeZero);
  assert.equal(signOf(beforeZero, 0.001).name, "双鱼");
  assert.equal(signOf(360, 0.001).boundary.adjacent, "双鱼");

  const boundaries = mansionBoundaries(0);
  const first = boundaries[0];
  const last = boundaries.at(-1);
  assert.equal(mansionOf(0, 0).name, last.name);
  const before = mansionOf(first.start - 1e-8, 0, 0.001);
  assert.equal(before.name, last.name);
  assert.equal(before.boundary.adjacent, first.name);
  assert.ok(before.degree < before.span);
  const exactly = mansionOf(first.start, 0, 0.001);
  assert.equal(exactly.name, first.name);
  assert.equal(exactly.degree, 0);
  assert.equal(exactly.boundary.distance, 0);
  assert.equal(exactly.boundary.adjacent, last.name);
});

test("UTC 到 TT 用闰秒换算，秒级出生时间保留并参与星历计算", () => {
  const before = qizhengChart({ date: "2016-12-31", time: "23:59:59", tz: 0 });
  const after = qizhengChart({ date: "2017-01-01", time: "00:00:00", tz: 0 });
  assert.equal(before.input.time, "23:59:59");
  assert.equal(before.ttOffsetSeconds, 68.184);
  assert.equal(after.ttOffsetSeconds, 69.184);
  assert.ok(Math.abs((after.julianDayTT - before.julianDayTT) * 86400 - 2) < 0.001);
});
