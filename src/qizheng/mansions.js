import { norm360, precessLongitude } from "./astro/julian.js";

/**
 * 二十八宿 与 十二宫 / 十二次。
 *
 * 宿度体系说明（重要）：
 *   二十八宿是恒星背景上的分界。本库以各宿**距星在 J2000 的黄经**为基准，
 *   再按黄经总岁差（约 1.397°/世纪）平移到盘面日期——也就是让宿界随恒星移动（古法本意）。
 *   距星黄经取自常用星表的近似值（精度约 ±1°），足以判定入宿；
 *   若需贴合某历代官方宿度，可用 setMansionTable() 整体替换 28 项。
 *
 * 十二宫按**回归黄道** 30° 等分（白羊 0° 起），即今日多数七政四余软件的用法；
 * 十二次名与十二宫一一对应（降娄=白羊、大梁=金牛……）。
 */

/** 二十八宿：宿名 + 距星 + J2000 黄经（度） */
export const MANSIONS_J2000 = [
  { name: "角", star: "角宿一 Spica", longitude: 203.83 },
  { name: "亢", star: "亢宿一 κ Vir", longitude: 213.2 },
  { name: "氐", star: "氐宿一 α Lib", longitude: 224.98 },
  { name: "房", star: "房宿一 π Sco", longitude: 240.36 },
  { name: "心", star: "心宿二 σ Sco", longitude: 246.72 },
  { name: "尾", star: "尾宿四 μ Sco", longitude: 256.85 },
  { name: "箕", star: "箕宿三 γ Sgr", longitude: 271.85 },
  { name: "斗", star: "斗宿二 φ Sgr", longitude: 282.28 },
  { name: "牛", star: "牛宿一 β Cap", longitude: 304.99 },
  { name: "女", star: "女宿一 ε Aqr", longitude: 315.72 },
  { name: "虚", star: "虚宿一 β Aqr", longitude: 323.53 },
  { name: "危", star: "危宿一 α Aqr", longitude: 333.62 },
  { name: "室", star: "室宿一 α Peg", longitude: 353.42 },
  { name: "壁", star: "壁宿二 γ Peg", longitude: 2.98 },
  { name: "奎", star: "奎宿九 η And", longitude: 8.9 },
  { name: "娄", star: "娄宿三 β Ari", longitude: 33.2 },
  { name: "胃", star: "胃宿一 35 Ari", longitude: 43.53 },
  { name: "昴", star: "昴宿一 17 Tau", longitude: 59.3 },
  { name: "毕", star: "毕宿一 ε Tau", longitude: 68.1 },
  { name: "觜", star: "觜宿一 λ Ori", longitude: 83.75 },
  { name: "参", star: "参宿三 δ Ori", longitude: 86.1 },
  { name: "井", star: "井宿一 μ Gem", longitude: 95.72 },
  { name: "鬼", star: "鬼宿一 θ Cnc", longitude: 124.75 },
  { name: "柳", star: "柳宿六 δ Hya", longitude: 133.32 },
  { name: "星", star: "星宿一 α Hya", longitude: 141.22 },
  { name: "张", star: "张宿一 υ¹ Hya", longitude: 148.5 },
  { name: "翼", star: "翼宿一 α Crt", longitude: 161.2 },
  { name: "轸", star: "轸宿一 γ Crv", longitude: 190.2 },
];

let mansionTable = MANSIONS_J2000;

/** 整体替换宿度表（[{name, star, longitude}]，longitude 为 J2000 黄经） */
export function setMansionTable(table) {
  if (!Array.isArray(table) || table.length !== 28) throw new TypeError("宿度表必须是 28 项数组");
  mansionTable = table;
  return mansionTable;
}
export const getMansionTable = () => mansionTable;
export const resetMansionTable = () => {
  mansionTable = MANSIONS_J2000;
  return mansionTable;
};

/** 各宿在给定世纪（t）的起始黄经，按黄经升序 */
export function mansionBoundaries(t) {
  return mansionTable
    .map((m, i) => ({ name: m.name, star: m.star, index: i, start: precessLongitude(m.longitude, t) }))
    .sort((a, b) => a.start - b.start);
}

/**
 * 黄经 → 所在宿（含入宿度）。
 * @param {number} longitude 黄经（度）
 * @param {number} t 儒略世纪数（岁差平移用）
 */
export function mansionOf(longitude, t) {
  const bounds = mansionBoundaries(t);
  const lon = norm360(longitude);
  let hit = null;
  for (let i = 0; i < bounds.length; i++) {
    const cur = bounds[i];
    const next = bounds[(i + 1) % bounds.length];
    const span = norm360(next.start - cur.start);
    const off = norm360(lon - cur.start);
    if (off < span) {
      hit = { ...cur, span, offset: off };
      break;
    }
  }
  if (!hit) {
    const cur = bounds[bounds.length - 1];
    const next = bounds[0];
    const span = norm360(next.start - cur.start);
    hit = { ...cur, span, offset: norm360(lon - cur.start) };
  }
  return {
    name: hit.name,
    star: hit.star,
    start: Number(hit.start.toFixed(3)),
    degree: Number(hit.offset.toFixed(3)),
    span: Number(hit.span.toFixed(3)),
    phase: hit.offset > hit.span / 2 ? "不及" : "已入",
  };
}

/** 十二宫（回归黄道 30° 等分，白羊 0° 起） */
export const TWELVE_SIGNS = [
  { name: "白羊", en: "Aries", start: 0 },
  { name: "金牛", en: "Taurus", start: 30 },
  { name: "双子", en: "Gemini", start: 60 },
  { name: "巨蟹", en: "Cancer", start: 90 },
  { name: "狮子", en: "Leo", start: 120 },
  { name: "处女", en: "Virgo", start: 150 },
  { name: "天秤", en: "Libra", start: 180 },
  { name: "天蝎", en: "Scorpio", start: 210 },
  { name: "人马", en: "Sagittarius", start: 240 },
  { name: "摩羯", en: "Capricorn", start: 270 },
  { name: "宝瓶", en: "Aquarius", start: 300 },
  { name: "双鱼", en: "Pisces", start: 330 },
];

/** 十二次（古称，与十二宫对应） */
export const TWELVE_CI = [
  "降娄", "大梁", "实沈", "鹑首", "鹑火", "鹑尾",
  "寿星", "大火", "析木", "星纪", "玄枵", "娵訾",
];

/** 黄经 → 十二宫 / 十二次 + 宫内度数 */
export function signOf(longitude) {
  const lon = norm360(longitude);
  const idx = Math.floor(lon / 30) % 12;
  const sign = TWELVE_SIGNS[idx];
  return {
    index: idx,
    name: sign.name,
    en: sign.en,
    ci: TWELVE_CI[idx],
    degree: Number((lon - sign.start).toFixed(3)),
  };
}
