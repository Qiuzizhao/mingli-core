import { getDailyCheckin, baziChart, baziYun, daYunOfDate, qimenPan, qizhengChart, synastry,
         buildBaziReport, createOpenAiCompatClient, llmEnabled, tenGod, naYin,
         assertReportShape, LlmNotConfiguredError } from "mingli-core";
import { qimenPanByNumber } from "mingli-core/qimen";
import { qizhengLimitAtAge, qizhengNatalFromShoushi, qizhengMinorLimit } from "mingli-core/qizheng";
import { baziChart as subpathBaziChart, type BaziChart } from "mingli-core/bazi";
import type { DailyCheckin } from "mingli-core/calendar";
import type { ReportContext } from "mingli-core/report";
import lookups from "mingli-core/data/lookups";
// @ts-expect-error qizheng does not export the bazi entry point
import { baziChart as wrongBaziChart } from "mingli-core/qizheng";
// @ts-expect-error calendar does not export synastry
import { synastry as wrongSynastry } from "mingli-core/calendar";

const typedDaily: DailyCheckin = getDailyCheckin("2026-02-10");
const typedBazi: BaziChart = subpathBaziChart({ date: "1995-08-15" });
const typedContext: ReportContext = {
  kind: "bazi", chart: typedBazi, yun: null,
  currentLuck: { date: "2026-12-02", time: "12:00:00", liuNian: { year: 2026, ganZhi: "丙午" }, daYun: null },
};
void [typedDaily, typedContext, lookups.aura, wrongBaziChart, wrongSynastry];

const d = getDailyCheckin("2026-02-10");
const aura: string = d.aura;
const yi: string[] = d.yi;

const chart = baziChart({ date: "1995-08-15", time: "14:30", sex: "female" }, { termBoundary: "exact" });
const dayGZ: string = chart.pillars.dayGZ;
const yun = baziYun(chart, { sect: 2, untilYear: 2030 });
const firstDaYun: string = yun.daYun[1].ganZhi;
const queriedDaYun: string | undefined = daYunOfDate(yun, "2003-07-25")?.ganZhi;

const pan = qimenPan({ date: "2026-02-10", time: "12:00" }, { method: "置闰" });
const ju: number = pan.ju;
const landing: number = pan.zhiShi.landingNum;
const pan2 = qimenPanByNumber(6, { date: "2026-02-10", time: "12:00" });

const a = qizhengChart({ date: "1995-08-15", time: "14:30", tz: 8 });
const closeToSign: boolean = a.日曜.signBoundary.nearBoundary;
const majorHouse = qizhengLimitAtAge(a.natal, 26)?.major.house;
const ancient = qizhengNatalFromShoushi({ sun: { mansion: "虚", degree: 6 }, moon: { mansion: "箕", degree: 4 }, hour: 18 });
const minorHouse = qizhengMinorLimit(ancient, "子", "辰").house;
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
  return [detail, aura, yi, dayGZ, firstDaYun, queriedDaYun, ju, landing, pan2.ju, score, closeToSign, majorHouse, minorHouse, god, ny, ok, pan.cells.length, s.dimensionScore.length];
}
void run;
