#!/usr/bin/env node
/**
 * CultivatED site tool — one entry, one verb at a time.
 *
 *   node tools/ce.mjs build          版本号 +1，写进所有 HTML 的资源引用
 *   node tools/ce.mjs check          版本一致 / 链接存在 / JS 语法 / CSS 配平 / 违禁文案 / 顶栏高亮 / 旧标签
 *   node tools/ce.mjs deploy [msg]   build → check → 拷贝到部署树 → 提交 → 推送（带重试）→ 线上验证
 *   node tools/ce.mjs shoot          出 390 / 1440 截图（需要 playwright，没有就提示）
 *   node tools/ce.mjs pending        看本地和部署树的真差异
 *   node tools/ce.mjs changelog      --next 看下一版本 / --renumber 改号并修正顺序
 *   node tools/ce.mjs status         看版本、锁、并行会话、发布副本状态
 *   node tools/ce.mjs probe <页面>   看真实渲染：标题 / 当前 tab / 高亮位置 / 眉标 [--nojs]
 *
 * 接口就是这些动词和退出码（0 通过，非 0 失败）。
 * 内部实现：版本盖章、若干校验器、发布器、截图器，都可以随便换，调用方不需要知道。
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { publish as publishTree, waitLive as waitForLive, printConflictDetail } from "./lib/publish.mjs";
import { materializeTree } from "./lib/deploy-tree.mjs";
import { isLocalOnly, readVersion, writeVersion, stampVersion, versionOf, orphanAssets, findTree } from "./lib/site-model.mjs";
import { messageProblem, changelogProblem, duplicateVersionProblem, dirtyProblem, siteFingerprint, readFingerprint, writeFingerprint } from "./lib/release-gates.mjs";
import { validate } from "./lib/validators.mjs";
import { analyze as analyzeI18n } from "./lib/i18n.mjs";
import { diffTrees, summarize, toRel, collectFiles } from "./lib/pending.mjs";
import { acquireLock as lockAcquire, releaseLock as lockRelease, lockStatus } from "./lib/lock.mjs";
import { renumber as renumberChangelog } from "./lib/changelog.mjs";
import { buildToSemver } from "./lib/semver.mjs";

const HERE = path.dirname(new URL(import.meta.url).pathname);
const PROJECT = path.resolve(HERE, "..");
const SOURCE = path.join(PROJECT, "site");
const PUBLISH = "/root/workspace/cultivated-site";
const LIVE = "https://poly-asj.github.io/cultivated";
const LOCAL = process.env.CE_SHOOT_BASE || "http://127.0.0.1:8899/site";
const BUILD_FILE = path.join(HERE, ".build-number");
// 页面名单改成自动扫描：site 下所有 .html（含 artifacts/ 等子目录）都算一页。
// 2026-12-02 踩过坑——手写名单只登记 7 个，artifacts/ 子页和漏登记的根页面没盖章，
// 全站资源版本号一度新旧混杂（149 和 150 并存）。

/* ------------------------------------------------------------------ */
/* 并发锁与运行日志                                                     */
/* ------------------------------------------------------------------ */
const LOG_FILE = path.join(HERE, ".deploy.log");

// 并发锁见 tools/lib/lock.mjs：deploy、changelog --renumber、sync-fallback --write 共用一把，
// 两个会话同时「读-改-写」仓库级文件时，后来者会拿到明确提示而不是互相覆盖。
function acquireLock() {
  const r = lockAcquire(HERE, "部署");
  if (!r.ok) fail(r.message);
}

function releaseLock() {
  lockRelease(HERE);
}
process.on("exit", releaseLock);

// 输出同时落盘：出问题时能回看，不用再靠手动重定向
function startLog() {
  try {
    if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > 512 * 1024) {
      fs.renameSync(LOG_FILE, LOG_FILE + ".1");
    }
    const stream = fs.createWriteStream(LOG_FILE, { flags: "a" });
    const stamp = () => new Date().toISOString().replace("T", " ").slice(0, 19);
    const wrap = (fn) => (...args) => {
      try {
        stream.write(stamp() + "  " + args.map((a) => String(a)).join(" ") + "\n");
      } catch {
        /* 写不进日志也不能影响部署 */
      }
      return fn(...args);
    };
    console.log = wrap(console.log.bind(console));
    console.error = wrap(console.error.bind(console));
    console.log("===== ce.mjs " + process.argv.slice(2).join(" ") + " =====");
  } catch {
    /* 日志系统失败静默降级 */
  }
}

/* ------------------------------------------------------------------ */
/* 树定位：同一个工具既能跑源目录，也能跑部署仓库                          */
/* ------------------------------------------------------------------ */

function fail(msg) {
  console.error("✗ " + msg);
  process.exit(1);
}

function ok(msg) {
  console.log("✓ " + msg);
}

function findTreeOrFail() {
  const dir = findTree({ source: SOURCE, cwd: process.cwd() });
  if (!dir) fail("找不到站点目录（既没有 site/index.html，当前目录也没有 index.html）");
  return dir;
}

/* ------------------------------------------------------------------ */
/* 版本盖章                                                            */
/* ------------------------------------------------------------------ */

// 构建/部署前先把全站页脚刷成 site/_partials/footer.html 的版本
function syncPartials() {
  const r = spawnSync(process.execPath, [path.join(PROJECT, "tools", "sync-partials.mjs")], {
    cwd: PROJECT,
    encoding: "utf8"
  });
  if (r.status !== 0) fail("partial 同步失败：\n" + (r.stderr || r.stdout || ""));
  for (const line of (r.stdout || "").trim().split("\n").filter(Boolean)) console.log("  " + line);
}


/* ------------------------------------------------------------------ */
/* 校验器集合（check 只是把它们跑一遍）                                   */
/* ------------------------------------------------------------------ */

// 开机检查：私有归档的 progress.md 变了就大声提醒。
// 以前这条只写在 AGENTS.md 里靠记性，现在 build/check/deploy 都会先跑一次：
// 网络或凭据出问题只提示一行，绝不让构建/发布失败。
function bootCheck() {
  const script = path.join(HERE, "progress-read.mjs");
  if (!fs.existsSync(script)) return;
  if (!fs.existsSync(path.join(PROJECT, "progress-repo", ".git"))) return; // CI 副本没有归档仓库
  const r = spawnSync(process.execPath, [script, "--quiet"], { cwd: PROJECT, encoding: "utf8", timeout: 60000 });
  const out = String(r.stdout || "").trim();
  if (r.status === 2) {
    const why = String(r.stderr || "").trim().split("\n")[0].replace(/^PROGRESS_READ_ERROR\s*/, "");
    console.log("· 开机检查跳过：归档读不到（" + (why || "网络/凭据") + "）");
    return;
  }
  if (/^CHANGED/m.test(out)) {
    console.log("⚠ 归档 progress.md 变了，先把下面内容读完再继续：");
    console.log(out);
  }
}

// 本地等待：不依赖系统 sleep 命令，node 自带就能等
function pause(ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.min(200, Math.max(1, end - Date.now())));
    } catch {
      break;
    }
  }
}

// 全量测试：deploy 与 check 共用，避免同一条命令里跑两遍。
function runTests() {
  const testFiles = fs
    .readdirSync(path.join(HERE, "tests"))
    .filter((f) => f.endsWith(".test.mjs"))
    .map((f) => path.join(HERE, "tests", f));
  const tested = spawnSync(process.execPath, ["--test", ...testFiles], { cwd: PROJECT, encoding: "utf8" });
  if (tested.status !== 0) {
    const tail = String(tested.stdout || "")
      .split("\n")
      .filter((l) => /^ℹ (pass|fail)/.test(l))
      .join("，");
    fail("测试没过" + (tail ? "（" + tail + "）" : "") + "：\n" + String(tested.stdout || "").slice(-1200));
  }
  ok("测试通过" + (testFiles.length ? "（" + testFiles.length + " 个文件）" : ""));
}

function check(dir, opts = {}) {
  if (opts.tests) runTests();
  // 孤儿资源先报：就算版本/链接有问题也让人看到哪些资源没人用
  const orphans = orphanAssets(dir);
  if (orphans.length) {
    console.log("⚠ 没人引用的资源 " + orphans.length + " 个（不拦部署，确认没用就删掉）：");
    for (const o of orphans.slice(0, 12)) console.log("  - " + o);
    if (orphans.length > 12) console.log("  … 另外 " + (orphans.length - 12) + " 个");
    console.log("  清掉：node tools/ce.mjs tidy");
  }
  try {
    const logPath = path.join(PROJECT, "CHANGELOG.md");
    if (fs.existsSync(logPath)) {
      const dup = duplicateVersionProblem(fs.readFileSync(logPath, "utf8"));
      if (dup) { console.error("✗ " + dup); process.exit(1); }
    }
  } catch (e) {}
  const problems = validate(dir, { project: PROJECT });
  if (problems.length) {
    console.error("✗ check 失败（" + problems.length + " 项）");
    for (const p of problems) console.error("  - " + p);
    process.exit(1);
  }
  // 浏览器按 computed font-family 复核字形覆盖（缺字非零失败；无 Playwright 环境自动退回上方纯 Node cmap 校验）
  const fontCheck = spawnSync(
    process.execPath,
    [path.join(HERE, "check-fonts.mjs"), "--site", dir],
    { cwd: PROJECT, encoding: "utf8", timeout: 120000 }
  );
  if (fontCheck.status !== 0) {
    console.error((fontCheck.stderr || fontCheck.stdout || "✗ 字体检查失败").trim());
    process.exit(1);
  }
  const fontLine = String(fontCheck.stdout || "").trim();
  if (fontLine) console.log(fontLine);
  // 页面行内兜底跟词表漂移了：给一行提示 + 修法，不拦发布
  try {
    const sf = spawnSync(process.execPath, ["tools/sync-fallback.mjs", "--check"], { cwd: PROJECT, encoding: "utf8", timeout: 30000 });
    const line = String(sf.stdout || "").split("\n")[0];
    if (sf.status !== 0 && /漂移/.test(line)) {
      console.log("⚠ 页面兜底与词表不一致（不拦部署）：" + line + "，跑 node tools/sync-fallback.mjs --write 修。");
    }
  } catch {}
  // 数字基线不拦发布，但别让它静默漂着：多数提示是分词/空格造成的假警报，看一眼再 --accept
  try {
    const cp = spawnSync(process.execPath, ["tools/check-copy.mjs"], {
      cwd: PROJECT,
      encoding: "utf8",
      timeout: 30000,
    });
    const out = String((cp.stdout || "") + (cp.stderr || "")).trim();
    if (cp.status !== 0) {
      console.log("⚠ 数字基线有差异（不拦部署）：" + out.split("\n")[0]);
      console.log("  确认是正常改动后跑 node tools/check-copy.mjs --accept 接受。");
    }
  } catch {}
  ok("check 通过：版本一致 / 链接完整 / JS 语法 / CSS 配平 / 文案无残留" + (orphans.length ? "（孤儿资源 " + orphans.length + " 个已提示）" : ""));
}


/* ------------------------------------------------------------------ */
/* 发布                                                                */
/* ------------------------------------------------------------------ */
// 组员上传的东西只存在于发布仓库：源目录里 uploads/ 只是占位，每次发布都要保住。
const KEEP = ["uploads", "files/preview/up"];

function snapshotMtimes(dir) {
  const map = new Map();
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) {
        if (!["node_modules", ".git", "uploads"].includes(e.name)) walk(p);
      } else if (!["index.json"].includes(e.name) || !p.includes("/uploads/")) {
        map.set(path.relative(dir, p), fs.statSync(p).mtimeMs);
      }
    }
  })(dir);
  return map;
}

// 发布期间源码被别的会话改动 → 直接中止，避免把半截改动发上线/挂到别人的提交里
function concurrentChangeProblem(before, after) {
  const changed = [];
  for (const [rel, ms] of after) if (before.get(rel) !== ms) changed.push(rel);
  for (const rel of before.keys()) if (!after.has(rel)) changed.push(rel + "（删除）");
  if (!changed.length) return null;
  return (
    "发布期间源码被改动（可能另一个会话在同一棵树上工作）：\n  - " +
    changed.slice(0, 8).join("\n  - ") +
    (changed.length > 8 ? "\n  ...共 " + changed.length + " 个文件" : "") +
    "\n  等对方停下、确认改动归属后重新发布（这次没有换树，线上原样）。"
  );
}

function recentChangeSummary(dir, minutes = 15) {
  const cutoff = Date.now() - minutes * 60 * 1000;
  const recent = [];
  for (const [rel, ms] of snapshotMtimes(dir)) if (ms > cutoff && /.(html|css|js|json|md)$/.test(rel)) recent.push(rel);
  if (!recent.length) return null;
  return "注意：本次将带上 " + recent.length + " 个最近 " + minutes + " 分钟内改动过的文件（若不是你改的，先确认为什么）：\n  - " +
    recent.slice(0, 8).join("\n  - ") + (recent.length > 8 ? "\n  ... 共 " + recent.length + " 个" : "");
}

function copyTree(version) {
  // 不再「先删光再全量拷」：先在旁边把整棵树搭好，搭成了才换位。
  // 中途断掉（盘满、被杀、上传目录读不了）时，发布树还是完整的上一个版本。
  const beforeMtimes = snapshotMtimes(SOURCE);
  const recentNote = recentChangeSummary(SOURCE);
  if (recentNote) console.log("  " + recentNote.replace(/\n/g, "\n  "));
  materializeTree({
    source: SOURCE,
    dest: PUBLISH,
    filter: (src) => {
      const rel = path.relative(SOURCE, src).split(path.sep).join("/");
      if (rel === "_partials" || rel.startsWith("_partials/")) return false; // 页脚模板只服务构建，不上线
      return rel === "" || !isLocalOnly(rel);
    },
    // 新树里补齐只有发布树才有的东西（此时旧树还没被换掉，读得到）
    prepare: (stage) => {
      for (const rel of KEEP) {
        const from = path.join(PUBLISH, rel);
        if (!fs.existsSync(from)) continue;
        const to = path.join(stage, rel);
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.cpSync(from, to, { recursive: true });
      }
      fs.mkdirSync(path.join(stage, "uploads/raw"), { recursive: true });
      if (!fs.existsSync(path.join(stage, "uploads/index.json"))) {
        fs.writeFileSync(path.join(stage, "uploads/index.json"), '{\n "items": []\n}\n');
      }
      // 工具与文档跟着走，让部署仓库自带检查能力（CI / hook 都要用）
      // 运行期产物（截图基线、部署日志、锁、进度缓存）不跟着走：它们是本机的，不是仓库的
      const SKIP_TOOL = [".shots-baseline", ".deploy.log", ".deploy.lock", ".progress-seen.json"];
      fs.cpSync(path.join(PROJECT, "tools"), path.join(stage, "tools"), {
        recursive: true,
        filter: (src) => {
          const base = path.basename(src);
          return !SKIP_TOOL.includes(base);
        }
      });
      // 上传通道的 Worker 源码跟着仓库走（部署 Cloudflare 时从这里读）
      if (fs.existsSync(path.join(PROJECT, "worker"))) {
        fs.cpSync(path.join(PROJECT, "worker"), path.join(stage, "worker"), {
          recursive: true,
          filter: (src) => !src.includes("node_modules")
        });
      }
      for (const doc of ["AGENTS.md", "CODING_STANDARDS.md"]) {
        const f = path.join(PROJECT, doc);
        if (fs.existsSync(f)) fs.copyFileSync(f, path.join(stage, doc));
      }
      // 版本号只盖在这份副本上：源码从此不被发布动作反写。
      stampVersion(stage, version);
      // 副本再校一次——这才是要上线的东西，版本必须唯一且等于本次发布号。
      // 校验不过就抛错，materializeTree 会清掉暂存目录、不换位，线上原样不动。
      const problems = validate(stage, { project: PROJECT, requireVersion: version });
      if (problems.length) {
        throw new Error("部署副本校验失败（" + problems.length + " 项）：\n  - " + problems.join("\n  - "));
      }
    },
    // 换位之后才能做：这两个都会写进新树的目录里
    afterSwap: () => {
      writeCi();
      installHook();
    }
  });
  const race = concurrentChangeProblem(beforeMtimes, snapshotMtimes(SOURCE));
  if (race) throw new Error(race);
}

function writeCi() {
  const dir = path.join(PUBLISH, ".github", "workflows");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, "check.yml"),
    [
      "name: site-check",
      "on: [push, pull_request]",
      "jobs:",
      "  check:",
      "    runs-on: ubuntu-latest",
      "    steps:",
      "      - uses: actions/checkout@v4",
      "      - uses: actions/setup-node@v4",
      "        with: { node-version: 20 }",
      "      - run: node tools/ce.mjs check"
    ].join("\n") + "\n"
  );
  // 上传的 PPTX/DOCX 自动转 PDF + 逐页图，卡片就能翻页看
  fs.writeFileSync(
    path.join(dir, "convert.yml"),
    [
      "name: convert-uploads",
      "on:",
      "  push:",
      "    paths:",
      '      - "uploads/raw/**"',
      "  workflow_dispatch:",
      "permissions:",
      "  contents: write",
      "concurrency:",
      "  group: convert-uploads",
      "  cancel-in-progress: false",
      "jobs:",
      "  convert:",
      "    runs-on: ubuntu-latest",
      "    steps:",
      "      - uses: actions/checkout@v4",
      "      - name: 装 LibreOffice 和 PDF 工具",
      "        run: |",
      "          sudo apt-get update -qq",
      "          sudo apt-get install -y -qq --no-install-recommends libreoffice-impress libreoffice-writer poppler-utils",
      "      - name: 转换",
      "        run: node tools/convert.mjs",
      "      - name: 提交结果",
      "        run: |",
      '          git config user.name "ce-bot"',
      '          git config user.email "bot@users.noreply.github.com"',
      "          git add -A uploads/index.json",
      "          if [ -d files/preview/up ]; then git add -A files/preview/up; fi",
      "          git diff --cached --quiet || git commit -m 'chore: 自动转换上传文件'",
      "          for i in 1 2 3; do",
      "            git pull --rebase --autostash origin main || true",
      "            git push && break || sleep 8",
      "          done"
    ].join("\n") + "\n"
  );

  fs.writeFileSync(
    path.join(dir, "probe-tools.yml"),
    [
      "name: probe-tools",
      "on: workflow_dispatch",
      "jobs:",
      "  probe:",
      "    runs-on: ubuntu-latest",
      "    steps:",
      "      - name: 看看构建机上有什么",
      "        run: |",
      "          (soffice --version || echo 'no-soffice') 2>&1",
      "          (ffmpeg -version | head -1 || echo 'no-ffmpeg') 2>&1",
      "          (convert -version | head -1 || echo 'no-imagemagick') 2>&1",
      "          (pdftoppm -v || echo 'no-poppler') 2>&1"
    ].join("\n") + "\n"
  );
}

function installHook() {
  const hooks = path.join(PUBLISH, ".git", "hooks");
  if (!fs.existsSync(hooks)) return;
  const hook = path.join(hooks, "pre-commit");
  fs.writeFileSync(
    hook,
    "#!/bin/sh\ncd \"$(git rev-parse --show-toplevel)\" || exit 1\nnode tools/ce.mjs check || exit 1\n"
  );
  fs.chmodSync(hook, 0o755);
}

// git 适配器：真跑 git，返回 {status, stdout, stderr}；不抛异常，交给发布器判断
function gitRun(args, opts = {}) {
  const r = spawnSync("git", args, {
    cwd: PUBLISH,
    encoding: "utf8",
    timeout: opts.timeout || 600000
  });
  return { status: r.status ?? 1, stdout: r.stdout || "", stderr: r.stderr || "" };
}

// 并发会话可能已经写好了编号更大的 CHANGELOG 条目：那个号不能再拿来用。
function deployVersion() {
  const build = readVersion(BUILD_FILE);
  const remote = remoteVersion();
  const next = Math.max(build, remote) + 1;
  // 对外版本号是每三个构建共用一个（0.8.1 覆盖三个构建），没法从条目反推出唯一构建号。
  // 这里只用它兜住并发会话：别人已经写了更新版本的条目时，别把号甩在后面。
  const top = changelogTopVersion();
  return Math.max(next, top > remote ? top : 0);
}

function changelogTopVersion() {
  // CHANGELOG 里是 0.x.y，换回构建号才能和远端发布计数比较：
  // 0.3.0 覆盖构建 1–68，之后每个版本号覆盖三个构建。
  try {
    const text = fs.readFileSync(path.join(PROJECT, "CHANGELOG.md"), "utf8");
    let best = 0;
    for (const m of text.matchAll(/^## (\d+)\.(\d+)\.(\d+) /gm)) {
      const idx = (Number(m[2]) - 3) * 10 + Number(m[3]);
      if (idx < 0) continue;
      const build = idx === 0 ? 68 : 69 + (idx - 1) * 3;
      if (build > best) best = build;
    }
    return best;
  } catch {
    return 0;
  }
}

// 多个会话/主机可能同时在发版：本机计数器推不出下一版，得看远端已经盖到几号。
function remoteVersion() {
  try {
    const f = gitRun(["fetch", "origin"], { timeout: 8000 });
    if (f.status !== 0) return 0;
    const shown = gitRun(["show", "origin/main:index.html"], { timeout: 5000 });
    if (shown.status !== 0) return 0;
    const hits = [...String(shown.stdout || "").matchAll(/\?v=(\d+)/g)].map((m) => Number(m[1]));
    return hits.length ? Math.max.apply(null, hits) : 0;
  } catch {
    return 0;
  }
}

function publish(message, version) {
  return publishTree(message, {
    git: gitRun,
    pause,
    fail,
    ok,
    log: console.log,
    onConflict: () => printConflictDetail({ git: gitRun }),
    // 部署仓库是从源目录生成的产物：远端变了就对齐远端、整棵重建，绝不 merge
    rebuild: () => {
      const rs = gitRun(["reset", "--hard", "origin/main"]);
      if (rs.status !== 0) throw new Error("reset 到远端失败：" + (rs.stderr || rs.stdout));
      copyTree(version);
      const add = gitRun(["add", "-A"]);
      if (add.status !== 0) throw new Error("git add 失败：" + (add.stderr || add.stdout));
      const c = gitRun(["commit", "-q", "-m", message]);
      if (c.status !== 0 && !/nothing to commit|no changes/i.test(String((c.stdout||"") + (c.stderr||"")))) {
        throw new Error("重建后提交失败：" + (c.stderr || c.stdout));
      }
    }
  });
}

// 线上有没有真的换成这一版（轮询逻辑在 lib/publish.mjs，这里只给 curl 适配器）
function checkLive(version, dir) {
  const page = fs.existsSync(path.join(dir, "index.html"))
    ? fs.readFileSync(path.join(dir, "index.html"), "utf8")
    : "";
  return waitForLive(version, {
    liveUrl: LIVE,
    page,
    http: (url) => {
      const r = spawnSync("curl", ["-4", "-sS", "-H", "Cache-Control: no-cache", url, "--max-time", "20"], { encoding: "utf8" });
      return { status: r.status ?? 1, body: r.stdout || "" };
    },
    pause,
    ok,
    log: console.log,
    err: console.error
  });
}

/* ------------------------------------------------------------------ */
/* 截图                                                                */
/* ------------------------------------------------------------------ */
async function shoot(args = []) {
  const wantBaseline = args.includes("--baseline");
  const wantDiff = args.includes("--diff");
  let chromium;
  const candidates = [
    "playwright",
    "/root/workspace/ce-tools/node_modules/playwright/index.mjs",
    "/root/workspace/ce-tools/node_modules/playwright/index.js"
  ];
  for (const spec of candidates) {
    try {
      ({ chromium } = await import(spec));
      break;
    } catch {}
  }
  if (!chromium) {
    console.log("· 没装 playwright，跳过截图。装一次就有：cd /root/workspace/ce-tools && npm i playwright && npx playwright install chromium");
    return;
  }
  const out = "/tmp/ce-shots";
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const version = readVersion(BUILD_FILE);
  for (const [label, w, h] of [["phone", 390, 844], ["desktop", 1440, 900]]) {
    // 减少动效：入场淡入会让同一页两次截图不一致，基线必须是可重复的
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const p of [
      "index.html",
      "paper-trail/index.html",
      "paper-trail/raw-records.html",
      "artifacts/index.html",
      "stages/our-climate.html",
      "stages/our-food.html",
      "stages/our-world.html",
      "team.html",
      "support.html",
      "feedback.html",
      "changelog.html"
    ]) {
      await page.goto(LOCAL + "/" + p + "?v=" + version, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      const file = out + "/" + label + "-" + p.replace(/\/index\.html$/, "").replace(/\.html$/, "").replace(/\//g, "-") + ".png";
      await page.screenshot({ path: file, fullPage: false });
      if (errors.length) console.log("  ! 控制台报错 " + p + "：" + errors.join(" | "));
    }
    await ctx.close();
  }
  await browser.close();
  ok("截图在 " + out);

  // 视觉回归：--baseline 建/更新基线，--diff 比对。页面变了就报错，
  // 交付时把图给人看，比口头说「我改好了」靠谱。
  const base = path.join(HERE, ".shots-baseline");
  const digest = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex").slice(0, 16);
  const files = fs.readdirSync(out).filter((f) => f.endsWith(".png")).sort();
  if (wantBaseline) {
    fs.rmSync(base, { recursive: true, force: true });
    fs.mkdirSync(base, { recursive: true });
    for (const f of files) fs.copyFileSync(path.join(out, f), path.join(base, f));
    ok("视觉基线已更新：" + files.length + " 张 → tools/.shots-baseline");
    return;
  }
  if (!wantDiff) return;
  if (!fs.existsSync(base) || !fs.readdirSync(base).length) {
    console.log("· 还没有视觉基线，先跑 node tools/ce.mjs shoot --baseline 建一份");
    return;
  }
  const changed = [];
  for (const f of files) {
    const b = path.join(base, f);
    if (!fs.existsSync(b)) changed.push(f + "（新增）");
    else if (digest(b) !== digest(path.join(out, f))) changed.push(f);
  }
  if (changed.length) {
    console.error("✗ 页面有 " + changed.length + " 处视觉变化（新图 " + out + "，基线 " + base + "）：");
    for (const c of changed) console.error("  - " + c);
    process.exit(1);
  }
  ok("视觉无变化：" + files.length + " 张与基线一致");
}

// 一条命令看清「现在是谁在动这个仓库」：版本、锁、并行会话、发布副本状态。
// 跨会话协作时开场先跑一次，省得 curl 线上 + 翻 tag + ps 三件事各查一遍。
async function status() {
  const buildNo = readVersion(BUILD_FILE);
  const changelog = path.join(PROJECT, "CHANGELOG.md");
  const text = fs.existsSync(changelog) ? fs.readFileSync(changelog, "utf8") : "";
  const top = (text.match(/^## v(\d+)/m) || [])[1] || "?";
  const lock = lockStatus(HERE);
  const git = (args) => {
    try {
      return spawnSync("git", ["-C", PUBLISH, ...args], { encoding: "utf8" }).stdout.trim();
    } catch {
      return "";
    }
  };
  const head = git(["log", "--oneline", "-1"]) || "（发布副本不可用）";
  const tags = git(["tag", "-l"]).split("\n").filter((t) => /^v\d+$/.test(t));
  const latestTag = tags.sort((a, b) => Number(b.slice(1)) - Number(a.slice(1)))[0] || "（无）";
  let procs = [];
  try {
    const ps = spawnSync("ps", ["-eo", "pid=,etime=,args="], { encoding: "utf8" }).stdout || "";
    procs = ps
      .split("\n")
      .filter((l) => /ce\.mjs|sync-fallback|i18n-set|apply-manifest/.test(l))
      .filter((l) => !/ce\.mjs status/.test(l))
      .map((l) => l.trim())
      .slice(0, 5);
  } catch {
    /* 没有 ps 就算了 */
  }
  console.log("构建号        v" + buildNo);
  console.log("CHANGELOG 顶  v" + top);
  if (top !== "?" && top !== String(buildNo) && top !== String(buildNo + 1)) {
    console.log("              ↑ 和构建号差得有点多，可能有会话改了号没部署，先看下文的和锁");
  }
  console.log("已发布 tag    " + latestTag);
  console.log("发布副本 HEAD " + head);
  console.log(
    "并发锁        " + (lock ? "被 PID " + lock.pid + " 占着（" + (lock.alive ? "活着" : "已死") + "，" + Math.round(lock.ageMs / 60000) + " 分钟）" : "空闲")
  );
  if (procs.length) console.log("在跑的相关进程：\n" + procs.map((p) => "  " + p).join("\n"));
  console.log("\n有锁或别的会话在跑时，不要同时改同一个仓库。");
}

// 看一个页面的真实渲染状态：标题、当前 tab、高亮块位置、眉标文本。
// 无 JS 时的顶栏高亮就是靠这个验证的（--nojs 关脚本）。
async function probe(args) {
  const flags = args.filter((a) => a.startsWith("--"));
  const target = args.find((a) => !a.startsWith("--"));
  if (!target) fail("用法：node tools/ce.mjs probe <页面路径或网址> [--nojs]");
  let chromium;
  for (const spec of ["playwright", "/root/workspace/ce-tools/node_modules/playwright/index.mjs", "/root/workspace/ce-tools/node_modules/playwright/index.js"]) {
    try {
      ({ chromium } = await import(spec));
      break;
    } catch {
      /* 试下一个路径 */
    }
  }
  if (!chromium) fail("没找到 playwright：先装一份（ce-tools 或项目里都行）");
  const nojs = flags.includes("--nojs");
  const url = /^https?:/.test(target) ? target : "file://" + (target.startsWith("/") ? target : path.join(SOURCE, target));
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: !nojs });
    const page = await ctx.newPage();
    try {
      await page.goto(url, { waitUntil: "load" });
    } catch (e) {
      fail("打不开 " + url + "：" + String(e.message).split("\n")[0] + "（确认页面路径或本地服务有没有起）");
    }
    await page.waitForTimeout(nojs ? 250 : 900);
    const info = await page.evaluate(() => {
      const ind = document.querySelector(".nav-indicator");
      const wrap = document.querySelector("[data-nav-tabs]");
      const tabs = [...document.querySelectorAll(".nav-tab")];
      const cur = tabs.findIndex((t) => t.getAttribute("aria-current") === "page");
      const r = ind ? ind.getBoundingClientRect() : null;
      const label = (sel) => {
        const el = document.querySelector(sel);
        return el ? el.textContent.trim() : null;
      };
      return {
        title: document.title,
        lang: document.documentElement.lang,
        active: wrap ? wrap.dataset.active : null,
        ariaCurrent: cur,
        indicatorX: r ? Math.round(r.left) : null,
        indicatorOpacity: ind ? getComputedStyle(ind).opacity : null,
        eyebrow: label(".eyebrow"),
        kicker: label(".kicker"),
      };
    });
    console.log(JSON.stringify({ url, js: !nojs, ...info }, null, 2));
  } finally {
    await browser.close();
  }
}

/* ------------------------------------------------------------------ */
/* 动词分派                                                            */
/* ------------------------------------------------------------------ */
const [verb, ...rest] = process.argv.slice(2);

if (verb === "build") {
  bootCheck();
  syncPartials();
  const dir = findTreeOrFail();
  const next = deployVersion();
  writeVersion(BUILD_FILE, next);
  ok("版本 → v" + next + "（源码不盖章，部署时只盖在副本上）");
  check(dir);
} else if (verb === "check") {
  bootCheck();
  // --fast：跳过全量测试，平时改东西用它，发版前再跑一次不带 --fast 的
  const fast = rest.includes("--fast");
  check(findTreeOrFail(), { tests: !fast });
  if (fast) console.log("（--fast：已跳过全量测试，发版前请再跑一次不带 --fast 的 check）");
} else if (verb === "tidy") {
  bootCheck();
  const dir = findTreeOrFail();
  // 只处理图片：脚本和样式可能被运行时或构建引用，check 的孤儿扫描也只认图片
  const orphans = orphanAssets(dir).filter((rel) => /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(rel));
  if (!orphans.length) {
    console.log("✓ 没有没人引用的图片");
  } else {
    let removed = 0;
    const skipped = [];
    for (const rel of orphans) {
      const abs = path.join(dir, rel);
      if (!/^assets\/img\//.test(rel) || !fs.existsSync(abs)) { skipped.push(rel); continue; }
      fs.unlinkSync(abs);
      console.log("已删 " + rel);
      removed++;
    }
    console.log("✓ 删掉 " + removed + " 个" + (skipped.length ? "，跳过 " + skipped.length + " 个（不在 assets/img/）：" + skipped.join("、") : ""));
  }
  // 死词只报告：删 key 会连带清空页面兜底，得人工看一眼再动
  const i18n = analyzeI18n(dir);
  if (i18n.dead.length) {
    console.log("\n还有 " + i18n.dead.length + " 条死词（词表里有、没人引用）：" + i18n.dead.join(", "));
    console.log("  先确认不是某页动态拼出来的键，再在 content.js 里删掉对应的行。");
  } else {
    console.log("✓ 没有死词");
  }
} else if (verb === "deploy") {
  startLog();
  acquireLock();
  bootCheck();
  syncPartials();
  const dir = findTreeOrFail();
  // 每次部署都换一个新的资源版本号：既保证浏览器不吃旧的 CSS/JS 缓存，
  // 也让下面「线上到底生效没」有一个唯一可比对的标记。
  // （以前只有 build 会盖章，deploy 只读计数器，两边一不同步就永远等不到。）
  const version = Math.max(deployVersion(), ...versionOf(dir).map(Number).filter((n) => n > 0));

  // —— 四道硬门槛：全过才往下走；失败时计数器没推进、副本没搭 ——
  const msg = rest.join(" ").trim();
  const badMsg = messageProblem(msg);
  if (badMsg) fail("部署说明不合格：" + badMsg);

  const dirty = spawnSync("git", ["status", "--porcelain"], { cwd: PUBLISH, encoding: "utf8" });
  const badDirty = dirtyProblem(dirty.status === 0 ? dirty.stdout : "");
  if (badDirty) fail(badDirty);

  runTests();

  const siteFp = siteFingerprint(SOURCE);
  if (readFingerprint(PROJECT) === siteFp) {
    ok("站点页面没变，豁免 changelog");
  } else {
    const changelogFile = path.join(PROJECT, "CHANGELOG.md");
    const logText = fs.existsSync(changelogFile) ? fs.readFileSync(changelogFile, "utf8") : "";
    const badLog = changelogProblem(logText, version);
    if (badLog) {
      const top = (logText.match(/^## (\d+\.\d+\.\d+) /m) || [])[1];
      const label = buildToSemver(version);
      const hint = top && top !== label
        ? "\n  你写的是 " + top + "，本版应为 " + label + "：node tools/ce.mjs changelog --renumber " + top
        : "\n  先写条目：node tools/ce.mjs changelog --next 看版本号";
      fail(badLog + hint);
    }
    ok("CHANGELOG.md 有 " + buildToSemver(version) + " 条目");
  }

  writeVersion(BUILD_FILE, version);
  ok("版本 → v" + version + "（只在部署副本上盖章）");
  check(dir); // 源码先校一次：链接、语法、页脚同源这些跟版本号无关
  try {
    copyTree(version);
  } catch (e) {
    fail("部署副本没搭成，未换位、未推送：\n" + e.message);
  }
  publish(msg, version);
  writeFingerprint(PROJECT, siteFp);
  const live = checkLive(version, dir);
  // 每次成功发布打一个版本标签，将来回滚能直接找到那一版
  if (live) {
    const tag = "v" + version;
    const exists = String(spawnSync("git", ["tag", "-l", tag], { cwd: PUBLISH, encoding: "utf8" }).stdout || "").trim();
    if (!exists) {
      spawnSync("git", ["tag", "-a", tag, "-m", msg], { cwd: PUBLISH });
      const tp = spawnSync("git", ["push", "origin", tag], { cwd: PUBLISH, timeout: 300000 });
      if (tp.status === 0) ok("已打版本标签 " + tag);
      else console.log("标签推送失败（不影响发布）：" + String(tp.stderr || "").trim().slice(0, 200));
    }
  }
  // 同步到私有归档仓库（失败不影响站点发布）
  try {
    const r = spawnSync("node", [path.join(PROJECT, "tools", "sync-progress.mjs"), msg], {
      cwd: PROJECT, encoding: "utf8"
    });
    if (r.status === 0) ok("归档仓库已同步");
    else console.log("归档同步失败（不影响站点发布）：" + (r.stderr || r.stdout || ""));
  } catch (e) {
    console.log("归档同步跳过：" + e.message);
  }
  // 归档先写完，再退出失败码：进度不能因为线上还没刷出来就丢
  if (!live) fail("线上还没确认 v" + version + "，稍后手动核对，别当成功");
} else if (verb === "pending") {
  // 回答「我改的东西发了没」：按发布时的过滤规则比较源目录与副本，
  // 比较前把 ?v=NNN 归一化，所以不会把「只是版本号不同」当成改动。
  bootCheck();
  const src = findTreeOrFail();
  if (!fs.existsSync(PUBLISH)) fail("部署副本不存在：" + PUBLISH);
  const diff = diffTrees(src, PUBLISH, {
    include: (rel) => {
      const top = rel.split("/")[0];
      if (top === "_partials") return false;
      // 仓库首页 README 由另一条路径维护，发布不会刷新它，比了只会一直是假差异
      if (top === "README.md") return false;
      return !isLocalOnly(rel);
    },
    ignoreCopyOnly: (rel) => {
      const top = rel.split("/")[0];
      if (["tools", "worker", "uploads", ".git", ".github", "node_modules"].includes(top)) return true;
      if (rel === "AGENTS.md" || rel === "CODING_STANDARDS.md" || rel === "README.md") return true;
      return isLocalOnly(rel);
    }
  });
  const sum = summarize(diff);
  if (!sum) {
    ok("没有未发布改动：副本与源目录一致（忽略版本号差异）");
  } else {
    console.log("未发布改动 " + sum.total + " 个：");
    for (const line of sum.lines) console.log("  " + line);
    console.log("\n发：node tools/ce.mjs deploy \"说明\"");
  }
} else if (verb === "changelog") {
  // 并发会话共用一个计数器，经常撞号：这里负责看下一个版本号、把写好的条目改成正确编号。
  // 改号同样持锁；重复条目和乱序交给 lib/changelog.mjs 统一收拾。
  const file = path.join(PROJECT, "CHANGELOG.md");
  const flag = (rest[0] || "").trim();
  const next = deployVersion();
  if (!flag || flag === "--next") {
    ok("下一个版本：" + buildToSemver(next) + "（构建号 " + next + "）");
    process.exit(0);
  }
  if (flag !== "--renumber") fail("用法：node tools/ce.mjs changelog [--next | --renumber 0.6.5]");
  let from = String(rest[1] || "").trim().replace(/^v/, "");
  if (/^\d+$/.test(from)) from = buildToSemver(Number(from));
  if (!/^\d+\.\d+\.\d+$/.test(from)) fail("要改的版本号不对：给 --renumber 0.6.5 这种形式");
  const lock = lockAcquire(HERE, "改号");
  if (!lock.ok) fail(lock.message);
  try {
    if (from === buildToSemver(next)) {
      ok(from + " 已经是目标版本，不用改");
    } else {
      const text = fs.readFileSync(file, "utf8");
      const today = new Date().toISOString().slice(0, 10);
      fs.writeFileSync(file, renumberChangelog(text, from, next, today));
      ok(from + " 的条目已改为 " + buildToSemver(next) + " 并移到最前");
    }
  } catch (e) {
    lockRelease(HERE);
    fail(e.message);
  }
  lockRelease(HERE);
} else if (verb === "status") {
  await status();
} else if (verb === "probe") {
  await probe(rest);
} else if (verb === "shoot") {
  await shoot(rest);
} else {
  console.log(`用法：node tools/ce.mjs <build|check|deploy|status|probe|pending|changelog|shoot|tidy>`);
  process.exit(1);
}
