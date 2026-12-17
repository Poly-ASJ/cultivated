import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { validate } from "../lib/validators.mjs";
import { htmlFallbacks, isCopyLiteral, scriptLiterals } from "../lib/copy-rules.mjs";

const write = (p, s) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, s);
};

// 干净站点：导航/链接/资源齐，词表只有两条，页面里没有禁用句式
function fixture() {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), "ce-copy-"));
  const dir = path.join(project, "site");
  write(
    path.join(dir, "index.html"),
    [
      '<a href="./">Home</a>',
      '<a href="paper-trail">Paper trail</a>',
      '<a href="artifacts">Artifacts</a>',
      '<a class="about-link" href="team">About us</a>',
      '<link rel="stylesheet" href="assets/style.css">',
      '<script src="assets/app.js"></script>',
    ].join("\n")
  );
  for (const p of ["paper-trail.html", "artifacts.html", "team.html"]) {
    write(path.join(dir, p), '<link rel="stylesheet" href="assets/style.css">');
  }
  write(path.join(dir, "assets", "style.css"), "body { color: #333; }\n");
  write(path.join(dir, "assets", "app.js"), "export const a = 1;\n");
  write(
    path.join(dir, "assets", "content.js"),
    "window.CE_CONTENT = " +
      JSON.stringify({
        k0001: { zh: "团队整理了一份清单。", en: "The team made a checklist." },
        k0002: { zh: "团队做了很多。", en: "The team did a lot." },
      }) +
      ";\n"
  );
  return { project, dir, cleanup: () => fs.rmSync(project, { recursive: true, force: true }) };
}

const copyProblem = (problems) => problems.find((p) => p.startsWith("copyRules："));
const addFallback = (f, html) => {
  const p = path.join(f.dir, "index.html");
  fs.appendFileSync(p, "\n" + html + "\n");
};

test("词表里的禁用句式硬拦", (t) => {
  const f = fixture();
  t.after(() => f.cleanup());
  write(
    path.join(f.dir, "assets", "content.js"),
    'window.CE_CONTENT = {"k0001":{"zh":"这不是问题而是机会。","en":"It is a chance."}};\n'
  );
  const p = copyProblem(validate(f.dir, { project: f.project }));
  assert.ok(p, "copyRules 应该拦住词表违规");
  assert.match(p, /1 处禁用句式/);
  assert.match(p, /zh-对比 k0001\.zh/);
});

test("HTML 兜底里的禁用句式硬拦，并带文件行号与键", (t) => {
  const f = fixture();
  t.after(() => f.cleanup());
  addFallback(f, '<p data-i18n="k0002">我们做了很多。</p>');
  const p = copyProblem(validate(f.dir, { project: f.project }));
  assert.ok(p, "copyRules 应该拦住兜底违规");
  assert.match(p, /index\.html:\d+ k0002 zh-第一人称/);
});

test("兜底与词表不一致只警告，不拦 check", (t) => {
  const f = fixture();
  t.after(() => f.cleanup());
  addFallback(f, '<p data-i18n="k0002">The team did a great deal.</p>');
  const warns = [];
  const orig = console.warn;
  console.warn = (...args) => warns.push(args.join(" "));
  let problems;
  try {
    problems = validate(f.dir, { project: f.project });
  } finally {
    console.warn = orig;
  }
  assert.equal(copyProblem(problems), undefined, "漂移不该硬拦");
  assert.ok(
    warns.some((w) => w.includes("与词表不一致") && w.includes("k0002")),
    "应该打出漂移警告：" + warns.join(" | ")
  );
});

test("豁免专名（About us / 关于我们）照旧放行", (t) => {
  const f = fixture();
  t.after(() => f.cleanup());
  write(
    path.join(f.dir, "assets", "content.js"),
    'window.CE_CONTENT = {"k0001":{"zh":"关于我们","en":"About us"}};\n'
  );
  addFallback(f, '<h2 data-i18n="k0001">关于我们</h2>');
  assert.equal(copyProblem(validate(f.dir, { project: f.project })), undefined);
});

test("脚本内嵌文案违规硬拦", (t) => {
  const f = fixture();
  t.after(() => f.cleanup());
  write(path.join(f.dir, "assets", "session.js"), 'var s = "Posted — thank you.";\n');
  const p = copyProblem(validate(f.dir, { project: f.project }));
  assert.ok(p, "copyRules 应该拦住脚本里的文案");
  assert.match(p, /assets\/session\.js:1 en-破折号/);
});

test("脚本注释、文件名、占位符号不算文案", (t) => {
  const f = fixture();
  t.after(() => f.cleanup());
  write(
    path.join(f.dir, "assets", "session.js"),
    [
      "// 编辑 — 这里只是注释…",
      'var dash = "—";',
      'var ell = "…";',
      'var href = "story-our-climate.html";',
      "export { dash, ell, href };",
    ].join("\n")
  );
  assert.equal(copyProblem(validate(f.dir, { project: f.project })), undefined);
});

test("htmlFallbacks 剥标签并给出正确行号", () => {
  const html = ['<div>', '  <p data-i18n="k0002">团队 <b>很</b> 努力。</p>', "</div>"].join("\n");
  assert.deepEqual(htmlFallbacks(html), [{ key: "k0002", line: 2, text: "团队 很 努力。" }]);
});

test("scriptLiterals 剥注释、保留行号", () => {
  const lits = scriptLiterals('// hi — there\nvar a = "我们走了";\n/* x */ var b = "—";\n');
  assert.deepEqual(lits.map((l) => l.text), ["我们走了", "—"]);
  assert.deepEqual(lits.map((l) => l.line), [2, 3]);
});

test("isCopyLiteral：文案留、路径/标识符/纯符号去", () => {
  assert.equal(isCopyLiteral("Posted — thank you."), true);
  assert.equal(isCopyLiteral("正在发送…"), true);
  assert.equal(isCopyLiteral("story-our-climate.html"), false);
  assert.equal(isCopyLiteral("paper-trail#g2"), false);
  assert.equal(isCopyLiteral("stages/our-climate/full-story#deliver"), false);
  assert.equal(isCopyLiteral("artifacts?phase=world"), false);
  assert.equal(isCopyLiteral("assets/content.js"), false);
  assert.equal(isCopyLiteral("admin.view"), false);
  assert.equal(isCopyLiteral("—"), false);
  assert.equal(isCopyLiteral("…"), false);
});
