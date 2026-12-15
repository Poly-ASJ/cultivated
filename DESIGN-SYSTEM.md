# CultivatED 设计系统

改任何样式、加任何动效之前先读这一份。它是唯一依据：`CODING_STANDARDS.md` 里的设计口径以本文为准，
`AGENTS.md` 只留入口。

**一句话概括这套审美**：暖米白的纸感底子，一种陶土色做强调，字距和行距收紧，动效只负责说清
「从哪来、到哪去」，不做装饰。

---

## 1. 三条底层判断

1. **不用纯白纯黑**。底色是暖米白 `--bg #faf9f5`，文字是墨色 `--ink #1f1e1d`。纯白和纯黑会让页面显得像
   后台管理系统，这套纸感就没了。
2. **只有一个强调色**。陶土色 `--accent #a94e2c` 及其深浅档，只用于「可点击」和「当前在哪」。
   不做渐变、不用紫色、不引入第二个品牌色。
3. **动效克制**。每个动效都要能一句话说清它沟通了什么（层级、方向、状态变化）。说不清就删。
   不做无限循环的装饰动画。

## 2. 新元素的落地顺序

写新组件、新板块时照这个顺序走，不要自由发挥：

1. 先看有没有现成组件类：`.btn` `.card` `.pill` `.field` `.tag` `.nav-tab` `.stat` `.phase-card`。
   有就复用，别重新写一套外观。
2. 没有现成的，就组合 token：尺寸取 `--sp-*`、字号取 `--fs-*`、圆角取 `--r-*`、颜色取色板 token。
3. 跑 `node tools/check-design.mjs`，它会指出哪里写死了值。
4. 确实需要新档位（比如多一个间距档），先加进 `:root`，再跑
   `node tools/check-design.mjs --sync-doc` 把表格同步进本文，最后再引用。

**不允许**在业务样式里直接写 `#hex`、`12px`、`220ms` 这类字面值。确有必要（阴影、渐变、1px 细线）就在
行尾写 `/* token-ok: 理由 */`，让扫描器放行并留下理由。

## 3. 颜色怎么选

| 要画的东西 | 用哪个 token |
| --- | --- |
| 页面底色 | `--bg`（和 `--paper` 同值，语义不同：一个是页面，一个是纸面区块） |
| 卡片、浮层表面 | `--surface`，次级表面 `--surface-2` |
| 正文 | `--ink` |
| 次要正文 | `--ink-soft`，再弱一档 `--ink-quiet` |
| 辅助说明、图注 | `--muted`、`--faint` |
| 分隔线 | `--line`，需要更明显时 `--line-strong`，输入框边框 `--line-input` |
| 可点击、当前状态 | `--accent`，按下/悬停用 `--accent-deep`，浅底用 `--accent-soft` |
| 成功/正向 | `--ok-green` |
| 数据图 | `--data-green-1/2/3`、`--data-red` |

**带透明度的颜色**不要写新的 rgba，用混色表达意图：

```css
color: color-mix(in srgb, var(--ink) 10%, transparent);
```

这样底色改动时它跟着变，不会留下一个只在当前底色下正确的死值。

## 4. 字号与行高必须配对

字号和行高是两档表，配错会显得散。固定搭配：

| 场景 | 字号 | 行高 |
| --- | --- | --- |
| 首页大标题 | `--fs-d1/d2/d3` | `--lh-tight` |
| 区块标题 | `--fs-head`、`--fs-title` | `--lh-snug` |
| 导语 | `--fs-lead` | `--lh-body` |
| 正文 | `--fs-body` | `--lh-body` |
| 辅助文字 | `--fs-meta`、`--fs-caption` | `--lh-body` |

大字号紧、正文松，是这套排版读起来「不吵」的原因。不要给正文配 `--lh-tight`，也不要给大标题配
`--lh-loose`。

口径：**首页 h1 可用 `--fs-d3`，内容页一律 `--fs-d2`**（同一层级的标题不因页面不同而漂）。

## 5. 间距：只用档位表

`--sp-1`(4) `--sp-2`(8) `--sp-3`(12) `--sp-4`(16) `--sp-5`(24) `--sp-6`(32) `--sp-7`(48) `--sp-8`(64)
以及 20/28/36/40/44/52/56/72/76/80/88/92/96/100 这些补充档。

节奏约定：

- 组件内部（图标和文字之间）：`--sp-2` 或 `--sp-3`
- 卡片内边距：`--sp-4` 到 `--sp-6`
- 区块之间：`--sp-7` 以上
- 页面左右留白：走容器宽度 `--max`，不要给页面加左右 padding 硬凑

## 6. 圆角只有三档

| 用途 | token | 值 |
| --- | --- | --- |
| 按钮、输入框、小控件 | `--r-control` | 12px |
| 卡片、面板、容器 | `--r-container` | 18px |
| 标签、胶囊、圆点 | `--r-pill` | 999px |

一个页面里只允许这三档。不要出现 9px、10px 这种「差一点点」的圆角。

## 7. 动效：先查表，再动手

**交互类型决定档位**，不要凭手感挑时长：

| 交互 | 时长 | 曲线 | 说明 |
| --- | --- | --- | --- |
| 按压反馈、颜色变化 | `--m-feedback` (120ms) | `--m-ease-standard` | 要快，让人感觉「按下去了」 |
| 悬停、焦点 | `--m-move` (200ms) | `--m-ease-glide` | 不要抢戏 |
| 小位移、展开收起 | `--m-move` (200ms) | `--m-ease-glide` | 位移不超过 `--m-travel` (8px) |
| 浮层、菜单出现 | `--m-enter` (320ms) | `--m-ease-settle` | 带一点减速落位 |
| 浮层、菜单消失 | `--m-exit` (120ms) | `--m-ease-glide` | 消失永远比出现快 |
| 页面级切换 | `--m-page` (300ms) | `--m-ease-out` | 只在真正换页时用 |
| 列表依次进入 | `--m-stagger` (70ms) 间隔 | 同上 | 最多 6 项同时交错 |
| 打开面板/抽屉 | `--m-open` (250ms) | `--m-ease-settle` | 配合 `--m-scale-surface` |

补充说明：

- `--d-*`（fast/base/page/slow）是早期的通用档，**已废弃，仅为兼容保留**：2026-12 已从 `motion.css`
  删掉定义，使用点全部换成 `--m-*`（`--d-fast`→`--m-feedback`、`--d-base`→`--m-move`、
  `--d-slow`→`--m-enter`、`--d-page`→`--m-page`）。`--ease-out` / `--ease-in-out` / `--ease-spring`
  同样是旧别名，等价于 `--m-ease-settle` / `--m-ease-glide` / `--m-ease-enter`；`--ease-out` 已随
  2026-12 收口整条删除（`story-our-climate.html` 三处也换成 `--m-ease-settle`）。**新代码一律写 `--m-*`**，两套别混着写。
- 缩放不超过 `--m-scale-dialog` (0.96) / `--m-scale-dropdown` (0.97) / `--m-scale-surface` (0.98)。
  再小就有「弹出来」的廉价感。
- 移动距离不超过 `--m-rise` (12px) / `--m-travel` (8px)。大幅滑入不属于这套语言。
- 只动 `transform` 和 `opacity`。动 `top/left/width` 会掉帧。
- `prefers-reduced-motion` 打开时保留交叉淡入、去掉位移与过冲，**不要把时长归零**。

## 8. 组件配方（照抄即可）

**按钮 `.btn`**：`min-height: 44px`（触达下限）、内边距 `--sp-3 --sp-20`、圆角 `--r-control`、
字号 `--fs-body`、图标与文字间距 `--sp-2`。主按钮用 `--accent` 底 + 浅色字，次按钮用 `--surface` 底 +
`--line` 边。按下时 `transform: scale(0.98)`，时长 `--m-feedback`。

**卡片 `.card`**：`--surface` 底、`1px solid --line` 边、`--r-container` 圆角、内边距 `--sp-4` 到 `--sp-6`。
不加阴影；需要层级时换 `--surface-2` 底。

**标签 `.pill` / `.tag`**：`--r-pill` 圆角、字号 `--fs-caption`、字距 `0.06em`、文字大写、
内边距 `--sp-1 --sp-3`。

**表单项 `.field`**：输入框 `min-height: 44px`、圆角 `--r-control`、边框 `--line-input`、聚焦时
`box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 25%, transparent)`。

**导航项 `.nav-tab`**：文字用 `--fs-meta`，当前项用 `--accent` 且加 `aria-current="page"`，
悬停只用颜色变化不动位移动画。

**第一屏 `page-hero` + `page-head`**：深页第一屏只有一种骨架——外层 `section.page-hero`，
内层 `div.wrap.page-head`。全站六种旧壳（`hero` / `page-head` / `mx-hero` / `cl-hero` /
`phase-hero` / `hero-story`）按批次收敛到它。

```html
<section class="page-hero">
  <div class="wrap page-head">            <!-- 有右栏时加 page-head--split -->
    <div class="page-head-main">
      <span class="eyebrow">阶段 / 性质标签</span>
      <h1>页面名</h1>
      <p class="lead">一两句导语</p>
      <a class="btn">次要动作（可选）</a>
    </div>
    <aside class="page-head-side">备注卡 / 数据卡（可选）</aside>
  </div>
</section>
```

- **顶部封顶**：面包屑或顶栏到眉题的间距 ≤ `--sp-6`（`.page-hero > .page-head` 的 padding-top）；
  不许在 `page-hero` 外再套 `phase-hero` / `mx-hero` / `cl-hero` 这类自带 padding 的壳。
  外壳自带 `--sp-7` 底部留白，后续 section 不许再用负 margin 抵消（迁移时一并清掉）。
- **眉题不重复页面名**：眉题只写阶段或性质（如 `PHASE 02 · 自选动作`）；同一个词不要在
  面包屑、眉题、h1 里出现三次。
- **右边别空着**：≥900px 且有卡片类内容时用 `page-head--split` 两栏（`1.15fr / 0.85fr` +
  `--sp-8` 栏距）；没有右栏时正文按 `--page-head` 默认 measure（`.page-head p` 46ch）收窄，
  不留「左半边贴边、右半边全空」。
- **文案**：全部 `data-i18n`；面包屑在 `header` 与 `page-hero` 之间，用页面内联的 `.crumb`。
- **token 先查值**：`--sp-8` 是 64px 不是 8px，间距一律先看文件顶层变量表再用。
- 迁移状态：Our Food 已按此骨架；其余页面按后续批次迁移，别顺手一起改。

**长列表 `.ev-list` / `#works` / `.team`**：超过一屏的列表必须同时做到两件事，缺一件就算没写完。

```css
/* 1) 离屏渲染：跳过视口外的布局与绘制，滚动才跟得上手 */
.ev-list, #works, .team { content-visibility: auto; }
.ev-list { contain-intrinsic-size: auto 480px; }
#works  { contain-intrinsic-size: auto 1500px; }
.team   { contain-intrinsic-size: auto 720px; }

/* 2) 空态兜底：容器没内容时别按预留高度撑出空白 */
#works:empty { content-visibility: visible; contain-intrinsic-size: auto 0; }
```

- **离屏渲染**用 `content-visibility: auto`，配一个与真实行高接近的 `contain-intrinsic-size`
  当占位，否则滚动条长度会跳。
- **空态兜底**必须写：同一套容器在没有子元素时（筛选后全空、阶段还没交作品），
  `contain-intrinsic-size` 预留的高度会变成一大片空白。加 `:empty` 规则把它归零，
  或者由 JS 渲染一条空态文案——二选一，不能两样都没有。
- 新增长列表页照这两段抄，别自己另发明一套占位尺寸。

**全屏查看层 `.lightbox`**：高度用动态视口单位，不用静态 `vh`。

```css
.lightbox { position: fixed; inset: 0; height: 100vh; height: 100dvh; }
```

`100vh` 是地址栏展开时的静态视口，手机上地址栏一收起，底部就被推出屏幕。
先写 `100vh` 给不认 `dvh` 的旧浏览器兜底，紧跟一行 `100dvh` 覆盖。

## 9. 反模式（写之前先确认没踩）

- ❌ 直接写 `#ff0000`、`rgba(...)`、`14px`、`350ms` —— 扫描器会拦。
- ❌ 自创缓动曲线。曲线只有表里那几档。
- ❌ 用纯白 `#fff` 或纯黑 `#000` 当大面积底色/文字色。
- ❌ 第二个强调色。需要区分时用深浅档，不是换色相。
- ❌ 阴影叠阴影、渐变当背景。
- ❌ 无限循环动画（旋转、呼吸、流光）。
- ❌ 卡片圆角混用 12/16/20 —— 只有 12 和 18 两档。
- ❌ emoji 当图标。
- ❌ 长列表只写 `content-visibility` 不写空态兜底 —— 空列表会撑出一大片预留空白。
- ❌ 全屏层用写死的 `100vh` 撑高度 —— 手机地址栏一变就露底或溢出。

## 10. 自动校验

```bash
node tools/check-design.mjs                # 报告写死的设计值
node tools/check-design.mjs --sync-doc     # 把 token 表同步进本文
node tools/check-design.mjs --verify-doc   # 校验本文表格与 CSS 一致
```

`node tools/ce.mjs check` 会一起跑前三件事里的前两件；发布时不过就发不出去。


## 11. 演示稿（投影与打印）

PPT 与网站共用同一套审美，但刻度不同：屏幕用 px，投影用 pt。唯一来源是仓库根目录的
`deck_tokens.py`，英文稿与中文稿都从它取，**改配色只改这一个文件**。

| 用途 | 网站 token | 演示稿 token | 值（C · 墨底反相） |
| --- | --- | --- | --- |
| 底色 | `--bg` `--ink` | `PAPER` | (31,30,29) 墨 |
| 文字 | `--ink` `--bg` | `INK` | (250,249,245) 纸 |
| 次要文字 | `--muted` | `MOSS` | (207,200,184) |
| 强调 | `--accent` | `ORANGE` | (194,96,60) 陶土 |
| 分隔线 | `--line` | `RULE` | (61,58,53) |
| 弱化 | `--faint` | `DIM` | (168,161,150) |
| 卡片 | `--surface` | `CARD` | (42,39,36) |

浅色主题 `LIGHT` 给再生纸稿用（纸底 `--bg` 那一套），深色主题给主 deck 用。两份都从 `deck_tokens.py` 取，
所以「改配色只改一处」对三份稿子都成立。

规则：

- 稿子里不许出现颜色字面量和裸字号，`python3 tools/check_decks.py` 会拦。
- 字号先看 `TYPE` 档位，没有合适档位就用 `fs(数字)`，数字必须已在 `deck_tokens.SCALE` 里登记。
- 投影页的字号下限是 `TYPE["meta"]`（20pt）；正文用 `TYPE["body"]`（22pt）。

<!-- TOKENS:BEGIN 以下表格由 tools/lib/design-doc.mjs 生成，勿手改 -->

### 颜色 · 基底（12 个）

| Token | 值 |
| --- | --- |
| `--bg` | `#faf9f5` |
| `--faint` | `#6a6357` |
| `--ink` | `#1f1e1d` |
| `--ink-quiet` | `#56514a` |
| `--ink-soft` | `#3d3a35` |
| `--line` | `#e3ded2` |
| `--line-input` | `#8f8878` |
| `--line-strong` | `#cfc8b8` |
| `--muted` | `#6f6a61` |
| `--paper` | `#faf9f5` |
| `--surface` | `#ffffff` |
| `--surface-2` | `#f3f0e8` |

### 颜色 · 强调与数据（10 个）

| Token | 值 |
| --- | --- |
| `--accent` | `#a94e2c` |
| `--accent-deep` | `#7a3a20` |
| `--accent-ink` | `#8f4425` |
| `--accent-soft` | `#f2e6dd` |
| `--clay` | `#c2603c` |
| `--data-green-1` | `#47765a` |
| `--data-green-2` | `#2f6348` |
| `--data-green-3` | `#1d4a34` |
| `--data-red` | `#a4402f` |
| `--ok-green` | `#2f7d4f` |

### 颜色 · 审核台（7 个）

| Token | 值 |
| --- | --- |
| `--ce-clay` | `#ab5230` |
| `--ce-ink` | `#17170f` |
| `--ce-lime` | `#c9f531` |
| `--ce-line` | `color-mix(in srgb, var(--ce-ink) 14%, transparent)` |
| `--ce-line-input` | `color-mix(in srgb, var(--ce-ink) 55%, transparent)` |
| `--ce-mute` | `#6d6a5e` |
| `--ce-paper` | `#faf9f5` |

### 字号（9 个）

| Token | 值 |
| --- | --- |
| `--fs-body` | `15px` |
| `--fs-caption` | `12px` |
| `--fs-d1` | `30px` |
| `--fs-d2` | `34px` |
| `--fs-d3` | `38px` |
| `--fs-head` | `28px` |
| `--fs-lead` | `17px` |
| `--fs-meta` | `13px` |
| `--fs-title` | `22px` |

### 行高（4 个）

| Token | 值 |
| --- | --- |
| `--lh-body` | `1.6` |
| `--lh-loose` | `1.7` |
| `--lh-snug` | `1.3` |
| `--lh-tight` | `1.1` |

### 间距（24 个）

| Token | 值 |
| --- | --- |
| `--sp-0-5` | `2px` |
| `--sp-1` | `4px` |
| `--sp-1-5` | `6px` |
| `--sp-100` | `100px` |
| `--sp-2` | `8px` |
| `--sp-20` | `20px` |
| `--sp-28` | `28px` |
| `--sp-3` | `12px` |
| `--sp-36` | `36px` |
| `--sp-4` | `16px` |
| `--sp-40` | `40px` |
| `--sp-44` | `44px` |
| `--sp-5` | `24px` |
| `--sp-52` | `52px` |
| `--sp-56` | `56px` |
| `--sp-6` | `32px` |
| `--sp-7` | `48px` |
| `--sp-72` | `72px` |
| `--sp-76` | `76px` |
| `--sp-8` | `64px` |
| `--sp-80` | `80px` |
| `--sp-88` | `88px` |
| `--sp-92` | `92px` |
| `--sp-96` | `96px` |

### 圆角（5 个）

| Token | 值 |
| --- | --- |
| `--r-container` | `18px` |
| `--r-control` | `12px` |
| `--r-pill` | `999px` |
| `--radius` | `12px` |
| `--radius-lg` | `18px` |

### 动效 · 时长（26 个）

| Token | 值 |
| --- | --- |
| `--m-count` | `1000ms` |
| `--m-data-grow` | `640ms` |
| `--m-enter` | `.01ms` |
| `--m-exit` | `.01ms` |
| `--m-feedback` | `.01ms` |
| `--m-instant` | `.01ms` |
| `--m-move` | `.01ms` |
| `--m-nudge` | `4px` |
| `--m-open` | `.01ms` |
| `--m-page` | `.01ms` |
| `--m-reveal` | `280ms` |
| `--m-rise` | `12px` |
| `--m-rise-title` | `6px` |
| `--m-scale-dialog` | `.96` |
| `--m-scale-dropdown` | `.97` |
| `--m-scale-surface` | `.98` |
| `--m-shimmer` | `1.6s` |
| `--m-slide` | `.01ms` |
| `--m-stagger` | `0ms` |
| `--m-surface` | `.01ms` |
| `--m-swap` | `.01ms` |
| `--m-swap-gap` | `0ms` |
| `--m-travel` | `8px` |
| `--m-unfold` | `400ms` |
| `--rise` | `var(--m-rise)` |
| `--stagger` | `var(--m-stagger)` |

### 动效 · 曲线（8 个）

| Token | 值 |
| --- | --- |
| `--ease-in-out` | `var(--m-ease-glide)` |
| `--ease-spring` | `var(--m-ease-enter)` |
| `--m-ease-enter` | `cubic-bezier(.34, 1.3, .64, 1)` |
| `--m-ease-expo` | `cubic-bezier(.23, 1, .32, 1)` |
| `--m-ease-glide` | `cubic-bezier(.22, .61, .36, 1)` |
| `--m-ease-settle` | `cubic-bezier(.22, 1, .36, 1)` |
| `--m-ease-spring` | `cubic-bezier(.34, 1.45, .64, 1)` |
| `--m-ease-standard` | `ease` |

### 布局与字体栈（9 个）

| Token | 值 |
| --- | --- |
| `--anchor-offset` | `calc(var(--head-h) + var(--rail-h) + var(--fade-h) + var(--sp-4))` |
| `--fade-h` | `20px` |
| `--head-h` | `52px` |
| `--max` | `1280px` |
| `--mono` | `"Cultivated Mono", ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace` |
| `--pv-bar-h` | `56px` |
| `--rail-h` | `0px` |
| `--sans` | `"Cultivated Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC",
    "Noto Sans CJK SC", "HarmonyOS Sans SC", Roboto, sans-serif` |
| `--serif` | `"Cultivated Serif", "Iowan Old Style", "Palatino Linotype", Palatino, Georgia,
    "Songti SC", "Noto Serif CJK SC", "Source Han Serif SC", serif` |

### 其它（5 个）

| Token | 值 |
| --- | --- |
| `--media-void` | `#000` |
| `--pv-deep` | `#161412` |
| `--pv-ink` | `#17161a` |
| `--pv-line` | `#f2efe8` |
| `--pv-void` | `#0e0d0c` |

<!-- TOKENS:END -->
