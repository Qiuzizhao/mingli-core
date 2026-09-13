/**
 * 报告层错误。
 *
 * 设计原则：**报告只有真做出来和明确失败两种结果**。
 * 没有 LLM 就报错，LLM 失败就抛错，不允许静默降级成一份"看起来像报告"的兜底内容。
 */

/** 报告层错误基类 */
export class MingliReportError extends Error {
  constructor(message, code) {
    super(message);
    this.name = new.target.name;
    this.code = code;
  }
}

/** 未配置 / 未注入 LLM 客户端 */
export class LlmNotConfiguredError extends MingliReportError {
  constructor(message = "报告生成需要 LLM：请注入 llm 客户端，或配置 MINGLI_LLM_KEY（兼容 AURACLE_LLM_KEY）") {
    super(message, "LLM_NOT_CONFIGURED");
  }
}

/** LLM 返回的结构不符合结果页 schema */
export class ReportShapeError extends MingliReportError {
  constructor(problems, raw) {
    super(`LLM 返回结构不符合 schema（${problems.length} 处问题）：${problems.slice(0, 5).join("；")}`, "REPORT_SHAPE_INVALID");
    this.problems = problems;
    this.raw = raw;
  }
}
