#!/usr/bin/env node
/**
 * 顶栏同步：14 个公开页面的 header 收成 site/_partials/nav.html 单一来源。
 *
 * 为什么收这些页面：全站顶栏还有 3 种形态不归这里管——极简存根（admin / preview）、
 * 以及 story / works 故意没有顶栏。一份模板铺全站会改掉这些页的定位，所以不碰它们。
 * 顶部真正的内容入口统一为四个：首页 / 纸迹 / 成果库 / 任务。
 *
 * 每页只变「当前项高亮」这一处：aria-current 由页面路径决定。
 * 未列入 TARGETS 的页面完全不动。
 *
 * 骨架在 lib/partial-sync.mjs，这里只描述顶栏的规则。
 */
import fs from "node:fs";
import path from "node:path";
import { applyBlocks, runCli } from "./lib/partial-sync.mjs";

const PROJECT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const TABS = ["index", "paper-trail", "artifacts"];

export const TARGETS = [
  "index.html",
  "paper-trail/index.html",
  "artifacts/index.html",
  "mission.html",
  "changelog.html",
  "feedback.html",
  "team.html",
  "support.html",
  "stages/our-climate.html",
  "stages/our-food.html",
  "stages/our-world.html",
  "stages/our-climate/full-story.html",
  "stages/our-food/full-story.html",
  "stages/our-world/full-story.html",
  "paper-trail/raw-records.html"
];

// 当前页该点亮哪个 tab：artifacts/ 下的页面与气候故事页算「成果库」，原始记录页算「纸迹」
export function activeTab(page) {
  if (page.startsWith("artifacts/") || page.startsWith("stages/")) return "artifacts";
  if (page.startsWith("paper-trail/")) return "paper-trail";
  const base = path.posix.basename(page).replace(/\.html$/, "");
  return TABS.includes(base) ? base : "";
}

export function skipHrefFor(page, html) {
  if (!/<base\s[^>]*href\s*=/i.test(html)) return "#main";
  const clean = page
    .replace(/(?:^|\/)index\.html$/, (m) => (m.startsWith("/") ? "/" : ""))
    .replace(/\.html$/, "");
  return clean + "#main";
}

export function syncNav({ siteDir = path.join(PROJECT, "site"), partialsDir, write = true, targets = TARGETS } = {}) {
  const partial = path.join(partialsDir || path.join(siteDir, "_partials"), "nav.html");
  if (!fs.existsSync(partial)) {
    return { changed: [], skipped: [], errors: [{ rel: "<模板>", reason: "找不到顶栏来源：" + partial }] };
  }
  const navTpl = fs.readFileSync(partial, "utf8");

  return applyBlocks({
    siteDir,
    pages: targets,
    write,
    transform(page, before) {
      const navBlock = before.match(/(?:<a\s+class="skip-link"[^>]*>[\s\S]*?<\/a>\s*)?<header[\s\S]*?<\/header>/);
      if (!navBlock) return { skip: true, reason: "没有 header" };
      const active = activeTab(page);
      let nav = navTpl.replace("{{SKIP_HREF}}", skipHrefFor(page, before));
      for (const tab of TABS) {
        nav = nav.replace("{{CUR_" + tab + "}}", tab === active ? ' aria-current="page"' : "");
      }
      // 高亮块的初始位置也写进 HTML：app.js 没跑、跑得慢或被缓存卡住时，
      // 白色高亮块不会默认停在第一个 tab（首页）。没有对应 tab 的页面用 none，样式里隐藏。
      const activeIndex = active ? TABS.indexOf(active) : -1;
      nav = nav.replace("{{ACTIVE_INDEX}}", activeIndex >= 0 ? String(activeIndex) : "none");
      return { html: before.replace(navBlock[0], nav) };
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  runCli("顶栏", ({ write }) => syncNav({ write }));
}
