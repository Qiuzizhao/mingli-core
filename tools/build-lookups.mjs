#!/usr/bin/env node
/**
 * 语料生成器：把受版本管理的 lookups.json 转成 ESM 数据模块 src/data/lookups.js。
 *
 * 为什么要转：JSON 导入需要 import attributes（且浏览器支持参差），
 * 而库要同时在 Node / 打包器 / 浏览器里零配置使用，所以语料以 JS 模块形式发布。
 *
 * 用法:
 *   node tools/build-lookups.mjs <源 lookups.json 路径>
 *   MINGLI_LOOKUPS_SOURCE=<路径> node tools/build-lookups.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, "..", "src", "data", "lookups.js");
const SOURCE_ARG = process.argv[2] || process.env.MINGLI_LOOKUPS_SOURCE || "";
const SOURCE = SOURCE_ARG ? path.resolve(SOURCE_ARG) : "";

if (!SOURCE || !fs.existsSync(SOURCE)) {
  console.error("[build-lookups] 需要源 lookups.json 路径（参数或 MINGLI_LOOKUPS_SOURCE）。");
  console.error("  用法: node tools/build-lookups.mjs <path/to/lookups.json>");
  process.exit(2);
}

const lookups = JSON.parse(fs.readFileSync(SOURCE, "utf8"));
const keys = Object.keys(lookups);
const counts = keys.map((k) => `${k}=${Array.isArray(lookups[k]) ? lookups[k].length : Object.keys(lookups[k]).length}`);

const header = `/**
 * 内置语料（查表数据）—— 由 tools/build-lookups.mjs 生成，请勿手改。
 *
 * 内容：气场文案（建除×日干 120 键）、宜忌池（120 键）、五行配色、基础表副本。
 * 数据源：server/engine/lookups.json（由 rules 提取脚本产出）。
 *
 * 条目统计: ${counts.join(", ")}
 */

`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, header + 'import { freezeLookupTree } from "./freeze.js";\n\n' +
  "const lookups = " + JSON.stringify(lookups, null, 2) + ";\n\nexport default freezeLookupTree(lookups);\n", "utf8");

const size = (fs.statSync(OUT).size / 1024).toFixed(1);
console.log(`[build-lookups] ${SOURCE}\n            -> ${OUT}  (${size} KB)`);
console.log(`[build-lookups] 条目: ${counts.join(", ")}`);
