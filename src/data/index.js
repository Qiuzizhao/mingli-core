import DEFAULT_LOOKUPS from "./lookups.js";
import { activeLookups, replaceLookups, restoreLookups } from "./store.js";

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

/** 取当前生效语料的独立快照。 */
export function getLookups() {
  return structuredClone(activeLookups());
}

/**
 * 替换语料（全局生效）。用于换写成自有话术，或在测试中注入夹具。
 * @param {Lookups} lookups
 */
export function setLookups(lookups) {
  replaceLookups(lookups);
  return getLookups();
}

/** 恢复为库内置语料 */
export function resetLookups() {
  restoreLookups();
  return getLookups();
}

/** 库内置语料（只读引用） */
export const builtinLookups = DEFAULT_LOOKUPS;
