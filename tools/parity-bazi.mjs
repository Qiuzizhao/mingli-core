#!/usr/bin/env node
/**
 * 八字扩展能力对拍：mingli-core vs lunar-javascript（独立实现的权威万年历/命理库）。
 *
 * 对拍内容：纳音、旬空、十二长生、命宫/胎元/身宫/胎息、起运、大运干支与年份年龄、流年干支。
 * 采用 exact（交节时刻）口径——因为 lunar 的月柱/大运用时刻级月柱，与我们的默认日期级不同。
 *
 * 用法: node tools/parity-bazi.mjs [stepDays] [startYear] [endYear]
 */
import { Solar } from "lunar-javascript";
import {
  baziChart,
  baziYun,
  qiYun,
} from "../src/index.js";

const STEP = Number(process.argv[2]) || 11; // 采样步长（天）
const START_YEAR = Number(process.argv[3]) || 1950;
const END_YEAR = Number(process.argv[4]) || 2050;
const HOURS = [1, 9, 14, 23];

const pad = (n) => String(n).padStart(2, "0");
let checks = 0;
const failures = [];
const fail = (label, mine, ref) => failures.push({ label, mine: JSON.stringify(mine), ref: JSON.stringify(ref) });
const eq = (label, mine, ref) => {
  checks++;
  if (JSON.stringify(mine) !== JSON.stringify(ref)) fail(label, mine, ref);
};

const msDay = 86400000;
let cursor = Date.UTC(START_YEAR, 0, 1);
const end = Date.UTC(END_YEAR, 11, 31);
let charts = 0;

while (cursor <= end) {
  const dt = new Date(cursor);
  const y = dt.getUTCFullYear();
  const mo = dt.getUTCMonth() + 1;
  const d = dt.getUTCDate();
  const date = `${y}-${pad(mo)}-${pad(d)}`;

  for (const hour of HOURS) {
    const time = `${pad(hour)}:30`;
    const chart = baziChart({ date, time }, { termBoundary: "exact" });
    const lunar = Solar.fromYmdHms(y, mo, d, hour, 30, 0).getLunar();
    const ec = lunar.getEightChar();
    charts++;

    // 四柱（对拍 lunar 默认流派）
    eq(`pillars ${date} ${time}`, chart.pillars, {
      yearGZ: ec.getYear(),
      monthGZ: ec.getMonth(),
      dayGZ: ec.getDay(),
      hourGZ: ec.getTime(),
    });
    // 纳音
    eq(`nayin ${date} ${time}`, chart.naYin, {
      年柱: ec.getYearNaYin(), 月柱: ec.getMonthNaYin(), 日柱: ec.getDayNaYin(), 时柱: ec.getTimeNaYin(),
    });
    // 旬空
    eq(`xunkong ${date} ${time}`, chart.xunKong, {
      年柱: ec.getYearXunKong(), 月柱: ec.getMonthXunKong(), 日柱: ec.getDayXunKong(), 时柱: ec.getTimeXunKong(),
    });
    // 十二长生（lunar 以日干对各支）
    eq(`changSheng ${date} ${time}`, chart.changSheng, {
      年柱: ec.getYearDiShi(), 月柱: ec.getMonthDiShi(), 日柱: ec.getDayDiShi(), 时柱: ec.getTimeDiShi(),
    });
    // 命宫/胎元/身宫/胎息
    eq(`gongwei ${date} ${time}`, {
      胎元: chart.gongWei.胎元, 命宫: chart.gongWei.命宫, 身宫: chart.gongWei.身宫, 胎息: chart.gongWei.胎息,
    }, {
      胎元: ec.getTaiYuan(), 命宫: ec.getMingGong(), 身宫: ec.getShenGong(), 胎息: ec.getTaiXi(),
    });

    // 起运 + 大运 + 流年（男女各一次）
    for (const [gender, lunarGender] of [["male", 1], ["female", 0]]) {
      const yun = baziYun(chart, { sex: gender, daYunCount: 8, liuNianPerDaYun: 10 });
      const ly = ec.getYun(lunarGender);
      for (const sect of [1, 2]) {
        const actual = sect === 1 ? yun.qiYun : qiYun(date, time, yun.forward, sect);
        const reference = sect === 1 ? ly : ec.getYun(lunarGender, sect);
        eq(`qiyun ${date} ${time} ${gender} sect${sect}`,
          [actual.year, actual.month, actual.day, actual.hour, actual.startSolar],
          [reference.getStartYear(), reference.getStartMonth(), reference.getStartDay(), reference.getStartHour(), reference.getStartSolar().toYmd()]);
      }
      const lDaYun = ly.getDaYun(9);
      eq(`pre-yun ${date} ${time} ${gender}`, yun.daYun[0].liuNian.map((x) => x.year),
        lDaYun[0].getLiuNian(10).slice(0, 10).map((x) => x.getYear()));
      eq(`dayun ${date} ${time} ${gender}`,
        yun.daYun.map((x) => [x.ganZhi, x.startYear, x.endYear, x.startAge, x.endAge]),
        lDaYun.map((x) => [x.getGanZhi(), x.getStartYear(), x.getEndYear(), x.getStartAge(), x.getEndAge()]));
      // 流年（取第 1 步大运的十年）
      const lLiuNian = lDaYun[1].getLiuNian(10);
      eq(`liunian ${date} ${time} ${gender}`,
        yun.daYun[1].liuNian.map((x) => [x.year, x.age, x.ganZhi]),
        lLiuNian.map((x) => [x.getYear(), x.getAge(), x.getGanZhi()]));
    }
  }
  cursor += STEP * msDay;
}

console.log(`[parity-bazi] 采样 ${charts} 个出生时刻（${START_YEAR}-${END_YEAR}，每 ${STEP} 天 × ${HOURS.length} 个时辰 × 2 性别）`);
console.log(`[parity-bazi] 共 ${checks} 项对比`);
if (failures.length === 0) {
  console.log("[parity-bazi] ✅ 与 lunar-javascript 完全一致");
} else {
  console.log(`[parity-bazi] ❌ ${failures.length} 项不一致，前 8 项：`);
  for (const f of failures.slice(0, 8)) {
    console.log(`  - ${f.label}\n      mingli-core: ${f.mine}\n      lunar      : ${f.ref}`);
  }
  process.exitCode = 1;
}
