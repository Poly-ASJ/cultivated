# 更新记录（稠密版）

一行讲清改了什么、动了哪些文件、怎么验的。给人看的摘要版本在 `site/changelog.html`；
v162 及更早只记在那页上，这里从 v163 起记。

部署时强制：`tools/ce.mjs deploy` 会检查这里有没有目标版本号的条目，没有就拒绝发布
（站点页面和资源完全没变时豁免）。条目格式：两井号 + 版本号 + 破折号 + 日期，下面跟几条要点。

## 0.10.3 — 2026-12-15

动效：九处手感、无障碍与性能修复（构建 285）

- `site/assets/app.js`：拖动顶栏选中胶囊后松手改为过渡落位（原来瞬移），跳页推迟到过渡走完；`prefers-reduced-motion` 下保持原来的直接跳转。
- `site/assets/review.css` / `review.js` / `session.js`：评论抽屉与登录、自检弹窗补退场（进 200ms / 出 150ms）；抽屉由 24px 位移改为按自身宽度 `translateX(100%)`，用 `@starting-style` + `allow-discrete` 实现。
- `site/assets/motion.css`：卡片悬停抬起改用 `translate` 承载，绕开 `.reveal.in` 的 `transform: none` 压制；`--m-ease-out` 并入 `--m-ease-expo`；退场曲线改用强 ease-out；骨架屏时长改引用 `--m-shimmer`。
- `site/assets/motion.js`：首屏文案不再被 `.reveal.instant` 中途掐断；删除从未被创建的 `.nav-pill` 清除代码，`setupNavPill` 改名 `centerActiveNavTab`。
- `site/assets/style.css`：缩略图与成员卡的悬停位移补上 `prefers-reduced-motion: no-preference` 门控；禁脚本时写死在 HTML 里的 6 张 `.reveal` 卡片不再永久透明。
- `site/assets/toc-rail.js`：目录竖条不再逐帧读 `scrollHeight`、写 `block-size`，高度只在换段时更新。
- `tools/check-site.mjs`：`rail` 与 `reduced` 两项的页面键由过期的 `evidence` 改为 `paper-trail/index`，两项此前一直空跑。
- 校验：`node tools/ce.mjs check` 绿；`node --test tools/tests/*.test.mjs` 115 项全过；`check-design` 全走 token；`check-site` 10 项 9 通过（`datanote` 为既有失败，基准提交上同样未达标）。
## 0.10.2 — 2026-12-14

支持与鸣谢页：学校与手册背后的三家机构（构建 284）

- 新增 `site/support.html`：学校（全名照用户给的写法）与校徽，加手册背后的 FAO、YUNGA、Sida 三张卡片，末尾一段写明它们没有审过、也没有资助这个站。
- `site/assets/img/school-crest.webp` / `.jpg`：用户提供的高清校徽，按图案边界裁成方形、缩到 640px，背景染成 `--bg`（#faf9f5），落在页面上没有色块接缝。
- `site/assets/content.js`：新增 k1625–k1648 共 24 条中英词条，全部走 `tools/i18n-set.mjs` 写入。
- `site/_partials/footer.html` 与 15 页页脚：About 列加 Support 入口；`tools/sync-shell.mjs` 的顶栏名单补 `support.html`。
- `tools/lib/seo-pages.mjs`：新页进分享标签与 sitemap；`tools/ce.mjs shoot` 页面表补 `support.html`。根目录与 `site/README.md` 的页面表各补一行。
- 校验：`node tools/ce.mjs check` 绿；`node --test tools/tests/*.test.mjs` 115 项全过；手机 390 与桌面 1440 两档、中英各截图人工比对，页脚入口中英都对；线上 `/support` 实测 200 且内容齐全。

## 0.10.1 — 2026-12-13

动态图片版本戳、截图覆盖面与基线稳定性（构建 279）

- `assets/app.js`、`assets/preview.js` 里写死的 `ASSET_V = "?v=68"` 改成从脚本自己的地址取当前构建号：动态拼出的缩略图、证据图、账单切片跟着版本走；本地开发没有版本号时留空，不拼坏地址。
- `ce.mjs shoot` 的页面表从 4 页扩到 10 页（首页、纸迹、原始记录、成果库、三个阶段页、关于我们、反馈、更新日志），文件名里的斜杠换成短横线。
- 截图统一用 `prefers-reduced-motion: reduce`：入场淡入会让同一页两次截图不一致，基线必须可重复（上一版 team 页因此误报过一次）。
- 视觉基线按 10 页重建（24 张）。
- 校验：`node tools/ce.mjs check` 绿；`shoot --diff` 连续两次与基线一致；线上动态图地址带当前构建号。

## 0.10.0 — 2026-12-13

team 页仓库结构图中英双份（构建 276）

- 结构图原来是纯中文、不跟语言切换：英文读者会看到整屏中文注释，关 JS 时也一样。现在中英各一份 `<pre>`，默认显示英文，`html[lang="zh-CN"]` 时换成中文；CSS 只有两条规则，不参与词表换文。
- `data-lang-boot` 顺带在首帧把 `html lang` 设好（存过 zh 的读者），中文读者不会先看到英文结构图再跳。
- 校验：`node tools/ce.mjs check` 绿；闸门测试 7 条全过；本地实测：关 JS 时 team 页正文汉字数 1（只剩切换按钮的「中」），选过中文时结构图与正文都是中文。

同版本补：账本月份标签中英切换（构建 277）

- 纸迹页与气候页的月份标签原来是写死的中文（9 月、10 月…），关 JS 或英文读者都会看到中文，也不跟语言切换。改成词条 k1577–k1580（zh 9 月 / en Sep），行内兜底写英文；`aria-label` 同步改成 Bill months。
- 校验：`node tools/ce.mjs check` 绿；本地关 JS 时纸迹页正文只剩语言切换按钮的「中」，月份标签为 Sep / Oct / Nov / Dec。

同版本补：属性双语与词表整并（构建 278）

- 图片 alt、图标按钮 aria-label、卡片 title 接入词表：新增 `data-i18n-alt` 与 `data-i18n-aria` 两种属性键，`app.js` 换文时一起换；36 个中文属性写成英文兜底（k1581–k1616），中文读者仍能切回中文。
- 新增 `tools/i18n-attrs.mjs`（`--check` / `--write`）：属性表与英文译文放在工具里，键号自动分配，重复跑只补缺。
- 修扫描面：`tools/sync-fallback.mjs` 只认 `data-i18n` 与 `data-i18n-title`，不再把 `data-i18n-alt/-aria/-tip` 当正文改写（否则带图标的按钮内文会被冲成空白）。
- 词表整并：`node tools/i18n-clean.mjs --write`，835 → 810 条，死词 0、重复 0，4 处引用改到规范键；`check-copy --accept` 接受真实改动后的数字基线。
- 校验：`node tools/ce.mjs check` 绿；17 个测试文件全过；`sync-fallback --check` 漂移 0。

## 0.9.9 — 2026-12-13

图片减负：WebP、宽高与按需加载（构建 273）

- 新增 `tools/gen-webp.py`：扫描 HTML/JS/CSS 实际引用的图片并转 WebP（质量 84），原 JPG 保留；清单写到 `.scratch/img-manifest.json`。
- 新增 `tools/rewrite-images.mjs`：给 5 个页面的 38 个 `<img>` 补 `width`/`height`，非首屏图加 `loading="lazy"`，`src` 指向同名 `.webp`，`onerror` 回退到 `.jpg`。不包 `<picture>`：`display:contents` 在 flex 容器里会改变 gap，`display:block` 又给 hidden 的图留下空档。
- `style.css` 的 `img` 基类补 `height: auto`：只加宽高属性时 `max-width:100%` 只压宽度、高度按属性值走，图会被拉长（本地两版逐像素比对时抓到并修掉）。
- 账本月份图改为按需加载：默认只加载当月那张，其余月份写 `data-src`，点标签再取；无 JS 时仍显示 9 月那张。`assets/app.js` 的 `pick()` 在显示前补 `src`。
- 孤儿资源规则补一条：同名 WebP 存在时 JPG 视为格式兜底，不算孤儿；不补的话 `ce tidy` 会删掉回退用的原图。
- 数据文件：`assets/data.js`、`assets/missions-data.js` 里 20 处封面与插图改指 `.webp`（对应文件已生成，`dataRefsExist` 通过）。
- 校验：`node tools/ce.mjs check` 绿；`node --test tools/tests/*.test.mjs` 17 个文件全过；Playwright 把 HEAD 与当前树同页面各拍一遍，12 组页面/视口布局签名完全一致；纸迹页首屏图片请求从 7 个 2,367KB 降到 2 个 831KB。
- 视觉基线已按当前版本重建（旧基线还是改名前的页面名单，比对会误报）。

同版本补：英文兜底与首帧闸门（构建 274）

- 静态兜底从中文换成英文：`tools/sync-fallback.mjs` 扩到全站页面与 `_partials`，新增 `--lang`（默认 en）；两轮共写入 1000 余处，含页面标题、导航、页脚与正文。站点默认英文，静态 HTML 与 `<html lang="en">` 从此一致。
- 修扫描顺序：外层节点带 `data-i18n-tip`（导航链接就是这样）时不再跳过里面的文字节点，导航标签第一次真正换成英文。
- 首帧闸门只对中文读者生效：每页 `<head>` 新增 `data-lang-boot` 内联脚本，读 localStorage 的 `ce-lang`，命中 zh 才挂 `data-lang="zh"`；`style.css` 的闸门选择器加上这个条件，`app.js` 切语言时同步 `data-lang`。英文读者不再等脚本执行才看见文字。
- 测试：`tools/tests/i18n-gate.test.mjs` 增加「每页都有 lang-boot」「app.js 同步 data-lang」两条，闸门选择器断言同步更新（7 条全过）。
- 校验：`node tools/ce.mjs check` 绿；17 个测试文件全过；关 JS 抽查 4 页，标题与正文为英文（只剩语言切换按钮上的「中」）；localStorage 存 zh 时标题与正文切回中文。

同版本补：未确认的本地素材不再随发布上线（构建 275）

- `site/files/evidence/room/` 是 11 月再生纸组装的过程照，未入 git、页面零引用，但发布时整棵拷贝会把它带上线（实测线上 200）。把它加入 `tools/lib/site-model.mjs` 的 `LOCAL_ONLY`：发布树与 `pending` 都按这份名单过滤，本机原图保留，确认要公开时再移出名单。
- 校验：`node --test tools/tests/site-model.test.mjs tools/tests/release-gates.test.mjs` 19 项全过；发布后线上该路径回到 404，页面不受影响。

## 0.9.8 — 2026-12-11

阶段页链接去掉 `?phase=` 参数（构建 270）

- 阶段页从 build 266 起各自独立（`stages/our-climate`、`our-food`、`our-world`），`?phase=` 是旧的单页切换留下的：首页两个入口、成果库两张阶段卡、Our World 故事页的回链都还带着它，打开后 URL 多一串没用的参数。
- `site/assets/app.js` 的 `setupBadgePhases()` 不再读 `location.search` 的 `phase`，也不再按 URL（含 `#phase-hub`）决定加载后滚不滚；当前阶段高亮仍按 `badgePhases` 的日期算，页头「跳到当前阶段」按钮照旧滚到那张卡。
- 回链 `artifacts?phase=world` 改成 `artifacts`，成果库默认高亮当前阶段。
- 改 `site/index.html`、`site/artifacts/index.html`、`site/stages/our-world/full-story.html`、`site/assets/app.js`、`HANDOFF.md`。
- 校验：`node tools/ce.mjs check` 通过；线上三处入口与 `stages/our-climate` 的 URL 不再带 `?phase=`。

同版本补：任务详情「读完整故事」指向已搬走的页面（构建 270，与上面同一版）

- 修死链：\`site/assets/missions-data.js\` 两处 \`href: "story-our-climate"\`（L3 任务详情的「读完整故事 →」与第十节的链接）改指 \`stages/our-climate/full-story\`。该页 v254 已随完整故事搬进阶段目录，链接没跟上，点开是 GitHub Pages 404。
- 旧地址补跳转桩：新增 \`site/story-our-climate.html\`，自动跳到 \`stages/our-climate/full-story\`，带 canonical 与 noindex；写法和 v266 给 \`artifacts/our-*\` 留的跳转桩一致，外部旧书签不再 404。
- 校验补一道：\`tools/lib/validators.mjs\` 新增 \`dataLinksExist\`，扫 \`assets/data.js\` 与 \`assets/missions-data.js\` 里的 href，按站点根解析后必须存在。这些链接由页面脚本渲染，原来的链接校验只扫静态 HTML，所以 \`check\` 全绿、线上照样 404。
- 测试：\`tools/tests/validators.test.mjs\` 新增一条用例，覆盖「数据文件指向不存在页面」被拦下。
- 校验：\`node --test tools/tests/*.test.mjs\` 113 项全过；\`node tools/ce.mjs check\` 绿；线上 \`story-our-climate\` 返回 200 并跳转，\`missions-data.js\` 里旧地址 0 处、新地址 2 处。

同版本补：成果库页头「跳到当前阶段」补回按钮外观（构建 271，与上面同一版）

- 那枚按钮是裸 `.btn`（没带 `.btn-lime` / `.btn-ghost`），而 `.btn` 基类只给了一条透明边、没设底色和字色，浏览器就把 `<button>` 的默认灰底（#efefef）、纯黑字直接画了出来：暖米白页面上一块冷灰，和全站配色对不上，也没有看得见的边。
- `site/assets/style.css` 的 `.btn` 基类补成设计系统 §8 的次按钮配方：`--surface` 底 + `--line` 描边 + `--ink` 字色；悬停只把描边提到 `--line-strong`，不做位移。
- `.btn-ghost` 显式写成透明底 + 透明边，`.btn-lime` 描边取 `--ink`（与自身底色同色），首页与阶段页的主按钮、故事页的幽灵按钮外观不变。
- 改 `site/assets/style.css`（HTML 不动，仍是 `<button class="btn" data-jump-phase>`）。
- 校验：`node tools/check-design.mjs` 通过（设计值全走 token）；`node tools/ce.mjs check` 通过；用 Playwright 把旧 CSS 注入页面、逐页拉 `.btn` 的计算样式对比，只有成果库这一枚变化（灰底/纯黑 → 白底/暖灰边/墨色字），其余页面两处属性差异（描边色 = 底色）像素上不可见。

同版本补：对外可见三件套与更新日志补到最新（构建 272）

- 分享预览：新增 `tools/gen-seo.mjs` 与 `tools/lib/seo-pages.mjs`，给 13 个可收录页写入 canonical、og、twitter 标签；封面 `site/assets/img/og-cover.png`（1200×630）由 `tools/gen-og-cover.py` 生成，颜色取纸色、墨色与陶土色。跳转桩、站长页、预览页不加分享标签。
- 站点地图：同一份页面清单生成 `site/sitemap.xml`，13 个 URL；GitHub Pages 项目站的 robots.txt 在域名根目录，不归本站管，所以只做 sitemap。
- 404：新增 `site/404.html`，品牌页头 + 三个入口 + noindex，不动全站导航。
- 更新日志页：补「0.9.0 到 0.9.8」阶段与 7 条说明（0.9.2–0.9.8），标题从「一百六十多个版本」改为「两百七十多个版本」，与构建号一致；新词条 k1568–k1576，k0444 改写。
- 描述 meta：13 个页面的 description 换成与分享描述同源的英文，搜索摘要和分享摘要不再两份说法；changelog 页那句「从 0.3.0 到 0.4.1」的过期范围一并换掉。
- 校验：`node tools/ce.mjs check` 绿；`node --test tools/tests/*.test.mjs` 17 个文件全过；`sync-fallback --check` 漂移 0；`gen-seo --check` 无漂移。

## 0.9.7 — 2026-12-11

上传通道收尾：修好反馈跨域、补使用说明、加自测（构建 267）。

- 修 bug：站点改名后 feedback.mjs 只放行旧域名 poly-asj-cultivated.github.io，线上反馈表单的跨域预检一直被打回。放行来源改为 https://poly-asj.github.io，旧域名保留一档。
- 上传页重写说明：标题下加「要码 → 传 → 等」三步；删掉「视频也能传」的误导（6MB 卡死视频），改成「视频和超大文件发 Shawn」；成功提示改成「几十秒后刷新成果库就能看到」；清单没写进去时显示半成功警告（以前 listed:false 也报「交好了」）。
- upload.mjs：体积提示用真实上限常量；写仓库异常带上原因；半成功返回 warning。
- session.mjs：仓库名改 Poly-ASJ/cultivated；上传通知里的链接从旧域名 + 不存在的 works.html 改成 /artifacts/。
- 新增 tools/upload-selftest.mjs：11 项公开检查（路由、鉴权、跨域），带 CE_UPLOAD_CODE 可跑真登录；新增 .github/workflows/upload-health.yml 每天 06:00 跑一次。
- 主站成果库「组员入口」下补一句门槛说明（k1567，中英各一）。
- 新增 docs/上传通道运维.md：发码、换密钥、故障对照、发布纪律。
- 上传站已用 Netlify CLI 发布（3 个文件 + 9 个函数）；自测 11 项全过。
- 校验：node --test netlify/tests/*.test.mjs 10 项全过；node --test tools/tests/*.test.mjs 112 项全过；node tools/ce.mjs check 绿。

同版本补：上传体验——多文件、封面、随时可改（构建 268）

- 一个作品现在最多 4 个文件 + 1 张封面：新建后可以在上传页继续加文件、单独传封面，或从已有文件里点「设为封面」。
- 新增「我交过的」列表与作品编辑器：本人随时改标题、说明、联合作者、封面，加删文件，藏起来（软删除，站长可恢复）。
- 新增接口 /api/mine（我的提交）与 /api/work（改作品）；/api/upload 支持 workId 与 role=cover；老数据读时自动补成新形状，不需要迁移。
- 主站作品卡与阅读器接上多文件：有封面的上传在阅读器里显示大图或逐页预览，下载列表列出全部文件；既没封面也没预览的作品（zip 等）直接开原文件，不再误开别人的作品。
- 管理页删除作品时会把它的几个文件一起删，不留孤儿文件。
- 上传站已发布（2 个页面 + 10 个函数），自测 13 项全过；新增 netlify/tests/work.test.mjs 8 项（权限、封面校验、软删除、删文件与 blob 清理）。
- 校验：netlify 测试 18 项全过；tools 测试 112 项全过；node tools/ce.mjs check 绿。

同版本补：成果库三张阶段卡悬停浮起（构建 269）

- 成果库顶部 01 / 02 / 03 三张阶段卡，鼠标悬停时整卡上移 8px 并浮起一层柔和投影；当前阶段卡保留陶土色描边。触屏设备不触发，`prefers-reduced-motion` 下只留投影、不做位移。
- 修了一个一直没生效的 hover：入场动画 `.ce-motion .reveal.in` 的 `transform: none` 特异性高于 `.entry:hover`，这几张卡过去悬停只换描边、根本没有位移。现在位移改走独立的 `translate` 属性，与入场的 `transform` 互不覆盖；过渡里补上 `box-shadow`，时长走 `--m-move`，错峰延迟只留在入场那两项。
- 只改 `site/assets/motion.css`（新增 #6b 一节），未动 HTML 与文案。同一个 bug 也压着首页和其它带 `.reveal` 的卡片，这次按需求只改这三张，没有顺手扩大到全站。
- 校验：`node tools/check-design.mjs` 绿（121 个 token 全覆盖）；`node tools/ce.mjs check` 绿（17 个测试文件）；Playwright 实测 1440 / 390 与减少动效三种状态下计算样式符合预期。

## 0.9.6 — 2026-12-10

原始记录页改三层分类，账单按商家拆开（构建 264）：

- 顶层固定「账单 / 骑车记录 / 步数」；点账单才长出第二行「全部 / 骑车 / 地铁」，点骑车或地铁再长出第三行商家，最多三行，默认停在账单 → 全部。
- 账单内容换成 9–12 月的支付宝逐笔流水，按月切成 9 张；骑车分美团 31 笔、哈啰 19 笔、滴滴沿用原有 4 张账单裁切；地铁分广州城市通 22 笔、微信智慧出行 21 笔、全国一卡通 41 笔。全部是原图裁切，金额和日期没改。
- 证据页「交通账本」卡改叫「账单」，说明改成 9–12 月按商家拆开。
- 新增 site/files/evidence/bills/ 14 张切片图；assets/app.js 加级联切换，支持 #rides / #steps 锚点直达。
- 校验：node tools/ce.mjs check 绿（17 个测试）；check-design.mjs 121 个 token 全绿；无头浏览器实测三层点击、9 张账单图全部加载、无 JS 报错。

同版本修复：URL 结构与命名（构建 265）

- 部署脚本的线上地址跟上组织改名：tools/ce.mjs 的 LIVE 从 poly-asj-cultivated.github.io 改为 poly-asj.github.io；页脚模板、team 页与其余页面里的 GitHub 地址一并换到 Poly-ASJ。不修的话 deploy 最后一步会轮询一个已 404 的域名，发布成功也报失败。
- Food / World 两个阶段页的「看完整故事」原本都指向 Climate 的故事（复制页面时没改），改为各自的 full-story；这两页的完整故事此前入链为 0。
- 全站 29 处 href 去掉 .html 后缀，与导航、页脚的裸地址写法统一；改前逐个验证目标文件存在。
- admin.html：自带导航的「作品库」改用主站词表键 k0442「成果库」，并加 noindex；k1226 成为死词（未清理）。
- team.html：仓库结构段按磁盘真实结构重写（原来写的 story-our-climate.html 不存在，更新日志停在 v118）；k1003 从「看这 118 版」改为「看每一版」，兜底已同步。
- 删空的 site/files/leo-andrew-paper/；room/ 未入 git、bike2/ 与 preview/cn、preview/en 零引用但保留，数据等确认后再删。
- 校验：node tools/ce.mjs check 绿（17 个测试文件、链接完整、JS 语法、CSS 配平、文案无残留）。

同版本修复：URL 结构与命名（构建 265）

- 部署脚本的线上地址跟上组织改名：tools/ce.mjs 的 LIVE 从 poly-asj-cultivated.github.io 改为 poly-asj.github.io；页脚模板、team 页与其余页面里的 GitHub 地址一并换到 Poly-ASJ。不修的话 deploy 最后一步会轮询一个已 404 的域名，发布成功也报失败。
- Food / World 两个阶段页的「看完整故事」原本都指向 Climate 的故事（复制页面时没改），改为各自的 full-story；这两页的完整故事此前入链为 0。
- 全站 29 处 href 去掉 .html 后缀，与导航、页脚的裸地址写法统一；改前逐个验证目标文件存在。
- admin.html：自带导航的「作品库」改用主站词表键 k0442「成果库」，并加 noindex；k1226 成为死词（未清理）。
- team.html：仓库结构段按磁盘真实结构重写（原来写的 story-our-climate.html 不存在，更新日志停在 v118）；k1003 从「看这 118 版」改为「看每一版」，兜底已同步。
- 删空的 site/files/leo-andrew-paper/；room/ 未入 git、bike2/ 与 preview/cn、preview/en 零引用但保留，数据等确认后再删。
- 校验：node tools/ce.mjs check 绿（17 个测试文件、链接完整、JS 语法、CSS 配平、文案无残留）。

同版本第三改：URL 结构重排（构建 266）

- 纸迹统一到 /paper-trail：evidence.html 搬成 paper-trail/index.html（补 <base href="../">），旧 /evidence 留跳转桩。
- 成果库列表页从 artifacts.html 搬进 artifacts/index.html，消除「页面与同名目录并存」的歧义；/artifacts 地址不变。
- 三个阶段页从 artifacts/our-* 搬到 stages/our-*（它们是阶段页，不是成果），6 个旧地址各留跳转桩。
- 顶栏/页脚模板、admin 自带导航、app.js 的 evidence#raw 与预取列表、mission.js 的返回链接同步到新地址。
- 工具链同步：validators 导航断言、sync-shell 的 TABS/TARGETS/activeTab、ce.mjs 截图页表、check-site 窄屏页表、page-facts 的干净地址回落、3 个测试夹具。
- team 页仓库结构、README、AGENTS.md 的路径示例同步；AGENTS.md 事实口径的域名改成新地址。
- 校验：node --test tools/tests/*.test.mjs 112 项全过；node tools/ce.mjs check 绿。
- 兼容：/evidence 与 /artifacts/our-* 共 7 个旧地址由跳转桩兜住；/artifacts.html 不再单独存在（站内早已不用该写法）。

## 0.9.5 — 2026-12-08

首页第三节换成行式家族（构建 261）：

- 首页「纸迹 / 成果库 / 关于我们」原本和上一节共用同一套 `.entries` 三张等高卡片，往下滚两节长得一模一样。改成 `.rows` 行式列表：标题在左，分类与一句说明在右，竖向更省，和上一节的卡片网格形成可辨的两种版式（票 08 的落地）。
- 图表侧补一条注释：数值固定右对齐到轨道右缘，不跟着短条走，否则 6.4% 那行的数字会挤在左侧看不见（只改注释，行为沿用 v260 已发布版本）。
- 校验：`node tools/ce.mjs check` 绿（链接 / JS 语法 / CSS 配平 / 文案）；`check-design.mjs` 121 个 token 全绿；`check-copy.mjs` 问题 0。

截图比对后补同版本修复（构建 263）：

- `shoot --diff` 只截首屏、看不到第三节，补拍第三节区域后发现手机端分类词和长说明叠字、桌面端三行不对齐。只改 `style.css`：窄屏把第二个长说明放进独立一行、分类词靠右，桌面端三列定宽对齐；不改 HTML/JS。
- 验证：补拍手机端与桌面端第三节截图，确认不再叠字、页面报错 0；`check-design.mjs` 与 `ce.mjs check` 绿。没有在真机点按验证。

## 0.9.4 — 2026-12-08

账单证据换成按月拼接图（构建 258）：

- 从手机相册两张微信账单长截图（34,588px / 24,418px）里逐行定位，按「图标色簇 + 名称」筛出六个交通商户：江苏交通一卡通、微信支付智慧出行、哈啰骑行、美团、滴滴出行、广州城市通乘车，排除便利店、麦当劳、腾讯、抖音、QQ 音乐等非交通消费，也排除了被蓝图标误伤的「杭州深度求索」AI 订阅。
- 共 151 条：9 月 45、10 月 12、11 月 66、12 月 28；每条单独裁成「图标 + 商户 + 日期时间 + 金额」一行，行距 26px 重新拼接，**按月分成四张**（9/10/11/12），不再是一张三万像素的长条。
- 替换 `ledger.jpg`：证据页侧栏、气候页任务卡缩略图、气候页结论大图、`data.js` 封面、`missions-data.js` 两处、full-story 全部改为按月版本；证据页与气候页加了 9/10/11/12 月切换标签（`.ledger-tab` + `app.js` 里的 `initLedgerTabs`）。
- 旧 `assets/img/ledger.jpg` 删除（已无引用）。
- 文案：k0540 改为「按月分开，只留交通相关记录」；k1351 改为给出四个月的笔数。

验证：`ce.mjs check` 通过（链接 / JS / CSS / 设计 token / 文案）、`check-design` 121 个 token 全走档位、`check-copy` 基线已接受。

## 0.9.3 — 2026-12-08

证据页按主人的九条要求逐条改（构建 255）：

- 账本截图脱敏：顶部状态栏两端（时间、速率、5G、电量）用页面绿底盖掉，行程与商户保留；文案里的「支付宝记账本」统一改成「微信记账本」（k0538 / k0868 / k1376，截图右侧本就是微信小程序胶囊）。
- 条形图：四行间距拉开（`.chart.chart-bars` 24px）；10 月从斜线图例换成墨色实心条（`.bar.ink` + 图例 `.base`），图例文案「黑色 = 10 月」。
- 「长途打车（≥100 元）」从正文括号挪成图表下的小字注释（k0544 / k0570 / 新增 k1546）。
- 骑行三家公司改为「美团、哈啰、滴滴青桔」（k1101 / k1119）。
- 脱敏措辞：骑行订单说明改成「隐私信息已脱敏，行程信息已展示」（k1109）。
- 对比段标题改成「省钱是结果，改的是习惯」（k0561）。
- 证据页删掉 Our Food tab 与 `#food` 整节；原始记录改成三类预览卡（交通账本 / 骑行订单 / 打卡与步数）+ 底部「完整原始记录请进 →」。
- 新增 `site/paper-trail/raw-records.html`（原始记录全量页，复用 ev-list / bike-grid / steps-block 渲染器，接进 sync-shell TARGETS，顶栏点亮「纸迹」）。
- 删掉气候页那段「已封存：交通账本、再生纸…」（k0073/k0074 的 aside）。
- 组员入口标橙 + 下划线 + 尾部箭头（`.member-entry`，箭头走 CSS `::after`，避免三个成果页的兜底漂移）。

验证：`check-site` 10 项全 PASS（16 个页面）、`check-copy` 问题 0、`check-design` 0、`sync-partials --check` 页脚/顶栏一致、`node --test` 112 项全过。图片只动了 `ledger.jpg` 顶部两条色块，正文数据未改。

构建 256 收尾：修 `k0538` 在 `evidence.html` 与气候长文页的无 JS 兜底文案（支付宝 → 微信记账本），`sync-fallback --check` 漂移归零。

构建 257 收尾：10 月的图例都改成墨色了，但条形仍由 `charts.js` 画 SVG（`c-fill-ghost` + 斜线 pattern），所以补了 `ink` 音调：`toneOf` 认 `.ink`、fill 走 `.c-fill-ink`（`var(--ink)` 实心）；同时把「长途打车」的解释从段落里删掉（只留图表下的小字，k0544），原始记录三张预览卡去掉 `loading="lazy"`（截图时白底缩略图还没加载，看着像空白）。

## 0.9.2 — 2026-12-08

结构整理与几处文案/交互修正（构建 252）：

- **full story 收进成果页目录**：三个长篇从根级挪到所属阶段下，地址变成 `artifacts/our-climate/full-story` 这类形式；页脚与顶栏改由 `{{root}}` 占位符生成，避免手改被模板覆盖；`tools/sync-shell.mjs` 的页面清单同步更新
- **删两句替读者下结论的话**：气候全文页去掉「标出来，评委就不用再替组员猜哪句站得住」（`k0891`）与「三条路，随便挑一条走到底」（`k0943`）
- **四个任务标记统一**：L3 / M9 / M10 的标签补成与 M14 同一个形状（`pill wip`）
- **折叠块标记换位**：`+ / −` 文字标记去掉，改用左侧小箭头，展开时转 90°
- **证据页英文统一为 Paper Trail**：`k0559` 与数据说明措辞同步
- **目录胶囊行边缘的硬竖线**：两端改用渐变淡出并留出内边距
- 验证：内部链接按「文件目录 + base 标签」两种基准逐条核对，坏链 0；`check-copy` 760 条 0 问题；`check-design` 121 token；单元测试 17 个文件全过

## 0.8.9 — 2026-12-07

- 首页四个指标上语义色：57 次出行与 6,504 步都挂绿档（`g2`/`g1`），-69% 打车支出用最深一档绿（`g3`，支出降了是好事）；交稿日 12.18 标记为中性、不着色
- 着色只吃现有 token（`--data-green-1/2/3`、`--data-red`），不新增颜色；证据页的对比数字（18 → 6）与增减红绿本来就由 `tone` 驱动，这次把首页 stats 渲染器接到同一套字段
- `data.js` 的 stats 条目标上 `tone`，`app.js` 渲染时挂类；计数动效只改文本、不动类，跳字过程中颜色保持
- 验证：390×844 与 1440×900 取色实测（`rgb(47,99,72)` / `rgb(71,118,90)` / `rgb(29,74,52)`，12.18 为墨色）；`check-site` contrast 15 页 0 处不达标；`check-design` 121 token 通过

## 0.8.9 — 2026-12-07

同一版本内修窄屏适配与首屏加载（构建 244）：

- 目录标题跟随语言：`story-our-climate.html` 的目录 `<summary>` 原本写死「目录 / Contents」，英文界面也露中文，改成 `data-i18n="k1537"`（英文 Contents / 中文目录），`aria-label` 同步
- 任务卡图片溢出：`.pm-card` 是 grid，320px 下 `auto` 轨道被图片固有宽度撑到 292px、比卡片宽 46px；加 `grid-template-columns: minmax(0, 1fr)` 锁成一列
- 顶栏窄屏溢出：≤360px 时语言胶囊收成圆点、tab 收窄到 34px，320px 下页面不再横向滚动（之前顶栏把页面撑到 349px）
- 首屏少一次无效请求：`loadRemoved()` 直接返回空名单——站点只部署在 GitHub Pages、没有 `/api/` 后端，这个请求注定失败还拖一次网络往返；实测首页不再发任何 `/api/` 请求
- 首屏字体预加载：serif 标题与 sans 正文各一个 `woff2` 加 `preload`，减少字体到位前的空白
- 验证：`check-site` 新增第 10 项 `narrow`（index / artifacts/our-climate / story-our-climate / evidence 四页 320px 滚动宽 = 视口宽）；Playwright 实测目录在英文/中文下分别显示 Contents / 目录；`check-copy` 757 条 0 问题；`check-design` 121 token 通过

## 0.8.8 — 2026-12-07

站内地址去掉 `.html`，浏览器里看到的是 `…/cultivated/evidence` 这样的干净路径。

- 全站 266 条站内页面链接改写：`href="evidence.html"` → `href="evidence"`、`index.html` → `./`；首页 `./` 在导航里用 `<base href>` 拼，不改文件名也不动服务器（GitHub Pages 本来就两种都认，实测 `/changelog` 与 `/changelog.html` 同内容同 200）
- 涉及 `site/` 全部 18 个页面、页脚模板 `_partials/footer.html`（13 页同步）与 9 个 `assets/*.js`（`app.js` 预览卡、`data.js`、`catalogue.js` 等）；`assets/content.js` 是给人读的文案，没动
- 两处运行时判断跟着放宽：`motion.js` 故事页识别正则改成 `.html` 可选，`story-food` 与 `story-food.html` 都能认；`feedback.js` 来源兜底值跟着改
- 检查器同步改：`validators.mjs` 链接解析认「无后缀 → 同名 `.html` / 目录下 `index.html`」，导航硬断言换成新写法；`copy-rules.mjs` 补 `REL_PATH`，把 `artifacts/our-climate` 这类无后缀相对路径当路径而不是英文文案（否则误报「第一人称 our」）
- 验证：`node tools/ce.mjs check` 通过；`node --test tools/tests/*.test.mjs` 112/112 全过；另跑一遍独立脚本按 GitHub Pages 规则解析全部 434 条内部链接，0 死链、其中 266 条页面链接已无 `.html`；故事页正则单测 5 个路径样本全对

同一版本内一并替换站点上的四份 PPT/PDF（构建 241）：

- 用 `guizang-ppt-skill` 重做并替换 `site/files/` 下四组登录稿，**文件名保持不变**（页面上的下载与 pdf.js 预览链接一条都没改，零死链）：再生纸 EN/CN 各 8 页、预告版 EN 6 页 / CN 7 页。另在 `decks-web/` 生成了六份网页 deck（含不在站点的英文主版 9 页、中文简读 14 页）
- 生成方式：网页 deck（瑞士国际主义版式 + Claude 字体，标题 Serif / 正文 Sans / 元数据 Mono，字体本地内嵌不依赖 CDN）→ Playwright 以 2 倍分辨率（3200×1800）逐页截图 → `python-pptx` 每页铺满 16:9 并写入讲稿备注 → PIL 合成 PDF；转换脚本 `decks-web/build_pptx_pdf.py`、`webdeck2pptx.py`
- 六份都过了技能自带两个校验器：`validate-swiss-deck` 全 passed、`validate-presenter-mode` 0 errors / 0 warnings，页数与备注数一一对应（9/14/8/8/6/7）。字体实测 h1 = `Claude Serif`、正文 = `Claude Sans`
- 修掉的真实排版问题：中文简读第 14 页与再生纸 EN 第 4 页内容压过底部分页安全线、再生纸 EN 第 2 页底部溢出 18px
- 验证：`check-copy` 744 条 0 问题、`node --test` 112/112 全过；四份 PDF 页数实测 8/8/6/7 与 pptx 一致；本地起服务 curl 四组成品 `.pdf` 与 `.pptx` 全 200，`artifacts/our-climate` 页内链接文本未变

同一版本内再补一轮设计打磨（构建 242，设计精进票 01–06）：

- 成果页补数据来源：`evidence`、`artifacts/our-food`、`artifacts/our-world`、`artifacts/our-climate`、`artifacts.html` 五页各加一行 `k1526`–`k1530` 的「数据说明」，写清统计范围和口径；页面兜底文案用 `sync-fallback --write` 对齐词表，`check-copy` 749 条 0 问题
- 手机首屏收紧：`style.css` 在 720px 以下把 hero 引导图从整图改成 4:3 裁切、压缩标题与指标行间距，实测手机（390×844）首屏底边 1103→752px、桌面 1440×900 为 722px；`check-site` 新增第 9 项 `fold`，两个视口都断言底边 ≤ 视口高
- 悬停全部设备门控：`style.css`/`motion.css`/`missions.css` 里剩下的 `.story-nav a`、`.phase-card.is-grey`、`.phase-switch button`、`.foot-col a`、`.mx-card.is-tbc`、`.pm-link` 六处补上 `@media (hover: hover) and (pointer: fine)`，触屏点一下不再卡住假高亮；`check-design` 现在硬拦门外的 `:hover`（故意插一条违规会退出 1）
- 首页数字计数：57、6,504、-69% 从 0 数到终值（约 1s，走新 token `--m-count`），千分位/小数按原格式还原、开播前锁宽度；交稿日 12.18 标 `static` 不跳字（日期跳字读起来像数量）；会话内只播一次（`sessionStorage` 标记），「减少动态效果」下直接显示终值
- 成果图揭开：首页那张启动会图从下往上 `clip-path` 掀开（`--m-unfold` 400ms），同样会话内只播一次、reduced-motion 下不播；实测回访首页不再重播
- 释义图注清掉：`story-our-climate` 的三条（11.05 启动会 / 逐笔记账 / 再生纸过程）与首页成果图那条「全组在教室一起看」删除，信息已在 `alt` 里；`hero-strip figcaption` 样式一并删除
- 验证：`check-site` 9/9 PASS（reveal/tap/reduced/datanote/contrast/easing/entrance/rail/fold）；`check-design` 121 token + 门控断言通过；`check-copy` 749 条 0 问题；`node --test tools/tests/*.test.mjs` 112/112；Playwright 实测 390×844 下计数与揭开行为、`prefers-reduced-motion` 下均为终值且不动画

## 0.8.7 — 2026-12-06

页首那条误报警报条撤掉；动效 token 从两套收到一套；空阶段页不再凭空撑出大片空白；成果库页撤掉「完整故事」区块。

- `site/artifacts.html`：删掉页尾「完整故事」整块（标题 + STORY 01 Our Food / STORY 02 Our World 两张卡）。故事页本身还在，底部导航、三张阶段页的「看完整故事」按钮都没动，只是成果库不再重复给入口
- `site/assets/style.css`：`#works` 的 `content-visibility: auto` 配 `contain-intrinsic-size: auto 1500px`，在没有作品的阶段页（Our Food / Our World）上按 1500px 预留高度，导致「Works from this phase」标题下面空一大片、空状态卡被顶到底下。加 `#works:empty { content-visibility: visible; contain-intrinsic-size: auto 0; }` 后空网格高度归零（实测 0px），页面总高 6137→4637、5809→4309；有作品的页面不受影响
- `site/artifacts/our-food.html`、`site/artifacts/story-food.html`：记录表里「记录位」原来是重复行（our-food 两行、story-food 三行，标签完全一样，看着像渲染出错），改成「记录位 1 / 2 / 3」。只加语言中立序号，没动文案键 k1304/k1305
- 验证：`check-design` 退出 0（119 token）、`check-copy` 744 条 0 问题、`node --test` 112/112 全过；Playwright 390px 实测两页 `#works` 高度为 0、截图确认空状态卡紧贴标题

- `site/assets/app.js`：给 fetch 包装加静默名单，`/api/site-works`（站长撤下的作品名单）读不到时不再往页首弹「内容暂时读不到」。本站只部署在 GitHub Pages、没有 `/api/` 后端，这条提示原本在每一页常驻，是误报
- `site/assets/review.js`：游客没有 session token 时不预取 `/api/comments`、`/api/work-issues`，直接返回占位数据（作品卡照旧显示「—」，读者看到的字没变），因此也不再由 catch 里直接调 `CE.dataNote()` 插条；已登录老师真失败仍会提示，兜底没削
- `site/assets/motion.css` + `DESIGN-SYSTEM.md` + `site/story-our-climate.html`：动效 token 收口。删掉第 15 行 `--m-instant: 1ms` 死值（只留 80ms 与减少动效两处）；`--d-base/fast/slow/page` 与 `--ease-out` 的使用点全部换成 `--m-*` 实值（`--m-feedback`/`--m-move`/`--m-enter`/`--m-page`/`--m-ease-settle`），旧定义行整条删除；文档补「首页 h1 用 `--fs-d3`、内容页一律 `--fs-d2`」的口径，并写明旧别名已废弃
- 验证：`check-design` 退出 0（119 个 token 全走 token，`--verify-doc` 一致）；`node --test tools/tests/*.test.mjs` 112/112 全过；`check-copy` 744 条 0 问题；Chromium 实测 `.story-toc summary` 计算样式与改前逐字符相同（时长 0.12s、同一条 cubic-bezier），即换名没换值；Playwright 四页（index / artifacts / evidence / mission）自动加载后 `[data-ce-data-note]` 全为 `null`，手动调 `CE.dataNote()` 仍能插出 k1525，证明兜底在

## 0.8.6 — 2026-12-04

完整故事页去掉和团队页重复的分工卡片，只留入口。

- `site/story-our-climate.html` 第 01 节原本用四张大卡重讲「谁做了什么」（MAIN / M9 / M10 / M14 的负责人和进度），跟 `team.html` 的「谁做了什么」「四项任务」是同一批事实，等于一页抄了两遍。改成一段引子 + 一个去团队页的主按钮 + 四个任务快捷链接：分工只留团队页一个出处
- 引子文案 k0828 中英一起改：中文写明「这里只留入口」，英文避开第一人称与破折号（文案规则），用 `i18n-set` 写入，`sync-fallback --check` 无漂移
- 撤下来的四段负责人说明（k0830 / k0832 / k0834 / k0836）暂时没人引用，`check` 会列进死词提醒（只提醒、不拦发布）；要清理另开一把
- `check` 通过，17 个测试文件 112 条全过

## 0.8.5 — 2026-12-04

更新日志页补齐欠账；顺带修掉每次切页「先中文、后英文」的闪烁。

- `site/changelog.html` 新增一个阶段「0.4.1 到 0.8.4」：任务页回归、全站统一页头、设计系统上检查、英文重写、图表与图标收口五件事，各带版本标记；新词条 k1518–k1524 中英各一份，用 `i18n-set` 写入
- 首帧语言闸门（`site/assets/style.css`）：静态 HTML 正文写的是中文、站点默认语言是英文，所以以前每次进页面都先画出中文、等 `app.js` 换文后再变英文。现在换文之前先把 `[data-i18n]` 用 `visibility: hidden` 藏住，不再出现错误语言
- 三道放行，任一条生效就够：`applyStatic()` 换完文设 `data-i18n-ready`（包在 `try/finally` 里，某个词条出错也放行）、`app.js` 顶部解析时就挂的 1.5s 兜底定时器、纯 CSS 的 1.2s `ce-i18n-gate` 关键帧（JS 没加载进来时自己把文字放出来）；`@media (scripting: none)` 下直接显示页面原文。用 `visibility` 不用 `display`：元素仍占位，放行时不起重排
- 新增 `tools/tests/i18n-gate.test.mjs`：5 条断言（闸门选择器在不在、CSS 兜底在不在、换完文放行、换文抛错也放行、1.5s 兜底在不在），其中两条用 `node:vm` 假 DOM 真跑 `app.js`。谁把闸门改回去，发版前的测试就先挂
- 页面中文兜底与词表一致（`sync-fallback --check` 无漂移），`check` 通过、17 个测试文件 112 条全过
- 这版只动样式表、`app.js` 与一条新测试；图表与图标停在 v230。脚本同步执行的体积问题另开一轮（见 `notes/perf-baseline.md`）

## 0.8.4 — 2026-12-04

图表和图标按 diagram-design / svg-diagram / data-visualization 三个技能重做了一遍。

- 数据图表改成内嵌 SVG（新文件 `site/assets/charts.js`）：按容器像素宽 1:1 画（文字不随容器缩放），25/50/75 参考线、数值贴右、旧期系列用斜线纹理，黑白打印和色觉差异都分得开；原始数据行留在 `.chart-src` 里给读屏和语言切换用；条的生长动效沿用原来的节奏，`prefers-reduced-motion` 下关掉。覆盖证据页、全文页、三页成果与任务详情页的动态图表
- 小节图标重画成统一的 24 网格线条集：`ICONS` 支持多段路径，圆一律两段半圆、点缀用圆头短笔画，新增 leaf / cup / bolt / pencil / sun / trophy / store；`icon()` 改为逐段渲染
- 图例改用斜线色块（`style.css` 的 `.chart-legend::before`），措辞同步成「斜线 = 10 月」
- 修掉 k0848、k0850 两处被双重转义的 `&amp;`；k0553、k0852 随纹理改词，页面中文兜底用 `sync-fallback --write` 回同步
- `tools/verify-report.mjs` 适配部署副本布局（没有 `site/` 时退到仓库根，并跳过工程目录），否则部署闸门的测试会因 ENOENT / 假类名误判而卡住
- story 页 15 处手写内联图标（story-our-climate 11 处、story-food 4 处）并入同一套几何：chart / arrow / pencil / sun / trophy / leaf / cup / bolt / store 直接替换，另补 tally（计数）与 report（带文字行的文档）；`ICONS` 与页面现在共用一份形状，23 个图标出 64px 对照表逐项看过
- 环形图与堆叠条也改成内联 SVG：环形按真实半径切扇区（跨度大于半圈时置大弧标志，段间留 2° 缝，整圈退化为圆环），堆叠条常圆角、段间留 3px 缝；中孔文字与图例沿用原来的 DOM 与 i18n，段上带 `<title>` 可悬停读值- 验证：`node tools/ce.mjs check` 通过、16 个测试文件全过、手机 390px 与桌面实际渲染截图逐项看过（图表对齐、图标粗细、内饰线）
- 站点更新日志页（changelog.html）从 0.4.1 补到 0.8.4：新增一个阶段（k1518–k1524 中英各一份），写任务页回归、统一页头、设计系统上检查、英文重写、图表与图标收口五件事；页面中文兜底与词表一致

## 0.8.3 — 2026-12-04

按设计与动效审计的 8 张票改了一轮：卡片手感、成果三页结构、动效令牌、首屏密度、长文目录。

- 卡片族的悬停抬升与缓动全换成 token，悬停规则包进 `@media (hover: hover)` 并补按压复位，触屏点按不再残留悬停外观；`missions.css` 新增减少动效的兜底
- 状态胶囊在标题长短不一时贴右对齐，四张卡可以横着扫；卡片与缩略图圆角同心
- 三页成果详情统一成「小节标题 + 作品网格 + 空态 + 上传入口」；our-world 补齐长期缺失的作品网格，our-climate 补空态，下载入口可点高度提到 44px，四张卡的读屏标签改成各自编号与标题
- 成果库新增「完整故事」区块，两个此前全站零入口的故事页现在点得进去
- 动效旧令牌清空：`--d-*` 14 处、旧缓动名 35 处全部换到 `--m-*`，兼容层删除；`--m-instant` 合并为一条并保留实际生效的 80ms（若改 1ms 滚动进度条会硬跳）
- 首页首屏文本元素从 6 个收到 4 个，两个入口各用一句话区分；证据页眉标从 5 个收到 4 个，回到每三节一个的上限内
- 长故事页补可折叠目录，12 个目录项与 12 节逐个对应，移动端单列、不遮正文
- 修 our-climate 结论段的标题挂错键（与上一节同名），新建 `k1517`；`k1328` 眉标改为中文「阶段 02」
- 补 `works-empty` / `chart-empty` 两个空态样式，此前页面里用了但没有规则
- 核对：103 测试通过、`check-design` 全走 token（113 个）、兜底漂移 0、`ce check` 通过

## 0.8.2 — 2026-12-03

更新日志删掉内部记录后重新编号，版本号不再跳号。

- 34 条记录按发布顺序连续编号，每三条共用一个号：0.3.0 起，到 0.4.1
- 六个阶段区间跟着实际首尾版本重算，此前删条目留下的空洞（0.6.8 直接跳到 0.7.3）已拉直
- 页面说明改成「按发布顺序编排，每三个版本共用一个号」，不再提构建计数
- 核对：6 阶段 34 条、版本号连续无跳号、窄屏不溢出、`ce check` 通过

## 0.8.2 — 2026-12-03

更新日志去掉会暴露成批写作的记录。

- 删掉「英文版 299 句重写」整条
- 「1226 条文案」不报数量；「说人话」改成「同一个语气」
- 核对：页面剩 34 条，`ce check` 通过

## 0.8.1 — 2026-12-03

更新日志按读者视角重写：一条一条读完 41 个版本、205 条记录，只留看得见的变化。

- 页面从 14 个阶段 54 条改成 6 个阶段 35 条；内部工具、测试、部署流程、ticket 这类记录全部删掉
- 每条都写成「站上发生了什么」：多了哪一页、改了什么样式、读者能点到什么
- 删掉 137 条不再引用的旧文案，文案基线重新对齐
- 核对：6 个阶段 35 条、无占位残留、窄屏不溢出、`ce check` 通过

## 0.8.1 — 2026-12-03

修复发布计数器在语义化版本下的误判。

- `deployVersion()` 不再用日志条目反推构建号：0.x.y 每三个构建共用一个号，反推不出唯一构建号，上一次发布因此沿用了旧号
- 现在只按构建计数器与远端取大加一，日志里的版本只用来兜住并发会话已经写好的号
- 核对：发布后构建号 220，线上 `?v=220`，页面版本号与日志一致

## 0.8.1 — 2026-12-03

更新日志改用语义化版本号，并补到最新。

- 新增 `tools/lib/semver.mjs`：构建号换版本号的规则——前 68 个构建算 0.3.0，之后每 3 个涨一号，0.3.9 之后直接进 0.4.0
- `CHANGELOG.md` 的版本标题全部从 v 开头换成 0.x.y 写法；`node tools/ce.mjs changelog --next` 直接给出语义化版本
- `site/changelog.html` 补上 0.6.3 到 0.8.1 三个阶段（v167–v219 归并成 12 条），旧条目里的版本号一并换算，页面不再出现 v 开头的编号
- 发布门槛、改号命令、结构测试跟着改：`changelogProblem` 按构建号换算版本；同名版本的条目必须连在一起（三个构建共用一个号）
- 核对：页面 14 个阶段、54 条记录、0 处旧编号残留、窄屏不溢出；`ce check` 与全部测试通过

## 0.8.1 — 2026-12-03

页脚「关于我们」「更新日志」改成和同栏一致的墨色。

- `.site-foot .about-link` 的 `color` 从 `var(--accent)` 改为 `var(--ink)`：这两条原先被单独设成陶土色强调，跟同栏「填写反馈」和页脚其他链接不一致
- 保留 `about-link` 类和 44px 触控高度，`navComplete` 校验靠这个类识别页脚 About 入口
- 核对：一个页面实测两条链接颜色均为 `rgb(31, 30, 29)`，与页脚其他链接一致；13 个页面的页脚已同步；`ce check` 通过

## 0.8.0 — 2026-12-03

其余三个任务详情统一到新的分节与图标规范。

- M9 手工再生纸：七节（手册原文 / 我们的理解 / 六步流程 / 做出来的东西 / 试错 / 为什么是纸 / 接下来）各配线条图标
- M10 校园纸张调查：从旧的三段列表改成分节详情（手册原文 / 我们的理解 / 怎么数 / 发现了什么 / 接下来），五节都配图标
- M14 社区回收物：同样改成分节详情（手册原文 / 我们的理解 / 采访计划 / 已经问到的 / 待补），五节都配图标
- `site/assets/mission.js` 图标字典补 `list`（步骤）和 `users`（访谈）
- M10 与 M14 没有金额和比例数据，所以不画图表，只做分节与图标；待复测、逐字稿这类还缺的内容照实留在「待补」一节
- 核对：三个页面分别渲染 7 / 5 / 5 节，图标数与节数一致，中英文无残留占位，390px 下无横向溢出，`ce check` 通过

## 0.8.0 — 2026-12-03

任务详情页图标与图表的窄屏适配。

- 小节图标从基线对齐改成垂直居中，不再浮在标题上方
- 环形图宽度改为 `min(168px, 44vw)`，中间孔洞用百分比，窄屏跟着缩
- 图例改成网格布局（色块 / 标签 / 数值三列），长标签换行、数值不挤压，320px 不再横向溢出
- 任务详情的数字卡窄屏固定两列，大号数字用 `clamp(20px, 6vw, 28px)`，`¥211.66` 这类不再撑破卡片
- `site/assets/mission.js` 渲染完成后调用 `window.CE_MOTION.rescan()`：图表是动态插入 DOM 的，原先没被动画扫描器接管，条形一直停在 `scaleX(0)`
- 核对：320 / 360 / 390px 均无横向溢出；320px 下条形宽度 272 / 48 / 17 / 64px，与 100% / 17.7% / 6.4% / 23.4% 一致；图标中心与标题中心偏差 0px；中英文正常；`ce check` 通过

## 0.8.0 — 2026-12-03

L3 减碳足迹详情页加厚：更多信息、更多图表、每节配图标。

- 从 8 节扩到 11 节，新增「记了多少」（19 天 / 106 条记录 / 2 次月度对照 / 60 张骑行单）、「钱都去哪了」、「怎么核对」
- 新增两张图：11 月交通金额构成环形图（低碳 ¥60.20 占 28%，打车 ¥151.46 占 72%）、笔数堆叠条（16 笔占 73%，6 笔占 27%）
- 每个小节标题配线条图标（书本 / 灯泡 / 表格 / 日历 / 钱 / 柱状 / 饼图 / 时钟 / 警告 / 勾 / 箭头），`site/assets/mission.js` 增加图标、环形图、堆叠条三个渲染组件
- 方法说明拆开：账本来源与口径单独一段，四步做法放回第四节当注
- 文案 k1376–k1386；k1334 重新有引用
- 核对：11 节、11 个图标、8 张数字卡、8 根对比条、中英文都正常、`ce check` 通过

## 0.7.9 — 2026-12-03

任务详情恢复成独立页面，阶段页卡片点进去跳转。

- 恢复 `site/mission.html` 与 `site/assets/mission.js`，详情内容用新写的完整版（L3 八节、M9 七节，含数字卡、对比图、证据图），不再塞在阶段页下半屏
- `site/artifacts/our-climate.html`：撤掉 `.phase-detail` 区块与 `missions-data.js` / `phase-details.js` 引用，四张任务卡改回 `href="mission.html?m=*"`
- `site/story-our-climate.html` 的八处任务卡入口改回 `mission.html?m=*`
- 删除 `site/assets/phase-details.js`；`tools/sync-shell.mjs` 把 mission.html 加回模板清单，点亮「成果库」这一格
- 文案：恢复 k0728（成品与记录）与 k0749（任务页标题），删除失去引用的 k1357 / k1358
- 核对：`mission.html?m=l3` 渲染 8 节 + 4 张数字卡 + 8 根对比条；`?m=m9` 渲染 7 节 + 4 张数字卡 + 7 张配图；阶段页点卡跳到 `mission.html?m=l3`；顶栏保持三格；`ce check` 全过

## 0.7.9 — 2026-12-03

导航里的「任务」页退役，四个任务只在阶段页里看。

- 删除 `site/missions.html`（任务总览页）和 `site/mission.html`（上一版留的跳转壳）
- 顶栏从四格改成三格：首页 / 证据 / 成果库；`site/_partials/nav.html` 与 `tools/sync-shell.mjs` 的 TABS 同步移除 missions，已同步到全部 12 个页面
- 页脚「任务」栏删掉「四个任务总览」链接，只剩三个阶段入口（`site/_partials/footer.html`）
- 成果库页入口按钮改成「四个任务的做法与记录 →」，指向 `artifacts/our-climate.html`
- 清理 18 条随页面退役的文案键（k0703 / k0759 / k0760 / k0763 / k0766 / k0768 / k0769 / k0772 / k0774 / k0775 / k0778 / k0780 / k0781 / k0784 / k0785 / k0805 / k0983 / k1036），k0015 换成新按钮文案
- 核对：全站 grep 已无 missions.html / mission.html 引用；顶栏渲染三个 tab；`ce check` 全过

## 0.7.9 — 2026-12-03

修阶段页点任务卡会跳到首页（读起来像「回到故事页」）的问题。

- 根因：`artifacts/our-climate.html` 头部有 `<base href="../">`（用来简化资源和链接路径），浏览器把 `href="#m-l3"` 解析成「上一级目录 + 锚点」，点卡片就落到站点首页
- 四张任务卡的 `pm-hit` 链接改成完整路径 `artifacts/our-climate.html#m-*`，在 base 下正确解析回本页
- `phase-details.js` 增加点击拦截：同一页的锚点直接平滑滚动，再用 `history.replaceState` 更新地址，不整页刷新
- 全站扫描：五个带 base 的页面里已没有裸片段链接
- 核对：阶段页点 L3 卡停在原页、滚到详情（落点距顶 92px）；任务总览页与故事页点任务卡都正确落到 `artifacts/our-climate.html#m-*`

## 0.7.8 — 2026-12-03

M9（手工再生纸）也补成完整版，和其他任务一样铺在阶段页下半屏。

- `site/assets/missions-data.js`：m9 增加 `detail`（7 节：手册原文 / 理解 / 六步流程 / 做出来的东西 / 试错 / 为什么是纸 / 接下来）与 `outputsAfterDetail` 标记，七张幻灯片配图仍接在详情后面
- `site/assets/phase-details.js`：详情节支持 `steps` 步骤列表；数字卡数值支持中英文各写一份；`outputsAfterDetail` 为真的任务在详情后继续铺成品图
- `site/assets/content.js`：新增 k1359–k1375（六条步骤、四张数字卡说明、试错、实拍与示意说明、接下来）；手册原文在英文页不再重复显示一行
- `site/assets/missions.css`：`.pd-body .mx-steps` 去掉自带编号，保留正文里的圈号
- 核对：中文与英文渲染文本逐节检查、七张配图正常加载、`ce check` 全过

数字口径：M9 没有账本类数字，只用已有的六步流程、七张幻灯片配图、八页双语幻灯片、中英两版，以及「前四步有现场照片，抄纸和晾干是示意图」这条记录。

## 0.7.8 — 2026-12-03

任务详情并入阶段页，阶段页下半屏直接铺开四个任务的做法与记录。

- 退役独立任务页：`site/mission.html` 改成跳转壳，`site/assets/mission.js` 删除；旧链接带 `?m=` 打开时自动跳到 `artifacts/our-climate.html#m-<id>`
- `site/artifacts/our-climate.html` 下半屏新增「四个任务的做法与记录」：四个任务按编号依次铺开，点上面四张卡直接滚到对应段落（靠 `scroll-margin-top` 让出吸顶导航的高度）
- 新脚本 `site/assets/phase-details.js`：有 `detail` 的任务（L3）走完整版（01 手册原文 / 02 理解 / 03 账本怎么记 / 04 十一月账本三张数字卡 / 05 两张对比图 / 06 11 月 20 日的账本截图 / 07 三套数未并 / 08 接下来）；M9 / M10 / M14 仍用原来的四段结构，不硬套
- `site/assets/missions-data.js`：L3 增加声明式 `detail` 字段，数字全部沿用已有核定值（¥211.66 / 低碳 16 笔 ¥60.20 / 打车 6 笔 ¥151.46 / 10 月 ¥788.51 / 打车 24→6 笔 / 地铁骑行 17→57 次 / ¥854.39→¥151.46 / ¥54.60→¥200.10）
- `site/assets/content.js`：新增 L3 详情文案 k1331–k1356、详情区说明 k1357–k1358；删掉随任务页退役的 k0728 / k0729 / k0749
- 链接统一：`missions.html` 四张卡与 `story-our-climate.html` 八处入口都改指 `artifacts/our-climate.html#m-*`
- 样式：`missions.css` 新增 `.phase-detail` / `.pd-mission` / `.pd-head` / `.pd-chart` / `.pd-outs`，手机上成品图两列
- 核对：390 / 1440 宽截图；锚点跳转实测（`#m-m9` 落点距顶部 96px）；页面无 JS 报错；`ce check` 全过

## 0.7.8 — 2026-12-03

任务归属彻底统一到 Our Climate。

- `site/assets/missions-data.js`：m10、m14 的 `phase` 从 `"food"` / `"world"` 改为 `"climate"`，与任务总览页和 Our Climate 阶段页一致（该字段不参与渲染，属数据一致性修正）
- 核对结果：`site/artifacts/our-climate.html` 本来就有 L3 / M9 / M10 / M14 四张任务卡，`our-food.html` 与 `our-world.html` 各是四张待定卡，`data.js` 的 works 七件作品全部 `phase: "climate"`；本版之后全站不再有 food / world 的任务归属残留
- `story-world.html` 里「M14 横跨两块（Climate 的 3R 和 World 的 Take action）」是叙事说明，保留不动
- `ce check` 通过（测试 15 个文件全过）

## 0.7.7 — 2026-12-03

任务总览页改成「每个阶段四个任务」的三组结构。

- `site/missions.html`：删掉独立的「主任务」组，改为 Our Climate / Our Food / Our World 三组、每组四张卡；现有四个任务（L3 / M9 / M10 / M14）全部归入 Our Climate 组（1 主任务 + 3 可选任务），Our Food 与 Our World 各留 4 张待定卡（1 张主任务 · 待定 + 3 张可选任务 · 待定）
- 待定卡复用阶段页现成的文案键 k0142 / k0143 / k0144 / k0145 / k0147，说明行复用 k0141（Food）与 k0195（World），写法与 artifacts/our-food.html、artifacts/our-world.html 一致
- 新增样式：`.mx-cards.is-four`（桌面四列、手机单列）、`.mx-card.is-tbc`（虚线、灰标题、不响应 hover）、`.mx-note`（组头下的说明行）
- `site/assets/content.js`：k0759 改为「三个阶段，每个阶段四个任务」/ "Three phases, four missions each"，k0760 说明同步改写；删除失去引用的 k0762（原「全员参与 · 贯穿三个阶段」）
- `site/missions.html` 的 meta description 同步改为「三个阶段，每个阶段四个任务」
- 核对：390 / 1440 宽中英截图各一张；`ce check` 通过（测试 13 个文件全过，`check-copy` 基线已接受 k0762 移除）

## 0.7.7 — 2026-12-03

再删一个遗留跳转壳。

- 删除 `site/works.html`（369 字节的老链接跳转壳：noindex + meta refresh 到 artifacts.html，canonical 也指向 artifacts.html，无实际内容）
- `tools/ce.mjs` 的 `shoot` 截图页列表把 works.html 换成 artifacts.html（否则会拍到 404）
- `site/README.md` 页面表与本地预览说明同步
- 修 `navHighlightInHtml` 取块 bug：tab 前的 `<div class="nav-indicator">` 让校验只截到指示块、一个 tab 都读不到，导致真实站点与用例全红（`index.html 的 data-active=2，但 aria-current 在第 0 个 tab`）；改为以「最后一个 nav-tab 之后的 `</div>`」为界
- `ce check` 通过（测试 91 个全过）

## 0.7.7 — 2026-12-03

删掉遗留的跳转壳页面，文档同步。

- 删除 `site/story.html`（431 字节的老链接跳转壳：noindex + meta refresh 到 story-our-climate.html，全站零引用、无任何故事内容）
- `site/README.md` 页面表同步：去掉 story.html 一行，story-our-climate.html 标为唯一叙事页
- `ce check` 通过（版本一致 / 链接完整 / JS 语法 / CSS 配平 / 文案无残留）

## 0.7.6 — 2026-12-03

- 部署仓库改成「生成物」对待：推送被拒时对齐远端、按源目录整棵重建再推，不再 rebase 合并别人推的内容。
- 版本号不再只看本机计数器：同时读远端已发布的号和 CHANGELOG 里最大的号，避免多会话撞号。
- 修 CHANGELOG 说明句里的字面版本标题，它会让改号命令把标题塞回说明句；新增结构测试，拦格式错、重复号、最新条目没排在最前。
- 兜底同步从临时脚本收进 `tools/sync-fallback.mjs`：`--check` 报告、`--write` 按词表改回，顺手修掉 4 处页面兜底与词表不一致。
- 数字基线检查挂进 `check` 提示，并给它加了 `--accept`；页面兜底漂移也会在 `check` 里提示修法。
- `AGENTS.md` 补了文案检查、语感标准、兜底同步、部署重建的导航。

## 0.7.6 — 2026-12-03
hero 骨架统一 + 顶栏高亮兜底 + 成果库列表页补 hero。

hero 与首屏：

- 除首页落地页外，全部内容页第一屏收敛成同一套 `page-hero > wrap.page-head`，四套旧外壳（`hero-story` / `mx-hero` / `cl-hero` / `phase-hero`）从页面与样式表里一并移除
- 迁移 missions / mission / changelog / evidence / team / feedback / story-our-climate / story-food / story-world 九页，加上成果库列表页补齐 hero
- 全站内容页 h1 统一 48px，横向溢出 0（1440 / 390 两档逐页核对），无 JS 报错
- 反馈页只统一头部，表单双栏与隐私卡保持原样；任务页无参数时仍走兜底
- 删除 style.css 里四套旧外壳规则，变量与修饰类（mx-sub / phase-top 等）保留
- 成果库列表页（artifacts.html）此前没有 hero，补上统一骨架，与三个子页对齐

顶栏高亮：

- 高亮位置改为由 `sync-shell` 在构建时注入 `data-active`（每页的 tab 索引或 none），CSS 补 0/1/2/3/none 五档；app.js 没跑、跑得慢或被缓存卡住时，白色高亮块也落在本页的 tab 上，不再默认停在「首页」
- 关于我们、更新日志、反馈这类没有对应 tab 的页面，未跑 JS 时高亮块保持隐藏，和 JS 跑完后的行为一致
- 验证：无 JS 渲染 Our Food 故事页 / 纸迹 / 任务，高亮位置与开 JS 时一致（104 / 64 / 144px），team 页透明度 0；`node tools/ce.mjs check` 通过

## 0.7.5 — 2026-12-02
英文那一版重写：把「照着中文摘要逐句翻」的英文，改成英语母语者会写的样子。

- 重写 299 句英文（页面上长度 40 字符以上的全部，另加人物页和共用标签 9 条），中文一个字没动
- 去掉没主语的电报体、冒号结尾列举、名词堆标题，直译的四字词换成人话（可核对不再写 checkable，逐笔写 row by row，口径写 how it gets counted）
- 每句补主语，被动改主动，长度控制在原文 1.25 倍以内；数字、日期、金额、人名、链接未动
- 英文自检 0 命中禁用句式；测试 73 条全过，`node tools/ce.mjs check` 通过
- 中文版在 v196 已重写过语气，两版各自自然，不逐字对译

## 0.7.4 — 2026-12-03
纸迹改名收尾，外加成果库三页先统一第一屏。

- 证据页页头大标签、首页「从这里进去」纸迹卡片的 kicker 仍是 EVIDENCE，改成 PAPER TRAIL（导航、页脚、title、目录标题 v159 已改；网址仍 evidence.html，旧链接不断）
- 成果库三页（Our Climate / Our Food / Our World）第一屏改用统一骨架 `page-hero > wrap.page-head`，眉题从重复页名改成阶段标签（PHASE 01 · BASE DATA / PHASE 02 · OPTIONAL ACTIONS / PHASE 03 · NOT STARTED）
- 顶部死区收窄，面包屑到眉题不再空出约 150px；右侧空半边补说明卡，桌面端左右平衡，手机端单列堆叠
- 设计骨架合同写进 `DESIGN-SYSTEM.md`；390/1440 两档截图核对，三页横向溢出均为 0；`check-design` 122 token 无写死值

## 0.7.3 — 2026-12-02
整站文案分两轮重写：先修违规句和漏译、把网页兜底拉回词表、给文案加机器检查；再按「人话标准」重写语气，把报告体、简历体、名词堆叠和段末拔高句改成具体的话。

- 语气重写 128 个键，中英各自重写：首页与人物 18、任务与成果 35、证据页 12、长文页 37、反馈与后台 8、全站通用 18
- 第一轮词表中文改 30 条、英文改 55 条；网页兜底 180 处同步回词表，复扫 0 不一致、0 违规
- 脚本内嵌文案 28 处去省略号、长破折号换间隔号、补双语兜底
- 护栏：文案检查从「只扫词表」扩到「词表 + HTML 兜底 + assets/*.js 内嵌文案」，违禁硬拦、兜底漂移只警告；规则表合并成一份；missions-data 的英文改成键引用
- 测试 73 条全过，`node tools/ce.mjs check` 通过；数字、日期、人名、来源、链接未动
- 6 项事实冲突（七张实拍口径、k0854 拍板人、69% 口径等）留给作者确认，未答复期间用保住数字的中性写法

## 0.7.3 — 2026-12-03
按使用者视角做了一次全站体验审计，把审计结论拆成 6 张票逐个落地：修好反馈提交链路、任务详情兜底、顶栏容量、页脚文案、故事页出口与深层页面包屑。

- 反馈接口只在线上来源时回 CORS 放行头（`netlify/functions/feedback.mjs`），新增 3 条跨域用例；提交失败不再甩英文 raw error，改按网络、限流、服务端分类给中文提示
- 任务详情 `?m=` 缺失或无效时不再静默回落 M9，改为「没找到这个任务 + 回任务列表」，运行时注入 noindex
- 顶栏加「任务」入口（4 个标签），语言按钮可见「中 / EN」，修 561–680px 与 ≤400px 两处顶栏溢出
- 页脚「提交作品」改为「填写反馈」（新 key k1309），与它实际指向的反馈页对齐，顶栏 k0661 未动
- 完整故事页换 H1（k0822），文末加三条去向卡（纸迹、成果、反馈）
- 成果子页、任务详情、故事页加面包屑；任务页第二段跟随渲染数据
- 面包屑间距改用 sp-1/sp-4（此前误用 sp-8 会撑到 64px 并折行），当前段补中英 key，任务页第二段由 mission.js 按语言与数据渲染，无效编号时整段隐藏
- 补验 360/600/640/681/700 宽顶栏均无横向溢出（561–661px 窗口已修）
- `node --test netlify/tests/*.test.mjs` 10 条全过；`node tools/ce.mjs check` 通过；`check-design` 122 个 token 无写死值

## 0.6.9 — 2026-12-02
两份 README 从零重写（不看旧版，只按仓库事实写）：

- 仓库根 `README.md`（101 行）：定位与线上地址、接手先跑的三条命令、目录表、发布门槛、
  校验命令表、内容规模、事实口径、已知的坑、不适合谁
- 站点 `site/README.md`（82 行）：发布到 GitHub 首页；站上 7 件作品逐条标状态、
  13 个页面表、技术栈、本地打开方式、后台与版权
- 旧版备份在 `/tmp/README-before.md` 与 `/tmp/site-README-before.md`
- 顺带改准三处：本地预览两种起服务方式都可用、assets 实为 26 个、
  `shoot` 的 playwright 走 `/root/workspace/ce-tools/` 那一份

验证：`check` 通过；README 里出现的命令逐条实跑过（`check` / `pending` / `changelog --next` /
`i18n-set` 用法 / 单测 64 条 / 设计检查 / 稿子检查 / 本地预览 200 / 线上 200）；相对链接 0 缺失。


## 0.6.9 — 2026-12-03
重写两份 README，把过期信息换成当前实际情况。

- 原文档写的线上地址是 `shawnsun-debug.github.io`，实际是 `poly-asj-cultivated.github.io`；
  仓库地址同样过期，照抄会 404
- 原文档说「改完刷新浏览器就生效」「JS/CSS 记得把 `?v=3` 递增」，描述的是早期流程；
  现在的发布只有一条命令，版本号由 `ce.mjs deploy` 自动写入
- 原文档说每句文字都有 `data-zh` / `data-en` 两份；实际已迁到 `assets/content.js` 中央词表，
  按 `data-i18n` 取键，手改 `data-zh` 不会生效
- 根目录 README 重写为可照做的版本：本地预览、改内容对照表、发布与四道门槛、真实目录树、
  三条 PPT 流水线、常见问题与事实口径
- `site/README.md` 从 107 行缩到 50 行，只讲这个目录里有什么、改哪里、怎么发布
- 修正文档里写错的检查脚本名（`check-decks.py` 实际为 `tools/check_decks.py`）

验证：`node tools/ce.mjs check` 通过；`site/README.md` 里指向上级目录的相对链接会 404，
改成文字说明。

## 0.6.8 — 2026-12-03
把这一轮踩的坑改成机器检查：

- `node tools/ce.mjs pending`：按发布规则比源目录与副本，版本号后缀不算改动，
  回答「我改的东西发了没」。核心里在 `tools/lib/pending.mjs`，带 3 条单测
- `node tools/ce.mjs changelog --renumber v177`：版本号被并发会话顶掉时自动改号并挪到最前；
  发布时条目版本对不上会直接给出这条命令
- `node tools/i18n-set.mjs k1294 --zh "…" --en "…"`：一次写中英两条，重复键、文案违规当场拒绝；
  文案规则抽成 `tools/lib/copy-rules.mjs`，`check-copy` 与它共用一份
- `node tools/verify-decks.mjs`：三份演示稿重新渲染后与基准逐字节比，画面变了就退出 1；
  基准只存哈希（`tools/.deck-baseline.json`），`--accept` 更新
- `AGENTS.md`：PPT 改为三条流水线并写明 `deck_tokens.py` 是唯一配色来源；补充「部署只发 site/」
  与「别用会匹配到自己的 pkill 模式」

验证：`node --test tools/tests/*.test.mjs` 全过；`node tools/verify-decks.mjs` 三份稿子画面无变化；
`check` 与 `check-design` 通过。

## 0.6.8 — 2026-12-03
动效第二波：补齐第一轮没覆盖的 12 处交互。

- 锚点落点：`:target` 与故事页目录点击后，目标段落底色闪一次再褪，说明落在哪
- 账本行：悬停时行底色微亮，横向读一列数字时不串行（仅精细指针设备）
- 灯箱开合：由透明淡入并配 `@starting-style`，关掉时反向过渡，不再硬开硬关
- 图片加载失败：捕获全局 `error` 事件给图片打标记，显示虚线占位而不是一片空白
- 语言按钮：图标随当前语言转 180°，按钮同时带 `data-lang-state`
- 首屏文案：标题、副标题、正文按 `--m-stagger` 依次上移淡入
- 表单报错：出错时滚到第一个出错的字段，手机键盘占半屏时也能看见提示
- 目录指示条：新增 `.toc-ind`，随当前项位置滑动，明确滚到哪一段
- 提交菜单：原生 popover 补开合过渡与 chevron 翻转
- 行动链接：悬停整条前移 `--m-nudge`
- 表单标签：聚焦或有内容时上移缩小，标出正在填哪一栏
- 骨架屏交接：内容替换上来时淡入，不再硬切

参数全部取 `assets/motion.css` 现有档位（本轮核对发现文档里 `--m-surface`、`--m-exit`、
`--m-slide`、`--m-open` 四个值与代码不一致，以代码为准）。所有位移与动画在
`prefers-reduced-motion: reduce` 下关闭，悬停类效果只在 `hover: hover` 与 `pointer: fine` 下启用。

验证：本地起服务后逐条读取计算样式，语言状态、首屏动画、目录指示条、锚点闪烁、表单标签过渡均生效，
无控制台报错；`check`、`check-design`、61 个测试全部通过。

## 0.6.8 — 2026-12-03
Our Food 板块落地第一步（市场调查）：

- 故事页第 04 节新增「市场调查怎么记」记录格：日期 / 地点 / 商品 / 产地 / 本地或进口 / 价格与包装 / 照片编号，
  后面留三个记录位，全部标「待填」
- 三项自选状态按实情改写：市场调查已定，无垃圾午餐与包装清单标注「等小组讨论」
- 新增 `.sub-h` 小标题样式（字号取 `--fs-d3`，间距取 `--sp-40`），不新增色值
- 中英文词表各补 15 条

验证：`check` 通过（含文案规则与 i18n 键健康）；`check-design` 通过（无写死值）；截图确认记录格在小屏与桌面均正常。

## 0.6.7 — 2026-12-02
把几条「靠记性」的规矩改成机器拦，顺手修掉一处陈年补丁。

- 开机检查（归档 `progress.md` 是否变了）不再只写在 `AGENTS.md`：`build` / `check` / `deploy`
  开头都会自动跑一遍，变了直接打印；网络或凭据问题只提示一行，不阻断发布。
- `check` 新增两条硬拦：任务详情页四段（01 原文 / 02 理解 / 03 计划 / 04 成果）缺一段就失败；
  `data.js` 与 `missions-data.js` 里引用的本地图片、PDF 不存在就失败。
- 第二条当场抓到一个真问题：任务页引用了一张早就不存在的预览图，已换成现成的交通账本截图。
- 截图命令加了视觉基线：`shoot --baseline` 建基线，`shoot --diff` 比对，页面变了就退出 1；
  基线放在本机、不跟着部署仓库走，`CE_SHOOT_BASE` 可指定本地服务地址。
- 侧边栏高亮去掉了「锁 1 秒」的魔法数字，改成滚到点中那节、或人一动滚轮才交还；
  页面变高（图片懒加载）不再只靠滚动事件发现，加了尺寸监听。

## 0.6.7 — 2026-12-03
语言切换与阅读模式切换的转场，改成和卡片进详情页同一套参数。

- 原来语言切换是「旧页 80ms 淡出 + 新页 150ms 淡入」，用的是 `--ease-out`；
  卡片进详情页用的是 `--m-move`（200ms）配 `--m-ease-settle`。两者手感对不上
- 现在四处转场（语言切换、阅读模式切换，各自的旧页与新页）统一为 `var(--m-move)` + `var(--m-ease-settle)`
- 跨文档转场仍保持整页不淡入、只让共有元素移动，未受影响

验证：改前实测语言切换新页动画时长 200ms；把该规则临时换成 `--m-enter` 后实测变为 320ms，
确认新规则确实在生效而非被旧规则覆盖；还原后语言中英切换正常、无控制台报错；
58 个测试通过，`check` 与文案校验通过。

## 0.6.7 — 2026-12-03
再生纸稿接入同一套设计 token：

- `deck_tokens.py` 增加浅色主题 `LIGHT`（纸底/墨字/陶土/线）与 `hx()` / `rgb()` 一对转换
- `paper-deck/build_deck.py`：7 处十六进制色改为 `hx(LIGHT[...])`，字体路径改为 token，删掉本地 `rgb()`，
  默认字号走 `fs(32)`
- `tools/check_decks.py` 的 token 校验覆盖第三份脚本：十六进制色、裸字号、`Pt()` 都会被拦
- `DECKS.md` 与 `DESIGN-SYSTEM.md` 写明「深色给主 deck、浅色给再生纸稿」

验证：中英两版 50 张渲染图与改前逐字节一致（纸感未变）；`check_decks.py` 通过（原语一致 + token 检查）；
中英 pptx/PDF 已重建。

## 0.6.6 — 2026-12-03
卡片进详情页的转场从"挂了个名字"做到真能对上元素。

- 原实现给整张卡挂 `view-transition-name`，详情页对应的是页头整块，两边形状、内容都不匹配，
  飞过去只会像一块色块在缩放
- 改为共用**标题文字**：点击时把卡片的 `h3` 命名为 `ce-title`，详情页 `#m-title` 用同一个名字，
  于是标题从卡片位置移动到页头位置，其余内容正常交叉淡入
- 旧标题快照设 `animation: none`，避免与交叉淡入叠加产生重影；`mix-blend-mode: normal`
  防止两版文字叠在一起发灰
- 浏览器不支持跨文档转场时自动退化为普通跳转，不额外判断

验证：本地点击 `.work-card` 跳到 `mission.html?m=l3`，详情页 `#m-title` 计算样式为 `ce-title`、
文字已渲染、无控制台报错；`CSS.supports('view-transition-name')` 为真；
录屏取帧确认跳转前后页面正常。58 个测试通过，`check` 与文案校验通过。

## 0.6.6 — 2026-12-03
演示稿接入设计系统（配色统一为「墨底反相」）：

- 新增 `deck_tokens.py`：色板、字号刻度、版心、线宽、字体，英文稿与中文稿共用同一份
- 英文稿 `deck_en.py`：30 处字号改为 `fs()` 取档、色板改为导入；渲染结果与选定方案逐字节一致（9/9）
- 中文稿 `/root/workspace/asj/deck.py`：66 处字号、6 处旧色、默认参数与遮罩归位；旧域名链接改为
  `poly-asj-cultivated.github.io`
- `tools/check_decks.py` 增加 token 检查：稿子里写死颜色或裸字号会退出非零
- `DECKS.md` 与 `DESIGN-SYSTEM.md` 补「演示稿」一节

验证：`check_decks.py` 通过（11 个受保护原语一致 + token 检查通过）；英文渲染 9/9 与选定方案逐字节一致；
中英 pptx/PDF 均重建成功。

## 0.6.6 — 2026-12-02
交互回执层：按「最值得加的 12 条」把全站可交互元素补上反馈动效。

- 按压回执：按钮、卡片、chip、语言开关按下时缩到 `--m-scale-surface`，抬起走 spring
- 表单结果提示改成淡入上移，避免提示插入时版面跳一下
- 输入框与多行框聚焦时下边线由中间向两侧展开，聚焦位置一眼可见
- 反馈提交中锁定宽度并显示 spinner，配合 `aria-busy`，防止连点与文字跳动
- 正文内链下划线在悬停时拉开 2px→4px，比换色更轻
- 卡片族（条目、任务卡、故事卡、作品卡）统一抬升 `--m-nudge`
- 返回链接悬停左移，方向感与前进链接一致
- 折叠块补 chevron，展开时旋转 180°、内容淡入
- 故事卡右下角补箭头角标，悬停滑入，明确「整张卡能点进去」
- 账本数据变化后，更新过的行底色闪一次（颜色提示透明），靠签名比对识别
- 后台行入场淡入上移、出场淡出
- 故事卡与任务卡点击时挂上 `view-transition-name`，进入详情页接力出现

全部位移与动画在 `prefers-reduced-motion: reduce` 下关闭，仅保留颜色变化；
hover 效果包在 `@media (hover: hover)` 内，触屏设备不触发。

验证：`/tmp/verify-motion.cjs` 逐条读取计算样式确认生效；reduce 模式下卡片 transition 为 none；
折叠 chevron 与卡片角标截图核对；58 个测试通过；`check` 与 `check-design` 通过；文案 702 条 0 问题。

## 0.6.5 — 2026-12-02
设计系统固化 + 全站 CSS 收干净 + 站点专用 skill：

- 新增 `DESIGN-SYSTEM.md`：审美三条、token 档位、组件配方、动效选择表、反模式。其中 token 表由
  `tools/lib/design-doc.mjs` 从 CSS 的 `:root` 生成，`--verify-doc` 会比对，文档不可能与代码漂开
- 新增 `tools/check-design.mjs` + `tools/lib/design-guard.mjs`：扫写死的颜色/时长/圆角/间距/曲线，
  合理例外（中性 rgba、0、`var()` 兜底、`token-ok` 注释）放行；接进 `check`，基线清零后为硬拦
- 全站 CSS 写死值 168 → 0：94 处 rgba 换成 `color-mix()`，圆角统一到三档，自创曲线归到 token，
  删掉 `motion.css` 里被后续定义覆盖的 3 个曲线 token；新增 token：`--sp-0-5` `--sp-1-5` `--media-void`
  `--m-shimmer` `--m-ambient` `--m-instant` `--m-ease-expo` `--pv-ink/line/deep/void`
- 新增 skill `cultivated`（`~/.agents/skills/cultivated/`）：入口按任务分诊到设计系统 / 动效 /
  开发流程 / 踩坑四份参考

验证：`shoot` 20 张截图逐字节一致；`preview.html` 与改前比 0.11% 像素差、单通道最大差 1（8 位色深舍入）；
58 个测试通过；`check` 通过（121→122 个 token 全部有定义）。

## 0.6.5 — 2026-12-02
清掉英文模式下仍会冒出中文的几处，并把公共取词补齐：

- `shared.js` 增加 `applyContentI18n()`：`admin.html`、`preview.html` 不引 `app.js`，
  之前 `data-i18n` 在这两页上从不生效，切到英文仍显示中文。现在所有页面统一走它，
  与 `app.js` 写入相同的值，重复执行无副作用
- `data.js` 里 `corner: "双语 · 8p"`、`corner: "双语"`、`date: "9 → 11 月"` 改为词条引用，
  `app.js` 渲染时用 `t()` 取值；兜底文案 `"中文 · "` 改成语言中性的 `"ZH · "`
- `story-rail.js` 的 `labelOf()` 还在读已经废弃的 `data-zh`/`data-en`，改成先取
  `h2` 内 `[data-i18n]` 的键查表，故事页侧栏因此显示英文
- `preview.css` 窄屏（≤560px）工具条改为可换行、`pv-tools` 允许收缩，
  修掉英文模式右侧按钮顶出视口 41px 的横向溢出
- 修 `content.js` 顶部的 `window.CE_CONTENT = window.CE_CONTENT = {...}` 重复赋值（v171 整并时带出）
- `tools/check-copy.mjs` 的比对基准从 `/tmp` 临时文件改成仓库内 `tools/copy-baseline.js`，
  v171 整并后旧基准会误报「丢了 500 多条」

验证：本地起服务用 Playwright 逐页切英文（16 页 × 中英），除 changelog 英文句里
故意保留的中文名「纸迹」外无中文残留；preview 溢出从 41px 降到 0；`check-copy` 702 条 0 问题；
49 个测试通过；`check` 通过。

## 0.6.5 — 2026-12-02
中央文案表整并（`site/assets/content.js` 1286 → 698 条，130.3 → 91.9 KB）：

- 78 组是同一句话存了多份（如「成果库」存了 44 个键）；中文相同而英文不同的不并。
  规范键选「被引用且编号最小」的那个，引用处跟着改键名，文案本身一字未动
- 48 条完全没人引用的词条删除
- 新增 `tools/lib/i18n.mjs`（解析 / 分析 / 整并）与 `tools/i18n-clean.mjs`（可重复运行，
  默认只报告，`--write` 才落盘）
- `check` 增加文案表校验：引用了不存在的键直接拦下（会渲染成空白）；死词与重复只提醒

验证：33 个文件（含 `_partials` 的页脚与顶栏模板）改写前后解析出的中英文案逐文件完全一致；
49 个测试通过；partial 一致；`check` 通过。

## 0.6.4 — 2026-12-02
任务卡改成整张可点，任务详情页重排成「手册原文 / 我们的理解 / 我们的计划 / 最终成果」四段：

- 阶段页 4 张 `.pm-card` 由 `<article>` 改成覆盖链接 `<a class="pm-hit">` 铺满整卡，
  卡内「看做法与成果 →」小链接删除；下载按钮留在 `.pm-links` 并抬到 `z-index: 2`，
  链接嵌链接的非法结构得以避免。`story-our-climate.html` 的 `work-card` 早就是 `<a>`，未动
- 任务详情页四段（`mission.html` + `mission.js` + `missions-data.js`）：
  手册原文引用未经改写的英文原句并附译文与出处（哪一节、PDF 第几页、级别）；
  计划段支持条形图（L3 用 10/11 月打车与地铁骑行次数，24/6/17/57）与步骤列表；
  成果段给「去纸迹 / 看作品库」两个跳转
- 修掉一个一直没被发现的取词 bug：`mission.js`、`story-timeline.js`、`preview.js` 的
  `pick()` 对字符串一律原样返回，导致 `missions-data.js` 里转成键名的 49 条文案
  整段显示成 `k1154` 这样的键号。现在字符串先查 `window.CE_CONTENT`
- `check-copy.mjs` 与 `validators.mjs` 的豁免表补上「我们的理解 / 我们的计划」两个栏目名

验证：`check` 通过；`check-copy` 1286 条 0 问题；本地起服务用 Playwright 实测
`mission.html?m=l3` 渲染出 4 段、4 条图表，中英标题都正确；阶段页 4 个 `.pm-hit`
指向 `mission.html?m=l3|m9|m10|m14`，卡内残留小链接 0 个。

## 0.6.4 — 2026-12-02
前端公共小工具收成一份 `site/assets/shared.js`（`esc` / `auth` / `when`），16 个页面在其它脚本之前引入：

- `esc` 原本 7 份：6 份等价，`story-timeline.js` 那份漏转义单引号，往属性里插值会被截断
  （等于留了个注入口子）。现在全站一份，单引号转成 `&#39;`
- `auth`、`when` 各 2 份且实现完全一致，一并收进去
- `t()` 没有合并：前端取词有四种语义（查 `window.CE.i18n`、查 `CE_CONTENT` 词库、查 `DICT`、
  按 `{zh,en}` 对象取），兜底顺序各不相同，合成一个会改掉部分页面的取词结果；四份留在原文件并注明

验证：`check` 通过；40 个测试通过；在 Node 里实跑 `shared.js` 确认 `esc(null)`→空串、
`esc(0)`→`"0"`、`esc("'")`→`&#39;`、`when("2026-11-29")`→`2026.11.29`、`auth()` 仍返回 `CE.auth`。

## 0.6.4 — 2026-12-02
部署四道硬门槛，新增 `tools/lib/release-gates.mjs`，接入 `deploy`（都在动版本号和搭副本之前跑）：

- 部署说明少于 6 字、或只有 fix / 更新 这类词 → 拒绝
- 部署仓库有未提交改动（`uploads/`、`files/preview/up/` 除外）→ 停下，不再静默覆盖
- 部署前自动跑 `node --test tools/tests/*.test.mjs`，不过就不发布
- 必须有本版本条目；发布成功后记录站点指纹，页面没变时下次可豁免

partial 同步收成引擎：新增 `tools/lib/partial-sync.mjs`（遍历、幂等、`--check`、退出码）和
`tools/sync-partials.mjs`（一次跑完页脚 + 顶栏）；`tools/sync-footer.mjs` 96→57 行、
`tools/sync-shell.mjs` 88→68 行，各自只留规则；`tools/ce.mjs` 两个 wrapper 合一；
校验器 `footerSynced` + `navSynced` 合成 `partialsSynced`。

验证：测试 28→34 全过；`node tools/ce.mjs check` 通过；`node tools/sync-partials.mjs --check` 报告一致。

## 0.6.3 — 2026-12-02
`site/changelog.html` 补齐 v143–v166：新增五个阶段块（页面瘦身、Paper Trail 改名、样式回滚、
发布工具拆分、全站文案改写）；版本区间标签与头部描述改由词库管理。

## 0.6.3 — 2026-12-02
整站文案改写：首页、纸迹、任务、成果库、故事页、团队、反馈按客观陈述重写。新增
`tools/check-copy.mjs`，校验数字不变与禁用句式，接入 `check`。

## 0.6.3 — 2026-12-02
11 个完整顶栏页面的 header 收成 `site/_partials/nav.html` 单一来源；新增
`tools/sync-shell.mjs` 与顶栏一致性校器（现为 `partialsSynced`）。

## 0.6.2 — 2026-12-02
deck 画图原语加漂移检查（`tools/check_decks.py`，AST 比对 11 个受保护原语）；删掉根目录
影子副本 `deck.py`；`DECKS.md`、`OurWorld-摘要.md` 指向中文流水线的真实位置。

## 0.6.2 — 2026-12-02
语言系统重构：PPT 五条流水线全部改写为客观陈述；站点 1229 条文案收进中央词库
`site/assets/content.js`，HTML/JS 改为键引用；修掉 87 处第一人称、对比句、破折号，
以及 15 处英文模式漏中文。
