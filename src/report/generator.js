import { baziChart } from "../calendar/pillars.js";
import { parseTime } from "../utils/validate.js";
import { qimenPan, qimenPanByNumber, toRendererBoard } from "../qimen/index.js";
import { baziYun } from "../bazi/yun.js";
import { qizhengChart, synastry } from "../qizheng/chart.js";
import { baziPrompts, qimenPrompts, qizhengPrompts, assertReportShape } from "./schema.js";
import { resolveLlmClient } from "./llm.js";
import { LlmNotConfiguredError } from "./errors.js";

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

/** 取客户端（未配置就抛错）+ 调模型 + 结构校验 */
async function generateNarrative({ kind, prompts, opts }) {
  const client = resolveLlmClient(opts.llm);
  if (!client || !client.enabled) throw new LlmNotConfiguredError();
  const raw = await client.json(prompts.system, prompts.user);
  return assertReportShape(kind, raw);
}

/**
 * 八字报告。
 * @param {object} input 见 baziChart
 * @param {object} [opts] { llm, chart?, yun?, sex?, termBoundary?, lateZiHour? }
 */
export async function buildBaziReport(input = {}, opts = {}) {
  const chart = opts.chart || baziChart(input, opts);
  let yun = opts.yun ?? null;
  if (!yun && (chart.input.sex || opts.sex)) {
    yun = baziYun(chart, { sex: opts.sex ?? chart.input.sex });
  }
  const narrative = await generateNarrative({
    kind: "bazi",
    prompts: baziPrompts({ chart, input: chart.input, yun }),
    opts,
  });
  return { ...narrative, chart, yun };
}

/**
 * 奇门报告（一事一问）——基于真实时家奇门起局。
 *
 * @param {object} input { question, date, time, number }
 * @param {object} [opts] { llm, pan?, method?, lateZiHour? }
 */
export async function buildQimenReport(input = {}, opts = {}) {
  const question = input.question || "一事一问";
  const now = new Date();
  const date = input.date || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const time = input.time || `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  const pan = opts.pan || (input.number != null
    ? qimenPanByNumber(input.number, { date, time }, opts)
    : qimenPan({ date, time }, opts));

  const narrative = await generateNarrative({
    kind: "qimen",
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
 * @param {object} [opts] { llm }
 */
export async function buildQizhengReport(input = {}, opts = {}) {
  const people = Array.isArray(input.people) ? input.people : [];
  const relationship = input.relationship || "romance";

  const chartOf = (p) => {
    if (!p || !p.date) return null;
    const hour = p.time !== undefined ? parseTime(p.time).hour : p.hour;
    try {
      return qizhengChart({
        date: p.date,
        hour: hour === undefined ? 12 : Number(hour),
        minute: p.minute ?? (p.time ? parseTime(p.time).minute : 0),
        tz: p.tz,
      });
    } catch {
      return null;
    }
  };
  const charts = [chartOf(people[0]), chartOf(people[1])];
  const pair = charts[0] && charts[1] ? synastry(charts[0], charts[1]) : null;

  // 当前流曜（木星/土星所在宫），作为趋势段的真实依据
  let transits = null;
  try {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const sky = qizhengChart({ date: today, hour: 12 });
    transits = { 木星: sky.byName["木星"].sign, 土星: sky.byName["土星"].sign, date: today };
  } catch {
    transits = null;
  }

  const narrative = await generateNarrative({
    kind: "qizheng",
    prompts: qizhengPrompts({ people, relationship, charts, synastry: pair, transits }),
    opts,
  });
  return { ...narrative, charts, synastry: pair, transits };
}
