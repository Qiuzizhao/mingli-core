// 《元史》卷五十四《授时历经》黄道宿度、黄道十二次宿度。
// 分、秒均百进；虚宿原文的「太」为四分之三分。以下以角初为零点。
const mansionWidths = {
  角: 12.87, 亢: 9.56, 氐: 16.40, 房: 5.48, 心: 6.27, 尾: 17.95, 箕: 9.59,
  斗: 23.47, 牛: 6.90, 女: 11.12, 虚: 9.0075, 危: 15.95, 室: 18.32, 壁: 9.34,
  奎: 17.87, 娄: 12.36, 胃: 15.81, 昴: 11.08, 毕: 16.50, 觜: 0.05, 参: 10.28,
  井: 31.03, 鬼: 2.11, 柳: 13, 星: 6.31, 张: 17.79, 翼: 20.09, 轸: 18.75,
};

const palaceStarts = [
  ["亥", "危", 12.6491], ["戌", "奎", 1.7363], ["酉", "胃", 3.7456],
  ["申", "毕", 6.8805], ["未", "井", 8.3494], ["午", "柳", 3.8680],
  ["巳", "张", 15.2606], ["辰", "轸", 10.0797], ["卯", "氐", 1.1452],
  ["寅", "尾", 3.0115], ["丑", "斗", 3.7685], ["子", "女", 2.0638],
];

let accumulated = 0;
const mansions = Object.entries(mansionWidths).map(([name, width]) => {
  const start = Number(accumulated.toFixed(4));
  accumulated += width;
  return { name, start };
});
const startByMansion = Object.fromEntries(mansions.map(({ name, start }) => [name, start]));

export const shoushiCoordinates = {
  system: "shoushi",
  circle: 365.2575,
  mansions,
  palaces: palaceStarts.map(([branch, mansion, degree]) => ({
    branch, start: Number((startByMansion[mansion] + degree).toFixed(4)),
  })).sort((a, b) => a.start - b.start),
};

/** 将「某宿几古度」换成以角初为零点的累计古度。 */
export function shoushiPosition({ mansion, degree }) {
  if (!Object.hasOwn(mansionWidths, mansion)) throw new RangeError(`未知的授时宿名: ${mansion}`);
  if (!Number.isFinite(degree) || degree < 0 || degree >= mansionWidths[mansion]) {
    throw new RangeError(`${mansion}宿入宿度超出授时宿宽`);
  }
  return startByMansion[mansion] + degree;
}
