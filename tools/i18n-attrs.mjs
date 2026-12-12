#!/usr/bin/env node
/**
 * 界面属性中英化：图片 alt、图标按钮 aria-label、链接 title 接到词表。
 *
 *   node tools/i18n-attrs.mjs --check   只报告还剩多少中文属性
 *   node tools/i18n-attrs.mjs --write   写词条 + 改页面
 *
 * 为什么单独做：这些是属性不是正文，sync-fallback 只管元素内文；
 * 而默认英文的站点，屏幕阅读器和搜索引擎最先读到的就是 alt / aria-label。
 * 键由工具分配（现有最大号往上加），不手改 content.js。
 */
import fs from "node:fs";
import path from "node:path";
import { parseContent, renderContent } from "./lib/i18n.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SITE = path.join(ROOT, "site");
const CONTENT = path.join(SITE, "assets", "content.js");
const WRITE = process.argv.includes("--write");
const SKIP = new Set(["assets", "_partials", "files", "uploads", "node_modules", ".git"]);

// 值 → 英文。同一条中文在不同页面复用同一个键。
const TABLE = [
  ["11.05 CultivatED 线上启动会现场，全组在教室一起看", "11.05 CultivatED online kickoff, the whole group watching together in the classroom", "alt"],
  ["故事：讲清这八个月为什么这么做", "Story: why these eight months went this way", "title"],
  ["证据：账本、交通记录、原始截图，自己逐笔核对", "Evidence: ledger, transport records and original screenshots, checked line by line", "title"],
  ["全屏", "Fullscreen", "aria"],
  ["切换阶段", "Switch stage", "aria"],
  ["微信账单 9 月交通支出逐条截图", "WeChat bill, September transport spending, line by line", "alt"],
  ["微信账单 10 月交通支出逐条截图", "WeChat bill, October transport spending, line by line", "alt"],
  ["微信账单 11 月交通支出逐条截图", "WeChat bill, November transport spending, line by line", "alt"],
  ["微信账单 12 月交通支出逐条截图", "WeChat bill, December transport spending, line by line", "alt"],
  ["支付宝账单，2026 年 12 月逐笔", "Alipay bill, December 2026, line by line", "alt"],
  ["支付宝账单，2026 年 11 月逐笔（一）", "Alipay bill, November 2026, line by line (part 1)", "alt"],
  ["支付宝账单，2026 年 11 月逐笔（二）", "Alipay bill, November 2026, line by line (part 2)", "alt"],
  ["支付宝账单，2026 年 11 月逐笔（三）", "Alipay bill, November 2026, line by line (part 3)", "alt"],
  ["支付宝账单，2026 年 10 月逐笔（上半）", "Alipay bill, October 2026, line by line (first half)", "alt"],
  ["支付宝账单，2026 年 10 月逐笔（下半）", "Alipay bill, October 2026, line by line (second half)", "alt"],
  ["支付宝账单，2026 年 10 月逐笔（末段）", "Alipay bill, October 2026, line by line (last part)", "alt"],
  ["支付宝账单，2026 年 9 月逐笔（一）", "Alipay bill, September 2026, line by line (part 1)", "alt"],
  ["支付宝账单，2026 年 9 月逐笔（二）", "Alipay bill, September 2026, line by line (part 2)", "alt"],
  ["美团结算逐笔", "Meituan settlement, line by line", "alt"],
  ["哈啰结算逐笔", "Hello settlement, line by line", "alt"],
  ["滴滴出行账单，11 月下旬", "Didi trips, late November", "alt"],
  ["滴滴出行账单，11 月上旬到 10 月中", "Didi trips, early November to mid October", "alt"],
  ["滴滴出行账单，10 月中到 9 月下旬", "Didi trips, mid October to late September", "alt"],
  ["滴滴出行账单，9 月下旬到 9 月初", "Didi trips, late September to early September", "alt"],
  ["广州地铁城市通乘车逐笔", "Guangzhou Metro City Pass rides, line by line", "alt"],
  ["微信支付智慧出行逐笔", "WeChat Pay Smart Mobility rides, line by line", "alt"],
  ["江苏交通一卡通逐笔", "Jiangsu Transit Card rides, line by line", "alt"],
  ["原始记录", "Raw records", "aria"],
  ["账单分类", "Bill categories", "aria"],
  ["商家", "Merchant", "aria"],
  ["11.05 启动会现场", "11.05 kickoff, on site", "alt"],
  ["逐笔记账的交通账本截图", "Transport ledger screenshot, line by line", "alt"],
  ["再生纸制作过程", "Recycled paper making", "alt"],
  ["海报", "Poster", "alt"],
  ["视频素材", "Video footage", "alt"],
  ["英文汇报", "English presentation", "alt"]
];

const ATTR = { alt: "data-i18n-alt", aria: "data-i18n-aria", title: "data-i18n-tip" };

function pages() {
  const out = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(p); }
      else if (e.name.endsWith(".html")) out.push(p);
    }
  })(SITE);
  return out;
}

const entries = parseContent(fs.readFileSync(CONTENT, "utf8"));
let maxKey = 0;
for (const k of entries.keys()) maxKey = Math.max(maxKey, Number(k.slice(1)));

const byValue = new Map();
TABLE.forEach(([zh, en, kind], i) => {
  if (!byValue.has(zh)) byValue.set(zh, { en, kind, key: null, id: i });
});

// 值在页面里已经英文的条目跳过；中文的分配键并改写
const pending = [];
const html = new Map();
for (const file of pages()) {
  let text = fs.readFileSync(file, "utf8");
  const before = text;
  for (const [zh, info] of byValue) {
    const attr = info.kind === "title" ? "title" : info.kind === "aria" ? "aria-label" : "alt";
    const needle = attr + '="' + zh + '"';
    if (!text.includes(needle)) continue;
    text = text.split(needle).join(attr + '="' + info.en + '" ' + ATTR[info.kind] + '="__KEY_' + info.id + '__"');
    pending.push({ zh, info });
  }
  if (text !== before) html.set(file, text);
}

if (!WRITE) {
  console.log("待处理属性：" + new Set(pending.map((p) => p.zh)).size + " 种，涉及 " + html.size + " 个页面");
  for (const file of [...html.keys()].slice(0, 8)) console.log("  " + path.relative(SITE, file));
  process.exit(0);
}

// 分配键并写词表
for (const { zh, info } of pending) {
  if (info.key) continue;
  info.key = "k" + String(++maxKey);
  entries.set(info.key, { zh, en: info.en });
}
for (const [file, text] of html) {
  let out = text;
  for (const [, info] of byValue) {
    if (!info.key) continue;
    out = out.split('"__KEY_' + info.id + '__"').join('"' + info.key + '"');
  }
  fs.writeFileSync(file, out);
}
fs.writeFileSync(CONTENT, renderContent(entries));
console.log("✓ 新增词条 " + pending.length + " 条，改写页面 " + html.size + " 个");
