#!/usr/bin/env node
/**
 * 历法对拍（**可选步骤**）：把本库的日签与四柱跟一个外部基准引擎逐日比对。
 *
 * 基准引擎是一个 ESM 模块，需导出：
 *   getDailyCheckin(date)        → 与 lib/calendar/daily.js 同构的日签对象
 *   baziPillars(date, hour)      → { yearGZ, monthGZ, dayGZ, hourGZ }
 * 路径通过环境变量 MINGLI_BASELINE_ENGINE 或第 3 个命令行参数传入。
 *
 * 自包含的验证（八字 / 奇门 / 天文）见 tools/parity-bazi.mjs、tools/parity-qimen.mjs、tools/verify-astro.mjs。
 *
 * 用法:
 *   MINGLI_BASELINE_ENGINE=/path/to/engine.mjs node tools/parity-check.mjs 1900 2100
 *   node tools/parity-check.mjs 1900 2100 /path/to/engine.mjs
 */
import fs from "node:fs";
import path from "node:path";

import * as core from "../src/index.js";

const START_YEAR = Number(process.argv[2]) || 1950;
const END_YEAR = Number(process.argv[3]) || 2050;
const BASELINE = process.env.MINGLI_BASELINE_ENGINE || process.argv[4] || "";

if (!BASELINE || !fs.existsSync(BASELINE)) {
  console.error("[parity] 需要基准引擎路径：设置环境变量 MINGLI_BASELINE_ENGINE，或作为第 3 个参数传入。");
  console.error("         基准模块需导出 getDailyCheckin(date) 与 baziPillars(date, hour)。");
  process.exit(2);
}

const origin = await import(new URL("file://" + path.resolve(BASELINE).replace(/\\/g, "/")).href);

let checks = 0;
const failures = [];
const same = (label, a, b) => {
  checks++;
  const sa = JSON.stringify(a);
  const sb = JSON.stringify(b);
  if (sa !== sb) failures.push({ label, mine: sa?.slice(0, 200), origin: sb?.slice(0, 200) });
};

const pad = (n) => String(n).padStart(2, "0");
const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

// ---------- 1. 日签：逐年逐日全字段 ----------
let days = 0;
for (let y = START_YEAR; y <= END_YEAR; y++) {
  for (let m = 1; m <= 12; m++) {
    for (let d = 1; d <= daysInMonth(y, m); d++) {
      const date = `${y}-${pad(m)}-${pad(d)}`;
      same(`daily ${date}`, core.getDailyCheckin(date), origin.getDailyCheckin(date));
      days++;
    }
  }
}
console.log(`[parity] 日签: ${days} 天 × 全字段`);

// ---------- 2. 四柱：全日期 × 边界小时 ----------
// 基准引擎的时柱若在 23 点用"当日日干"起，对拍时显式指定对应口径。
// 这里按当天日干（lateZiHour: "same"）比较；本库默认口径为次日日干。
let pillarCases = 0;
for (let y = START_YEAR; y <= END_YEAR; y++) {
  for (let m = 1; m <= 12; m++) {
    for (let d = 1; d <= daysInMonth(y, m); d++) {
      const date = `${y}-${pad(m)}-${pad(d)}`;
      for (const hour of [0, 1, 12, 13, 22, 23]) {
        same(
          `pillars ${date} ${hour}`,
          core.baziPillars(date, hour, { lateZiHour: "same" }),
          origin.baziPillars(date, hour)
        );
        pillarCases++;
      }
    }
  }
}
console.log(`[parity] 四柱: ${pillarCases} 组（含 23 时/子时边界）`);

// ---------- 结论 ----------
console.log(`\n[parity] 共 ${checks} 项对比`);
if (failures.length === 0) {
  console.log("[parity] ✅ 历法/日签层与基准引擎完全一致（逐字节 JSON 相等）");
} else {
  console.log(`[parity] ❌ ${failures.length} 项不一致，前 10 项:`);
  for (const f of failures.slice(0, 10)) {
    console.log(`  - ${f.label}\n      mingli-core: ${f.mine}\n      origin     : ${f.origin}`);
  }
  process.exitCode = 1;
}
