import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = [path.resolve(HERE, "../../site"), path.resolve(HERE, "../..")].find((p) =>
  fs.existsSync(path.join(p, "index.html"))
);
assert.ok(SITE, "找不到站点目录");

const SHARED_SRC = fs.readFileSync(path.join(SITE, "assets", "shared.js"), "utf8");
const CONTENT_SRC = fs.readFileSync(path.join(SITE, "assets", "content.js"), "utf8");
const DATA_SRC = fs.readFileSync(path.join(SITE, "assets", "data.js"), "utf8");
const APP_SRC = fs.readFileSync(path.join(SITE, "assets", "app.js"), "utf8");

function loadContent() {
  const s = { window: {} };
  vm.createContext(s);
  vm.runInContext(CONTENT_SRC, s);
  return s.window.CE_CONTENT;
}

function makeFakeElement(id = "") {
  const attrs = id ? { id } : {};
  const handlers = {};
  const cls = new Set();
  const el = {
    id,
    dataset: {},
    style: {},
    textContent: "",
    _html: "",
    parentNode: {
      querySelector: () => null,
      insertBefore() {}
    },
    nextSibling: null,
    classList: {
      toggle(name, force) {
        if (force === undefined) {
          if (cls.has(name)) { cls.delete(name); return false; }
          cls.add(name); return true;
        }
        if (force) cls.add(name); else cls.delete(name);
        return !!force;
      },
      contains: (n) => cls.has(n)
    },
    set innerHTML(v) { this._html = String(v); },
    get innerHTML() { return this._html; },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
    setAttribute(k, v) { attrs[k] = String(v); },
    addEventListener(ev, fn) { (handlers[ev] ||= []).push(fn); },
    dispatch(ev) { (handlers[ev] || []).forEach((fn) => fn({ preventDefault() {} })); },
    appendChild() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    getBoundingClientRect: () => ({ height: 0, width: 0, top: 0 })
  };
  return el;
}

function runAppInSandbox(initialLang, staticAltKeys) {
  const mounts = {
    "bike-grid": makeFakeElement("bike-grid"),
    "bike-note": makeFakeElement("bike-note"),
    "steps-block": makeFakeElement("steps-block"),
    "evidence-files": makeFakeElement("evidence-files")
  };
  const langToggle = makeFakeElement();
  const staticImgs = staticAltKeys.map((k) => {
    const el = makeFakeElement();
    el.setAttribute("data-i18n-alt", k);
    return el;
  });
  const docHandlers = {};
  let storedLang = initialLang;
  const documentElement = {
    lang: initialLang,
    setAttribute() {},
    classList: { toggle() {}, add() {}, remove() {} }
  };
  const document = {
    documentElement,
    readyState: "loading",
    body: makeFakeElement("body"),
    getElementById: (id) => mounts[id] || null,
    querySelector: (sel) => (sel === "[data-lang-toggle]" ? langToggle : null),
    querySelectorAll(sel) {
      if (sel === "[data-i18n-alt]") return staticImgs;
      if (sel === "[data-lang-toggle]") return [langToggle];
      return [];
    },
    createElement: () => makeFakeElement(),
    addEventListener(ev, fn) { (docHandlers[ev] ||= []).push(fn); },
    dispatchEvent() {}
  };
  const sandbox = {
    document,
    location: { href: "http://127.0.0.1/paper-trail/", pathname: "/paper-trail/", search: "", hash: "" },
    localStorage: {
      getItem: (k) => (k === "ce-lang" ? storedLang : null),
      setItem: (k, v) => { if (k === "ce-lang") storedLang = v; }
    },
    matchMedia: () => ({ matches: false }),
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } },
    IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: () => 0,
    setTimeout: () => 0,
    clearTimeout: () => {},
    console,
    navigator: { userAgent: "node" }
  };
  sandbox.window = sandbox;
  sandbox.window.document = document;
  vm.createContext(sandbox);
  vm.runInContext(SHARED_SRC, sandbox);
  vm.runInContext(CONTENT_SRC, sandbox);
  vm.runInContext(DATA_SRC, sandbox);
  vm.runInContext(APP_SRC, sandbox);
  for (const fn of docHandlers.DOMContentLoaded || []) fn();
  return { mounts, staticImgs, toggleLang: () => langToggle.dispatch("click") };
}

function imgAlts(html) {
  return [...html.matchAll(/<img\b[^>]*\balt="([^"]*)"/g)].map((m) => m[1]);
}

test("Paper Trail 与 Raw records 静态页面无空 alt 且词表键有效", () => {
  const dict = loadContent();
  for (const rel of ["paper-trail/index.html", "paper-trail/raw-records.html"]) {
    const html = fs.readFileSync(path.join(SITE, rel), "utf8");
    const imgs = [...html.matchAll(/<img\b([^>]*)>/g)];
    assert.ok(imgs.length > 0, rel + " 应有静态图片");
    for (const m of imgs) {
      const attrs = m[1];
      const alt = attrs.match(/\balt="([^"]*)"/)?.[1];
      assert.ok(alt && alt.trim().length > 0, `${rel} 存在空 alt 图片：${m[0]}`);
      const key = attrs.match(/\bdata-i18n-alt="([^"]+)"/)?.[1];
      assert.ok(key && dict[key], `${rel} 图片缺少有效 data-i18n-alt：${m[0]}`);
    }
  }
});

test("动态生成的 60 张骑行图、4 张步数图与材料缩略图在中英文及切换后均带有效 alt", () => {
  const app = runAppInSandbox("en", ["k1653", "k1654", "k1655"]);

  const enBikes = imgAlts(app.mounts["bike-grid"].innerHTML);
  assert.equal(enBikes.length, 60);
  enBikes.forEach((alt, idx) => {
    assert.ok(alt.includes(String(idx + 1)), `EN bike #${idx + 1} alt 缺编号：${alt}`);
    assert.match(alt, /Bike ride/i);
  });

  const enSteps = imgAlts(app.mounts["steps-block"].innerHTML);
  assert.equal(enSteps.length, 4);
  assert.match(enSteps[0], /October.*daily average/i);
  assert.match(enSteps[1], /October.*goal calendar/i);
  assert.match(enSteps[2], /November.*daily average/i);
  assert.match(enSteps[3], /November.*goal calendar/i);

  const enEv = imgAlts(app.mounts["evidence-files"].innerHTML);
  assert.equal(enEv.length, 4);
  enEv.forEach((alt) => assert.ok(alt.trim().length > 0));

  // 切换到中文：已渲染图片 alt 跟随更新
  app.toggleLang();

  const zhBikes = imgAlts(app.mounts["bike-grid"].innerHTML);
  assert.equal(zhBikes.length, 60);
  zhBikes.forEach((alt, idx) => {
    assert.ok(alt.includes(String(idx + 1)), `ZH bike #${idx + 1} alt 缺编号：${alt}`);
    assert.match(alt, /骑行/);
  });

  const zhSteps = imgAlts(app.mounts["steps-block"].innerHTML);
  assert.equal(zhSteps.length, 4);
  assert.match(zhSteps[0], /10 月.*日均/);
  assert.match(zhSteps[1], /10 月.*达成日历/);
  assert.match(zhSteps[2], /11 月.*日均/);
  assert.match(zhSteps[3], /11 月.*达成日历/);

  assert.equal(app.staticImgs[0].getAttribute("alt"), "账单原始记录缩略图");
  assert.equal(app.staticImgs[1].getAttribute("alt"), "骑行订单原始记录缩略图");
  assert.equal(app.staticImgs[2].getAttribute("alt"), "打卡与步数原始记录缩略图");
});
