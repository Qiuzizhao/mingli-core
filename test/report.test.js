import test from "node:test";
import assert from "node:assert/strict";
import {
  buildBaziReport,
  buildQimenReport,
  buildQizhengReport,
  assertReportShape,
  llmEnabled,
  createOpenAiCompatClient,
  LlmNotConfiguredError,
  ReportShapeError,
} from "../src/index.js";

/** 一份结构完整的八字解读（用来当"模型返回"） */
const baziNarrative = () => ({
  coreElem: {
    detail: "日主戊土生于申月，金旺土泄，宜火土相助。",
    character: ["稳重", "有担当", "注重实效"],
    object: ["事业成就", "关系和谐", "身心平衡"],
    celebrity: ["示例一", "示例二", "示例三"],
  },
  coreMagnetic: { advantage: "执行力强，适合在专业领域深耕。", xishen: "宜用火土相关元素调理。" },
  fourPillars: {
    career: "事业宜稳中求进。",
    Relationship: "感情以沟通为先。",
    Wealth: "财富宜长期主义。",
    Health: "注意作息规律。",
  },
  recommendations: { Strategic: "先立目标再配资源。", Wealth: "储蓄与配置并重。", Energy: "保持运动习惯。" },
  luckCycles: { overview: "当前行丁亥大运。", recent: "近三个月宜观察积累。" },
});

const fakeLlm = (payload) => ({
  kind: "fake",
  model: "fake-model",
  enabled: true,
  calls: 0,
  async json(_system, user, context) {
    this.calls += 1;
    this.user = user;
    this.context = context;
    return typeof payload === "function" ? payload() : payload;
  },
});

test("八字报告按北京时间确定当前运段与立春秒级流年，并提供给模型", async () => {
  const input = { date: "1995-08-15", time: "14:59", sex: "female" };
  const llm = fakeLlm(baziNarrative());
  const run = (now) => buildBaziReport(input, { llm, sect: 2, now: new Date(now) });
  const beforeYun = await run("2023-07-23T15:59:59Z");
  assert.equal(beforeYun.currentLuck.daYun.ganZhi, "丙戌");
  assert.match(llm.user, /当前大运: 丙戌/);
  const afterYun = await run("2023-07-23T16:00:00Z");
  assert.equal(afterYun.currentLuck.daYun.ganZhi, "丁亥");
  assert.match(llm.user, /当前大运: 丁亥（2023-07-24至2033-07-23）/);

  assert.deepEqual((await run("2026-02-03T20:02:07Z")).currentLuck.liuNian, { year: 2025, ganZhi: "乙巳" });
  assert.match(llm.user, /当前流年: 2025年 乙巳/);
  const afterLichun = await run("2026-02-03T20:02:08Z");
  assert.deepEqual(afterLichun.currentLuck.liuNian, { year: 2026, ganZhi: "丙午" });
  assert.match(llm.user, /2026-02-04 04:02:08/);
  assert.match(llm.user, /当前流年: 2026年 丙午/);
  assert.deepEqual(llm.context.currentLuck, afterLichun.currentLuck);
});

test("未配置 LLM：直接抛 LlmNotConfiguredError，绝不产出模板报告", async () => {
  assert.equal(llmEnabled({ llm: createOpenAiCompatClient({}) }), false);
  await assert.rejects(
    () => buildBaziReport({ date: "1995-08-15", time: "14:30" }, { llm: createOpenAiCompatClient({}) }),
    (e) => e instanceof LlmNotConfiguredError && e.code === "LLM_NOT_CONFIGURED"
  );
  await assert.rejects(
    () => buildQimenReport({ question: "换工作吗", date: "2026-02-10", time: "12:00" }),
    (e) => e instanceof LlmNotConfiguredError
  );
  await assert.rejects(() => buildQizhengReport({ people: [] }), (e) => e instanceof LlmNotConfiguredError);
});

test("八字报告：文案全部来自 LLM，盘面数据来自算法", async () => {
  const llm = fakeLlm(baziNarrative());
  const report = await buildBaziReport({ date: "1995-08-15", time: "14:30", sex: "female" }, { llm });

  assert.equal(llm.calls, 1);
  assert.equal(report.coreElem.detail, baziNarrative().coreElem.detail);
  assert.deepEqual(report.coreElem.character, baziNarrative().coreElem.character);
  assert.equal(Object.keys(report.fourPillars).length, 4);
  // 算法侧数据随报告返回
  assert.equal(report.chart.pillars.dayGZ, "戊寅");
  assert.equal(report.yun.daYun[1].ganZhi, "乙酉");
  const minuteReport = await buildBaziReport(
    { date: "1995-08-15", time: "14:59", sex: "female" },
    { llm, sect: 2 }
  );
  assert.equal(minuteReport.yun.startSolar, "2003-07-24");
});

test("结构不完整：抛 ReportShapeError 并列出问题路径（不再用模板补字段）", async () => {
  const partial = baziNarrative();
  delete partial.fourPillars.Wealth;
  partial.coreElem.character = ["只有一个"];
  partial.coreMagnetic.xishen = "   ";
  const llm = fakeLlm(partial);

  await assert.rejects(
    () => buildBaziReport({ date: "1995-08-15", time: "14:30", sex: "female" }, { llm }),
    (e) => {
      assert.ok(e instanceof ReportShapeError);
      assert.equal(e.code, "REPORT_SHAPE_INVALID");
      const joined = e.problems.join(" ");
      assert.match(joined, /fourPillars\.Wealth/);
      assert.match(joined, /coreElem\.character/);
      assert.match(joined, /coreMagnetic\.xishen/);
      return true;
    }
  );
});

test("LLM 调用失败：原样抛出，不吞错、不兜底", async () => {
  const brokenLlm = {
    enabled: true,
    async json() {
      throw new Error("HTTP 503");
    },
  };
  await assert.rejects(
    () => buildBaziReport({ date: "1995-08-15", time: "14:30", sex: "female" }, { llm: brokenLlm }),
    /HTTP 503/
  );
});

test("结构校验：数组长度、类型、缺失字段都会被拦下", () => {
  const ok = assertReportShape("bazi", baziNarrative());
  assert.equal(ok.coreElem.character.length, 3);

  assert.throws(() => assertReportShape("bazi", null), ReportShapeError);
  assert.throws(() => assertReportShape("qimen", { Summary: "只有摘要" }), ReportShapeError);
  assert.throws(
    () =>
      assertReportShape("qizheng", {
        profile: {
          AProfile: { personality: "a", degreeAnalysis: "b", lovePerspective: "c" },
          BProfile: { personality: "a", degreeAnalysis: "b", lovePerspective: "c" },
        },
        Analysis: { part1: { energyFoundation: "a", interactionPoints: "b" }, part2: { riskAlerts: "a", spiritualBlessings: "b" } },
        relationship: {
          totalScore: "60",
          relationshipAssessment: "一般",
          dimensionScore: [{ score: 3, analysis: "x", dimension: "默契度" }],
          summary: "s",
        },
        trendAnalysis: { summary: "a", keyPeriods: "b" },
      }),
    (e) => e instanceof ReportShapeError && e.problems.some((p) => p.includes("totalScore"))
  );
});

test("奇门报告：真盘 + LLM 文案，盘面字段由算法保证", async () => {
  const qimenNarrative = {
    Summary: "就「换工作」这盘看，值符天心落离宫，宜先谈定再动。",
    Overview: { gongwei: "离九宫：天心当位。", interpretation: "开门临乾六宫，事在决断。" },
    CoreSolution: { Guidance: "先明确边界。", KeyTiming: "未来 7-14 天。", BalancingPlan: "避坤方发力。" },
    IndepthAnalysis: {
      trendPrediction: "短期波动。",
      objectiveInsight: "核心在节奏。",
      consultantSummary: "小步试错。",
      environmentEnergy: "偏动态。",
      strategicGuidance: "30 天复盘。",
    },
  };
  const llm = fakeLlm(qimenNarrative);
  const report = await buildQimenReport({ question: "换工作吗", date: "2026-02-10", time: "12:00" }, { llm });

  assert.equal(report.Summary, qimenNarrative.Summary);
  // 以下全部来自真算法，与 LLM 无关
  assert.equal(report.pan.dun, "阳遁");
  assert.equal(report.pan.ju, 5);
  assert.equal(report.pan.zhiFu.star, "天心");
  assert.equal(report.pan.zhiShi.door, "开门");
  assert.equal(report.qimenDetail.length, 9);
  assert.equal(report.question, "换工作吗");

  const now = new Date("2026-12-21T20:50:15Z");
  const priorTZ = process.env.TZ;
  try {
    for (const tz of ["UTC", "America/Los_Angeles"]) {
      process.env.TZ = tz;
      const current = await buildQimenReport({}, { llm, now });
      assert.equal(current.pan.date, "2026-12-22");
      assert.equal(current.pan.time, "04:50:15");
      assert.equal(current.pan.term.name, "冬至");
    }
  } finally {
    if (priorTZ === undefined) delete process.env.TZ;
    else process.env.TZ = priorTZ;
  }
});

test("七政四余报告：星盘与合盘评分来自真实星历", async () => {
  const qizhengNarrative = {
    profile: {
      AProfile: { personality: "甲：日曜狮子宫。", degreeAnalysis: "命度入星宿。", lovePerspective: "重沟通。" },
      BProfile: { personality: "乙：日曜天蝎宫。", degreeAnalysis: "命度入角宿。", lovePerspective: "重稳定。" },
    },
    Analysis: {
      part1: { energyFoundation: "共 33 组入相。", interactionPoints: "水星–太阳六合。" },
      part2: { riskAlerts: "注意太阳–土星冲。", spiritualBlessings: "金木相接。" },
    },
    relationship: {
      totalScore: 999,
      relationshipAssessment: "有互补，也需要磨合。",
      dimensionScore: [
        { score: 999, analysis: "水星相接。", dimension: "默契度" },
        { analysis: "木星–太阴冲。", dimension: "支持力" },
        { score: 2, analysis: "土星冲日。", dimension: "长久性" },
        { score: 3, analysis: "金木六合。", dimension: "财富力" },
        { score: 3, analysis: "太阴–水星刑。", dimension: "沟通感" },
      ],
      summary: "整体匹配度中等。",
    },
    trendAnalysis: { summary: "木星入狮子。", keyPeriods: "木土换宫月。" },
  };
  qizhengNarrative.relationship.dimensionScore.reverse();
  const llm = fakeLlm(qizhengNarrative);
  const report = await buildQizhengReport(
    { people: [{ name: "甲", date: "1995-08-15", time: "14:30" }, { name: "乙", date: "1993-11-02", time: "09:15" }] },
    { llm, now: new Date("2026-01-01T16:05:00Z") }
  );

  assert.equal(report.relationship.totalScore, 52);
  assert.equal(report.relationship.totalScore, report.synastry.totalScore);
  assert.deepEqual(
    report.relationship.dimensionScore.map(({ dimension, score }) => [dimension, score]),
    report.synastry.dimensionScore.map(({ dimension, score }) => [dimension, score])
  );
  assert.equal(report.relationship.dimensionScore[0].analysis, "水星相接。");
  assert.equal(report.charts.length, 2);
  assert.equal(report.charts[0].bodies.length, 11);
  assert.ok(report.synastry.aspectCount > 0);
  assert.ok(report.transits.木星);
  assert.equal(report.transits.date, "2026-01-02");
  assert.equal(report.transits.time, "00:05:00");
  const beforeIngress = await buildQizhengReport(
    { people: [{ date: "1995-08-15", time: "14:30" }, { date: "1993-11-02", time: "09:15" }] },
    { llm, now: new Date("2024-05-25T22:30:19Z") }
  );
  assert.equal(beforeIngress.transits.木星, "金牛");
  assert.equal(beforeIngress.transits.time, "06:30:19");
  assert.equal(beforeIngress.transits.signBoundaries.木星.nearBoundary, false);
  const close = await buildQizhengReport(
    { people: [{ date: "1995-08-15", time: "14:30" }, { date: "1993-11-02", time: "09:15" }] },
    { llm, now: new Date("2024-05-25T23:16:00Z") }
  );
  assert.equal(close.transits.木星, "金牛");
  assert.equal(close.transits.signBoundaries.木星.nearBoundary, true);
  assert.equal(close.transits.signBoundaries.木星.adjacent, "双子");
  assert.match(llm.user, /木星在金牛宫（临双子界，归属可能变化）/);
  assert.match(close.trendAnalysis.transitNote, /木星在金牛宫（临双子界，归属可能变化）/);
  assert.equal(close.trendAnalysis.transitNote, llm.context.transitNote);
  assert.equal(report.relationship.estimated, false);

  const people = [{ date: "1995-08-15" }, { date: "1993-11-02", time: "09:15" }];
  const estimated = await buildQizhengReport({ people }, { llm });
  assert.equal(estimated.charts[0].input.time, "12:00");
  assert.equal(estimated.relationship.estimated, true);
  assert.deepEqual(estimated.relationship.assumedPeople, [1]);
  assert.equal(estimated.synastry.estimated, true);
  assert.match(estimated.relationship.summary, /第1方.*暂估/);
  const explicit = await buildQizhengReport({ people: [{ ...people[0], time: "16:00" }, people[1]] }, { llm });
  assert.equal(explicit.relationship.estimated, false);
  assert.notEqual(estimated.relationship.totalScore, explicit.relationship.totalScore);
});

test("七政四余报告：缺失或无效的出生资料在调用模型前报错", async () => {
  const llm = fakeLlm({});
  const valid = { date: "1993-11-02", time: "09:15" };
  await assert.rejects(() => buildQizhengReport({ people: [valid] }, { llm }), TypeError);
  await assert.rejects(() => buildQizhengReport({ people: [{ date: "1995-02-30" }, valid] }, { llm }), RangeError);
  await assert.rejects(() => buildQizhengReport({ people: [{ ...valid, tz: 20 }, valid] }, { llm }), RangeError);
  assert.equal(llm.calls, 0);
});

test("LLM 客户端：无 key 时 enabled 为 false（报告层据此报错）", () => {
  const client = createOpenAiCompatClient({});
  assert.equal(client.enabled, false);
  assert.equal(client.model, "deepseek-flash");
  assert.equal(createOpenAiCompatClient({ apiKey: "x" }).enabled, true);
});

test("LLM 超时覆盖已收到响应头之后的成功与错误响应体", { timeout: 2000 }, async () => {
  for (const status of [200, 503]) {
    const client = createOpenAiCompatClient({
      apiKey: "test",
      timeoutMs: 20,
      async fetchImpl(_url, { signal }) {
        return new Response(new ReadableStream({
          start(controller) {
            signal.addEventListener("abort", () => controller.error(signal.reason), { once: true });
          },
        }), { status });
      },
    });
    await assert.rejects(() => client.json("system", "user"), { name: "AbortError" });
  }
});
