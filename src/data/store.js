import DEFAULT_LOOKUPS from "./lookups.js";
import { GAN } from "../calendar/constants.js";

let current = DEFAULT_LOOKUPS;
const record = (value) => value && typeof value === "object" && !Array.isArray(value);
const strings = (value) => Array.isArray(value) && Array.from(value).every((item) => typeof item === "string");
const uniqueStrings = (value) => strings(value) && new Set(value).size === value.length;

export function activeLookups() {
  return current;
}

export function replaceLookups(input) {
  if (!record(input)) throw new TypeError("setLookups 需要传入语料对象");
  const next = structuredClone(input);
  for (const key of ["wuxingOfGan", "shengWo", "colorMain", "colorSupport", "aura", "yiJiPool"]) {
    if (!record(next[key])) throw new TypeError(`语料缺少有效的 ${key} 查表`);
  }
  const missingGan = GAN.find((gan) => {
    const element = next.wuxingOfGan[gan];
    return typeof element !== "string" || typeof next.shengWo[element] !== "string";
  });
  if (missingGan) throw new TypeError(`语料缺少 ${missingGan} 的五行或生我映射`);
  for (const key of ["colorMain", "colorSupport"]) {
    if (!Object.values(next[key]).every(strings)) throw new TypeError(`语料 ${key} 须为颜色数组`);
  }
  if (!Object.values(next.aura).every((value) => typeof value === "string")) {
    throw new TypeError("气场语料须为文本");
  }
  if (!Object.values(next.yiJiPool).every((pool) => record(pool) && uniqueStrings(pool.yi) && uniqueStrings(pool.ji))) {
    throw new TypeError("宜忌池须分别包含不重复的文本数组");
  }
  current = next;
}

export function restoreLookups() {
  current = DEFAULT_LOOKUPS;
}
