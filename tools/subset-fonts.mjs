#!/usr/bin/env node
/**
 * 重建站点自托管字体子集（5 个 woff2）：
 *   - 用 Playwright 加载中英文全部公开页与预览页，按实际 computed font-family 采字
 *   - 结合词表/数据静态文案与固定安全集，按 serif / sans / mono 分工从完整 TTF 子集化
 *   - 保持文件名、字族、字重与 @font-face 声明不变；不把 MB 级完整 TTF 放进仓库
 *
 * 用法：
 *   node tools/subset-fonts.mjs
 *   node tools/subset-fonts.mjs --src /path/to/open-ttf --dry-run
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  EXTRA_SANS_CHARS,
  EXTRA_SERIF_CHARS,
  FONT_SPECS,
  SAFE_CHARS,
  SYSTEM_FALLBACK_CHARS,
  collectBrowserChars,
  collectStaticChars,
  isCjk,
  loadChromium
} from "./lib/font-collect.mjs";

const PROJECT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const flag = (name, def = null) => {
  const i = argv.indexOf("--" + name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : def;
};
const DRY = argv.includes("--dry-run");
const SRC_DIR = path.resolve(flag("src", process.env.CE_FONT_SRC || "/root/workspace/claude-font/open"));
const SITE_DIR = path.resolve(PROJECT, flag("site", "site"));
const OUT_DIR = path.resolve(PROJECT, flag("out", path.join("site", "assets", "fonts")));

function fail(msg) {
  console.error("✗ " + msg);
  process.exit(1);
}

// 1. 检查完整 TTF 源
if (!fs.existsSync(SRC_DIR)) {
  fail(`找不到完整字体源目录：${SRC_DIR}\n  请通过 --src <目录> 或环境变量 CE_FONT_SRC 指定包含 cultivated-*.ttf 的目录。`);
}
for (const spec of FONT_SPECS) {
  const ttf = path.join(SRC_DIR, spec.src);
  if (!fs.existsSync(ttf)) {
    fail(`完整字体源缺少 ${spec.src}（位于 ${SRC_DIR}），请先确认字体源目录。`);
  }
}

// 2. 检查 fontTools
const pyCheck = spawnSync("python3", ["-c", "import fontTools.subset"], { encoding: "utf8" });
if (pyCheck.status !== 0) {
  fail("缺少 Python fontTools（import fontTools.subset 失败），请先安装 fonttools 与 brotli。");
}

// 3. 采集页面用字（Playwright 按 computed font-family + 静态词表兜底）
const chromium = await loadChromium();
if (!chromium) {
  fail("找不到 Playwright Chromium：先装一次（cd /root/workspace/ce-tools && npm i playwright && npx playwright install chromium）。");
}

const { byFamily, routes } = await collectBrowserChars(SITE_DIR, { chromium });
const staticChars = collectStaticChars(SITE_DIR);

const toSortedArray = (set) => [...set].filter((c) => !SYSTEM_FALLBACK_CHARS.has(c)).sort();

const serifSet = new Set([...byFamily.serif, ...SAFE_CHARS, ...EXTRA_SERIF_CHARS]);
const sansSet = new Set([...byFamily.sans, ...staticChars, ...SAFE_CHARS, ...EXTRA_SANS_CHARS]);
const monoSet = new Set([...byFamily.mono, ...SAFE_CHARS].filter((c) => !isCjk(c)));

const payload = {
  srcDir: SRC_DIR,
  outDir: OUT_DIR,
  dryRun: DRY,
  fonts: FONT_SPECS.map((spec) => {
    const chars = spec.family === "serif" ? serifSet : spec.family === "sans" ? sansSet : monoSet;
    return {
      ...spec,
      chars: toSortedArray(chars)
    };
  })
};

const pyScript = `
import json, os, sys
from fontTools import subset
from fontTools.ttLib import TTFont

cfg = json.loads(sys.stdin.read())
DROP = ["GSUB", "GPOS", "GDEF", "BASE", "VORG", "vhea", "vmtx", "VVAR", "HVAR",
        "STAT", "avar", "fvar", "gvar", "cvar", "MVAR", "gasp", "prep", "cvt ",
        "fpgm", "DSIG", "LTSH", "hdmx", "VDMX"]

os.makedirs(cfg["outDir"], exist_ok=True)
before_total = 0
after_total = 0

for job in cfg["fonts"]:
    src = os.path.join(cfg["srcDir"], job["src"])
    dst = os.path.join(cfg["outDir"], job["file"])
    old_sz = os.path.getsize(dst) if os.path.exists(dst) else 0
    before_total += old_sz

    font = TTFont(src)
    src_cmap = set(font.getBestCmap().keys())
    codes = [ord(c) for c in job["chars"] if ord(c) in src_cmap]

    opts = subset.Options()
    opts.flavor = "woff2"
    opts.drop_tables += DROP
    opts.layout_features = ["kern", "liga", "calt"]
    opts.notdef_outline = True
    opts.name_IDs = ["*"]
    opts.name_legacy = True
    opts.name_languages = ["*"]
    s = subset.Subsetter(options=opts)
    s.populate(unicodes=codes)
    s.subset(font)
    for t in DROP:
        if t in font:
            del font[t]
    font.flavor = "woff2"

    if cfg["dryRun"]:
        tmp = dst + ".tmp"
        font.save(tmp)
        new_sz = os.path.getsize(tmp)
        os.remove(tmp)
    else:
        font.save(dst)
        new_sz = os.path.getsize(dst)

    after_total += new_sz
    glyphs = font["maxp"].numGlyphs
    cmap_len = len(font.getBestCmap())
    print(f"  {job['file']:28s} {old_sz/1024:6.1f} KB -> {new_sz/1024:6.1f} KB  (glyphs={glyphs}, cmap={cmap_len})")

print(f"TOTAL: {before_total/1024:.1f} KB -> {after_total/1024:.1f} KB")
`;

console.log(`采集 ${routes.length} 条路由（中英双语）：serif=${serifSet.size} 字、sans=${sansSet.size} 字、mono=${monoSet.size} 字`);
const r = spawnSync("python3", ["-c", pyScript], {
  input: JSON.stringify(payload),
  encoding: "utf8"
});
if (r.status !== 0) {
  fail("字体子集化失败：\n" + (r.stderr || r.stdout || ""));
}
process.stdout.write(r.stdout);
if (DRY) console.log("✓ dry-run 完成（未覆盖 site/assets/fonts/）");
else console.log("✓ 5 个 woff2 子集已写入 " + path.relative(PROJECT, OUT_DIR));
