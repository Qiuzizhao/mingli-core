import { getDailyCheckin, baziChart, baziYun, qimenPan, qizhengChart, synastry,
         buildBaziReport, createOpenAiCompatClient, llmEnabled, tenGod, naYin,
         assertReportShape, LlmNotConfiguredError } from "mingli-core";
import { qimenPanByNumber } from "mingli-core/qimen";

const d = getDailyCheckin("2026-02-10");
const aura: string = d.aura;
const yi: string[] = d.yi;

const chart = baziChart({ date: "1995-08-15", time: "14:30", sex: "female" }, { termBoundary: "exact" });
const dayGZ: string = chart.pillars.dayGZ;
const yun = baziYun(chart, { sect: 2, untilYear: 2030 });
const firstDaYun: string = yun.daYun[1].ganZhi;

const pan = qimenPan({ date: "2026-02-10", time: "12:00" }, { method: "置闰" });
const ju: number = pan.ju;
const pan2 = qimenPanByNumber(6, { date: "2026-02-10", time: "12:00" });

const a = qizhengChart({ date: "1995-08-15", time: "14:30", tz: 8 });
const s = synastry(a, a);
const score: number = s.totalScore;

const god = tenGod("甲", "丙");
const ny = naYin("甲子");
assertReportShape("bazi", {});

const llm = createOpenAiCompatClient({ apiKey: "x" });
const ok: boolean = llmEnabled({ llm });
async function run() {
  const report = await buildBaziReport({ date: "1995-08-15", time: "14:30", sex: "female" }, { llm });
  const detail: string = report.coreElem.detail;
  try { await buildBaziReport({ date: "1995-08-15" }, {}); }
  catch (e) { if (e instanceof LlmNotConfiguredError) console.log(e.code); }
  return [detail, aura, yi, dayGZ, firstDaYun, ju, pan2.ju, score, god, ny, ok, pan.cells.length, s.dimensionScore.length];
}
void run;
