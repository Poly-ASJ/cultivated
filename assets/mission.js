/* Mission 详情页渲染：读 ?m=，从 CE.missionDetail 取数据。
   中英文切换时重渲染，不重建整个页面。 */
(function () {
  "use strict";

  var CE = (window.CE = window.CE || {});

  function lang() {
    try { return localStorage.getItem("ce-lang") === "zh" ? "zh" : "en"; } catch (e) { return "en"; }
  }

  function pick(obj, l) {
    if (obj == null) return "";
    var C = window.CE_CONTENT || {};
    if (typeof obj === "string") {
      return C[obj] ? (C[obj][l] || C[obj].en || C[obj].zh || "") : obj;
    }
    return obj[l] || obj.en || obj.zh || "";
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  // 面包屑第二段跟当前任务名走；编号无效时整段去掉，只留「任务」。
  function setCrumb(txt) {
    var item = document.querySelector("#crumb-item");
    var name = document.querySelector("#crumb-name");
    if (!item || !name) return;
    item.hidden = !txt;
    if (txt) name.textContent = txt;
  }

  // 兜底页：?m= 缺失、编号不存在、或数据没加载出来时，明确说“没找到”，
  // 而不是悄悄拿 m9 顶上——那样链接错了用户也看不出来。
  function showMissing(l) {
    var zh = l === "zh";
    document.title = (zh ? "没找到这个任务" : "Mission not found") + " · CultivatED";

    // 静态托管没法按参数发不同的 meta，只能在无效参数时补一条 noindex。
    if (!document.querySelector('meta[name="robots"]')) {
      var meta = document.createElement("meta");
      meta.name = "robots";
      meta.content = "noindex";
      document.head.appendChild(meta);
    }

    var set = function (sel, txt) {
      var n = document.querySelector(sel);
      if (n) n.textContent = txt;
    };
    set("#m-code", zh ? "任务" : "Mission");
    set("#m-title", zh ? "没找到这个任务" : "Mission not found");
    set("#crumb-name", zh ? "没找到这个任务" : "Mission not found");
    set("#m-sub", zh
      ? "链接里的编号可能写错了，或者这个任务已经下线。"
      : "The link may be wrong, or this mission is no longer available.");
    set("#m-lede", "");
    setCrumb("");

    var top = document.querySelector(".mx-card-top");
    if (top) top.hidden = true;

    var wrap = document.querySelector("#m-sections");
    if (wrap) {
      wrap.innerHTML = "";
      wrap.appendChild(el("p", "mx-empty", zh
        ? "没有找到这个编号对应的任务内容。可以去任务列表看看现在有哪些任务。"
        : "There is no mission for this link. Go to the mission list to see what is available."));
      var back = el("p", "mx-links");
      var a = el("a", "act", zh ? "← 去看这个阶段的四个任务" : "← See the four missions");
      a.href = "stages/our-climate";
      back.appendChild(a);
      wrap.appendChild(back);
    }

    var outWrap = document.querySelector("#m-outputs-wrap");
    if (outWrap) outWrap.hidden = true;
    var links = document.querySelector("#m-links");
    if (links) links.textContent = "";
  }

  function requestedId() {
    var m = (location.search.match(/[?&]m=([\w-]+)/) || [])[1];
    return m && CE.missionDetail && CE.missionDetail[m] ? m : "";
  }

  // ---- 完整版渲染：分节 + 数字卡 + 图表 + 证据图 ----
  function metricRow(items, l) {
    var row = el("div", "metric-row");
    items.forEach(function (mt) {
      var card = el("div", "metric");
      card.appendChild(el("b", null, pick(mt.v, l)));
      card.appendChild(el("span", null, pick(mt.label, l)));
      row.appendChild(card);
    });
    return row;
  }

  function chartBlock(c, l) {
    var box = el("div", "pd-chart");
    var chart = el("div", "chart");
    (c.rows || []).forEach(function (r) {
      var row = el("div", "bar-row");
      row.appendChild(el("span", "bar-label", pick(r.label, l)));
      row.appendChild(el("span", "bar-val", pick(r.val, l)));
      var bar = el("span", "bar " + (r.ghost ? "ghost" : "accent"));
      var fill = el("i");
      fill.style.width = Math.max(2, Math.min(100, Number(r.pct) || 0)) + "%";
      bar.appendChild(fill);
      row.appendChild(bar);
      chart.appendChild(row);
    });
    box.appendChild(chart);
    if (c.legend) {
      var legend = el("div", "chart-legend");
      c.legend.forEach(function (k, i) {
        legend.appendChild(el("span", i === 1 ? "now" : null, pick(k, l)));
      });
      box.appendChild(legend);
    }
    if (c.caption) box.appendChild(el("p", "note", pick(c.caption, l)));
    return box;
  }

  function detailLinks(links, l) {
    var wrap = el("div", "mx-links");
    (links || []).forEach(function (x) {
      var a = el("a", "act", pick(x.label, l));
      a.href = x.href;
      wrap.appendChild(a);
    });
    return wrap;
  }

  // 小节图标：24 网格、1.6 描边、留 4px 边距；同一套几何，不混风格
  // 每项是若干段 path：圆都用两段半圆，点缀用圆头短笔画（端点自带圆点）
  var ICONS = {
    book: [
      "M11 6.5C9 5.4 6.5 5 4 5v12c2.5 0 5 .4 7 1.5V6.5z",
      "M13 6.5c2-1.1 4.5-1.5 7-1.5v12c-2.5 0-5 .4-7 1.5V6.5z"
    ],
    bulb: [
      "M12 3a6 6 0 0 0-3.4 10.9c.6.5 1 1.2 1 2v.1h4.8v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z",
      "M9.5 18.5h5",
      "M10.5 21h3"
    ],
    table: ["M4 5h16v14H4z", "M4 10h16", "M9.5 10v9", "M14.5 10v9"],
    calendar: ["M4 6.5h16v13H4z", "M4 10.5h16", "M8 3.5v4", "M16 3.5v4"],
    coin: [
      "M12 4a8 8 0 0 1 0 16a8 8 0 0 1 0-16",
      "M8.5 8l3.5 4 3.5-4",
      "M12 12v4.5",
      "M9.5 13h5"
    ],
    chart: ["M4 20h16", "M7 20V11", "M12 20V5.5", "M17 20V14.5"],
    pie: ["M12 4a8 8 0 1 0 8 8h-8z"],
    clock: ["M12 4a8 8 0 0 1 0 16a8 8 0 0 1 0-16", "M12 7.5v5l3.5 2"],
    alert: ["M12 4.5L20 19.5H4z", "M12 10.5v4.5", "M12 17.4v.01"],
    check: ["M4.5 12.5l5 4.5 9.5-10"],
    arrow: ["M4.5 12h14.5", "M13 6.5l5.5 5.5-5.5 5.5"],
    doc: ["M6 4h8l4 4v12H6z", "M14 4v4h4"],
    list: ["M8 6h12", "M8 12h12", "M8 18h12", "M4 6h.01", "M4 12h.01", "M4 18h.01"],
    users: [
      "M9 11.5a3 3 0 0 1 0-6a3 3 0 0 1 0 6",
      "M3 19.5c0-3.2 2.7-5 6-5s6 1.8 6 5",
      "M16.5 11.5a3 3 0 0 1 0-6",
      "M16.2 14.9c2.7.5 4.8 2.3 4.8 4.6"
    ],
    leaf: [
      "M12 21c0-6.5 4-10.5 8-11.5-1 6.5-4 9.5-8 11.5z",
      "M12 21c0-7-4-11-8-12 1 6.5 4 10.5 8 12z"
    ],
    cup: ["M7 5h10l-1.5 13.5h-7z", "M6.5 5h11", "M12 9v5"],
    bolt: ["M13 3l-7.5 11h6l-1 7 7.5-11h-6z"],
    pencil: ["M15 4.5l4 4-9.5 9.5H5.5v-4z", "M13 6.5l4 4"],
    sun: [
      "M12 8a4 4 0 0 1 0 8a4 4 0 0 1 0-8",
      "M12 3v2", "M12 19v2", "M3 12h2", "M19 12h2",
      "M6.2 6.2l1.4 1.4", "M16.4 16.4l1.4 1.4", "M17.8 6.2l-1.4 1.4", "M7.6 16.4l-1.4 1.4"
    ],
    trophy: [
      "M7.5 4.5h9v6a4.5 4.5 0 0 1-9 0z",
      "M7.5 7H5v2.5a3 3 0 0 0 3 3",
      "M16.5 7H19v2.5a3 3 0 0 1-3 3",
      "M12 15v4",
      "M8.5 20h7"
    ],
    store: ["M4 9h16v10.5H4z", "M4 9l2-4.5h12l2 4.5", "M8.5 13.5h7"],
    tally: ["M6.5 6v12", "M12 6v12", "M17.5 6v12"],
    report: ["M6 4h8l4 4v12H6z", "M14 4v4h4", "M9 12h6", "M9 16h4"]
  };

  function icon(name) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "icon mx-ic");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    var parts = ICONS[name] || ICONS.doc;
    parts.forEach(function (d) {
      var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", d);
      svg.appendChild(path);
    });
    return svg;
  }

  // 环形：分段占比，中间压一个总数
  function donutBlock(d, l) {
    var box = el("div", "mx-donut-wrap");
    var ring = el("div", "mx-donut");
    if (window.CE_CHARTS && typeof window.CE_CHARTS.donut === "function") {
      window.CE_CHARTS.donut(ring, d.segments, {
        aria: (d.legend || []).map(function (row) {
          return pick(row.label, l) + (row.value ? " " + row.value : "");
        }).join("，")
      });
    }
    var hole = el("div", "mx-donut-hole");
    if (d.center) hole.appendChild(el("b", null, d.center));
    if (d.centerLabel) hole.appendChild(el("span", null, pick(d.centerLabel, l)));
    ring.appendChild(hole);
    box.appendChild(ring);
    if (d.legend) {
      var lg = el("div", "mx-legend");
      d.legend.forEach(function (row) {
        var line = el("p", "mx-legend-row");
        line.appendChild(el("i", "swatch " + (row.tone === "b" ? "b" : "a")));
        line.appendChild(el("span", null, pick(row.label, l)));
        if (row.value) line.appendChild(el("b", null, row.value));
        lg.appendChild(line);
      });
      box.appendChild(lg);
    }
    if (d.caption) box.appendChild(el("p", "note", pick(d.caption, l)));
    return box;
  }

  // 堆叠条：一条里分几段，用来比构成
  function stackBlock(d, l) {
    var box = el("div", "mx-stack-wrap");
    var bar = el("div", "mx-stack");
    if (window.CE_CHARTS && typeof window.CE_CHARTS.stack === "function") {
      window.CE_CHARTS.stack(bar, (d.segments || []).map(function (s) {
        return { pct: s.pct, tone: s.tone, label: s.value || "" };
      }));
    }
    box.appendChild(bar);
    if (d.legend) {
      var lg = el("div", "mx-legend");
      d.legend.forEach(function (row) {
        var line = el("p", "mx-legend-row");
        line.appendChild(el("i", "swatch " + (row.tone === "b" ? "b" : "a")));
        line.appendChild(el("span", null, pick(row.label, l)));
        if (row.value) line.appendChild(el("b", null, row.value));
        lg.appendChild(line);
      });
      box.appendChild(lg);
    }
    if (d.caption) box.appendChild(el("p", "note", pick(d.caption, l)));
    return box;
  }

  function renderDetail(wrap, m, l) {
    (m.detail || []).forEach(function (sec) {
      var s = el("div", "mx-sec");
      var head = el("div", "mx-sechead");
      head.appendChild(el("span", "mx-num", sec.no));
      if (sec.ic) head.appendChild(icon(sec.ic));
      head.appendChild(el("h2", null, pick(sec.h, l)));
      s.appendChild(head);

      if (sec.type === "handbook" && m.handbook) {
        s.appendChild(el("blockquote", "mx-quote", pick(m.handbook.en, "en")));
        if (l === "zh") s.appendChild(el("p", "mx-quote-zh", pick(m.handbook.zh, l)));
        s.appendChild(el("p", "mx-source", pick(m.handbook.where, l)));
      }

      (sec.p || []).forEach(function (k) {
        s.appendChild(el("p", "prose", pick(k, l)));
      });

      if (sec.steps) {
        var ol = el("ol", "mx-steps");
        sec.steps.forEach(function (k) { ol.appendChild(el("li", null, pick(k, l))); });
        s.appendChild(ol);
      }

      if (sec.metrics) s.appendChild(metricRow(sec.metrics, l));

      (sec.charts || []).forEach(function (c) {
        s.appendChild(chartBlock(c, l));
      });

      if (sec.donut) s.appendChild(donutBlock(sec.donut, l));
      if (sec.stack) s.appendChild(stackBlock(sec.stack, l));

      if (sec.figure) {
        var fig = el("figure", "figure");
        var img = el("img");
        img.src = sec.figure.img;
        img.alt = pick(sec.figure.caption, l);
        img.loading = "lazy";
        img.decoding = "async";
        fig.appendChild(img);
        fig.appendChild(el("figcaption", null, pick(sec.figure.caption, l)));
        s.appendChild(fig);
      }

      if (sec.note) s.appendChild(el("p", "note", pick(sec.note, l)));
      if (sec.links) s.appendChild(detailLinks(sec.links, l));

      wrap.appendChild(s);
    });
  }

  function decksFor(m) {
    var slugs = (m && m.decks) || [];
    var works = (window.CE_DATA && window.CE_DATA.works) || [];
    var out = [];
    slugs.forEach(function (slug) {
      for (var i = 0; i < works.length; i++) {
        if (works[i] && works[i].slug === slug) { out.push(works[i]); return; }
      }
    });
    return out;
  }

  function deckPreviewHref(work, code) {
    var href = "preview?k=" + encodeURIComponent(work.slug || "");
    if (code) href += "&lang=" + encodeURIComponent(code);
    return href;
  }

  function deckLocaleRow(work, loc, l) {
    var row = el("div", "mx-deck-row");
    var langBox = el("span", "mx-deck-lang");
    if (loc.label) langBox.appendChild(el("b", null, pick(loc.label, l)));
    if (loc.slides) langBox.appendChild(el("span", null, loc.slides + "p"));
    row.appendChild(langBox);
    var acts = el("span", "mx-deck-acts");
    var pv = el("a", "mx-deck-preview", pick("k1652", l) + " →");
    pv.href = deckPreviewHref(work, loc.code);
    acts.appendChild(pv);
    (loc.downloads || work.downloads || []).forEach(function (d) {
      var a = el("a", "mx-deck-dl", pick(d.label, l));
      a.href = d.href;
      a.setAttribute("download", "");
      acts.appendChild(a);
    });
    row.appendChild(acts);
    return row;
  }

  function deckBlock(work, l) {
    var box = el("div", "mx-deck");
    var locales = (work.locales || []).filter(function (x) { return x && x.preview; });
    var first = locales[0] || null;
    var cover = el("a", "mx-deck-cover");
    cover.href = deckPreviewHref(work, first ? first.code : "");
    cover.setAttribute("aria-label", pick("k1652", l) + " · " + pick(work.title, l));
    var img = el("img");
    img.src = (first && first.cover) || work.cover || "";
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    cover.appendChild(img);
    box.appendChild(cover);

    var body = el("div", "mx-deck-body");
    body.appendChild(el("h3", null, pick(work.title, l)));
    if (work.desc) body.appendChild(el("p", null, pick(work.desc, l)));
    var list = el("div", "mx-deck-list");
    (locales.length ? locales : [{ code: "", downloads: work.downloads || [] }]).forEach(function (loc) {
      list.appendChild(deckLocaleRow(work, loc, l));
    });
    body.appendChild(list);
    box.appendChild(body);
    return box;
  }

  function render() {
    var l = lang();
    var data = CE.missionDetail;
    if (!data) {
      showMissing(l);
      return;
    }

    var key = requestedId();
    if (!key) {
      showMissing(l);
      return;
    }
    var m = data[key];

    setCrumb(pick(m.title, l));
    document.title = pick(m.title, l) + " · CultivatED";

    var set = function (sel, txt) {
      var n = document.querySelector(sel);
      if (n) n.textContent = txt;
    };

    set("#m-code", m.tag === "MAIN" ? "MAIN MISSION" : "OPTIONAL MISSION · " + m.code);
    set("#m-title", pick(m.title, l));
    set("#crumb-name", pick(m.title, l));
    set("#m-sub", pick(m.subtitle, l));
    set("#m-lede", pick(m.lede, l));
    set("#m-badge", m.code);
    set("#m-who", m.who || "");

    var st = document.querySelector("#m-status");
    if (st) {
      st.textContent = m.status === "done" ? (l === "zh" ? "已完成" : "Done") : (l === "zh" ? "进行中" : "In progress");
      st.className = "status " + (m.status === "done" ? "is-done" : "is-wip");
    }

    // 正文：手册原文 / 理解 / 计划 / 成果
    var wrap = document.querySelector("#m-sections");
    if (wrap) {
      wrap.innerHTML = "";
      var addSec = function (num, titleKey, node) {
        var box = el("div", "mx-sec");
        var head = el("div", "mx-sechead");
        head.appendChild(el("span", "mx-num", num));
        head.appendChild(el("h2", null, pick(titleKey, l)));
        box.appendChild(head);
        box.appendChild(node);
        wrap.appendChild(box);
      };

      if (m.detail) {
        renderDetail(wrap, m, l);
      } else {
      if (m.handbook) {
        var hb = el("div");
        hb.appendChild(el("blockquote", "mx-quote", pick(m.handbook.en, "en")));
        hb.appendChild(el("p", "mx-quote-zh", pick(m.handbook.zh, l)));
        hb.appendChild(el("p", "mx-source", pick(m.handbook.where, l)));
        addSec("01", "k1260", hb);
      }

      if (m.understanding) {
        addSec("02", "k1261", el("p", "prose", pick(m.understanding, l)));
      }

      if (m.plan) {
        var pl = el("div");
        pl.appendChild(el("p", "prose", pick(m.plan.text, l)));
        if (m.plan.chart) {
          var ch = el("div", "mx-chart");
          var max = Math.max.apply(null, m.plan.chart.values);
          m.plan.chart.values.forEach(function (v, i) {
            var row = el("div", "mx-bar-row");
            row.appendChild(el("span", "mx-bar-lab", pick(m.plan.chart.categories[i], l)));
            var track = el("span", "mx-bar-track");
            var fill = el("span", "mx-bar-fill");
            fill.style.width = (max ? Math.round((v / max) * 100) : 0) + "%";
            track.appendChild(fill);
            row.appendChild(track);
            row.appendChild(el("span", "mx-bar-val", String(v)));
            ch.appendChild(row);
          });
          if (m.plan.chart.caption) ch.appendChild(el("p", "mx-figcap", pick(m.plan.chart.caption, l)));
          pl.appendChild(ch);
        }
        if (m.plan.steps) {
          var ol = el("ol", "mx-steps");
          m.plan.steps.forEach(function (k) { ol.appendChild(el("li", null, pick(k, l))); });
          pl.appendChild(ol);
        }
        addSec("03", "k1262", pl);
      }

      if (m.results) {
        var rs = el("div");
        rs.appendChild(el("p", "prose", pick(m.results.note, l)));
        var lk = el("div", "mx-links");
        (m.results.links || []).forEach(function (x) {
          var a = el("a", "act", pick(x.label, l));
          a.href = x.href;
          lk.appendChild(a);
        });
        rs.appendChild(lk);
        addSec("04", "k1263", rs);
      }

      if (!m.handbook) {
        (m.sections || []).forEach(function (s) {
          var box = el("div", "mx-sec");
          box.appendChild(el("h2", null, pick(s.h, l)));
          box.appendChild(el("p", null, pick(s.p, l)));
          wrap.appendChild(box);
        });
      }
      }
    }

    var decksHost = document.querySelector("#m-decks");
    var decks = decksFor(m);
    if (decksHost) {
      decksHost.innerHTML = "";
      decks.forEach(function (w) { decksHost.appendChild(deckBlock(w, l)); });
    }

    // 成果
    var outWrap = document.querySelector("#m-outputs-wrap");
    var grid = document.querySelector("#m-outputs");
    if (outWrap && grid) {
      grid.innerHTML = "";
      var outs = (m.detail && !m.outputsAfterDetail) ? [] : (m.outputs || []);
      var oldNote = outWrap.querySelector(".mx-outnote");
      if (oldNote) oldNote.remove();
      if (decks.length || outs.length) {
        outWrap.hidden = false;
        if (m.outputNote) {
          outWrap.insertBefore(el("p", "mx-outnote", pick(m.outputNote, l)), grid);
        }
        if (outs.length) {
          grid.style.display = "";
          outs.forEach(function (o) {
            var fig = el("figure", "mx-fig");
            var img = el("img");
            img.src = o.img;
            img.alt = pick(o.caption, l);
            img.loading = "lazy";
            img.decoding = "async";
            fig.appendChild(img);
            var cap = el("figcaption", null, pick(o.caption, l));
            fig.appendChild(cap);
            grid.appendChild(fig);
          });
        } else {
          grid.style.display = "none";
        }
      } else {
        outWrap.hidden = false;
        grid.innerHTML = "";
        grid.appendChild(el("p", "mx-empty", l === "zh"
          ? "成品还没整理出来。数据出来后会补在这一块，不留空图占位。"
          : "Outputs are not ready yet. When the data lands it will go here. No placeholder graphics."));
        grid.style.display = "block";
      }
    }

    // 外部链接
    var links = document.querySelector("#m-links");
    if (links) {
      links.innerHTML = "";
      (m.links || []).forEach(function (lk) {
        var a = el("a", "act", pick(lk.label, l));
        a.href = lk.href;
        links.appendChild(a);
      });
    }

    // 图表是渲染后才进 DOM 的，先按真实宽度画成 SVG，再让动效脚本扫一遍
    if (window.CE_CHARTS && typeof window.CE_CHARTS.buildAll === "function") {
      window.CE_CHARTS.buildAll();
    }
    if (window.CE_MOTION && typeof window.CE_MOTION.rescan === "function") {
      window.CE_MOTION.rescan();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", render);
  } else {
    render();
  }

  document.addEventListener("ce:langchange", render);
})();
