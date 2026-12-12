#!/usr/bin/env python3
"""把站点实际引用到的 JPG 转成 WebP，并输出尺寸清单。

- 只处理 HTML / JS / CSS 里真实引用到的图片，不上传素材目录一律不碰。
- 保留原 JPG 作为 <picture> 的兜底，WebP 质量 84（截图里的字还清楚）。
- 清单写到 .scratch/img-manifest.json，供 tools/rewrite-images.mjs 补宽高。

用法：python3 tools/gen-webp.py [--quality 84] [--check]
"""
import os, re, json, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, "site")
MANIFEST = os.path.join(ROOT, ".scratch", "img-manifest.json")
QUALITY = 84
CHECK = "--check" in sys.argv
if "--quality" in sys.argv:
    QUALITY = int(sys.argv[sys.argv.index("--quality") + 1])

REF = re.compile(r'(?:assets|files|uploads)/[A-Za-z0-9_./-]+\.(?:jpg|jpeg|png)', re.I)
# 分享封面只给社交平台抓取，不参与页面加载，转 WebP 没有意义
SKIP = {"assets/img/og-cover.png"}

def collect():
    found = {}
    for dirpath, _, files in os.walk(SITE):
        for f in files:
            if not f.endswith((".html", ".js", ".css")):
                continue
            p = os.path.join(dirpath, f)
            try:
                text = open(p, encoding="utf-8").read()
            except OSError:
                continue
            for m in REF.finditer(text):
                found.setdefault(m.group(0), set()).add(os.path.relpath(p, SITE))
    return found

def main():
    refs = collect()
    manifest = {}
    todo = []
    for rel in sorted(refs):
        if rel in SKIP:
            continue
        src = os.path.join(SITE, rel)
        if not os.path.exists(src):
            continue
        try:
            im = Image.open(src)
            w, h = im.size
        except Exception as e:
            print("skip", rel, e)
            continue
        dst = os.path.splitext(src)[0] + ".webp"
        entry = {"w": w, "h": h, "bytes": os.path.getsize(src), "webp": os.path.splitext(rel)[0] + ".webp"}
        if os.path.exists(dst):
            entry["webpBytes"] = os.path.getsize(dst)
        else:
            entry["webpBytes"] = 0
            todo.append((rel, src, dst))
        manifest[rel] = entry

    os.makedirs(os.path.dirname(MANIFEST), exist_ok=True)
    with open(MANIFEST, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, ensure_ascii=False, indent=1, sort_keys=True)
    print("manifest:", len(manifest), "张，待转换", len(todo), "张")

    if CHECK:
        stale = [r for r, _, _ in todo]
        if stale:
            print("✗ 还有", len(stale), "张没转 WebP：", stale[:5], "...")
            return 1
        print("✓ WebP 都是最新的")
        return 0

    done = 0
    for rel, src, dst in todo:
        im = Image.open(src)
        if im.mode in ("RGBA", "P", "LA"):
            im = im.convert("RGBA")
        else:
            im = im.convert("RGB")
        im.save(dst, "WEBP", quality=QUALITY, method=4)
        done += 1
        if done % 10 == 0:
            print("...", done)
    print("✓ 转换完成", done, "张")
    return 0

if __name__ == "__main__":
    sys.exit(main())
