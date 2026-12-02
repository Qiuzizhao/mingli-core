/**
 * mingli-core —— 命理核心算法库
 *
 * 两层结构：
 *   calendar/  确定性排盘（历法 / 干支 / 四柱 / 十神 / 日签）——纯函数，无 IO、无 LLM
 *   report/    内容层（模板基线 + LLM 改写 + schema 归一化）——LLM 客户端可注入
 *
 * 设计约定：
 *   - 默认无副作用、无网络：不配置 LLM key 时报告生成自动走模板模式；
 *   - 所有输出可直接交给命理产品的结果页渲染器（schema 严格对齐）；
 *   - 语料（气场/宜忌/配色）与算法分离，可通过 setLookups 整包替换。
 */

export * from "./calendar/index.js";
export * from "./bazi/index.js";
export * from "./qimen/index.js";
export * from "./qizheng/index.js";
export * from "./report/index.js";
export * from "./data/index.js";
export * from "./utils/random.js";
export { assertDateStr, assertHour, parseTime } from "./utils/validate.js";
