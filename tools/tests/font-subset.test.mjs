import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readWoff2Cmap } from "../lib/woff2-cmap.mjs";
import { checkFontsStatic } from "../check-fonts.mjs";
import { FONT_SPECS } from "../lib/font-collect.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const SITE = fs.existsSync(path.join(ROOT, "site", "index.html")) ? path.join(ROOT, "site") : ROOT;
const FONTS_DIR = path.join(SITE, "assets", "fonts");

test("5 个重建后的 woff2 可解析、同族字重一致、总大小明显低于旧版 568 KB", () => {
  let total = 0;
  const maps = {};
  for (const spec of FONT_SPECS) {
    const file = path.join(FONTS_DIR, spec.file);
    assert.ok(fs.existsSync(file), "缺少字体：" + spec.file);
    total += fs.statSync(file).size;
    maps[spec.file] = readWoff2Cmap(file);
    assert.ok(maps[spec.file].size > 50, spec.file + " cmap 异常过小");
  }
  assert.ok(total < 450 * 1024, `总大小应明显低于 568 KB，实际 ${(total / 1024).toFixed(1)} KB`);
  assert.deepEqual([...maps["cultivated-serif-400.woff2"]].sort(), [...maps["cultivated-serif-700.woff2"]].sort());
  assert.deepEqual([...maps["cultivated-sans-400.woff2"]].sort(), [...maps["cultivated-sans-700.woff2"]].sort());
});

test("站点当前字形覆盖静态检查全过", () => {
  const res = checkFontsStatic({ siteDir: SITE, fontsDir: FONTS_DIR });
  assert.equal(res.ok, true, "应无缺字，实际：" + res.issues.join("；"));
});

test("加入未收录汉字或缺少字形时检查非零失败并列出缺字", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ce-font-test-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  fs.mkdirSync(path.join(tmp, "assets"), { recursive: true });
  fs.writeFileSync(path.join(tmp, "index.html"), "<!doctype html><html><body><p>测试</p></body></html>");
  fs.writeFileSync(
    path.join(tmp, "assets", "content.js"),
    'window.CE_CONTENT = { "k9999": { "zh": "测试缺字龘", "en": "missing glyph test" } };\n'
  );
  const res = checkFontsStatic({ siteDir: tmp, fontsDir: FONTS_DIR });
  assert.equal(res.ok, false);
  assert.ok(res.missing.static?.includes("龘"), "应列出缺失字符 龘");
});

test("缺失完整字体源目录时 subset-fonts 给出清晰错误并退出 1", () => {
  const script = path.join(ROOT, "tools", "subset-fonts.mjs");
  if (!fs.existsSync(script)) return; // 部署副本不含 rebuild 工具时跳过
  const r = spawnSync(process.execPath, [script, "--src", "/nonexistent/open-fonts"], { encoding: "utf8" });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /--src|CE_FONT_SRC/);
});
