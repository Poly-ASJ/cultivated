/* CultivatED · 前端公共小工具（全站只有这一份）
 *
 * 收进来的三样，之前都是各文件自己抄一份、且实现完全一致：
 *   esc(v)    HTML 转义。以前 7 份，其中 story-timeline.js 那份不转义单引号——
 *             往属性里插值时会被截断，等于留了个注入口子。
 *   auth()    读 window.CE.auth，两处后台页面各一份。
 *   when(iso) 把日期写成 2026.11.29 的样子，两处各一份。
 *
 * 没有收 t()：前端的取词有四种语义——查 window.CE.i18n、查 CE_CONTENT 词库、
 * 查 DICT、按 {zh,en} 对象取，各自的兜底顺序不同，合成一个会改掉部分页面的取词结果。
 * 那四份留在各自文件里，改文案时要看清是哪一种。
 *
 * 引入方式：<script src="assets/shared.js"></script> 放在其它脚本之前。
 */
(function () {
  "use strict";

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function auth() {
    return window.CE && window.CE.auth;
  }

  function when(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return d.getFullYear() + "." + String(d.getMonth() + 1).padStart(2, "0") + "." + String(d.getDate()).padStart(2, "0");
  }

  window.CE = window.CE || {};
  window.CE.esc = esc;
  window.CE.auth = auth;
  window.CE.when = when;

  // 老脚本直接调 esc(...) / auth() / when(...)，保留同名全局，免得改一堆调用点
  window.esc = esc;
  window.auth = auth;
  window.when = when;

  /* 词库应用器：给不引入 app.js 的页面（admin / preview）用。
   * app.js 自己也会做一遍，两边写入同样的值，重复执行无副作用。 */
  function applyContentI18n() {
    var C = window.CE_CONTENT || {};
    if (!C || !document.querySelector) return;
    var lang = "en";
    try {
      var saved = localStorage.getItem("ce-lang") || document.documentElement.lang || "en";
      lang = String(saved).indexOf("zh") === 0 ? "zh" : "en";
    } catch (e) {}
    var get = function (k) { var v = C[k]; return v ? (v[lang] || v.en || "") : ""; };
    var all = function (sel) { return document.querySelectorAll(sel); };
    all("[data-i18n]").forEach(function (el) {
      var v = get(el.getAttribute("data-i18n"));
      if (v) el.textContent = v;
    });
    all("[data-i18n-title]").forEach(function (el) {
      var v = get(el.getAttribute("data-i18n-title"));
      if (v) document.title = v;
    });
    all("[data-i18n-tip]").forEach(function (el) {
      var v = get(el.getAttribute("data-i18n-tip"));
      if (v) el.setAttribute("aria-label", v);
    });
    document.documentElement.setAttribute("data-i18n-ready", "");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyContentI18n);
  } else {
    applyContentI18n();
  }
  window.CE_APPLY_I18N = applyContentI18n;

})();

/* 语言按钮状态同步与图片加载失败占位（第二轮动效） */
(function () {
  function syncLangState() {
    var lang = localStorage.getItem("ce-lang") || document.documentElement.lang || "en";
    var tag = String(lang).slice(0, 2) === "zh" ? "zh" : "en";
    Array.prototype.forEach.call(document.querySelectorAll("[data-lang-toggle]"), function (b) {
      if (b.getAttribute("data-lang-state") !== tag) b.setAttribute("data-lang-state", tag);
    });
  }
  function boot() {
    syncLangState();
    document.addEventListener("click", function (e) {
      if (e.target && e.target.closest && e.target.closest("[data-lang-toggle]")) {
        setTimeout(syncLangState, 80);
      }
    }, true);
  }
  /* 图片加载失败：留一块可辨认的占位，而不是一片空白 */
  document.addEventListener("error", function (e) {
    var t = e.target;
    if (t && t.tagName === "IMG" && !t.classList.contains("is-broken")) t.classList.add("is-broken");
  }, true);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
