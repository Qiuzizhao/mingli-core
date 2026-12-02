import { ZHI } from "../calendar/constants.js";
import { hourZhiIndex } from "../calendar/ganzhi.js";
import { assertHour } from "../utils/validate.js";
import { mansionBoundaries, TWELVE_SIGNS } from "./mansions.js";
import { shoushiCoordinates, shoushiPosition } from "./shoushi.js";

// 《古今图书集成》艺术典卷五六七《张果星宗一·入门看法》。
export const SIGN_BRANCHES = ["戌", "酉", "申", "未", "午", "巳", "辰", "卯", "寅", "丑", "子", "亥"];
export const PALACE_LORDS = {
  子: "土星", 丑: "土星", 寅: "木星", 卯: "火星", 辰: "金星", 巳: "水星",
  午: "太阳", 未: "太阴", 申: "水星", 酉: "金星", 戌: "火星", 亥: "木星",
};
const MANSION_LORDS = Object.fromEntries([
  ["木星", "角斗奎井"], ["金星", "亢牛娄鬼"], ["土星", "氐女胃柳"], ["太阳", "房虚昴星"],
  ["太阴", "心危毕张"], ["火星", "尾室觜翼"], ["水星", "箕壁参轸"],
].flatMap(([lord, names]) => Array.from(names, (name) => [name, lord])));
export const mansionLordOf = (name) => Object.hasOwn(MANSION_LORDS, name) ? MANSION_LORDS[name] : null;

const HOUSE_NAMES = ["命宫", "财帛", "兄弟", "田宅", "男女", "奴仆", "妻妾", "疾厄", "迁移", "官禄", "福德", "相貌"];
// 对应十二人事宫逆布的次序，行大限时按相反次序取值。
const LIMIT_YEARS = [15, 5, 5, 4.5, 4.5, 4.5, 11, 7, 8, 15, 11, 10];
const CHILD_HOUSES = [0, 1, 7, 6, 10];
const mod = (n, base) => {
  const remainder = n % base;
  if (remainder === 0) return 0;
  return remainder < 0 ? remainder + base : remainder;
};

function locate(boundaries, position) {
  for (let i = boundaries.length - 1; i >= 0; i--) {
    if (boundaries[i].start <= position) return i;
  }
  return boundaries.length - 1;
}

function describePosition(position, palace, { circle, mansions }) {
  const { branch, palaceLord, house, start } = palace;
  const mansion = mansions[locate(mansions, position)];
  return {
    house, branch, palaceLord, position,
    palaceDegree: mod(position - start, circle),
    mansion: mansion.name,
    mansionDegree: mod(position - mansion.start, circle),
    mansionLord: mansionLordOf(mansion.name),
  };
}

function buildLimits(houses, ming, circle) {
  const exitChildAge = Math.min(20, 11 + Math.floor((ming.palaceDegree + 1e-9) / 3));
  const child = Array.from({ length: exitChildAge - 1 }, (_, i) => {
    const age = i + 1;
    const house = houses[CHILD_HOUSES[i] ?? Math.max(15 - age, 0)];
    return { age, house: house.house, branch: house.branch, palaceLord: house.palaceLord };
  });
  let startAge = 1;
  const major = Array.from({ length: 12 }, (_, step) => {
    const houseIndex = mod(-step, 12);
    const { house, branch, palaceLord, start, span } = houses[houseIndex];
    const travel = step === 0 ? ming.palaceDegree : span;
    const endAgeExclusive = step === 0 ? exitChildAge : startAge + LIMIT_YEARS[houseIndex];
    const limit = {
      house, branch, palaceLord, startAge, endAgeExclusive, years: endAgeExclusive - startAge,
      startPosition: mod(start + travel, circle), endPosition: start, travel,
    };
    startAge = endAgeExclusive;
    return limit;
  });
  return { ageBasis: "出生记一岁", exitChildAge, child, major };
}

function natalFromPositions(sun, moon, hour, coordinates) {
  const { system, circle, palaces, mansions } = coordinates;
  const sunIndex = locate(palaces, sun);
  const sunPalace = palaces[sunIndex];
  const sunPalaceEnd = palaces[(sunIndex + 1) % 12].start;
  // 在日躔宫起生时，顺数地支至卯。黄道上的地支顺序与黄经增向相反。
  const birthHour = hourZhiIndex(assertHour(hour));
  const mingIndex = mod(sunIndex + birthHour - ZHI.indexOf("卯"), 12);
  const houses = HOUSE_NAMES.map((house, offset) => {
    const index = (mingIndex + offset) % 12;
    const { branch, start } = palaces[index];
    const span = mod(palaces[(index + 1) % 12].start - start, circle);
    return { house, branch, palaceLord: PALACE_LORDS[branch], start, span };
  });
  const mingPalace = houses[0];
  // 量天尺同位。授时宫宽不等，从宫尾量起，超出命宫时取宫首。
  const rawMingOffset = mingPalace.span - mod(sunPalaceEnd - sun, circle);
  const mingOffset = Math.max(0, rawMingOffset);
  const ming = describePosition(mod(mingPalace.start + mingOffset, circle), mingPalace, coordinates);
  ming.palaceDegree = mingOffset;
  const moonBranch = palaces[locate(palaces, moon)].branch;
  const shen = describePosition(moon, houses.find((entry) => entry.branch === moonBranch), coordinates);
  return {
    coordinateSystem: system, circle, birthHourBranch: ZHI[birthHour],
    ming, shen, mingClipped: rawMingOffset < 0, houses,
    limits: buildLimits(houses, ming, circle),
    // 保留当时宿界，行限查询可以复算序列化后的盘，也不会受后续换宿表影响。
    mansionStarts: mansions.map(({ name, start }) => ({ name, start })),
  };
}

/** 按回归黄道、给定日期的宿界排传统命身。t 为 J2000 起的儒略世纪数。 */
export function qizhengNatal({ sunLongitude, moonLongitude, hour, t = 0 }) {
  if (![sunLongitude, moonLongitude, t].every(Number.isFinite)) throw new RangeError("日月黄经与历元必须为有限数值");
  const coordinates = {
    system: "tropical", circle: 360, mansions: mansionBoundaries(t),
    palaces: TWELVE_SIGNS.map(({ start }, i) => ({ branch: SIGN_BRANCHES[i], start })),
  };
  return natalFromPositions(mod(sunLongitude, 360), mod(moonLongitude, 360), hour, coordinates);
}

/** 用古籍直接记载的日月宿度复算，坐标为授时古度。 */
export function qizhengNatalFromShoushi({ sun, moon, hour }) {
  return natalFromPositions(shoushiPosition(sun), shoushiPosition(moon), hour, shoushiCoordinates);
}

/** 按出生记一岁的行限岁数查询，含童限、当前大限及其行度。 */
export function qizhengLimitAtAge(natal, age) {
  if (!Number.isFinite(age) || age < 1) throw new RangeError("行限岁数须为大于等于一的有限数值");
  const { limits, houses, circle, mansionStarts } = natal;
  const major = limits.major.find((entry) => age >= entry.startAge && age < entry.endAgeExclusive);
  if (!major) return null;
  const remaining = (major.endAgeExclusive - age) / major.years;
  const palaceDegree = remaining * major.travel;
  const position = mod(major.endPosition + palaceDegree, circle);
  const palace = houses.find((entry) => entry.branch === major.branch);
  return {
    age, major, child: limits.child[Math.floor(age) - 1] ?? null,
    position: { ...describePosition(position, palace, { circle, mansions: mansionStarts }), palaceDegree },
  };
}

/** 以生年支加命宫，沿地支降序数至流年支，得小限宫。 */
export function qizhengMinorLimit(natal, birthYearBranch, yearBranch) {
  const birth = ZHI.indexOf(birthYearBranch);
  const year = ZHI.indexOf(yearBranch);
  if (birth < 0 || year < 0) throw new RangeError("小限需要有效的生年地支与流年地支");
  return natal.houses[mod(year - birth, 12)];
}
