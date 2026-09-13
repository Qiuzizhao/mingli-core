/**
 * LLM 适配层（OpenAI 兼容 / DeepSeek）。
 *
 * 作为库，这里**不读配置文件、不硬编码 key**，只提供三件事：
 *   1. createOpenAiCompatClient：按 OpenAI 兼容协议请求，强制 JSON 输出；
 *   2. clientFromEnv：从环境变量构造（兼容 MINGLI_LLM_* 与旧变量名 AURACLE_LLM_*）；
 *   3. setDefaultLlmClient：由宿主进程注入自己的实现（可换成任意模型/网关/桩）。
 *
 * 任何一个支持 chat/completions + response_format 的网关都能直接用。
 * 没有可用 key 时客户端 `enabled === false`，报告生成器会直接抛 LlmNotConfiguredError，
 * **不会有任何静默降级**。
 */

const DEFAULT_BASE = "https://api.deepseek.com";
const DEFAULT_MODEL = "deepseek-v4-flash";
const DEFAULT_TIMEOUT_MS = 25000;

/**
 * @param {object} [config]
 * @param {string} [config.apiKey]    必填；缺省时客户端 enabled = false，报告生成会明确报错
 * @param {string} [config.baseUrl]   OpenAI 兼容基址
 * @param {string} [config.model]
 * @param {boolean} [config.thinking] 是否开启深度推理（更慢更贵，默认关闭）
 * @param {string} [config.reasoningEffort] thinking 模式下的推理强度
 * @param {number} [config.timeoutMs]  超时后抛错 → 由调用方处理（不做兜底）
 * @param {number} [config.temperature]
 * @param {typeof fetch} [config.fetchImpl]
 */
export function createOpenAiCompatClient(config = {}) {
  const apiKey = config.apiKey || "";
  const baseUrl = String(config.baseUrl || DEFAULT_BASE).replace(/\/+$/, "");
  const model = config.model || DEFAULT_MODEL;
  const thinking = config.thinking === true;
  const reasoningEffort = config.reasoningEffort || "high";
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const temperature = config.temperature ?? 0.9;
  const fetchImpl = config.fetchImpl || globalThis.fetch;

  const client = {
    kind: "openai-compat",
    model,
    enabled: Boolean(apiKey) && typeof fetchImpl === "function",

    /** 请求模型并解析 JSON 对象；失败直接抛错，由调用方决定如何处理 */
    async json(system, user) {
      if (!client.enabled) throw new Error("LLM client disabled (missing apiKey or fetch)");

      const payload = {
        model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        temperature,
        stream: false,
        response_format: { type: "json_object" },
      };
      if (thinking) {
        payload.thinking = { type: "enabled" };
        payload.reasoning_effort = reasoningEffort;
        delete payload.temperature; // thinking 模式下部分模型不接受 temperature
      } else {
        // 显式关闭模型默认深度推理：v4 系列默认 thinking 会让一次报告从 ~7s 涨到 ~90s，
        // 且九成以上 token 花在推理上（实测 deepseek-v4-flash）。
        payload.thinking = { type: "disabled" };
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      let res;
      try {
        res = await fetchImpl(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }
      if (!res.ok) throw new Error(`LLM HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);

      const body = await res.json();
      const content = body?.choices?.[0]?.message?.content || "";
      if (!content) throw new Error("LLM empty response");
      return JSON.parse(content.replace(/^```(?:json)?\s*|\s*```$/g, ""));
    },
  };

  return client;
}

/**
 * 从环境变量构造客户端。
 * 变量名优先 MINGLI_LLM_*，兼容旧变量名 AURACLE_LLM_*。
 */
export function clientFromEnv(env = globalThis.process?.env || {}) {
  const pick = (...names) => names.map((n) => env[n]).find((v) => v !== undefined && v !== "");
  return createOpenAiCompatClient({
    apiKey: pick("MINGLI_LLM_KEY", "AURACLE_LLM_KEY"),
    baseUrl: pick("MINGLI_LLM_BASE", "AURACLE_LLM_BASE") || DEFAULT_BASE,
    model: pick("MINGLI_LLM_MODEL", "AURACLE_LLM_MODEL") || DEFAULT_MODEL,
    thinking: pick("MINGLI_LLM_THINKING", "AURACLE_LLM_THINKING") === "1",
    reasoningEffort: pick("MINGLI_LLM_REASONING_EFFORT", "AURACLE_LLM_REASONING_EFFORT") || "high",
  });
}

let defaultClient;

/** 注入全局默认客户端（宿主进程调用一次即可） */
export function setDefaultLlmClient(client) {
  defaultClient = client;
  return defaultClient;
}

/** 取全局默认客户端：优先注入的，其次按环境变量惰性构造 */
export function getDefaultLlmClient() {
  if (!defaultClient) defaultClient = clientFromEnv();
  return defaultClient;
}

/** 解析本次调用使用的客户端：显式传入 > 全局默认 */
export function resolveLlmClient(explicit) {
  return explicit || getDefaultLlmClient();
}
