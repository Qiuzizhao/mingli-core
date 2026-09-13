import {
  GAN,
  ZHI,
  WUXING_OF_GAN,
  WUXING_OF_ZHI,
  SHENG,
  KE,
  SHENG_WO,
  KE_WO,
  TEN_GOD_TABLE,
} from "./constants.js";

/** 天干 → 五行 */
export const wuXingOfGan = (gan) => WUXING_OF_GAN[gan] || "";

/** 地支 → 五行 */
export const wuXingOfZhi = (zhi) => WUXING_OF_ZHI[zhi] || "";

/** 天干阴阳：偶数索引为阳（甲丙戊庚壬） */
export const yinYangOfGan = (gan) => (GAN.indexOf(gan) % 2 === 0 ? "阳" : "阴");

/** 地支阴阳：偶数索引为阳（子寅辰午申戌） */
export const yinYangOfZhi = (zhi) => (ZHI.indexOf(zhi) % 2 === 0 ? "阳" : "阴");

/** a 生 b 的 b（我生） */
export const sheng = (wuXing) => SHENG[wuXing] || "";
/** a 克 b 的 b（我克） */
export const ke = (wuXing) => KE[wuXing] || "";
/** 生我者 */
export const shengWo = (wuXing) => SHENG_WO[wuXing] || "";
/** 克我者 */
export const keWo = (wuXing) => KE_WO[wuXing] || "";

/**
 * 十神：以日干为我，判断另一个天干与日干的关系。
 *
 * 两步判定：
 *   1. 五行关系 → 同我 / 我生 / 我克 / 生我 / 克我（对应比劫 / 食伤 / 财 / 印 / 官杀）
 *   2. 同异阴阳 → 在同组两星中二选一（同阴阳取偏，异阴阳取正：比肩↔劫财、食神↔伤官…）
 */
export function tenGod(dayGan, otherGan) {
  const d = GAN.indexOf(dayGan);
  const o = GAN.indexOf(otherGan);
  if (d < 0 || o < 0) return "";
  const dwx = WUXING_OF_GAN[dayGan];
  const owx = WUXING_OF_GAN[otherGan];
  const sameYin = d % 2 === o % 2;
  let rel;
  if (owx === dwx) rel = "same";
  else if (SHENG[dwx] === owx) rel = "shengWo"; // 我生
  else if (KE[dwx] === owx) rel = "ke"; // 我克
  else if (SHENG[owx] === dwx) rel = "sheng"; // 生我
  else rel = "beiKe"; // 克我
  return TEN_GOD_TABLE[rel][sameYin ? 0 : 1];
}
