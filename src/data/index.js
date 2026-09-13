import DEFAULT_LOOKUPS from "./lookups.js";

/**
 * 语料（查表数据）访问层。
 *
 * 库里的确定性算法是"规则 + 语料"两层结构：规则（干支/建除/冲煞…）在 src/calendar 里，
 * 语料（气场文案、宜忌池、五行配色）在 data/lookups.js 里。
 * 语料是**可替换**的：调用 setLookups() 即可整包换掉，算法代码无需改动。
 *
 * @typedef {object} Lookups
 * @property {string[]} gan
 * @property {string[]} zhi
 * @property {string[]} animals
 * @property {Record<string,string>} wuxingOfGan
 * @property {Record<string,string>} shengWo
 * @property {string[]} jianChu
 * @property {string[]} shaDir5
 * @property {Record<string,string[]>} colorMain
 * @property {Record<string,string[]>} colorSupport
 * @property {Record<string,string>} aura             "建除|日干" → 气场文案（120 键）
 * @property {Record<string,{yi:string[],ji:string[]}>} yiJiPool  "建除|日干" → 宜忌池（120 键）
 * @property {object} [meta]
 */

let current = DEFAULT_LOOKUPS;

/** 取当前生效的语料 */
export function getLookups() {
  return current;
}

/**
 * 替换语料（全局生效）。用于换写成自有话术，或在测试中注入夹具。
 * @param {Lookups} lookups
 */
export function setLookups(lookups) {
  if (!lookups || typeof lookups !== "object") {
    throw new TypeError("setLookups 需要传入语料对象");
  }
  current = lookups;
  return current;
}

/** 恢复为库内置语料 */
export function resetLookups() {
  current = DEFAULT_LOOKUPS;
  return current;
}

/** 库内置语料（只读引用） */
export const builtinLookups = DEFAULT_LOOKUPS;
