#!/usr/bin/env node
/**
 * 字体字形覆盖检查：
 *   1) 纯 Node 解析 site/assets/fonts/*.woff2 的 cmap，核对词表/数据/页面静态文案无缺字（CI 无浏览器也可拦）；
 *   2) 本机有 Playwright 时启动本地静态服务加载中英文全部公开页与预览页，按 computed font-family
 *      逐族（serif / sans / mono）对比 woff2 cmap，缺字非零退出并列出字符。
 *
 * 用法：
 *   node tools/check-fonts.mjs            # 自动：纯 Node 检查 + 有 Playwright 时加跑浏览器逐族检查
 *   node tools/check-fonts.mjs --browser  # 强制浏览器检查（找不到 Chromium 直接失败）
 *   node tools/check-fonts.mjs --static   # 只跑纯 Node 静态 WOFF2 cmap 检查
 *   node tools/check-fonts.mjs --json
 */
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { readWoff2Cmap } from "./lib/woff2-cmap.mjs";
import {
  FONT_SPECS,
  MONO_FALLBACK_CHARS,
  SYSTEM_FALLBACK_CHARS,
  collectBrowserChars,
  collectStaticChars,
  loadChromium
} from "./lib/font-collect.mjs";

const PROJECT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

export function loadFontCmaps(fontsDir) {
  const cmaps = {};
  const errors = [];
  for (const spec of FONT_SPECS) {
    const file = path.join(fontsDir, spec.file);
    if (!fs.existsSync(file)) {
      errors.push(`缺少字体文件：${spec.file}`);
      continue;
    }
    try {
      cmaps[spec.file] = readWoff2Cmap(file);
    } catch (e) {
      errors.push(`解析字体失败 ${spec.file}：${e.message}`);
    }
  }
  return { cmaps, errors };
}

function diffChars(chars, cmap, ignore = SYSTEM_FALLBACK_CHARS) {
  const missing = [];
  for (const ch of chars) {
    if (ignore && ignore.has(ch)) continue;
    const cp = ch.codePointAt(0);
    if (cp < 0x20 || (cp >= 0x7f && cp <= 0x9f)) continue;
    if (!cmap.has(cp)) missing.push(ch);
  }
  return [...new Set(missing)].sort();
}

export function checkFontsStatic({ siteDir, fontsDir = path.join(siteDir, "assets", "fonts") }) {
  const { cmaps, errors } = loadFontCmaps(fontsDir);
  if (errors.length) return { ok: false, issues: errors, missing: {} };

  const issues = [];
  const missing = {};

  // 同族 400 与 700 覆盖集合保持一致，避免粗体/常规体单侧缺字
  for (const fam of ["serif", "sans"]) {
    const c400 = cmaps[`cultivated-${fam}-400.woff2`];
    const c700 = cmaps[`cultivated-${fam}-700.woff2`];
    for (const cp of c400) {
      if (!c700.has(cp)) {
        (missing[`${fam}-700-vs-400`] ||= []).push(String.fromCodePoint(cp));
      }
    }
    for (const cp of c700) {
      if (!c400.has(cp)) {
        (missing[`${fam}-400-vs-700`] ||= []).push(String.fromCodePoint(cp));
      }
    }
  }
  for (const [k, list] of Object.entries(missing)) {
    issues.push(`${k} 字重字形不一致（${list.length} 字）：${list.slice(0, 20).join("")}`);
  }

  // 静态文本、词表、数据文件全部字符必须在 sans（或 serif）中存在
  const staticChars = collectStaticChars(siteDir);
  const sansMap = cmaps["cultivated-sans-400.woff2"];
  const missSans = diffChars(staticChars, sansMap);
  if (missSans.length) {
    missing.static = missSans;
    issues.push(`站点静态文案/词表缺 ${missSans.length} 个字（sans cmap 未覆盖）：${missSans.slice(0, 30).join("")}`);
  }

  return { ok: issues.length === 0, issues, missing, staticCount: staticChars.size };
}

export async function checkFonts({
  siteDir,
  fontsDir = path.join(siteDir, "assets", "fonts"),
  mode = "auto",
  playwrightPath
} = {}) {
  const staticRes = checkFontsStatic({ siteDir, fontsDir });
  const issues = [...staticRes.issues];
  const missing = { ...staticRes.missing };

  if (mode === "static") {
    return { ...staticRes, browserRan: false };
  }

  const chromium = await loadChromium(playwrightPath);
  if (!chromium) {
    if (mode === "browser") {
      issues.push("找不到 Playwright Chromium（--browser 模式要求必须能启动浏览器）");
      return { ok: false, issues, missing, browserRan: false };
    }
    return { ok: issues.length === 0, issues, missing, browserRan: false, skippedReason: "no-playwright" };
  }

  // 若加载 Chromium 时失败（如未装 browser binary），auto 模式优雅退回静态检查
  let collected;
  try {
    collected = await collectBrowserChars(siteDir, { chromium });
  } catch (e) {
    if (mode === "browser") {
      issues.push("启动浏览器采字失败：" + e.message);
      return { ok: false, issues, missing, browserRan: false };
    }
    return { ok: issues.length === 0, issues, missing, browserRan: false, skippedReason: e.message.split("\n")[0] };
  }

  const { cmaps } = loadFontCmaps(fontsDir);
  const { byFamily, routes } = collected;
  const checks = [
    ["cultivated-serif-400.woff2", byFamily.serif, SYSTEM_FALLBACK_CHARS],
    ["cultivated-serif-700.woff2", byFamily.serif, SYSTEM_FALLBACK_CHARS],
    ["cultivated-sans-400.woff2", byFamily.sans, SYSTEM_FALLBACK_CHARS],
    ["cultivated-sans-700.woff2", byFamily.sans, SYSTEM_FALLBACK_CHARS],
    ["cultivated-mono-400.woff2", byFamily.mono, MONO_FALLBACK_CHARS]
  ];
  for (const [file, chars, ignore] of checks) {
    const cmap = cmaps[file];
    if (!cmap) continue;
    const miss = diffChars(chars, cmap, ignore);
    if (miss.length) {
      missing[file] = miss;
      issues.push(`${file} 缺 ${miss.length} 个浏览器渲染字符：${miss.slice(0, 30).join("")}`);
    }
  }

  return {
    ok: issues.length === 0,
    issues,
    missing,
    browserRan: true,
    routeCount: routes.length,
    counts: {
      serif: byFamily.serif.size,
      sans: byFamily.sans.size,
      mono: byFamily.mono.size
    }
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const argv = process.argv.slice(2);
  const flag = (name, def = null) => {
    const i = argv.indexOf("--" + name);
    return i >= 0 && argv[i + 1] ? argv[i + 1] : def;
  };
  const mode = argv.includes("--browser") ? "browser" : argv.includes("--static") ? "static" : "auto";
  const asJson = argv.includes("--json");
  const siteDir = path.resolve(PROJECT, flag("site", "site"));
  const fontsDir = path.resolve(PROJECT, flag("fonts", path.join(siteDir, "assets", "fonts")));

  const res = await checkFonts({ siteDir, fontsDir, mode });
  if (asJson) {
    console.log(JSON.stringify(res, null, 2));
  } else if (res.ok) {
    const note = res.browserRan
      ? `浏览器 ${res.routeCount} 条路由（serif=${res.counts.serif} / sans=${res.counts.sans} / mono=${res.counts.mono}）+ 静态词表 100% 覆盖`
      : `静态 WOFF2 cmap 100% 覆盖（无 Playwright 浏览器，跳过 computed font-family 采样）`;
    console.log("✓ 字体字形覆盖通过：" + note);
  } else {
    console.error("✗ 字体字形覆盖检查失败：");
    for (const i of res.issues) console.error("  - " + i);
  }
  process.exit(res.ok ? 0 : 1);
}
