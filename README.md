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
- [核心算法要点](#核心算法要点)
- [算法细节：每个手法具体怎么算](#算法细节每个手法具体怎么算)
- [口径与流派（重要）](#口径与流派重要)
- [精度](#精度)
- [验证](#验证)
- [能力边界](#能力边界)
- [工具与测试](#工具与测试)

## 现在支持什么

| 模块 | 能力 | 实现性质 |
|---|---|---|
| 每日日签 | 干支、冲煞、建除、幸运色、气场、宜忌 | ✅ 确定性引擎（1096 天真实数据验证 100%） |
| 八字 | 四柱、十神、藏干/副星、五行统计、纳音、旬空、十二长生、神煞、命宫/胎元/身宫/胎息 | ✅ 传统术数算法 |
| 八字运势 | 起运、大运、流年、当前大运定位 | ✅ 与 lunar-javascript 29 万例对拍一致 |
| 奇门遁甲 | 节气定局、三元符头、超接置闰/拆补、地盘三奇六仪、天盘九星转盘、值符值使、八门、八神、空亡、驿马、门迫/击刑/入墓/伏吟/反吟 | ✅ 真实排盘（时家奇门转盘法） |
| 七政四余 | 日月五星 + 四余的**真实地心黄经黄纬**、十二宫、二十八宿入宿度、庙旺平陷、逆行、相位、合盘评分 | ✅ 天文星历（Meeus + JPL 根数） |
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
npm test                         # 53 个用例
npm run verify                   # 自包含的三套全量验证（八字 / 奇门 / 天文）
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
│  ├─ astro/sun.js         太阳视黄经
│  ├─ astro/moon.js        太阴黄经黄纬
│  ├─ astro/planets.js     五星地心位置、逆行判定
│  ├─ astro/remainders.js  四余（罗睺 / 计都 / 月孛 / 紫气）
│  ├─ mansions.js          二十八宿宿度表、十二宫 / 十二次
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
| `qiYun(dateStr, timeStr, forward, sect?)` | `{ forward, year, month, day, startSolar, sect }` |
| `adjacentJie(dateStr, timeStr?)` | `{ prev, next }`（前后"节"及其精确时刻，起运折算用） |
| `naYin(gz)` / `naYinWuXing(gz)` / `NAYIN` | 纳音 |
| `xunShou(gz)` / `xunOf(gz)` / `xunKong(gz)` / `xunKongText(gz)` | 旬首与旬空 |
| `diShi(gan, zhi)` / `diShiOf(gan)` / `CHANG_SHENG` | 十二长生 |
| `shenShaOf(chart)` | `[{ name, source, zhi, hits }]`（`hits` 为命中的柱名） |
| `jiaZiIndex(gz)` / `jiaZiAt(i)` / `shiftGanZhi(gz, steps)` / `JIA_ZI` | 六十甲子运算 |
| `normalizeSex(sex)` / `addYMD({y,m,d}, addYears, addMonths, addDays)` | 辅助函数 |

`baziYun` 选项：`{ sex, sect: 1 \| 2, daYunCount = 10, liuNianPerDaYun = 10, untilYear }`。
`sex` 缺省取 `chart.input.sex`；都没有则抛 `TypeError`。

### 奇门遁甲（`mingli-core/qimen`）

| API | 返回 |
|---|---|
| `qimenPan({ date, time \| hour \| minute }, opts?)` | 完整盘面 |
| `qimenPanByNumber(number, input, opts?)` | 报数起局（1-9 定局，符使仍按实际时辰） |
| `dingJu(dateStr, timeStr?, opts?)` | 定局结果 `{ term, usedTerm, yuan, fuTou, chaoshenDays, relation, leap, dun, yang, ju, method }` |
| `fuTou(dateStr)` | `{ gz, date, yuan, yuanName, daysBefore }` |
| `earthPlate(ju, yang)` | 地盘 `{ 宫号: 干 }` |
| `toRendererBoard(pan)` | 9 宫数组（与结果页渲染器同构，前端零改动） |
| `JU_TABLE` / `YANG_DUN_TERMS` / `YUAN_NAMES` | 二十四节气三元局数表 / 阳遁节气 / 三元名 |
| `NUM_PALACE` / `PALACE_NUM` / `NUM_STAR` / `NUM_DOOR` / `SHEN8` / `YI_QI_ORDER` / `XUN_SHOU_YI` | 宫位、九星、八门、八神、六仪三奇、旬首对应表 |
| `PALACE_WUXING` / `DOOR_WUXING` / `JI_XING` / `RU_MU` / `ZHI_PALACE` | 宫门五行、击刑、入墓、地支落宫 |

`qimenPan` 选项：`{ method: "拆补" \| "置闰", ju, dun, lateZiHour }`。

盘面字段：`date`、`judgeDate`（晚子时归次日后的实际起局日）、`lateZiHour`、`time`、`dayGZ`、`hourGZ`、
`xunShou`、`xunYi`、`dun`、`yang`、`ju`、`yuan`、`method`、`term`、`usedTerm`、`relation`、
`chaoshenDays`、`leap`、`zhiFu{ star, palace, num, seat, seatPalace }`、
`zhiShi{ door, palace, num }`、`hourGanPalace`、`kong{ zhi, palaces }`、`yiMa{ zhi, num, palace }`、
`cells[9]`、`byNum`（按宫号取）。

`cells[]`：`{ num, gong, star, starJi, door, shen, earthGan, skyGan, kong, menPo, menZhi, jiXing, ruMu,
fuYin, fanYin, isCenter, yiMa, labels }`——`labels` 是中文标记（空亡/门迫/击刑/入墓/伏吟/反吟/驿马/值符/时干）。

### 七政四余（`mingli-core/qizheng`）

| API | 返回 |
|---|---|
| `qizhengChart({ date, time \| hour \| minute, tz? })` | 星盘（11 曜） |
| `aspectsBetween(a, b)` | `[{ a, b, aspect, angle, orb, exact }]` |
| `synastry(a, b)` | `{ totalScore, dimensionScore[5], aspects, keyAspects, aspectCount, summary }` |
| `sunLongitude(jdUT)` / `moonLongitude(jdUT)` / `planetLongitude(name, jdUT)` | 黄经（度） |
| `planetGeocentric(name, jdTT)` / `isRetrograde(name, jdTT)` | 地心位置 / 逆行判定 |
| `fourRemainders(jdTT)` | `{ 罗睺, 计都, 月孛, 紫气 }` |
| `mansionOf(longitude, t)` / `mansionBoundaries(t)` / `signOf(longitude)` | 入宿 / 宿界 / 入宫 |
| `setMansionTable(table)` / `resetMansionTable()` / `getMansionTable()` | 替换 / 复位宿度表 |
| `setZiQiConfig(cfg)` / `getZiQiConfig()` | 紫气约定（周期 / 方向 / 历元） |
| `julianDay` / `julianDayFromLocal` / `fromJulianDay` / `centuries` / `deltaT` / `obliquity` / `precessLongitude` / `eclipticToEquatorial` / `angularDistance` / `norm360` | 时间与坐标基础 |
| `DIGNITY` / `ASPECTS` / `ASPECT_WEIGHT` / `SYNASTRY_RULES` / `PLANET_NAMES` / `ELEMENTS` / `TWELVE_SIGNS` / `TWELVE_CI` / `MANSIONS_J2000` | 庙旺表、相位、权重、合盘规则、行星根数、宿度表 |

星盘字段：`input{ date, time, tz }`、`julianDayUT`、`deltaTSeconds`、`obliquity`、`bodies[11]`、
`byName`（按曜名取）、`日曜`、`月曜`、`elongation`（日月黄经差）。
`bodies[]`：`{ body, isRemainder, longitude, latitude, sign, signCi, signDegree, mansion, mansionDegree,
mansionStar, retrograde, dignity, ra, dec, distanceKm? / distanceAu? }`。`tz` 默认 `+8`。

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

`opts` 只有 `{ llm }`：未传则用 `setDefaultLlmClient()` 注入的客户端，其次按环境变量惰性构造。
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

**时区**：八字与奇门用本地日期时间，不做时区换算；七政四余的星历需要真实时刻，
按 `tz`（默认 `+8`）换算成世界时，跨时区用户务必显式传 `tz`。

**口径都是显式选项**，不做隐式猜测：

```js
baziChart({ date, time, sex }, { termBoundary: "exact", lateZiHour: "same" }); // 换柱口径 / 晚子时
qimenPan({ date, time }, { method: "置闰" });                                 // 拆补 ↔ 置闰
baziYun(chart, { sect: 2 });                                                  // 起运折算流派
```

默认值与差异示例见「口径与流派」。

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

**并发与缓存**：算法层是纯函数、无共享可变状态，可并发调用；节气表按年缓存
（`clearJieQiCache()` 可清空），同年反复排盘不会重复计算。

## 核心算法要点

### 历法 / 日签

| 字段 | 规则 |
|---|---|
| 年柱 | **立春当日**换年（日期级）：干支 = (年−4) mod 60 |
| 月柱 | 十二"节"当日换月 + **五虎遁**：寅月干 = (2×年干+2) mod 10 |
| 时柱 | **五鼠遁**：时干 = (2×日干+时支序) mod 10 |
| 冲 / 煞 | 日支六冲；煞方向 = 日干 mod 5 查表 `[东,北,西,南,南]`（本库取法，与传统三煞不同） |
| 建除 | (日支 − 月支 + 12) mod 12 |
| 幸运色 | 主色 = 日干五行色；辅色 = 生我五行色 |
| 气场 / 宜忌 | 语料查表（`建除｜日干` 120 键）+ 日期种子确定性抽取 |

> 节气表要取 lunar-javascript `getJieQiTable()` 的**中文键与拼音键并集**，且命理换柱用**日期级**而非 `*Exact` 时刻级。

### 八字

- **十神**：五行关系（同 / 我生 / 我克 / 生我 / 克我）× 阴阳同异 → 十个神
- **纳音**：六十甲子两两成对（三十音），按甲子序生成
- **旬空**：(甲子序 ÷ 10) 取旬首，旬首支 +10、+11 两位为旬空
- **十二长生**：甲亥、乙午、丙寅、丁酉、戊寅、己酉、庚巳、辛子、壬申、癸卯 起长生；阳干顺行、阴干逆行
- **大运**：阳年干男 / 阴年干女顺行，否则逆行；自**月柱**每步进一位；起运按"3 日 = 1 年、1 日 = 4 月、1 时辰 = 10 日"折算（sect 1），或按分钟精算（sect 2）
- **流年**：以立春为界逐年推六十甲子

### 奇门遁甲（时家奇门 · 转盘）

1. **定局**：取交节时刻最近的节气（24 节气全部参与）+ 符头（最近的甲/己日）定三元（子午卯酉上元、寅申巳亥中元、辰戌丑未下元）→ 查三元局数表；冬至→芒种阳遁、夏至→大雪阴遁
2. **地盘**：自局数宫起"戊"，阳遁顺布、阴遁逆布 戊己庚辛壬癸丁丙乙
3. **值符/值使**：时干支旬首所遁六仪所在地盘宫 → 该宫九星为值符星、八门为值使门
4. **天盘**：九星整体旋转，使**值符星落时干宫**（三奇六仪随之）
5. **八门**：值使门自值符宫起，阳顺阴逆、跳过中宫，数过"时辰在旬中的序数"
6. **八神**：自值符宫起，阳遁顺布、阴遁逆布
7. **附加**：旬空、驿马、门迫/门制、六仪击刑、三奇入墓、伏吟/反吟

### 七政四余（天文）

- 太阳视黄经：Meeus 第 25 章（含光行差、章动）
- 太阴黄经黄纬：Meeus 第 47 章 ELP-2000/82 截断（黄经主项 36 项、黄纬 30 项）
- 五星地心位置：JPL 近似开普勒根数（1800–2050）+ 光行时迭代 + 岁差平移
- 四余：罗睺/计都 = 月亮升/降交点（平均交点公式）、月孛 = 月亮远地点、紫气 = 约定点（可配置）
- 入宫：回归黄道 30° 等分的十二宫（白羊起）；入宿：以 28 距星 J2000 黄经为基准、按岁差平移到盘面日期
- 合盘评分：只统计双方**指定星曜之间**的真实相位（含容许度衰减），不含任何模型打分

## 算法细节：每个手法具体怎么算

> 这一节给"要核对算法、要改算法"的人看：每个字段的公式、用到的表、以及**可复算的算例**。
> 文中所有数字都是库的真实输出，可直接 `node -e` 复现。

### 1. 四柱与历法（八字、奇门的共同底座）

**1.1 节气日期表（换柱用）**

`jieDatesFor(year)` 取 lunar-javascript `getJieQiTable()` 的**中文键与拼音键并集**：

- 该表按"农历年"组织：中文键给出本周期 24 节气，拼音键（`DA_XUE` / `DONG_ZHI` / `XIAO_HAN` / `DA_HAN` / `LI_CHUN` / `YU_SHUI` / `JING_ZHE`）给的是**下一周期**的前 7 个；
- 两套日期并不相同，所以必须取并集，否则会有节令取不到；
- 实现上以 1/1、6/30、12/31 三个探针日期取表 → 并集 → 只保留落在目标公历年的日期 → 按年缓存。

换柱只比较 `YYYY-MM-DD`，**不比较交节时刻**（日期级口径；要传统八字的时刻级口径就传 `termBoundary: "exact"`）。

**1.2 年柱**

```js
立春 = jieDatesFor(y)["立春"].find(d => d >= `${y}-01-01`)
命理年 = date >= 立春 ? y : y - 1
i = ((命理年 - 4) % 60 + 60) % 60          // 甲子 = 1984
年柱 = 天干[i % 10] + 地支[i % 12]
```

例：2026-02-03 → 未过立春 → 2025 → i = 2021 % 60 = 41 → **乙巳**；2026-02-04（该年立春 04:02）→ **丙午**。

**1.3 月柱（十二节换月 + 五虎遁）**

```js
节 = 最近的不晚于 date 的节        // 同时扫前一年与本年，保证 1 月也能落到子月/丑月
月支 = 节→支 映射：立春寅 惊蛰卯 清明辰 立夏巳 芒种午 小暑未 立秋申 白露酉 寒露戌 立冬亥 大雪子 小寒丑
寅月干 = (2 × 年干序 + 2) % 10                                   // 甲己丙作首、乙庚戊为头…
月干 = (寅月干 + (月支序 - 2 + 12) % 12) % 10
```

例：2026-02-10 已过立春 → 寅月；年干丙（序 2）→ 寅月干 = (2×2+2) % 10 = 6 = 庚 → **庚寅月**。

**1.4 日柱**：`Solar.fromYmd(y,m,d).getLunar().getDayInGanZhi()`（连续 60 甲子纪日）。

**1.5 时柱（五鼠遁）**

```js
时支序 = floor(((hour + 1) % 24) / 2)      // 23:00–00:59 → 0（子）；13:00–14:59 → 7（未）
时干 = (2 × 日干序 + 时支序) % 10           // 甲己还加甲、乙庚丙作初、丙辛从戊起、丁壬庚子居、戊癸壬子
```

23 点的"晚子时"：默认 `lateZiHour: "next"`（时干按**次日**日干），可切回 `"same"`（当日日干）。

**1.6 四柱算例：1995-08-15 14:30 → 乙亥 甲申 戊寅 己未**

| 柱 | 结果 | 逐步推导 |
|---|---|---|
| 年柱 | 乙亥 | 已过 1995 立春（2-4）→ 命理年 1995 → (1995−4) % 60 = 11 → 甲子序 11 = 乙亥 |
| 月柱 | 甲申 | 8/15 在立秋（8/8 07:51）之后 → 申月；乙年五虎遁 → 寅月戊寅，顺推：卯己 辰庚 巳辛 午壬 未癸 **申甲** → 甲申 |
| 日柱 | 戊寅 | 万年历 60 甲子（lunar-javascript） |
| 时柱 | 己未 | 14:30 属未时（序 7）；戊日五鼠遁：子壬 丑癸 寅甲 卯乙 辰丙 巳丁 午戊 **未己** → 己未 |

### 2. 日签九项：字段怎么来的

| 字段 | 算法 |
|---|---|
| `solarDate` | `${y}年${m}月${d}日 星期…`，星期取公历 |
| `lunarDate` | `lunar.getMonthInChinese() + "月" + lunar.getDayInChinese()` |
| `ganzhi` | 1.2–1.4 三柱拼接：`年柱 + "年 " + 月柱 + "月 " + 日柱 + "日"` |
| `chongSha` | 冲 = `(日支序 + 6) % 12` 对应生肖；煞 = `["东","北","西","南","南"][日干序 % 5]` |
| `jianChu` | `(日支序 − 月支序 + 12) % 12` → 建除十二神（建除满平定执破危成收开闭） |
| `luckyColor.wuxing` | 日干 → 五行表 |
| `luckyColor.mainColors` | `colorMain[五行]`（木青绿、火红紫粉、土黄咖啡米、金白金银、水黑蓝灰） |
| `luckyColor.supportColors` | `colorSupport[五行] = colorMain[生我五行]`（木日的辅色取水色黑蓝） |
| `luckyColor.reason` | `${生我五行}生${五行}`，如 `水生木` |
| `aura` | 语料查表 `aura["建除｜日干"]`（12 建除 × 10 日干 = 120 键） |
| `yi` / `ji` | 从 `yiJiPool["建除｜日干"]` 的两个池子里确定性抽 3 项（见下） |

**宜忌的确定性抽取**（同一 `建除｜日干` 池内的选取做成同日期同结果，便于复现与快照测试）：

```js
seed = FNV1a(`${date}|${建除}|${日干}`)            // 32 位
yi = pickSeeded(pool.yi, 3, seed)
ji = pickSeeded(pool.ji, 3, seed ^ 0x9e3779b9)      // 与 yi 用不同种子，避免同序
// pickSeeded = mulberry32(seed) 生成随机流 → Fisher-Yates 洗牌 → 取前 n
```

**算例：2026-02-10**（真实输出）

```json
{
  "solarDate": "2026年2月10日 星期二",
  "lunarDate": "腊月廿三",
  "ganzhi": "丙午年 庚寅月 乙卯日",
  "chongSha": "冲鸡煞北",
  "jianChu": "除",
  "luckyColor": { "wuxing": "木", "mainColors": ["青色","绿色"],
                  "supportColors": ["黑色","蓝色"], "reason": "水生木",
                  "text": "青色、绿色，可搭配黑色、蓝色" },
  "aura": "破除、清理、去旧迎新、容易冲突",
  "yi": ["卸载低效App","终止内耗关系","清理库存"],
  "ji": ["借钱给别人","新店开业","购买大件理财"]
}
```

推导：年柱 2026 → i = 2022 % 60 = 42 → 丙午；月柱 立春后寅月、丙年寅月干庚 → 庚寅；日柱乙卯（万年历）；
建除 = 卯(3) − 寅(2) = 1 → **除**；煞 = 乙(1) % 5 = 1 → **北**；冲 = 卯 + 6 = 酉 → 冲鸡；
日干乙属木 → 主色青绿、辅色取"生我"的水色黑蓝、`reason = 水生木`；气场与宜忌按 `除｜乙` 查表 + 种子抽取。

### 3. 八字：每个字段怎么算

**3.1 十神（两步判定）**

```js
// 第一步：五行关系（以日干为我）
同我 → same    我生 → shengWo    我克 → ke      生我 → sheng    克我 → beiKe
// 第二步：阴阳同异（天干序偶数为阳）
同阴阳取前者、异阴阳取后者
same:[比肩,劫财]  shengWo:[食神,伤官]  ke:[偏财,正财]  sheng:[偏印,正印]  beiKe:[七杀,正官]
```

甲为日主的完整对照：甲比肩、乙劫财、丙食神、丁伤官、戊偏财、己正财、庚七杀、辛正官、壬偏印、癸正印。

**3.2 藏干与副星**：地支 → 藏干表（本气在首）→ 每个藏干对日干再算一次十神作为"副星"。

| 支 | 藏干 | 支 | 藏干 |
|---|---|---|---|
| 子 | 癸 | 午 | 丁 己 |
| 丑 | 己 癸 辛 | 未 | 己 丁 乙 |
| 寅 | 甲 丙 戊 | 申 | 庚 壬 戊 |
| 卯 | 乙 | 酉 | 辛 |
| 辰 | 戊 乙 癸 | 戌 | 戊 辛 丁 |
| 巳 | 丙 庚 戊 | 亥 | 壬 甲 |

**3.3 五行统计**：只数四柱 8 个字（4 干 + 4 支）各属什么五行，不做藏干加权；计数为 0 的记入 `missingWuXing`。

**3.4 纳音**：六十甲子按序两两成一组（30 音）。`JIA_ZI[i]` 的纳音 = `NAYIN_PAIRS[floor(i / 2)]`，如 甲子/乙丑 → 海中金，甲戌/乙亥 → 山头火。

**3.5 旬空**：

```js
i = jiaZiIndex(干支)                      // 0–59
旬首 = JIA_ZI[floor(i / 10) * 10]          // 甲子 / 甲戌 / 甲申 / 甲午 / 甲辰 / 甲寅
旬空 = [旬首支 + 10, 旬首支 + 11]          // 例：甲戌旬 → 申、酉
```

**3.6 十二长生**：起点表 → 阳干顺行、阴干逆行。

| 干 | 甲 | 乙 | 丙 | 丁 | 戊 | 己 | 庚 | 辛 | 壬 | 癸 |
|---|---|---|---|---|---|---|---|---|---|---|
| 长生 | 亥 | 午 | 寅 | 酉 | 寅 | 酉 | 巳 | 子 | 申 | 卯 |

```js
step = 阳干 ? (zi - si) : (si - zi)        // zi = 目标支序，si = 长生支序
阶段 = CHANG_SHENG[((step % 12) + 12) % 12]
```

**3.7 命宫 / 胎元 / 身宫 / 胎息**

```js
胎元 = 天干[(月干序 + 1) % 10] + 地支[(月支序 + 3) % 12]
命宫：月支序 + 时支序（均以寅 = 1 起）→ offset = (和 >= 14 ? 26 : 14) − 和
      干 = 天干[(年干序 + 1) × 2 + offset]（超 10 减 10），支 = 寅起顺数 offset
身宫：月支序（寅起）+ 时支序（子起）→ 超过 12 减 12，干同命宫式
胎息 = 日干五合 + 日支六合
```

**3.8 神煞**（表驱动，每条都标注取法来源）

| 神煞 | 取法 |
|---|---|
| 天乙贵人 | 日干：甲戊庚→丑未、乙己→子申、丙丁→亥酉、壬癸→卯巳、辛→午寅 |
| 文昌贵人 | 日干：甲巳 乙午 丙戊申 丁己酉 庚亥 辛子 壬寅 癸卯 |
| 禄神 | 日干临官位：甲寅 乙卯 丙戊巳 丁己午 庚申 辛酉 壬亥 癸子 |
| 羊刃 | 甲卯 乙寅 丙戊午 丁己巳 庚酉 辛申 壬子 癸亥 |
| 桃花 / 驿马 / 华盖 / 将星 | 年支（同时列出日支口径）三合局：申子辰→酉/寅/辰/子，寅午戌→卯/申/戌/午，巳酉丑→午/亥/丑/酉，亥卯未→子/巳/未/卯 |

**3.9 大运 / 起运 / 流年**

```js
顺逆 = (阳年干 && 男) || (阴年干 && 女) 为顺行，否则逆行   // "阳年"以立春为界的年干阴阳
大运干支 = shiftGanZhi(月柱, ±i)                        // i = 第几步，自月柱顺/逆推
```

起运折算（sect 1，经典法）：

```js
顺行：start = 出生时刻，end = 下一个节
逆行：start = 上一个节，end = 出生时刻
hourDiff = 时支序(end) − 时支序(start)        // 为负则 +12，同时天数差 −1
dayDiff  = 两个日期的天数差
monthDiff = floor(hourDiff × 10 / 30)
month = dayDiff × 4 + monthDiff              // 1 日 = 4 月，1 时辰 = 10 日
day   = hourDiff × 10 − monthDiff × 30
year  = floor(month / 12); month -= year × 12
```

sect 2 按分钟精算：`年 = floor(分钟 / 4320)`、`月 = floor(余 / 360)`、`日 = floor(余 / 12)`。

**算例：1995-08-15 14:30 女** → 乙年（阴）+ 女 = 顺行；下一节白露 1995-09-08 10:48，
折算结果 **起运 7 年 11 个月 10 天，2003-07-25 交运**。

| 柱 | 干支 | 主星 | 藏干（副星） | 纳音 | 旬空 | 长生 |
|---|---|---|---|---|---|---|
| 年柱 | 乙亥 | 正官 | 壬(偏财) 甲(七杀) | 山头火 | 申酉 | 绝 |
| 月柱 | 甲申 | 七杀 | 庚(食神) 壬(偏财) 戊(比肩) | 泉中水 | 午未 | 病 |
| 日柱 | 戊寅 | 日主 | 甲(七杀) 丙(偏印) 戊(比肩) | 城头土 | 申酉 | 长生 |
| 时柱 | 己未 | 劫财 | 己(劫财) 丁(正印) 乙(正官) | 天上火 | 子丑 | 衰 |

五行：木 3 / 火 0 / 土 3 / 金 1 / 水 1，**缺火**；命宫 戊寅、胎元 乙亥、身宫 庚辰、胎息 癸亥。

大运（顺行，自月柱甲申递进）：

| 步 | 干支 | 年份 | 虚岁 | 纳音 | 日主在此运的长生 |
|---|---|---|---|---|---|
| 1 | 乙酉 | 2003–2012 | 9–18 | 泉中水 | 死 |
| 2 | 丙戌 | 2013–2022 | 19–28 | 屋上土 | 墓 |
| 3 | 丁亥 | 2023–2032 | 29–38 | 屋上土 | 绝 |
| 4 | 戊子 | 2033–2042 | 39–48 | 霹雳火 | 胎 |
| 5 | 己丑 | 2043–2052 | 49–58 | 霹雳火 | 养 |

流年取立春为界的年干支（2003 癸未、2004 甲申、2005 乙酉…），虚岁 = 年份 − 出生年 + 1。
同一命盘传 `sex: "male"` 则阴男逆行：起运 **2 年 5 个月 0 天**，大运 癸未 → 壬午 → 辛巳…

### 4. 奇门遁甲：一步一步起局

**4.1 定局**

```js
节气 = 最近的不晚于该时刻的节气        // 24 节气全部参与，按交节时刻比较
符头 = 往前找最近的甲日或己日（≤ 9 天）  // 六十甲子 5 天一候，甲己为符头
三元 = 符头地支：子午卯酉→上元，寅申巳亥→中元，辰戌丑未→下元
局数 = 三元局数表[节气][三元]           // 立春 8-5-2、冬至 1-7-4、夏至 9-3-6 …
阴阳遁 = 冬至→芒种为阳遁，夏至→大雪为阴遁
超接 = 符头日 − 节气日（天）：0 正授，负 超神，正 接气
置闰 = method === "置闰" 且 超神 ≥ 9 天 → 借上一节气的局数（默认为拆补，不置闰）
```

**4.2 地盘三奇六仪**

```js
顺序 = [戊 己 庚 辛 壬 癸 丁 丙 乙]                  // 六仪 + 三奇
阳遁：第 k 个元素落宫 = ((局数 − 1 + k) % 9) + 1
阴遁：第 k 个元素落宫 = (((局数 − 1 − k) % 9) + 9) % 9 + 1
```

例：阳遁 5 局 → 坎1 癸、坤2 丁、震3 丙、巽4 乙、中5 戊、乾6 己、兑7 庚、艮8 辛、离9 壬。

**4.3 值符与值使**：旬首六仪（甲子戊、甲戌己、甲申庚、甲午辛、甲辰壬、甲寅癸）在地盘上的宫 = **值符宫**；
该宫九星为**值符星**、八门为**值使门**。若值符落中五宫，则按"中宫寄坤二宫"取座位。

**4.4 天盘（转盘）**

```js
时干宫 = 时干（时干为甲时用旬首六仪）在地盘上的宫
offset = (时干宫 − 值符宫 + 9) % 9
每宫的"地盘九星 / 地盘干"平移到 (宫 + offset)，天盘干随星一起走
```

**4.5 八门**

```js
steps = jiaZiIndex(时干支) % 10                     // 时辰在旬中的序数（甲子时 = 0）
八宫序 = 阳遁 [1,2,3,4,6,7,8,9]，阴遁取倒序         // 跳过中五宫
座位 = 值符宫（中五宫时寄坤二）
doorPalace[八宫序[(座位下标 + k + steps) % 8]] = NUM_DOOR[八宫序[(座位下标 + k) % 8]]
```

**4.6 八神**：自座位起，沿同一八宫序阳顺阴逆布 `值符 腾蛇 太阴 六合 白虎 玄武 九地 九天`。

**4.7 状态标记**

| 标记 | 判据 |
|---|---|
| 空亡 | 时干支的旬空二支 → 二十四山宫位（子坎、丑寅艮、卯震、辰巳巽、午离、未申坤、酉兑、戌亥乾） |
| 驿马 | 时支三合局的对冲支：申子辰→寅、寅午戌→申、巳酉丑→亥、亥卯未→巳，再落宫 |
| 门迫 / 门制 | 门五行克宫五行 = 门迫；宫克门 = 门制 |
| 击刑 | 六仪击刑（由地支三刑推出）：戊→震3、己→坤2、庚→艮8、辛→离9、壬→巽4、癸→巽4 |
| 入墓 | 三奇入墓：乙→坤2、丙→乾6、丁→艮8 |
| 伏吟 | 天地盘同干 |
| 反吟 | 该宫本命九星飞到了对宫（1↔9、2↔8、3↔7、4↔6） |

**算例：2026-02-10 12:00（乙卯日 壬午时）**

定局：节气 立春（2026-02-04 04:02）→ 符头 2026-02-09 甲寅（中元）→ 立春中元 **5 局**、**阳遁**；
超接 = +5 天 → **接气**。旬首 甲戌 → 旬首六仪 **己** → 己在地盘乾六宫 → 值符宫 = 乾6，
值符星 = 天心、值使门 = 开门；时干壬在地盘离九宫 → `offset = (9 − 6) % 9 = 3`。

| 宫 | 地盘干 | 天盘干 | 九星 | 八门 | 八神 | 标记 |
|---|---|---|---|---|---|---|
| 巽4 | 乙 | 癸 | 天蓬 | 杜门 | 九天 | 击刑 |
| 离9 | 壬 | 己 | **天心（值符）** | 景门 | 六合 | 时干宫 |
| 坤2 | 丁 | 辛 | 天任 | 死门 | 玄武 | 空亡、驿马 |
| 震3 | 丙 | 壬 | 天英 | 伤门 | 九地 | |
| 中5 | 戊 | 丁 | 天芮 | — | — | |
| 兑7 | 庚 | 乙 | 天辅 | 惊门 | 腾蛇 | 空亡 |
| 艮8 | 辛 | 戊 | 天禽 | 生门 | 太阴 | 反吟 |
| 坎1 | 癸 | 庚 | 天柱 | 休门 | 白虎 | |
| 乾6 | 己 | 丙 | 天冲 | **开门（值使）** | **值符** | 入墓 |

读法：值符天心本在乾六宫，整体旋转三步后落到时干壬所在的离九宫（**值符随时干**）；
天盘干随星走（坎1 得兑7 的庚、巽4 得坎1 的癸）。
壬午是甲戌旬的第 9 个时辰（序数 8），八门正好走满一圈回到本位，所以本盘八门都是本宫门、无门迫；
旬空在申酉（坤2、兑7），驿马在申（坤2），击刑在巽4（天盘癸），入墓在乾6（天盘丙），反吟在艮8。

### 5. 七政四余：星曜位置怎么算

**5.1 时间链**：本地时间 →（减 `tz`，默认 +8）世界时 → 儒略日 `JD` →（加 ΔT）力学时 `TT` → `T = (JD − 2451545) / 36525`。

```js
JD = ⌊365.25(Y+4716)⌋ + ⌊30.6001(M+1)⌋ + 日 + (2 − ⌊Y/100⌋ + ⌊⌊Y/100⌋/4⌋) − 1524.5   // 1、2 月按上年 13、14 月处理
ΔT：Espenak–Meeus 分段多项式（1800 / 1860 / 1900 / 1920 / 1941 / 1961 / 1986 / 2005 各一段）
```

**5.2 太阳**（Meeus 第 25 章）

```js
L0 = 280.46646 + 36000.76983 T + 0.0003032 T²
M  = 357.52911 + 35999.05029 T − 0.0001537 T²
C  = 1.914602 sinM + 0.019993 sin2M + 0.000289 sin3M + T 修正项
真黄经 = L0 + C
视黄经 = 真黄经 − 0.00569 − 0.00478 sinΩ        // 光行差 + 章动
```

**5.3 太阴**（Meeus 第 47 章，ELP-2000 截断）

```js
L' = 218.3164477 + 481267.88123421 T − 0.0015786 T² + …
D、M、M'、F 四个基本角同法按 T 展开
黄经 = L' + Σ(系数 × E^|M| × sin(aD + bM + cM' + dF)) / 1e6
      + 3958 sinA1 + 1962 sin(L' − F) + 318 sinA2          // 附加项
黄纬 = Σ(系数 × E^|M| × sin(…)) / 1e6 + (−2235 sinL' + 382 sinA3 + …)
```

系数表取黄经 36 项、黄纬 30 项（最大项 6288774×10⁻⁶ ≈ 6.29°）。

**5.4 五星**（JPL 近似根数）

```js
根数 a、e、I、L、ϖ、Ω 随 T 线性变化（1800–2050 适用）
平近点角 M = L − ϖ → 解开普勒方程 E − e·sinE = M（牛顿迭代，收敛到 1e-12）
日心黄道直角坐标 → 减去地球（EM Bary）位置 → 得地心向量
光行时迭代：Δ = 距离 × 0.0057755183 天，重算一次行星位置
λ = atan2(y, x) + 岁差(1.3969713°/世纪) + 章动 ； β = atan2(z, √(x²+y²))
逆行：比较 T ± 0.5 天的 λ 差分符号
```

**5.5 四余**

```js
罗睺 = 月亮平均升交点 Ω = 125.0445479 − 1934.1362891 T + …      （约 18.6 年逆行一周）
计都 = 罗睺 + 180°
月孛 = 月亮平均近地点 ϖ + 180° = 83.3532465 + 4069.0137287 T + … + 180°   （约 8.85 年顺行）
紫气 = 约定点：(JD − 历元) / 365.2422 × (360 / 周期年数) + 历元黄经（默认 28 年顺行）
```

**5.6 入宫 / 入宿**

```js
入宫：floor(λ / 30) → 十二宫（白羊 0–30°、金牛 30–60°…），宫内度 = λ − 宫起点
入宿：28 距星 J2000 黄经 + 岁差 → 排序成 28 个区间 → 定位所在宿；入宿度 = (λ − 该宿距星黄经) mod 360
庙旺：十二宫对七曜的庙 / 旺 / 陷 / 弱表，其余记"平"
```

**5.7 相位与合盘**

```js
相位角 0 / 60 / 90 / 120 / 180°，容许度 8 / 4 / 6 / 6 / 8°
权重：合 +1、三合 +0.9、六合 +0.8、刑 −0.7、冲 −0.8
单组强度 = 权重 × (1 − 实际偏差 / 8)
维度分：取该维度"要角相接"中最强的三组求均值 v → clamp(round(3 + 2v), 1, 5)
  默契度看水星/太阴，支持力看太阳/木星，长久性看土星，财富力看金星/木星，沟通感看太阴/水星
总分 = 五个维度均分折算百分制
```

**算例：1995-08-15 14:30**（`tz = 8`）→ JD(UT) 2449944.770833、ΔT 60.8 s、T = −0.0438119、黄赤交角 23.43986°。

| 曜 | 黄经 | 入宫 | 入宿 | 黄纬 | 庙旺 | 备注 |
|---|---|---|---|---|---|---|
| 太阳 | 141.98° | 狮子 21.98° | 星 0.82° | 0° | 庙 | |
| 太阴 | 19.53° | 白羊 19.53° | 奎 10.69° | +0.82° | 平 | 距地 388629 km |
| 水星 | 159.18° | 处女 9.18° | 张 10.74° | +0.95° | 庙 | |
| 金星 | 140.41° | 狮子 20.41° | 柳 7.15° | +1.24° | 平 | |
| 火星 | 195.16° | 天秤 15.16° | 轸 5.02° | +0.08° | 陷 | 距地 1.9387 AU |
| 木星 | 245.74° | 人马 5.74° | 房 5.44° | +0.57° | 庙 | |
| 土星 | 353.37° | 双鱼 23.37° | 室 0.01° | −2.28° | 平 | **逆行** |
| 罗睺 | 209.78° | 天秤 29.78° | 角 6.01° | 0° | | |
| 计都 | 29.78° | 白羊 29.78° | 奎 20.94° | 0° | | 与罗睺相隔 180° |
| 月孛 | 85.08° | 双子 25.08° | 觜 1.39° | 0° | | |
| 紫气 | 303.67° | 宝瓶 3.67° | 斗 21.45° | 0° | | 约定点 |

两盘合盘时，维度分与依据可直接读出（每项 `basis` 标明是哪几组相位、偏差多少度），
例如某对组合：默契度 3 分（水星–太阳六合差 0.46°、太阳–水星刑差 3.2°）、
支持力 2 分（木星–太阴冲差 1.91°）、长久性 2 分（太阳–土星冲差 1.59°、金星–土星冲差 3.16°）。

### 6. 报告层：算法出盘面，LLM 出文案

```js
1) 先用确定性算法算出盘面（四柱/大运/九宫/星历），随报告一起返回——这部分与 LLM 无关；
2) 把盘面结构化地写进提示词（system 规定 JSON 键与要求，user 给具体盘面），
   请求 response_format: json_object，25 秒超时；
3) LLM 返回后按 schema 校验结构：缺字段 / 空串 / 数组长度不对 / 类型不对 → 抛 ReportShapeError，
   问题路径全部列在 error.problems 里；
4) 未配置 LLM → 抛 LlmNotConfiguredError；调用失败或超时 → 原样抛出。
   **没有任何"降级成模板"的路径**——要么真生成，要么明确失败。
5) 默认显式关闭 thinking（deepseek v4 默认思考会让一次报告从约 7 秒涨到约 90 秒，九成 token 花在推理上）。
```

```js
// 失败语义（调用方据此决定：禁用入口 / 提示充值 / 重试 / 上报）
LlmNotConfiguredError.code === "LLM_NOT_CONFIGURED"     // 没配置 LLM
ReportShapeError.code === "REPORT_SHAPE_INVALID"        // 模型返回结构不合格
// 其余错误（HTTP 4xx/5xx、超时）原样抛出，由调用方处理
```

结论：**盘面事实全部来自算法**（宫位、星门神、干支、星曜度数、相位），**散文表述全部来自 LLM**；
LLM 改不动盘面，也拿不到"没有盘面也能出一份文案"的捷径。

## 口径与流派（重要）

同一命盘在不同流派下结果不同，本库把差异点做成**显式选项**，而不是藏起来：

| 议题 | 本库默认 | 备选 | 说明 |
|---|---|---|---|
| 晚子时（23 点后）时干 | `lateZiHour: "next"` 取次日日干 | `"same"` 取当日 | 主流排盘与 lunar-javascript 用 next；原产品用 same |
| 换年/换月口径 | `termBoundary: "date"` 节令当日 | `"exact"` 交节时刻 | date 与产品/日签一致；exact 为传统八字通用口径 |
| 奇门定局 | `method: "拆补"` | `"置闰"`（超神 ≥ 9 天置闰） | 返回值带 `chaoshenDays` / `relation`（正授/超神/接气）便于核对 |
| 起运折算 | `sect: 1` 天数 + 时辰数 | `sect: 2` 分钟精算 | 两派都实现 |
| 二十八宿宿度 | 28 距星 J2000 黄经（±1°）+ 岁差 | `setMansionTable()` 整表替换 | 历代官方宿度不同，可替换 |
| 紫气 | 28 年顺行、J2000 起算 | `setZiQiConfig()` 改周期/方向/历元 | 历代取值不一，属**约定**而非天文点 |

### 典型差异示例

**同一天出生，口径不同结果就不同**（以 2026-02-04 为例，该年立春的交节时刻是 04:02）：

| 出生时刻 | `termBoundary: "date"`（默认，与产品一致） | `termBoundary: "exact"`（传统八字） |
|---|---|---|
| 2026-02-04 00:30 | 丙午年 庚寅月 | 乙巳年 己丑月 |
| 2026-02-04 05:00 | 丙午年 庚寅月 | 丙午年 庚寅月 |

**晚子时同理**（1950-01-01 23:30 出生，当日丙申日、次日丁酉日）：

| 口径 | 日柱 | 时柱 | 说明 |
|---|---|---|---|
| `lateZiHour: "next"`（默认） | 丙申 | 庚子 | 时干按**次日**日干起（主流排盘软件与 lunar-javascript） |
| `lateZiHour: "same"` | 丙申 | 戊子 | 时干按**当日**日干起（旧口径） |

奇门则可以通过返回值自行核对流派：`pan.relation` 给出 `正授` / `超神` / `接气`，
`pan.chaoshenDays` 给出符头与节气的天数差（负数即超神），`pan.leap` 标记是否置闰。

## 精度

| 对象 | 精度 | 依据 |
|---|---|---|
| 太阳视黄经 | 最大偏差 **0.0094°**（2323 个节气时刻） | 节气定义本身即太阳黄经 15° 整数倍 |
| 月亮黄经 | 日月食时刻偏差 **0.019°–0.086°**（≈ 2–5 分钟） | 4 次真实日月食时刻 |
| 五星 | 黄经 ~1–2 角分（1800–2050） | JPL 近似根数；4 个真实入宫事件全部吻合 |
| 四余（罗睺/计都/月孛） | 平均轨道量 | 交点 18.6 年逆行、近地点 8.85 年顺行 |
| ΔT | 1972–2025 用实测值（误差 < 0.1 秒），2026 起为连续性修正后的外推 | 与 IERS/USNO 公布值逐点核对 |
| 二十八宿宿度 | 距星近似黄经，约 ±1°；可按流派整表替换 | `setMansionTable()` |

## 验证

```bash
npm test              # 53 用例（真实线上样本、手工可验算样本、已知天象锚点）
npm run verify        # 自包含的三套全量验证
```

| 验证脚本 | 规模 | 结果 |
|---|---|---|
| `verify:bazi` 与 lunar-javascript 对拍 | 1900–2100：**26696** 个出生时刻 × 2 性别（四柱/纳音/旬空/长生/命宫/起运/大运/流年） | ✅ 293656 项完全一致 |
| `verify:qimen` 排盘结构不变量 | 1900–2100 每 7 小时一盘：**251706** 盘 | ✅ 4279002 项不变量全部成立 |
| `verify:astro` 天文独立性检验 | 1900–2100：节气、日月食、行星物理约束与锚点 | ✅ 全部通过 |
| `verify:calendar`（可选）与基准引擎对拍 | 1900–2100：日签 **73414 天** 全字段 + 四柱 **440484 组** | ✅ 513898 项逐字节一致 |

`verify:calendar` 属于可选步骤——它需要一个外部基准引擎作为真值源，路径通过环境变量
`MINGLI_BASELINE_ENGINE` 或命令参数传入：

```bash
MINGLI_BASELINE_ENGINE=/path/to/calendar-engine.mjs npm run verify:calendar
```

奇门的结构不变量包括：九宫各藏一干且恰为六仪三奇排列、九星/八门/八神各出现一次、
**值符星必落时干宫**（值符随时干）、值使门即值符宫之门、局数与节气三元表一致、
值符宫与旬首六仪落宫一致、空亡二支与驿马落宫有效。

### 为什么这些数字可信

四套校验各自盯住一个**外部真值源**，而不是自己对自己的输出做回归：

| 校验 | 真值来源 | 能证伪什么 |
|---|---|---|
| 历法对拍（可选） | 外部基准引擎（需自行提供路径） | 历法规则实现是否走样 |
| 八字对拍 | lunar-javascript（独立实现的权威万年历/命理库） | 大运顺逆、起运折算、纳音、旬空、长生、命宫是否算错 |
| 奇门不变量 | 排盘规则本身（值符随时干、九宫各藏一干、星门神各一次…） | 转盘/飞布/跳中宫等结构性错误 |
| 天文检验 | 节气（太阳黄经 15° 整数倍的定义）、真实日月食时刻、真实行星入宫事件 | 星历公式、ΔT、岁差、参考系错误 |

其中天文那一套是最"硬"的：节气的定义就是太阳视黄经走到 15° 的整数倍，所以拿 lunar-javascript
给出的**精确交节时刻**反查太阳黄经，偏差必须趋近 0——这是无法靠"自己抄自己"通过的检验。

### 被回归测试锁住的几个关键点

以下事项都写进了 `test/`，改动相关代码时会立刻失败：

| 断言 | 位置 | 防的是什么 |
|---|---|---|
| 节气时刻的太阳黄经 = 15° 整数倍（偏差 < 0.05°） | `qizheng.test.js` | 儒略日、ΔT、太阳公式、参考系出错 |
| 日月食时刻的日月黄经差 = 0° / 180°（偏差 < 0.5°） | `qizheng.test.js` | 月亮周期项、章动与附加项缺失 |
| ΔT 与公布实测值一致（< 0.5 秒）且 1972–2200 无跳变 | `qizheng.test.js` | 分段区间取错、段间不连续 |
| 外行星入宫锚点（土星入双鱼、木星入双子等） | `qizheng.test.js` | 五星根数漏加岁差 |
| 奇门：值符随时干、九宫各藏一干、星门神各一次 | `qimen.test.js` + `parity-qimen.mjs` | 转盘偏移、跳中宫、旬首取错 |
| 八字：起运/大运/纳音/旬空/长生与 lunar-javascript 一致 | `parity-bazi.mjs` | 顺逆判定、折算公式、表数据错位 |
| 未配置 LLM 必须抛 `LlmNotConfiguredError` | `report.test.js` | 又退回"静默产出兜底内容" |

## 能力边界

- **奇门**：实现的是时家奇门转盘法（拆补 / 置闰两种定局）；飞盘法、法术奇门等不在范围内。派别差异通过 `method` 与返回值中的超神天数暴露。
- **七政四余**：宿度用距星近似表（±1°），历代官宿度不同；紫气是约定点。要贴合特定流派请替换宿度表与紫气参数。
- **地点**：星历按时区偏移（默认 +8）换算，**未内置城市 → 时区映射**；不做地平坐标，因此不需要经纬度。
- **未包含**：紫微斗数、六壬、择日；神煞只收录各派一致的常用项。

## 工具与测试

| 工具 | 作用 | 运行依赖 |
|---|---|---|
| `tools/parity-bazi.mjs` | 与 lunar-javascript 对拍八字扩展（四柱/纳音/旬空/长生/命宫/起运/大运/流年） | 自包含 |
| `tools/parity-qimen.mjs` | 奇门排盘结构不变量自检（值符随时干、九宫各藏一干、星门神各一次……） | 自包含 |
| `tools/verify-astro.mjs` | 天文独立性检验（节气黄经、日月食时刻、行星物理约束与入宫锚点） | 自包含 |
| `tools/parity-check.mjs` | 与外部基准引擎对拍历法 / 日签 / 四柱 | 需 `MINGLI_BASELINE_ENGINE` |
| `tools/build-lookups.mjs` | 由 lookups.json 重新生成 `src/data/lookups.js` | 需源文件路径 |
| `test/*.test.js` | 53 个用例：真实线上样本、手工可验算样本、已知天象锚点、失败语义 | `npm test`（node --test） |

各工具的验证规模与结果见上一节「验证」。
