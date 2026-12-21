# CultivatED 站点 · 给代理的导航

## 开工三步

1. `node tools/progress-read.mjs`：打 `UNCHANGED` 直接干活；打 `CHANGED` 先读完再动手；退出码 2 是网络/凭据问题，说一声，别当没变化。
2. `node tools/ce.mjs status`：版本号、CHANGELOG 顶、发布 tag、部署锁、有没有别的会话在跑。
3. 有别的会话并发时，先按 `docs/并发工作流.md` 开独立工作树。

## 改哪里

- 站点源文件只有 `site/`；发布线上页面只发 `site/`，仓库根目录的工具和文档不上线，别用发布来验证工具改动。
- `/root/workspace/cultivated-site/` 是部署拷贝，deploy 会整棵覆盖，不要手改。
- 改完先 `node tools/ce.mjs check`，绿了再 `node tools/ce.mjs deploy "改了啥"`；别拿 deploy 当校验器。
- 别用全局正则在整批 HTML 上一次性替换：会连 `<base href>`、`data-i18n` 属性、JSON 字符串一起改掉。批量改就逐文件写小脚本、解析后确认目标存在；单页小改用 edit。
- 版本号由 `ce build` 写，不要手改 HTML 里的 `?v=`。

## 常用命令

- 选版本号：`node tools/ce.mjs changelog --next`；被别的会话顶号用 `changelog --renumber v177`。版本说明写进 `CHANGELOG.md`，给人看的摘要写 `site/changelog.html`。
- 看会动哪些文件：`node tools/ce.mjs pending`；看某页真实渲染：`node tools/ce.mjs probe paper-trail/index.html [--nojs]`。
- 视觉证据：`node tools/ce.mjs shoot --baseline` 建基线、`shoot --diff` 比对（有变化退出 1）；端口不同用 `CE_SHOOT_BASE=http://127.0.0.1:<端口>/site` 指路。
- 看每页事实：`node tools/page-facts.mjs`（title / h1 / hero 壳 / 面包屑 / 入链 / 是否 JS 渲染）。
- 改文案：用 `node tools/i18n-set.mjs k1294 --zh "…" --en "…"` 写中英两条，不要手改 `site/assets/content.js`。写作规则 `docs/writing-rules.md`，语感 `.scratch/copy-audit/VOICE.md` / `EN-VOICE.md`。兜底漂移用 `node tools/sync-fallback.mjs --check` / `--write`；数字基线 `node tools/check-copy.mjs`，确认真改动再 `--accept`。
- 改样式：先读 `DESIGN-SYSTEM.md`；改完 `node tools/check-design.mjs`，改过 token 用 `--sync-doc` 同步文档表格。
- 改 PPT：动手前看 `DECKS.md`；检查用 `python3 tools/check_decks.py`、`node tools/verify-decks.mjs`。
- 写报告：反引号里的类名、选择器、CSS 变量、文案键、文件路径用 `node tools/verify-report.mjs .scratch/<报告>.md` 核对。

## 部署与归档

- 推送被拒时 deploy 会自动对齐远端、整棵重建再推。手动救别 rebase，`git -C /root/workspace/cultivated-site reset --hard origin/main` 后重跑 deploy。
- deploy 顺带同步进度归档（`tools/sync-progress.mjs`），推送失败会打印原因，要当回事。
- 关本地预览服务别写 `pkill -f "http.server 8765"`（会连自己一起杀），用 `pkill -f "[h]ttp.server 8765"` 或按 PID 关。

## 并发与 PR

源码主线是 `source`，`main` 是 deploy 推的线上产物，不要手改。开工 `git worktree add ../ce-<名字> -b session/<名字> origin/source`；收尾 commit → `git push -u origin session/<名字>` → `gh pr create --base source`。锁、撞车、归档记录见 `docs/并发工作流.md`。

## 事实口径

英文版是主版本，中文版是给同学和中文老师的简读版；网站默认语言英文；证据里出现人脸必须打码；部署只有 GitHub Pages 一处（`https://poly-asj.github.io/cultivated/`）。别从记忆里推这些。

## 派活与体积

- 派活给子 agent 见 `prompt/README.md`；评审规则见 `CODING_STANDARDS.md`。
- 大素材别丢在工作区根目录，放 `视频素材/` 这类目录。
- 删文件前先 grep 确认没被 HTML/JS/CSS 引用，并核对 realpath；判断不了就先问。
- 单条命令最多打印 40 行（`| head -40`），完整内容写 `/tmp/*.log` 再 grep。
