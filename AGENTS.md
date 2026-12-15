# CultivatED 站点 · 给代理的导航

改东西之前先读这四条，别的都不用记：

1. **源目录**是 `/sdcard/CultivatED/site/`（唯一可编辑的地方）。
   部署仓库 `/root/workspace/cultivated-site/` 是**拷贝产物**，不要直接改，改了下次部署会被覆盖。
2. **发布只用一个命令**：`node tools/ce.mjs deploy "改了啥"` —— 它自己 build 版本号、跑 check、拷贝、提交、推送、等线上生效。
   改完不部署等于没改；只部署不 check 会被 pre-commit 拦住。
   **改完先跑 `node tools/ce.mjs check`（约 7 秒），别拿 `deploy` 当校验器。** 它和 deploy 跑同一套校验
   （版本 / 链接 / JS 语法 / CSS 配平 / 文案），但 deploy 还要建副本、推远端、等 CDN，一轮两三分钟。
   2026-12 有一轮改了链接结构，靠反复 deploy 撞报错撞了 17 次、四十多分钟；同样的错 `check` 一次就全打出来。
   涉及移动页面 / 改链接结构 / 批量改 HTML 时，改一次跑一次 `check`，绿了再 deploy。
   **别用全局正则批量改 HTML。** `s.replace(/href="\.\.\//g, ...)` 这类一次性替换会连 `<base href="../../">`、
   `data-i18n` 属性、JSON 里的字符串一起改掉；2026-12 一轮里把 `<base>` 自己改成了 `href=""`，
   又把几十处路径改成重复前缀。要批量改就按「逐文件 + 解析后确认目标存在」的方式写小脚本，
   改完立刻 `check`；单页内的小改直接用 `edit` 精确替换。
   发布前有四道硬门槛，任何一道不过都不动版本号、不搭副本：说明至少 6 个字且不能是 fix/更新 这类词；
   部署仓库不能有未提交改动（uploads/ 与 files/preview/up/ 除外）；`node --test tools/tests/*.test.mjs` 必须全过；
   `CHANGELOG.md` 必须有本版本条目（站点页面与资源完全没变时豁免，发布成功后会记住站点指纹）。
   写 `CHANGELOG.md` 时用 `## v<版本> — <日期>` 加几条要点；
   写之前先看该写哪个号：`node tools/ce.mjs changelog --next`；同一个版本号出现两次会被 `check` 直接拦下。给人看的摘要仍写在 `site/changelog.html`。
   发布前想看会动哪些文件：`node tools/ce.mjs pending`（忽略发布时补的版本号后缀，只列真改动）；
   开工前想看全局状态：`node tools/ce.mjs status`（版本、锁、并行会话、发布副本）；想看某页真实渲染：
   `node tools/ce.mjs probe paper-trail/index.html [--nojs]`（标题、当前 tab、高亮块位置、眉标文本，`--nojs` 关脚本）。
   版本号被别的会话顶掉时：`node tools/ce.mjs changelog --renumber v177` 自动改号并挪到最前（重复条目会被去掉）。
   部署仓库是生成物：推送被拒时 `deploy` 会自动对齐远端、按源目录整棵重建再推（不 merge），版本号也取远端已发的号 +1；
   真要手动救，别 rebase，`git -C /root/workspace/cultivated-site reset --hard origin/main` 后重跑 deploy。
   **部署只发 `site/`**；仓库根目录的工具、文档、`deck_tokens.py` 不上线，别用发布来验证工具改动。
   改完页面顺手拿视觉证据：`node tools/ce.mjs shoot --baseline` 建基线、`shoot --diff` 比对（有变化就退出 1），
   本地服务端口不一样时用 `CE_SHOOT_BASE=http://127.0.0.1:<端口>/site` 指路。
   关本地预览服务别写会匹配到自己的 `pkill -f "http.server 8765"`（会连自己一起杀，命令静默不执行）；
   用 `pkill -f "[h]ttp.server 8765"`，或者按 PID 关。
   现在 `check` 还会硬拦两类以前靠人记的事：任务详情四段（原文/理解/计划/成果）缺一段、
   `assets/data.js` 或 `assets/missions-data.js` 里引用的图片 PDF 不存在——都是直接失败，不是提醒。
   改词表别手改 `site/assets/content.js`（快三千行），用 `node tools/i18n-set.mjs k1294 --zh "…" --en "…"`，
   一次写中英两条，违反文案规则会当场拒绝。
   文案的机器检查在 `tools/lib/validators.mjs` 的 `copyRules`：词表、页面行内兜底、`assets/*.js` 三个扫描面，违规直接失败；
   写作规则在 `docs/writing-rules.md`，中英文的语感标准在 `.scratch/copy-audit/VOICE.md` 与 `EN-VOICE.md`。
   页面兜底和词表漂移了：`node tools/sync-fallback.mjs --check` 只报告，`--write` 按词表中文改回去。
   数字基线 `node tools/check-copy.mjs`，确认是真改动再 `--accept` 接受（误报多半来自分词和空格）。
3. **改样式前先读 `DESIGN-SYSTEM.md`**：颜色/字号/间距/圆角/动效只能取 token 档位，
   `node tools/check-design.mjs` 会拦写死值；改完 `--sync-doc` 同步文档表格。
4. **PPT 有三条流水线**（改 PPT 前看 `DECKS.md`）：
   中文 `/root/workspace/asj/deck.py → render.py → build_pptx.py`；英文 `/sdcard/CultivatED/deck_en.py → build_en.py`；
   再生纸 `paper-deck/build_deck.py`（中英各一份）。
   三份稿子的颜色与字号都从仓库根目录 `deck_tokens.py` 取，**改配色只改那一个文件**；
   `python3 tools/check_decks.py` 会拦写死值，`node tools/verify-decks.mjs` 会确认画面没变。

事实口径（别再从记忆里推）：英文版是**主版本**、中文版是给同学/中文老师的简读版；网站默认语言英文；
证据里出现人脸必须打码；部署只有 GitHub Pages 一处（`https://poly-asj.github.io/cultivated/`）。

## 并发会话与工作树（2026-12 立）

**每个会话开工前先 `git worktree add ../ce-<名字> -b session/<名字> origin/source`，在这个独立工作树里改；改完提交、push、开 PR 到 `source`。不要在 `/sdcard/CultivatED` 这棵主树里跟别的会话抢同一批文件。**

源码就在托管站点的那个仓库：`POLY-ASJ-CultivatED/cultivated`（origin）。两条分支分工：

- `source`：源码主线（`site/` 源文件、`tools/`、`docs/`、配置），**所有 PR 都提到这里**；
- `main`：`deploy` 推上去的线上产物，GitHub Pages 从这里发布，**不要手改 main**。

其余规矩：

- 主树只做三件事：跑 `deploy`、合并分支、看线上。两个会话同时在主树里改，会出现「刚写好的属性被整页重写吞掉」这类事故，2026-12 真实踩过两次。
- 开工先 `node tools/ce.mjs status`：看构建号、CHANGELOG 顶、发布 tag、部署锁、还有没有别的会话在跑；有锁或有人在跑就先说清楚再动手。
- 会读-改-写仓库级文件的命令（`deploy`、`changelog --renumber`、`sync-fallback --write`）共用 `tools/.deploy.lock`，撞上会拿到明确提示；不要手动删锁，先看 `status`。
- 收尾：`git add -A && git commit`，`git push -u origin session/<名字>`，然后 `gh pr create --base source`；合并后删掉分支和工作树。别绕过去直接改主树或 main。
- 合并前主干又动了：先 `node tools/pr-sync.mjs --dry-run` 看会不会撞；确认没撞就跑 `node tools/pr-sync.mjs`。它只把你改过的文件重放到最新 `source` 上，主干自己的改动不卷进你的 PR；同一个文件两边都改过就停下报出来（退出码 2），不替你选边。
- 开了 PR 之后：`node tools/pr-progress.mjs --pr <编号> --failures "…" --lessons "…"`，把改动、失败原因、经验教训写进归档仓库 `cultivated-progress` 的 `reports/06-PR-LOG.md` 并推送；站点内容有实际更新时再跑 `node tools/sync-progress.mjs "…"` 做整树镜像。
- **一次 PR 最好至少覆盖 5 个版本**（v<起>…v<止>）：小改动先在自己分支上连续部署、验证，攒够一批再开 PR，别一版一个 PR；不足 5 个版本就在描述里写一句原因（比如线上紧急修）。
- 流程细节（worktree 命令、PR 步骤、锁的行为、冲突处理）在 `docs/并发工作流.md`。

### 读重不派队友（2026-12 实测）

审计、通读多页、写长报告这类**读重型**任务，Lead 自己做；非拆就一页一票。2026-12 实测审计派 7 个挂 6 个，实现类（改 1–2 个文件）派 4 个全成。加「一次一页、审完落盘」的纪律也没救回来，是通道能力边界，不是提示词问题。

### 写报告前跑断言核对

报告里凡是反引号包着的类名、选择器、CSS 变量、文案键、文件路径，写完先跑一遍：

```
node tools/verify-report.mjs .scratch/<报告>.md
```

它回仓库逐个核对，找不到就退出 1。2026-12 我写的审计报告里 `.verdict` 根本不存在（只在记忆里存在），就是因为没跑这一步。判否定也要小心：说「某类没有样式」前，先把**所有** css 都搜一遍，别只搜 `style.css`。

## 派活给子 agent（2026-12 立）

一次派活一个目录：`prompt/<年月日时分秒>/`（14 位数字，如 `20261203074211`），里面三份——`Prompt.md`（要做什么、不许做什么）、`paths.md`（读哪、写哪）、`acceptance.md`（怎么算过，带命令和阈值）。

派活消息只写目录路径加一句「按 acceptance.md 自检后回报」，不要把简报正文粘进消息，也不要说「自己探索仓库」。粘正文或放开探索，子 agent 会把简报和整个仓库再读一遍，上下文直接爆——2026-12 派七个挂五个就是这个原因。目录命名和用法见 `prompt/README.md`。

## 每次被触发先做这件事（开机检查）

**每个新对话、每次接手任务的第一步**，先跑：

```
node tools/progress-read.mjs
```

- 输出 `UNCHANGED` → 归档没变化，直接干活，不要复述它的内容。
- 输出 `CHANGED` → 私有归档仓库的 `progress.md` 变了，**先把打印出来的内容读完**再动手；需要全文时读
  `/sdcard/CultivatED/progress-repo/progress.md`。
- 退出码 `2` → 网络或凭据问题，不代表「没变化」；一句话说明即可，不要吞掉。

这条已经从「靠记住」变成「机器拦」：`build` / `check` / `deploy` 一开头都会自动跑一次（`--quiet`），
归档变了会直接打印一大段提示；网络挂了只提示一行、绝不阻断发布。CI 副本里没有 `progress-repo/`，会自动跳过。

**每次 `deploy` 必须把进度写进私有仓库**：`node tools/ce.mjs deploy "..."` 已内置归档同步
（`tools/sync-progress.mjs` → `tools/gen_progress.py` 生成 `progress.md`，推到
`ShawnSun-debug/cultivated-progress`）。归档推送失败会打印原因，**不要当没发生**；
同步脚本会先 `fetch + reset --hard origin/main` 与远端对齐（远端有 Actions 定时自动提交，
不对齐必然 push 被拒）。

## 体积纪律（2026-12 瘦身后）

- 归档仓库只镜像**代码和文档**：`视频素材/`、`site/files/`、`paper-deck/`、`deck_teaser/`、`netlify/node_modules`
  以及 pptx/pdf/xlsx/jpg/png/mp4/字体都在 `tools/sync-progress.mjs` 的 `SKIP_REL`/`SKIP_EXT` 里排除。
- 大素材别往工作区根目录丢；确需留存就放 `视频素材/` 这类已被排除的目录。
- 删任何文件前先跑 `grep` 确认没被 html/js/css 引用，并核对 `realpath`；判断不了就先问。

## 输出纪律（省 token，也省来回重跑）

- 单条命令最多打印 40 行（`| head -40`），完整内容写 `/tmp/*.log` 再 grep；输出被截断后重查是最常见的浪费。
- 需要「每页长什么样」的事实：`node tools/page-facts.mjs`（title / h1 / hero 壳 / 面包屑 / 入链 / 是否 JS 渲染），别手搓一次性正则。
