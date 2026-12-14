/* 证据页次顶栏：目录吸在导航下面，横向滑动，滚到哪高亮哪 */
(function () {
  var rail = document.querySelector("[data-toc-rail]");
  if (!rail) return;
  var list = rail.querySelector(".toc-list");
  var links = Array.prototype.slice.call(rail.querySelectorAll(".toc-list a[data-toc-id]"));
  var ind = null;
  if (list && !list.querySelector(".toc-ind")) {
    ind = document.createElement("span");
    ind.className = "toc-ind";
    ind.setAttribute("aria-hidden", "true");
    ind.style.opacity = "0";
    rail.appendChild(ind);
  } else if (list) {
    ind = list.querySelector(".toc-ind") || rail.querySelector(".toc-ind");
  }
  if (!list || !links.length) return;

  function blockOf(anchor) {
    var node = anchor;
    while (node && node !== document.body && node.tagName !== "SECTION") node = node.parentNode;
    return node && node.tagName === "SECTION" ? node : anchor;
  }

  var stops = [];
  for (var i = 0; i < links.length; i++) {
    var anchor = document.getElementById(links[i].getAttribute("data-toc-id"));
    if (anchor) stops.push({ link: links[i], el: blockOf(anchor) });
  }
  if (!stops.length) return;

  var head = document.querySelector(".site-head");
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var tops = [];
  var active = null;
  var frame = 0;
  var pinned = null;

  function measure() {
    tops = stops.map(function (s) {
      return s.el.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || 0);
    });
    document.documentElement.style.setProperty("--rail-h", rail.offsetHeight + "px");
    schedule();
  }

  function line() {
    return (head ? head.offsetHeight : 60) + rail.offsetHeight + 40;
  }

  function center(link) {
    var li = link.parentNode;
    if (!li) return;
    // 第一颗胶囊不居中：否则列表被推出一截，首项贴着左缘只露出半个，看着像「没顶到最左」
    if (li === list.firstElementChild) {
      if (list.scrollTo) list.scrollTo({ left: 0, behavior: reduce ? "auto" : "smooth" });
      else list.scrollLeft = 0;
      return;
    }
    var listRect = list.getBoundingClientRect();
    var liRect = li.getBoundingClientRect();
    var left = liRect.left - listRect.left + list.scrollLeft;
    var target = left - (list.clientWidth - liRect.width) / 2;
    var maxLeft = list.scrollWidth - list.clientWidth;
    target = Math.max(0, Math.min(target, maxLeft));
    if (list.scrollTo) list.scrollTo({ left: target, behavior: reduce ? "auto" : "smooth" });
    else list.scrollLeft = target;
  }

  function activate(link) {
    if (!link) return;
    var moved = link !== active;
    active = link;
    placeInd(link);
    /* 每次都重设一遍：别的脚本可能写进过高亮，这里负责清掉 */
    for (var i = 0; i < links.length; i++) {
      var on = links[i] === link;
      links[i].classList.toggle("on", on);
      if (on) links[i].setAttribute("aria-current", "location");
      else links[i].removeAttribute("aria-current");
    }
    if (moved) center(link);
  }

  var lastIndH = -1;
  function placeInd(link) {
    if (!ind) return;
    if (!link) { ind.style.opacity = "0"; return; }
    ind.style.opacity = "";
    // .toc-list 是 overflow-x:auto 的滚动容器，绝对定位子元素会跟着内容滚走。
    // 这里补偿 scrollTop/scrollLeft，让指示块始终钉在可视区左上，只纵向移动。
    var lb = link.getBoundingClientRect();
    var rb = rail.getBoundingClientRect();
    // 竖条挂在 rail（不在横向滚动容器里），用视口矩形求差即可；
    // list 横向滚动不会影响 rail，竖条因此稳定钉在左缘
    // top:0 相对 rail 的 border box，所以直接用视口差，别再减 padding（减了会偏 8px）
    var y = lb.top - rb.top;
    ind.style.left = "0px";
    // 只做纵向位移。横向若拿 scrollLeft 去补，会把竖条推到容器外（实测 x 变成负值）；
    // 它在 .toc-list 里的水平位置由 CSS 的 inset-inline-start 决定，外面再包一层遮罩就好。
    ind.style.transform = "translateY(" + y + "px)";
    // 高度只在换段时变：block-size 是布局属性，别每帧都写
    if (lb.height !== lastIndH) {
      lastIndH = lb.height;
      ind.style.blockSize = lb.height + "px";
    }
  }

  function progress() {
    frame = 0;
    if (!tops.length) return;
    // 页面变高由 measure() 负责（body 的 ResizeObserver + load 已在盯），不再逐帧读 scrollHeight
    var y = (window.pageYOffset || document.documentElement.scrollTop || 0) + line();
    var pick = stops[0];
    for (var i = 0; i < stops.length; i++) if (tops[i] <= y) pick = stops[i];
    /* 点了胶囊：滚动途中高亮就留在点中的那节，等画面真走到它（和自然判断一致）再交还。
       这里没有任何计时器，平滑滚动多慢都不会被抢回去。 */
    if (pinned) {
      if (pick === pinned) pinned = null;
      else {
        activate(pinned.link);
        // 平滑滚动途中竖条要一路跟着走，不能只在换段时定位
        placeInd(active || pinned.link);
        return;
      }
    }
    activate(pick.link);
    // 同一段内滚动时 activate 不会重定位，这里补一次
    placeInd(active || pick.link);
  }

  function schedule() {
    if (frame) return;
    frame = window.requestAnimationFrame(progress);
  }

  stops.forEach(function (s) {
    s.link.addEventListener("click", function () {
      pinned = s;
      activate(s.link);
    });
  });

  /* 人一动手（滚轮 / 触屏 / 键盘）就松手，别跟用户抢高亮 */
  ["wheel", "touchstart", "keydown"].forEach(function (ev) {
    window.addEventListener(ev, function () { pinned = null; }, { passive: true });
  });

  window.addEventListener("scroll", schedule, { passive: true });

  /* 图片加载、字体替换这类「没滚动但页面变高了」的情况也要重算，不能等下一次滚动 */
  if (window.ResizeObserver) {
    try {
      new ResizeObserver(schedule).observe(document.body);
    } catch (e) {}
  }
  window.addEventListener("resize", measure, { passive: true });
  window.addEventListener("orientationchange", measure, { passive: true });
  window.addEventListener("load", measure);
  if (document.fonts && document.fonts.ready && document.fonts.ready.then) document.fonts.ready.then(measure);

  measure();
})();
