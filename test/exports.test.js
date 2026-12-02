import test from "node:test";
import assert from "node:assert/strict";
import { assertDateStr, assertHour, parseTime } from "mingli-core";
import { baziChart } from "mingli-core/bazi";
import * as calendar from "mingli-core/calendar";
import * as qimen from "mingli-core/qimen";
import * as qizheng from "mingli-core/qizheng";
import * as report from "mingli-core/report";
import lookups from "mingli-core/data/lookups";

test("包入口可加载，子路径只导出各自的模块", () => {
  assert.equal(baziChart, calendar.baziChart);
  assert.equal(typeof qimen.qimenPan, "function");
  assert.equal(typeof qizheng.qizhengChart, "function");
  assert.equal(typeof report.buildQimenReport, "function");
  assert.equal(typeof lookups.aura, "object");
  assert.equal(qimen.baziChart, undefined);
  assert.equal(calendar.synastry, undefined);
  assert.deepEqual(parseTime("23:05"), { hour: 23, minute: 5 });
  assert.equal(assertHour(23), 23);
  assert.equal(assertDateStr("2026-12-02").year, 2026);
});
