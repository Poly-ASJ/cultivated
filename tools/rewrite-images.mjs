#!/usr/bin/env node
/**
 * 图片减负：给页面里的 <img> 补宽高、加懒加载，并把 src 换成 WebP。
 *
 *   node tools/rewrite-images.mjs          写入
 *   node tools/rewrite-images.mjs --check  只检查
 *
 * 为什么不包 <picture>：display:contents 在 flex/grid 容器里会改变 gap 的计算
 * （2026-12 实测原始记录页每张图多出 12px），display:block 又会让 hidden 的图留下空档。
 * 这里保持 img 原样，只换 src；加载失败时 onerror 回退到同名 .jpg，兜底仍然在。
 *
 * 尺寸来自 .scratch/img-manifest.json（python3 tools/gen-webp.py 生成）。
 */
import fs from "node:fs";
import path from "node:path";
import { pages } from "./lib/site-model.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SITE = path.join(ROOT, "site");
const MANIFEST = path.join(ROOT, ".scratch", "img-manifest.json");
const CHECK = process.argv.includes("--check");

if (!fs.existsSync(MANIFEST)) {
  console.error("✗ 缺少 " + path.relative(ROOT, MANIFEST) + "：先跑 python3 tools/gen-webp.py");
  process.exit(1);
}
const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));

// 首屏主图保持立即加载，其余懒加载
const EAGER = new Set(["index.html|assets/img/kickoff.jpg"]);

const FALLBACK = "this.onerror=null;this.src=this.src.replace(/.webp$/, '.jpg')";

let changedFiles = 0;
const drift = [];

for (const page of pages(SITE)) {
  const file = path.join(SITE, page);
  let html = fs.readFileSync(file, "utf8");
  let touched = false;

  // 先拆掉之前包上的 <picture>，保持 DOM 与原版一致
  html = html.replace(/<picture><source srcset="([^"]+)" type="image\/webp">(<img[^>]*>)<\/picture>/g, (m, webp, tag) => {
    touched = true;
    return tag;
  });

  html = html.replace(/<img\b[^>]*>/g, (tag) => {
    const srcM = tag.match(/\bsrc="([^"]+)"/);
    if (!srcM) return tag;
    const src = srcM[1].split("?")[0].split("#")[0];
    const meta = manifest[src] || manifest[src.replace(/\.webp$/, ".jpg")];
    if (!meta) return tag;

    let next = tag;
    const addAttr = (name, value) => {
      if (new RegExp("\\b" + name + "=").test(next)) return;
      next = next.replace(/\s*\/?>$/, (m) => " " + name + '="' + value + '"' + (m.trim() === "/>" ? " />" : ">"));
    };
    addAttr("width", meta.w);
    addAttr("height", meta.h);
    if (!EAGER.has(page + "|" + meta.webp.replace(/\.webp$/, ".jpg"))) addAttr("loading", "lazy");
    addAttr("decoding", "async");

    const webpAbs = path.join(SITE, meta.webp);
    if (fs.existsSync(webpAbs)) {
      if (src !== meta.webp) {
        next = next.replace(/\bsrc="[^"]+"/, 'src="' + meta.webp + '"');
      }
      if (!/\bonerror=/.test(next)) {
        next = next.replace(/\s*\/?>$/, (m) => ' onerror="' + FALLBACK + '"' + (m.trim() === "/>" ? " />" : ">"));
      }
    }
    if (next !== tag) touched = true;
    return next;
  });

  if (touched) {
    changedFiles += 1;
    drift.push(page);
    if (!CHECK) fs.writeFileSync(file, html);
  }
}

if (CHECK) {
  if (changedFiles) {
    console.error("✗ 有 " + changedFiles + " 个页面还没补宽高或 WebP：" + drift.slice(0, 6).join("、"));
    process.exit(1);
  }
  console.log("✓ 图片标签已是最新");
} else {
  console.log("✓ 已更新 " + changedFiles + " 个页面：" + drift.join("、"));
}
