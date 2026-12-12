#!/usr/bin/env python3
"""生成分享封面 assets/img/og-cover.png（1200x630）。

只在需要重做封面时跑：python3 tools/gen-og-cover.py
颜色取 DESIGN-SYSTEM 的纸色、墨色、陶土色，不另立一套。
"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "site", "assets", "img", "og-cover.png")

BG = "#faf9f5"
INK = "#1f1e1d"
MUTED = "#6f6a61"
CLAY = "#c2603c"
LINE = "#e3ded2"

SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"
SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

W, H = 1200, 630
img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)

def font(path, size):
    return ImageFont.truetype(path, size)

# 陶土色圆点，对应站点品牌标记
d.ellipse([96, 92, 120, 116], fill=CLAY)

# 站名
d.text((96, 140), "CultivatED", font=font(SERIF, 108), fill=INK)

# 一句话说明
d.text((96, 300), "Carbon cuts, made checkable", font=font(SANS, 44), fill=MUTED)
d.text((96, 368), "Progress, evidence and finished work from ASJ Pazhou", font=font(SANS, 28), fill=MUTED)

# 分隔线
d.line([96, 470, W - 96, 470], fill=LINE, width=2)

# 底部一行
d.text((96, 506), "Our World  ·  ASJ Pazhou  ·  2026", font=font(SANS, 26), fill=MUTED)
right = "poly-asj.github.io/cultivated"
tw = d.textlength(right, font=font(SANS, 24))
d.text((W - 96 - tw, 508), right, font=font(SANS, 24), fill=MUTED)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
img.save(OUT, optimize=True)
print("wrote", os.path.relpath(OUT, ROOT), os.path.getsize(OUT), "bytes")
