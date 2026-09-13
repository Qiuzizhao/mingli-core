import { ZHI } from "../calendar/constants.js";
import { JIA_ZI, jiaZiIndex } from "./jiazi.js";

/**
 * 旬与旬空（空亡）。
 *
 * 六十甲子每十个为一旬（甲子旬、甲戌旬、甲申旬、甲午旬、甲辰旬、甲寅旬），
 * 天干十位配十二地支，每旬必有两个地支轮空 —— 即"旬空"。
 */

/** 干支所在旬的旬首（甲X） */
export function xunShou(gz) {
  const i = jiaZiIndex(gz);
  if (i < 0) return "";
  return JIA_ZI[Math.floor(i / 10) * 10];
}

/** 干支所在旬（如 戊寅 → 甲戌） */
export const xunOf = xunShou;

/** 旬空的两个地支（如 甲戌旬 → ["申", "酉"]） */
export function xunKong(gz) {
  const shou = xunShou(gz);
  if (!shou) return [];
  const zhiIndex = ZHI.indexOf(shou[1]);
  return [ZHI[(zhiIndex + 10) % 12], ZHI[(zhiIndex + 11) % 12]];
}

/** 旬空的字符串形式（申酉） */
export const xunKongText = (gz) => xunKong(gz).join("");
