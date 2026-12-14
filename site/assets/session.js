/* CultivatED · 统一登录态
   三种身份共用一次登录：组员（上传）、老师（评论 / issue）、站长（全部）。
   令牌走 Authorization 头而不是 cookie：主站在 github.io，接口在 netlify.app，
   第三方 cookie 在 Safari / Firefox 会被直接拦掉。 */
(function () {
  "use strict";

  var LOCAL = /^(127\.0\.0\.1|localhost|\[::1\])$/.test(location.hostname);
  var API = window.CE_API_BASE || (LOCAL ? location.origin : "https://cultivated-upload.netlify.app");
  var KEY = "ce_role_token";
  var UPLOAD = "https://cultivated-upload.netlify.app/";
  var ADMIN = "admin";

  var LABEL = { admin: "站长", teacher: "老师", member: "组员", guest: "访客" };
  var LABEL_EN = { admin: "Admin", teacher: "Teacher", member: "Member", guest: "Guest" };

  /* ---------- 中英文 ----------
     跟随站点既有机制：localStorage['ce-lang']（默认 en），切换时 document 派发 ce:langchange */
  var DICT = {
    "auth.login": ["登录", "Log in"],
    "auth.logout": ["退出登录", "Log out"],
    "auth.admin": ["站长后台", "Admin"],
    "auth.admin.note": ["审核 / 删除组员上传，撤下站内作品", "Review or delete uploads, hide site works"],
    "auth.comment": ["评论与 issue", "Comments & issues"],
    "auth.comment.note": ["给每个作品写评论、提 issue", "Comment on or file an issue for each work"],
    "auth.upload": ["提交作品", "Submit work"],
    "auth.upload.note": ["上传 PPTX、PDF、图片或视频", "Upload PPTX, PDF, images or video"],
    "auth.health": ["系统自检", "System check"],
    "auth.health.note": ["检查邀请码、组织、令牌是否就位", "Check codes, org and token"],
    "auth.modal.title": ["登录", "Log in"],
    "auth.modal.lead": [
      "输入发给你的邀请码。组员码可以提交作品，教师码可以评论作品、提 issue，站长口令进入站长后台。",
      "Enter the code you were given. Member codes submit work, teacher codes comment and file issues, the admin code opens the admin panel."
    ],
    "auth.modal.submit": ["登录", "Log in"],
    "auth.modal.busy": ["验证中", "Checking"],
    "auth.modal.failed": ["登录失败", "Log in failed"],
    "auth.toast.in": ["已登录：", "Signed in: "],
    "auth.toast.admin": ["站长权限在右上角菜单里：站长后台 / 提交作品", "Admin: find it in the menu at top right"],
    "auth.toast.out": ["已退出登录", "Signed out"],

    "health.title": ["系统自检", "System check"],
    "health.lead": ["检查教师登录、评论、issue 三项功能的上线前置条件。", "Verifies what teacher login, comments and issues need in production."],
    "health.checking": ["检查中", "Checking"],
    "health.ok": ["全部就位：教师登录、评论、issue 都应能正常工作。", "All set: teacher login, comments and issues should work."],
    "health.bad": ["还有项目没就位，按上面标注补齐即可。", "Some items are not configured. Fix the ones marked above."],
    "health.failed": ["自检失败", "Check failed"],
    "health.prefix": ["issue 仓库前缀：", "Issue repo prefix: "],
    "health.owner": ["归属：", "Owner: "],
    "health.org": ["（组织）", " (organization)"],
    "health.account": ["（个人账号）", " (personal account)"],
    "health.gh": ["GitHub 连通与组织可见性", "GitHub reach and org visibility"],
    "health.gh.token": ["令牌身份 @", "Token as @"],
    "health.gh.scope": ["，scope：", ", scopes: "],
    "health.gh.noscopes": ["细粒度令牌不暴露 scope", "fine-grained token hides scopes"],
    "health.gh.unreachable": ["连不上 GitHub", "Cannot reach GitHub"],
    "health.okShort": ["已配置", "set"],
    "health.missing": ["没配", "missing"],
    "health.check.SESSION_SECRET": ["会话签名密钥", "Session secret"],
    "health.check.TEACHERS": ["教师邀请码", "Teacher codes"],
    "health.check.ADMIN_CODE": ["站长口令", "Admin code"],
    "health.check.GITHUB_TOKEN": ["GitHub 令牌", "GitHub token"],
    "health.check.WORK_ORG": ["issue 仓库归属", "Issue repo owner"],

    "review.comments": ["评论", "Comments"],
    "review.issues": ["issue", "Issues"],
    "review.cta": ["＋ 写评论 / issue", "＋ Comment or file issue"],
    "review.kicker": ["评论与本作品 issue", "Comments and issues for this work"],
    "review.empty.comments": ["还没有老师在这里留言。", "No teacher comments yet."],
    "review.empty.issues": [
      "这个作品还没有 issue。提一条会被归档到它自己的 GitHub 仓库。",
      "No issues yet. Each issue is filed in this work's own GitHub repo."
    ],
    "review.repo": ["仓库：", "Repo: "],
    "review.gate": ["教师登录后可以在这里写评论或提 issue。", "Log in as a teacher to comment or file an issue."],
    "review.gate.btn": ["用邀请码登录", "Log in with a code"],
    "review.seg.comment": ["写评论", "Comment"],
    "review.seg.issue": ["提 issue", "File issue"],
    "review.issue.title.ph": ["issue 标题（会显示在 GitHub 上）", "Issue title (shown on GitHub)"],
    "review.text.ph.comment": ["写给这个作品的意见", "Your feedback on this work"],
    "review.text.ph.issue": ["说清楚哪里有问题、怎么改，会作为 issue 正文", "Describe the problem and the fix. This becomes the issue body"],
    "review.send": ["发表", "Post"],
    "review.msg.empty": ["先写点内容", "Write something first"],
    "review.msg.busy": ["提交中", "Posting"],
    "review.msg.comment": ["已发表，谢谢反馈。", "Posted. Thank you."],
    "review.msg.issue": ["issue 已归档到该作品的 GitHub 仓库。", "Issue filed in this work's GitHub repo."],
    "review.msg.needTitle": ["issue 需要一个标题", "An issue needs a title"],
    "review.msg.fail": ["提交失败", "Failed"],
    "review.state.open": ["待处理", "Open"],
    "review.state.closed": ["已关闭", "Closed"],
    "review.open.github": ["在 GitHub 上查看 / 回复 ↗", "View / reply on GitHub ↗"],

    "admin.eyebrow": ["站长", "Admin"],
    "admin.title": ["站长后台", "Admin console"],
    "admin.lead": [
      "审核、隐藏或删除组员上传；把站内已有作品从页面上撤下。撤下只是隐藏，随时可以恢复。",
      "Review, hide or delete student uploads; take existing site works off the page. Removing only hides a work, and that can be undone."
    ],
    "admin.gate.title": ["需要站长身份", "Admin only"],
    "admin.gate.body": ["当前未登录或不是站长。用站长口令登录后即可管理上传与站内作品。", "You are not signed in as admin. Log in with the admin code to manage uploads and site works."],
    "admin.gate.btn": ["用口令登录", "Log in with code"],
    "admin.works.title": ["站内作品", "Site works"],
    "admin.works.desc": ["撤下后作品页不再显示，评论与 issue 记录都还在；点恢复即可回到站上。", "Removed works disappear from the works page; comments and issues stay. Restore anytime."],
    "admin.uploads.title": ["组员上传", "Student uploads"],
    "admin.uploads.desc": ["审核通过就会出现在作品页；隐藏只是从页面撤掉，删除会连文件一起删。", "Approved uploads appear on the works page. Hiding only removes them from the page; deleting also removes the file."],
    "admin.on": ["在站上", "Live"],
    "admin.off": ["已撤下", "Removed"],
    "admin.unfinished": ["未完成", "In progress"],
    "admin.bulk.unfinished": ["撤下全部未完成（{n}）", "Remove all incomplete ({n})"],
    "admin.bulk.none": ["没有未完成的任务需要撤下", "No incomplete works to remove"],
    "admin.bulk.busy": ["撤下中", "Removing"],
    "admin.hiddenTag": ["已隐藏", "Hidden"],
    "admin.hide": ["隐藏", "Hide"],
    "admin.show": ["显示", "Show"],
    "admin.remove": ["撤下", "Remove"],
    "admin.restore": ["恢复", "Restore"],
    "admin.delete": ["删除", "Delete"],
    "admin.view": ["看文件 ↗", "Open file ↗"],
    "admin.empty.works": ["没有作品数据。", "No works data."],
    "admin.empty.uploads": ["暂无上传。", "No uploads yet."],
    "admin.loading": ["载入中", "Loading"],
    "admin.confirm.delete": ["删除会连文件一起删掉，确定吗？", "Deleting also removes the file. Continue?"],
    "admin.err.removed": ["读撤下名单失败：", "Failed to load the removed list: "],
    "admin.err.uploads": ["读上传清单失败：", "Failed to load uploads: "],
    "admin.slug": ["slug：", "slug: "]
  };

  var lang = "en";
  try {
    var saved = localStorage.getItem("ce-lang");
    if (saved === "zh" || saved === "en") lang = saved;
    else lang = (document.documentElement.lang || "").toLowerCase().indexOf("zh") === 0 ? "zh" : "en";
  } catch (e) {}

  function t(key) {
    var entry = DICT[key];
    if (!entry) return key;
    return lang === "zh" ? entry[0] : entry[1];
  }
  function roleLabel(role) {
    return lang === "zh" ? LABEL[role] || LABEL.guest : LABEL_EN[role] || LABEL_EN.guest;
  }
  var state = { ready: false, role: "guest", name: null, can: {} };
  var listeners = [];

  function token() {
    try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; }
  }
  function setToken(value) {
    try { value ? localStorage.setItem(KEY, value) : localStorage.removeItem(KEY); } catch (e) {}
  }
  function emit() {
    listeners.forEach(function (fn) { try { fn(state); } catch (e) {} });
  }
  function apply(data) {
    state.ready = true;
    state.role = (data && data.role) || "guest";
    state.name = (data && data.name) || null;
    state.can = (data && data.can) || {};
    paint();
    emit();
  }

  async function request(path, options) {
    var opts = options || {};
    var headers = { "content-type": "application/json" };
    if (token()) headers.authorization = "Bearer " + token();
    var res = await fetch(API + path, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });
    var data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) {
      var err = new Error((data && data.error) || "请求失败（" + res.status + "）");
      err.status = res.status;
      throw err;
    }
    return data;
  }

  async function refresh() {
    if (!token()) { apply({ role: "guest" }); return state; }
    try {
      apply(await request("/api/session"));
    } catch (e) {
      if (e.status === 401) setToken("");
      apply({ role: "guest" });
    }
    return state;
  }

  async function login(code) {
    var data = await request("/api/session", { method: "POST", body: { code: code } });
    setToken(data.token);
    apply(data);
    return state;
  }

  async function logout() {
    try { await request("/api/session", { method: "DELETE" }); } catch (e) {}
    setToken("");
    apply({ role: "guest" });
  }

  /* ---------- 顶栏账户控件 ---------- */
  function icon(paths) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + paths + "</svg>";
  }
  var KEY_ICON = icon('<circle cx="8.5" cy="8.5" r="3.2"/><path d="M10.8 10.8 20 20"/><path d="M17 17l-2 2"/>');
  var OUT_ICON = icon('<path d="M10 5H6v14h4"/><path d="M14 8l4 4-4 4"/><path d="M18 12h-7"/>');

  function menuItems() {
    var items = [];
    if (state.can.admin) {
      items.push({ href: ADMIN, title: t("auth.admin"), note: t("auth.admin.note"), ext: false });
      items.push({ href: "artifacts", title: t("auth.comment"), note: t("auth.comment.note"), ext: false });
      items.push({ href: UPLOAD, title: t("auth.upload"), note: t("auth.upload.note"), ext: true });
      items.push({ action: "health", title: t("auth.health"), note: t("auth.health.note") });
    } else if (state.role === "teacher") {
      items.push({ href: "artifacts", title: t("auth.comment"), note: t("auth.comment.note"), ext: false });
    } else if (state.role === "member") {
      items.push({ href: UPLOAD, title: t("auth.upload"), note: t("auth.upload.note"), ext: true });
    }
    return items;
  }

  function innerHtml() {
    if (!state.ready || state.role === "guest") {
      return '<button class="acct-btn" type="button" data-acct="login" aria-label="' + esc(t("auth.login")) + '">' + KEY_ICON + "<span>" + t("auth.login") + "</span></button>";
    }
    var menu = menuItems();
    return (
      '<button class="acct-btn is-in" type="button" data-acct="toggle" aria-expanded="false" aria-haspopup="menu">' +
      '<span class="acct-badge ' + state.role + '">' + roleLabel(state.role) + "</span>" +
      '<span class="acct-name">' + esc(state.name || "") + "</span>" +
      '<span class="acct-caret" aria-hidden="true">▾</span></button>' +
      '<div class="acct-menu" role="menu" hidden>' +
      '<p class="acct-who">' + roleLabel(state.role) + " · " + esc(state.name || "") + "</p>" +
      menu.map(function (m) {
        if (m.action) {
          return '<button role="menuitem" type="button" data-acct-action="' + m.action + '">' +
            "<b>" + m.title + "</b><small>" + m.note + "</small></button>";
        }
        return '<a role="menuitem" href="' + m.href + '"' + (m.ext ? ' target="_blank" rel="noopener"' : "") + ">" +
          "<b>" + m.title + "</b><small>" + m.note + "</small></a>";
      }).join("") +
      '<button role="menuitem" type="button" data-acct="logout">' + OUT_ICON + "<b>" + t("auth.logout") + "</b></button>" +
      "</div>"
    );
  }

  function bind(host) {
    var loginBtn = host.querySelector('[data-acct="login"]');
    if (loginBtn) loginBtn.addEventListener("click", openLogin);

    var toggle = host.querySelector('[data-acct="toggle"]');
    if (toggle) {
      toggle.addEventListener("click", function (ev) {
        ev.stopPropagation();
        var menu = host.querySelector(".acct-menu");
        var open = menu.hasAttribute("hidden");
        menu.toggleAttribute("hidden", !open);
        toggle.setAttribute("aria-expanded", String(open));
      });
    }
    var out = host.querySelector('[data-acct="logout"]');
    if (out) {
      out.addEventListener("click", async function () {
        await logout();
        closeLogin();
        toast(t("auth.toast.out"));
      });
    }
    host.querySelectorAll("[data-acct-action]").forEach(function (btn) {
      btn.addEventListener("click", function () { openHealth(btn.getAttribute("data-acct-action")); });
    });
  }

  function paint() {
    var host = document.querySelector(".acct");
    if (!host) return;
    host.innerHTML = innerHtml();
    bind(host);
  }

  function mount() {
    ensureCss();
    if (!document.querySelector(".acct")) {
      var host = document.createElement("div");
      host.className = "acct";
      var nav = document.querySelector(".site-head .nav");
      var wrap = document.querySelector(".site-head .wrap");
      if (nav && nav.parentNode) nav.appendChild(host);
      else if (wrap && wrap.parentNode) wrap.appendChild(host);
      else document.body.insertBefore(host, document.body.firstChild);
    }
    paint();
  }

  /* ---------- 登录对话框 ---------- */
  function openLogin() {
    closeLogin();
    var wrap = document.createElement("div");
    wrap.className = "ce-modal";
    wrap.innerHTML =
      '<div class="ce-modal-card" role="dialog" aria-modal="true" aria-labelledby="ce-modal-title">' +
      '<button class="ce-modal-x" type="button" aria-label="' + (lang === "zh" ? "关闭" : "Close") + '">×</button>' +
      '<h2 id="ce-modal-title">' + t("auth.modal.title") + "</h2>" +
      '<p class="ce-modal-lead">' + t("auth.modal.lead") + "</p>" +
      '<form class="ce-modal-form">' +
      '<input class="ce-input" name="code" type="text" autocomplete="one-time-code" placeholder="CE-XXXX-XXXX" required>' +
      '<button class="ce-submit" type="submit">' + t("auth.modal.submit") + "</button>" +
      "</form>" +
      '<p class="ce-modal-msg" role="status"></p>' +
      "</div>";
    document.body.appendChild(wrap);
    document.body.classList.add("ce-locked");

    var input = wrap.querySelector(".ce-input");
    var msg = wrap.querySelector(".ce-modal-msg");
    var submit = wrap.querySelector(".ce-submit");

    wrap.addEventListener("click", function (ev) { if (ev.target === wrap) closeLogin(); });
    wrap.querySelector(".ce-modal-x").addEventListener("click", closeLogin);
    document.addEventListener("keydown", escToClose);

    wrap.querySelector("form").addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var code = input.value.trim();
      if (!code) return;
      submit.disabled = true;
      msg.textContent = t("auth.modal.busy");
      msg.className = "ce-modal-msg";
      try {
        await login(code);
        closeLogin();
        toast(t("auth.toast.in") + roleLabel(state.role) + " · " + state.name);
        if (state.can.admin) setTimeout(function () { toast(t("auth.toast.admin")); }, 3400);
      } catch (e) {
        msg.textContent = e.message || t("auth.modal.failed");
        msg.className = "ce-modal-msg is-bad";
        submit.disabled = false;
      }
    });

    setTimeout(function () { input.focus(); }, 40);
  }

  function escToClose(ev) { if (ev.key === "Escape") closeLogin(); }

  var motionReduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  /* 退场走完再摘元素；与 review.css 的 --m-surface(150ms) 对齐，220ms 是兜底 */
  function exitThenRemove(el) {
    if (!el) return;
    if (motionReduce) { el.remove(); return; }
    el.classList.add("is-closing");
    var gone = false;
    var fin = function () { if (gone) return; gone = true; el.remove(); };
    el.addEventListener("transitionend", fin, { once: true });
    window.setTimeout(fin, 220);
  }

  function closeLogin() {
    exitThenRemove(document.querySelector(".ce-modal"));
    document.body.classList.remove("ce-locked");
    document.removeEventListener("keydown", escToClose);
  }

  var toastTimer = null;
  function toast(text) {
    var el = document.querySelector(".ce-toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "ce-toast";
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("is-on"); }, 3400);
  }

  /* ---------- 站长系统自检 ---------- */
  function closeHealth() {
    exitThenRemove(document.querySelector(".ce-health"));
    document.body.classList.remove("ce-locked");
  }

  function checkLabel(c) {
    var key = "health.check." + c.key;
    var text = t(key);
    return text === key ? c.label : text;
  }

  function healthRow(ok, label, note, unknown) {    var cls = unknown ? "is-warn" : ok ? "is-ok" : "is-bad";
    var mark = unknown ? "?" : ok ? "✓" : "✗";
    return '<div class="ce-health-row ' + cls + '">' +
      '<span class="ce-health-mark">' + mark + "</span>" +
      '<span class="ce-health-text"><b>' + label + "</b><small>" + esc(note) + "</small></span>" +
      "</div>";
  }

  async function openHealth() {
    closeHealth();
    var wrap = document.createElement("div");
    wrap.className = "ce-modal ce-health";
    wrap.innerHTML =
      '<div class="ce-modal-card" role="dialog" aria-modal="true" aria-label="' + t("health.title") + '">' +
      '<button class="ce-modal-x" type="button" aria-label="' + (lang === "zh" ? "关闭" : "Close") + '">×</button>' +
      "<h2>" + t("health.title") + "</h2>" +
      '<p class="ce-modal-lead">' + t("health.lead") + "</p>" +
      '<div class="ce-health-body"><p class="ce-empty">' + t("health.checking") + "</p></div>" +
      "</div>";
    document.body.appendChild(wrap);
    document.body.classList.add("ce-locked");
    wrap.addEventListener("click", function (ev) { if (ev.target === wrap) closeHealth(); });
    wrap.querySelector(".ce-modal-x").addEventListener("click", closeHealth);

    var body = wrap.querySelector(".ce-health-body");
    try {
      var data = await request("/api/health");
      var gh = data.github || {};
      var ghNote;
      var ghUnknown = false;
      if (!gh.reachable) {
        ghNote = gh.reason || t("health.gh.unreachable");
      } else {
        ghNote = t("health.gh.token") + gh.login + "（" + gh.type + "）" +
          t("health.gh.scope") + (gh.scopes || t("health.gh.noscopes"));
        if (gh.seesOrg === false) ghNote += "；" + (gh.orgProblem || "无法确认组织");
        if (data.canCreateRepo === null) ghUnknown = true;
      }

      body.innerHTML =
        data.checks.map(function (c) { return healthRow(c.ok, checkLabel(c), c.note); }).join("") +
        healthRow(gh.reachable && gh.seesOrg !== false, t("health.gh"), ghNote, ghUnknown) +
        '<p class="ce-health-verdict ' + (data.ok ? "is-ok" : "is-bad") + '">' +
        (data.ok ? t("health.ok") : t("health.bad")) +
        "</p>" +
        '<p class="ce-health-foot">' + t("health.prefix") + esc(data.repoPrefix) + "　" + t("health.owner") +
        esc(data.inOrg ? data.org + t("health.org") : data.org + t("health.account")) + "</p>";
    } catch (e) {
      body.innerHTML = '<p class="ce-modal-msg is-bad">' + esc(e.message || t("health.failed")) + "</p>";
    }
  }

  function ensureCss() {
    if (document.querySelector("link[data-ce-auth]")) return;
    // 版本号跟着 session.js 自己的 ?v= 走，避免样式表被缓存卡住
    var self = document.querySelector('script[src*="session.js"]');
    var ver = (self && self.src.match(/[?&]v=(\d+)/)) || [];
    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "assets/review.css?v=" + (ver[1] || "1");
    link.setAttribute("data-ce-auth", "1");
    document.head.appendChild(link);
  }

  window.CE = window.CE || {};
  window.CE.i18n = {
    t: t,
    lang: function () { return lang; },
    roleLabel: roleLabel
  };

  // 站点切换语言时，账户控件与打开中的对话框一起换语言
  document.addEventListener("ce:langchange", function (ev) {
    var next = ev && ev.detail && ev.detail.lang;
    lang = next === "zh" ? "zh" : "en";
    paint();
    var modal = document.querySelector(".ce-modal");
    if (modal) {
      var isHealth = modal.classList.contains("ce-health");
      closeLogin();
      closeHealth();
      if (isHealth) openHealth();
      else openLogin();
    }
    emit(); // 让评论抽屉、站长后台跟着重绘
  });

  window.CE.auth = {
    api: API,
    token: token,
    login: login,
    logout: logout,
    refresh: refresh,
    request: request,
    openLogin: openLogin,
    state: function () { return state; },
    onChange: function (fn) { listeners.push(fn); if (state.ready) fn(state); }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { mount(); refresh(); });
  } else {
    mount();
    refresh();
  }

  /* 首屏可能早于站点语言初始化：加载完成后再对一次账户控件文案，
     避免英文页面上出现中文「登录」。 */
  window.addEventListener("load", function () {
    try {
      var stored = localStorage.getItem("ce-lang");
      var docLang = (document.documentElement.lang || "").toLowerCase();
      var next = stored === "zh" ? "zh" : (stored === "en" ? "en" : (docLang.indexOf("zh") === 0 ? "zh" : "en"));
      if (next !== lang) { lang = next; paint(); }
    } catch (e) { /* 隐私模式忽略 */ }
  });
})();
