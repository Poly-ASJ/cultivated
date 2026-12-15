# 站内可交互元素 → 动效对照表

清点范围：16 个页面、370 个可交互元素、28 类。数值只用 `assets/motion.css` 里已有的 `--m-*` token。
判定原则（来自 /motion）：先过闸再定数值——高频但纯装饰的不加；能解释状态变化才值得加；
所有新增动效必须带 `prefers-reduced-motion` 与 `@media (hover: hover)` 门控。

真实 token 清单（以 `site/assets/motion.css` 的 `:root` 为准）：
时长 instant 80 / feedback 120 / surface 150 / exit 120 / move 200 / slide 240 / open 250 /
reveal 280 / enter 320 / page 300 / swap 150 / swap-gap 50 / stagger 70（单位 ms）；
位移 nudge 4 / travel 8 / rise 12 / rise-title 6；
缩放 surface .98 / dropdown .97 / dialog .96；
缓动 settle cubic-bezier(.22,1,.36,1) / enter cubic-bezier(.34,1.3,.64,1) /
glide cubic-bezier(.22,.61,.36,1) / spring cubic-bezier(.34,1.45,.64,1) /
expo cubic-bezier(.23,1,.32,1) / standard ease。

# CultivatED 动效候选（每要素一条）
站点：纯 HTML/CSS/JS，手机优先；token 已有 --m-*（80/120/150/200/240/250/280/300/320ms，缓动 settle/enter/glide/spring），位移 --m-nudge 4 / --m-travel 8 / --m-rise 12，缩放 surface .98 / dropdown .97 / dialog .96。
已有：卡片 hover 边框、图片淡入、数字滚动、图表入场、reveal、语言切换 view-transition、阅读进度、回顶部、导航 pill。

| # | 元素（实例数） | 建议动效 | 图标改动 |
|---|---|---|---|
|1|a.a 正文内链(148)|下划线从左展开（background-size 0→100%，--m-feedback）|—|
|2|a.nav-tab 顶栏标签(48)|切换时文字上滑换位＋当前项 pill 形变（已有 pill，补文字 stagger 70ms）|—|
|3|a.brand 站名(29)|hover 时字标轻微上提 1px + 字母间距收 0.2px（--m-move）|—|
|4|a.about-link 页脚链接(28)|箭头右移 4px + 下划线（--m-travel）|文字箭头改 SVG|
|5|a.submit-item 提交菜单(22)|整行左滑 2px、箭头跟进（--m-move，stagger）|—|
|6|a.act 行动链接(16)|箭头右移 4px，回落用 spring|→ 改 SVG 箭头|
|7|button.lang 语言开关(14)|已是 view-transition；补按下 knob 位移与 --m-scale-surface|分段开关替换纯文字|
|8|button.submit-trigger 提交按钮(11)|按下缩到 .98、抬起回弹；hover 抬 1px|—|
|9|a.entry 首页条目(8)|卡片抬升 2px＋缩略图 1.02 放大（--m-move）|—|
|10|a.work-card 故事卡(8)|整卡聚焦时角标箭头位移，焦点环 --m-feedback|角标改 SVG 箭头|
|11|a.btn / button.btn 按钮(7)|按压反馈（scale .98，--m-instant 按下、--m-feedback 回）|—|
|12|input.input 表单输入(5)|聚焦时下边线由中间向两侧展开（--m-surface）|—|
|13|a.mx-card 任务卡(4)|hover 抬升＋箭头位移，与 pm-card 统一|—|
|14|a.pm-hit 覆盖链接(4)|卡内箭头角标常驻，桌面 hover 时右移 6px（--m-move）|新增角标 SVG|
|15|label.field 表单标签(3)|聚焦时标签上移缩小（--m-surface）|—|
|16|button.pv-btn 预览按钮(2)|按下反馈＋翻页时图标切箭头的 morph|—|
|17|a.story-link 故事链接(2)|箭头位移＋下划线|—|
|18|a.pv-back 返回(1)|箭头左移 4px|—|
|19|textarea.textarea 多行框(1)|聚焦时容器描边渐显（--m-surface）|—|
|20|button.feedback-submit(1)|提交中按钮宽度锁定＋内嵌 spinner 淡入（--m-swap）|—|
|21|details/summary 折叠(1)|chevron 旋转 180°（--m-move）＋内容高度展开（--m-open）|加 chevron SVG|
|22|阶段筛选 chips|切换时 pill 滑动到新位置（--m-slide）|—|
|23|时间线圆点(story-timeline)|hover 放大 1.15、当前点呼吸（--m-move）|—|
|24|后台行（评论/上传）|新增行淡入上移、删除行淡出（--m-enter/--m-exit）|—|
|25|数字统计(.stat b)|已有 count-up；补单位淡入|—|
|26|复制/分享按钮|点按后图标切对勾＋回退（--m-swap 150ms）|复制→对勾 SVG|

---

## 独立评审结论（子 agent 打分，12 分制）

审出三处清单硬伤，原候选据此作废：

- **#26 复制/分享按钮不存在**：`clipboard`、`navigator.share`、`share-btn` 全站 0 命中。要做先做功能。
- **#22 筛选 chips 不是单选**：`.chip` 是 `aria-pressed` 的**多选**按钮（`app.js:299-302`），滑动 pill 会告诉用户"只能选一个"，动效撒谎。
- **#23 时间线圆点不能缩放**：那是 `<svg>`，`stroke-width: 2`，放大 1.15 会把描边一起拉粗；且 1.15 不在缩放表（只有 .98/.97/.96）。
- 另：#3 站名字距收 0.2px 会重排抖动；#14 右移 6px 不在位移表（只有 4/8/12）；#25 单位淡入与已有 count-up 重复。

### 最终 12 条（已按「同一套规则合并」去重）

| # | 元素 | 做法 | token |
|---|---|---|---|
| 1 | 全部按钮（`.btn` `.submit-trigger` `.pv-btn` `.feedback-submit`） | 按下缩、抬起回弹 | `:active` → `scale(var(--m-scale-surface))`，`var(--m-feedback) var(--m-ease-spring)` |
| 2 | 表单结果提示（成功/失败） | 淡入上移，避免行跳 | `opacity 0→1` + `translateY(var(--m-rise))`，`var(--m-enter)`，配 `aria-live` |
| 3 | 输入框 / 多行框聚焦 | 下边线由中间向两侧展开 | `scaleX(0→1)`，`var(--m-surface) var(--m-ease-settle)`，保留可见 focus 轮廓 |
| 4 | 反馈提交中 | 宽度锁定 + spinner 淡入 | `var(--m-feedback)`；reduced-motion 下换静态文字 |
| 5 | 正文内链（148 处） | 下划线从左展开 | `background-size 0→100%`，`var(--m-feedback) var(--m-ease-settle)`，仅 `hover:hover` 与 `:focus-visible` |
| 6 | 卡片族（`.entry` `.mx-card` `.pm-card`） | 统一抬升 | `translateY(calc(-1 * var(--m-nudge)))`，`var(--m-move) var(--m-ease-settle)` |
| 7 | 箭头族（`.act` `.story-link` `.pv-back` 页脚链） | 箭头位移 | `translateX(var(--m-nudge))`，`var(--m-move) var(--m-ease-spring)` |
| 8 | `details/summary` | chevron 旋转 + 内容展开 | `rotate(180deg)` `var(--m-move)`；`grid-template-rows 0fr→1fr` `var(--m-open)` |
| 9 | 故事卡角标 | 聚焦/悬停角标位移 + 焦点环 | `var(--m-feedback)` |
| 10 | 记录新增/更新 | 背景一次性高亮后淡出 | 只动 `background`，`var(--m-surface)` |
| 11 | 后台行增删 | 入场淡入上移、出场淡出 | `var(--m-enter)` / `var(--m-exit)` |
| 12 | 卡片 → 详情页 | 跨文档 view-transition（二期） | 复用语言切换那套 |

### 执行批次
1. 按压回执：#1
2. 表单族：#3 #4 #2
3. 卡片与箭头：#6 #7 #9
4. 收尾：#5 #8 #10 #11；#12 单独立项

## 三档编排与数据条（2026-12，票 07 / 08）

进场不再「一刀切」：由 `motion.js` 给挂上 `.reveal` 的块标 `data-tier`，样式按档取位移量。

| 档位 | 归属 | 位移 | 错峰 | 说明 |
| --- | --- | --- | --- | --- |
| `hero` | 页面首屏 / 页头块 | 0 | 无 | 只淡入，不做位移，避免首屏元素「跳一下」 |
| `title` | 小节标题（`h2`/`h3`/`.sec-head`） | `--m-rise-title`（6px） | 无 | 幅度小，只做「轻微上浮」的暗示 |
| `card` | 卡片、列表项、其余块 | `--m-rise`（12px） | `--m-stagger` | 幅度与错峰都最大的一档 |

四条硬规则：

1. **入场不用过冲缓动**。`--m-ease-enter`（y = 1.3）只留作交互反馈（按下去弹回那类），
   所有 `animation:` 简写的入场一律用 `--m-ease-settle`。any 检查脚本的 `entrance` 项会拦。
2. **数据条先长出来，标签与数字随后出现**。`.chart.in .bar-row` 用 `ce-data-text` 关键帧，
   延迟 = 条的生长时长 + 逐条错峰，保证读者先看到形状，再读数字。
3. **减少动态时全部归零**。`prefers-reduced-motion: reduce` 下 `ce-data-text` 设 `animation: none`，
   位移类过渡时长压到 0.01ms；检查脚本的 `reduced` 项要求「运行中的动画 0 个、位移类过渡 0 个」。
4. **首屏文案是 hero 档的唯一例外**。`.hero-copy` 的子元素由 `motion.css` 的 `ce-rise-in`
   自行入场（12px 上浮 + 70ms 错峰），不参与 `.reveal` 的预加载放行；
   因而 `motion.js` 的 `choreograph()` 会跳过它们。改动这两处时两边要一起看。

对应 token 在 `site/assets/motion.css` 顶部：`--m-rise`、`--m-rise-title`、`--m-stagger`、`--m-data-grow`、`--m-ease-settle`。
（`--m-data-grow` 已定义、暂时没有任何地方引用，不要以为它在生效。）
验证命令：`node tools/check-site.mjs --only entrance,reduced,reveal`。
