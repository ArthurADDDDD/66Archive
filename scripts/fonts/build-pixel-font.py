#!/usr/bin/env python3
"""把「缝合像素 12px」切成按需加载的几片，写进 src/app/fonts/。

来源：npm @fontsource/fusion-pixel-12px-proportional-sc（OFL-1.1，保留字体名 Fusion Pixel）。
切片属于修改版，按许可换成自己的字体名，许可原文随附 FusionPixel-OFL.txt。

  python3 -I scripts/fonts/build-pixel-font.py <解包目录>/files/*-400-normal.woff2

两片：
  core    全站界面与内置文案里出现过的字，每页都会用到；
  common  其余的 GB2312 常用字与假名（游戏名、后台新写的文案）。
浏览器按 unicode-range 只取页面真的用到的那一片。再生僻的字回退到系统黑体：
那一片有四百多 KB，不值得为标题里偶尔一个字去下载。

字形多，一片要压两三分钟，属正常。
"""
import re
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'src/app/fonts'
FAMILY = 'Nvliu Pixel'
COMMON_RANGE = 'U+2010-26FF, U+3000-30FF, U+4E00-9FFF, U+FF00-FFEF'


def ranges(codes):
    codes = sorted(codes)
    parts, start, prev = [], codes[0], codes[0]
    for code in codes[1:] + [None]:
        if code is not None and code == prev + 1:
            prev = code
            continue
        parts.append(f'U+{start:X}' if start == prev else f'U+{start:X}-{prev:X}')
        start = prev = code
    return ', '.join(parts)


def main():
    source = Path(sys.argv[1])
    available = set(TTFont(source).getBestCmap())
    text = ''.join(p.read_text('utf-8') for p in (ROOT / 'src').rglob('*') if p.suffix in {'.ts', '.tsx'})
    # 注释里的字不会显示出来
    text = re.sub(r'/\*.*?\*/', '', text, flags=re.S)
    text = re.sub(r'(?m)(^|\s)//.*$', '', text)
    core = ({ord(c) for c in text} | set(range(0x20, 0x7F)) | {ord(c) for c in '·—…「」『』《》〈〉，。、：；！？（）％×→←↑↓▶◀▼▲★☆♪♥'}) & available
    gb = set()
    for high in range(0xA1, 0xF8):
        for low in range(0xA1, 0xFF):
            try:
                gb.add(ord(bytes([high, low]).decode('gb2312')))
            except UnicodeDecodeError:
                pass
    common = (gb & available) - core

    faces = ['/* 由 scripts/fonts/build-pixel-font.py 生成，不要手改。许可见 FusionPixel-OFL.txt。 */']
    # common 写成整段范围、放在前面：core 声明在后，重叠的字由 core 优先，样式表因此小四分之三。
    for name, codes, declared in (('common', common, COMMON_RANGE), ('core', core, None)):
        font = TTFont(source)
        options = subset.Options(flavor='woff2', hinting=False, desubroutinize=True, notdef_outline=True, layout_features=['kern'], name_IDs=[0, 13, 14])
        worker = subset.Subsetter(options)
        worker.populate(unicodes=codes)
        worker.subset(font)
        for name_id, value in ((1, FAMILY), (2, 'Regular'), (4, FAMILY), (6, 'NvliuPixel-Regular')):
            font['name'].setName(value, name_id, 3, 1, 0x409)
        font.flavor = 'woff2'
        target = OUT / f'nvliu-pixel-{name}.woff2'
        font.save(target)
        print(f'{name}: {len(codes)} 字, {target.stat().st_size / 1024:.0f} KB')
        faces.append(
            f"@font-face {{\n  font-family: '{FAMILY}';\n  font-style: normal;\n  font-weight: 400;\n  font-display: swap;\n"
            f"  src: url('./nvliu-pixel-{name}.woff2') format('woff2');\n  unicode-range: {declared or ranges(codes)};\n}}"
        )
    (OUT / 'pixel.css').write_text('\n\n'.join(faces) + '\n', 'utf-8')


main()
