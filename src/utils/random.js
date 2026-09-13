/**
 * 确定性随机工具。
 *
 * 用途：把需要随机抽取的字段（例如日签的宜/忌）变成 **同日期同结果** 的确定性输出。
 * 传入相同 seed 必然得到相同序列，因此库的输出是可复现的、可做快照测试的。
 */

/** FNV-1a 32 位字符串散列 */
export function fnv1a(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** fnv1a 的历史别名 */
export const hashStr = fnv1a;

/** mulberry32：小巧的确定性伪随机数发生器，返回 [0,1) */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 从 list 中确定性抽取 n 项（Fisher–Yates 洗牌后取前 n，不重复）。
 * @param {readonly any[]} list
 * @param {number} n
 * @param {number} seed
 */
export function pickSeeded(list, n, seed) {
  const rnd = mulberry32(seed);
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, Math.min(n, arr.length));
}
