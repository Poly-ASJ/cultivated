# CultivatED 站点 · 给代理的导航

## 开工三步

1. `node tools/progress-read.mjs` —— 打 `UNCHANGED` 直接干活；打 `CHANGED` 先把内容读完再动手；退出码 2 是网络/凭据问题，说一句，别当没变化。
2. `node tools/ce.mjs status` —— 版本号、CHANGELOG 顶、发布 tag、部署锁、有没有别的会话在跑。
3. 有别的会话同时干活时，先按「并发与 PR」开独立工作树，别在主树抢文件。

## 进度归档

`deploy` 内置归档同步（`tools/sync-progress.mjs` → `tools/gen_progress.py` 生成 `progress.md`，推到 `ShawnSun-debug/cultivated-progress`）；归档推送失败会打印原因，**不要当没发生**。同步脚本会先 `fetch + reset --hard origin/main` 与远端对齐（远端有 Actions 定时自动提交，不对齐必然 push 被拒）。

`build` / `check` / `deploy` 一开头都会自动跑一次 progress-read（`--quiet`）：归档变了打印一大段提示，网络挂了只提示一行、绝不阻断发布；CI 副本里没有 `progress-repo/`，会自动跳过。

## 改哪里

- 源码只有 `site/` 一处可编辑。
- `/root/workspace/cultivated-site/` 是部署拷贝，不要直接改，改了下次部署会被覆盖。
- 改完不部署等于没改；只部署不验证会被 pre-commit 拦住。

## 改完先验，绿了再发

`node tools/ce.mjs check` 约 7 秒，和 deploy 跑同一套校验（版本 / 链接 / JS 语法 / CSS 配平 / 文案）。deploy 还要建副本、推远端、等 CDN，一轮两三分钟，**别拿它当校验器**。

- 动移动页面、改链接结构、批量改 HTML：改一次跑一次 check。
- **别用全局正则批量改 HTML**：一次性替换会连 `<base href>`、`data-i18n` 属性、JSON 字符串一起改掉。要批量改就逐文件写小脚本、解析后确认目标存在；单页小改直接用 edit 精确替换。
- check 硬拦两件事，不是提醒：任务详情缺「原文 / 理解 / 计划 / 成果」任一段；`assets/data.js`、`assets/missions-data.js` 里引用的图片或 PDF 不存在。

## 发布

`node tools/ce.mjs deploy "改了啥"`：建版本号、跑 check、拷贝、提交、推送、等线上生效。说明至少 6 个字，不能写 fix / 更新 这类词。

四道硬门槛，任何一道不过都不动版本号、不搭副本：

1. 说明至少 6 个字，不是 fix / 更新 这类词；
2. 部署仓库没有未提交改动（`uploads/`、`files/preview/up/` 除外）；
3. `node --test tools/tests/*.test.mjs` 全过；
4. `CHANGELOG.md` 有本版本条目（站点页面与资源完全没变时豁免，发布成功后会记住站点指纹）。

配套命令：

- 该写哪个号：`node tools/ce.mjs changelog --next`；同一个号出现两次会被 check 拦下。版本说明写 `## v<版本> — <日期>` 加几条要点，给人看的摘要写在 `site/changelog.html`。
- 会动哪些文件：`node tools/ce.mjs pending`，只列真改动。
- 某页真实渲染：`node tools/ce.mjs probe paper-trail/index.html [--nojs]`，看标题、当前 tab、高亮块、眉标文本。
- 版本号被别的会话顶掉：`node tools/ce.mjs changelog --renumber v177`，自动改号并挪到最前。
- 视觉证据：`shoot --baseline` 建基线、`shoot --diff` 比对（有变化退出 1）；端口不同用 `CE_SHOOT_BASE=http://127.0.0.1:<端口>/site` 指路。

**部署只发 `site/`**：仓库根目录的工具、文档、`deck_tokens.py` 都不上线，别用发布来验证工具改动。

部署仓库是生成物：推送被拒时 deploy 会自动对齐远端、按源目录整棵重建再推（不 merge），版本号取远端已发的号 +1。手动救别 rebase，`git -C /root/workspace/cultivated-site reset --hard origin/main` 后重跑 deploy。

关本地预览服务别写 `pkill -f "http.server 8765"`（会连自己一起杀、命令静默不执行），用 `pkill -f "[h]ttp.server 8765"` 或按 PID 关。

## 改文案

别手改 `site/assets/content.js`（快三千行），用 `node tools/i18n-set.mjs k1294 --zh "…" --en "…"`，一次写中英两条，违反文案规则会当场拒绝。

- 机器检查在 `tools/lib/validators.mjs` 的 `copyRules`：词表、页面行内兜底、`assets/*.js` 三个扫描面，违规直接失败。
- 写作规则 `docs/writing-rules.md`；中英文语感 `.scratch/copy-audit/VOICE.md` 与 `EN-VOICE.md`。
- 页面兜底和词表漂了：`node tools/sync-fallback.mjs --check` 只报告，`--write` 按词表中文改回去。
- 数字基线：`node tools/check-copy.mjs`，确认是真改动再 `--accept`（误报多半来自分词和空格）。

## 改样式

先读 `DESIGN-SYSTEM.md`：颜色 / 字号 / 间距 / 圆角 / 动效只能取 token 档位，`node tools/check-design.mjs` 会拦写死值；改完 `--sync-doc` 同步文档表格。

## 改 PPT

三条流水线，动手前看 `DECKS.md`：

- 中文：`/root/workspace/asj/deck.py → render.py → build_pptx.py`
- 英文：`/sdcard/CultivatED/deck_en.py → build_en.py`
- 再生纸：`paper-deck/build_deck.py`（中英各一份）

三份稿子的颜色与字号都从仓库根目录 `deck_tokens.py` 取，**改配色只改那一个文件**。`python3 tools/check_decks.py` 拦写死值，`node tools/verify-decks.mjs` 确认画面没变。

## 事实口径

别从记忆里推：英文版是主版本、中文版是给同学和中文老师的简读版；网站默认语言英文；证据里有人脸必须打码；部署只有 GitHub Pages 一处（`https://poly-asj.github.io/cultivated/`）。

## 并发与 PR

源码在 `POLY-ASJ-CultivatED/cultivated`。`source` 是源码主线，所有 PR 提到这里；`main` 是 deploy 推上去的线上产物，GitHub Pages 从它发布，**不要手改**。

- 开工：`git worktree add ../ce-<名字> -b session/<名字> origin/source`，在独立工作树里改。
- 主树只做三件事：跑 deploy、合并分支、看线上。两个会话同时在主树里改会互相吞改动，真实踩过两次。
- `deploy`、`changelog --renumber`、`sync-fallback --write` 共用 `tools/.deploy.lock`；撞上会拿到提示，别手动删锁，先看 `status`。
- 收尾：`git add -A && git commit`，`git push -u origin session/<名字>`，`gh pr create --base source`；合并后删分支和工作树。别绕过去直接改主树或 main。
- 主干又动了：先 `node tools/pr-sync.mjs --dry-run` 看会不会撞，确认没撞再跑 `node tools/pr-sync.mjs`。它只把你改过的文件重放到最新 source 上；同一文件两边都改过就停下报出来（退出码 2），不替你选边。
- PR 开了之后：`node tools/pr-progress.mjs --pr <编号> --failures "…" --lessons "…"` 写进归档仓库 `cultivated-progress` 的 `reports/06-PR-LOG.md`；站点内容有实际更新再跑 `node tools/sync-progress.mjs "…"` 做整树镜像。
- 一次 PR 最好至少覆盖 5 个版本（v<起>…v<止>）；不足就在描述里写一句原因，比如线上紧急修。
- 细节见 `docs/并发工作流.md`。

## 派活给子 agent

一次派活一个目录：`prompt/<年月日时分秒>/`（14 位数字），里面三份——`Prompt.md`（要做什么、不许做什么）、`paths.md`（读哪写哪）、`acceptance.md`（怎么算过，带命令和阈值）。

派活消息只写目录路径加一句「按 acceptance.md 自检后回报」，别把简报正文粘进消息，也别说「自己探索仓库」——子 agent 会把简报和整个仓库再读一遍，上下文直接爆（实测派七个挂五个）。用法见 `prompt/README.md`。

## 读重任务自己扛

审计、通读多页、写长报告这类读重型任务，Lead 自己做；要拆就一页一票。实测审计派 7 个挂 6 个，实现类（改 1–2 个文件）派 4 个全成。加「一次一页、审完落盘」也没救回来，是通道能力边界，不是提示词问题。

## 写报告前先核对

报告里凡是反引号包着的类名、选择器、CSS 变量、文案键、文件路径，写完先跑：

```
node tools/verify-report.mjs .scratch/<报告>.md
```

它回仓库逐个核对，找不到就退出 1。判否定也要小心：说「某类没有样式」前，把**所有** css 都搜一遍，别只搜 `style.css`。

## 体积与输出纪律

- 归档仓库只镜像代码和文档：`视频素材/`、`site/files/`、`paper-deck/`、`deck_teaser/`、`netlify/node_modules` 以及 pptx/pdf/xlsx/jpg/png/mp4/字体都在 `tools/sync-progress.mjs` 的 `SKIP_REL`/`SKIP_EXT` 里排除。
- 大素材别往工作区根目录丢，确需留存放 `视频素材/` 这类已被排除的目录。
- 删文件前先 grep 确认没被 html/js/css 引用，并核对 `realpath`；判断不了就先问。
- 单条命令最多打印 40 行（`| head -40`），完整内容写 `/tmp/*.log` 再 grep；输出被截断后重查是最常见的浪费。
- 想知道「每页长什么样」：`node tools/page-facts.mjs`（title / h1 / hero 壳 / 面包屑 / 入链 / 是否 JS 渲染），别手搓一次性正则。
