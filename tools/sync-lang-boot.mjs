#!/usr/bin/env node
/**
 * 首帧语言判断：在 CSS 生效前给 <html> 挂 data-lang。
 *
 * 站点默认英文，静态正文也是英文，所以默认不需要藏文字。
 * 只有上次选过中文的读者（localStorage: ce-lang=zh）才要把文字藏到 app.js 换完为止；
 * 这个判断必须赶在第一帧之前完成，所以只能是一段内联脚本，放在 <head> 最前面。
 *
 *   node tools/sync-lang-boot.mjs          写入/更新
 *   node tools/sync-lang-boot.mjs --check  只检查
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SITE = path.join(ROOT, "site");
const CHECK = process.argv.includes("--check");
const SKIP = new Set(["assets", "_partials", "files", "uploads", "node_modules", ".git"]);

const BOOT =
  '<script data-lang-boot>try{if(localStorage.getItem("ce-lang")==="zh"){document.documentElement.setAttribute("data-lang","zh");document.documentElement.lang="zh-CN";}}catch(e){}</script>';

function pages() {
  const out = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) {
        if (!SKIP.has(e.name)) walk(p);
      } else if (e.name.endsWith(".html")) {
        out.push(p);
      }
    }
  })(SITE);
  return out;
}

let changed = 0;
const drift = [];
for (const file of pages()) {
  let html = fs.readFileSync(file, "utf8");
  if (!/data-i18n/.test(html)) continue;
  if (html.indexOf("<head>") < 0) continue;
  // 先摘掉旧的那行，保证重复跑不会叠脚本
  const stripped = html.replace(/\n?\s*<script data-lang-boot>[\s\S]*?<\/script>/, "");
  const headAt = stripped.indexOf("<head>");
  // 排在 charset 之后：浏览器只认前 1024 字节里的编码声明，开头先放别的容易被挤出去
  const charset = stripped.indexOf('<meta charset="utf-8">');
  const anchor = charset >= 0 ? stripped.indexOf("\n", charset) : -1;
  const at = anchor >= 0 ? anchor + 1 : headAt + 6 + 1;
  const next = anchor >= 0
    ? stripped.slice(0, at) + BOOT + "\n" + stripped.slice(at)
    : stripped.slice(0, headAt + 6) + "\n" + BOOT + stripped.slice(headAt + 6);
  if (next !== html) {
    changed += 1;
    drift.push(path.relative(SITE, file));
    if (!CHECK) fs.writeFileSync(file, next);
  }
}

if (CHECK) {
  if (changed) {
    console.error("✗ 有 " + changed + " 个页面缺少或写错了 lang-boot：" + drift.slice(0, 6).join("、"));
    process.exit(1);
  }
  console.log("✓ lang-boot 已是最新");
} else {
  console.log("✓ 已更新 " + changed + " 个页面：" + drift.slice(0, 8).join("、"));
}
