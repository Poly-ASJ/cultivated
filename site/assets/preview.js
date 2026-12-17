/* Standalone preview page: /preview.html?w=<index> */
(function () {
  "use strict";

  var D = window.CE_DATA || {};
  var lang = "zh";
  try { lang = localStorage.getItem("ce-lang") || "en"; } catch (e) { lang = "en"; }
  if (lang !== "zh") lang = "en";
  try {
    var backLink = document.querySelector(".pv-back");
    if (backLink) backLink.setAttribute("aria-label", lang === "zh" ? "返回成果库" : "Back to Artifacts");
  } catch (e) {}

  var bar = document.querySelector(".pv-bar");
  var main = document.getElementById("pv-main");
  var titleEl = document.getElementById("pv-title");
  var countEl = document.getElementById("pv-count");  var zoomBtn = document.getElementById("pv-zoom");
  var fsBtn = document.getElementById("pv-fs");
  var dlEl = document.getElementById("pv-dl");
  var foot = document.getElementById("pv-foot");
  var loading = document.getElementById("pv-loading");


  /* 与作品卡封面同名的共享元素：让点开的那一页从卡片位置长出来 */
  function markShared(el) {
    if (!el) return;
    if (!window.CSS || !CSS.supports || !CSS.supports("view-transition-name", "x")) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.style.viewTransitionName = "detail-cover";
  }

  function t(v) {
    if (v == null) return "";
    var C = window.CE_CONTENT || {};
    if (typeof v === "string") {
      if (C[v]) { var k = C[v]; return k[lang] || k.en || ""; }
      return v;
    }
    return v[lang] || v.zh || v.en || "";
  }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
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
  var reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var easeOut = "cubic-bezier(0.23, 1, 0.32, 1)";
  var readerVTSeq = 0;

  function transitionUpdate(update) {
    if (reduced || typeof document.startViewTransition !== "function") { update(); return; }
    var vt = null;
    try { vt = document.startViewTransition(update); } catch (e) { vt = null; }
    if (!vt) { update(); return; }
    var seq = ++readerVTSeq;
    document.documentElement.classList.add("reader-vt");
    var done = function () {
      if (seq === readerVTSeq) document.documentElement.classList.remove("reader-vt");
    };
    vt.finished.then(done, done);
  }

  function setCount(current, total) {
    var text = current + " / " + total;
    if (countEl.textContent === text) return;
    if (countEl._anim) countEl._anim.cancel();
    countEl.textContent = text;
    if (!reduced && countEl.animate) {
      countEl._anim = countEl.animate(
        [{ opacity: 0.35, transform: "translateY(-3px)" }, { opacity: 1, transform: "none" }],
        { duration: 160, easing: easeOut }
      );
    }
  }

  function observePages(pages, total, onPaint, initial) {
    setCount(initial || 1, total);
    if (!("IntersectionObserver" in window)) return;
    var activeIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var i = parseInt(entry.target.getAttribute("data-index"), 10);
        if (isFinite(i)) setCount(i + 1, total);
      });
    }, { rootMargin: "-48% 0px -48% 0px", threshold: 0 });
    pages.forEach(function (el) { activeIO.observe(el); });

    if (onPaint) {
      var paintIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          onPaint(entry.target);
        });
      }, { rootMargin: "800px 0px 400px 0px", threshold: 0 });
      pages.forEach(function (el) { paintIO.observe(el); });
    }
  }

  function setZoomLabel(value) {
    zoomBtn.textContent = value + "×";
    zoomBtn.setAttribute("aria-label", (lang === "zh" ? "缩放：" : "Zoom: ") + value + "×");
    zoomBtn.title = zoomBtn.getAttribute("aria-label");
  }

  function setupFullscreen() {
    if (!document.fullscreenEnabled) { fsBtn.style.display = "none"; return; }
    fsBtn.setAttribute("aria-pressed", "false");
    fsBtn.setAttribute("aria-label", lang === "zh" ? "进入全屏" : "Enter fullscreen");
    fsBtn.addEventListener("click", function () {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(function () {});
      } else {
        document.documentElement.requestFullscreen().catch(function () {});
      }
    });
    document.addEventListener("fullscreenchange", function () {
      var on = !!document.fullscreenElement;
      fsBtn.textContent = on ? "⤡" : "⛶";
      fsBtn.setAttribute("aria-pressed", on ? "true" : "false");
      fsBtn.setAttribute("aria-label", on
        ? (lang === "zh" ? "退出全屏" : "Exit fullscreen")
        : (lang === "zh" ? "进入全屏" : "Enter fullscreen"));
      if (!reduced && fsBtn.animate) {
        fsBtn.animate([{ transform: "scale(0.92)" }, { transform: "scale(1)" }], { duration: 140, easing: easeOut });
      }
    });
  }
  setupFullscreen();

  /* 窄屏阅读时顶栏向下滚收起、向上滚回或回顶出现；焦点在顶栏内时不收起 */
  var narrowBar = window.matchMedia("(max-width: 560px)");
  var lastScrollY = window.scrollY || 0;
  var barHidden = false;
  var barTick = false;
  function setBarHidden(hidden) {
    if (!bar || barHidden === hidden) return;
    barHidden = hidden;
    bar.classList.toggle("is-hidden", hidden);
  }
  function updateBar() {
    barTick = false;
    if (!bar || !narrowBar.matches) { setBarHidden(false); return; }
    var y = window.scrollY || 0;
    if (y <= 8 || bar.contains(document.activeElement)) { setBarHidden(false); lastScrollY = y; return; }
    if (Math.abs(y - lastScrollY) < 6) return;
    setBarHidden(y > lastScrollY);
    lastScrollY = y;
  }
  if (bar) {
    window.addEventListener("scroll", function () {
      if (barTick) return;
      barTick = true;
      (window.requestAnimationFrame || function (fn) { return window.setTimeout(fn, 16); })(updateBar);
    }, { passive: true });
    bar.addEventListener("focusin", function () { setBarHidden(false); });
    function onBarViewportChange() {
      if (!narrowBar.matches) setBarHidden(false);
      lastScrollY = window.scrollY || 0;
    }
    if (narrowBar.addEventListener) narrowBar.addEventListener("change", onBarViewportChange);
    else if (narrowBar.addListener) narrowBar.addListener(onBarViewportChange);
  }

  /* 骑行记录模式：preview.html?bike=1&n=<index> */
  var bikeMode = new URLSearchParams(location.search).get("bike");
  if (bikeMode !== null) {
    var bikeView = true;
    var B = D.bikeRecords || { count: 0, dir: "files/evidence/bike/full" };
    var start = parseInt(new URLSearchParams(location.search).get("n") || "0", 10);
    document.title = (lang === "zh" ? "骑行记录 · CultivatED" : "Ride log · CultivatED");
    titleEl.textContent = lang === "zh" ? "60 次骑行记录" : "60 rides";
    if (loading) loading.remove();
    dlEl.style.display = "none";
    foot.innerHTML = "<span>" + esc(t(B.note)) + "</span>";
    var bZoom = 1;
    function bikeLayout() {
      var w = Math.max(320, Math.min(document.documentElement.clientWidth - 16, 1216) * bZoom);
      Array.prototype.forEach.call(main.querySelectorAll(".pv-page"), function (el) {
        el.style.width = w + "px"; el.style.height = "";
      });
    }
    setZoomLabel(1);
    zoomBtn.addEventListener("click", function () {
      bZoom = bZoom >= 3 ? 1 : bZoom + 1;
      setZoomLabel(bZoom);
      transitionUpdate(bikeLayout);
    });
    var bw = Math.max(320, Math.min(document.documentElement.clientWidth - 16, 1216));
    var bhtml = "";
    for (var bi = 1; bi <= B.count; bi++) {
      bhtml += '<div class="pv-page" data-index="' + (bi - 1) + '" style="width:' + bw + 'px"><img src="' +
        esc(B.dir + "/b" + pad2(bi)) + '.jpg' + ASSET_V + '" alt="" loading="lazy"></div>';
    }
    main.innerHTML = bhtml;
    countEl.hidden = false;
    var pages = Array.prototype.slice.call(main.querySelectorAll(".pv-page"));
    var target = pages[start];
    markShared(target);
    if (target) {
      var barH = bar ? bar.getBoundingClientRect().height : 56;
      var y = target.getBoundingClientRect().top + window.scrollY - (barH + 14);
      window.scrollTo({ top: Math.max(0, y), behavior: "auto" });
    }
    observePages(pages, pages.length, null, start + 1);
    return;
  }

  /* 交通记录模式：preview.html?ev=<index> */
  var evIdx = new URLSearchParams(location.search).get("ev");
  if (evIdx !== null) {
    var ev = (D.evidenceFiles || [])[parseInt(evIdx || "0", 10)];
    if (!ev) {
      main.innerHTML = '<div class="pv-loading">' + esc(lang === "zh" ? "没有找到这份记录" : "Record not found") + '</div>';
      return;
    }
    document.title = t(ev.title) + " · CultivatED";
    titleEl.textContent = t(ev.title);
    if (loading) loading.remove();
    dlEl.style.display = "none";
    foot.innerHTML = "<span>" + esc(t(ev.note)) + "</span>";
    zoomBtn.style.display = "";
    var evZoom = 1;
    function evLayout() {
      var w = Math.max(320, Math.min(document.documentElement.clientWidth - 20, 1000) * evZoom);
      Array.prototype.forEach.call(main.querySelectorAll(".pv-page"), function (el) {
        el.style.width = w + "px";
        el.style.height = "";
      });
    }
    setZoomLabel(1);
    zoomBtn.addEventListener("click", function () {
      evZoom = evZoom >= 3 ? 1 : evZoom + 1;
      setZoomLabel(evZoom);
      transitionUpdate(evLayout);
    });
    var evW = Math.max(320, Math.min(document.documentElement.clientWidth - 20, 1000));
    var html = "";
    for (var n = 0; n < ev.count; n++) {
      html += '<div class="pv-page" data-index="' + n + '" style="width:' + evW + 'px"><img src="' +
        esc(ev.dir + "/" + pad2(n)) + '.jpg' + ASSET_V + '" alt="" loading="lazy"></div>';
    }
    main.innerHTML = html;
    countEl.hidden = false;
    observePages(Array.prototype.slice.call(main.querySelectorAll(".pv-page")), ev.count);
    return;
  }

  // 上传作品：?up=<id> 直接按 id 取。作品库里的上传卡是运行时插进来的，
  // 下标在静态数据里对不上，只能按 id 找。
  var qs = new URLSearchParams(location.search);
  var upId = qs.get("up");
  if (upId) {
    try {
      var req = new XMLHttpRequest();
      req.open("GET", "uploads/index.json", false);   // 只在 ?up= 时同步读一次
      req.send(null);
      var list = (JSON.parse(req.responseText).items || []);
      for (var ui = 0; ui < list.length; ui++) {
        if (list[ui].id !== upId) continue;
        var it = list[ui];
        var upFiles = it.files && it.files.length
          ? it.files
          : (it.url ? [{ url: it.url, ext: it.ext, kind: it.kind }] : []);
        var upCover = it.cover || "";
        // 转过的（PPT/PDF）走逐页预览；只有图片的用封面当大图；都没有就不进阅读器
        var upPreview = it.preview && it.preview.src
          ? { kind: "pdf", src: it.preview.src, fallback: it.preview.fallback }
          : (upCover ? { kind: "image", src: upCover } : null);
        if (!upPreview) break;
        D.works = [{
          title: { zh: it.title, en: it.title },
          preview: upPreview,
          cover: upCover,
          downloads: upFiles.map(function (f) {
            return { href: f.url, label: { zh: (f.ext || "文件").toUpperCase(), en: (f.ext || "file").toUpperCase() } };
          })
        }].concat(D.works || []);
        break;
      }
    } catch (e) {}
  }

  // 优先用稳定 key 解析（新链接）；?w= 下标只作为旧链接回退
  var key = qs.get("k");
  var resolved = key && window.CE && window.CE.catalogue ? window.CE.catalogue.byKey(key, D.works) : null;
  var idx = resolved ? resolved.index : (upId ? 0 : parseInt(qs.get("w") || "0", 10));
  var work = resolved ? resolved.work : (D.works || [])[idx];
  if (!work || !work.preview) {
    main.innerHTML = '<div class="pv-loading">' + esc(lang === "zh" ? "没有找到这份作品" : "Work not found") + "</div>";
    return;
  }
  /* 语言分层：作品带 locales 时用 ?lang= 选版本，缺省取第一条 */
  var localeList = (work.locales || []).filter(function (l) { return l && l.preview; });
  var activeLocale = null;
  if (localeList.length) {
    var wantLang = (qs.get("lang") || "").toLowerCase();
    for (var li = 0; li < localeList.length; li++) {
      if (localeList[li].code === wantLang) activeLocale = localeList[li];
    }
    if (!activeLocale) activeLocale = localeList[0];
  }
  var p = activeLocale ? activeLocale.preview : work.preview;
  var zoom = 1;

  document.title = t(work.title) + " · CultivatED";
  titleEl.textContent = t(work.title);
  if (loading) loading.remove();

  if (localeList.length > 1) {
    var locHost = document.createElement("div");
    locHost.className = "pv-loc";
    locHost.setAttribute("role", "group");
    locHost.setAttribute("aria-label", lang === "zh" ? "语言" : "Language");
    localeList.forEach(function (l) {
      var link = document.createElement("a");
      link.href = "preview?w=" + idx + "&lang=" + encodeURIComponent(l.code);
      link.textContent = l.label ? (l.label[lang] || l.label.en || l.code) : l.code;
      if (activeLocale && l.code === activeLocale.code) link.setAttribute("aria-current", "true");
      locHost.appendChild(link);
    });
    titleEl.parentNode.insertBefore(locHost, titleEl.nextSibling);
  }

  var dls = ((activeLocale && activeLocale.downloads) || work.downloads || []).filter(function (d) { return d.href; });
  if (dls.length) {
    dlEl.href = dls[0].href;
    dlEl.setAttribute("download", "");
    dlEl.textContent = lang === "zh" ? "下载" : "Download";
  } else {
    dlEl.style.display = "none";
  }
  foot.innerHTML = dls
    .map(function (d) {
      return '<a href="' + esc(d.href) + '" download>' + esc(t(d.label)) + "</a>";
    })
    .join("");

  /* ---------- zoom / fullscreen ---------- */
  var fallbackLayout = null;
  zoomBtn.style.display = p.kind === "pdf" ? "" : "none";
  setZoomLabel(1);
  zoomBtn.addEventListener("click", function () {
    zoom = zoom >= 3 ? 1 : zoom + 1;
    setZoomLabel(zoom);
    transitionUpdate(function () {
      if (p.kind !== "pdf") return;
      if (doc) layoutPdf();
      else if (fallbackLayout) fallbackLayout();
    });
  });

  /* ---------- non-pdf kinds ---------- */
  if (p.kind === "image") {
    main.innerHTML = '<img class="pv-media-img" src="' + esc(p.src) + '" alt="">';
    return;
  }
  if (p.kind === "video") {
    var v = document.createElement("video");
    v.className = "pv-media-video";
    v.controls = true;
    v.playsInline = true;
    v.preload = "metadata";
    if (work.cover) v.poster = work.cover;
    v.src = p.srcs[0];
    main.innerHTML = "";
    main.appendChild(v);
    if (p.srcs.length > 1) {
      var nav = document.createElement("div");
      nav.className = "pv-foot pv-clips";
      nav.setAttribute("role", "group");
      nav.setAttribute("aria-label", lang === "zh" ? "选择视频片段" : "Choose a clip");
      nav.innerHTML = p.srcs
        .map(function (src, i) {
          return '<button type="button" class="pv-clip' + (i === 0 ? " on" : "") + '" data-clip="' + i + '" aria-pressed="' + (i === 0 ? "true" : "false") + '">' + (i + 1) + "</button>";
        })
        .join("");
      nav.addEventListener("click", function (e) {
        var a = e.target.closest("[data-clip]");
        if (!a || a.classList.contains("on")) return;
        nav.querySelectorAll(".pv-clip").forEach(function (b) {
          var on = b === a;
          b.classList.toggle("on", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
        if (!reduced && v.animate) {
          v.animate([{ opacity: 0.45 }, { opacity: 1 }], { duration: 160, easing: easeOut });
        }
        v.src = p.srcs[parseInt(a.getAttribute("data-clip"), 10)];
        v.play().catch(function () {});
      });
      main.appendChild(nav);
    }
    return;
  }

  /* ---------- pdf ---------- */
  var doc = null;
  var pages = [];
  var ratio = 9 / 16;

  function baseWidth() {
    var w = Math.min(document.documentElement.clientWidth - 20, 1100);
    return Math.max(320, Math.round(w * zoom));
  }

  function layoutPdf() {
    if (!doc) return;
    var w = baseWidth();
    pages.forEach(function (el) {
      el.style.width = w + "px";
      el.style.height = Math.round(w * ratio) + "px";
      el.removeAttribute("data-painted");
    });
    paintVisible();
  }

  function paintVisible() {
    var vh = window.innerHeight;
    pages.forEach(function (el) {
      if (el.getAttribute("data-painted")) return;
      var r = el.getBoundingClientRect();
      if (r.top > vh + 900 || r.bottom < -400) return;
      paintPage(el);
    });
  }

  function paintPage(el) {
    el.setAttribute("data-painted", "1");
    var token = (el._paintToken || 0) + 1;
    el._paintToken = token;
    var n = parseInt(el.getAttribute("data-page"), 10);
    doc.getPage(n).then(function (page) {
      var v1 = page.getViewport({ scale: 1 });
      var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      var vp = page.getViewport({ scale: (el.clientWidth * dpr) / v1.width });
      var canvas = document.createElement("canvas");
      canvas.width = Math.round(vp.width);
      canvas.height = Math.round(vp.height);
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      return page.render({ canvasContext: ctx, viewport: vp }).promise.then(function () {
        if (el._paintToken === token) el.replaceChildren(canvas);
      });
    }).catch(function () {
      if (el._paintToken === token) el.removeAttribute("data-painted");
    });
  }

  function fallbackImages() {
    var f = p.fallback || { dir: p.dir, count: p.count };
    if (!f || !f.dir) { main.innerHTML = '<div class="pv-loading">' + esc(lang === "zh" ? "PDF 打不开" : "PDF failed to open") + '</div>'; return; }
    var html = "";
    for (var i = 1; i <= f.count; i++) {
      html += '<div class="pv-page" data-index="' + (i - 1) + '" style="width:' + baseWidth() + 'px"><img src="' +
        esc(f.dir + "/" + pad2(i)) + '.jpg' + ASSET_V + '" alt="" loading="lazy"></div>';
    }
    main.innerHTML = html;
    markShared(main.querySelector(".pv-page"));
    countEl.hidden = false;
    fallbackLayout = function () {
      var w = baseWidth();
      main.querySelectorAll(".pv-page").forEach(function (el) { el.style.width = w + "px"; });
    };
    observePages(Array.prototype.slice.call(main.querySelectorAll(".pv-page")), f.count);
  }

  import(new URL("assets/pdfjs/lib/pdf.min.mjs", document.baseURI).href).then(function (lib) {
    lib.GlobalWorkerOptions.workerSrc = new URL("assets/pdfjs/lib/pdf.worker.min.mjs", document.baseURI).href;
    return lib.getDocument({ url: new URL(p.src, document.baseURI).href }).promise;
  }).then(function (d) {
    doc = d;
    return d.getPage(1).then(function (first) {
      var v0 = first.getViewport({ scale: 1 });
      ratio = v0.height / v0.width;
    }).catch(function () {});
  }).then(function () {
    var w = baseWidth();
    var frag = document.createDocumentFragment();
    for (var n = 1; n <= doc.numPages; n++) {
      var el = document.createElement("div");
      el.className = "pv-page";
      el.setAttribute("data-page", n);
      el.style.width = w + "px";
      el.style.height = Math.round(w * ratio) + "px";
      frag.appendChild(el);
    }
    main.innerHTML = "";
    main.appendChild(frag);
    pages = Array.prototype.slice.call(main.querySelectorAll(".pv-page"));
    pages.forEach(function (el, i) { el.setAttribute("data-index", String(i)); });
    markShared(pages[0]);

    countEl.hidden = false;
    observePages(pages, doc.numPages, paintPage);
    window.addEventListener("resize", function () { layoutPdf(); paintVisible(); });
    paintVisible();
  }).catch(function () {
    fallbackImages();
  });
})();
