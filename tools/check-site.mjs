#!/usr/bin/env node
// 站点行为检查：一条命令验证九类外部行为，任何一项不达标以非零退出。
// 只读站点文件；本地起一个静态服务，/api/* 一律 404（模拟没有后端）。
//
// 用法：
//   node tools/check-site.mjs                     跑全部检查
//   node tools/check-site.mjs --only reveal,tap   只跑指定项（reveal,tap,reduced,datanote,contrast,easing,entrance,rail,fold,narrow）
//   node tools/check-site.mjs --base http://127.0.0.1:8792/site/   用已有服务
//   node tools/check-site.mjs --json              输出 JSON
//
// 环境变量：
//   CE_PLAYWRIGHT  playwright 的 index.mjs 路径（默认依次尝试 playwright 与本机 ce-tools）
import http from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf('--' + name); return i >= 0 ? argv[i + 1] : def; };
const ONLY = (opt('only', '') || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
const AS_JSON = argv.includes('--json');
const BASE_OPT = opt('base', '');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon',
  '.mp4': 'video/mp4', '.pdf': 'application/pdf',
};

async function loadChromium() {
  const candidates = [
    process.env.CE_PLAYWRIGHT,
    'playwright',
    '/root/workspace/ce-tools/node_modules/playwright/index.mjs',
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      const mod = await import(c);
      const chromium = mod.chromium ?? mod.default?.chromium;
      if (chromium) return chromium;
    } catch { /* 试下一个 */ }
  }
  throw new Error('找不到 playwright：请设置 CE_PLAYWRIGHT 指向 playwright 的 index.mjs');
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        let rel = decodeURIComponent(url.pathname);
        if (rel.startsWith('/api/')) { res.writeHead(404); res.end('no backend'); return; }
        if (rel === '/') rel = '/site/index.html';
        const file = path.join(ROOT, rel);
        if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
        const data = await readFile(file);
        res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
        res.end(data);
      } catch {
        res.writeHead(404);
        res.end('not found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, base: `http://127.0.0.1:${server.address().port}/site/` });
    });
  });
}

async function listPages() {
  const out = [];
  async function walk(dir, rel) {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      if (e.name.startsWith('_') || e.name === 'files' || e.name === 'uploads') continue;
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) await walk(path.join(dir, e.name), r);
      else if (e.name.endsWith('.html')) out.push(r.replace(/\.html$/, ''));
    }
  }
  await walk(path.join(ROOT, 'site'), '');
  return out.sort();
}

async function open(browser, base, page, contextOptions) {
  const ctx = await browser.newContext(contextOptions);
  const tab = await ctx.newPage();
  try {
    await tab.goto(`${base}${page}.html`, { waitUntil: 'networkidle', timeout: 30000 });
  } catch {
    await tab.goto(`${base}${page}.html`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  }
  return { ctx, tab };
}

async function fastScroll(tab, viewportHeight) {
  const total = await tab.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < total; y += 600) {
    await tab.evaluate((yy) => window.scrollTo(0, yy), y);
    await tab.waitForTimeout(160);
  }
  await tab.evaluate(() => window.scrollTo(0, 0));
  await tab.waitForTimeout(600);
}

const results = [];
function record(name, pass, detail, value) {
  results.push({ name, pass, detail, value });
  if (!AS_JSON) console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${detail}`);
}

// 1) 进场动画：停在任何位置时，视口上方与视口内都不该有透明元素；打印时全部要显示
//    首屏下方「还没滚到、等着进场」的块是正常状态，只计数提示，不算失败。
async function checkReveal(browser, base, pages) {
  const offenders = [];
  let waitingMax = 0;
  let transientMax = 0;

  // 进场编排本身会让元素在错峰延迟与淡入过程中短暂「不透明度接近 0」，
  // 那不算卡住。所以一旦量到透明块，再等 1.2 秒复量：仍透明的才算缺陷。
  const measureStuck = async (tab) => {
    const first = await measure(tab);
    if (!first.seen.length) return first;
    await tab.waitForTimeout(1200);
    const second = await measure(tab);
    transientMax = Math.max(transientMax, first.seen.length - second.seen.length);
    return second;
  };

  const measure = (tab) => tab.evaluate(() => {
    const vh = window.innerHeight;
    const seen = [];
    let waiting = 0;
    for (const el of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(el);
      if (parseFloat(cs.opacity) >= 0.05 || cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width * r.height < 400) continue;
      if (el.closest('[hidden], [aria-hidden="true"], [data-tab-panel]:not(.is-active)')) continue;
      const cls = typeof el.className === 'string' ? el.className : '';
      if (/to-top|nav-indicator/.test(cls)) continue;
      if (r.bottom <= 0 || (r.top < vh && r.bottom > 0)) {
        seen.push({
          sel: el.tagName.toLowerCase() + (cls ? '.' + cls.trim().split(/\s+/).slice(0, 2).join('.') : ''),
          where: r.bottom <= 0 ? '视口上方' : '视口内',
          text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24),
        });
      } else {
        waiting += 1;
      }
    }
    return { seen, waiting };
  });

  const push = (page, scenario, res) => {
    for (const row of res.seen) offenders.push({ page, scenario, ...row });
    waitingMax = Math.max(waitingMax, res.waiting);
  };

  const scrollDownFast = async (tab) => {
    const total = await tab.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < total; y += 600) {
      await tab.evaluate((yy) => window.scrollTo(0, yy), y);
      await tab.waitForTimeout(160);
    }
    await tab.waitForTimeout(600);
  };

  for (const page of pages) {
    // a) 快速滚到底并停下：视口上方、视口内都不该有透明块
    {
      const { ctx, tab } = await open(browser, base, page, { viewport: { width: 1440, height: 900 } });
      try {
        await scrollDownFast(tab);
        push(page, '滚到底', await measureStuck(tab));
        // b) 一路滚回顶部
        await tab.evaluate(() => window.scrollTo(0, 0));
        await tab.waitForTimeout(600);
        push(page, '回到顶部', await measureStuck(tab));
        // c) 锚点跳转
        const href = await tab.evaluate(() => {
          const a = [...document.querySelectorAll('a[href^="#"]')].find((x) => {
            const id = x.getAttribute('href').slice(1);
            return id && id !== 'top' && document.getElementById(id);
          });
          return a ? a.getAttribute('href') : '';
        });
        if (href) {
          await tab.evaluate((h) => { window.location.hash = h; }, href);
          await tab.waitForTimeout(700);
          push(page, `锚点 ${href}`, await measureStuck(tab));
        }
        // e) 打印钩子：先让平滑滚动与补挂彻底停下，再触发 beforeprint（真实打印时不会滚动）
        await tab.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
        await tab.waitForTimeout(1200);
        await tab.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
        const notIn = await tab.evaluate(() => document.querySelectorAll('.reveal:not(.in)').length);
        if (notIn > 0) offenders.push({ page, scenario: '打印前', sel: `.reveal:not(.in) ×${notIn}`, where: '未显示', text: '' });
      } finally {
        await ctx.close();
      }
    }
    // c) 中部刷新：滚到 3000 后重载，浏览器恢复滚动位置
    {
      const { ctx, tab } = await open(browser, base, page, { viewport: { width: 1440, height: 900 } });
      try {
        await tab.evaluate(() => window.scrollTo(0, 3000));
        await tab.waitForTimeout(300);
        try {
          await tab.reload({ waitUntil: 'networkidle', timeout: 30000 });
        } catch {
          await tab.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
        }
        await tab.waitForTimeout(700);
        const y = await tab.evaluate(() => window.scrollY);
        if (y < 100) await tab.evaluate(() => window.scrollTo(0, 3000));
        await tab.waitForTimeout(600);
        push(page, '中部刷新', await measureStuck(tab));
      } finally {
        await ctx.close();
      }
    }
    // a') 手机宽度：快速滚到底并停下
    {
      const { ctx, tab } = await open(browser, base, page, {
        viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
      });
      try {
        await scrollDownFast(tab);
        push(page, '手机滚到底', await measureStuck(tab));
      } finally {
        await ctx.close();
      }
    }
  }

  record('reveal', offenders.length === 0,
    `期望停在任何位置时视口上方与视口内都没有透明块，实际 ${offenders.length} 个` +
    (offenders.length
      ? `（${offenders.slice(0, 6).map((o) => `${o.page}/${o.scenario}/${o.where}:${o.sel}`).join('、')}）`
      : '') +
    `；首屏下方等待进场的块最多 ${waitingMax} 个（提示，不计入失败）`,
    offenders.length);
}

// 2) 触达尺寸：390 宽度下，除正文行内链接外，短边不小于 24；主要入口不小于 44
async function checkTap(browser, base, pages) {
  const under24 = [];
  const mainUnder44 = [];
  let mainSeen = 0;
  for (const page of pages) {
    const { ctx, tab } = await open(browser, base, page, {
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    });
    try {
      const data = await tab.evaluate(() => {
        const vis = (el) => {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        };
        const sel = (el) => el.tagName.toLowerCase() +
          (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
        const MAIN = ['brand', 'nav-tab', 'acct-btn', 'submit-trigger'];
        const small = [];
        const main = [];
        for (const el of document.querySelectorAll('a[href], button, input, select, textarea, summary, [role="button"]')) {
          if (!vis(el)) continue;
          if (getComputedStyle(el).display === 'inline') continue; // 正文行内链接豁免
          const r = el.getBoundingClientRect();
          const short = Math.min(r.width, r.height);
          const row = { s: sel(el), w: Math.round(r.width), h: Math.round(r.height) };
          if (short < 24) small.push(row);
          if (MAIN.some((c) => el.classList.contains(c))) {
            main.push({ ...row, short: Math.round(short) });
          }
        }
        return { small, main };
      });
      for (const row of data.small) under24.push({ page, ...row });
      for (const row of data.main) {
        mainSeen += 1;
        if (row.short < 44) mainUnder44.push({ page, ...row });
      }
    } finally {
      await ctx.close();
    }
  }
  const pass = under24.length === 0 && mainUnder44.length === 0;
  record('tap', pass,
    `短边<24 的元素 ${under24.length} 个` +
    (under24.length ? `（${under24.slice(0, 4).map((o) => `${o.page}:${o.s} ${o.w}x${o.h}`).join('、')}）` : '') +
    `；主要入口 ${mainSeen} 个里 <44 的 ${mainUnder44.length} 个` +
    (mainUnder44.length ? `（${mainUnder44.slice(0, 4).map((o) => `${o.page}:${o.s} ${o.w}x${o.h}`).join('、')}）` : ''),
    { under24: under24.length, mainUnder44: mainUnder44.length, mainSeen,
      under24list: under24.slice(0, 80), mainUnder44list: mainUnder44.slice(0, 80) });
}

// 3) 减少动态：开启后不应有运行中的动画，位移类过渡时长应约等于 0
async function checkReduced(browser, base, pages) {
  const sample = pages.filter((p) => ['index', 'paper-trail/index', 'team'].includes(p));
  const anims = [];
  const moves = [];
  for (const page of sample) {
    const { ctx, tab } = await open(browser, base, page, {
      viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce',
    });
    try {
      const total = await tab.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < total; y += 600) {
        await tab.evaluate((yy) => window.scrollTo(0, yy), y);
        await tab.waitForTimeout(120);
      }
      const data = await tab.evaluate(() => {
        const sel = (el) => el.tagName.toLowerCase() +
          (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
        const a = [];
        const m = [];
        for (const el of document.querySelectorAll('body *')) {
          const cs = getComputedStyle(el);
          /* 减少动态的通行做法是把时长压到 ~0（1e-05s），而不是删掉动画名，
             所以只看「是否还在动」：时长 > 0.05s 才算没关掉 */
          if (cs.animationName && cs.animationName !== 'none') {
            const durs = (cs.animationDuration || '').split(',').map((d) => parseFloat(d) || 0);
            if (Math.max.apply(null, durs.concat([0])) > 0.05) a.push({ s: sel(el), name: cs.animationName });
          }
          const dur = cs.transitionDuration || '';
          if (dur.split(',').some((d) => parseFloat(d) > 0.001)
            && /(^|,)\s*(transform|all)\s*(,|$)/.test(cs.transitionProperty || '')) {
            m.push({ s: sel(el), prop: cs.transitionProperty, dur });
          }
        }
        return { a, m };
      });
      for (const row of data.a) anims.push({ page, ...row });
      for (const row of data.m) moves.push({ page, ...row });
    } finally {
      await ctx.close();
    }
  }
  record('reduced', anims.length === 0 && moves.length === 0,
    `运行中的动画 ${anims.length} 个；位移类过渡 ${moves.length} 个` +
    (anims.length ? `（${anims.slice(0, 3).map((o) => `${o.page}:${o.s}`).join('、')}）` : ''),
    { animations: anims.length, transformTransitions: moves.length });
}

// 4) 数据说明：没有后端时，页面要有一句「部分内容暂时读不到」的说明
async function checkDataNote(browser, base, pages) {
  // full-story 是长文页（拿不到数据说明是正常的），只看成果网格页
  const targets = pages.filter((p) => p.startsWith('artifacts/') && !p.endsWith('/full-story'));
  const missing = [];
  for (const page of targets) {
    const { ctx, tab } = await open(browser, base, page, { viewport: { width: 1440, height: 900 } });
    try {
      const text = await tab.evaluate(() => {
        const el = document.querySelector('[data-ce-data-note]');
        return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
      });
      if (!text) missing.push(page);
    } finally {
      await ctx.close();
    }
  }
  record('datanote', missing.length === 0,
    `期望每个成果页都有数据说明，实际缺 ${missing.length} 个` +
    (missing.length ? `（${missing.slice(0, 4).join('、')}）` : ''),
    missing.length);
}

// 5) 对比度：控件文字低于标准算失败；正文文字只提示
async function checkContrast(browser, base, pages) {
  const controlBad = [];
  const textBad = [];
  let unknownTotal = 0;
  for (const page of pages) {
    const { ctx, tab } = await open(browser, base, page, { viewport: { width: 1440, height: 900 } });
    try {
      /* 先把进场动画一次性放完再量，否则会量到淡入过程中的中间透明度（假阳性） */
      await tab.evaluate(() => {
        document.querySelectorAll('.reveal').forEach((n) => n.classList.add('in', 'instant'));
        window.dispatchEvent(new Event('beforeprint'));
      });
      await tab.waitForTimeout(1000);
      const res = await tab.evaluate(() => {
        const parse = (c) => {
          const m = c && c.match(/rgba?\(([^)]+)\)/);
          if (!m) return null;
          const p = m[1].split(',').map(Number);
          return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
        };
        const over = (fg, bg) => {
          const a = fg.a + bg.a * (1 - fg.a);
          if (a <= 0) return { r: 255, g: 255, b: 255, a: 1 };
          return {
            r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
            g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
            b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
            a,
          };
        };
        const lum = (c) => {
          const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
          return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
        };
        const ratio = (a, b) => {
          const L1 = lum(a), L2 = lum(b);
          return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
        };
        const bgOf = (el) => {
          const chain = [];
          let n = el;
          while (n) { chain.unshift(n); n = n.parentElement; }
          let bg = { r: 255, g: 255, b: 255, a: 1 };
          for (const node of chain) {
            const cs = getComputedStyle(node);
            if (cs.backgroundImage && cs.backgroundImage !== 'none') return null; // 背景是图片，无法可靠计算
            const c = parse(cs.backgroundColor);
            if (c && c.a > 0) bg = over(c, bg);
          }
          return bg;
        };
        const opacityChain = (el) => {
          let a = 1;
          let n = el;
          while (n) { a *= parseFloat(getComputedStyle(n).opacity || '1'); n = n.parentElement; }
          return a;
        };
        const sel = (el) => el.tagName.toLowerCase() +
          (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
        const out = [];
        const seen = new Set();
        let unknown = 0;
        /* 注意：不能因为 aria-hidden 就跳过——那只是对屏幕阅读器隐藏，视觉上照样显示，
           而对比度标准是按「看得见的文字」算的（语言切换按钮未选中的那种就是这样）。 */
        for (const el of document.querySelectorAll('body *')) {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          if (parseFloat(cs.opacity) < 0.05) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 1 || r.height < 1) continue;
          if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
          const col = parse(cs.color);
          if (!col) continue;
          const alpha = (col.a ?? 1) * opacityChain(el);
          if (alpha < 0.05) continue;
          /* 压在图片/视频上的文字：底色由图片决定，检测器看不见，判不了就别判 */
          const coveredByMedia = (() => {
            const pos = cs.position;
            if (pos !== 'absolute' && pos !== 'fixed') return false;
            let n = el.parentElement;
            for (let i = 0; n && i < 3; i++, n = n.parentElement) {
              if (n.querySelector('img, video, picture')) return true;
            }
            return false;
          })();
          if (coveredByMedia) { unknown += 1; continue; }
          const bg = bgOf(el);
          if (!bg) { unknown += 1; continue; }
          const fg = over({ ...col, a: alpha }, bg);
          const size = parseFloat(cs.fontSize);
          const weight = parseInt(cs.fontWeight, 10) || 400;
          const large = size >= 24 || (size >= 18.66 && weight >= 700);
          const need = large ? 3 : 4.5;
          const rr = ratio(fg, bg);
          if (rr >= need) continue;
          const txt = el.textContent.replace(/\s+/g, ' ').trim().slice(0, 24);
          const key = sel(el) + txt;
          if (seen.has(key)) continue;
          seen.add(key);
          const hex = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
          out.push({
            s: sel(el), ratio: +rr.toFixed(2), need, size: Math.round(size), txt,
            fg: hex(fg), bg: hex(bg), alpha: +alpha.toFixed(2),
            isControl: !!el.closest('button, a[href], summary, [role="button"], label'),
          });
        }
        return { rows: out, unknown };
      });
      for (const row of res.rows) (row.isControl ? controlBad : textBad).push({ page, ...row });
      unknownTotal += res.unknown;
    } finally {
      await ctx.close();
    }
  }
  const detail = (list) => list.slice(0, 4).map((o) => `${o.page}:${o.s} ${o.ratio}/${o.need}`).join('、');
  record('contrast', controlBad.length === 0,
    `控件文字低于标准 ${controlBad.length} 个` + (controlBad.length ? `（${detail(controlBad)}）` : '') +
    `；正文文字低于标准 ${textBad.length} 个（提示，不计入失败）` + (textBad.length ? `（${detail(textBad)}）` : '') +
    `；背景是图片无法判定 ${unknownTotal} 个`,
    { control: controlBad.length, text: textBad.length, unknown: unknownTotal,
      controlList: controlBad.slice(0, 120), textList: textBad.slice(0, 120) });
}

// 6) 缓动扫描：入场类动画不引用过冲 token；样式里不写死缓动字面量
async function checkEasing() {
  const dir = path.join(ROOT, 'site', 'assets');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.css'));
  const overshoot = new Map();
  const literals = [];
  const entrance = [];
  for (const f of files) {
    const lines = (await readFile(path.join(dir, f), 'utf8')).split('\n');
    lines.forEach((line, i) => {
      const def = line.match(/(--[\w-]+)\s*:\s*([^;]*cubic-bezier\(([^)]*)\)[^;]*)/);
      if (def) {
        const pts = def[3].split(',').map((s) => parseFloat(s));
        if (pts.length >= 4 && (pts[1] > 1 || pts[3] > 1)) {
          overshoot.set(def[1], { file: f, line: i + 1, value: def[2].trim() });
        }
        return;
      }
      if (/cubic-bezier\(/.test(line) && !/^\s*\/\*/.test(line) && !/^\s*\*/.test(line)) {
        literals.push({ file: f, line: i + 1, text: line.trim().slice(0, 80) });
      }
    });
  }
  for (const f of files) {
    const lines = (await readFile(path.join(dir, f), 'utf8')).split('\n');
    lines.forEach((line, i) => {
      if (!/\banimation\s*:/.test(line)) return;
      for (const name of overshoot.keys()) {
        if (line.includes(`var(${name})`)) {
          entrance.push({ file: f, line: i + 1, token: name, text: line.trim().slice(0, 80) });
        }
      }
    });
  }
  // 拆成两项：字面量归票 05（样式表），入场引用过冲 token 归票 06（motion.css）
  if (want('easing')) {
    record('easing', literals.length === 0,
      `缓动字面量 ${literals.length} 处` +
      (literals.length ? `（${literals.slice(0, 3).map((e) => `${e.file}:${e.line}`).join('、')}）` : ''),
      { literals: literals.length, list: literals.slice(0, 40) });
  }
  if (want('entrance')) {
    record('entrance', entrance.length === 0,
      `过冲 token ${overshoot.size} 个；入场动画引用过冲 token ${entrance.length} 处` +
      (entrance.length ? `（${entrance.slice(0, 3).map((e) => `${e.file}:${e.line} ${e.token}`).join('、')}）` : ''),
      { overshootTokens: overshoot.size, entranceHits: entrance.length, list: entrance.slice(0, 40) });
  }
}

// 7) 目录条：evidence 页吸顶 + 当前小节高亮 + 390 不横向溢出（回归护栏）
async function checkRail(browser, base) {
  const { ctx, tab } = await open(browser, base, 'paper-trail/index', { viewport: { width: 1440, height: 900 } });
  let data;
  try {
    await tab.evaluate(() => window.scrollTo(0, 3000));
    await tab.waitForTimeout(500);
    data = await tab.evaluate(() => {
      const rail = document.querySelector('[data-toc-rail]');
      if (!rail) return { found: false };
      const r = rail.getBoundingClientRect();
      const active = rail.querySelector('.toc-list a.on, .toc-list a[aria-current]');
      return {
        found: true,
        top: Math.round(r.top),
        active: active ? (active.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 20) : '',
      };
    });
  } finally {
    await ctx.close();
  }
  const { ctx: ctx2, tab: tab2 } = await open(browser, base, 'paper-trail/index', {
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  });
  let overflow = false;
  try {
    overflow = await tab2.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  } finally {
    await ctx2.close();
  }
  const nearTop = data.found && data.top >= -2 && data.top <= 160;
  const pass = nearTop && !!data.active && !overflow;
  record('rail', pass,
    data.found
      ? `目录条顶边 ${data.top}px（${nearTop ? '吸在顶部' : '没吸住'}），当前小节「${data.active || '无'}」，390 横向溢出：${overflow ? '有' : '无'}`
      : '找不到目录条',
    { ...data, overflow });
}

// 9) 首屏：手机上首页标题、导语、按钮、数字条要一起装进 844 高的一屏，
//    桌面同样量一遍。底边高出视口 2px 以内算过（取整误差）。
const FOLD_SELECTORS = ['h1', '.hero-lede, .lede, .hero p', '.hero-actions, .cta-row, .hero .btn', '.stat-row, .stats, .hero-stats'];
async function checkFold(browser, base) {
  const VIEWPORTS = [
    { name: '手机', width: 390, height: 844, isMobile: true, hasTouch: true },
    { name: '桌面', width: 1440, height: 900 },
  ];
  const parts = [];
  let pass = true;
  for (const vp of VIEWPORTS) {
    const { ctx, tab } = await open(browser, base, 'index', {
      viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1,
      isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch,
    });
    try {
      // 等统计数字由 app.js 填进 DOM、进场动画跑完，否则量到的是初始态
      await tab.waitForTimeout(900);
      const m = await tab.evaluate((sels) => {
        let bottom = 0;
        for (const sel of sels) {
          const el = document.querySelector(sel);
          if (!el) continue;
          const r = el.getBoundingClientRect();
          if (r.height === 0) continue;
          bottom = Math.max(bottom, r.bottom);
        }
        return { foldBottom: Math.round(bottom), vh: window.innerHeight };
      }, FOLD_SELECTORS);
      const over = m.foldBottom - m.vh;
      if (over > 2) pass = false;
      parts.push({ vp: vp.name, ...m, over });
    } finally {
      await ctx.close();
    }
  }
  record('fold', pass,
    parts.map((p) => `${p.vp} ${p.vp === '手机' ? '390×844' : '1440×900'} 首屏底边 ${p.foldBottom}px / ${p.vh}px（${p.over > 2 ? `超出 ${p.over}px` : `余 ${-p.over}px`}）`).join('；'),
    parts);
}

// 10) 窄屏不溢出：320px 视口下任何元素都不能横向撑破页面。
//     任务卡的 grid auto 轨道会被图片固有宽度撑开，就是这条检查漏掉的。
async function checkNarrow(browser, base) {
  const VIEWPORT = { width: 320, height: 844 };
  const parts = [];
  let pass = true;
  for (const page of ['index', 'stages/our-climate', 'stages/our-climate/full-story', 'paper-trail/index']) {
    const { ctx, tab } = await open(browser, base, page, { viewport: VIEWPORT, deviceScaleFactor: 1 });
    try {
      await tab.waitForTimeout(400);
      const m = await tab.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const over = [...document.querySelectorAll('body *')]
          .map((e) => ({ cls: (e.className || "").toString().slice(0, 40), right: e.getBoundingClientRect().right }))
          .filter((x) => x.right > vw + 1)
          .slice(0, 5);
        return { sw: document.documentElement.scrollWidth, vw, over };
      });
      const bad = m.sw > m.vw + 1;
      if (bad) pass = false;
      parts.push({ page, ...m, bad });
    } finally {
      await ctx.close();
    }
  }
  record('narrow', pass,
    parts.map((p) => `${p.page} 320px 滚动宽 ${p.sw}/${p.vw}${p.bad ? ` 溢出 ${p.over.map((o) => o.cls).join(",")}` : ""}`).join('；'),
    parts);
}

const chromium = await loadChromium();
const started = BASE_OPT ? null : await startServer();
const base = BASE_OPT || started.base;
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const pages = await listPages();

try {
  if (want('reveal')) await checkReveal(browser, base, pages);
  if (want('tap')) await checkTap(browser, base, pages);
  if (want('reduced')) await checkReduced(browser, base, pages);
  if (want('datanote')) await checkDataNote(browser, base, pages);
  if (want('contrast')) await checkContrast(browser, base, pages);
  if (want('easing') || want('entrance')) await checkEasing();
  if (want('rail')) await checkRail(browser, base);
  if (want('fold')) await checkFold(browser, base);
  if (want('narrow')) await checkNarrow(browser, base);
} finally {
  await browser.close();
  if (started) started.server.close();
}

const failed = results.filter((r) => !r.pass);
if (AS_JSON) {
  console.log(JSON.stringify({ base, pages: pages.length, results, failed: failed.length }, null, 2));
} else {
  console.log(`\n检查 ${results.length} 项，未达标 ${failed.length} 项（页面 ${pages.length} 个）`);
}
process.exit(failed.length ? 1 : 0);
