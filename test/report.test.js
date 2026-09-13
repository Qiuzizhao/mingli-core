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
  async json() {
    this.calls += 1;
    return typeof payload === "function" ? payload() : payload;
  },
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
      totalScore: 52,
      relationshipAssessment: "综合 52/100。",
      dimensionScore: [
        { score: 3, analysis: "水星相接。", dimension: "默契度" },
        { score: 2, analysis: "木星–太阴冲。", dimension: "支持力" },
        { score: 2, analysis: "土星冲日。", dimension: "长久性" },
        { score: 3, analysis: "金木六合。", dimension: "财富力" },
        { score: 3, analysis: "太阴–水星刑。", dimension: "沟通感" },
      ],
      summary: "整体匹配度中等。",
    },
    trendAnalysis: { summary: "木星入狮子。", keyPeriods: "木土换宫月。" },
  };
  const llm = fakeLlm(qizhengNarrative);
  const report = await buildQizhengReport(
    { people: [{ name: "甲", date: "1995-08-15", time: "14:30" }, { name: "乙", date: "1993-11-02", time: "09:15" }] },
    { llm }
  );

  assert.equal(report.relationship.totalScore, 52);
  assert.equal(report.charts.length, 2);
  assert.equal(report.charts[0].bodies.length, 11);
  assert.ok(report.synastry.aspectCount > 0);
  assert.ok(report.transits.木星);
});

test("LLM 客户端：无 key 时 enabled 为 false（报告层据此报错）", () => {
  const client = createOpenAiCompatClient({});
  assert.equal(client.enabled, false);
  assert.equal(client.model, "deepseek-v4-flash");
  assert.equal(createOpenAiCompatClient({ apiKey: "x" }).enabled, true);
});
