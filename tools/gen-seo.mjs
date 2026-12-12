#!/usr/bin/env node
/**
 * 分享标签与站点地图：给公开页补 og / twitter / canonical，并生成 sitemap.xml。
 *
 *   node tools/gen-seo.mjs          写入（没有变化的页不动）
 *   node tools/gen-seo.mjs --check  只检查，有漂移退出 1（给以后的发布门槛用）
 *
 * 只动 <head> 里 <!-- seo:begin --> 与 <!-- seo:end --> 之间的块，块外一个字节不碰。
 * 页面清单与文案在 lib/seo-pages.mjs，加页面只改那一处。
 */
import fs from "node:fs";
import path from "node:path";
import { BASE, PAGES } from "./lib/seo-pages.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SITE = path.join(ROOT, "site");
const CHECK = process.argv.includes("--check");
const BEGIN = "<!-- seo:begin (tools/gen-seo.mjs) -->";
const END = "<!-- seo:end -->";
const IMAGE = BASE + "/assets/img/og-cover.png";

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function block(p) {
  const url = BASE + p.path;
  return [
    BEGIN,
    '  <link rel="canonical" href="' + esc(url) + '">',
    '  <meta property="og:type" content="website">',
    '  <meta property="og:site_name" content="CultivatED">',
    '  <meta property="og:title" content="' + esc(p.title) + '">',
    '  <meta property="og:description" content="' + esc(p.desc) + '">',
    '  <meta property="og:url" content="' + esc(url) + '">',
    '  <meta property="og:image" content="' + esc(IMAGE) + '">',
    '  <meta property="og:image:width" content="1200">',
    '  <meta property="og:image:height" content="630">',
    '  <meta property="og:locale" content="en_US">',
    '  <meta property="og:locale:alternate" content="zh_CN">',
    '  <meta name="twitter:card" content="summary_large_image">',
    '  <meta name="twitter:title" content="' + esc(p.title) + '">',
    '  <meta name="twitter:description" content="' + esc(p.desc) + '">',
    '  <meta name="twitter:image" content="' + esc(IMAGE) + '">',
    END
  ].join("\n");
}

// 同时把已有的描述 meta 换成同一句英文：搜索摘要与分享摘要不该是两份说法。
function withDescription(html, desc) {
  return html.replace(
    /<meta name="description" content="[^"]*">/,
    '<meta name="description" content="' + esc(desc) + '">'
  );
}

let changed = 0;
const drift = [];
for (const p of PAGES) {
  const file = path.join(SITE, p.file);
  if (!fs.existsSync(file)) {
    drift.push(p.file + "：文件不存在");
    continue;
  }
  let html = fs.readFileSync(file, "utf8");
  const next = withDescription(html, p.desc);
  let out;
  const b = next.indexOf(BEGIN);
  const e = next.indexOf(END);
  if (b >= 0 && e > b) {
    out = next.slice(0, b) + block(p) + next.slice(e + END.length);
  } else {
    const at = next.lastIndexOf("</head>");
    if (at < 0) {
      drift.push(p.file + "：找不到 </head>");
      continue;
    }
    out = next.slice(0, at) + "  " + block(p) + "\n" + next.slice(at);
  }
  if (out !== html) {
    changed += 1;
    if (!CHECK) fs.writeFileSync(file, out);
  }
}
const sitemap =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  PAGES.map((p) => "  <url><loc>" + BASE + p.path + "</loc></url>").join("\n") +
  "\n</urlset>\n";
const smFile = path.join(SITE, "sitemap.xml");
const smOld = fs.existsSync(smFile) ? fs.readFileSync(smFile, "utf8") : "";
if (smOld !== sitemap) {
  changed += 1;
  if (!CHECK) fs.writeFileSync(smFile, sitemap);
}

if (drift.length) {
  console.error("✗ " + drift.join("；"));
  process.exit(1);
}
if (CHECK) {
  if (changed) {
    console.error("✗ 分享标签或 sitemap 有 " + changed + " 处需要更新（跑 node tools/gen-seo.mjs）");
    process.exit(1);
  }
  console.log("✓ 分享标签与 sitemap 已是最新");
} else {
  console.log("✓ 分享标签与 sitemap 已更新：" + changed + " 处");
}
