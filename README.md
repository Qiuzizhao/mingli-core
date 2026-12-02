# mingli-core

命理核心算法库——**确定性术数引擎 + 真实天文星历 + schema 校验的 LLM 报告生成**，
抽成一个可复用、可验证、零副作用的轮子。

历法与日签规则在 1900–2100 全量日期上与基准引擎逐字节对拍一致；
八字运势、奇门起局、七政四余星历为完整实现，各有独立验证（见「验证」）。

## 目录

- [现在支持什么](#现在支持什么)
- [三条设计约定](#三条设计约定)
- [安装](#安装)
- [快速开始](#快速开始)
- [项目结构](#项目结构)
- [API 参考](#api-参考)
- [常见用法与注意事项](#常见用法与注意事项)
- [术数原理与实现（另见文档）](#术数原理与实现另见文档)
- [精度](#精度)
- [验证](#验证)
- [能力边界](#能力边界)
- [工具与测试](#工具与测试)

## 现在支持什么

| 模块 | 能力 | 实现性质 |
|---|---|---|
| 每日日签 | 干支、冲煞、建除、幸运色、气场、宜忌 | ✅ 确定性引擎（1096 天真实数据验证 100%） |
| 八字 | 四柱、十神、藏干/副星、五行统计、纳音、旬空、十二长生、神煞、命宫/胎元/身宫/胎息 | ✅ 传统术数算法 |
| 八字运势 | 起运、大运、流年、按年或交运日定位大运 | ✅ 与 lunar-javascript 对拍校验 |
| 奇门遁甲 | 节气定局、三元符头、超接置闰/拆补、地盘三奇六仪、天盘九星转盘、值符值使、八门、八神、空亡、驿马、门迫/击刑/入墓/伏吟/反吟 | ✅ 真实排盘（时家奇门转盘法） |
| 七政四余 | 十一曜星历、十二宫与二十八宿、安命安身、宫主度主、童限大限小限、合盘 | ✅ 天象锚点与古籍盘例 |
| 报告生成 | 提示词构建 + LLM 生成 + 结构化输出校验（LLM 客户端可注入） | ✅ 未配置 LLM 直接报错（无兜底） |

## 三条设计约定

1. **排盘纯离线，报告必须真生成**：日签/八字/奇门/七政四余全是不联网的确定性计算；报告文案必须由 LLM 产出——没配 LLM 抛 `LlmNotConfiguredError`，调用失败原样抛错，不产出任何兜底内容；
2. **算法与语料分离**：规则在 `src/*`，文案语料在 `src/data/lookups.js`，可用 `setLookups()` 整包替换；
3. **可复现**：所有"看起来随机"的字段（宜忌抽取）用日期种子做成确定性输出，可做快照测试。

## 安装

```bash
npm install mingli-core          # 发布后从 npm 安装
npm install <git-url>            # 或直接从 git 安装
```

本仓库内开发与自测：

```bash
npm install                      # 唯一运行时依赖：lunar-javascript（万年历/节气/农历）
npm test                         # 单元与回归测试
npm run verify                   # 类型检查 + 自包含的三套全量验证（八字 / 奇门 / 天文）
npm run verify:calendar          # 可选：与外部基准引擎对拍（路径见「验证」）
```

**运行环境**：Node ≥ 18，纯 ESM（不含 CJS 构建）。库内无 `node:fs`、无 JSON 导入、无动态 require，
浏览器与打包器（Vite / webpack / Rollup）可直接引用；网络请求只出现在报告层（调用 LLM 时）。

按需引入可用子路径（`exports` 已声明，利于 tree-shaking）：

```js
import { getDailyCheckin } from "mingli-core/calendar";
import { baziChart, baziYun } from "mingli-core/bazi";
import { qimenPan } from "mingli-core/qimen";
import { qizhengChart, synastry } from "mingli-core/qizheng";
import { buildBaziReport } from "mingli-core/report";
import lookups from "mingli-core/data/lookups";   // 原始语料表
```

## 快速开始

```js
import {
  getDailyCheckin,        // 日签
  baziChart, baziYun,     // 八字 + 大运
  qimenPan,               // 时家奇门真起局
  qizhengChart, synastry, // 七政四余星盘 + 合盘
  buildBaziReport, buildQimenReport, buildQizhengReport,
  createOpenAiCompatClient, llmEnabled,
} from "mingli-core";

// 1) 日签
getDailyCheckin("2026-02-10");
// → { ganzhi: "丙午年 庚寅月 乙卯日", chongSha: "冲鸡煞北", jianChu: "除", aura, yi, ji, ... }

// 2) 八字：四柱 + 神煞 + 大运
const chart = baziChart({ date: "1995-08-15", time: "14:30", sex: "female" });
chart.naYin;      // { 年柱: "山头火", 月柱: "泉中水", 日柱: "城头土", 时柱: "天上火" }
chart.xunKong;    // { 日柱: "申酉", ... }
chart.shenSha;    // [{ name: "天乙贵人", source: "日干", zhi: ["丑","未"], hits: ["时柱"] }, ...]
const yun = baziYun(chart);
yun.startAgeText; // "7年11个月10天"（起运）
yun.daYun[1];     // { ganZhi: "乙酉", startYear: 2003, endYear: 2012, startAge: 9, liuNian: [...] }

// 3) 奇门：真实起局（缺省用当前时刻，可显式指定）
const pan = qimenPan({ date: "2026-02-10", time: "12:00" });
pan.dun; pan.ju;          // "阳遁" 5
pan.usedTerm; pan.yuan;   // "立春" "中元"
pan.zhiFu;                // { star: "天心", palace: "乾", num: 6, seat: 6 }
pan.zhiShi;               // { door: "开门", palace: "乾", num: 6 }
pan.byNum[9];             // { earthGan: "壬", skyGan: "己", star: "天心", door: "景门", labels: ["时干"] }

// 4) 七政四余：真实星历 + 合盘
const a = qizhengChart({ date: "1995-08-15", time: "14:30" });
const b = qizhengChart({ date: "1993-11-02", time: "09:15" });
a.byName["木星"];  // { sign: "人马", signDegree: 5.74, mansion: "房", mansionDegree: 5.44, retrograde: false, dignity: "庙" }
synastry(a, b);    // { totalScore, dimensionScore: [默契度/支持力/长久性/财富力/沟通感], aspects: [...] }

// 5) 报告：文案必须由 LLM 生成（没有模板兜底）
const llm = createOpenAiCompatClient({ apiKey: process.env.MINGLI_LLM_KEY });

if (!llmEnabled({ llm })) throw new Error("未配置 LLM，报告入口应直接禁用");

const baziReport = await buildBaziReport({ date: "1995-08-15", time: "14:30", sex: "female" }, { llm });
baziReport.chart;   // 盘面来自算法
baziReport.yun;     // 大运来自算法
baziReport.coreElem; // 解读来自 LLM

const qimenReport = await buildQimenReport(
  { question: "今年适合换工作吗？", date: "2026-02-10", time: "12:00" },
  { llm }
);
qimenReport.pan;          // 真起局盘面（算法）
qimenReport.qimenDetail;  // 渲染器同构九宫（算法）

// 失败语义很明确：没配 LLM → LlmNotConfiguredError；模型报错 → 原样抛出；
// 返回结构缺字段 → ReportShapeError（problems 列出所有问题路径）
```

浏览器 / 打包器同样可用：库内无 `node:fs`、无 JSON 导入、无动态 require。

## 项目结构

```
src/
├─ index.js                统一出口：把下面各模块全部再导出
├─ calendar/               历法与四柱（确定性计算，无 IO、无网络）
│  ├─ constants.js         干支 / 生肖 / 五行 / 建除 / 节气→月支 / 藏干 / 十神表 / 煞方向
│  ├─ wuxing.js            五行生克、阴阳、十神判定
│  ├─ jieqi.js             节气日期表（日期级，换柱用）+ 24 节气精确时刻 + 最近节气查询
│  ├─ ganzhi.js            年 / 月 / 日 / 时柱（五虎遁、五鼠遁）、时支序
│  ├─ daily.js             日签 getDailyCheckin() 与 verifyDaily()
│  └─ pillars.js           四柱与完整排盘：baziPillars / baziPillarsExact / baziChart /
│                          baziChartDisplay / gongWei / lunarOf
├─ bazi/                   八字扩展（依赖 calendar）
│  ├─ jiazi.js             六十甲子表与索引运算
│  ├─ nayin.js             纳音（60 甲子 → 30 音）
│  ├─ xun.js               旬首与旬空
│  ├─ changsheng.js        十二长生
│  ├─ shensha.js           神煞表与排神煞
│  └─ yun.js               起运 / 大运 / 流年
├─ qimen/                  奇门遁甲（依赖 calendar、bazi 的甲子与旬空）
│  ├─ ju.js                定局：节气、符头、三元、局数表、阴阳遁、超接置闰
│  └─ pan.js               排盘：地盘三奇六仪、值符值使、天盘转盘、八门、八神、状态标记、
│                          渲染器同构输出
├─ qizheng/                七政四余（自包含）
│  ├─ astro/julian.js      儒略日 / ΔT / 黄赤交角 / 岁差 / 坐标换算
│  ├─ astro/precision.js   力学时换算与 Astronomy Engine 地心坐标
│  ├─ astro/mansion-stars.js  二十八宿距星赤经、赤纬与自行
│  ├─ astro/sun.js         太阳视黄经
│  ├─ astro/moon.js        太阴黄经黄纬
│  ├─ astro/planets.js     五星地心位置、逆行判定
│  ├─ astro/remainders.js  四余（罗睺 / 计都 / 月孛 / 紫气）
│  ├─ mansions.js          二十八宿宿度表、十二宫 / 十二次
│  ├─ natal.js             安命安身、宫主度主、童限大限小限
│  ├─ shoushi.js           授时历黄道宿度与十二次宫界
│  └─ chart.js             星盘组装、相位、合盘评分
├─ report/                 内容层（唯一会联网的部分）
│  ├─ llm.js               LLM 客户端：OpenAI 兼容协议 / 环境变量 / 可注入
│  ├─ schema.js            输出结构定义 + 结构校验 + 三个模块的提示词
│  ├─ generator.js         三个 build*Report 入口
│  └─ errors.js            LlmNotConfiguredError / ReportShapeError
├─ data/                   语料（气场文案 / 宜忌池 / 五行配色）
│  ├─ index.js             getLookups / setLookups / resetLookups
│  └─ lookups.js           内置语料（由 tools/build-lookups.mjs 生成，请勿手改）
└─ utils/
   ├─ random.js            FNV-1a / mulberry32 / 确定性抽样
   └─ validate.js          日期、时间、小时校验

types/index.d.ts           公共 API 类型声明
tools/                     开发与校验工具（不参与运行时）
test/                      node:test 用例
```

**依赖方向**是单向的，不会成环：

```
utils  ←  calendar  ←  bazi  ←  qimen
                     ←  report  ←（bazi / qimen / qizheng 的盘面数据）
        qizheng    ←（自包含）
```

也就是说：**算法层永远不依赖报告层**。你可以只用 `mingli-core/calendar`、`/bazi`、`/qimen`、`/qizheng`
而不引入任何网络代码。

**想改什么，动哪里**：

| 想做的事 | 改这里 |
|---|---|
| 加一条日签字段（如新增宜忌维度） | `calendar/daily.js` + `data/lookups.js` |
| 调整换柱口径 / 晚子时 | `calendar/pillars.js`、`calendar/ganzhi.js` |
| 加神煞、改长生表 | `bazi/shensha.js`、`bazi/changsheng.js` |
| 改起运折算 / 加大运步数 | `bazi/yun.js` |
| 改奇门定局（拆补 ↔ 置闰） | `qimen/ju.js` |
| 改八门步法、状态标记判据 | `qimen/pan.js` |
| 换星历精度 / 加星体 | `qizheng/astro/*` |
| 换宿度体系 / 紫气约定 | `qizheng/mansions.js`、`qizheng/astro/remainders.js` |
| 改提示词 | `report/schema.js` |
| 换 LLM / 网关 | `report/llm.js`（或直接注入自己的 client） |
| 换语料文案 | `data/lookups.js` 或运行时 `setLookups()` |

## API 参考

### 日历与排盘（`mingli-core/calendar`）

| API | 返回 |
|---|---|
| `getDailyCheckin(dateStr)` | `{ solarDate, lunarDate, ganzhi, chongSha, jianChu, luckyColor, aura, yi, ji }` |
| `verifyDaily(dateStr, expected)` | 逐字段比对结果 `{ solarDate, lunarDate, …, yiInPool, jiInPool, all }` |
| `baziChart(input, opts?)` | 完整排盘（字段见下） |
| `baziChartDisplay(chart)` | 结果页同构视图 `{ 年柱: { 主星, 天干, 地支, 藏干, 副星 }, … }` |
| `baziPillars(dateStr, hour?, opts?)` | `{ yearGZ, monthGZ, dayGZ, hourGZ }`（日期级换柱） |
| `baziPillarsExact(dateStr, hour?, minute?, opts?)` | 同上，但按**交节时刻**换柱 |
| `gzYear(dateStr)` / `gzMonth(dateStr, yearGZ)` / `gzDay(dateStr)` / `gzHour(dayGan, hour)` | 单柱干支 |
| `hourPillar(dateStr, hour, lateZiHour?)` / `hourZhi(hour)` / `hourZhiIndex(hour)` | 时柱 / 时支 / 时支序 |
| `jieDatesFor(year)` | 十二"节"的日期表 `{ 立春: ["YYYY-MM-DD", …], … }` |
| `solarTermsFor(year)` | 二十四节气的**精确交节时刻** `{ 春分: { y, m, d, hour, minute, date, time }, … }` |
| `lastJieBefore(dateStr)` / `lastSolarTermBefore(dateStr, time?)` | 最近的节 / 节气 |
| `tenGod(dayGan, otherGan)` | 十神 |
| `wuXingOfGan` / `wuXingOfZhi` / `yinYangOfGan` / `yinYangOfZhi` / `sheng` / `ke` / `shengWo` / `keWo` | 五行与阴阳换算 |
| `hiddenStems(zhi)` | 地支藏干数组 |
| `lunarOf(dateStr)` | `{ monthInChinese, dayInChinese, text, yearInGanZhi, jieQi }` |

`baziChart` 入参：

| 字段 | 类型 | 说明 |
|---|---|---|
| `date` | `string` | **必填**，`YYYY-MM-DD` |
| `time` | `string` | `HH:mm`；与 `hour`/`minute` 二选一 |
| `hour` / `minute` | `number` | 小时 0-23、分钟 0-59 |
| `name` / `place` | `string` | 可选，原样透传（用于报告文案） |
| `sex` | `"male"` / `"female"` | 可选；给了才能排大运 |

`baziChart` 选项：`termBoundary: "date" \| "exact"`（默认 `date`）、`lateZiHour: "next" \| "same"`（默认 `next`）。

`baziChart` 返回字段：`input`、`solar`、`lunar`、`pillars`、`columns`、`dayMaster`、`monthLing`、
`wuXingCount`、`missingWuXing`、`termBoundary`、`lateZiHour`、`naYin`、`changSheng`、`xunKong`、
`gongWei`、`shenSha`。
其中 `columns[].*` 为 `{ name, gz, gan, zhi, ganWuXing, zhiWuXing, ganYinYang, zhiYinYang, tenGod,
hidden[{ gan, wuXing, tenGod }], naYin, xun, xunKong, xunKongText, diShi }`。

### 八字运势（`mingli-core/bazi`）

| API | 返回 |
|---|---|
| `baziYun(chart, opts?)` | `{ sex, forward, sect, qiYun, startSolar, startAgeText, daYun[] }` |
| `daYunOfYear(yun, year)` | 该年所处的大运项（含该运的流年列表） |
| `daYunOfDate(yun, date)` | 按公历日定位大运，交运当天进入新运 |
| `qiYun(dateStr, timeStr, forward, sect?)` | `{ forward, year, month, day, hour, startSolar, sect }` |
| `adjacentJie(dateStr, timeStr?)` | `{ prev, next }`（前后"节"及其精确时刻，起运折算用） |
| `naYin(gz)` / `naYinWuXing(gz)` / `NAYIN` | 纳音 |
| `xunShou(gz)` / `xunOf(gz)` / `xunKong(gz)` / `xunKongText(gz)` | 旬首与旬空 |
| `diShi(gan, zhi)` / `diShiOf(gan)` / `CHANG_SHENG` | 十二长生 |
| `shenShaOf(chart)` | `[{ name, source, zhi, hits }]`（`hits` 为命中的柱名） |
| `jiaZiIndex(gz)` / `jiaZiAt(i)` / `shiftGanZhi(gz, steps)` / `JIA_ZI` | 六十甲子运算 |
| `normalizeSex(sex)` / `addYMD({y,m,d}, addYears, addMonths, addDays)` | 辅助函数 |

`baziYun` 选项：`{ sex, sect: 1 \| 2, daYunCount = 10, liuNianPerDaYun = 10, untilYear }`。
`sex` 缺省取 `chart.input.sex`；都没有则抛 `TypeError`。
大运项的 `startDate` / `endDate` 是含首尾的公历日期区间。流年列表按 `startYear` / `endYear` 归属并截断。

### 奇门遁甲（`mingli-core/qimen`）

| API | 返回 |
|---|---|
| `qimenPan({ date, time \| hour \| minute }, opts?)` | 完整盘面 |
| `qimenPanByNumber(number, input, opts?)` | 报数起局（1-9 定局，符使仍按实际时辰） |
| `dingJu(dateStr, timeStr?, opts?)` | 定局结果 `{ judgeDate, term, usedTerm, yuan, fuTou, chaoshenDays, relation, leap, dun, yang, ju, method }` |
| `fuTou(dateStr)` | `{ gz, date, yuan, yuanName, daysBefore }` |
| `earthPlate(ju, yang)` | 地盘 `{ 宫号: 干 }` |
| `toRendererBoard(pan)` | 9 宫数组（与结果页渲染器同构，前端零改动） |
| `JU_TABLE` / `YANG_DUN_TERMS` / `YUAN_NAMES` | 二十四节气三元局数表 / 阳遁节气 / 三元名 |
| `NUM_PALACE` / `PALACE_NUM` / `NUM_STAR` / `NUM_DOOR` / `SHEN8` / `YI_QI_ORDER` / `XUN_SHOU_YI` | 宫位、九星、八门、八神、六仪三奇、旬首对应表 |
| `PALACE_WUXING` / `DOOR_WUXING` / `JI_XING` / `RU_MU` / `ZHI_PALACE` | 宫门五行、击刑、入墓、地支落宫 |

`qimenPan` 选项：`{ method: "拆补" \| "置闰", ju, dun, lateZiHour }`。
时间支持 `HH:mm:ss`，省略秒时取该分钟的起点。晚子时仅推进术数日界，交节按原输入时刻比较。

盘面字段：`date`、`judgeDate`（晚子时归次日后的实际起局日）、`lateZiHour`、`time`、`dayGZ`、`hourGZ`、
`xunShou`、`xunYi`、`dun`、`yang`、`ju`、`yuan`、`method`、`term`、`usedTerm`、`relation`、
`chaoshenDays`、`leap`、`zhiFu{ star, palace, num, seat, seatPalace, landingNum, landingPalace }`、
`zhiShi{ door, palace, num, landingNum, landingPalace }`、`hourGanPalace`、`kong{ zhi, palaces }`、`yiMa{ zhi, num, palace }`、
`cells[9]`、`byNum`（按宫号取）。
值符和值使的 `num`、`palace` 为原宫，`landingNum`、`landingPalace` 为转盘后的落宫。

`cells[]` 中的 `guestStar`、`guestSkyGan` 表示随天芮转动的天禽和中五天盘干。中五宫保留地盘干。
`labels` 是中文标记（空亡/门迫/击刑/入墓/伏吟/反吟/驿马/值符/值使/时干）。

### 七政四余（`mingli-core/qizheng`）

| API | 返回 |
|---|---|
| `qizhengChart({ date, time \| hour \| minute, tz? })` | 星盘（11 曜），`time` 支持到秒，`natal` 包含命身、十二人事宫、童限和大限 |
| `qizhengNatal({ sunLongitude, moonLongitude, hour, t? })` | 用已知黄经、当地小时和儒略世纪数直接排命身 |
| `qizhengNatalFromShoushi({ sun, moon, hour })` | 用古籍日月的 `{ mansion, degree }` 复算授时历命盘和行限 |
| `qizhengLimitAtAge(natal, age)` | 查询童限、大限及行度宫主与度主，支持半岁 |
| `qizhengMinorLimit(natal, birthYearBranch, yearBranch)` | 给定生年支与流年支查询小限宫 |
| `aspectsBetween(a, b)` | `[{ a, b, aspect, angle, orb, exact }]` |
| `synastry(a, b)` | `{ totalScore, dimensionScore[5], aspects, keyAspects, aspectCount, summary }` |
| `sunLongitude(jdUT)` / `moonLongitude(jdUT)` / `planetLongitude(name, jdUT)` | 黄经（度） |
| `planetGeocentric(name, jdTT)` / `isRetrograde(name, jdTT)` | 地心位置 / 逆行判定 |
| `fourRemainders(jdTT)` | `{ 罗睺, 计都, 月孛, 紫气 }` |
| `mansionOf(longitude, t, tolerance?)` / `mansionBoundaries(t)` / `signOf(longitude, tolerance?)` | 入宿 / 宿界 / 入宫，可传非负角度容差查询临界 |
| `setMansionTable(table)` / `resetMansionTable()` / `getMansionTable()` | 替换 / 复位宿度表 |
| `setZiQiConfig(cfg)` / `getZiQiConfig()` | 紫气约定（周期 / 方向 / 历元） |
| `julianDay` / `julianDayFromLocal` / `fromJulianDay` / `centuries` / `deltaT` / `obliquity` / `precessLongitude` / `eclipticToEquatorial` / `angularDistance` / `norm360` | 时间与坐标基础 |
| `DIGNITY` / `ASPECTS` / `ASPECT_WEIGHT` / `SYNASTRY_RULES` / `PLANET_NAMES` / `ELEMENTS` / `TWELVE_SIGNS` / `TWELVE_CI` / `MANSIONS_J2000` | 庙旺表、相位、权重、合盘规则、行星根数、宿度表 |

星盘返回 `input`、儒略日、ΔT、黄赤交角、`bodies[11]`、`byName`、`日曜`、`月曜`、月日黄经差 `elongation` 和 `natal`。
各曜的 `palaceBranch`、`palaceLord`、`mansionLord` 对应宫支、宫主和度主。`tz` 默认 `+8`。
缺省出生时刻时，按午时暂排并在 `input.timeAssumed` 中标记。

各曜的 `signBoundary`、`mansionBoundary` 提供最近界线的黄经 `longitude`、距离 `distance` 和相邻宫宿 `adjacent`。
距离进入容差时，`nearBoundary` 为真，盘面仍保留模型给出的宫宿，报告会提示临界。
`longitude` 用计算原值归类，宫度和宿度的显示舍入在上界前收住。
`julianDayTT` 和 `ttOffsetSeconds` 记录实际用于星历的时间换算。

```js
import { qizhengChart, qizhengLimitAtAge, qizhengMinorLimit } from "mingli-core/qizheng";

const { natal } = qizhengChart({ date: "1995-08-15", time: "14:30", tz: 8 });
console.log(natal.ming, natal.shen);
console.log(qizhengLimitAtAge(natal, 18)); // 出生记一岁，这盘 18 岁交相貌限
console.log(qizhengMinorLimit(natal, "亥", "午"));
```

现代盘用回归黄道 360°，授时复算用角初起 365.2575 古度。行限取出生记一岁，区间含起岁，至交下一限前为止。
底本、换算规则和算例见原理文档的「安命、安身与行限」。

### 报告生成（`mingli-core/report`）

| API | 返回 |
|---|---|
| `buildBaziReport(input, opts?)` | `{ coreElem, coreMagnetic, fourPillars, recommendations, luckCycles, chart, yun }` |
| `buildQimenReport(input, opts?)` | `{ Summary, Overview, CoreSolution, IndepthAnalysis, yiMa, qimenDetail, pan, question }` |
| `buildQizhengReport(input, opts?)` | `{ profile, Analysis, relationship, trendAnalysis, charts, synastry, transits }` |
| `llmEnabled(opts?)` | 是否已配置可用 LLM（前置检查用） |
| `createOpenAiCompatClient(config)` | LLM 客户端（OpenAI 兼容协议） |
| `clientFromEnv(env?)` / `setDefaultLlmClient(c)` / `getDefaultLlmClient()` / `resolveLlmClient(c)` | 客户端来源与注入 |
| `assertReportShape(kind, data)` | 结构校验；不通过抛 `ReportShapeError` |
| `baziPrompts` / `qimenPrompts` / `qizhengPrompts` | `{ system, user }`，可自行取用或改造 |
| `REPORT_SHAPES` / `BAZI_SHAPE` / `QIMEN_SHAPE` / `QIZHENG_SHAPE` | 结构描述表 |
| `MingliReportError` / `LlmNotConfiguredError` / `ReportShapeError` | 错误类型 |

八字报告支持通过 `opts.sect` 选择起运折算，返回 `currentLuck` 记录报告时刻的运段及按立春时刻换算的流年。七政四余报告要求双方出生日期有效，
其 `relationship` 中的综合分和维度分与 `synastry` 一致，解读由模型生成。出生时刻缺省时以午时暂排，两处同时返回 `estimated` 与 `assumedPeople`。
流曜返回 `transits.signBoundaries` 及供结果页显示的 `trendAnalysis.transitNote`。

`opts.llm` 未传时，使用 `setDefaultLlmClient()` 注入的客户端，其次按环境变量惰性构造。三类报告均可用 `opts.now` 固定报告时刻。自定义客户端的 `json` 可从第三个参数读取确定性排盘上下文。
**没有 `forceTemplate` 这类选项**——报告不做兜底。

报告入参：

| 模块 | 入参 |
|---|---|
| 八字 | `{ date, time, hour, minute, name, sex, place }`（同 `baziChart`） |
| 奇门 | `{ question, date?, time?, number? }`——`date`/`time` 缺省取当前时刻；给 `number` 则报数起局 |
| 七政 | `{ people: [{ name, date, time, hour, minute, place, sex, tz }], relationship }` |

### 语料与工具（`mingli-core`）

| API | 说明 |
|---|---|
| `getLookups()` / `setLookups(lookups)` / `resetLookups()` / `builtinLookups` | 读取 / 整包替换 / 复位语料 |
| `pickSeeded(list, n, seed)` / `mulberry32(seed)` / `fnv1a(str)` / `hashStr` | 确定性随机工具 |
| `parseTime(t)` / `assertDateStr(s)` / `assertHour(h)` | 输入解析与校验（非法输入抛 `TypeError` / `RangeError`） |

## 常见用法与注意事项

**输入格式**：`date` 必须是 `YYYY-MM-DD`（严格，`2026-2-10` 会抛错），`time` 是 `HH:mm`。
算法层不做"猜你想要"的修正——非法输入直接抛 `TypeError` / `RangeError`。

**时区**：八字与奇门的显式日期时间按输入读取。奇门报告缺省时取北京时间到秒，七政四余报告的流曜也取实际报告时刻并附北京时间。七政四余命盘按 `tz`（默认 `+8`）换算成世界时，跨时区用户需显式传 `tz`。

**口径都是显式选项**，不做隐式猜测：

```js
baziChart({ date, time, sex }, { termBoundary: "exact", lateZiHour: "same" }); // 换柱口径 / 晚子时
qimenPan({ date, time }, { method: "置闰" });                                 // 拆补 ↔ 置闰
baziYun(chart, { sect: 2 });                                                  // 起运折算流派
```

默认值与差异示例见 [docs/PRINCIPLES.md](docs/PRINCIPLES.md) 的「口径与流派」一节。

**报告必须配 LLM**，失败语义固定：

```js
import {
  buildBaziReport, llmEnabled, createOpenAiCompatClient,
  LlmNotConfiguredError, ReportShapeError,
} from "mingli-core";

const llm = createOpenAiCompatClient({ apiKey: process.env.MINGLI_LLM_KEY });
if (!llmEnabled({ llm })) throw new Error("报告入口应禁用");   // 建议在服务启动时检查一次

try {
  const report = await buildBaziReport(input, { llm });
} catch (e) {
  if (e instanceof LlmNotConfiguredError) { /* 未配置 LLM：禁用入口或提示配置 */ }
  else if (e instanceof ReportShapeError) { /* 模型返回结构不合格，e.problems 列出问题路径 */ }
  else { /* 超时 / HTTP 错误：原样抛出，由调用方决定重试或上报 */ }
}
```

**只用盘面、不生成报告**：只 import 算法子路径即可，全程不涉及网络。

**自定义 LLM（自建网关 / 换模型）**：只要提供带 `enabled` 与 `json(system, user)` 的对象：

```js
const myGateway = {
  enabled: true,
  async json(system, user) {
    const r = await fetch("https://my-gateway/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ system, user }),
    });
    return r.json();            // 必须返回符合该模块 schema 的对象
  },
};
await buildQimenReport({ question: "今年适合换工作吗？" }, { llm: myGateway });
```

环境变量走 `clientFromEnv()`：`MINGLI_LLM_KEY` / `MINGLI_LLM_BASE` / `MINGLI_LLM_MODEL`
（兼容旧名 `AURACLE_LLM_*`），也可用 `setDefaultLlmClient()` 全局注入一次。

**替换语料**（气场文案 / 宜忌池 / 五行配色）：

```js
import { setLookups, getLookups, resetLookups } from "mingli-core";

setLookups({
  ...getLookups(),
  aura: { "除|乙": "自定义文案" },
  yiJiPool: { "除|乙": { yi: ["…"], ji: ["…"] } },
});
resetLookups();   // 复位为内置语料
```

**缓存与配置**：节气表按年缓存，可用 `clearJieQiCache()` 清空。节气表、日签色组、自订语料和宿表的查询结果是独立快照。替换语料、宿表及紫气配置在当前进程全局生效，适合在进程初始化阶段设置。

## 术数原理与实现（另见文档）

README 只讲这个库怎么装、怎么调、结构如何。**每套术数本身的原理、规则怎么推、本库用什么技术实现这些规则**，单独写在 [docs/PRINCIPLES.md](docs/PRINCIPLES.md)。

| 体系 | 一句话原理 | 本库的实现方式 |
|---|---|---|
| 日签（黄历） | 以日干支与月建（建除）定当日的冲煞、宜忌、气场等 | 规则 + 查表 + 日期种子确定性抽样 |
| 八字 | 以出生时刻的四柱干支为基准，用十神与五行生克推演大运流年 | 规则 + 表驱动；与独立命理库逐例对拍 |
| 奇门遁甲 | 以时辰定局、以九宫方位布局，用星、门、神、三奇六仪描述态势与应期 | 纯规则实现（转盘与飞布）；用结构不变量验证 |
| 七政四余 | 以日月五星加四余在黄道十二宫、二十八宿的位置排盘 | Astronomy Engine 离线星历，JPL Horizons 独立对拍 |
## 精度

1900–2100 年取 113 个时刻，和 JPL Horizons 的地心当日黄道经纬对拍。下表是 791 条记录中的实测最大偏差和盘面的黄经临界预警阈值，单位均为度。 [JPL Horizons 观测量 31](https://ssd.jpl.nasa.gov/horizons/manual.html#obsquan)

| 七曜 | 黄经最大差 | 黄纬最大差 | 入宫预警阈值 |
|---|---:|---:|---:|
| 太阳 | 0.000381 | 0.000479 | 0.001 |
| 太阴 | 0.001153 | 0.000311 | 0.003 |
| 水星 | 0.001710 | 0.001684 | 0.004 |
| 金星 | 0.005381 | 0.002293 | 0.012 |
| 火星 | 0.003186 | 0.002875 | 0.008 |
| 木星 | 0.002484 | 0.003209 | 0.006 |
| 土星 | 0.002831 | 0.005969 | 0.006 |

入宿预警在对应的入宫阈值上加 0.003°，覆盖距星宿界模型的取位余量。预警阈值基于样本和模型留量。四余按平均轨道或传统约定计算，各曜结果中的 `longitudeTolerance` 为 `null`。

## 验证

```bash
npm test              # 古籍盘例、边界回归、线上样本、天象锚点
npm run verify        # 类型、八字、奇门、天文和 Horizons 离线对拍
```

| 验证脚本 | 规模 | 结果 |
|---|---|---|
| `verify:bazi` 与 lunar-javascript 对拍 | 1900–2100：**26696** 个出生时刻 × 2 性别，含两种起运折算与交运日 | 400440 项一致 |
| `verify:qimen` 排盘结构不变量 | 1900–2100 每 7 小时一盘，拆补、置闰各 **251706** 盘 | 各 5537532 项通过 |
| `verify:astro` 天文独立性检验 | 1900–2100：节气、日月食、行星物理约束与锚点 | ✅ 全部通过 |
| `verify:horizons` JPL 独立对拍 | 113 时刻 × 七曜，逐条查经纬和宫宿 | 791 条通过，1 个宫位分歧明确标为临界 |
| `verify:calendar`（可选）与基准引擎对拍 | 1900–2100：日签 **73414 天** 全字段 + 四柱 **440484 组** | ✅ 513898 项逐字节一致 |

`verify:calendar` 属于可选步骤——它需要一个外部基准引擎作为真值源，路径通过环境变量
`MINGLI_BASELINE_ENGINE` 或命令参数传入：

```bash
MINGLI_BASELINE_ENGINE=/path/to/calendar-engine.mjs npm run verify:calendar
```

奇门的结构检查包括地盘九干、天盘九星和九干、八门、八神、天禽寄宫、值符随时干、
值使按九宫数时、空亡及驿马。单元测试另有古籍盘例和晚子时交节复现样本。

### 为什么这些数字可信

验证脚本使用以下参照：

| 校验 | 真值来源 | 能证伪什么 |
|---|---|---|
| 历法对拍（可选） | 外部基准引擎（需自行提供路径） | 历法规则实现是否走样 |
| 八字对拍 | lunar-javascript（独立实现的权威万年历/命理库） | 大运顺逆、起运折算、纳音、旬空、长生、命宫是否算错 |
| 奇门不变量 | 排盘规则本身（值符随时干、九宫各藏一干、星门神各一次…） | 转盘/飞布/跳中宫等结构性错误 |
| 天文检验 | 节气（太阳黄经 15° 整数倍的定义）、真实日月食时刻、真实行星入宫事件 | 星历公式、ΔT、岁差、参考系错误 |
| Horizons 对拍 | 地心当日黄道经纬，输出量 31 | 星位偏差和临界归属 |

其中天文那一套是最"硬"的：节气的定义就是太阳视黄经走到 15° 的整数倍，所以拿 lunar-javascript
给出的**精确交节时刻**反查太阳黄经，偏差必须趋近 0——这是无法靠"自己抄自己"通过的检验。

### 被回归测试锁住的几个关键点

以下事项都写进了 `test/`，改动相关代码时会立刻失败：

| 断言 | 位置 | 防的是什么 |
|---|---|---|
| 节气时刻的太阳黄经 = 15° 整数倍（偏差 < 0.05°） | `qizheng.test.js` | 儒略日、ΔT、太阳公式、参考系出错 |
| 日月食时刻的日月黄经差 = 0° / 180°（偏差 < 0.5°） | `qizheng.test.js` | 月亮周期项、章动与附加项缺失 |
| ΔT 与公布实测值一致（< 0.5 秒）且 1972–2200 无跳变 | `qizheng.test.js` | 分段区间取错、段间不连续 |
| 木星由金牛入双子、太阴由尾宿入箕宿、闰秒换算 | `qizheng-horizons.test.js` | 实际跨界、邻宫邻宿、显示进位与时间换算 |
| 奇门：值符随时干、九宫各藏一干、星门神各一次 | `qimen.test.js` + `parity-qimen.mjs` | 转盘偏移、跳中宫、旬首取错 |
| 八字：起运/大运/纳音/旬空/长生与 lunar-javascript 一致 | `parity-bazi.mjs` | 顺逆判定、折算公式、表数据错位 |
| 未配置 LLM 必须抛 `LlmNotConfiguredError` | `report.test.js` | 又退回"静默产出兜底内容" |

## 能力边界

- **奇门**：时家转盘支持拆补与《遁甲演义》口径的置闰。置闰以 1598-11-25 大雪上元为起算点，按本库定气节气连续排局，中五寄坤。出处与验算盘例见原理文档。
- **七政四余** · 现代盘宿界取星表距星的当日真黄道黄经，紫气采用约定配置。古籍复算接收书中日月入宿度，使用授时历的不等宽宫界。
- **地点**：星历按时区偏移（默认 +8）换算，**未内置城市 → 时区映射**；不做地平坐标，因此不需要经纬度。
- **未包含**：紫微斗数、六壬、择日；神煞只收录各派一致的常用项。

## 工具与测试

| 工具 | 作用 | 运行依赖 |
|---|---|---|
| `tools/parity-bazi.mjs` | 与 lunar-javascript 对拍八字扩展（四柱/纳音/旬空/长生/命宫/起运/大运/流年） | 自包含 |
| `tools/parity-qimen.mjs` | 奇门排盘结构不变量自检（值符随时干、九宫各藏一干、星门神各一次……） | 自包含 |
| `tools/verify-astro.mjs` | 天文独立性检验（节气黄经、日月食时刻、行星物理约束与入宫锚点） | 自包含 |
| `tools/verify-horizons.mjs` | 与 JPL Horizons 独立对拍 | 仓库内的 `test/fixtures/horizons.json` |
| `tools/build-horizons-fixtures.mjs` | 刷新 JPL 对拍数据 | NASA/JPL Horizons API |
| `tools/parity-check.mjs` | 与外部基准引擎对拍历法 / 日签 / 四柱 | 需 `MINGLI_BASELINE_ENGINE` |
| `tools/build-lookups.mjs` | 由 lookups.json 重新生成 `src/data/lookups.js` | 需源文件路径 |
| `test/*.test.js` | 古籍盘例、边界回归、真实线上样本、已知天象锚点、失败语义 | `npm test`（node --test） |
| `test/types/usage.ts` | 类型声明检查：用 `tsc --strict` 编译一份覆盖主要 API 的调用样例 | `npm run verify:types` |

各工具的验证规模与结果见上一节「验证」。
