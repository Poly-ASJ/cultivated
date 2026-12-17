import fs from "node:fs";
import vm from "node:vm";
import { analyze as analyzeI18n } from "./i18n.mjs";
import {
  badPhrases, badText, fallbackText, htmlFallbacks, isCopyLiteral, scriptLiterals,
} from "./copy-rules.mjs";
import { collectProject, excessOverBaseline } from "./design-guard.mjs";
import { renderTokenTables, replaceBlock } from "./design-doc.mjs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pages, versionOf } from "./site-model.mjs";
import { checkFontsStatic } from "../check-fonts.mjs";

/**
 * 站的六类「不对劲」，每条校验器只回答一句话：
 *   有问题 → 描述字符串；没问题 → null。
 * 校验器不打印、不退出，收集与退出交给调用方（ce.mjs）。
 */

// 数据文件是普通 JS（键不带引号、带注释），不是 JSON。
// 在沙箱里跑一遍、把 window.CE.missionDetail 取出来，比正则可靠得多。
function readDataModule(source) {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(
    String(source) + "\n;window.__readDataModule = (window.CE || {}).missionDetail;",
    sandbox,
    { timeout: 2000 }
  );
  return sandbox.window.__readDataModule;
}

const validators = [
  function versionsAgree(dir, ctx = {}) {
    const vs = versionOf(dir);
    const need = ctx.requireVersion;
    // 源码本来就不带版本号，没号不是问题；部署副本则要求「有且只有一个指定版本」
    if (vs.length === 0) return need ? "副本里没有 ?v= 版本号（盖章没生效）" : null;
    if (vs.length > 1) return "版本号不一致：" + vs.join(" / ") + "（先跑 build）";
    if (need && String(vs[0]) !== String(need)) return "版本号是 v" + vs[0] + "，应为 v" + need;
    return null;
  },

  function localLinksExist(dir) {
    const missing = [];
    // 子目录页面（artifacts/ 等）以前从没被扫过，坏链一直活着：这里按 pages() 全量走
    for (const page of pages(dir)) {
      const file = path.join(dir, page);
      if (!fs.existsSync(file)) continue;
      const html = fs.readFileSync(file, "utf8");
      // 带 <base href="../"> 的页面，base 先相对页面目录求解，再拼链接（不能直接 base+ref）
      const baseM = html.match(/<base\s[^>]*href="([^"]*)"/i);
      const base = baseM ? baseM[1] : "";
      const pageDir = path.posix.dirname(page) === "." ? "" : path.posix.dirname(page);
      const baseDir = base ? path.posix.normalize(path.posix.join(pageDir || ".", base)) : pageDir;
      for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
        const ref = m[1];
        if (/^(https?:|mailto:|tel:|data:|#|javascript:)/.test(ref)) continue;
        const clean = ref.split("?")[0].split("#")[0];
        if (!clean) continue;
        const target = path.posix.normalize(path.posix.join(baseDir || ".", clean));
        // 站内链接现在写不带后缀的干净地址：foo 对应磁盘上的 foo.html，目录对应 index.html
        const okFile = fs.existsSync(path.join(dir, target));
        const okHtml = fs.existsSync(path.join(dir, target + ".html"));
        const okIdx = fs.existsSync(path.join(dir, target, "index.html")) ||
          fs.existsSync(path.join(dir, target.replace(/\/$/, "") + ".html"));
        if (!okFile && !okHtml && !okIdx) {
          // 报错必须带上「按什么基准解析」：否则改的人会按文件目录去手算，
          // 和这里的 base 算法对不上，越改越乱（2026-12 真实卡了十几轮）。
          const how = base ? `base=${base}` : "无 <base>，按页面所在目录";
          missing.push(`${page} → ${ref}   [解析基准：${how} → ${target}]`);
        }
      }
    }
    return missing.length ? "引用了不存在的文件：\n    " + missing.slice(0, 8).join("\n    ") : null;
  },

  // 数据文件里的站内链接：页面脚本读 assets/data.js、assets/missions-data.js 的 href
  // 直接生成 <a>，静态扫描扫不到（2026-12 任务详情的「读完整故事」指向 v254 已搬走的
  // story-our-climate，线上 404 而 check 全绿）。这里按站点根解析每一个 href。
  function dataLinksExist(dir) {
    const missing = [];
    for (const name of ["data.js", "missions-data.js"]) {
      const file = path.join(dir, "assets", name);
      if (!fs.existsSync(file)) continue;
      const src = fs.readFileSync(file, "utf8");
      for (const m of src.matchAll(/["']?href["']?\s*:\s*["']([^"']+)["']/g)) {
        const ref = m[1];
        if (/^(https?:|mailto:|tel:|data:|#|javascript:)/.test(ref)) continue;
        const clean = ref.split("?")[0].split("#")[0];
        if (!clean) continue;
        // 这两份数据都在站点根页面（mission.html、index.html）渲染，按站点根解析
        const target = path.posix.normalize(clean.replace(/^\.?\//, ""));
        const okFile = fs.existsSync(path.join(dir, target));
        const okHtml = fs.existsSync(path.join(dir, target + ".html"));
        const okIdx = fs.existsSync(path.join(dir, target, "index.html"));
        if (!okFile && !okHtml && !okIdx) missing.push("assets/" + name + " → " + ref);
      }
    }
    return missing.length ? "数据文件引用了不存在的页面：\n    " + missing.slice(0, 8).join("\n    ") : null;
  },

  function jsParses(dir) {
    const assets = path.join(dir, "assets");
    if (!fs.existsSync(assets)) return null;
    for (const f of fs.readdirSync(assets).filter((f) => f.endsWith(".js"))) {
      const r = spawnSync(process.execPath, ["--check", path.join(assets, f)], { encoding: "utf8" });
      if (r.status !== 0) return f + " 语法错误：" + (r.stderr || "").split("\n").slice(0, 3).join(" ");
    }
    return null;
  },

  function cssBalanced(dir) {
    const file = path.join(dir, "assets", "style.css");
    if (!fs.existsSync(file)) return null;
    const css = fs.readFileSync(file, "utf8");
    let depth = 0;
    for (const ch of css) {
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
      if (depth < 0) return "style.css 多了一个 }";
    }
    if (depth !== 0) return "style.css 括号不配平（缺 " + depth + " 个 }）";
    // 只删了选择器、留下空壳的坏块：`foo, }` 或 `{ }`
    const leftover = css.match(/[^{}]\{[^{}]*$/);
    if (leftover) return "style.css 末尾有未闭合的规则块";
    if (/,\s*\}/.test(css)) return "style.css 里有空的逗号选择器（`..., }`），多半是删代码删坏了";
    return null;
  },

  function noStaleClaim(dir) {
    // 只看页面；规则文档里提到这个词是用来禁它的，不算残留
    const files = fs.readdirSync(dir).filter((f) => f.endsWith(".html"));
    for (const f of files) {
      const text = fs.readFileSync(path.join(dir, f), "utf8");
      if (/Cloudflare Pages/.test(text)) return f + " 里还写着 Cloudflare Pages（已迁到 GitHub Pages）";
    }
    return null;
  },

  // 文案规则：禁用句式不得回到站点。规则见 docs/writing-rules.md
  function copyRules(dir) {
    const file = path.join(dir, "assets", "content.js");
    if (!fs.existsSync(file)) return null;
    const raw = fs.readFileSync(file, "utf8");
    const i = raw.indexOf("{", raw.indexOf("window.CE_CONTENT"));
    if (i < 0) return "assets/content.js 读不出词库";
    let dict;
    try {
      dict = JSON.parse(raw.slice(i).trim().replace(/;$/, ""));
    } catch (e) {
      return "assets/content.js 不是合法 JSON：" + e.message;
    }
    // 规则与豁免词只有一份：lib/copy-rules.mjs。
    // 三个扫描面：词表（硬拦）；HTML data-i18n 兜底（违规硬拦、漂移只警告）；页面脚本内嵌文案（硬拦）。
    const hits = [];
    for (const [k, v] of Object.entries(dict)) {
      for (const h of badPhrases(v.zh, v.en, k)) {
        hits.push(h.name + " " + k + "." + h.lang + " «" + h.match + "»");
      }
    }

    // 兜底：无 JS 或慢网时用户看到的就是它，属于用户可见文案。
    const drift = [];
    for (const rel of pages(dir)) {
      const html = fs.readFileSync(path.join(dir, rel), "utf8");
      for (const fb of htmlFallbacks(html)) {
        if (!fb.text) continue;
        const v = dict[fb.key];
        if (!v) continue; // 缺键由 i18nHealthy 报，不重复
        for (const h of badText(fb.text)) {
          hits.push(rel + ":" + fb.line + " " + fb.key + " " + h.name + " «" + h.match + "»");
        }
        if (fb.text !== fallbackText(v.zh) && fb.text !== fallbackText(v.en)) {
          drift.push(rel + ":" + fb.line + " " + fb.key);
        }
      }
    }

    // 脚本内嵌文案：剥掉注释再提字符串；文件名/URL/标识符/纯符号不算文案。
    const assetDir = path.join(dir, "assets");
    if (fs.existsSync(assetDir)) {
      for (const name of fs.readdirSync(assetDir).sort()) {
        if (!name.endsWith(".js") || name === "content.js") continue;
        const src = fs.readFileSync(path.join(assetDir, name), "utf8");
        for (const lit of scriptLiterals(src)) {
          if (!isCopyLiteral(lit.text)) continue;
          for (const h of badText(lit.text)) {
            hits.push("assets/" + name + ":" + lit.line + " " + h.name + " «" + h.match + "»");
          }
        }
      }
    }

    if (drift.length) {
      console.warn("  · 文案兜底有 " + drift.length + " 处与词表不一致（无 JS 时会显示旧句，只警告）：" +
        drift.slice(0, 6).join("、") + (drift.length > 6 ? " 等" : ""));
    }
    if (!hits.length) return null;
    return hits.length + " 处禁用句式：" + hits.slice(0, 8).join("；") + (hits.length > 8 ? " 等" : "");
  },

  function navComplete(dir) {
    const file = path.join(dir, "index.html");
    const html = fs.readFileSync(file, "utf8");
    // 内部链接统一用不带 .html 的干净地址（GitHub Pages 两种都认）
    const nav = [['./', "首页"], ["paper-trail", "纸迹"], ["artifacts", "成果库"]];
    for (const [href, name] of nav) {
      if (!html.includes('href="' + href + '"')) return "index.html 导航缺少 " + name + "（href=" + href + "）";
    }
    if (!html.includes('class="about-link" href="team"')) return "index.html 页脚缺少 About us 入口（href=team）";
    return null;
  },

  // 文案表：页面引用不存在的键会渲染成空白，必须拦；死词与重复只提醒
  function i18nHealthy(dir) {
    const contentFile = path.join(dir, "assets", "content.js");
    if (!fs.existsSync(contentFile)) return null;
    const a = analyzeI18n(dir);
    if (a.dead.length) console.warn("  · 文案表有 " + a.dead.length + " 条死词没人引用：" + a.dead.slice(0, 5).join(", "));
    if (a.dupGroups.length) console.warn("  · 文案表有 " + a.dupGroups.length + " 组重复文案（同一句存了多份）");
    if (a.missing.length) {
      return "页面引用了不存在的文案键（会显示空白）：" + a.missing.slice(0, 10).join(", ") +
        (a.missing.length > 10 ? " 等 " + a.missing.length + " 个" : "");
    }
    return null;
  },
  // 设计值：写死颜色/时长/圆角/间距要报出来；基线删掉后（存量清零）改成硬拦
  function designTokens(dir, ctx = {}) {
    // 只在这套设计系统实际存在的仓库里执行；夹具与外部拷贝不误伤
    const project0 = ctx.project;
    if (!project0 || !fs.existsSync(path.join(project0, "DESIGN-SYSTEM.md"))) return null;
    const { byFile, tokens } = collectProject(dir);
    const total = Object.values(byFile).reduce((n, l) => n + l.length, 0);
    const project = ctx.project;

    // 文档里的 token 表必须与 CSS 实际定义一致（只在源码仓库里查）
    if (project) {
      const docFile = path.join(project, "DESIGN-SYSTEM.md");
      if (fs.existsSync(docFile)) {
        const doc = fs.readFileSync(docFile, "utf8");
        try {
          if (replaceBlock(doc, renderTokenTables(tokens)) !== doc) {
            return "DESIGN-SYSTEM.md 的 token 表与 CSS 不一致，跑 node tools/check-design.mjs --sync-doc";
          }
        } catch (e) {
          return "DESIGN-SYSTEM.md 的生成标记坏了：" + e.message;
        }
      }
    }

    const baselineFile = project && path.join(project, "tools", ".design-baseline.json");
    const hasBaseline = !!(baselineFile && fs.existsSync(baselineFile));
    if (!hasBaseline) {
      if (!total) return null;
      return "有 " + total + " 处写死的设计值（颜色/时长/圆角/间距），改取 token 档位，见 DESIGN-SYSTEM.md";
    }
    const excess = excessOverBaseline(byFile, JSON.parse(fs.readFileSync(baselineFile, "utf8")));
    const extra = Object.values(excess).reduce((n, l) => n + l.length, 0);
    if (extra) {
      console.warn("  · 新增 " + extra + " 处写死的设计值（暂不拦，跑 node tools/check-design.mjs 看清单）");
    }
    return null;
  },
  // 页脚与顶栏都只有 _partials 一份来源：谁单独改了某页，这里就拦下
  function partialsSynced(dir, ctx = {}) {
    const project = ctx.project;
    if (!project) return null;
    if (!fs.existsSync(path.join(project, "site", "_partials", "footer.html"))) return null;
    const r = spawnSync(process.execPath, [path.join(project, "tools", "sync-partials.mjs"), "--check"], {
      cwd: project,
      encoding: "utf8"
    });
    if (r.status !== 0) return (r.stderr || r.stdout || "").trim().split("\n").slice(0, 12).join("\n    ");
    return null;
  },

  // 任务详情页固定四段：01 原文 / 02 理解 / 03 计划 / 04 成果。
  // 页面是「有字段才渲染」，缺一段不会报错、只会悄悄少一块，所以在这里硬拦。
  function missionSectionsComplete(dir) {
    const file = path.join(dir, "assets", "missions-data.js");
    if (!fs.existsSync(file)) return null;
    const raw = fs.readFileSync(file, "utf8");
    let data;
    try {
      data = readDataModule(raw);
    } catch (e) {
      return "assets/missions-data.js 读不出 missionDetail：" + e.message.slice(0, 120);
    }
    if (!data) return "assets/missions-data.js 里没有 window.CE.missionDetail";
    const holes = [];
    for (const [id, m] of Object.entries(data)) {
      const miss = [];
      if (!m.handbook || !m.handbook.en || !m.handbook.zh) miss.push("01 原文");
      if (!m.understanding) miss.push("02 理解");
      if (!m.plan || (!m.plan.text && !m.plan.steps)) miss.push("03 计划");
      else if (m.plan.chart && m.plan.chart.values.length !== m.plan.chart.categories.length)
        miss.push("03 图表分类与数值不等长");
      if (!m.results) miss.push("04 成果");
      if (miss.length) holes.push(id + " 缺 " + miss.join("、"));
    }
    return holes.length ? "任务详情四段不全：" + holes.join("；") : null;
  },

  // 图片、PDF 这类引用常写在 data.js 里，HTML 链接检查扫不到；这里补一刀
  function dataRefsExist(dir) {
    const assets = path.join(dir, "assets");
    if (!fs.existsSync(assets)) return null;
    const missing = [];
    for (const name of ["data.js", "missions-data.js"]) {
      const file = path.join(assets, name);
      if (!fs.existsSync(file)) continue;
      const text = fs.readFileSync(file, "utf8");
      for (const m of text.matchAll(/"((?:assets|files|uploads|img)\/[^"]*)"/g)) {
        const ref = m[1].split("?")[0].split("#")[0];
        if (ref && !fs.existsSync(path.join(dir, ref))) missing.push(name + " → " + ref);
      }
    }
    return missing.length ? "数据文件引用了不存在的文件：" + missing.slice(0, 8).join("；") : null;
  },

  function navHighlightInHtml(dir) {
    // 顶栏高亮的初始位置必须写进 HTML：app.js 没跑、跑得慢或被缓存卡住时，
    // 白块落在哪个 tab 由 data-active 决定；只靠 JS 会默认停在第一个 tab（首页），
    // 2026-12 的 Our Food 故事页就是这么被用户抓到的。
    const cssFile = path.join(dir, "assets", "style.css");
    const css = fs.existsSync(cssFile) ? fs.readFileSync(cssFile, "utf8") : "";
    const used = new Set();
    for (const page of pages(dir)) {
      const file = path.join(dir, page);
      if (!fs.existsSync(file)) continue;
      const html = fs.readFileSync(file, "utf8");
      const open = html.match(/<div class="nav-tabs" data-nav-tabs([^>]*)>/);
      if (!open) continue;
      const attr = open[1].match(/data-active="([^"]*)"/);
      if (!attr) return page + " 的 nav-tabs 没有 data-active（无 JS 时高亮会停在首页）";
      // tab 前面还夹着 <div class="nav-indicator">，拿第一个 </div> 当结束会一个 tab 都读不到；
      // 用「最后一个 nav-tab 之后的 </div>」才能把整排 tab 读进来。
      const blockStart = open.index + open[0].length;
      const tail = html.slice(blockStart);
      const lastTabAt = tail.lastIndexOf('<a class="nav-tab"');
      const closeAt = tail.indexOf("</div>", lastTabAt >= 0 ? lastTabAt : 0);
      const block = closeAt >= 0 ? tail.slice(0, closeAt) : tail;
      const tabs = [...block.matchAll(/<a class="nav-tab"[^>]*>/g)];
      const cur = tabs.findIndex((m) => m[0].includes('aria-current="page"'));
      const expected = cur >= 0 ? String(cur) : "none";
      if (attr[1] !== expected) {
        return page + " 的 data-active=" + attr[1] + "，但 aria-current 在第 " + (cur + 1) + " 个 tab";
      }
      if (expected !== "none") used.add(expected);
    }
    for (const v of used) {
      if (!new RegExp('data-active="' + v + '"').test(css)) {
        return 'style.css 里缺 [data-active="' + v + '"] 的档位规则';
      }
    }
    return null;
  },

  function noStalePageLabels(dir) {
    // 页面改名后，可见标签漏改最刺眼：v159 改名时 EVIDENCE 眉标和首页卡片 kicker
    // 一直漏到 v200 才被用户看到。这里只扫可见标签；更新日志与 team 的历史叙述放行。
    const allowed = new Set(["changelog.html", "team.html"]);
    const stale = [];
    for (const page of pages(dir)) {
      if (allowed.has(page)) continue;
      const file = path.join(dir, page);
      if (!fs.existsSync(file)) continue;
      const html = fs.readFileSync(file, "utf8");
      for (const m of html.matchAll(/class="(?:eyebrow|kicker)"[^>]*>\s*([^<]+?)\s*</g)) {
        const label = m[1].trim().toUpperCase();
        if (label === "EVIDENCE" || label === "证据库") stale.push(page + " 的标签还是「" + m[1].trim() + "」");
      }
    }
    return stale.length ? stale.join("；") : null;
  },

  // 子目录页面靠 <base href="../"> 让顶栏的裸链接（href="paper-trail"）指回站点根。
  // 少了这个标签，整条顶栏全废，而报错只会显示成「一堆链接不存在」——
  // 2026-12 把根级长篇搬进 artifacts/xxx/ 时就是这样卡了十几轮。这里直接点名。
  function subdirPagesNeedBase(dir) {
    const bad = [];
    for (const page of pages(dir)) {
      if (page.split("/").length - 1 === 0) continue;
      const file = path.join(dir, page);
      if (!fs.existsSync(file)) continue;
      if (!/<base\s[^>]*href=/i.test(fs.readFileSync(file, "utf8"))) bad.push(page);
    }
    if (!bad.length) return null;
    return "子目录页面缺 <base>（顶栏裸链接会全部失效）：\n    " + bad.join("\n    ") +
      "\n    修法：<head> 里加 <base href=\"../\">，层级多深就几个 ../；\n    或把该页站内链接全改写成带正确相对前缀的形式。";
  },

  // 字体字形覆盖：站点文字与词表必须在自托管 woff2 的 cmap 里，缺字立刻拦下（纯 Node 解析 WOFF2）
  function fontsCoverSite(dir) {
    const fontsDir = path.join(dir, "assets", "fonts");
    if (!fs.existsSync(fontsDir)) return null;
    const res = checkFontsStatic({ siteDir: dir, fontsDir });
    if (res.ok) return null;
    return res.issues.join("；");
  }
];

export { validators };

// 跑一遍全部校验器，返回 ["名字：问题", ...]；空数组表示干净
export function validate(dir, ctx = {}) {
  const problems = [];
  for (const v of validators) {
    let r;
    try {
      r = v(dir, ctx);
    } catch (e) {
      r = "校验器抛错：" + e.message;
    }
    if (r) problems.push(v.name + "：" + r);
  }
  return problems;
}
