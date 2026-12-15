"""生成照片马赛克的像素字形：scripts/mosaic/glyph-masks.json。

字形在构建期（scripts/mosaic-build.ts）挑一档用（电脑按图片数、手机按格子大小），但栅格化要本机的
Noto Sans JP 字体，CI 上没有，所以预先算好、随仓库提交。改字形（字体、字距、行距、阈值、
档位范围、新的排法）时在本机重跑这个脚本，再提交生成的 JSON。

用法（仓库根目录）：
    python3 scripts/mosaic/glyph-masks.py            # 重写 glyph-masks.json
    python3 scripts/mosaic/glyph-masks.py --check    # 只核对：现有文件里的每一档能否逐位复现，不写文件

依赖：Python 3、numpy、Pillow；字体默认 /Library/Fonts/NotoSansJP-Black.otf（汉字）与
NotoSansJP-Bold.otf（数字），可用环境变量 MOSAIC_FONT_CJK / MOSAIC_FONT_DIGIT 指定别的路径。

做法与 demos/mosaic/tools/build.py 的 _ink/_clean/_raster/_compose 一致：
- 每个字单独栅格化：汉字用 Black，数字用 Bold 再放大到与汉字同高（放大后笔画宽与汉字一致）；
- 按格子缩小（面积平均）后取阈值 0.5，再去掉孤立格和毛刺、补上单格的小洞；
- 字距 = 字高 × 0.12 格、行距 = 字高 × 0.16 格（都至少 2 格），每行居中。

JSON 格式：{"note": …, "layouts": {名字: [{rows, w, h, count, bits}, …]}}。
rows 是字高（格），w×h 是整个字形的格数，count 是被点亮的格子数，
bits 是按行展开的位图经 np.packbits（大端序）后的 base64。
"""
import argparse
import base64
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'glyph-masks.json')
FONT_CJK = os.environ.get('MOSAIC_FONT_CJK', '/Library/Fonts/NotoSansJP-Black.otf')
FONT_DIGIT = os.environ.get('MOSAIC_FONT_DIGIT', '/Library/Fonts/NotoSansJP-Bold.otf')
THRESHOLD = 0.5
GAP_RATIO = 0.12       # 字距 = 汉字高 × 0.12（格）
LINE_GAP_RATIO = 0.16  # 行距
# 汉字的高度基准：数字以外的字都按这两个字里较高的那个缩放
CJK_REF = '女流'

# 名字 → (每行的字, 字高的档位范围)。顺序就是写进 JSON 的顺序。
#   desktop   电脑一行「女流66」
#   mobile    手机只拼一个大大的「6」（站长 12-16 定：手机不写「女流」，「66」也嫌挤）；构建期按格子大小挑档
LAYOUTS = {
    'desktop': (['女流66'], range(24, 81)),
    'mobile': (['6'], range(16, 111)),
}

NOTE = (
    '由 scripts/mosaic/glyph-masks.py 生成（与 demos/mosaic/tools/build.py 的 glyph 逻辑一致；'
    '字体是本机 Noto Sans JP Black/Bold，CI 上没有），构建时按图片数或格子大小挑一档。'
    'bits 为按行展开的位图，np.packbits 大端序后 base64。'
)

_INK = {}


def _ink(ch):
    if ch not in _INK:
        size = 1200
        font = ImageFont.truetype(FONT_DIGIT if ch.isdigit() else FONT_CJK, size)
        im = Image.new('L', (size * 2, size * 2), 0)
        ImageDraw.Draw(im).text((size // 2, size // 2), ch, font=font, fill=255)
        _INK[ch] = im.crop(im.getbbox())
    return _INK[ch]


def _clean(g):
    """去掉孤立格和毛刺，补上单格的小洞，让笔画边缘干净。"""
    g = g.copy()
    for _ in range(2):
        p = np.pad(g, 1)
        n = p[:-2, 1:-1].astype(int) + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]
        g[g & (n <= 1)] = False
        g[~g & (n >= 3)] = True
    return g


def _raster(ch, rows, thr):
    im = _ink(ch)
    cjk_h = max(_ink(c).height for c in CJK_REF)
    scale = rows / (im.height if ch.isdigit() else cjk_h)
    w, h = max(1, round(im.width * scale)), max(1, round(im.height * scale))
    return _clean(np.asarray(im.resize((w, h), Image.BOX)) / 255.0 >= thr)


def _compose(lines, rows, thr):
    gap, line_gap = max(2, round(rows * GAP_RATIO)), max(2, round(rows * LINE_GAP_RATIO))
    out_lines = []
    for ln in lines:
        gs = [_raster(ch, rows, thr) for ch in ln]
        H = max(x.shape[0] for x in gs)
        W = sum(x.shape[1] for x in gs) + gap * (len(gs) - 1)
        o = np.zeros((H, W), bool)
        x0 = 0
        for x in gs:
            y0 = (H - x.shape[0]) // 2
            o[y0:y0 + x.shape[0], x0:x0 + x.shape[1]] = x
            x0 += x.shape[1] + gap
        out_lines.append(o)
    W = max(r.shape[1] for r in out_lines)
    H = sum(r.shape[0] for r in out_lines) + line_gap * (len(out_lines) - 1)
    g = np.zeros((H, W), bool)
    y = 0
    for r in out_lines:
        x = (W - r.shape[1]) // 2
        g[y:y + r.shape[0], x:x + r.shape[1]] = r
        y += r.shape[0] + line_gap
    return g


def level(lines, rows):
    g = _compose(lines, rows, THRESHOLD)
    bits = base64.b64encode(np.packbits(g.astype(np.uint8).ravel())).decode('ascii')
    return {'rows': rows, 'w': int(g.shape[1]), 'h': int(g.shape[0]), 'count': int(g.sum()), 'bits': bits}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--check', action='store_true', help='只核对现有文件能否逐位复现，不写文件')
    a = ap.parse_args()
    for font in (FONT_CJK, FONT_DIGIT):
        if not os.path.exists(font):
            sys.exit(f'找不到字体 {font}（可用 MOSAIC_FONT_CJK / MOSAIC_FONT_DIGIT 指定）')

    if a.check:
        with open(OUT, encoding='utf-8') as f:
            doc = json.load(f)
        bad = 0
        for name, levels in doc['layouts'].items():
            if name not in LAYOUTS:
                print(f'{name}: 不在本脚本的 LAYOUTS 里，跳过')
                continue
            lines = LAYOUTS[name][0]
            same = sum(level(lines, lv['rows']) == lv for lv in levels)
            bad += len(levels) - same
            print(f'{name}: {same}/{len(levels)} 档逐位一致')
        sys.exit(1 if bad else 0)

    layouts = {}
    for name, (lines, rows_range) in LAYOUTS.items():
        layouts[name] = [level(lines, rows) for rows in rows_range]
        first, last = layouts[name][0], layouts[name][-1]
        print(f'{name}: {len(layouts[name])} 档，{first["w"]}×{first["h"]}（{first["count"]} 格）… '
              f'{last["w"]}×{last["h"]}（{last["count"]} 格）')
    text = json.dumps({'note': NOTE, 'layouts': layouts}, ensure_ascii=False, separators=(',', ':'))
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(text)
    print('写出', os.path.relpath(OUT), len(text) // 1024, 'KB')


if __name__ == '__main__':
    main()
