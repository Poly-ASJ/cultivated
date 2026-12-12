import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

/*
 * 首帧语言闸门的护栏。
 *
 * 站点默认语言是英文，静态 HTML 正文也写英文：默认不藏文字，进页面先看见内容。
 * 只有上次选过中文的读者才需要藏到 app.js 换完文，免得「先英文、后中文」闪一下。
 * 判断必须发生在第一帧之前，所以每页 head 里有一段 lang-boot 内联脚本。
 *
 * 这里拦五件事：闸门只对中文读者生效、CSS 兜底超时在不在、换完文（含抛错）放不放行、
 * app.js 自己有没有 1.5s 兜底、每页有没有 lang-boot。任何一条丢了，下次发布就会被拦。
 */

const HERE = path.dirname(fileURLToPath(import.meta.url));
// 两套布局都要认：源码是 site/assets/，部署副本把站点内容摊在仓库根（assets/）。
const ASSETS = [path.resolve(HERE, "../../site/assets"), path.resolve(HERE, "../../assets")].find((p) =>
  fs.existsSync(path.join(p, "style.css"))
);
assert.ok(ASSETS, "找不到站点资源目录（源码的 site/assets 或部署副本的 assets）");
const STYLE = fs.readFileSync(path.join(ASSETS, "style.css"), "utf8");
const APP = fs.readFileSync(path.join(ASSETS, "app.js"), "utf8");

const GATE_SELECTOR = 'html[data-lang="zh"]:not([data-i18n-ready]) [data-i18n]';

function gateBlock() {
  const at = STYLE.indexOf(GATE_SELECTOR);
  assert.ok(at >= 0, "style.css 里找不到首帧语言闸门的选择器");
  return STYLE.slice(at, at + 260);
}

/* 用最小假 DOM 跑 app.js：只关心它有没有把 data-i18n-ready 放出来 */
function runApp({ content, throwOnRead }) {
  const attrs = {};
  const el = {
    textContent: "中文原文",
    getAttribute() {
      if (throwOnRead) throw new Error("boom");
      return "k0001";
    },
    setAttribute() {}
  };
  const handlers = {};
  const documentElement = {
    lang: "en",
    setAttribute(k, v) {
      attrs[k] = v;
    },
    classList: { toggle() {} }
  };
  const document = {
    documentElement,
    readyState: "loading",
    querySelectorAll: (sel) => (sel === "[data-i18n]" ? [el] : []),
    querySelector: () => null,
    addEventListener: (ev, fn) => {
      (handlers[ev] ||= []).push(fn);
    },
    dispatchEvent() {},
    createElement: () => ({})
  };
  const sandbox = {
    window: { CE_CONTENT: content, matchMedia: () => ({ matches: false }), location: { href: "/index.html" } },
    document,
    setTimeout,
    clearTimeout,
    console,
    localStorage: { getItem: () => "en", setItem() {} },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } },
    IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame() {},
    navigator: { userAgent: "node" }
  };
  sandbox.window.document = document;
  vm.runInNewContext(APP, sandbox, { filename: "app.js" });
  return {
    attrs,
    fire() {
      for (const fn of handlers.DOMContentLoaded || []) {
        try {
          fn();
        } catch {
          // app.js 后续挂载在假 DOM 上会抛错，这里只关心闸门放行
        }
      }
    }
  };
}

test("闸门只对中文读者生效，默认英文不藏文字", () => {
  const block = gateBlock();
  assert.match(block, /visibility:\s*hidden/, "闸门必须用 visibility: hidden（不占位变化，放行不重排）");
  assert.match(GATE_SELECTOR, /data-lang="zh"/, "选择器必须带 data-lang=zh：默认英文读者不该等脚本");
});

test("闸门有纯 CSS 兜底：JS 没加载进来时文字也会自己露出来", () => {
  assert.match(STYLE, /@keyframes ce-i18n-gate/, "缺 ce-i18n-gate 关键帧，JS 挂掉会白屏");
  assert.match(gateBlock(), /forwards/, "兜底动画要 forwards，放行后保持可见");
});

test("换完文立刻放行：DOMContentLoaded 之后 data-i18n-ready 必须被设置", () => {
  const run = runApp({ content: { k0001: { zh: "首页", en: "Home" } } });
  assert.equal(run.attrs["data-i18n-ready"], undefined, "加载阶段闸门应该是关着的");
  run.fire();
  assert.equal(run.attrs["data-i18n-ready"], "", "换完文必须放行，否则正文一直藏着");
});

test("换文抛错也放行：applyStatic 用 finally 兜住", () => {
  const run = runApp({ content: { k0001: { zh: "首页", en: "Home" } }, throwOnRead: true });
  run.fire();
  assert.equal(run.attrs["data-i18n-ready"], "", "某个词条出错也不能让整页文字一直藏着");
});

test("app.js 自己挂了 1.5s 兜底定时器", () => {
  assert.match(
    APP,
    /setTimeout\([\s\S]{0,240}data-i18n-ready/,
    "app.js 顶部缺少兜底定时器：换文中途卡住或没等到 DOMContentLoaded 时会一直白着"
  );
});

/* 静态兜底改成英文之后，每页要先判断读者上次选的语言，再决定藏不藏文字。
 * 这段脚本必须在 <head> 里、在样式生效前跑完，所以只能内联，不能等 app.js。 */
const SITE = [path.resolve(HERE, "../../site"), path.resolve(HERE, "../..")].find((p) =>
  fs.existsSync(path.join(p, "index.html"))
);

function sitePages(dir) {
  const out = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) {
        if (!["assets", "_partials", "files", "uploads", "node_modules", ".git"].includes(e.name)) walk(p);
      } else if (e.name.endsWith(".html")) {
        out.push(p);
      }
    }
  })(dir);
  return out;
}

test("带 data-i18n 的页面都先跑 lang-boot", () => {
  assert.ok(SITE, "找不到站点页面目录");
  const missing = [];
  for (const file of sitePages(SITE)) {
    const html = fs.readFileSync(file, "utf8");
    if (!/data-i18n/.test(html)) continue;
    if (!/<script data-lang-boot>[^<]*localStorage\.getItem\("ce-lang"\)[^<]*<\/script>/.test(html)) {
      missing.push(path.relative(SITE, file));
    }
  }
  assert.deepEqual(missing, [], "缺 lang-boot 的页面：" + missing.join("、"));
});

test("app.js 切语言后同步 data-lang", () => {
  assert.match(APP, /setAttribute\("data-lang"/, "app.js 没把当前语言写进 data-lang，切到中文后闸门会失准");
});

