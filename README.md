<p align="center">
  <a href="https://poly-asj-cultivated.github.io/cultivated/">
    <img src="site/assets/readme/hero.svg" alt="CultivatED — 一张账页：戴陶土色圆点的站名，标题 Carbon cuts, made checkable，右侧三条数字：9–11 月 57 次骑行共 ¥73.10、11 月每天 6,504 步、9 到 11 月打车支出下降 69%，右上角戳记 CHECKABLE / EVIDENCE 3 / 8" width="100%">
  </a>
</p>

<h3 align="center">一所学校的碳账本：8 个人、4 项任务、8 个月，把减碳做成能核对的东西</h3>

<p align="center">
  <a href="https://poly-asj-cultivated.github.io/cultivated/"><b>线上站点</b></a> ·
  <a href="site/README.md">站点目录说明</a> ·
  <a href="CHANGELOG.md">版本明细</a> ·
  <a href="DESIGN-SYSTEM.md">设计系统</a> ·
  <a href="DECKS.md">三套 PPT</a>
</p>

---

## 这是什么

2026 学年，ASJ 琶洲校区做 Our World 主任务。我们组抽到的题目是减碳：先把这个校区和这八个人的碳是怎么排出去的算清楚，再谈怎么减。

这个站就是那本账。它不写宣言，只放能核对的东西：每一笔支出、每一张照片、每一页 PPT 都能点回原件；没留到的，页面上就写「缺」。

八个人，指导老师 George：

| 成员 | 任务 | 做什么 |
| --- | --- | --- |
| Kellie · Shawn | L3 减碳足迹（主任务） | 把上下学通勤整个换掉：早上骑车、晚上打车，改成每天骑车加地铁，交通记录逐月对比。海报、视频、书面方案也在这 |
| Leo · Andrew | Mission 9 手工再生纸 | 把废纸打成浆、抄成纸，做成能用的纸品 |
| Nathalie · Sunny | Mission 10 校园纸张调查 | 数清校园一周用纸量，找出可减的环节 |
| Dora · Ann | Mission 14 社区回收物 | 查社区回收站收哪些、怎么投、最后去哪 |

手册把一学年切成四块，我们按这个节奏走：

| 时间 | 阶段 | 要做的事 |
| --- | --- | --- |
| 2026.11 | 打底 | 11.05 启动会、11.09–11.11 三次户外拍摄、11.02 起逐笔记账、11.22 十四天打卡收官 |
| 2026.12 | 定型 | 12.18 交书面方案：问题、目标、行动、8 人分工、证据、时间线写清楚；海报主张与视频脚本出第一版 |
| 2027.01–04 | 执行 | 1 月确认范围与基线，2–3 月行动与反馈，4 月做可比复测 |
| 2027.05–06 | 登台 | 海报定稿、视频成片、英文讲稿与分段彩排，面向跨校来宾展示并答问 |

进度是 **Our Climate 已封存 → Our Food 进行中 → Our World 未开始**。12.18 那份书面方案是下一道硬期限。

## 站上有什么

<img src="site/assets/readme/shot-home.png" alt="站点首页截图：顶部四个数字（57 次骑行、6,504 步/天、−69%、12.18 截止），下面三件最新成品与三个阶段进度" width="100%">

*首页：四个数字都能点进去查，往下是三件最新成品和三个阶段。*

站点默认英文，页头能切中文。中文版是给同学和中文老师看的简读版，英文版是主版本。证据照片里出现人的，一律打码。

| 页面 | 它只管一件事 |
| --- | --- |
| `index.html` 首页 | 四个数字、最近三件成品、三个阶段进度、往下的入口 |
| `paper-trail/index.html` 纸迹 | 钱花在哪、出行方式、可交出的材料、原始记录。只公开交通相关的账，截图按时间和商户一笔笔归类，页头小计对得上 |
| `artifacts/index.html` 成果库 | 7 件作品，做完的和没做的都在，各标状态；PPTX 能翻页、能下载 |
| `mission.html` 任务 | 四项任务详情，按「手册原文 → 我们的理解 → 计划 → 成果」四段排 |
| `story-our-climate.html` 完整故事 | 比汇报稿细：谁做了什么、数字从哪来、哪里还没做到 |
| `team.html` 关于我们 | 八个人怎么分工、四个阶段走到哪、谁在维护这个站 |
| `support.html` 支持与鸣谢 | 学校与校徽，手册背后的 FAO、YUNGA、Sida，各自做了什么 |
| `artifacts/*` 阶段页 | Our Climate / Our Food / Our World 各自的阶段叙述与材料 |
| `changelog.html` 更新日志 | 每一版改了什么的摘要版，给人看的 |
| `feedback.html` 反馈 | 访客留言与投稿，走 Netlify Functions 收 |
| `admin.html` 后台 | 内容维护界面，依赖仓库外的后端 |

### 纸迹：账本长什么样

<img src="site/assets/readme/shot-paper-trail.png" alt="纸迹页面截图：金额小计、出行方式分布与逐笔交通记录表格" width="100%">

11 月这本账是支付宝记账本导出的交通记录：地铁、哈啰、骑安，22 笔，一笔一行，时间和商户都在。非交通交易不公开，所以页面上只有交通这一半。9–11 月合计 57 次骑行、¥73.10；11 月每天步数 6,504（App 估算）；9 到 11 月日常打车支出降了 69%。

## 做完了什么，还缺什么

7 件作品：4 件已发布，3 件在途。

| 状态 | 作品 | 是什么 |
| --- | --- | --- |
| 已发布 | 再生纸 · 从废纸到纸浆 | Leo 和 Andrew 用 6 张现场照片记录收集、浸泡、打浆、稀释清洗、抄纸、晾干；最后那张纸就是成品原料 |
| 已发布 | 主任务汇报 | 一份汇报两个语言版本：英文 6 页给评审，中文 7 页给同学和中文老师 |
| 已发布 | 出行账本 · 11 月 | 22 笔交通记录逐笔可查，页头小计对得上 |
| 已发布 | 自拍素材 A / B / C | 11.09–11.11 三段共 17 分 43 秒；有人脸的只公开打码封面 |
| 在剪 | 60–90 秒竖屏视频 | 六段分镜已写完，素材够剪，等粗剪 |
| 待交 | 四项任务书面材料 | M9 / M10 / M14 / Level 3 各一份，带过程、数据与反思，11.29 前要齐 |
| 待交 | Our World 书面方案 | 最终交上去的 PDF，选题 12 月锁死，12.18 截止 |

证据 8 条，齐了 3 条，剩下 5 条挂在页面上，是下一批活的清单：

| 证据 | 状态 |
| --- | --- |
| 启动会现场照 + 当天邮件截图 | ✅ 11.05 已确认 |
| 三段自拍素材 | ✅ 17:43 · 11.09–11.11 |
| 11 月出行账本 | ✅ 22 笔 |
| 14 天打卡原始记录 | 缺：每天的计数 |
| Mission 9 成品照片 + 反思 | 缺：成品照片（页面暂用幻灯片配图，已标明） |
| Mission 10 基线日均 | 缺：改同期对比 |
| Mission 14 社区回收记录 | 缺：带日期的照片 |
| Level 3 30 天打卡数据 | 缺：汇总表 |

宁可在页面上挂一行「缺」，也不拿好看的估计值顶上。这条不只是态度，也是下面数据层的设计约束。

## 我们怎么实现的

<img src="site/assets/readme/system.svg" alt="流程图：content.js、data.js、missions-data.js 进入 site/ 源目录，经 ce.mjs check 的四道门槛，由 deploy 整棵拷到部署仓库并推送到 GitHub Pages 的 main 分支，线上版本号每次发布加一" width="100%">

*一次改动怎么走到线上：内容进源目录，四道门槛过后整棵换树，Pages 只认 main。*

15 个 HTML 页面，一份 CSS，几个原生 JS 脚本，路径全部相对。没有框架、没有构建、不用 `npm install`。克隆下来起个静态服务就能看，随手打开一个 HTML 也能读个大概。

选纯静态不是图省事，是因为这个站要活到 2027 年 6 月：谁来接手都不该先花一天配环境。代价是全部规矩得靠人守——下面这些脚本，都是在补这个代价。

### 文案：一张词表，中英并排

`site/assets/content.js` 三千多行，键从 `k0001` 往下排。页面元素挂 `data-i18n`（还有 `-title` / `-tip` 变体），运行时按当前语言取一条。

这样做的好处是两种语言的说法永远挨着，改一句不会漏另一边；坏处是词表本身不可手滑——它有三千行，手改必出错，所以规定只能用脚本写：

```bash
node tools/i18n-set.mjs k1294 --zh "中文" --en "English"
```

一次写两种语言。漏写一边、或者用词违反写作规则（标点、口气、术语），当场被拒，不进词表。页面里的兜底文本和词表漂移了，`node tools/sync-fallback.mjs --check` 只报告，`--write` 按词表中文改回去。

### 内容：数据放 JS 对象，页面只负责摆

作品、任务、团队、阶段在 `site/assets/data.js`；任务详情的正文、图表、数字在 `site/assets/missions-data.js`。加一件作品就是往数组里加一项，不用碰 HTML。

缺数据的地方留 `待补`，页面会明说缺什么。证据那 5 条缺失就是这么来的：结构里先占位，等真材料到位再填，页面不会因此变成空白。

### 版本号：自己走，缓存不背锅

每发一版，`deploy` 把 `tools/.build-number` 加一，把全站资源引用补上 `?v=<构建号>` 这样的参数。GitHub Pages 的缓存很犟，这套参数是目前唯一让访客刷新就见新版本、且不用清缓存的办法。

构建号是发布系统的单一事实来源，当前值就在 `tools/.build-number` 里；`CHANGELOG.md` 另用语义化版本记，两边对得上。

### 发布：一条命令，四道门槛

```bash
node tools/ce.mjs deploy "这次改了什么"
```

它会自己跑 check、加版本号、拷树、提交、推送、等线上生效。但先过四道：

1. 说明至少 6 个字，不能是「更新」「fix」「改一下」这类空话——让人以后翻日志时知道这版到底改了什么；
2. 部署副本没有未提交改动（`uploads/` 与预览上传物除外），否则会被覆盖掉；
3. `node --test tools/tests/*.test.mjs` 全过，现在 15 个测试文件；
4. `CHANGELOG.md` 里有目标版本的条目；站点页面与资源完全没变时，按指纹豁免。

任何一道不过就停在原地，不升版本号、不搭副本。发布只以 `site/` 为页面来源；`tools/` 和 `worker/` 跟着进部署仓库给 CI 和上传 Worker 用，但不上线成页面。

发布被拒时 `deploy` 会自动对齐远端、按源目录整棵重建再推（不 merge），版本号取远端已发的号 +1。真要手动救，别 rebase：`git -C /root/workspace/cultivated-site reset --hard origin/main` 后重跑 deploy。

### 一致性：脚本兜底，不靠记性

- **导航页脚**：源文件在 `site/_partials/`，靠 `<!-- FOOT:BEGIN -->` 这类标记块同步到每个页面，改一处全站跟着走。
- **样式**：颜色、字号、间距、圆角、动效只能取 `DESIGN-SYSTEM.md` 的档位，写死值会被 `node tools/check-design.mjs` 拦下；改完 `--sync-doc` 同步文档表格。
- **PPT**：三套流水线（中文版 `/root/workspace/asj/deck.py → render.py → build_pptx.py`、英文版 `deck_en.py → build_en.py`、再生纸 `paper-deck/build_deck.py`）共用根目录 `deck_tokens.py`，配色与字号只改那一个文件；`python3 tools/check_decks.py` 拦写死值，`node tools/verify-decks.mjs` 确认画面没变。
- **文案检查**：词表、页面行内兜底、`assets/*.js` 三个扫描面，违规直接失败；数字基线用 `node tools/check-copy.mjs`。

### 后端：在仓库之外

登录、上传、反馈走 Netlify Functions（`netlify/functions`），上传另有一份 Cloudflare Worker（`worker/`）。密钥和口令都不进仓库。

所以克隆下来拿到的是完整前端，后台功能不会跟着跑起来，`admin.html` 也需要后端才活。

## 本地开发

```bash
python3 -m http.server 8917        # 在仓库根，打开 http://127.0.0.1:8917/site/
node tools/ce.mjs check            # 自检：版本、链接、JS 语法、CSS 配平、文案残留、字体字形覆盖
node tools/ce.mjs pending          # 会动哪些文件（忽略发布时补的版本号后缀）
node tools/ce.mjs status           # 版本、锁、并行会话、发布副本状态
node tools/ce.mjs probe paper-trail/index.html   # 某页真实渲染：标题、tab、高亮块、眉标
node tools/check-fonts.mjs         # 检查中英文公开页与词表字形是否 100% 被 woff2 覆盖
node tools/subset-fonts.mjs        # 从完整 TTF（默认 /root/workspace/claude-font/open，或 --src）重建 5 个 woff2 子集
```

端口别挑 8765 和 8899，这两个被占过，服务起不来只报一行 `OSError`。关服务别写 `pkill -f "http.server 8765"`，它会匹配到执行它的那条命令、静默不执行；写成 `pkill -f "[h]ttp.server 8917"`，或者按 PID 关。

`tools/.deploy.lock` 会被 `deploy`、`changelog --renumber`、`sync-fallback --write` 这类读-改-写仓库级文件的命令共用，撞上会拿到明确提示；不要手删锁，先看 `status`。

### 并行会话

多个会话同时改这棵主树会互相吞掉改动。规矩是每个会话 `git worktree add ../ce-<名字> -b session/<名字> origin/source` 在独立工作树里改，改完 push、开 PR 到 `source`；主树只做三件事：跑 deploy、合并分支、看线上。细节在 `docs/并发工作流.md`。

## 目录

| 路径 | 是什么 |
| --- | --- |
| `site/` | **站点源目录，唯一该编辑的地方**。15 个页面、词表、数据、样式、素材 |
| `site/README.md` | 站点目录说明；发布时拷成部署仓库根 README，即 GitHub 首页那份 |
| `site/assets/readme/` | 本说明用的图：hero、流程图、两张截图 |
| `tools/` | 发布、校验、词表、截图脚本。会跟发布进部署仓库供 CI 用 |
| `tools/tests/` | 15 个测试文件，发布前必须全过 |
| `deck_tokens.py` | 三套 PPT 共用的配色与字号来源，改配色只改这里 |
| `paper-deck/` | 再生纸 PPT 流水线 |
| `netlify/`、`worker/` | 上传与反馈的后端，不进页面 |
| `docs/` | 并发工作流、写作规则、视觉方向 |
| `site/files/` | 字体、PDF、视频、证据图片 |

部署副本在仓库之外（`/root/workspace/cultivated-site`），由 `deploy` 自动维护，不要手改，下次发布会被整棵覆盖。

## 文档索引

| 文件 | 什么时候读 |
| --- | --- |
| [AGENTS.md](AGENTS.md) | 接手第一件事：导航、发布规矩、并发约束 |
| [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) | 改样式前：颜色、字号、间距、圆角、动效的取值档位 |
| [DECKS.md](DECKS.md) | 改 PPT 前：三条流水线怎么跑 |
| [CODING_STANDARDS.md](CODING_STANDARDS.md) | 写页面脚本前的约定 |
| [CONTEXTS.md](CONTEXTS.md) | 术语口径（比如「阶段」「证据」到底指什么） |
| [CHANGELOG.md](CHANGELOG.md) | 查某次改动的来龙去脉，含改了哪些文件、怎么验的 |
| [docs/writing-rules.md](docs/writing-rules.md) | 写中英文文案的硬规则，机器检查按它来 |

## 这个站不适合谁

- 想找 React、Vite、Next 那种工程结构的人。这里没有组件框架，没有 API 路由，内容就是手写的 JS 对象。
- 想要 Markdown 写作流程的人。每页是独立 HTML，文案集中在词表里，改一句话要动词表而不是这一页。
- 想直接跑起后台的人。登录、上传、反馈都在仓库之外的服务里，克隆下来只有前端。
- 想要「改完就生效」的人。本地预览是即时的，线上要走 deploy 四道门槛，慢是故意的。

页面文案、图片、视频和 PPT 属于本项目作者。仓库没有 LICENSE，转载或引用之前先问一声。
