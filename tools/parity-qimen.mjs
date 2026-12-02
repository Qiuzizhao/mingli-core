#!/usr/bin/env node
/**
 * 奇门排盘结构自检：在全时间轴上验证排盘规则的不变量。
 *
 * 为什么用不变量：奇门流派多、公开可比对的真值样本少，但排盘本身有强约束
 * （九宫各有一干、九星八门八神各出现一次、值符随时干、值使即值符宫之门……）。
 * 这些约束一旦被破坏必然是算法错误；反之全部成立则排盘结构自洽。
 *
 * 另附：二十四节气三元局数表的完整性、阴阳遁归属、符头与三元对应关系。
 *
 * 用法: node tools/parity-qimen.mjs [startYear] [endYear] [stepHours] [拆补|置闰]
 */
import {
  qimenPan,
  YI_QI_ORDER,
  NUM_STAR,
  NUM_DOOR,
  SHEN8,
  JU_TABLE,
  YANG_DUN_TERMS,
  fuTou,
  xunIndex,
  ZHI_PALACE,
} from "../src/index.js";
import { SOLAR_TERMS } from "../src/calendar/jieqi.js";

const START_YEAR = Number(process.argv[2]) || 1990;
const END_YEAR = Number(process.argv[3]) || 2035;
const STEP_HOURS = Number(process.argv[4]) || 7;
const METHOD = process.argv[5] || "拆补";
if (!["拆补", "置闰"].includes(METHOD)) throw new TypeError("定局方法应为拆补或置闰");

const failures = [];
let pans = 0;
let leapPans = 0;
let checks = 0;
const bad = (msg, pan) => failures.push(`${msg} @ ${pan.date} ${pan.time}`);
const assert_ = (cond, msg, pan) => {
  checks++;
  if (!cond) bad(msg, pan);
};

const msDay = 86400000;
let cursor = Date.UTC(START_YEAR, 0, 1, 0);
const end = Date.UTC(END_YEAR, 11, 31, 23);
const pad = (n) => String(n).padStart(2, "0");

while (cursor <= end) {
  const dt = new Date(cursor);
  const date = `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
  const time = `${pad(dt.getUTCHours())}:00`;
  let pan;
  try {
    pan = qimenPan({ date, time }, { method: METHOD });
  } catch (e) {
    failures.push(`起局抛错 ${date} ${time}: ${e.message}`);
    cursor += STEP_HOURS * 3600000;
    continue;
  }
  pans++;
  if (pan.leap) leapPans++;

  // 1. 地盘：九宫各一干，且恰为六仪三奇的一个排列
  const diSet = pan.cells.map((c) => c.earthGan).sort().join("");
  assert_(diSet === [...YI_QI_ORDER].sort().join(""), "地盘九干不成排列", pan);

  // 2. 天盘：同样是一个排列（转盘只是重排）
  const tianSet = pan.cells.flatMap((c) => [c.skyGan, c.guestSkyGan]).sort().join("");
  assert_(tianSet === diSet, "天盘九干不是地盘的重排", pan);

  // 3. 九星各一次
  const stars = pan.cells.flatMap((c) => [c.star, c.guestStar]).filter(Boolean).sort().join(",");
  assert_(stars === Object.values(NUM_STAR).sort().join(","), "九星缺失或重复", pan);
  assert_(pan.cells.some((c) => c.star === "天芮" && c.guestStar === "天禽" && c.guestSkyGan === pan.byNum[5].earthGan), "天禽或中五干未随天芮", pan);
  assert_(!pan.byNum[5].star && !pan.byNum[5].skyGan, "中宫仍有天盘星或干", pan);

  // 4. 八门各一次（中宫无门）
  const doors = pan.cells.filter((c) => c.door).map((c) => c.door).sort().join(",");
  assert_(doors === Object.values(NUM_DOOR).sort().join(","), "八门缺失或重复", pan);
  assert_(!pan.byNum[5].door, "中宫不应有门", pan);

  // 5. 八神各一次（中宫无神）
  const shens = pan.cells.filter((c) => c.shen).map((c) => c.shen).sort().join(",");
  assert_(shens === [...SHEN8].sort().join(","), "八神缺失或重复", pan);

  // 6. 值符星必落时干所在地盘宫（"值符随时干"）
  const fuCell = pan.byNum[pan.zhiFu.landingNum];
  const hourHost = pan.hourGanPalace.num === 5 ? 2 : pan.hourGanPalace.num;
  assert_(fuCell.num === hourHost && [fuCell.star, fuCell.guestStar].includes(pan.zhiFu.star), "值符星未落在时干宫", pan);
  assert_(fuCell.shen === "值符", "八神值符未随值符星", pan);

  // 7. 值使门 = 值符宫（中宫则寄坤二）的（地盘）八门，且必落八宫中
  assert_(pan.zhiShi.door === NUM_DOOR[pan.zhiFu.seat], "值使门取值错误", pan);
  const doorStep = (pan.yang ? 1 : -1) * xunIndex(pan.hourGZ);
  const doorPalace = (pan.zhiFu.num - 1 + doorStep + 9) % 9 + 1;
  assert_(pan.zhiShi.landingNum === (doorPalace === 5 ? 2 : doorPalace), "值使未按九宫数时", pan);
  assert_(pan.byNum[pan.zhiShi.landingNum].door === pan.zhiShi.door, "值使门与盘面不符", pan);

  // 8. 局数与阴阳遁
  assert_(pan.ju >= 1 && pan.ju <= 9, "局数越界", pan);
  assert_(pan.dun === (YANG_DUN_TERMS.has(pan.usedTerm) ? "阳遁" : "阴遁"), "阴阳遁与节气不符", pan);
  assert_(JU_TABLE[pan.usedTerm].includes(pan.ju), "局数不在该节气三元表中", pan);
  assert_(!pan.leap || (METHOD === "置闰" && ["大雪", "芒种"].includes(pan.usedTerm)), "闰局节气异常", pan);

  // 9. 值符宫 = 旬首六仪所在地盘宫
  const shouPalace = pan.cells.find((c) => c.earthGan === pan.xunYi);
  assert_(shouPalace && shouPalace.num === pan.zhiFu.num, "值符宫与旬首六仪落宫不一致", pan);

  // 10. 空亡二支、宫位映射有效
  assert_(pan.kong.zhi.length === 2, "空亡应为二支", pan);
  for (const z of pan.kong.zhi) assert_(typeof ZHI_PALACE[z] === "number", "空亡支无对应宫", pan);
  assert_(pan.yiMa.palace && pan.yiMa.num !== 5, "驿马落宫异常", pan);

  cursor += STEP_HOURS * 3600000;
}

// ---------- 局数表与符头规则 ----------
let tableChecks = 0;
for (const term of SOLAR_TERMS) {
  const row = JU_TABLE[term];
  tableChecks++;
  if (!row || row.length !== 3 || row.some((j) => j < 1 || j > 9)) {
    failures.push(`局数表异常: ${term}`);
  }
}
// 口诀校验：冬至一七四 / 小寒二八五 / 大寒三九六 / 立春八五二 / 雨水九六三 / 惊蛰一七四
const MNEMONIC = {
  冬至: [1, 7, 4], 小寒: [2, 8, 5], 大寒: [3, 9, 6], 立春: [8, 5, 2], 雨水: [9, 6, 3], 惊蛰: [1, 7, 4],
  春分: [3, 9, 6], 清明: [4, 1, 7], 谷雨: [5, 2, 8], 立夏: [4, 1, 7], 小满: [5, 2, 8], 芒种: [6, 3, 9],
  夏至: [9, 3, 6], 小暑: [8, 2, 5], 大暑: [7, 1, 4], 立秋: [2, 5, 8], 处暑: [1, 4, 7], 白露: [9, 3, 6],
  秋分: [7, 1, 4], 寒露: [6, 9, 3], 霜降: [5, 8, 2], 立冬: [6, 9, 3], 小雪: [5, 8, 2], 大雪: [4, 7, 1],
};
let mnemonicOk = true;
for (const [term, row] of Object.entries(MNEMONIC)) {
  if (JSON.stringify(JU_TABLE[term]) !== JSON.stringify(row)) mnemonicOk = false;
}
console.log(`[qimen] 二十四节气三元局数表: ${mnemonicOk ? "与口诀一致 ✅" : "与口诀不符 ❌"}`);

// 符头与三元：抽查全年每一天，符头地支与三元必须自洽
let fuChecks = 0;
for (let y = START_YEAR; y <= Math.min(END_YEAR, START_YEAR + 5); y++) {
  for (let i = 0; i < 365; i++) {
    const dt = new Date(Date.UTC(y, 0, 1 + i));
    const d = `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
    const f = fuTou(d);
    const expect = ["子", "午", "卯", "酉"].includes(f.gz[1]) ? "上元" : ["寅", "申", "巳", "亥"].includes(f.gz[1]) ? "中元" : "下元";
    if (f.yuanName !== expect) failures.push(`符头三元不符 ${d} ${f.gz}`);
    if (Math.abs(f.daysBefore) > 9) failures.push(`符头过远 ${d}`);
    fuChecks++;
  }
}

console.log(`[qimen] 排盘自检: ${pans} 盘 / ${checks} 项不变量`);
console.log(`[qimen] 符头抽查: ${fuChecks} 天`);
if (!mnemonicOk) failures.push("局数表与口诀不符");
console.log(`[qimen] 定局口径: ${METHOD}，其中闰局 ${leapPans} 盘`);
if (failures.length === 0) {
  console.log("[qimen] ✅ 全部结构不变量成立");
} else {
  console.log(`[qimen] ❌ ${failures.length} 项异常，前 10 项：`);
  for (const f of failures.slice(0, 10)) console.log("  - " + f);
  process.exitCode = 1;
}
