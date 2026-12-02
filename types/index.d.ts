/**
 * mingli-core 类型声明
 *
 * 分层：calendar（历法/干支/日签）· bazi（四柱/大运/神煞）
 *      qimen（时家奇门起局）· qizheng（七政四余天文）· report（提示词 + 结构校验 + LLM）
 */

export type WuXing = "木" | "火" | "土" | "金" | "水";
export type Gan = "甲" | "乙" | "丙" | "丁" | "戊" | "己" | "庚" | "辛" | "壬" | "癸";
export type Zhi = "子" | "丑" | "寅" | "卯" | "辰" | "巳" | "午" | "未" | "申" | "酉" | "戌" | "亥";
export type GanZhi = string;
export type PillarName = "年柱" | "月柱" | "日柱" | "时柱";
export type TenGod =
  | "比肩" | "劫财" | "食神" | "伤官" | "偏财"
  | "正财" | "七杀" | "正官" | "偏印" | "正印" | "日主";
export type LateZiHour = "next" | "same";
export type TermBoundary = "date" | "exact";

// ================================================================ 基础常量

export const GAN: Gan[];
export const ZHI: Zhi[];
export const ANIMALS: string[];
export const WUXING_OF_GAN: Record<string, WuXing>;
export const WUXING_OF_ZHI: Record<string, WuXing>;
export const SHENG: Record<string, WuXing>;
export const KE: Record<string, WuXing>;
export const SHENG_WO: Record<string, WuXing>;
export const KE_WO: Record<string, WuXing>;
export const JIAN_CHU: string[];
export const JIE_TO_ZHI: Record<string, Zhi>;
export const CANG_GAN: Record<string, Gan[]>;
export const SHA_DIR5: string[];
export const WEEKDAYS: string[];
export const PINYIN_JIE: Record<string, string>;
export const TEN_GOD_TABLE: Record<"same" | "shengWo" | "ke" | "sheng" | "beiKe", [TenGod, TenGod]>;
export function termIndex(name: string): number;
export function xunIndex(hourGZ: GanZhi): number;
export function sunLongitudeFromGeo(jdTT: number): number;
export const WUXING_ORDER: WuXing[];
export const SOLAR_TERMS: string[];

// ================================================================ 五行 / 十神

export function wuXingOfGan(gan: string): WuXing | "";
export function wuXingOfZhi(zhi: string): WuXing | "";
export function yinYangOfGan(gan: string): "阳" | "阴";
export function yinYangOfZhi(zhi: string): "阳" | "阴";
export function sheng(wuXing: string): WuXing | "";
export function ke(wuXing: string): WuXing | "";
export function shengWo(wuXing: string): WuXing | "";
export function keWo(wuXing: string): WuXing | "";
export function tenGod(dayGan: string, otherGan: string): TenGod | "";

// ================================================================ 历法 / 干支

export function jieDatesFor(year: number): Record<string, string[]>;
export function solarTermsFor(year: number): Record<
  string,
  { y: number; m: number; d: number; hour: number; minute: number; date: string; time: string }
>;
export function lastJieBefore(dateStr: string): { name: string; date: string };
export function lastSolarTermBefore(
  dateStr: string,
  timeStr?: string
): { name: string; date: string; time: string; stamp: string; y: number; m: number; d: number; hour: number; minute: number };
export function clearJieQiCache(): void;
export function yearGanZhi(year: number): GanZhi;
export function gzYear(dateStr: string): GanZhi;
export function gzMonth(dateStr: string, yearGZ: string): GanZhi;
export function gzDay(dateStr: string): GanZhi;
export function gzHour(dayGan: string, hour: number): GanZhi;
export function hourZhiIndex(hour: number): number;
export function hourZhi(hour: number): Zhi;

// ================================================================ 日签

export interface LuckyColor {
  base: string;
  wuxing: WuXing;
  mainColors: string[];
  supportColors: string[];
  reason: string;
  text: string;
}

export interface DailyCheckin {
  solarDate: string;
  lunarDate: string;
  ganzhi: string;
  chongSha: string;
  jianChu: string;
  luckyColor: LuckyColor;
  aura: string;
  yi: string[];
  ji: string[];
}

export function getDailyCheckin(dateStr: string): DailyCheckin;
export interface DailyCheckResult {
  solarDate: boolean;
  lunarDate: boolean;
  ganzhi: boolean;
  chongSha: boolean;
  jianChu: boolean;
  luckyColor: boolean;
  aura: boolean;
  yiInPool: boolean;
  jiInPool: boolean;
  all: boolean;
}
export function verifyDaily(dateStr: string, expected: DailyCheckin): DailyCheckResult;

// ================================================================ 八字 · 排盘

export interface HiddenStem {
  gan: Gan;
  wuXing: WuXing;
  tenGod: TenGod;
}

export interface PillarColumn {
  name: PillarName;
  gz: GanZhi;
  gan: Gan;
  zhi: Zhi;
  ganWuXing: WuXing;
  zhiWuXing: WuXing;
  ganYinYang: "阳" | "阴";
  zhiYinYang: "阳" | "阴";
  tenGod: TenGod;
  hidden: HiddenStem[];
  naYin: string;
  xun: GanZhi;
  xunKong: Zhi[];
  xunKongText: string;
  diShi: string;
}

export interface ShenShaEntry {
  name: string;
  source: string;
  zhi: Zhi[];
  hits: PillarName[];
}

export interface BaziChart {
  input: { name: string; sex: string; place: string; date: string; time: string };
  solar: { year: number; month: number; day: number; hour: number; minute: number };
  lunar: {
    monthInChinese: string;
    dayInChinese: string;
    text: string;
    yearInGanZhi: string;
    jieQi: string;
  };
  pillars: { yearGZ: GanZhi; monthGZ: GanZhi; dayGZ: GanZhi; hourGZ: GanZhi };
  columns: PillarColumn[];
  dayMaster: { gan: Gan; wuXing: WuXing; yinYang: "阳" | "阴" };
  monthLing: { zhi: Zhi; wuXing: WuXing };
  wuXingCount: Record<WuXing, number>;
  missingWuXing: WuXing[];
  termBoundary: TermBoundary;
  lateZiHour: LateZiHour;
  naYin: Record<PillarName, string>;
  changSheng: Record<PillarName, string>;
  xunKong: Record<PillarName, string>;
  gongWei: {
    胎元: GanZhi;
    命宫: GanZhi;
    身宫: GanZhi;
    胎息: GanZhi;
    naYin: { 胎元: string; 命宫: string; 身宫: string; 胎息: string };
  };
  shenSha: ShenShaEntry[];
}

export interface BaziInput {
  date: string;
  time?: string;
  hour?: number;
  minute?: number;
  name?: string;
  sex?: string;
  place?: string;
}

export interface BaziChartOptions {
  termBoundary?: TermBoundary;
  lateZiHour?: LateZiHour;
}

export interface ChartDisplayRow {
  主星: TenGod;
  天干: Gan;
  地支: Zhi;
  藏干: Gan[];
  副星: TenGod[];
}
export type ChartDisplay = Record<PillarName, ChartDisplayRow>;

export const PILLAR_NAMES: PillarName[];
export function hiddenStems(zhi: string): Gan[];
export function baziPillars(
  dateStr: string,
  hour?: number,
  opts?: { lateZiHour?: LateZiHour }
): { yearGZ: GanZhi; monthGZ: GanZhi; dayGZ: GanZhi; hourGZ: GanZhi };
export function baziPillarsExact(
  dateStr: string,
  hour?: number,
  minute?: number,
  opts?: { lateZiHour?: LateZiHour }
): { yearGZ: GanZhi; monthGZ: GanZhi; dayGZ: GanZhi; hourGZ: GanZhi };
export function hourPillar(dateStr: string, hour: number, lateZiHour?: LateZiHour): GanZhi;
export function baziChart(input: BaziInput, opts?: BaziChartOptions): BaziChart;
export function baziChartDisplay(chart: BaziChart): ChartDisplay;
export function gongWei(pillars: BaziChart["pillars"], yearGZ: GanZhi): BaziChart["gongWei"];
export function lunarOf(dateStr: string): BaziChart["lunar"];

// ================================================================ 八字 · 干支/纳音/旬空/长生/神煞

export const JIA_ZI: GanZhi[];
export function jiaZiIndex(gz: GanZhi): number;
export function jiaZiAt(index: number): GanZhi;
export function shiftGanZhi(gz: GanZhi, steps: number): GanZhi;
export const NAYIN: Record<GanZhi, string>;
export function naYin(gz: GanZhi): string;
export function naYinWuXing(gz: GanZhi): WuXing | "";
export function xunShou(gz: GanZhi): GanZhi;
export const xunOf: typeof xunShou;
export function xunKong(gz: GanZhi): Zhi[];
export function xunKongText(gz: GanZhi): string;
export const CHANG_SHENG: string[];
export function diShi(gan: Gan | string, zhi: Zhi | string): string;
export function diShiOf(gan: Gan | string): Record<Zhi, string>;
export function shenShaOf(chart: BaziChart): ShenShaEntry[];
export const SHEN_SHA_TABLES: Record<string, unknown>;

// ================================================================ 八字 · 大运/流年

export interface DaYunItem {
  index: number;
  ganZhi: GanZhi | "";
  naYin: string;
  xun: GanZhi | "";
  xunKong: Zhi[];
  xunKongText: string;
  diShi: string;
  startYear: number;
  endYear: number;
  /** 公历交运日区间（含首尾），旧数据可通过 daYunOfDate 回算。 */
  startDate?: string;
  endDate?: string;
  startAge: number;
  endAge: number;
  liuNian: Array<{ year: number; age: number; ganZhi: GanZhi }>;
}

export interface BaziYun {
  sex: "male" | "female";
  forward: boolean;
  sect: 1 | 2;
  qiYun: { forward: boolean; year: number; month: number; day: number; hour?: number; startSolar: string; sect: number };
  startSolar: string;
  startAgeText: string;
  daYun: DaYunItem[];
}

export interface YunOptions {
  sex?: string;
  sect?: 1 | 2;
  daYunCount?: number;
  liuNianPerDaYun?: number;
  untilYear?: number;
}

export function normalizeSex(sex: unknown): "male" | "female" | "";
export function adjacentJie(
  dateStr: string,
  timeStr?: string
): { prev: JiePoint; next: JiePoint };
export interface JiePoint {
  name: string;
  date: string;
  y: number;
  m: number;
  d: number;
  hour: number;
  minute: number;
}
export function qiYun(
  dateStr: string,
  timeStr: string,
  forward: boolean,
  sect?: 1 | 2
): { forward: boolean; year: number; month: number; day: number; hour: number; startSolar: string; sect: number };
export function addYMD(
  ymd: { y: number; m: number; d: number },
  addYears: number,
  addMonths: number,
  addDays: number
): { y: number; m: number; d: number };
export function baziYun(chart: BaziChart, opts?: YunOptions): BaziYun;
export function daYunOfYear(yun: BaziYun, year: number): DaYunItem | null;
/** 按公历日查询，交运当日进入新运。 */
export function daYunOfDate(yun: BaziYun, date: string): DaYunItem | null;

// ================================================================ 奇门遁甲

export const JU_TABLE: Record<string, [number, number, number]>;
export const YANG_DUN_TERMS: Set<string>;
export const YUAN_NAMES: string[];
export function shiftDate(dateStr: string, days: number): string;
export function daysBetween(a: string, b: string): number;
export function fuTou(dateStr: string): {
  gz: GanZhi;
  date: string;
  yuan: number;
  yuanName: string;
  daysBefore: number;
};
export interface QimenJu {
  date: string;
  judgeDate: string;
  time: string;
  term: { name: string; date: string; time: string; index: number };
  usedTerm: string;
  yuan: string;
  yuanIndex: number;
  fuTou: ReturnType<typeof fuTou>;
  chaoshenDays: number;
  relation: "正授" | "超神" | "接气";
  leap: boolean;
  method: "拆补" | "置闰";
  dun: "阳遁" | "阴遁";
  yang: boolean;
  ju: number;
}
export function dingJu(
  dateStr: string,
  timeStr?: string,
  opts?: { method?: "拆补" | "置闰"; ju?: number; dun?: "阳遁" | "阴遁"; lateZiHour?: LateZiHour }
): QimenJu;

export const NUM_PALACE: Record<number, string>;
export const PALACE_NUM: Record<string, number>;
export const NUM_STAR: Record<number, string>;
export const NUM_DOOR: Record<number, string>;
export const SHEN8: string[];
export const YI_QI_ORDER: Gan[];
export const XUN_SHOU_YI: Record<string, Gan>;
export const PALACE_WUXING: Record<string, WuXing>;
export const DOOR_WUXING: Record<string, WuXing>;
export const JI_XING: Partial<Record<Gan, number>>;
export const RU_MU: Partial<Record<Gan, number>>;
export const ZHI_PALACE: Record<Zhi, number>;
export function earthPlate(ju: number, yang: boolean): Record<number, Gan>;

export interface QimenCellState {
  num: number;
  gong: string;
  star: string;
  starJi: string;
  guestStar: "天禽" | "";
  door: string;
  shen: string;
  earthGan: Gan;
  skyGan: Gan | "";
  guestSkyGan: Gan | "";
  kong: boolean;
  menPo: boolean;
  menZhi: boolean;
  jiXing: boolean;
  ruMu: boolean;
  fuYin: boolean;
  fanYin: boolean;
  isCenter: boolean;
  yiMa: boolean;
  labels: string[];
}

export interface QimenPan {
  date: string;
  judgeDate: string;
  lateZiHour: boolean;
  time: string;
  dayGZ: GanZhi;
  hourGZ: GanZhi;
  xunShou: GanZhi;
  xunYi: Gan;
  dun: "阳遁" | "阴遁";
  yang: boolean;
  ju: number;
  yuan: string;
  method: string;
  term: QimenJu["term"];
  usedTerm: string;
  relation: QimenJu["relation"];
  chaoshenDays: number;
  leap: boolean;
  zhiFu: { star: string; palace: string; num: number; seat: number; seatPalace: string; landingNum: number; landingPalace: string };
  zhiShi: { door: string; palace: string; num: number; landingNum: number; landingPalace: string };
  hourGanPalace: { num: number; palace: string };
  kong: { zhi: Zhi[]; palaces: string[] };
  yiMa: { zhi: Zhi; num: number; palace: string };
  cells: QimenCellState[];
  byNum: Record<number, QimenCellState>;
}

export function qimenPan(
  input: { date: string; time?: string; hour?: number; minute?: number },
  opts?: { method?: "拆补" | "置闰"; ju?: number; dun?: "阳遁" | "阴遁"; lateZiHour?: LateZiHour }
): QimenPan;
export function qimenPanByNumber(
  number: number,
  input: { date: string; time?: string; hour?: number; minute?: number },
  opts?: { method?: "拆补" | "置闰"; dun?: "阳遁" | "阴遁"; lateZiHour?: LateZiHour }
): QimenPan;

export interface RendererCell {
  men: { name: string; describe: string };
  num: number;
  gong: string;
  kong: boolean;
  shen: { name: string; describe: string };
  star: { name: string; describe: string };
  di_pan: Array<{ mu: boolean; name: string; xing: boolean; xing_mu: boolean; describe: string }>;
  men_po: boolean;
  ji_xing: boolean;
  xing_mu: boolean;
  yin_gan: RendererCell["di_pan"];
  tian_pan: RendererCell["di_pan"];
  labels: string[];
}
export function toRendererBoard(pan: QimenPan): RendererCell[];

// ================================================================ 七政四余 · 天文

export const J2000: number;
export const DEG: number;
export function sinD(deg: number): number;
export function cosD(deg: number): number;
export function norm360(deg: number): number;
export function julianDay(year: number, month: number, day: number): number;
export function fromJulianDay(jd: number): { y: number; m: number; d: number; hour: number; minute: number };
export function julianDayFromLocal(
  year: number,
  month: number,
  day: number,
  hour?: number,
  minute?: number,
  tzHours?: number
): number;
export function centuries(jd: number): number;
export function deltaT(year: number): number;
export function obliquity(t: number): number;
export function precessLongitude(lambdaJ2000: number, t: number): number;
export function eclipticToEquatorial(
  lambda: number,
  beta: number,
  eps: number
): { ra: number; dec: number };
export function angularDistance(a: number, b: number): number;

export function sunGeometric(t: number): { l0: number; m: number; c: number; trueLong: number; v: number; r: number };
export function nutationInLongitude(t: number): number;
export function sunApparentLongitude(jdTT: number): number;
export function sunLongitude(jdUT: number): number;

export function moonPosition(jdTT: number): {
  longitude: number;
  latitude: number;
  distanceKm: number;
  meanElongation: number;
};
export function moonApparentLongitude(jdTT: number): number;
export function moonLongitude(jdUT: number): number;

export const PLANET_NAMES: Array<"水星" | "金星" | "火星" | "木星" | "土星">;
export const ELEMENTS: Record<string, { base: number[]; rate: number[] }>;
export function heliocentric(name: string, t: number): { x: number; y: number; z: number; r: number };
export function planetGeocentric(
  name: string,
  jdTT: number
): { longitude: number; latitude: number; distanceAu: number };
export function planetLongitude(name: string, jdUT: number): { longitude: number; latitude: number; distanceAu: number };
export function isRetrograde(name: string, jdTT: number): boolean;

export function meanAscendingNode(t: number): number;
export function meanPerigee(t: number): number;
export function fourRemainders(jdTT: number): { 罗睺: number; 计都: number; 月孛: number; 紫气: number };
export function setZiQiConfig(config: {
  periodYears?: number;
  retrograde?: boolean;
  epochJd?: number;
  epochLongitude?: number;
}): { periodYears: number; retrograde: boolean; epochJd: number; epochLongitude: number };
export function getZiQiConfig(): { periodYears: number; retrograde: boolean; epochJd: number; epochLongitude: number };
export function elongation(sunLon: number, moonLon: number): number;

// ================================================================ 七政四余 · 星盘

export interface Mansion {
  name: string;
  star: string;
  longitude: number;
  hr?: number;
}
export interface QizhengBoundary {
  nearBoundary: boolean;
  distance: number;
  tolerance: number;
  longitude: number;
  adjacent: string;
}
export const MANSIONS_J2000: Mansion[];
export function setMansionTable(table: Mansion[]): Mansion[];
export function getMansionTable(): Mansion[];
export function resetMansionTable(): Mansion[];
export function mansionBoundaries(t: number): Array<{ name: string; star: string; index: number; start: number }>;
export function mansionOf(
  longitude: number,
  t: number,
  tolerance?: number
): { name: string; star: string; start: number; degree: number; span: number; phase: "已入" | "不及"; boundary?: QizhengBoundary };
export const TWELVE_SIGNS: Array<{ name: string; en: string; start: number }>;
export const TWELVE_CI: string[];
export function signOf(longitude: number, tolerance?: number): {
  index: number;
  name: string;
  en: string;
  ci: string;
  degree: number;
  boundary?: QizhengBoundary;
};

export type QizhengLord = "太阳" | "太阴" | "水星" | "金星" | "火星" | "木星" | "土星";
export type QizhengHouseName =
  | "命宫" | "财帛" | "兄弟" | "田宅" | "男女" | "奴仆"
  | "妻妾" | "疾厄" | "迁移" | "官禄" | "福德" | "相貌";

export interface QizhengPalace {
  house: QizhengHouseName;
  branch: Zhi;
  palaceLord: QizhengLord;
}

export interface QizhengPosition extends QizhengPalace {
  position: number;
  palaceDegree: number;
  mansion: string;
  mansionDegree: number;
  mansionLord: QizhengLord | null;
  /** Date-based tropical charts include the ephemeris boundary flags. */
  signBoundary?: QizhengBoundary;
  mansionBoundary?: QizhengBoundary;
}

export interface QizhengMajorLimit extends QizhengPalace {
  startAge: number;
  endAgeExclusive: number;
  years: number;
  startPosition: number;
  endPosition: number;
  travel: number;
}

export interface QizhengChildLimit extends QizhengPalace {
  age: number;
}

export interface QizhengNatal {
  /** tropical 为春分点起 360°；shoushi 为角初起 365.2575 古度。 */
  coordinateSystem: "tropical" | "shoushi";
  circle: number;
  birthHourBranch: Zhi;
  ming: QizhengPosition;
  shen: QizhengPosition;
  /** 授时不等宽宫中，同位转移超出命宫边界时取宫首。 */
  mingClipped: boolean;
  houses: Array<QizhengPalace & { start: number; span: number }>;
  limits: {
    ageBasis: "出生记一岁";
    exitChildAge: number;
    child: QizhengChildLimit[];
    major: QizhengMajorLimit[];
  };
  mansionStarts: Array<{ name: string; start: number }>;
}

export function qizhengNatal(input: {
  sunLongitude: number; moonLongitude: number; hour: number; t?: number;
}): QizhengNatal;
export function qizhengNatalFromShoushi(input: {
  sun: { mansion: string; degree: number };
  moon: { mansion: string; degree: number };
  hour: number;
}): QizhengNatal;
export function qizhengLimitAtAge(natal: QizhengNatal, age: number): {
  age: number; major: QizhengMajorLimit; child: QizhengChildLimit | null; position: QizhengPosition;
} | null;
export function qizhengMinorLimit(natal: QizhengNatal, birthYearBranch: Zhi, yearBranch: Zhi):
  QizhengPalace & { start: number; span: number };

export interface QizhengBody {
  body: string;
  isRemainder: boolean;
  longitude: number;
  longitudeTolerance: number | null;
  latitude: number;
  sign: string;
  signCi: string;
  signDegree: number;
  signBoundary: QizhengBoundary;
  palaceBranch: Zhi;
  palaceLord: QizhengLord;
  mansion: string;
  mansionDegree: number;
  mansionBoundary: QizhengBoundary;
  mansionStar: string;
  mansionLord: QizhengLord | null;
  retrograde: boolean;
  dignity: string;
  ra: number;
  dec: number;
  distanceKm?: number;
  distanceAu?: number;
}

export interface QizhengChart {
  input: { date: string; time: string; tz: number; timeAssumed: boolean };
  julianDayUT: number;
  julianDayTT: number;
  ttOffsetSeconds: number;
  deltaTSeconds: number;
  obliquity: number;
  bodies: QizhengBody[];
  byName: Record<string, QizhengBody>;
  natal: QizhengNatal;
  日曜: QizhengBody;
  月曜: QizhengBody;
  elongation: number;
}

export function qizhengChart(input: {
  date: string;
  time?: string;
  hour?: number;
  minute?: number;
  tz?: number;
}): QizhengChart;
export const DIGNITY: Record<string, { 庙: string[]; 旺: string[]; 陷: string[]; 弱: string[] }>;
export const ASPECTS: Array<{ name: string; angle: number; orb: number }>;
export const ASPECT_WEIGHT: Record<string, number>;
export const SYNASTRY_RULES: Record<string, Array<[string, string]>>;
export interface Aspect {
  a: string;
  b: string;
  aspect: string;
  angle: number;
  orb: number;
  exact: boolean;
}
export function aspectsBetween(a: QizhengChart, b: QizhengChart): Aspect[];
export interface Synastry {
  totalScore: number;
  /** 有一方或双方缺省出生时刻时，分数按午时暂估。 */
  estimated: boolean;
  /** 出生时刻缺省的方次（从 1 开始）。 */
  assumedPeople: Array<1 | 2>;
  dimensionScore: Array<{ dimension: string; score: number; basis: string; analysis: string }>;
  aspects: Aspect[];
  keyAspects: Aspect[];
  aspectCount: number;
  summary: string;
}
export function synastry(a: QizhengChart, b: QizhengChart): Synastry;

// ================================================================ LLM 与报告

export interface BaziCurrentLuck {
  date: string;
  time: string;
  liuNian: { year: number; ganZhi: GanZhi };
  daYun: Pick<DaYunItem, "index" | "ganZhi" | "startDate" | "endDate"> | null;
}

export interface QizhengTransits {
  木星: string;
  土星: string;
  date: string;
  time: string;
  signBoundaries: Record<"木星" | "土星", QizhengBoundary>;
}

export type ReportContext =
  | { kind: "bazi"; chart: BaziChart; yun: BaziYun | null; currentLuck: BaziCurrentLuck }
  | { kind: "qimen"; question: string; pan: QimenPan }
  | { kind: "qizheng"; people: Array<Partial<BaziInput> & { tz?: number }>; charts: [QizhengChart, QizhengChart];
      synastry: Synastry; transits: QizhengTransits | null; transitNote: string | null };

export interface LlmClient {
  enabled: boolean;
  model?: string;
  kind?: string;
  json(system: string, user: string, context?: ReportContext): Promise<unknown>;
}

export interface OpenAiCompatConfig {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  thinking?: boolean;
  reasoningEffort?: string;
  timeoutMs?: number;
  temperature?: number;
  fetchImpl?: typeof fetch;
}

export function createOpenAiCompatClient(config?: OpenAiCompatConfig): LlmClient;
export function clientFromEnv(env?: Record<string, string | undefined>): LlmClient;
export function setDefaultLlmClient(client: LlmClient | undefined): LlmClient | undefined;
export function getDefaultLlmClient(): LlmClient;
export function resolveLlmClient(explicit?: LlmClient): LlmClient;

export interface ReportOptions {
  llm?: LlmClient;
  /** 北京时间口径的报告参考时刻，用于八字运段和流年、奇门默认起局、七政流曜。 */
  now?: Date;
}

/** 报告层错误基类 */
export class MingliReportError extends Error {
  code: string;
}
/** 未配置 / 未注入 LLM 客户端（报告生成会直接抛此错，不做任何兜底） */
export class LlmNotConfiguredError extends MingliReportError {
  code: "LLM_NOT_CONFIGURED";
}
/** LLM 返回结构不符合结果页 schema */
export class ReportShapeError extends MingliReportError {
  code: "REPORT_SHAPE_INVALID";
  problems: string[];
  raw: unknown;
}

export interface BaziReport {
  coreElem: { detail: string; character: string[]; object: string[]; celebrity: string[] };
  coreMagnetic: { advantage: string; xishen: string };
  fourPillars: { career: string; Relationship: string; Wealth: string; Health: string };
  recommendations: { Strategic: string; Wealth: string; Energy: string };
  luckCycles: { overview: string; recent: string };
  chart: BaziChart;
  yun: BaziYun | null;
  currentLuck: BaziCurrentLuck;
}

export interface QimenReport {
  Summary: string;
  Overview: { gongwei: string; interpretation: string };
  CoreSolution: { Guidance: string; KeyTiming: string; BalancingPlan: string };
  IndepthAnalysis: {
    trendPrediction: string;
    objectiveInsight: string;
    consultantSummary: string;
    environmentEnergy: string;
    strategicGuidance: string;
  };
  yiMa: QimenPan["yiMa"];
  qimenDetail: RendererCell[];
  pan: QimenPan;
  question: string;
}

export interface QizhengReport {
  profile: {
    AProfile: { personality: string; degreeAnalysis: string; lovePerspective: string };
    BProfile: { personality: string; degreeAnalysis: string; lovePerspective: string };
  };
  Analysis: {
    part1: { energyFoundation: string; interactionPoints: string };
    part2: { riskAlerts: string; spiritualBlessings: string };
  };
  relationship: {
    totalScore: number;
    estimated: Synastry["estimated"];
    assumedPeople: Synastry["assumedPeople"];
    relationshipAssessment: string;
    dimensionScore: Array<{ score: number; analysis: string; dimension: string }>;
    summary: string;
  };
  trendAnalysis: { summary: string; keyPeriods: string; transitNote: string | null };
  charts: [QizhengChart, QizhengChart];
  synastry: Synastry;
  transits: QizhengTransits | null;
}

/** 是否已配置可用的 LLM 客户端；未配置时 build*Report 会抛 LlmNotConfiguredError（无模板兜底） */
export function llmEnabled(opts?: ReportOptions): boolean;
export function buildBaziReport(
  input?: BaziInput,
  opts?: ReportOptions & BaziChartOptions & { chart?: BaziChart; yun?: BaziYun; sex?: string; sect?: 1 | 2 }
): Promise<BaziReport>;
export function buildQimenReport(
  input?: {
    question?: string;
    date?: string;
    time?: string;
    number?: number;
    lang?: string;
  },
  opts?: ReportOptions & { method?: "拆补" | "置闰"; lateZiHour?: LateZiHour; pan?: QimenPan }
): Promise<QimenReport>;
export function buildQizhengReport(
  input?: {
    people?: Array<Partial<BaziInput> & { name?: string; tz?: number }>;
    relationship?: string;
    lang?: string;
  },
  opts?: ReportOptions
): Promise<QizhengReport>;

export function baziPrompts(ctx: {
  chart: BaziChart;
  input: BaziChart["input"];
  yun?: BaziYun | null;
  currentLuck?: BaziCurrentLuck | null;
}): { system: string; user: string };
export function qimenPrompts(ctx: { question: string; pan: QimenPan }): { system: string; user: string };
export function qizhengPrompts(ctx: {
  people: Array<Record<string, unknown>>;
  relationship: string;
  charts?: Array<QizhengChart | null>;
  synastry?: Synastry | null;
  transits?: (Pick<QizhengTransits, "木星" | "土星" | "date"> &
    Partial<Pick<QizhengTransits, "time" | "signBoundaries">>) | null;
}): { system: string; user: string };

// ---------------------------------------------------------------- 输出结构校验

/** 结构描述：string / "string[n]" / "number" / 嵌套对象 / { type:"array", length, items } */
export type ShapeSpec =
  | "string"
  | "number"
  | string
  | { type: "array"; length?: number; items?: ShapeSpec }
  | { [key: string]: ShapeSpec };

export const BAZI_SHAPE: ShapeSpec;
export const QIMEN_SHAPE: ShapeSpec;
export const QIZHENG_SHAPE: ShapeSpec;
export const REPORT_SHAPES: { bazi: ShapeSpec; qimen: ShapeSpec; qizheng: ShapeSpec };

/**
 * 校验 LLM 输出是否满足某模块 schema。
 * 不通过则抛 ReportShapeError（problems 列出全部问题路径）——本库不做模板兜底。
 */
export function assertReportShape<T = unknown>(kind: "bazi" | "qimen" | "qizheng", data: unknown): T;

// ================================================================ 语料

export interface Lookups {
  gan: Gan[];
  zhi: Zhi[];
  animals: string[];
  wuxingOfGan: Record<string, WuXing>;
  shengWo: Record<string, WuXing>;
  jianChu: string[];
  shaDir5: string[];
  colorMain: Record<string, string[]>;
  colorSupport: Record<string, string[]>;
  aura: Record<string, string>;
  yiJiPool: Record<string, { yi: string[]; ji: string[] }>;
  meta?: Record<string, unknown>;
}

type ReadonlyLookup<T> = T extends object ? { readonly [K in keyof T]: ReadonlyLookup<T[K]> } : T;

export const builtinLookups: ReadonlyLookup<Lookups>;
export function getLookups(): Lookups;
export function setLookups(lookups: ReadonlyLookup<Lookups>): Lookups;
export function resetLookups(): Lookups;

// ================================================================ 工具

export function fnv1a(str: string): number;
export const hashStr: typeof fnv1a;
export function mulberry32(seed: number): () => number;
export function pickSeeded<T>(list: readonly T[], n: number, seed: number): T[];
export function parseTime(time?: string): { hour: number; minute: number };
export function assertDateStr(dateStr: string): { year: number; month: number; day: number };
export function assertHour(hour: number): number;
