import { GAN, ZHI } from "../calendar/constants.js";

/** 六十甲子表（按序生成，避免手写 60 项出错） */
export const JIA_ZI = Array.from({ length: 60 }, (_, i) => GAN[i % 10] + ZHI[i % 12]);

const INDEX = new Map(JIA_ZI.map((gz, i) => [gz, i]));

/** 干支 → 六十甲子序号（0-59），非法返回 -1 */
export function jiaZiIndex(gz) {
  return INDEX.has(gz) ? INDEX.get(gz) : -1;
}

/** 按序号取干支（支持负数与越界回绕） */
export function jiaZiAt(index) {
  return JIA_ZI[((index % 60) + 60) % 60];
}

/** 干支顺/逆推 steps 位 */
export function shiftGanZhi(gz, steps) {
  const i = jiaZiIndex(gz);
  if (i < 0) return "";
  return jiaZiAt(i + steps);
}
