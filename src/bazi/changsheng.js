import { ZHI } from "../calendar/constants.js";

/** 十二长生（十二宫）名序 */
export const CHANG_SHENG = [
  "长生", "沐浴", "冠带", "临官", "帝旺", "衰", "病", "死", "墓", "绝", "胎", "养",
];

/**
 * 天干长生起点表（长生 落在哪个地支）。
 * 甲亥、乙午、丙寅、丁酉、戊寅、己酉、庚巳、辛子、壬申、癸卯。
 */
const CHANG_SHENG_START = {
  甲: "亥", 乙: "午", 丙: "寅", 丁: "酉", 戊: "寅",
  己: "酉", 庚: "巳", 辛: "子", 壬: "申", 癸: "卯",
};

/**
 * 十二长生：以 gan 为我，看它在 zhi 上处于哪个阶段。
 * 规则：阳干顺行、阴干逆行（甲长生在亥，顺行至子为沐浴；乙长生在午，逆行至巳为沐浴）。
 */
export function diShi(gan, zhi) {
  const start = CHANG_SHENG_START[gan];
  const zi = ZHI.indexOf(zhi);
  if (!start || zi < 0) return "";
  const si = ZHI.indexOf(start);
  const isYang = ["甲", "丙", "戊", "庚", "壬"].includes(gan);
  const step = isYang ? zi - si : si - zi;
  return CHANG_SHENG[((step % 12) + 12) % 12];
}

/** 该干的十二长生全序（用于展示命盘中各支的落点） */
export function diShiOf(gan) {
  const out = {};
  for (const zhi of ZHI) out[zhi] = diShi(gan, zhi);
  return out;
}
