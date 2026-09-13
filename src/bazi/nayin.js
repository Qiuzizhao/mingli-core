import { JIA_ZI, jiaZiIndex } from "./jiazi.js";

/**
 * 六十甲子纳音（三十组，每两个甲子共用一音）。
 * 按"六十甲子次序两两成对"的规则生成，避免 60 项手写出错。
 */
const NAYIN_PAIRS = [
  "海中金", "炉中火", "大林木", "路旁土", "剑锋金",
  "山头火", "涧下水", "城头土", "白蜡金", "杨柳木",
  "泉中水", "屋上土", "霹雳火", "松柏木", "长流水",
  "沙中金", "山下火", "平地木", "壁上土", "金箔金",
  "覆灯火", "天河水", "大驿土", "钗钏金", "桑柘木",
  "大溪水", "沙中土", "天上火", "石榴木", "大海水",
];

export const NAYIN = {};
JIA_ZI.forEach((gz, i) => {
  NAYIN[gz] = NAYIN_PAIRS[Math.floor(i / 2)];
});

/** 干支 → 纳音（如 甲子 → 海中金） */
export function naYin(gz) {
  return NAYIN[gz] || "";
}

/** 纳音的五行（如 海中金 → 金） */
export function naYinWuXing(gz) {
  const n = naYin(gz);
  return n ? n.slice(-1) : "";
}

export { jiaZiIndex };
