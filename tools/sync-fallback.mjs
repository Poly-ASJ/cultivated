// 把页面里 data-i18n 元素的行内兜底，同步成词表 site/assets/content.js 的当前值。
// 站点默认英文，所以默认同步英文（en）；要回退到中文用 --lang zh。
// 用法：
//   node tools/sync-fallback.mjs --check            # 只报告漂移，有漂移退出 1
//   node tools/sync-fallback.mjs --write            # 就地同步（全站页面，含子目录）
//   node tools/sync-fallback.mjs --write --lang zh  # 同步成中文兜底
//
// 只处理「行内只有纯文本」的节点；带内联标签（<strong>、<br> 等）的节点跳过并报数，
// 因为剥标签再回填很容易吃掉标签，宁可让人看一眼。
import { readFileSync, writeFileSync, readdirSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { acquireLock, releaseLock } from './lib/lock.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = join(ROOT, 'site');
const TOOLS = join(ROOT, 'tools');
const CONTENT = join(SITE, 'assets', 'content.js');
const WRITE = process.argv.includes('--write');
// 兜底语言：站点默认英文，静态 HTML 先写英文；中文用户在 JS 跑起来之前看到英文，
// 跑完之后切到中文。要改回中文兜底传 --lang zh。
const langArg = process.argv.indexOf('--lang');
const LANG = langArg > 0 && process.argv[langArg + 1] ? process.argv[langArg + 1] : 'en';
if (LANG !== 'zh' && LANG !== 'en') {
  console.error('✗ --lang 只支持 zh 或 en');
  process.exit(1);
}
const BACKUP = join(ROOT, '.scratch', 'fallback-backup');

// 整文件改写会碰别人刚改过的页面：--write 必须持锁，且写完前后做属性指纹对比。
// 2026-12-03 真实踩过：顶栏高亮用的 data-active 属性被整文件改写吞掉，部署时才发现。
if (WRITE) {
  const lock = acquireLock(TOOLS, '兜底同步');
  if (!lock.ok) {
    console.error('✗ ' + lock.message);
    process.exit(1);
  }
  process.on('exit', () => releaseLock(TOOLS));
}

const attrList = (s) =>
  [...s.matchAll(/(\bdata-[a-z0-9-]+|\baria-[a-z0-9-]+)\s*=\s*"([^"]*)"/gi)]
    .map((m) => m[1] + '="' + m[2] + '"')
    .sort();

const lostAttrs = (before, after) => {
  const pool = attrList(after);
  return attrList(before).filter((item) => {
    const i = pool.indexOf(item);
    if (i >= 0) {
      pool.splice(i, 1);
      return false;
    }
    return true;
  });
};

const norm = (s) => String(s).replace(/\s+/g, ' ').trim();
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function loadContent() {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(CONTENT, 'utf8'), sandbox);
  return sandbox.window.CE_CONTENT || sandbox.CE_CONTENT;
}

// 全站页面都要扫：以前只扫根目录和 artifacts，stages 与 paper-trail 的子页一直漏着，
// 兜底漂移在那些页上查不出来（2026-12 扩到全站）。
function htmlFiles() {
  const out = [];
  (function walk(d) {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) {
        // _partials 也要同步：页脚与顶栏是单一来源，模板里还是中文的话，
        // 页面按模板改回去就会把英文兜底又盖掉（2026-12 踩过一次）。
        if (!['assets', 'files', 'uploads', 'node_modules', '.git'].includes(e.name)) walk(p);
      } else if (e.name.endsWith('.html')) {
        out.push(p);
      }
    }
  })(SITE);
  return out;
}

// 写进 HTML 的文本做过转义，比较前先还原，否则带 & 的英文会永远「漂移」。
const unesc = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// 找出所有带 data-i18n* 属性的元素，返回 { key, innerStart, innerEnd }
function scanElements(html) {
  const els = [];
  // 只认正文（data-i18n）和页面标题（data-i18n-title）。
  // data-i18n-alt / -aria / -tip 是属性键：元素内文可能是图标或双语文案，不能当兜底改写。
  const re = /<([a-z0-9]+)\b([^>]*?\sdata-i18n(?:-title)?="([^"]+)"[^>]*)>/gi;
  let m;
  while ((m = re.exec(html))) {
    const tag = m[1].toLowerCase();
    const key = m[3];
    const innerStart = re.lastIndex;
    const close = html.indexOf('</' + tag + '>', innerStart);
    if (close === -1) continue;
    els.push({ key, innerStart, innerEnd: close });
    // 不要跳到闭合标签之后：外层节点常带 data-i18n-tip（导航链接就是这样），
    // 一跳就会把里面真正的文字节点整个漏掉（2026-12 实测导航一直没换成英文）。
    re.lastIndex = m.index + m[0].length;
  }
  return els;
}

const content = loadContent();
let drift = 0;
let violation = 0;
let withTags = 0;
const files = [];

for (const file of htmlFiles()) {
  const lang = LANG; // 兜底语言：默认英文，与 <html lang> 和站点默认语言一致
  let html = readFileSync(file, 'utf8');
  const edits = [];
  for (const el of scanElements(html)) {
    const inner = html.slice(el.innerStart, el.innerEnd);
    const v = content[el.key];
    if (!v) continue;
    if (/<[a-zA-Z/]/.test(inner)) {
      withTags++;
      continue;
    }
    if (norm(unesc(inner)) === norm(v[lang])) continue;
    drift++;
    console.log('  漂移 ' + el.key + ' [' + lang + '] ' + file.replace(SITE + '/', '') + '：' + norm(inner).slice(0, 40) + ' → ' + norm(v[lang]).slice(0, 40));
    const parts = inner.match(/^(\s*)([\s\S]*?)(\s*)$/) || ['', '', inner, ''];
    edits.push({ start: el.innerStart, end: el.innerEnd, text: parts[1] + esc(v[lang]) + parts[3] });
  }
  if (WRITE && edits.length) {
    let next = html;
    for (const e of edits.sort((a, b) => b.start - a.start)) {
      next = next.slice(0, e.start) + e.text + next.slice(e.end);
    }
    const lost = lostAttrs(html, next);
    if (lost.length) {
      console.error('✗ ' + file.replace(SITE + '/', '') + ' 改写会丢掉这些属性：' + lost.join('、'));
      violation++;
      continue;
    }
    mkdirSync(BACKUP, { recursive: true });
    copyFileSync(file, join(BACKUP, file.slice(SITE.length + 1).replace(/[\\/]/g, '_')));
    writeFileSync(file, next);
    files.push(file.slice(SITE.length + 1) + `（${edits.length} 处）`);
  }
}

const summary = { 漂移: drift, 含内联标签跳过: withTags, 写入文件: files.length };
if (WRITE) {
  console.log(JSON.stringify(summary));
  if (files.length) console.log('已改：' + files.join('、'));
  if (violation) {
    console.error('✗ 有文件被跳过（改写会丢属性），修好后重跑；本次没有写坏文件。');
    process.exit(1);
  }
  process.exit(0);
} else {
  console.log(JSON.stringify(summary));
  if (drift) console.log('跑 node tools/sync-fallback.mjs --write 可以修这几处。');
  process.exit(drift ? 1 : 0);
}
