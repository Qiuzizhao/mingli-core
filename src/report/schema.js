import { ReportShapeError } from "./errors.js";
import { qizhengTransitText } from "./transits.js";

/**
 * 报告输出 schema 与结构校验。
 *
 * 这里**只有结构约束，没有任何兜底文案**：
 *   LLM 必须把 schema 填满，缺字段 / 空串 / 类型不对 → 直接抛 ReportShapeError。
 *   这样前端渲染器永远拿到完整结构，而用户永远不会拿到一份"模板假报告"。
 *
 * 字段名与结果页渲染器严格对齐（coreElem/coreMagnetic/fourPillars/… 、
 * Summary/Overview/CoreSolution/IndepthAnalysis 、profile/Analysis/relationship/trendAnalysis）。
 */

/** 八字报告结构 */
export const BAZI_SHAPE = {
  coreElem: { detail: "string", character: "string[3]", object: "string[3]", celebrity: "string[3]" },
  coreMagnetic: { advantage: "string", xishen: "string" },
  fourPillars: { career: "string", Relationship: "string", Wealth: "string", Health: "string" },
  recommendations: { Strategic: "string", Wealth: "string", Energy: "string" },
  luckCycles: { overview: "string", recent: "string" },
};

/** 奇门报告结构 */
export const QIMEN_SHAPE = {
  Summary: "string",
  Overview: { gongwei: "string", interpretation: "string" },
  CoreSolution: { Guidance: "string", KeyTiming: "string", BalancingPlan: "string" },
  IndepthAnalysis: {
    trendPrediction: "string",
    objectiveInsight: "string",
    consultantSummary: "string",
    environmentEnergy: "string",
    strategicGuidance: "string",
  },
};

/** 七政四余合盘报告结构 */
export const QIZHENG_SHAPE = {
  profile: {
    AProfile: { personality: "string", degreeAnalysis: "string", lovePerspective: "string" },
    BProfile: { personality: "string", degreeAnalysis: "string", lovePerspective: "string" },
  },
  Analysis: {
    part1: { energyFoundation: "string", interactionPoints: "string" },
    part2: { riskAlerts: "string", spiritualBlessings: "string" },
  },
  relationship: {
    totalScore: "number",
    relationshipAssessment: "string",
    dimensionScore: { type: "array", length: 5, items: { score: "number", analysis: "string", dimension: "string" } },
    summary: "string",
  },
  trendAnalysis: { summary: "string", keyPeriods: "string" },
};

export const REPORT_SHAPES = { bazi: BAZI_SHAPE, qimen: QIMEN_SHAPE, qizheng: QIZHENG_SHAPE };

const isNonEmptyString = (v) => typeof v === "string" && v.trim().length > 0;

/** 递归校验：把问题收集成可读路径列表 */
function checkNode(spec, value, path, problems) {
  if (typeof spec === "string") {
    const arrayMatch = spec.match(/^(\w+)\[(\d+)\]$/);
    if (arrayMatch) {
      const [, itemType, len] = arrayMatch;
      const n = Number(len);
      if (!Array.isArray(value)) {
        problems.push(`${path} 应为长度 ${n} 的数组`);
        return;
      }
      if (value.length !== n) problems.push(`${path} 长度应为 ${n}，实为 ${value.length}`);
      value.forEach((v, i) => {
        if (itemType === "string" && !isNonEmptyString(v)) problems.push(`${path}[${i}] 应为非空字符串`);
      });
      return;
    }
    if (spec === "string") {
      if (!isNonEmptyString(value)) problems.push(`${path} 应为非空字符串`);
      return;
    }
    if (spec === "number") {
      if (typeof value !== "number" || !Number.isFinite(value)) problems.push(`${path} 应为有限数值`);
      return;
    }
    return;
  }

  if (spec && spec.type === "array") {
    if (!Array.isArray(value)) {
      problems.push(`${path} 应为数组`);
      return;
    }
    if (spec.length !== undefined && value.length !== spec.length) {
      problems.push(`${path} 长度应为 ${spec.length}，实为 ${value.length}`);
    }
    value.forEach((item, i) => checkNode(spec.items || {}, item, `${path}[${i}]`, problems));
    return;
  }

  if (spec && typeof spec === "object") {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      problems.push(`${path} 应为对象`);
      return;
    }
    for (const [key, sub] of Object.entries(spec)) checkNode(sub, value[key], path ? `${path}.${key}` : key, problems);
  }
}

/**
 * 校验 LLM 输出是否满足指定模块的 schema。
 * @param {"bazi"|"qimen"|"qizheng"} kind
 * @param {unknown} data LLM 返回的 JSON 对象
 * @returns {object} 校验通过的原对象
 * @throws {ReportShapeError}
 */
export function assertReportShape(kind, data) {
  const shape = REPORT_SHAPES[kind];
  if (!shape) throw new TypeError(`未知报告类型: ${kind}`);
  if (!data || typeof data !== "object") throw new ReportShapeError(["返回值不是对象"], data);
  const problems = [];
  checkNode(shape, data, "", problems);
  if (problems.length) throw new ReportShapeError(problems, data);
  return data;
}

// ---------------------------------------------------------------- 提示词

/** 八字提示词 */
export function baziPrompts({ chart, input, yun = null, currentLuck = null }) {
  const yunLine = yun
    ? `\n大运: ${yun.daYun.filter((d) => d.ganZhi).slice(0, 8).map((d) => `${d.ganZhi}(${d.startAge}-${d.endAge}岁)`).join(" ")}` +
      `\n起运: ${yun.startAgeText}（${yun.startSolar}交运），${yun.forward ? "顺行" : "逆行"}`
    : "";
  let currentLine = "";
  if (currentLuck) {
    const { date, time, daYun, liuNian } = currentLuck;
    const range = daYun?.startDate && daYun.endDate ? `（${daYun.startDate}至${daYun.endDate}）` : "";
    const period = daYun ? `${daYun.ganZhi || "起运前"}${range}` : "无可用运段";
    currentLine = `\n报告时刻（北京时间）: ${date} ${time}\n当前大运: ${period}\n当前流年: ${liuNian.year}年 ${liuNian.ganZhi}，按立春时刻换年。`;
  }
  const gong = chart.gongWei;
  return {
    system:
      "你是一位精通八字命理的资深命理师。根据用户提供的四柱盘面，生成结构化的中文八字解读报告。" +
      "必须返回 JSON 对象，键严格为: coreElem(detail,character[3],object[3],celebrity[3]), " +
      "coreMagnetic(advantage,xishen), fourPillars(career,Relationship,Wealth,Health), " +
      "recommendations(Strategic,Wealth,Energy), luckCycles(overview,recent)。" +
      "每个字段都必须有实质内容，不得留空。语气专业、克制、正面引导。" +
      "大运流年解读以报告时刻和给定的当前运段、流年为准。不要编造具体年份的精确事件。",
    user:
      `四柱: 年柱${chart.pillars.yearGZ} 月柱${chart.pillars.monthGZ} 日柱${chart.pillars.dayGZ} 时柱${chart.pillars.hourGZ}; ` +
      `日主${chart.dayMaster.gan}${chart.dayMaster.wuXing}; 性别${input.sex || "未知"}; ` +
      `出生${chart.input.date} ${chart.input.time}${input.place ? " " + input.place : ""}。` +
      `\n五行统计: ${Object.entries(chart.wuXingCount).map(([k, v]) => k + v).join(" ")}` +
      `\n纳音: ${Object.entries(chart.naYin).map(([k, v]) => k + v).join(" ")}` +
      `\n命宫${gong.命宫} 胎元${gong.胎元} 身宫${gong.身宫}` +
      `\n神煞: ${chart.shenSha.map((s) => s.name + (s.hits.length ? "(" + s.hits.join("/") + ")" : "")).join(" ")}` +
      yunLine + currentLine,
  };
}

/** 奇门提示词（把真实盘面喂给模型，而不是只给一个数字） */
export function qimenPrompts({ question, pan }) {
  const board = pan.cells
    .map((c) => {
      const stems = [c.skyGan, c.guestSkyGan].filter(Boolean).join("、") || "无";
      const stars = [c.star, c.guestStar].filter(Boolean).join("、") || "无星";
      return `${c.gong}${c.num}宫: 天盘${stems} 地盘${c.earthGan} ${stars} ${c.door || "无门"} ${c.shen || "无神"}${c.labels.length ? " [" + c.labels.join("/") + "]" : ""}`;
    })
    .join("\n");
  return {
    system:
      "你是一位精通奇门遁甲的大师。根据用户问题与真实起局的九宫盘面，生成结构化中文解盘 JSON，键为: " +
      "Summary, Overview(gongwei,interpretation), CoreSolution(Guidance,KeyTiming,BalancingPlan), " +
      "IndepthAnalysis(trendPrediction,objectiveInsight,consultantSummary,environmentEnergy,strategicGuidance)。" +
      "要求: 紧扣盘面给出的宫位/星门神/天盘地盘干来断，言之有物、给具体应期与行动建议; " +
      "每个字段都必须有实质内容，不得留空; 不确定处用'可能/宜'等措辞。",
    user:
      `问题:「${question}」\n` +
      `起局: ${pan.date} ${pan.time}｜${pan.dun}${pan.ju}局（${pan.usedTerm}${pan.yuan}，${pan.relation}）\n` +
      `日柱${pan.dayGZ} 时柱${pan.hourGZ}（旬首${pan.xunShou}，旬空${pan.kong.zhi.join("")}）\n` +
      `值符${pan.zhiFu.star}落${pan.zhiFu.landingPalace ?? pan.zhiFu.palace}宫，值使${pan.zhiShi.door}落${pan.zhiShi.landingPalace ?? pan.zhiShi.palace}宫，驿马在${pan.yiMa.palace}宫\n` +
      `${board}`,
  };
}

/** 七政四余提示词 */
export function qizhengPrompts({ people, relationship, charts = [], synastry = null, transits = null }) {
  const near = (item) => [item.signBoundary, item.mansionBoundary]
    .filter((boundary) => boundary?.nearBoundary)
    .map((boundary) => `临${boundary.adjacent}界`);
  const chartLine = (chart, name) => {
    if (!chart) return `${name}: （无星历）`;
    const bodies = chart.bodies.map((x) => {
      const flags = [x.retrograde ? "逆" : "", x.dignity !== "平" ? x.dignity : "", ...near(x)].filter(Boolean);
      return `${x.body}${x.sign}${x.signDegree}°(${[`${x.mansion}宿${x.mansionDegree}°`, ...flags].join("、")})`;
    }).join(" ");
    if (!chart.natal) return `${name}: ${bodies}`;
    const position = (p) => {
      const lodgment = `${p.branch}宫（宫主${p.palaceLord}），${p.mansion}宿${p.mansionDegree.toFixed(2)}°（度主${p.mansionLord ?? "未定义"}）`;
      return [lodgment, ...near(p)].join("、");
    };
    const timeNote = chart.input.timeAssumed ? "（出生时刻缺省，以午时暂排）" : "";
    return `${name}: ${bodies}\n命身${timeNote}: 安命${position(chart.natal.ming)}，安身${position(chart.natal.shen)}`;
  };
  const aspectLine = synastry ? synastry.aspects.slice(0, 12).map((x) => `${x.a}–${x.b}${x.aspect}${x.orb}°`).join(" ") : "";
  const dimensionLine = synastry ? synastry.dimensionScore.map((d) => `${d.dimension}（${d.basis}）`).join("；") : "";
  return {
    system:
      "你是精通七政四余合盘的命理师。根据双方的真实星历与相位统计，生成结构化中文合盘 JSON，键为: " +
      "profile(AProfile,BProfile各含 personality,degreeAnalysis,lovePerspective), " +
      "Analysis(part1含energyFoundation,interactionPoints; part2含riskAlerts,spiritualBlessings), " +
      "relationship(relationshipAssessment概述一句话, summary, dimensionScore恰好5项数组且 " +
      "dimension 依次为 默契度/支持力/长久性/财富力/沟通感, 每项{analysis,dimension}), " +
      "trendAnalysis(summary,keyPeriods)。" +
      "依据星曜入宫入宿与各维度相位撰写解读。盘面标为临界时请说明归属可能变化。出生时刻缺省时，明确基于午时暂排，相关解读为暂估。评分由程序填入，文案中请避免重述数值评分。每个字段都要有实质内容。",
    user:
      people.map((x, i) => `第${i + 1}方: ${x.name || ""} ${x.date || ""} ${x.time || ""} ${x.place || ""} ${x.sex || ""}`).join("\n") +
      `\n关系类型: ${relationship}` +
      (charts.length ? "\n" + charts.map((c, i) => chartLine(c, `第${i + 1}方星盘`)).join("\n") : "") +
      (synastry ? `\n相位统计（${synastry.aspectCount}组）: ${aspectLine}\n各维度依据: ${dimensionLine}` : "") +
      (synastry?.estimated ? `\n出生时刻缺省的方次: ${synastry.assumedPeople.join("、")}，评分暂估。` : "") +
      (transits ? `\n${qizhengTransitText(transits)}` : ""),
  };
}
