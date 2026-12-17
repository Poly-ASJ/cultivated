/**
 * 文案规则：禁用句式、豁免词，以及让这些规则看得见 HTML 兜底和脚本内嵌文案。
 *
 * 以前这套规则分别活在 check-copy.mjs 和 lib/validators.mjs 里，各抄一份——
 * 抄一遍就会漂移（比如一边叫 zh-对比、一边叫 zh-对比句）。现在只有这一份。
 */
export const BAD = [
  ["zh-对比", /不是[^。！？；\n<>"]{0,30}(?:而是|，是|是)/],
  ["zh-第一人称", /我们|咱们|(?<!们)我(?![国午])/],
  ["zh-不止", /不只是|不仅仅是|不光是|不止是|不靠/],
  ["zh-破折号", /——|(?<![\w\d])[—–](?![\w\d])/],
  ["zh-省略号", /…|\.\.\./],
  ["zh-含糊", /等等|之类的|或者类似|比如说|什么的/],
  ["en-对比", /\bnot\b[^.;:!?\n<>"]{0,60}?\bbut\b/i],
  ["en-否定副词", /\bnot (?:just|only|merely|a|the)\b/i],
  ["en-第一人称", /\b(I|we|We|my|My|me|Me|us|Us|our|Our)\b/],
  ["en-破折号", /(?<![\w\d])[—–](?![\w\d])/],
  ["en-省略号", /…|\.\.\./],
  ["en-含糊", /\betc\b|and so on|kind of|sort of|rather than/i]
];

// 界面固定词、栏目名、专有名词：豁免
export const EXEMPT = [
  "Our Climate", "Our Food", "Our World", "CULTIVATED",
  "关于我们", "About us", "对我们反馈", "Feedback",
  "Mission", "Level", "ASJ", "Alipay", "Leo", "Andrew", "GitHub", "Netlify",
  "QR", "CSV", "PPTX", "PPT", "PDF", "ISBN",
  "我们的理解", "我们的计划", "我们的"
];

// 抽取数字：金额、小数、百分比、日期、整数。顺序与重复都保留。
export function nums(s) {
  return (s.match(/(?:¥\s*)?\d[\d,]*(?:\.\d+)?/g) || []).map((x) => x.replace(/\s+/g, ""));
}

/** 整段文案里出现豁免词：按界面固定词/专名处理，不再查句式。 */
export function exemptText(text) {
  return EXEMPT.some((e) => text.includes(e));
}

/** 一条文案（中英）违反的禁用句式。 */
export function badPhrases(zh, en, key = "") {
  const joined = String(zh) + " " + String(en);
  if (exemptText(joined)) return [];
  const hits = [];
  for (const [name, re] of BAD) {
    for (const [lang, text] of [["zh", String(zh)], ["en", String(en)]]) {
      const m = text.match(re);
      if (m) hits.push({ key, lang, name, match: m[0], text });
    }
  }
  return hits;
}

/**
 * 单段文案（语言未知：HTML 兜底、脚本内嵌文案）命中的禁用句式。
 * 豁免规则与词表一致：整段里出现界面固定词就放行。
 */
export function badText(text) {
  if (exemptText(text)) return [];
  const hits = [];
  for (const [name, re] of BAD) {
    const m = text.match(re);
    if (m) hits.push({ name, match: m[0] });
  }
  return hits;
}

const VOID_TAGS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input",
  "link", "meta", "source", "track", "wbr"
]);

/** 把一段 HTML 内文变成可比对的纯文本（剥标签、解常用实体、收空白）。 */
export function fallbackText(html) {
  return String(html)
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * 页面里 data-i18n 元素的兜底文本。
 * 返回 [{ key, line, text }]；空兜底（如图标按钮）也会列出来，text 为空串。
 * 不是完整的 HTML 解析器，只按 data-i18n 定位开始标签、配同名闭合标签。
 */
export function htmlFallbacks(html) {
  const out = [];
  const re = /data-i18n="(k\d{3,5})"/g;
  let m;
  while ((m = re.exec(html))) {
    const key = m[1];
    const start = html.lastIndexOf("<", m.index);
    if (start < 0) continue;
    const tag = /^<([a-zA-Z][\w-]*)/.exec(html.slice(start))?.[1];
    if (!tag) continue;
    const openEnd = html.indexOf(">", m.index);
    if (openEnd < 0) continue;
    const openTag = html.slice(start, openEnd + 1);
    const line = html.slice(0, start).split("\n").length;
    if (VOID_TAGS.has(tag.toLowerCase()) || /\/\s*>$/.test(openTag)) {
      out.push({ key, line, text: "" });
      continue;
    }
    const tagRe = new RegExp("<(/?)" + tag + "\\b[^>]*>", "gi");
    tagRe.lastIndex = openEnd + 1;
    let depth = 1;
    let t;
    let end = -1;
    while ((t = tagRe.exec(html))) {
      if (t[1]) depth--;
      else depth++;
      if (depth === 0) { end = t.index; break; }
    }
    out.push({ key, line, text: end < 0 ? "" : fallbackText(html.slice(openEnd + 1, end)) });
  }
  return out;
}

/** 去掉 // 与 /* *\/ 注释，保留换行以免行号漂移。字符串状态机足够覆盖站点脚本。 */
export function stripComments(src) {
  let out = "";
  let i = 0;
  let quote = null;
  let tpl = 0;
  while (i < src.length) {
    const c = src[i];
    const d = src[i + 1];
    if (quote) {
      out += c;
      if (c === "\\") { out += d || ""; i += 2; continue; }
      if (c === quote) quote = null;
      i++;
      continue;
    }
    if (tpl) {
      out += c;
      if (c === "\\") { out += d || ""; i += 2; continue; }
      if (c === "`") tpl--;
      i++;
      continue;
    }
    if (c === "/" && d === "/") {
      while (i < src.length && src[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && d === "*") {
      out += "  ";
      i += 2;
      while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) {
        if (src[i] === "\n") out += "\n";
        i++;
      }
      i += 2;
      continue;
    }
    if (c === '"' || c === "'") { quote = c; out += c; i++; continue; }
    if (c === "`") { tpl++; out += c; i++; continue; }
    out += c;
    i++;
  }
  return out;
}

const FILE_EXT = /\.(?:html?|m?js|cjs|css|json|txt|md|pdf|pptx?|xlsx?|csv|png|jpe?g|gif|svg|webp|mp4|mov|webm|woff2?|ttf|otf|ico)$/i;
const URL_PATH = /^(?:[a-z][a-z0-9+.-]*:|\/|\.{1,2}\/|#)/i;
// 站内链接现在写不带后缀的干净地址（artifacts/our-climate），也算路径，不是给人读的文案。
const REL_PATH = /^[a-z0-9][\w.-]*(?:\/[a-z0-9][\w.-]*)*\/?(?:[?#][^\s]*)?$/i;

/**
 * 这个字符串字面量算不算「文案」。
 * 排除：文件名、URL/路径、单个标识符或类名、纯符号（占位破折号、截断省略号）。
 * 剩下的才按禁用句式查——评论、代码分隔符不该被当成文案。
 */
export function isCopyLiteral(text) {
  const t = String(text).trim();
  if (!t) return false;
  if (FILE_EXT.test(t) || URL_PATH.test(t) || REL_PATH.test(t)) return false;
  if (!/[\p{L}\p{N}]/u.test(t)) return false;
  if (/^[a-z][\w.$-]*$/i.test(t)) return false;
  return true;
}

function unescapeJs(text) {
  return text
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\([nrt"'`\\/])/g, (_, c) => ({ n: " ", r: " ", t: " " }[c] || c));
}

/** 剥掉注释后提取字符串字面量，返回 [{ line, text }]。 */
export function scriptLiterals(src) {
  const code = stripComments(String(src));
  const out = [];
  const re = /"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g;
  let m;
  while ((m = re.exec(code))) {
    const text = unescapeJs(m[1] ?? m[2] ?? m[3] ?? "");
    out.push({ line: code.slice(0, m.index).split("\n").length, text });
  }
  return out;
}
