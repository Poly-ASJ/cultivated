/* CultivatED — site behaviour
 * 语言切换 + 从 data.js 渲染列表 + 滚动入场动画。没有依赖，双击 index.html 也能跑。
 */
(function () {
  "use strict";

  /* 首帧语言闸门（style.css）的兜底：app.js 一解析就先挂个定时器，
   * 后面换文就算抛错、或者 DOMContentLoaded 没等到，1.5 秒后文字也会放出来。
   * 正常路径是 applyStatic() 换完文立刻 openI18nGate()，轮不到这里。 */
  try {
    setTimeout(function () {
      document.documentElement.setAttribute("data-i18n-ready", "");
    }, 1500);
  } catch (e) {}

  var D = window.CE_DATA || {};
  var lang = "zh";

  /* ---------------- language ---------------- */
  var saved = "en";
  try { saved = localStorage.getItem("ce-lang") || "en"; } catch (e) {}
  var lang = saved === "zh" ? "zh" : "en";

  var C = window.CE_CONTENT || {};
  function t(v) {
    if (v && typeof v === "object") return v[lang] || v.zh || v.en || "";
    if (typeof v === "string" && Object.prototype.hasOwnProperty.call(C, v)) return C[v][lang] || C[v].en || "";
    return v == null ? "" : v;
  }
  function c(k, attr) {
    var v = C[k];
    return v ? (v[attr || lang] || v.en || "") : "";
  }

  var STATUS = {
    done: "k0083",
    wip: "k0022",
    todo: "k1204"
  };

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }
  var ASSET_V = (function () {
  // 动态拼出来的图片地址带当前构建号，避免写死旧号后浏览器一直用缓存。
  // app.js 自己就是从 assets/app.js?v=<构建号> 加载的，从脚本地址里取。
  try {
    var src = (document.currentScript && document.currentScript.src) || "";
    var m = /[?&]v=(\d+)/.exec(src);
    return m ? "?v=" + m[1] : "";
  } catch (e) {
    return "";
  }
})();

  /* 打开 style.css 里的首帧语言闸门（html:not([data-i18n-ready]) [data-i18n]）。
   * 换文做完才放行；用 finally，某个词条取不到也不能让文字一直藏着。 */
  function openI18nGate() {
    document.documentElement.setAttribute("data-i18n-ready", "");
  }

  function applyStatic() {
    try {
      document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
      document.documentElement.setAttribute("data-lang", lang);
      document.querySelectorAll("[data-i18n]").forEach(function (el) {
        var v = c(el.getAttribute("data-i18n"));
        if (v) el.textContent = v;
      });
      document.querySelectorAll("[data-i18n-title]").forEach(function (el) {
        var v = c(el.getAttribute("data-i18n-title"));
        if (v) document.title = v;
      });
      // 图片替代文字与图标按钮的无障碍标签：默认英文写在 HTML 里，中文读者靠这里换回
      document.querySelectorAll("[data-i18n-alt]").forEach(function (el) {
        var v = c(el.getAttribute("data-i18n-alt"));
        if (v) el.setAttribute("alt", v);
      });
      document.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
        var v = c(el.getAttribute("data-i18n-aria"));
        if (v) el.setAttribute("aria-label", v);
      });
      document.querySelectorAll("[data-i18n-tip]").forEach(function (el) {
        var v = c(el.getAttribute("data-i18n-tip"));
        if (v) {
          el.setAttribute("aria-label", v);
          el.setAttribute("title", v);
        }
      });
      var btn = document.querySelector("[data-lang-toggle]");
      if (btn) {
        // 图标按钮：只切状态，不写文字，避免把 svg 冲掉
        btn.classList.toggle("on", lang === "en");
        btn.setAttribute("aria-pressed", lang === "en" ? "true" : "false");
        var label = lang === "en" ? "切换到中文 / Switch to Chinese" : "切换到英文 / Switch to English";
        btn.setAttribute("aria-label", label);
        btn.setAttribute("title", label);
      }
    } finally {
      openI18nGate();
    }
  }

  var langVTSeq = 0;
  function setLang(next) {
    if (next === lang) return;
    lang = next;
    try {
      localStorage.setItem("ce-lang", lang);
    } catch (e) {}

    var update = function () {
      applyStatic();
      renderAll();
      document.dispatchEvent(new CustomEvent("ce:langchange", { detail: { lang: lang } }));
      if (window.CE_MOTION && window.CE_MOTION.rescan) window.CE_MOTION.rescan();
    };
    var reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce && typeof document.startViewTransition === "function") {
      var seq = ++langVTSeq;
      document.documentElement.classList.add("lang-vt");
      var vt;
      try {
        vt = document.startViewTransition(update);
      } catch (e) { vt = null; }
      if (!vt) { update(); return; }
      var done = function () {
        if (seq === langVTSeq) document.documentElement.classList.remove("lang-vt");
      };
      vt.finished.then(done, done);
    } else {
      update();
      if (!reduce) {
        var main = document.querySelector("main");
        if (main && main.animate) main.animate(
          [{ opacity: 0.55 }, { opacity: 1 }],
          { duration: 160, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
        );
      }
    }
  }

  /* ---------------- renderers ---------------- */
  function mount(id) {
    return document.getElementById(id);
  }

  function renderStats() {
    var el = mount("stats");
    if (!el || !D.stats) return;
    el.innerHTML = D.stats
      .map(function (s) {
        return (
          '<div class="stat"><b' + (s.tone ? ' class="' + esc(s.tone) + '"' : "") + (s.static ? ' data-static="true"' : "") + ">" + esc(s.value) + "</b><span>" + esc(t(s.label)) + "</span></div>"
        );
      })
      .join("");
  }


  function renderEvidenceFiles() {
    var el = mount("evidence-files");
    if (!el || !D.evidenceFiles) return;
    el.innerHTML = D.evidenceFiles
      .map(function (f, i) {
        var thumb = f.dir + "/thumb.jpg" + ASSET_V;
        return (
          '<a class="ev-card reveal" href="preview?ev=' + i + '">' +
          '<span class="ev-id">' + esc(f.id) + "</span>" +
          '<div class="ev-thumb"><img src="' + esc(thumb) + '" alt="" loading="lazy" decoding="async"></div>' +
          '<div class="ev-body"><b>' + esc(t(f.title)) + "</b>" +
          '<span class="ev-span">' + esc(t(f.span)) + "</span>" +
          '<p>' + esc(t(f.note)) + "</p></div></a>"
        );
      })
      .join("");
  }



  function renderBike() {
    var el = mount("bike-grid");
    if (!el || !D.bikeRecords) return;
    var B = D.bikeRecords, html = "";
    for (var i = 1; i <= B.count; i++) {
      var n = pad2(i);
      html +=
        '<a class="bike-cell reveal" href="preview?bike=1&n=' + (i - 1) + '" title="' + esc("#" + i) + '">' +
        '<img src="' + esc(B.thumb) + "/t" + n + '.jpg' + ASSET_V + '" alt="" loading="lazy" decoding="async">' +
        '<span class="bike-no">' + i + "</span></a>";
    }
    el.innerHTML = html;
    if (el._heightAnim) {
      el._heightAnim.cancel();
      el._heightAnim = null;
      el.style.overflow = "";
      el.style.contentVisibility = "";
    }
    // 60 张平铺太长（手机上 1.2 万像素），先给前 12 张，其余点开再看
    if (B.count > 12) {
      var open = el.dataset.expanded === "1";
      el.classList.toggle("is-collapsed", !open);
      var oldMore = el.parentNode.querySelector(".bike-more");
      if (oldMore) oldMore.remove();
      var more = document.createElement("button");
      more.type = "button";
      more.className = "bike-more";
      more.setAttribute("aria-controls", "bike-grid");
      more.setAttribute("aria-expanded", open ? "true" : "false");
      var label = function () {
        return open
          ? (lang === "zh" ? "收起" : "Collapse")
          : (lang === "zh" ? "展开全部 " + B.count + " 次" : "Show all " + B.count + " rides");
      };
      var ICON = '<svg class="bike-more-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg>';
      more.innerHTML = ICON;
      more.classList.toggle("is-open", open);
      more.setAttribute("aria-label", label());
      more.title = label();
      more.addEventListener("click", function () {
        var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (el._heightAnim) {
          el._heightAnim.cancel(); el._heightAnim = null; el.style.overflow = "";
        }
        el.style.contentVisibility = "visible";
        var from = el.getBoundingClientRect().height;
        open = !open;
        el.dataset.expanded = open ? "1" : "0";
        el.classList.toggle("is-collapsed", !open);
        more.setAttribute("aria-expanded", open ? "true" : "false");
        more.classList.toggle("is-open", open);
        more.setAttribute("aria-label", label());
        more.title = label();
        if (reduce || !el.animate) {
          if (open && window.CE_MOTION && window.CE_MOTION.rescan) window.CE_MOTION.rescan();
          el.style.contentVisibility = "";
          return;
        }
        el.style.overflow = "hidden";
        var to = el.scrollHeight;
        var anim = el.animate(
          [{ height: from + "px" }, { height: to + "px" }],
          { duration: 240, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
        );
        el._heightAnim = anim;
        anim.finished.then(function () {
          if (el._heightAnim !== anim) return;
          el.style.overflow = "";
          el.style.contentVisibility = "";
          el._heightAnim = null;
        }, function () {});
        if (open && window.CE_MOTION && window.CE_MOTION.rescan) window.CE_MOTION.rescan();
      });
      el.parentNode.insertBefore(more, el.nextSibling);
    }
    var note = mount("bike-note");
    if (note) note.textContent = t(B.note);
  }

  function renderSteps() {
    var el = mount("steps-block");
    if (!el || !D.stepsInfo) return;
    var S = D.stepsInfo;
    var head = '<div class="steps-head"><span class="steps-target">' +
      (lang === "zh" ? "目标 " : "Goal ") + esc(t(S.target)) + "</span></div>";
    var cards = S.months
      .map(function (m) {
        return (
          '<div class="steps-card reveal">' +
          '<span class="steps-month">' + esc(t(m.label)) + "</span>" +
          '<b class="steps-avg">' + esc(m.avg) + '<i>' + (lang === "zh" ? " 步/天" : " steps/day") + "</i></b>" +
          '<span class="steps-total">' + (lang === "zh" ? "共走 " : "total ") + esc(m.total) + (lang === "zh" ? " 步" : " steps") + "</span>" +
          '<span class="steps-met">' + esc(t(m.met)) + "</span>" +
          '<div class="steps-shots">' +
          '<a href="' + esc(m.img) + '" target="_blank" rel="noopener"><img src="' + esc(m.img) + '" alt="" loading="lazy" decoding="async" data-label="' + esc(lang === "zh" ? "日均" : "daily average") + '"></a>' +
          '<a href="' + esc(m.cal) + '" target="_blank" rel="noopener"><img src="' + esc(m.cal) + '" alt="" loading="lazy" decoding="async" data-label="' + esc(lang === "zh" ? "达成日历" : "goal calendar") + '"></a>' +
          "</div></div>"
        );
      })
      .join("");
    el.innerHTML = head + '<div class="steps-grid">' + cards + "</div>" +
      '<p class="steps-note">' + esc(t(S.note)) + "</p>";
  }

  function renderTeam() {
    var el = mount("team");
    if (!el || !D.team) return;
    el.innerHTML = D.team
      .map(function (m) {
        var pill = m.status
          ? '<span class="pill ' + esc(m.status) + '">' + esc(t(STATUS[m.status] || STATUS.todo)) + "</span>"
          : "";
        var doing = m.doing ? '<em class="doing">' + esc(t(m.doing)) + "</em>" : "";
        return (
          '<div class="member reveal"><b>' + esc(m.name) + "</b><span>" + esc(t(m.role)) +
          "</span><i>" + esc(m.tag) + "</i>" + pill + doing + "</div>"
        );
      })
      .join("");
  }

  function renderPhases() {
    var el = mount("phases");
    if (!el || !D.phases) return;
    el.innerHTML = D.phases
      .map(function (p) {
        return (
          '<div class="phase reveal"><div class="when">' + esc(p.when) +
          "<small>" + esc(t(p.whenSub)) + "</small></div>" +
          '<div><h3>' + esc(t(p.title)) + "</h3><p>" + esc(t(p.body)) + "</p></div></div>"
        );
      })
      .join("");
  }

  var T = {
    preview: "k1205",
    open: "k1206",
    image: "k1207",
    reader: "k1208"
  };



  /* 从浏览器后退缓存恢复时，上一页残留的筛选状态会原样回来；
     统一退回「全部」，别让人以为作品只剩一件 */
  var filterRestoreBound = false;
  function bindFilterRestore() {
    if (filterRestoreBound || typeof window.addEventListener !== "function") return;
    filterRestoreBound = true;
    window.addEventListener("pageshow", function (e) {
      if (!e || !e.persisted) return;
      var g = document.getElementById("works");
      if (!g || !g.dataset.filterKey) return;
      delete g.dataset.filterKey;
      var bar = g.parentNode.querySelector(".works-filter");
      if (bar) {
        bar.querySelectorAll(".chip").forEach(function (b) {
          var on = b.getAttribute("data-key") === "";
          b.classList.toggle("on", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
      }
      g.querySelectorAll(".card").forEach(function (c) { c.style.display = ""; });
    });
  }

  /* 按提交人筛选：上传条目加入后也要补出新按钮 */
  function addFilter(grid, items) {
    bindFilterRestore();
    var people = [];
    items.forEach(function (it) { if (it.by && people.indexOf(it.by) < 0) people.push(it.by); });
    if (!people.length) return;
    /* 只要还有作品没标提交人，按人筛选就必然把它们整批藏掉，
       看起来像「作品没了」；这种情况宁可不给筛选条 */
    var unowned = items.filter(function (it) { return !it.by; }).length;
    if (unowned) {
      var gone = grid.parentNode.querySelector(".works-filter");
      if (gone) gone.parentNode.removeChild(gone);
      delete grid.dataset.filterKey;
      return;
    }
    var names = [{ key: "", label: "k1209" }].concat(
      people.map(function (n) { return { key: n, label: { zh: n, en: n } }; })
    );
    var activeKey = grid.dataset.filterKey || "";
    if (!names.some(function (o) { return o.key === activeKey; })) activeKey = "";
    grid.dataset.filterKey = activeKey;

    var bar = grid.parentNode.querySelector(".works-filter");
    if (bar) {
      bar.setAttribute("aria-label", lang === "zh" ? "按提交人筛选" : "Filter by contributor");
      bar.innerHTML = names.map(function (o) {
        var on = o.key === activeKey;
        return '<button type="button" class="chip' + (on ? " on" : "") + '" data-key="' + esc(o.key) + '" aria-pressed="' + (on ? "true" : "false") + '">' + esc(t(o.label)) + "</button>";
      }).join("");
      return;
    }
    grid.dataset.filtered = "1";

    bar = document.createElement("div");
    bar.className = "works-filter";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", lang === "zh" ? "按提交人筛选" : "Filter by contributor");
    bar.innerHTML = names.map(function (o) {
      var on = o.key === activeKey;
      return '<button type="button" class="chip' + (on ? " on" : "") + '" data-key="' + esc(o.key) + '" aria-pressed="' + (on ? "true" : "false") + '">' + esc(t(o.label)) + "</button>";
    }).join("");

    var apply = function (key) {
      grid.querySelectorAll(".card").forEach(function (c) {
        c.style.display = !key || c.getAttribute("data-by") === key ? "" : "none";
      });
    };
    var filterVTSeq = 0;
    bar.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-key]");
      if (!btn || btn.classList.contains("on")) return;
      bar.querySelectorAll(".chip").forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      var key = btn.getAttribute("data-key");
      grid.dataset.filterKey = key;
      var reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce || typeof document.startViewTransition !== "function") {
        apply(key);
        return;
      }
      var seq = ++filterVTSeq;
      var cards = Array.prototype.slice.call(grid.querySelectorAll(".card"));
      cards.forEach(function (c, i) { c.style.viewTransitionName = "work-card-" + i; });
      var vt = null;
      try { vt = document.startViewTransition(function () { apply(key); }); } catch (e) { vt = null; }
      if (!vt) { apply(key); cards.forEach(function (c) { c.style.viewTransitionName = ""; }); return; }
      var done = function () {
        if (seq === filterVTSeq) cards.forEach(function (c) { c.style.viewTransitionName = ""; });
      };
      vt.finished.then(done, done);
    });
    grid.parentNode.insertBefore(bar, grid);
    apply(grid.dataset.filterKey || "");
  }

  /* 上传条目 → 作品卡。字段对齐 cardHtml 的期望，避免两套渲染 */
  function uploadToWork(it) {
    var files = it.files && it.files.length
      ? it.files
      : (it.url ? [{ url: it.url, ext: it.ext, kind: it.kind, size: it.size }] : []);
    var first = files[0] || {};
    var kindOf = it.kind || first.kind;
    var label = {
      image: "k1207",
      pdf: "PDF",
      video: "k1211",
      deck: "PPTX", doc: "DOCX", sheet: "XLSX", slides: "KEY",
      archive: "k1212"
    }[kindOf] || "FILE";
    var badge = typeof label === "string" ? label : null;
    var day = String(it.at || "").slice(0, 10);
    return {
      title: { zh: it.title, en: it.title },
      desc: { zh: it.desc || "", en: it.desc || "" },
      status: "done",
      badge: badge,
      date: { zh: day.replace(/-/g, "."), en: day },
      href: first.url || it.url,
      order: -1,
      upId: it.id,
      by: it.by,
      preview: it.preview && it.preview.src
        ? { kind: "pdf", src: it.preview.src, fallback: it.preview.fallback }
        : null,
      cover: it.cover || (kindOf === "image" ? first.url || "" : ""),
      downloads: files.map(function (f) {
        return { href: f.url, label: { zh: (f.ext || "文件").toUpperCase(), en: (f.ext || "file").toUpperCase() } };
      })
    };
  }

  /* 站长撤下的作品：名单在后端，页面只负责过滤 */
  var removedWorks = new Set();

  function loadRemoved() {
    /* 本站只部署在 GitHub Pages，没有 /api/ 后端——这个请求注定失败，
       还要等一次网络往返，拖慢首屏。直接返回空名单，不碰网络。 */
    return Promise.resolve(false);
    var auth = window.CE && window.CE.auth;
    var base = auth ? auth.api : "";
    return fetch(base + "/api/site-works", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && Array.isArray(data.removed)) {
          removedWorks = new Set(data.removed);
          return true;
        }
        return false;
      })
      .catch(function () { return false; });
  }

  /* 作品 slug：评论按它归档，issue 仓库也按它命名，所以必须稳定且只含 a-z0-9- */
  function slugOf(w, i) {
    if (w.slug) return w.slug;
    if (w.upId) {
      var tail = String(w.upId).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);
      return tail.length >= 2 ? "up-" + tail : "up-" + i;
    }
    return "w-" + i;
  }

  function cardHtml(w, i) {
    var corner = "";
    if (w.preview && w.preview.kind === "pdf" && w.preview.fallback) {
      var cc = w.preview.fallback.count;
      corner = '<span class="corner">' + (t(w.corner) || ((w.order === 0 ? "EN · " : "ZH · ") + cc + "p")) + "</span>";
    }
    var cover = w.cover
      ? '<div class="cover"><img src="' + esc(w.cover) + '" alt="" loading="lazy" decoding="async">' + corner + "</div>"
      : '<div class="cover">' + esc(w.badge || "CE") + "</div>";
    var tag = '<span class="pill ' + esc(w.status) + '">' + esc(t(STATUS[w.status] || STATUS.todo)) + "</span>";
    var meta = [w.badge, w.by, t(w.date)].filter(Boolean).map(esc).join(" · ");
    var acts = "";
    if (w.preview) {
      acts += '<span class="act go">' + esc(t(T.preview)) + " →</span>";
    } else if (w.href) {
      acts += '<span class="act go">' + esc(t(T.open)) + " →</span>";
    }
    if (w.preview && w.preview.kind === "pdf") {
      acts += '<a class="act ev" href="paper-trail#raw">' + esc(t("k0534")) + "</a>";
    }
    if (w.downloads) {
      acts += w.downloads
        .map(function (d) {
          return '<a class="act dl" href="' + esc(d.href) + '" download>' + esc(t(d.label)) + "</a>";
        })
        .join("");
    }
    var slug = slugOf(w, i);
    var inner =
      cover +
      '<div class="body"><div class="foot">' + tag + "<span>" + meta + "</span></div>" +
      '<h3 title="' + esc(t(w.title)) + '">' + esc(t(w.title)) + "</h3><p>" + esc(t(w.desc)) + "</p>" +
      (acts ? '<div class="acts">' + acts + "</div>" : "") +
      '<div class="work-review" data-slug="' + esc(slug) + '" data-title="' + esc(t(w.title)) + '"></div>' +
      '<div class="work-like" data-slug="' + esc(slug) + '"><button class="like-btn" type="button" aria-pressed="false" data-i18n-aria="k1622">' +
        '<svg class="like-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 10v10H4V10z"/><path d="M7 10l4.4-6.8c1.1-.1 1.9.7 1.9 1.8v3h4.1c1.3 0 2.2 1.2 1.9 2.4l-1.3 5.6c-.2.9-1 1.6-1.9 1.6H7"/></svg>' +
        '<span class="like-n"></span></button></div>' +
      "</div>";
    var hit = "";
    if (w.preview) {
      // 用稳定 key 寻址；?w=<下标> 会在合并上传作品后整体漂移（见 catalogue.js）
      var target = window.CE && window.CE.catalogue ? window.CE.catalogue.resolveUrl(w, i) : "preview?w=" + i;
      hit = '<a class="card-hit" href="' + esc(target) + '" aria-label="' + esc(t(T.preview)) + '"></a>';
    } else if (w.href) {
      hit = '<a class="card-hit" href="' + esc(w.href) + '" aria-label="' + esc(t(T.open)) + '"></a>';
    }
    var byAttr = w.by ? ' data-by="' + esc(w.by) + '"' : "";
    var phaseAttr = ' data-phase="' + esc(phaseOf(w)) + '"';
    return '<div class="card reveal" data-slug="' + esc(slug) + '"' + byAttr + phaseAttr + ">" + hit + inner + "</div>";
  }

  function renderWorks() {
    var el = mount("works");
    if (!el || !D.works) return;
    var limit = parseInt(el.getAttribute("data-limit") || "0", 10);
    var phaseOnly = el.getAttribute("data-phase-only") || "";

    function paint() {
      var list = D.works
        .map(function (w, i) { return { w: w, i: i }; })
        // 站长撤下的内容不进页面（名单来自 /api/site-works）
        .filter(function (o) { return !removedWorks.has(slugOf(o.w, o.i)); })
        .filter(function (o) { return !phaseOnly || phaseOf(o.w) === phaseOnly; });
      list.sort(function (a, b) {
        var ao = typeof a.w.order === "number" ? a.w.order : 99;
        var bo = typeof b.w.order === "number" ? b.w.order : 99;
        return ao === bo ? a.i - b.i : ao - bo;
      });
      if (limit > 0) list = list.slice(0, limit);
      el.innerHTML = list.map(function (o) { return cardHtml(o.w, o.i); }).join("");
      var emptyNote = el.parentNode.querySelector(".works-empty");
      if (emptyNote) emptyNote.hidden = list.length > 0;
      addFilter(el, phaseOnly ? list.map(function (o) { return o.w; }) : D.works);
      if (el.dataset.filterKey) {
        var filterKey = el.dataset.filterKey;
        el.querySelectorAll(".card").forEach(function (c) {
          c.style.display = !filterKey || c.getAttribute("data-by") === filterKey ? "" : "none";
        });
      }
      markCardForTransition(el);
      observeReveals();
      // 评论条要在每次重绘后重新挂载（筛选、动态上传都会重排）
      el.dispatchEvent(new CustomEvent("ce:works-painted", { bubbles: true }));
    }

    paint();

    // 组员上传的：只有作品库整页才掺，首页只留 3 件固定作品
    if (limit > 0) return;
    fetch("uploads/index.json", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        var items = ((data && data.items) || []).filter(function (it) { return !it.hidden; });
        if (!items.length || el.dataset.uploadsDone) return;
        el.dataset.uploadsDone = "1";
        // 编进 D.works：阅读器按下标取内容，动态插卡片会点错
        D.works = items.map(uploadToWork).concat(D.works);
        paint();
      })
      .catch(function () {});
  }

  /* 点开作品时，把被点的那张封面命名成共享元素，
     阅读器里对应的那一页用同名，浏览器就会让它自己飞过去 */
  function markCardForTransition(grid) {
    if (grid.getAttribute("data-vt")) return;
    grid.setAttribute("data-vt", "1");
    grid.addEventListener("click", function (ev) {
      if (!window.CSS || !CSS.supports || !CSS.supports("view-transition-name", "x")) return;
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      var link = ev.target.closest && ev.target.closest("a");
      if (!link) return;
      var wcard = link.closest(".work-card, .mx-card");
      if (wcard) {
        var head = wcard.querySelector("h3, h2");
        if (head) head.style.viewTransitionName = "ce-title";
      }
      var a = ev.target.closest('a[href^="preview"]');
      if (!a) return;
      var card = a.closest(".card");
      var img = card && card.querySelector(".cover img");
      if (!img) return;
      img.style.viewTransitionName = "detail-cover";
    });
  }

  /* 账本数据变了，就把更新过的行闪一下：只闪一次，下次访问不再闪 */
  function markFreshRows(host, data) {
    try {
      if (!host || !data || !data.length) return;
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      var KEY = "ce-ledger-sig";
      var sig = JSON.stringify(data).slice(0, 20000);
      var prev = localStorage.getItem(KEY);
      localStorage.setItem(KEY, sig);
      if (!prev || prev === sig) return;
      var prevRows = [];
      try { prevRows = JSON.parse(prev); } catch (e) {}
      var seen = {};
      prevRows.forEach(function (r) { seen[r.name + "|" + r.amount] = 1; });
      Array.prototype.forEach.call(host.querySelectorAll(".row"), function (el, i) {
        var r = data[i];
        if (!r || seen[r.name + "|" + r.amount]) return;
        el.classList.add("is-fresh");
        setTimeout(function () { el.classList.remove("is-fresh"); }, 900);
      });
    } catch (e) {}
  }

  function transportRow(r) {
    return (
      '<div class="row"><span class="name">' + esc(t(r.name)) + "</span>" +
      '<span class="meta">' + esc(r.count) + " " + (lang === "zh" ? "笔" : "rows") + " · " + esc(t(r.date)) + "</span>" +
      '<span class="amt">' + esc(r.amount) + "</span>" +
      (r.delta ? '<span class="delta ' + (r.dir === "up" ? "is-up" : "is-down") + '">' + esc(r.delta) + "</span>" : "") +
      "</div>"
    );
  }

  function renderTransport() {
    var rows = mount("transport-rows");
    if (rows && D.transport) {
      rows.innerHTML = D.transport.rows.map(transportRow).join("");
      markFreshRows(rows, D.transport.rows);
      var aside = mount("transport-aside");
      if (aside) {
        aside.innerHTML = D.transport.aside.map(transportRow).join("");
      }
      var sum = mount("transport-sum");
      if (sum && D.transport.sum) {
        var S = D.transport.sum;
        sum.className = "transport-sum";
        sum.innerHTML =
          '<span class="sum-k">' + esc(t(S.label)) + "</span>" +
          '<span class="amt">' + esc(S.amount) + "</span>" +
          '<span class="delta ' + (S.dir === "up" ? "is-up" : "is-down") + '">' + esc(S.delta) + "</span>";
      }
      var total = mount("transport-total");
      if (total) {
        total.innerHTML =
          "<b>" + esc(D.transport.total) + "</b><span>" + esc(t(D.transport.totalNote)) + "</span>";
      }
      var cmp = mount("compare");
      if (cmp) {
        cmp.innerHTML = D.transport.compare
          .map(function (c) {
            return (
              '<div class="stat"><b' + (c.tone ? ' class="' + esc(c.tone) + '"' : "") + (c.static ? ' data-static="true"' : "") + ">" + esc(c.value) + "</b><span>" + esc(t(c.label)) + "</span></div>"
            );
          })
          .join("");
      }
    }
  }

  function renderEvidence() {
    var el = mount("evidence-rows");
    if (!el || !D.evidence) return;
    el.innerHTML = D.evidence
      .map(function (e) {
        return (
          '<div class="row"><span class="name">' + esc(t(e.item)) + "</span>" +
          '<span class="meta">' + esc(t(e.note)) + "</span>" +
          '<span class="pill ' + esc(e.status) + '">' + esc(t(STATUS[e.status] || STATUS.todo)) + "</span></div>"
        );
      })
      .join("");
  }


  function renderMissions() {
    var el = mount("missions");
    if (!el || !D.missions) return;
    el.innerHTML = D.missions
      .map(function (m) {
        var st = m.status || "todo";
        return (
          '<article class="mission reveal">' +
            '<div class="mission-top">' +
              '<span class="code">' + esc(m.code) + "</span>" +
              "<h4>" + esc(t(m.title)) + "</h4>" +
              '<span class="pill ' + esc(st) + '">' + esc(t(STATUS[st] || STATUS.todo)) + "</span>" +
            "</div>" +
            '<p class="what">' + esc(t(m.what)) + "</p>" +
            '<p class="gap">' + esc(t(m.gap)) + "</p>" +
            '<p class="who">' + esc(m.who) + "</p>" +
          "</article>"
        );
      })
      .join("");
  }

  function renderAll() {
    renderStats();
    renderTeam();
    renderEvidenceFiles();
    renderSteps();
    renderBike();
    renderPhases();
    renderWorks();
  // 切语言后按新语言重绘卡片：此前只在首屏渲染时读文案，
  // 停在页面切中文时评论条会变而卡片标题仍是英文（混合语言）
  document.addEventListener("ce:langchange", function () { renderWorks(); });
  // 撤下名单异步到达后重绘一次；站长在后台页改动后也会调这个钩子
  loadRemoved().then(function (ok) { if (ok) renderWorks(); });
  window.CE = window.CE || {};
  window.CE.works = {
    reload: function () {
      return loadRemoved().then(function () { renderWorks(); });
    }
  };
    renderTransport();
    renderEvidence();
    renderMissions();
    observeReveals();
    mountMotion();
    prefetchIdle();
  }



  /* ---------------- 空闲预取（永不抛错：坏 URL/异常 API 直接跳过） ---------------- */
  function prefetchDocument(url) {
    try {
      var absolute = new URL(url, document.baseURI).href
      var links = document.querySelectorAll('link[rel="prefetch"]')
      for (var i = 0; i < links.length; i++) {
        if (links[i].href === absolute) return
      }
      var link = document.createElement("link")
      link.rel = "prefetch"
      link.as = "document"
      link.href = absolute
      document.head.appendChild(link)
    } catch (e) {}
  }
  function prefetchIdle() {
    try {
      var pages = ["paper-trail/index", "artifacts/index", "team", "feedback"]
      var run = function () {
        try {
          pages.forEach(function (url) {
            if (new URL(url, document.baseURI).pathname !== window.location.pathname) prefetchDocument(url)
          })
        } catch (e) {}
      }
      if ("requestIdleCallback" in window && typeof window.requestIdleCallback === "function") {
        try { window.requestIdleCallback(run, { timeout: 2500 }) } catch (e) { setTimeout(run, 1200) }
      }
      else setTimeout(run, 1200)
    } catch (e) {}
  }

  /* ---------------- motion ---------------- */
  function mountMotion() {
    document.querySelectorAll(".reveal").forEach(function (n) {
      var i = 0, prev = n.previousElementSibling;
      while (prev) { if (prev.classList.contains("reveal")) i++; prev = prev.previousElementSibling; }
      n.style.setProperty("--i", String(Math.min(i, 8)));
    });
    document.querySelectorAll(".chart").forEach(function (c) {
      c.querySelectorAll(".bar").forEach(function (b, i) { b.style.setProperty("--i", String(i)); });
      if (c.dataset.observed) return;
      c.dataset.observed = "1";
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (es) {
          es.forEach(function (e) { if (e.isIntersecting) { c.classList.add("in"); } });
        }, { threshold: 0.25 }).observe(c);
      } else {
        c.classList.add("in");
      }
    });

    var bar = document.querySelector(".scroll-progress");
    if (!bar) {
      bar = document.createElement("div");
      bar.className = "scroll-progress";
      bar.setAttribute("aria-hidden", "true");
      document.body.appendChild(bar);
    }

    var top = document.querySelector(".to-top");
    if (!top) {
      top = document.createElement("button");
      top.className = "to-top";
      top.type = "button";
      top.textContent = "↑";
      document.body.appendChild(top);
      top.addEventListener("click", function () {
        var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      });
    }
    top.setAttribute("aria-label", lang === "zh" ? "回到顶部" : "Back to top");
    top.title = top.getAttribute("aria-label");

    if (!document.body.dataset.topWatch) {
      document.body.dataset.topWatch = "1";
      var sentinel = document.createElement("div");
      sentinel.setAttribute("aria-hidden", "true");
      sentinel.style.cssText = "position:absolute;top:640px;left:0;width:1px;height:1px;pointer-events:none";
      document.body.appendChild(sentinel);
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (entries) {
          top.classList.toggle("on", !entries[0].isIntersecting && entries[0].boundingClientRect.top < 0);
        }, { threshold: 0 }).observe(sentinel);
      } else {
        top.classList.add("on");
      }
    }
  }

  /* ---------------- reveal on scroll ---------------- */
  /* 全站唯一一套 .reveal observer。motion.js 的 choreograph 会晚挂 .reveal，
     它通过 window.CE.observeReveals 回到这里登记，保证一个元素只 observe 一次。 */
  var io = null;
  var seen = null;

  /* 补漏（ticket 03）：任何滚动速度、任何跳转方式下都不让内容停在透明状态。
     revealPassed：已经滚过视口上方的直接显示（instant，不做过渡），不再等观察器。
     sweepReveals：再加上停在视口里却还没被观察器命中的（正常淡入）。
     滚动停下后的补漏只允许一个定时器，避免每滚一次叠一个。 */
  function revealPassed() {
    document.querySelectorAll(".reveal:not(.in)").forEach(function (n) {
      if (n.getBoundingClientRect().bottom > 0) return;
      n.classList.add("in", "instant");
      if (io) io.unobserve(n);
    });
  }

  /* 补漏不再由滚动触发（票 03）：observer 回调自己处理「掠过去了」的情况，
     这里只留一次性的整页补扫，给 hashchange / bfcache 恢复这类跳转兜底。 */
  function sweepReveals() {
    document.querySelectorAll(".reveal:not(.in)").forEach(function (n) {
      var r = n.getBoundingClientRect();
      if (r.bottom <= 0) {
        n.classList.add("in", "instant");
        if (io) io.unobserve(n);
      } else if (r.top < (window.innerHeight || document.documentElement.clientHeight) && r.bottom > 0) {
        n.classList.add("in");
        if (io) io.unobserve(n);
      }
    });
  }

  /* 打印 / 导出 PDF 不滚动，下方的块永远等不到进场，会印成空白：打印前全部直接显示 */
  function revealAll() {
    document.querySelectorAll(".reveal:not(.in)").forEach(function (n) {
      n.classList.add("in", "instant");
      if (io) io.unobserve(n);
    });
  }

  function observeReveals() {
    if (!("IntersectionObserver" in window)) {
      document.querySelectorAll(".reveal").forEach(function (n) {
        n.classList.add("in");
      });
      return;
    }
    if (!io) {
      io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (en) {
            if (en.isIntersecting) {
              en.target.classList.add("in");
              io.unobserve(en.target);
            } else if (en.boundingClientRect.bottom <= 0) {
              /* 票 03：快速滚动时块可能整块从视口上方掠过去，这一帧回调到的就是「已经在上方」。
                 直接补成瞬时显示，别让它停在透明态 —— 原来那条裸 scroll 补漏干的就是这件事，
                 现在由观察器自己在回调里收口，不再需要监听滚动。 */
              en.target.classList.add("in", "instant");
              io.unobserve(en.target);
            }
          });
        },
        /* threshold 0：任何一像素进入就算命中。高块（整段容器）不会因为「只露出一小截」而漏挂 */
        { rootMargin: "0px 0px -8% 0px", threshold: 0 }
      );
      seen = new WeakSet();
    }
    /* 登记前先补：已经滚过视口上方的元素，观察器永远等不到回调 */
    revealPassed();
    document.querySelectorAll(".reveal:not(.in)").forEach(function (n) {
      /* 重复调用（重绘 / 语言切换 / choreograph 二轮）不再重复 observe */
      if (seen.has(n)) return;
      seen.add(n);
      io.observe(n);
    });
  }

  /* ---------------- header: tabs + submit menu ---------------- */
  function setupHeader() {
    var tabsWrap = document.querySelector("[data-nav-tabs]")
    if (!tabsWrap) return
    var tabs = Array.prototype.slice.call(tabsWrap.querySelectorAll(".nav-tab"))
    var indicator = tabsWrap.querySelector(".nav-indicator")
    if (!tabs.length || !indicator) return

    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    var currentIndex = tabs.findIndex(function (tab) { return tab.getAttribute("aria-current") === "page" })
    var hasActive = currentIndex >= 0
    var activeIndex = hasActive ? currentIndex : 0
    var gesture = null
    var holdTimer = 0
    var suppressClick = false
    var tabStep = tabs[0].getBoundingClientRect().width
    var prefetched = false

    function measure() { tabStep = tabs[0].offsetWidth }
    function step() { return tabStep || tabs[0].getBoundingClientRect().width }
    function clamp(n, min, max) { return Math.min(max, Math.max(min, n)) }
    function setIndicator(index, animate, visible) {
      index = clamp(index, 0, tabs.length - 1)
      tabsWrap.dataset.active = String(index)
      indicator.style.opacity = visible === false ? "0" : "1"
      if (!animate || reduce) indicator.style.transition = "none"
      else indicator.style.transition = ""
      indicator.style.transform = "translate3d(" + (index * step()) + "px,0,0)"
      if (!animate || reduce) {
        void indicator.offsetWidth
        indicator.style.transition = ""
      }
    }
    function indexAt(clientX) {
      var best = 0
      var distance = Infinity
      tabs.forEach(function (tab, index) {
        var rect = tab.getBoundingClientRect()
        var next = Math.abs(clientX - (rect.left + rect.width / 2))
        if (next < distance) { best = index; distance = next }
      })
      return best
    }
    function prefetchTabs() {
      if (prefetched) return
      prefetched = true
      try {
        tabs.forEach(function (tab) {
          if (!tab.href || new URL(tab.href).pathname === window.location.pathname) return
          prefetchDocument(tab.href)
        })
      } catch (e) {}
    }
    function scheduleDragPaint() {
      if (!gesture || gesture.raf) return
      gesture.raf = window.requestAnimationFrame(function () {
        gesture.raf = 0
        if (!gesture || !gesture.dragging) return
        var raw = gesture.index + gesture.dx / step()
        var bounded = clamp(raw, 0, tabs.length - 1)
        indicator.style.transform = "translate3d(" + (bounded * step()) + "px,0,0)"
      })
    }

    setIndicator(activeIndex, false, hasActive)
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); setIndicator(activeIndex, false, hasActive) }).catch(function () {})
    tabs.forEach(function (tab) { tab.draggable = false })
    tabsWrap.addEventListener("dragstart", function (e) { e.preventDefault() })
    tabsWrap.addEventListener("selectstart", function (e) { e.preventDefault() })
    tabsWrap.addEventListener("contextmenu", function (e) { e.preventDefault() })
    tabsWrap.addEventListener("mouseenter", prefetchTabs)
    tabsWrap.addEventListener("focusin", prefetchTabs)
    if (window.requestIdleCallback) window.requestIdleCallback(prefetchTabs, { timeout: 1200 })
    else window.setTimeout(prefetchTabs, 600)

    function cancelHold() {
      if (holdTimer) window.clearTimeout(holdTimer)
      holdTimer = 0
    }
    function beginDrag(id) {
      if (!gesture || gesture.dragging) return
      gesture.dragging = true
      indicator.style.opacity = "1"
      tabsWrap.classList.add("is-dragging")
      if (gesture.source === "pointer") {
        try { tabsWrap.setPointerCapture(id) } catch (err) {}
      }
      scheduleDragPaint()
    }
    function startGesture(e, id, source, type) {
      if (gesture) return
      var tab = e.target.closest && e.target.closest(".nav-tab")
      var index = tab ? tabs.indexOf(tab) : indexAt(e.clientX)
      measure()
      prefetchTabs()
      gesture = { id: id, source: source, type: type, x: e.clientX, y: e.clientY, index: index, dx: 0, dy: 0, dragging: false, touch: type !== "mouse", raf: 0 }
      if (gesture.touch) holdTimer = window.setTimeout(function () { beginDrag(id) }, 180)
    }
    function moveGesture(e, id, source) {
      if (!gesture || gesture.id !== id || gesture.source !== source) return
      var dx = e.clientX - gesture.x
      var dy = e.clientY - gesture.y
      gesture.dx = dx
      gesture.dy = dy
      if (!gesture.dragging) {
        if (gesture.touch) {
          if (Math.abs(dy) > 9 && Math.abs(dy) > Math.abs(dx)) {
            cancelHold()
            gesture = null
            return
          }
          if (Math.abs(dx) > 12) {
            cancelHold()
            gesture = null
            return
          }
          return
        }
        if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) beginDrag(id)
        else return
      }
      e.preventDefault()
      scheduleDragPaint()
    }
    function finishGesture(id, source, cancelled) {
      cancelHold()
      if (!gesture || gesture.id !== id || gesture.source !== source) return
      var g = gesture
      gesture = null
      if (g.raf) window.cancelAnimationFrame(g.raf)
      tabsWrap.classList.remove("is-dragging")
      if (g.source === "pointer") {
        try { tabsWrap.releasePointerCapture(id) } catch (err) {}
      }
      if (!g.dragging || cancelled) {
        setIndicator(activeIndex, true, hasActive)
        return
      }
      suppressClick = true
      window.setTimeout(function () { suppressClick = false }, 350)
      var target = clamp(Math.round(g.index + g.dx / step()), 0, tabs.length - 1)
      var changed = target !== g.index
      setIndicator(target, false, hasActive || changed)
      if (changed) window.requestAnimationFrame(function () { window.location.href = tabs[target].href })
    }

    tabsWrap.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" || e.button !== 0 || !e.isPrimary) return
      startGesture(e, e.pointerId, "pointer", e.pointerType)
    })
    tabsWrap.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") moveGesture(e, e.pointerId, "pointer")
    })
    tabsWrap.addEventListener("pointerup", function (e) {
      if (e.pointerType !== "mouse") finishGesture(e.pointerId, "pointer", false)
    })
    tabsWrap.addEventListener("pointercancel", function (e) {
      if (e.pointerType !== "mouse") finishGesture(e.pointerId, "pointer", true)
    })
    document.addEventListener("pointerup", function (e) {
      if (e.pointerType !== "mouse") finishGesture(e.pointerId, "pointer", false)
    })
    document.addEventListener("pointercancel", function (e) {
      if (e.pointerType !== "mouse") finishGesture(e.pointerId, "pointer", true)
    })
    tabsWrap.addEventListener("click", function (e) {
      if (!suppressClick) return
      e.preventDefault()
      e.stopPropagation()
    }, true)
    tabsWrap.addEventListener("keydown", function (e) {
      var tab = e.target.closest(".nav-tab")
      if (!tab) return
      var index = tabs.indexOf(tab)
      var next = index
      if (e.key === "ArrowRight") next = Math.min(tabs.length - 1, index + 1)
      else if (e.key === "ArrowLeft") next = Math.max(0, index - 1)
      else if (e.key === "Home") next = 0
      else if (e.key === "End") next = tabs.length - 1
      else return
      e.preventDefault()
      tabs[next].focus()
      setIndicator(next, true)
    })
    tabs.forEach(function (tab, index) {
      tab.addEventListener("focus", function () { setIndicator(index, true, true) })
      tab.addEventListener("blur", function () { if (!gesture) setIndicator(activeIndex, true, hasActive) })
    })
    window.addEventListener("resize", function () { measure(); setIndicator(activeIndex, false, hasActive) })

    var submitWrap = document.querySelector("[data-submit-wrap]")
    var trigger = submitWrap && submitWrap.querySelector(".submit-trigger")
    var menu = submitWrap && submitWrap.querySelector(".submit-menu")
    if (!trigger || !menu) return
    function menuItems() { return Array.prototype.slice.call(menu.querySelectorAll(".submit-item")) }
    menu.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return
      e.preventDefault()
      var list = menuItems()
      if (!list.length) return
      var index = list.indexOf(document.activeElement)
      list[(index + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length].focus()
    })
    if (Object.hasOwn(HTMLElement.prototype, "popover")) {
      /* 原生 popover：Esc 与外部关闭由浏览器接管 */
      menu.setAttribute("popover", "auto")
      menu.removeAttribute("inert")
      menu.removeAttribute("aria-hidden")
      trigger.setAttribute("aria-expanded", "false")
      menu.addEventListener("toggle", function (e) {
        var open = e.newState === "open"
        trigger.setAttribute("aria-expanded", open ? "true" : "false")
        if (open) {
          var r = trigger.getBoundingClientRect()
          var w = Math.min(280, window.innerWidth - 24)
          menu.style.width = w + "px"
          menu.style.top = (r.bottom + 10) + "px"
          menu.style.left = Math.max(12, r.right - w) + "px"
          if (document.activeElement === trigger) {
            var first = menu.querySelector(".submit-item")
            if (first) first.focus()
          }
        }
      })
      menu.addEventListener("click", function (e) {
        if (e.target.closest(".submit-item") && typeof menu.hidePopover === "function") menu.hidePopover()
      })
    } else {
    var menuOpen = false
    function openMenu(focusFirst) {
      menuOpen = true
      menu.inert = false
      menu.setAttribute("aria-hidden", "false")
      menu.classList.add("is-open")
      trigger.setAttribute("aria-expanded", "true")
      if (focusFirst) window.requestAnimationFrame(function () { menu.querySelector(".submit-item").focus() })
    }
    function closeMenu(restoreFocus) {
      menuOpen = false
      menu.classList.remove("is-open")
      menu.setAttribute("aria-hidden", "true")
      trigger.setAttribute("aria-expanded", "false")
      menu.inert = true
      if (restoreFocus) trigger.focus()
    }
    trigger.addEventListener("click", function () { menuOpen ? closeMenu(false) : openMenu(false) })
    trigger.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menuOpen) {
        e.preventDefault()
        closeMenu(true)
      } else if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
        e.preventDefault()
        openMenu(true)
      }
    })
    menu.addEventListener("keydown", function (e) {
      var items = Array.prototype.slice.call(menu.querySelectorAll(".submit-item"))
      var index = items.indexOf(document.activeElement)
      if (e.key === "Escape") {
        e.preventDefault()
        closeMenu(true)
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault()
        var dir = e.key === "ArrowDown" ? 1 : -1
        items[(index + dir + items.length) % items.length].focus()
      } else if (e.key === "Tab") {
        closeMenu(false)
      }
    })
    menu.addEventListener("click", function (e) { if (e.target.closest(".submit-item")) closeMenu(false) })
    document.addEventListener("click", function (e) { if (menuOpen && !submitWrap.contains(e.target)) closeMenu(false) })
    }
  }

  /* ---------------- badge phases ---------------- */
  function phaseOf(w) { return (w && w.phase) || "climate"; }

  function currentPhaseId() {
    var ps = (D.badgePhases || []).filter(function (p) { return p.from; });
    var now = new Date();
    var stamp = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    var id = ps.length ? ps[0].id : "climate";
    ps.forEach(function (p) {
      if (parseInt(String(p.from).replace(/-/g, ""), 10) <= stamp) id = p.id;
    });
    return id;
  }

  function setupBadgePhases() {
    var hub = document.querySelector("[data-phase-hub]");
    if (!hub) return;
    var cards = Array.prototype.slice.call(hub.querySelectorAll(".phase-card[data-phase-id]"));
    if (!cards.length) return;
    var wanted = currentPhaseId();
    cards.forEach(function (c) {
      var on = c.getAttribute("data-phase-id") === wanted;
      c.classList.toggle("current", on);
      if (on) c.setAttribute("aria-current", "true"); else c.removeAttribute("aria-current");
    });
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    /* 加载时不自动滚：阶段页从 build 266 起各自独立，不再有 ?phase= 深链要跟随；
       只有页头「跳到当前阶段」按钮（data-jump-phase）会滚到当前卡。 */
    function scrollToCurrentCard() {
      var cur = hub.querySelector(".phase-card.current") ||
                hub.querySelector(".phase-card.is-current") ||
                hub.querySelector(".phase-card[data-phase-id]");
      if (!cur) return;
      /* 落点不依赖 CSS 侧 scroll-margin（那段归另一个 agent），直接按吸顶栏实测高度算 */
      var head = document.querySelector(".site-head");
      var headH = head ? head.offsetHeight : 0;
      var y = cur.getBoundingClientRect().top +
        (window.pageYOffset || document.documentElement.scrollTop || 0) - headH - 16;
      window.scrollTo({ top: Math.max(0, y), behavior: reduce ? "auto" : "smooth" });
    }
    /* 页头「跳到当前阶段」按钮由 HTML 侧加 data-jump-phase；用委托，按钮晚到也能绑上 */
    document.addEventListener("click", function (e) {
      var btn = e.target.closest && e.target.closest("[data-jump-phase]");
      if (!btn) return;
      e.preventDefault();
      scrollToCurrentCard();
    });
    function onPhaseControl(e) {
      var btn = e.target.closest && e.target.closest("[data-phase-step]");
      if (!btn) return;
      var cur = hub.querySelector(".phase-card.current");
      if (!cur) return;
      var next = cards[cards.indexOf(cur) + (parseInt(btn.getAttribute("data-phase-step"), 10) || 0)];
      if (!next || !next.getAttribute("href")) return;
      e.preventDefault();
      window.location.href = next.getAttribute("href");
    }
    hub.addEventListener("click", onPhaseControl);
    var phaseControls = document.querySelector(".phase-switch");
    if (phaseControls) phaseControls.addEventListener("click", onPhaseControl);
  }

  /* ---------------- boot ---------------- */
  document.addEventListener("DOMContentLoaded", function () {
    /* 对外暴露唯一那套进场 observer，供 motion.js 的 choreograph 补登记晚挂的 .reveal */
    window.CE = window.CE || {};
    /* 数据来源失败时给读者一句说明（票 04）：包住 fetch，/api/* 读不到就提示，恢复了自动消失 */
    if (!window.CE.dataNoteBound) {
      window.CE.dataNoteBound = true;
      var DATA_NOTE_KEY = "k1525";
      window.CE.dataNote = function () {
        if (document.querySelector("[data-ce-data-note]")) return;
        var note = document.createElement("p");
        note.className = "data-note";
        note.setAttribute("data-ce-data-note", "");
        note.setAttribute("role", "status");
        note.textContent = t(DATA_NOTE_KEY);
        /* 插在顶栏之后、正文最前面：插到 body 最前面会跑到 sticky 顶栏上方（实测踩过） */
        var head = document.querySelector(".site-head");
        if (head && head.parentElement) {
          head.parentElement.insertBefore(note, head.nextSibling);
        } else {
          var host = document.querySelector("main, .page, .wrap") || document.body;
          if (host) host.insertBefore(note, host.firstChild);
        }
      };
      var apiFetch = window.fetch;
      if (apiFetch) {
        /* 纯过滤/名单类接口：读不到不改变读者所见内容，失败不弹页首提示。
           /api/site-works 只是站长撤下的作品名单，本站又只部署在 GitHub Pages（没有 /api/ 后端），
           把它算进来会让每页页首常驻一条误报。 */
        var QUIET_API = /\/api\/site-works(?:\/|\?|$)/;
        window.fetch = function (input) {
          var url = typeof input === "string" ? input : (input && input.url) || "";
          var hit = url.indexOf("/api/") >= 0;
          var p = apiFetch.apply(this, arguments);
          if (!hit || QUIET_API.test(url)) return p;
          return p.then(function (res) {
            if (!res.ok) window.CE.dataNote();
            return res;
          }, function (err) {
            window.CE.dataNote();
            throw err;
          });
        };
      }
    }

    window.CE.observeReveals = observeReveals;
    window.CE.revealPassed = revealPassed;
    window.CE.sweepReveals = sweepReveals;
    window.CE.revealAll = revealAll;
    /* 补漏事件只挂一次：bfcache 恢复、锚点变化、标签页切回来都补一遍。
       滚动这条已经撤了（票 03）：进场由下面的 observer 回调收口，不再需要裸滚动监听。
       整段用 try 包住：补漏只是增强，环境不支持时绝不能把后面的初始化（含文案闸门放行）打断 */
    if (!window.CE.revealSweepBound) {
      window.CE.revealSweepBound = true;
      try {
        window.addEventListener("hashchange", sweepReveals);
        window.addEventListener("beforeprint", revealAll);
        window.addEventListener("pageshow", function (e) {
          if (e.persisted) sweepReveals();
        });
        document.addEventListener("visibilitychange", function () {
          if (!document.hidden) revealPassed();
        });
        /* 后插入的块（作品卡、证据卡、阶段卡等异步渲染的内容）也要登记进场：
           否则它们在最后一次补漏之后才出现，会一直停在透明态。用 rAF 合并同一帧内的多次变更 */
        var moRoot = document.body || document.documentElement;
        if ("MutationObserver" in window && moRoot) {
          var moPending = false;
          new MutationObserver(function () {
            if (moPending) return;
            moPending = true;
            window.requestAnimationFrame(function () {
              moPending = false;
              observeReveals();
            });
          }).observe(moRoot, { childList: true, subtree: true });
        }
      } catch (err) {
        /* 没有 body / 没有 MutationObserver 的环境（测试桩、极老浏览器）：跳过补漏绑定 */
      }
    }
    applyStatic();
    setupHeader();
    renderAll();
    setupBadgePhases();
    if (window.CE && window.CE.likes) window.CE.likes.load();
    document.addEventListener("click", function (e) {
    });
    var btn = document.querySelector("[data-lang-toggle]");
    if (btn) {
      btn.addEventListener("click", function () {
        setLang(lang === "zh" ? "en" : "zh");
      });
    }
  });
})();

/* 账单截图按月切换：默认选最新有数据的月 */
(function initLedgerTabs(){
  var wrap = document.querySelector('.ledger-months');
  if (!wrap) return;
  var shots = [].slice.call(wrap.querySelectorAll('.ledger-shot'));
  var tabs = [].slice.call(document.querySelectorAll('.ledger-tab'));
  if (!shots.length || !tabs.length) return;
  // 月份图默认只加载当前这张：其余三个月写在 data-src，点开再取，
  // 否则 hidden 拦不住下载，首屏白付几百 KB（2026-12 实测）。
  function load(s){
    var d = s.getAttribute('data-src');
    if (d && !s.getAttribute('src')) s.setAttribute('src', d);
  }
  function pick(month){
    shots.forEach(function(s){
      var on = s.getAttribute('data-month') === month;
      if (on) load(s);
      s.hidden = !on;
    });
    tabs.forEach(function(t){ t.setAttribute('aria-selected', t.getAttribute('data-month') === month ? 'true' : 'false'); });
  }
  tabs.forEach(function(t){
    t.addEventListener('click', function(){ pick(t.getAttribute('data-month')); });
  });
  // 默认停在 11 月：证据页和气候页讲的都是 10 月 vs 11 月这组对比
  var preferred = tabs.filter(function(t){ return t.getAttribute('data-month') === '11'; })[0];
  pick((preferred || tabs[tabs.length - 1]).getAttribute('data-month'));
})();

/* 原始记录页：账单 / 骑车记录 / 步数，选一层往下一行长，最多三行 */
(function initRawCascade(){
  var root = document.querySelector('.raw-cascade');
  if (!root) return;
  var topButtons = [].slice.call(root.querySelectorAll('[data-toprow]'));
  var subRow = root.querySelector('[data-row="2"]');
  var subButtons = [].slice.call(root.querySelectorAll('[data-sub]'));
  var merRow = root.querySelector('[data-row="3"]');
  var merButtons = [].slice.call(root.querySelectorAll('[data-merchant]'));
  var sections = {
    bills: document.getElementById('bills'),
    rides: document.getElementById('rides'),
    steps: document.getElementById('steps')
  };
  var sets = [].slice.call(document.querySelectorAll('.bill-set[data-bill]'));
  var GROUPS = {
    bike: ['meituan', 'hello', 'didi'],
    metro: ['gzcity', 'wxpay', 'yikatong']
  };
  var state = { top: 'bills', sub: 'all', merchant: null };

  function mark(btn, on){ btn.setAttribute('aria-selected', on ? 'true' : 'false'); }

  function render(){
    Object.keys(sections).forEach(function(k){
      if (sections[k]) sections[k].hidden = state.top !== k;
    });
    if (subRow) subRow.hidden = state.top !== 'bills';
    topButtons.forEach(function(b){ mark(b, b.getAttribute('data-toprow') === state.top); });
    subButtons.forEach(function(b){ mark(b, b.getAttribute('data-sub') === state.sub); });

    var group = GROUPS[state.sub] || [];
    if (merRow) merRow.hidden = state.top !== 'bills' || !group.length;
    merButtons.forEach(function(b){
      var mine = b.getAttribute('data-group') === state.sub;
      b.hidden = !mine;
      mark(b, mine && b.getAttribute('data-merchant') === state.merchant);
    });

    var show;
    if (state.top !== 'bills') show = [];
    else if (state.sub === 'all') show = ['all'];
    else show = state.merchant ? [state.merchant] : group;
    sets.forEach(function(s){ s.hidden = show.indexOf(s.getAttribute('data-bill')) < 0; });
  }

  topButtons.forEach(function(b){
    b.addEventListener('click', function(){
      state.top = b.getAttribute('data-toprow');
      if (state.top !== 'bills') { state.sub = 'all'; state.merchant = null; }
      render();
    });
  });
  subButtons.forEach(function(b){
    b.addEventListener('click', function(){
      state.sub = b.getAttribute('data-sub');
      state.merchant = null;
      render();
    });
  });
  merButtons.forEach(function(b){
    b.addEventListener('click', function(){
      var id = b.getAttribute('data-merchant');
      state.merchant = state.merchant === id ? null : id;
      render();
    });
  });

  // 从别的页面带锚点进来时直接落到对应一层
  var hash = (window.location.hash || '').replace('#', '');
  if (hash === 'rides' || hash === 'steps') state.top = hash;
  render();
})();


/* ---------------- 作品点赞 ----------------
   计数存在 Netlify Blobs（netlify/functions/likes.mjs）；同一浏览器点过就记在 localStorage，
   不重复提交。卡片的命中链接铺满整张卡，所以这里的按钮要自己站到它上面。 */
(function initLikes() {
  "use strict";

  var KEY = "ce-liked";
  var liked = {};
  try {
    liked = JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch (e) {
    liked = {};
  }
  var counts = {};
  var loaded = false;

  function apiBase() {
    if (window.CE_API_BASE) return window.CE_API_BASE;
    var h = location.hostname;
    if (h === "127.0.0.1" || h === "localhost" || h === "0.0.0.0") return location.origin;
    return "https://cultivated-upload.netlify.app";
  }

  function fmt(n) {
    /* 计数还没取到时不写占位符：一个假的数字比空着更容易误导 */
    if (typeof n !== "number" || n < 0) return "";
    if (n > 999) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
    return String(n);
  }

  function paint() {
    document.querySelectorAll(".work-like").forEach(function (el) {
      var slug = el.getAttribute("data-slug");
      var num = el.querySelector(".like-n");
      var btn = el.querySelector(".like-btn");
      if (!slug || !num || !btn) return;
      /* 计数读到了才写：没记录的作品显示 0，读不到就留空，不假装是 0 */
      num.textContent = loaded ? fmt(counts[slug] || 0) : "";
      var on = Boolean(liked[slug]);
      btn.classList.toggle("is-on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function load() {
    paint();
    if (loaded) return;
    fetch(apiBase() + "/api/likes", { cache: "no-store" })
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (d) {
        if (d && d.items) {
          counts = d.items;
          loaded = true;
          paint();
        }
      })
      .catch(function () {});
  }

  /* 筛选、动态上传都会重排卡片，重排后按缓存重画 */
  document.addEventListener("ce:works-painted", paint);

  document.addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest(".like-btn") : null;
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    var host = btn.closest(".work-like");
    var slug = host && host.getAttribute("data-slug");
    if (!slug || liked[slug]) return;
    btn.classList.add("is-busy");
    fetch(apiBase() + "/api/likes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug: slug })
    })
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (d) {
        if (!d || typeof d.count !== "number") return;
        counts[slug] = d.count;
        liked[slug] = true;
        try {
          localStorage.setItem(KEY, JSON.stringify(liked));
        } catch (e) {}
        paint();
      })
      .catch(function () {})
      .then(function () {
        btn.classList.remove("is-busy");
      });
  });

  window.CE = window.CE || {};
  window.CE.likes = { load: load, paint: paint };
})();

