import { GAN, ZHI } from "../calendar/constants.js";
import { gzDay, gzHour } from "../calendar/ganzhi.js";
import { xunShou, xunKong } from "../bazi/xun.js";
import { jiaZiIndex } from "../bazi/jiazi.js";
import { dingJu, shiftDate } from "./ju.js";

/**
 * 时家奇门排盘（转盘法）。
 *
 * 排盘顺序：
 *   1. 地盘三奇六仪：阳遁自局数宫起"戊"，按洛书数序顺布 戊己庚辛壬癸丁丙乙；阴遁逆布；
 *   2. 值符/值使：时干支的旬首所遁六仪（甲子戊、甲戌己、甲申庚、甲午辛、甲辰壬、甲寅癸）
 *      在地盘上的宫位，即"值符宫"；该宫的九星为值符星、八门为值使门；
 *   3. 天盘：把九星整体旋转，使值符星落到**时干**所在地盘宫（时干为甲则用旬首六仪）；
 *      三奇六仪随之移为"天盘干"；
 *   4. 八门：值使门自值符宫起，阳顺阴逆、跳过中宫，数过"时辰在本旬中的序数"；
 *   5. 八神：自值符宫起，阳遁顺布、阴遁逆布（值符、腾蛇、太阴、六合、白虎、玄武、九地、九天）；
 *   6. 附加状态：旬空（空亡）、驿马、门迫/门制、六仪击刑、三奇入墓、伏吟/反吟。
 */

export const NUM_PALACE = { 1: "坎", 2: "坤", 3: "震", 4: "巽", 5: "中", 6: "乾", 7: "兑", 8: "艮", 9: "离" };
export const PALACE_NUM = { 坎: 1, 坤: 2, 震: 3, 巽: 4, 中: 5, 乾: 6, 兑: 7, 艮: 8, 离: 9 };
export const NUM_STAR = { 1: "天蓬", 2: "天芮", 3: "天冲", 4: "天辅", 5: "天禽", 6: "天心", 7: "天柱", 8: "天任", 9: "天英" };
export const NUM_DOOR = { 1: "休门", 2: "死门", 3: "伤门", 4: "杜门", 6: "开门", 7: "惊门", 8: "生门", 9: "景门" };
export const SHEN8 = ["值符", "腾蛇", "太阴", "六合", "白虎", "玄武", "九地", "九天"];
/** 六仪三奇：戊己庚辛壬癸（六仪）+ 丁丙乙（三奇） */
export const YI_QI_ORDER = ["戊", "己", "庚", "辛", "壬", "癸", "丁", "丙", "乙"];
/** 旬首 → 所遁六仪 */
export const XUN_SHOU_YI = { 甲子: "戊", 甲戌: "己", 甲申: "庚", 甲午: "辛", 甲辰: "壬", 甲寅: "癸" };
/** 八宫（洛书数序，跳过中五宫） */
const EIGHT_PALACES = [1, 2, 3, 4, 6, 7, 8, 9];
/** 九宫（洛书数序） */
const NINE_PALACES = [1, 2, 3, 4, 5, 6, 7, 8, 9];
/** 阴遁的八宫序（逆飞） */
const EIGHT_PALACES_REV = [9, 8, 7, 6, 4, 3, 2, 1];

/** 宫的五行 */
export const PALACE_WUXING = { 坎: "水", 坤: "土", 震: "木", 巽: "木", 中: "土", 乾: "金", 兑: "金", 艮: "土", 离: "火" };
/** 门的五行 */
export const DOOR_WUXING = { 休门: "水", 生门: "土", 伤门: "木", 杜门: "木", 景门: "火", 死门: "土", 惊门: "金", 开门: "金" };
/** 六仪击刑（由地支三刑推出：戊在震三、己在坤二、庚在艮八、辛在离九、壬在巽四、癸在巽四） */
export const JI_XING = { 戊: 3, 己: 2, 庚: 8, 辛: 9, 壬: 4, 癸: 4 };
/** 三奇入墓（乙奇入坤二未、丙奇入乾六戌、丁奇入艮八丑） */
export const RU_MU = { 乙: 2, 丙: 6, 丁: 8 };
/**
 * 地支 → 宫（二十四山分布：坎子、艮丑寅、震卯、巽辰巳、离午、坤未申、兑酉、乾戌亥）。
 * 用于旬空、驿马的落宫判断。
 */
export const ZHI_PALACE = {
  子: 1, 丑: 8, 寅: 8, 卯: 3, 辰: 4, 巳: 4, 午: 9, 未: 2, 申: 2, 酉: 7, 戌: 6, 亥: 6,
};

const KE = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };
const SHENG = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
/** 对冲宫：相隔四位（1↔9、2↔8、3↔7、4↔6） */
const OPPOSITE = { 1: 9, 9: 1, 2: 8, 8: 2, 3: 7, 7: 3, 4: 6, 6: 4, 5: 5 };

/** 地盘三奇六仪：宫号 → 干 */
export function earthPlate(ju, yang) {
  const out = {};
  for (let k = 0; k < 9; k++) {
    const num = yang ? ((ju - 1 + k) % 9) + 1 : (((ju - 1 - k) % 9) + 9) % 9 + 1;
    out[num] = YI_QI_ORDER[k];
  }
  return out;
}

/** 取时干支在本旬中的序数（甲子时为 0） */
const xunIndex = (hourGZ) => {
  const i = jiaZiIndex(hourGZ);
  return i < 0 ? 0 : i % 10;
};

/**
 * 排一盘时家奇门。
 * @param {object} input
 * @param {string} input.date YYYY-MM-DD
 * @param {string} [input.time] HH:mm
 * @param {number} [input.hour]
 * @param {number} [input.minute]
 * @param {object} [opts]
 * @param {"拆补"|"置闰"} [opts.method]
 * @param {number} [opts.ju] 直接指定局数（报数起局）
 * @param {"阳遁"|"阴遁"} [opts.dun]
 * @param {"next"|"same"} [opts.lateZiHour] 23 点后按次日子时起局（默认，奇门通行做法）
 *                                           还是按当日（"same"）
 */
export function qimenPan(input = {}, opts = {}) {
  const date = input.date;
  if (!date) throw new TypeError("奇门起局需要 date（YYYY-MM-DD）");
  const hour = input.time !== undefined ? Number(String(input.time).slice(0, 2)) : Number(input.hour ?? 12);
  const minute = input.time !== undefined ? Number(String(input.time).slice(3, 5)) : Number(input.minute ?? 0);
  const timeStr = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

  // 晚子时（23 点后）按惯例归次日：起局的日干支、符头、时柱都用次日的
  const lateZi = hour === 23 && opts.lateZiHour !== "same";
  const judgeDate = lateZi ? shiftDate(date, 1) : date;

  const ju = dingJu(judgeDate, timeStr, opts);
  const { yang, ju: juNum } = ju;
  const dayGZ = gzDay(judgeDate);
  const hourGZ = gzHour(dayGZ[0], hour);

  const diPan = earthPlate(juNum, yang); // 宫号 → 干
  const ganToPalace = {};
  for (const [num, gan] of Object.entries(diPan)) ganToPalace[gan] = Number(num);

  // 值符宫 = 旬首六仪所在之地盘宫
  const shou = xunShou(hourGZ);
  const shouYi = XUN_SHOU_YI[shou];
  const zhiFuNum = ganToPalace[shouYi];
  // 中宫寄坤二宫：值符落中五宫时，八门/八神以坤二宫为"座位"（天禽星寄坤二）
  const seatNum = zhiFuNum === 5 ? 2 : zhiFuNum;
  // 时干所在地盘宫（时干为甲则用旬首六仪）
  const hourGan = hourGZ[0];
  const hourYi = hourGan === "甲" ? shouYi : hourGan;
  const hourGanNum = ganToPalace[hourYi];

  // 天盘：九星整体旋转，使值符星落于时干宫
  const offset = ((hourGanNum - zhiFuNum) % 9 + 9) % 9;
  const tianStar = {};
  const tianGan = {};
  for (const num of NINE_PALACES) {
    const target = ((num - 1 + offset) % 9) + 1;
    tianStar[target] = NUM_STAR[num];
    tianGan[target] = diPan[num];
  }

  // 八门：值使门自值符宫起，阳顺阴逆、跳过中宫，数"旬内序数"步
  const order8 = yang ? EIGHT_PALACES : EIGHT_PALACES_REV;
  const steps = xunIndex(hourGZ);
  const doorPalace = {};
  // 以"座位"为起点整体平移（座位即值符宫，中宫时寄坤二）
  const doorStart = order8.indexOf(seatNum);
  for (let k = 0; k < 8; k++) {
    doorPalace[order8[(doorStart + k + steps) % 8]] = NUM_DOOR[order8[(doorStart + k) % 8]];
  }

  // 八神：自值符宫起，阳顺阴逆（跳过中宫）
  const shenStart = order8.indexOf(seatNum);
  const shenPalace = {};
  for (let k = 0; k < 8; k++) {
    const num = order8[(shenStart + k) % 8];
    shenPalace[num] = SHEN8[k];
  }

  // 空亡与驿马
  const kongZhi = xunKong(hourGZ);
  const kongPalaces = kongZhi.map((z) => ZHI_PALACE[z]);
  const yiMaZhi = yiMaOf(hourGZ[1]);
  const yiMaPalace = ZHI_PALACE[yiMaZhi];

  const cells = NINE_PALACES.map((num) => {
    const gong = NUM_PALACE[num];
    const star = tianStar[num];
    const door = doorPalace[num] || "";
    const earthGan = diPan[num];
    const skyGan = tianGan[num];
    const isCenter = num === 5;

    const doorWuXing = DOOR_WUXING[door];
    const gongWuXing = PALACE_WUXING[gong];
    const menPo = Boolean(door) && KE[doorWuXing] === gongWuXing; // 门克宫 = 门迫
    const menZhi = Boolean(door) && KE[gongWuXing] === doorWuXing; // 宫克门 = 门制
    const jiXingGan = JI_XING[earthGan] === num ? earthGan : JI_XING[skyGan] === num ? skyGan : "";
    const ruMuGan = RU_MU[earthGan] === num ? earthGan : RU_MU[skyGan] === num ? skyGan : "";
    const kong = kongPalaces.includes(num);
    const fuYin = earthGan === skyGan; // 天地盘同干 = 伏吟
    const fanYin = star && tianStar[OPPOSITE[num]] === NUM_STAR[num] && num !== 5; // 星落对宫 = 反吟

    const labels = [];
    if (kong) labels.push("空亡");
    if (menPo) labels.push("门迫");
    if (menZhi) labels.push("门制");
    if (jiXingGan) labels.push("击刑");
    if (ruMuGan) labels.push("入墓");
    if (fuYin && num !== 5) labels.push("伏吟");
    if (fanYin) labels.push("反吟");
    if (num === yiMaPalace) labels.push("驿马");
    if (num === zhiFuNum) labels.push("值符");
    if (num === hourGanNum) labels.push("时干");

    return {
      num,
      gong,
      star,
      starJi: star === "天禽" ? "坤" : "", // 天禽寄坤二宫
      door,
      shen: shenPalace[num] || "",
      earthGan,
      skyGan,
      kong,
      menPo,
      menZhi,
      jiXing: Boolean(jiXingGan),
      ruMu: Boolean(ruMuGan),
      fuYin: fuYin && num !== 5,
      fanYin,
      isCenter,
      yiMa: num === yiMaPalace,
      labels,
    };
  });

  const zhiFuStar = NUM_STAR[zhiFuNum];
  const zhiShiDoor = NUM_DOOR[seatNum] || "";

  return {
    date,
    judgeDate,
    lateZiHour: lateZi,
    time: timeStr,
    dayGZ,
    hourGZ,
    xunShou: shou,
    xunYi: shouYi,
    dun: ju.dun,
    yang,
    ju: juNum,
    yuan: ju.yuan,
    method: ju.method,
    term: ju.term,
    usedTerm: ju.usedTerm,
    relation: ju.relation,
    chaoshenDays: ju.chaoshenDays,
    leap: ju.leap,
    zhiFu: { star: zhiFuStar, palace: NUM_PALACE[zhiFuNum], num: zhiFuNum, seat: seatNum, seatPalace: NUM_PALACE[seatNum] },
    zhiShi: { door: zhiShiDoor, palace: NUM_PALACE[seatNum], num: seatNum },
    hourGanPalace: { num: hourGanNum, palace: NUM_PALACE[hourGanNum] },
    kong: { zhi: kongZhi, palaces: kongPalaces.map((n) => NUM_PALACE[n]) },
    yiMa: { zhi: yiMaZhi, num: yiMaPalace, palace: NUM_PALACE[yiMaPalace] },
    cells,
    /** 宫号 → 宫位数据 */
    byNum: Object.fromEntries(cells.map((c) => [c.num, c])),
  };
}

/** 时支 → 驿马（三合局对冲）*/
function yiMaOf(hourZhi) {
  const groups = {
    申: "寅", 子: "寅", 辰: "寅",
    寅: "申", 午: "申", 戌: "申",
    巳: "亥", 酉: "亥", 丑: "亥",
    亥: "巳", 卯: "巳", 未: "巳",
  };
  return groups[hourZhi] || "";
}

/** 报数起局：以所报之数（1-9）直接定局，符使与空亡仍按实际时辰推 */
export function qimenPanByNumber(number, input = {}, opts = {}) {
  const n = Number(number);
  if (!Number.isInteger(n) || n < 1 || n > 9) throw new RangeError(`报数起局需要 1-9 的整数，收到: ${number}`);
  return qimenPan(input, { ...opts, ju: n });
}

/**
 * 转成结果页渲染器同构的九宫数组（保持既有前端零改动）。
 * 顺序为洛书格序：巽4 离9 坤2 / 震3 中5 兑7 / 艮8 坎1 乾6
 */
export function toRendererBoard(pan) {
  const order = [4, 9, 2, 3, 5, 7, 8, 1, 6];
  return order.map((num) => {
    const c = pan.byNum[num];
    const stem = (name) => ({ mu: Boolean(name) && RU_MU[name] === num, name: name || "", xing: Boolean(name) && JI_XING[name] === num, xing_mu: false, describe: "" });
    return {
      men: { name: c.door || (num === 5 ? "中" : ""), describe: "" },
      num,
      gong: c.gong,
      kong: c.kong,
      shen: { name: c.shen || "", describe: "" },
      star: { name: c.star, describe: c.starJi ? `寄${c.starJi}宫` : "" },
      di_pan: [stem(c.earthGan)],
      men_po: c.menPo,
      ji_xing: c.jiXing,
      xing_mu: false,
      yin_gan: [],
      tian_pan: [stem(c.skyGan)],
      labels: c.labels,
    };
  });
}

export { xunIndex };
