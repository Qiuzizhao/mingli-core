import { baziChart } from "../calendar/pillars.js";
import { solarTermsFor } from "../calendar/jieqi.js";
import { yearGanZhi } from "../calendar/ganzhi.js";
import { assertMinute } from "../utils/validate.js";
import { qimenPan, qimenPanByNumber, toRendererBoard } from "../qimen/index.js";
import { baziYun, daYunOfDate } from "../bazi/yun.js";
import { qizhengChart, synastry } from "../qizheng/chart.js";
import { baziPrompts, qimenPrompts, qizhengPrompts, assertReportShape } from "./schema.js";
import { resolveLlmClient } from "./llm.js";
import { LlmNotConfiguredError } from "./errors.js";
import { chinaReportClock } from "./clock.js";
import { qizhengTransitText } from "./transits.js";

/**
 * 报告生成器（内容层）。
 *
 * 契约很简单：
 *   1) 排盘/星盘全部来自确定性算法，随报告一起返回，与 LLM 无关；
 *   2) 解读文案**必须**由 LLM 生成——未配置 LLM 直接抛 LlmNotConfiguredError；
 *   3) LLM 调用失败 / 超时 / 返回结构不完整，一律抛错（ReportShapeError 或原错误），
 *      **不存在**"降级成模板"这条路径；
 *   4) 校验通过的结构才能返回，保证前端渲染器永远拿到完整字段。
 */

/** 是否已配置可用的 LLM 客户端（供调用方做前置检查，例如后台健康检查/禁用入口） */
export function llmEnabled(opts = {}) {
  const client = resolveLlmClient(opts.llm);
  return Boolean(client && client.enabled);
}

function requireLlmClient(opts) {
  const client = resolveLlmClient(opts.llm);
  if (!client || !client.enabled) throw new LlmNotConfiguredError();
  return client;
}

/** 取客户端（未配置就抛错）+ 调模型 + 结构校验 */
async function generateNarrative({ context, prompts, opts }) {
  const client = requireLlmClient(opts);
  const raw = await client.json(prompts.system, prompts.user, context);
  return assertReportShape(context.kind, raw);
}

/**
 * 八字报告。
 * @param {object} input 见 baziChart
 * @param {object} [opts] { llm, chart?, yun?, sex?, sect?, termBoundary?, lateZiHour?, now? }
 */
export async function buildBaziReport(input = {}, opts = {}) {
  const chart = opts.chart || baziChart(input, opts);
  let yun = opts.yun ?? null;
  if (!yun && (chart.input.sex || opts.sex)) {
    yun = baziYun(chart, { sex: opts.sex ?? chart.input.sex, sect: opts.sect });
  }
  const { date, time } = chinaReportClock(opts.now);
  const calendarYear = Number(date.slice(0, 4));
  const lichun = solarTermsFor(calendarYear).立春;
  const year = `${date} ${time}` < lichun.time ? calendarYear - 1 : calendarYear;
  const daYun = yun ? daYunOfDate(yun, date) : null;
  const currentLuck = {
    date, time,
    liuNian: { year, ganZhi: yearGanZhi(year) },
    daYun: daYun && { index: daYun.index, ganZhi: daYun.ganZhi, startDate: daYun.startDate, endDate: daYun.endDate },
  };
  const narrative = await generateNarrative({
    context: { kind: "bazi", chart, yun, currentLuck },
    prompts: baziPrompts({ chart, input: chart.input, yun, currentLuck }),
    opts,
  });
  return { ...narrative, chart, yun, currentLuck };
}

/**
 * 奇门报告（一事一问）——基于真实时家奇门起局。
 *
 * @param {object} input { question, date, time, number }
 * @param {object} [opts] { llm, pan?, method?, lateZiHour?, now? }
 */
export async function buildQimenReport(input = {}, opts = {}) {
  const question = input.question || "一事一问";
  const now = chinaReportClock(opts.now);
  const date = input.date || now.date;
  const time = input.time || now.time;

  const pan = opts.pan || (input.number != null
    ? qimenPanByNumber(input.number, { date, time }, opts)
    : qimenPan({ date, time }, opts));

  const narrative = await generateNarrative({
    context: { kind: "qimen", question, pan },
    prompts: qimenPrompts({ question, pan }),
    opts,
  });
  return {
    ...narrative,
    yiMa: pan.yiMa,
    qimenDetail: toRendererBoard(pan),
    pan,
    question,
  };
}

/**
 * 七政四余合盘报告——基于真实星曜位置与真实相位统计。
 *
 * @param {object} input { people:[{name,date,time,hour,minute,place,sex,tz}], relationship }
 * @param {object} [opts] { llm, now? }
 */
export async function buildQizhengReport(input = {}, opts = {}) {
  const client = requireLlmClient(opts);
  const { people } = input;
  if (!Array.isArray(people) || people.length !== 2 || !people[0]?.date || !people[1]?.date) {
    throw new TypeError("七政四余合盘需要两人的出生日期");
  }
  const relationship = input.relationship || "romance";

  const chartOf = (p) => {
    if (p.tz !== undefined && (!Number.isFinite(p.tz) || Math.abs(p.tz) > 14)) {
      throw new RangeError("时区偏移应在 -14 至 +14 小时之间");
    }
    const { date, time, hour, minute, tz } = p;
    return qizhengChart({ date, time, hour, minute: time === undefined ? assertMinute(minute ?? 0) : undefined, tz });
  };
  const charts = people.map(chartOf);
  const pair = synastry(charts[0], charts[1]);

  // 当前流曜（木星/土星所在宫），作为趋势段的真实依据
  let transits = null;
  try {
    const { date, time } = chinaReportClock(opts.now);
    const sky = qizhengChart({ date, time, tz: 8 });
    const { 木星: jupiter, 土星: saturn } = sky.byName;
    transits = {
      木星: jupiter.sign, 土星: saturn.sign, date, time,
      signBoundaries: { 木星: jupiter.signBoundary, 土星: saturn.signBoundary },
    };
  } catch {
    transits = null;
  }

  const prompts = qizhengPrompts({ people, relationship, charts, synastry: pair, transits });
  const transitNote = qizhengTransitText(transits);
  const raw = await client.json(prompts.system, prompts.user, {
    kind: "qizheng", people, charts, synastry: pair, transits, transitNote,
  });
  const supplied = raw?.relationship?.dimensionScore;
  const analyses = Array.isArray(supplied) && supplied.length === pair.dimensionScore.length
    ? new Map(supplied.map((entry) => [entry?.dimension, entry?.analysis]))
    : new Map();
  const narrative = assertReportShape("qizheng", {
    ...raw,
    relationship: {
      ...raw?.relationship,
      totalScore: pair.totalScore,
      estimated: pair.estimated,
      assumedPeople: pair.assumedPeople,
      dimensionScore: pair.dimensionScore.map(({ dimension, score }) => ({
        dimension, score, analysis: analyses.get(dimension),
      })),
    },
  });
  if (pair.estimated) {
    const peopleLabel = pair.assumedPeople.map((index) => `第${index}方`).join("、");
    narrative.relationship.summary = `${peopleLabel}出生时刻缺省，合盘评分为暂估。 ${narrative.relationship.summary}`;
  }
  return {
    ...narrative, charts, synastry: pair, transits,
    trendAnalysis: { ...narrative.trendAnalysis, transitNote },
  };
}
