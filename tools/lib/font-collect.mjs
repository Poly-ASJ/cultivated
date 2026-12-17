import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { scriptLiterals } from "./copy-rules.mjs";

export const FONT_SPECS = [
  { file: "cultivated-serif-400.woff2", src: "cultivated-serif-400.ttf", family: "serif", weight: 400 },
  { file: "cultivated-serif-700.woff2", src: "cultivated-serif-700.ttf", family: "serif", weight: 700 },
  { file: "cultivated-sans-400.woff2", src: "cultivated-sans-400.ttf", family: "sans", weight: 400 },
  { file: "cultivated-sans-700.woff2", src: "cultivated-sans-700.ttf", family: "sans", weight: 700 },
  { file: "cultivated-mono-400.woff2", src: "cultivated-mono-400.ttf", family: "mono", weight: 400 }
];

// 固定安全集：ASCII 可见字符 + 全站常用标点、箭头、货币与数学符号
export const SAFE_CHARS =
  " !\"#$%&'()*+,-./0123456789:;<=>?@" +
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`" +
  "abcdefghijklmnopqrstuvwxyz{|}~" +
  "\u00a0\u00b7\u00d7\u00a5\u2014\u2018\u2019\u201c\u201d\u2022\u2026" +
  "\u2190\u2191\u2192\u2193\u2194\u2197\u2212" +
  "\u3000\u3001\u3002\u300a\u300b\u300c\u300d\u300e\u300f\u3010\u3011" +
  "\uff01\uff08\uff09\uff0c\uff1a\uff1b\uff1f";

// 开源完整 TTF 本身未收的符号/制表符（刻意走系统符号字体回退；不含任何汉字或常规正文字母）
export const SYSTEM_FALLBACK_CHARS = new Set([
  "⛶", "⤡", "／", "＿", "①", "②", "③", "④", "⑤", "⑥", "─", "│", "└", "├", "▾"
]);
export const MONO_FALLBACK_CHARS = new Set([...SYSTEM_FALLBACK_CHARS, "✓"]);

// 允许在 serif 子集里也预置的公共标题字（含待合入的更新日志/无障碍标题用字，避免并发合入后缺字）
export const EXTRA_SERIF_CHARS = "一版改了什么个人从起直维护至今跳到正文";
export const EXTRA_SANS_CHARS = "今历";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".pdf": "application/pdf"
};

export function isCjk(ch) {
  const cp = ch.codePointAt(0);
  return (
    (cp >= 0x2e80 && cp <= 0x2eff) ||
    (cp >= 0x3000 && cp <= 0x303f) ||
    (cp >= 0x3400 && cp <= 0x4dbf) ||
    (cp >= 0x4e00 && cp <= 0x9fff) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0xff00 && cp <= 0xffef)
  );
}

export async function loadChromium(explicitPath) {
  const candidates = [
    explicitPath,
    process.env.CE_PLAYWRIGHT,
    "playwright",
    "/root/workspace/ce-tools/node_modules/playwright/index.mjs",
    "/root/workspace/ce-tools/node_modules/playwright/index.js"
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      const mod = await import(c);
      const chromium = mod.chromium ?? mod.default?.chromium;
      if (chromium) return chromium;
    } catch {
      /* 试下一个 */
    }
  }
  return null;
}

export function listPublicRoutes(siteDir) {
  const htmls = [];
  const skipDirs = new Set(["assets", "_partials", "uploads", "files", "node_modules", ".git", "worker"]);
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (!skipDirs.has(e.name)) walk(p);
      } else if (e.name.endsWith(".html")) {
        const rel = path.relative(siteDir, p).split(path.sep).join("/");
        const body = fs.readFileSync(p, "utf8");
        if (/http-equiv="refresh"/i.test(body)) continue; // 旧地址跳转桩不纳入
        if (rel === "admin.html") continue; // 后台控制台非公开内容页
        htmls.push(rel);
      }
    }
  })(siteDir);

  const routes = [];
  for (const rel of htmls.sort()) {
    if (rel === "mission.html") {
      const mFile = path.join(siteDir, "assets", "missions-data.js");
      const ids = [];
      if (fs.existsSync(mFile)) {
        const src = fs.readFileSync(mFile, "utf8");
        for (const m of src.matchAll(/^  ([a-z0-9]+)\s*:\s*\{/gm)) ids.push(m[1]);
      }
      if (ids.length) {
        for (const id of ids) routes.push("/mission?id=" + id);
      } else {
        routes.push("/mission");
      }
    } else if (rel === "preview.html") {
      routes.push("/preview?w=0", "/preview?w=1", "/preview?ev=0", "/preview?bike=1&n=0");
    } else {
      const clean = "/" + rel.replace(/(?:^|\/)index\.html$/, (m) => (m.startsWith("/") ? "/" : "")).replace(/\.html$/, "");
      routes.push(clean);
    }
  }
  return routes;
}

export function startSiteServer(siteDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      try {
        const u = new URL(req.url, "http://127.0.0.1");
        let rel = decodeURIComponent(u.pathname);
        if (rel.startsWith("/api/")) {
          res.writeHead(404);
          res.end("no backend");
          return;
        }
        let p = path.join(siteDir, rel);
        if (!p.startsWith(siteDir)) {
          res.writeHead(403);
          res.end();
          return;
        }
        if (fs.existsSync(p) && fs.statSync(p).isDirectory() && fs.existsSync(path.join(p, "index.html"))) {
          p = path.join(p, "index.html");
        } else if ((!fs.existsSync(p) || fs.statSync(p).isDirectory()) && fs.existsSync(p + ".html")) {
          p += ".html";
        }
        if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) {
          res.writeHead(404);
          res.end("not found");
          return;
        }
        res.writeHead(200, { "content-type": MIME[path.extname(p).toLowerCase()] || "application/octet-stream" });
        fs.createReadStream(p).pipe(res);
      } catch {
        res.writeHead(500);
        res.end();
      }
    });
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, base: "http://127.0.0.1:" + server.address().port });
    });
  });
}

export async function collectBrowserChars(siteDir, { chromium }) {
  const routes = listPublicRoutes(siteDir);
  const { server, base } = await startSiteServer(siteDir);
  const browser = await chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const byFamily = { serif: new Set(), sans: new Set(), mono: new Set() };
  try {
    for (const lang of ["en", "zh"]) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      await page.addInitScript((l) => {
        try { localStorage.setItem("ce-lang", l); } catch {}
      }, lang);
      for (const route of routes) {
        await page.goto(base + route, { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForTimeout(180);
        const chunks = await page.evaluate(() => {
          const out = [];
          const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          let n;
          while ((n = walk.nextNode())) {
            const txt = n.nodeValue;
            if (!txt || !txt.trim()) continue;
            const el = n.parentElement;
            if (!el) continue;
            const tag = el.tagName;
            if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT") continue;
            const cs = getComputedStyle(el);
            if (cs.display === "none" || cs.visibility === "hidden") continue;
            out.push([cs.fontFamily || "", txt]);
          }
          return out;
        });
        for (const [fam, txt] of chunks) {
          let bucket = null;
          if (/Cultivated Serif/i.test(fam)) bucket = "serif";
          else if (/Cultivated Sans/i.test(fam)) bucket = "sans";
          else if (/Cultivated Mono/i.test(fam)) bucket = "mono";
          if (!bucket) continue;
          for (const ch of txt) {
            const cp = ch.codePointAt(0);
            if (cp < 0x20 || (cp >= 0x7f && cp <= 0x9f)) continue;
            if (bucket === "mono" && isCjk(ch)) continue; // mono 仅收西文与符号
            byFamily[bucket].add(ch);
          }
        }
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  return { byFamily, routes };
}

function decodeHtmlEntities(s) {
  return s
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}

/**
 * 纯 Node 收集站点公开页与词表/数据里的可见字符（无需浏览器）。
 */
export function collectStaticChars(siteDir) {
  const chars = new Set();
  const addText = (txt) => {
    for (const ch of String(txt || "")) {
      const cp = ch.codePointAt(0);
      if (cp < 0x20 || (cp >= 0x7f && cp <= 0x9f)) continue;
      chars.add(ch);
    }
  };

  // 1) 词表 content.js
  const contentFile = path.join(siteDir, "assets", "content.js");
  if (fs.existsSync(contentFile)) {
    const raw = fs.readFileSync(contentFile, "utf8");
    const i = raw.indexOf("{", raw.indexOf("window.CE_CONTENT"));
    if (i >= 0) {
      try {
        const dict = JSON.parse(raw.slice(i).trim().replace(/;$/, ""));
        for (const v of Object.values(dict)) {
          addText(v.zh);
          addText(v.en);
        }
      } catch {
        /* 格式错误由 copyRules validator 报告 */
      }
    }
  }

  // 2) 数据与页面脚本字符串字面量（剥除注释与路径）
  for (const name of ["data.js", "missions-data.js", "app.js", "mission.js", "preview.js", "feedback.js", "charts.js", "catalogue.js"]) {
    const f = path.join(siteDir, "assets", name);
    if (!fs.existsSync(f)) continue;
    const src = fs.readFileSync(f, "utf8");
    for (const lit of scriptLiterals(src)) {
      const t = lit.text.trim();
      if (!t || /^(?:assets|files|uploads|https?:|\/|\.|#)/.test(t)) continue;
      // 数据文件或脚本里包含中文/可读句子的字面量
      if ([...t].some(isCjk) || /^[A-Za-z0-9 ,.:;!?'"()\-—/%+]+$/.test(t)) {
        addText(t);
      }
    }
  }

  // 3) 公开 HTML 页面正文
  const skipDirs = new Set(["assets", "_partials", "uploads", "files", "node_modules", ".git", "worker"]);
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (!skipDirs.has(e.name)) walk(p);
      } else if (e.name.endsWith(".html")) {
        const rel = path.relative(siteDir, p).split(path.sep).join("/");
        if (rel === "admin.html") continue;
        const html = fs.readFileSync(p, "utf8");
        if (/http-equiv="refresh"/i.test(html)) continue;
        const bodyMatch = html.match(/<body[\s\S]*<\/body>/i);
        const body = (bodyMatch ? bodyMatch[0] : html)
          .replace(/<!--[\s\S]*?-->/g, " ")
          .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
          .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
          .replace(/<[^>]+>/g, " ");
        addText(decodeHtmlEntities(body));
      }
    }
  })(siteDir);

  return chars;
}
