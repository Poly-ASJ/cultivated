import fs from "node:fs";
import path from "node:path";

/**
 * 站点模型：这片 HTML 目录长什么样、版本号是多少、哪些资源没人引用。
 *
 * 全部函数只吃「目录」或「文件」参数，不读全局常量——所以给一个 fixture 目录就能测，
 * 不用先把整个站点搬过来。
 */

// 这些目录里不会有需要盖章的页面（上传素材、静态资源、模板片段）
// worker/ 是部署仓库里的 Cloudflare Worker 遗留目录，不是站点页面，不参与页面级校验
export const PAGE_SKIP = ["uploads", "files", "node_modules", ".git", "assets", "_partials", "worker"];

// 只存在本机、永远不随站点上线的素材（整棵拷贝会误公开，2026-11-30 实测踩到）
// files/evidence/room：11 月再生纸组装过程照，未入 git、页面零引用，先留在本机等确认后再上。
export const LOCAL_ONLY = ["files/evidence/room"];

export function isLocalOnly(rel) {
  return LOCAL_ONLY.some((p) => rel === p || rel.startsWith(p + "/"));
}

// 页面名单自动扫描：所有 .html（含 artifacts/ 之类子目录）都算一页。
// 以前手写名单只登记 7 个，artifacts 子页和漏登记的根页面没盖章，
// 全站资源版本号一度新旧混杂（149 和 150 并存）。
export function pages(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) {
        if (!PAGE_SKIP.includes(e.name)) walk(p);
      } else if (e.name.endsWith(".html")) {
        out.push(path.relative(dir, p).split(path.sep).join("/"));
      }
    }
  })(dir);
  return out.sort();
}

export function readVersion(buildFile) {
  try {
    return parseInt(fs.readFileSync(buildFile, "utf8").trim(), 10) || 0;
  } catch {
    return 0;
  }
}

export function writeVersion(buildFile, n) {
  fs.writeFileSync(buildFile, String(n));
}

// 把 ?v=N 盖进所有页面的本地 css/js 引用。
// 源码本身不带版本号（发布不再反写源码），所以这里是「追加」而不是「替换数字」；
// 已经有旧号的（老页面、部署副本重跑）一律换成新号。
export function stampVersion(dir, n) {
  let touched = 0;
  for (const page of pages(dir)) {
    const file = path.join(dir, page);
    if (!fs.existsSync(file)) continue;
    const before = fs.readFileSync(file, "utf8");
    const after = before.replace(/(\b(?:href|src)=")([^"]+)(")/g, (whole, pre, url, post) => {
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url)) return whole; // 外链 / data: / 锚点不动
      if (!/\.(?:css|js)(?:[?#].*)?$/i.test(url)) return whole; // 只管样式和脚本
      return pre + url.split(/[?#]/)[0] + "?v=" + n + post;
    });
    if (after !== before) {
      fs.writeFileSync(file, after);
      touched++;
    }
  }
  return touched;
}

// 目录里出现过的所有版本号（去重）
export function versionOf(dir) {
  const found = new Set();
  for (const page of pages(dir)) {
    const file = path.join(dir, page);
    if (!fs.existsSync(file)) continue;
    const html = fs.readFileSync(file, "utf8");
    for (const m of html.matchAll(/\?v=(\d+)/g)) found.add(m[1]);
  }
  return [...found];
}

// 扫 assets/ 下有没有文件从未被任何 HTML/CSS/JS 提到过
export function orphanAssets(dir) {
  const assetsDir = path.join(dir, "assets");
  if (!fs.existsSync(assetsDir)) return [];
  const corpus = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) {
        if (!["uploads", "node_modules", ".git"].includes(e.name)) walk(p);
      } else if (/\.(html|css|js|mjs|json|svg|xml|txt|md)$/.test(e.name)) {
        try {
          corpus.push(fs.readFileSync(p, "utf8"));
        } catch {
          /* 读不动就跳过 */
        }
      }
    }
  })(dir);
  const text = corpus.join("\n");
  // 同名 WebP 存在时，JPG 是格式兜底（<img onerror> 回退用），不是孤儿：
  // 删了它，老浏览器加载 WebP 失败就只剩空白（2026-12 加 WebP 时立的规矩）。
  const hasWebpTwin = (rel) => {
    if (!/\.jpe?g$/i.test(rel)) return false;
    return fs.existsSync(path.join(dir, rel.replace(/\.jpe?g$/i, ".webp")));
  };
  const orphans = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else {
        const rel = path.relative(dir, p).split(path.sep).join("/");
        if (!text.includes(e.name) && !hasWebpTwin(rel)) orphans.push(rel);
      }
    }
  })(assetsDir);
  return orphans.sort();
}

// 同一个工具既能跑源目录，也能跑部署仓库：先看 source，再看当前目录
export function findTree({ source, cwd }) {
  if (fs.existsSync(path.join(source, "index.html"))) return source;
  if (fs.existsSync(path.join(cwd, "index.html"))) return cwd;
  return null;
}
