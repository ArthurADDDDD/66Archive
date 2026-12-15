"""生成照片马赛克的全部静态资源。

    python3 tools/fetch_covers.py                    # 先把远程封面下到 .cache/（只需一次）
    python3 tools/build.py --out ../../public/mosaic # 站内页面 /mosaic/ 用的资源（不进 git）
    python3 tools/build.py                           # 旧独立版：输出到 dist/，连同 web/ 下的页面

输出（OUT 为 --out 目录）：
  OUT/atlas-N.webp                        小方块图集，每张 2048×2048，1024 块
  OUT/mid/<序号>.webp                     悬停预览用的中图（长边 400）
  OUT/static-desktop.webp / static-mobile.webp   减弱动态或不支持 WebGL 时的静态图（规整方块、透明底）
  OUT/data.json                           每块对应的图片 id、日期、标题、类型，以及两套字形格子和每格日期
  OUT/index.html, mosaic.js, mosaic.css   只在输出到 demos/mosaic/ 之内（旧独立版）时从 web/ 拷过去
"""
import argparse
import re
import datetime
import json
import os
import random
import shutil
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sources import collect  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
DEMO = os.path.abspath(os.path.join(HERE, '..'))
TILE = 64
ATLAS = 2048
PER_ROW = ATLAS // TILE
PER_ATLAS = PER_ROW * PER_ROW
MID = 400
# 字形：粗黑体按格子栅格化成像素字。汉字用 Noto Sans JP Black，数字用 Bold 再放大到与汉字同高
# （放大后笔画宽与汉字一致）；每个字单独栅格化，字与字之间留固定格数，保证字距统一。
FONT_CJK = '/Library/Fonts/NotoSansJP-Black.otf'
FONT_DIGIT = '/Library/Fonts/NotoSansJP-Bold.otf'
DESKTOP = {'lines': ['女流66'], 'share': 1.0}     # 电脑一行，用全部图片
MOBILE = {'lines': ['女流', '66'], 'share': 0.5}  # 手机两行，用一半
GAP_RATIO = 0.12       # 字距 = 汉字高 × 0.12（格）
LINE_GAP_RATIO = 0.16  # 行距
# 方块外观，和站内 WebGL 成品一致：格间缝 = 格宽 × 8%，圆角半径 = 格宽 × 12%，无白边、无旋转
TILE_GAP = 0.08
TILE_RADIUS = 0.12


def load_image(it, cache):
    path = it.get('local') or os.path.join(cache, it.get('cache_name', ''))
    if not os.path.exists(path):
        return None
    try:
        im = Image.open(path)
        im = ImageOps.exif_transpose(im)
        if im.mode in ('RGBA', 'LA', 'P'):
            im = im.convert('RGBA')
            bg = Image.new('RGBA', im.size, (255, 255, 255, 255))
            bg.alpha_composite(im)
            im = bg
        return im.convert('RGB')
    except Exception as e:  # 坏图跳过
        print('skip', it['key'], e)
        return None


def square_tile(im):
    # 竖图偏上取景，人像的脸更容易留在方块里
    centering = (0.5, 0.32) if im.height > im.width * 1.1 else (0.5, 0.5)
    return ImageOps.fit(im, (TILE, TILE), Image.LANCZOS, centering=centering)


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
    cjk_h = max(_ink(c).height for c in '女流')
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


def glyph_grid(lines, target):
    """找格数最接近 target 的字号（汉字高几格）和阈值，返回 (cols, rows, 布尔矩阵)。"""
    best = None
    for rows in range(10, 160):
        for thr in (0.42, 0.46, 0.5, 0.54, 0.58):
            g = _compose(lines, rows, thr)
            c = int(g.sum())
            # 宁可略少几格（少用几张图）也不重复；差距相同时取更接近 0.5 的阈值
            key = (abs(c - target) + (0 if c <= target else 0.5), abs(thr - 0.5))
            if best is None or key < best[0]:
                best = (key, g)
        if int(_compose(lines, rows, 0.42).sum()) > target * 1.08:
            break
    g = best[1]
    return g.shape[1], g.shape[0], g


def layout(spec, tile_ids, dates_rank, tile_day, rng):
    """把 tile_ids 随机撒到字形格子里，按日期先后排出贴的顺序，并给每格附上日期（2010-01-01 起的天数）。
    格子比图少时随机少用几张；比图多时随机重复几张（插在时间线中间）。"""
    cols, rows, g = spec['grid']
    cells = [(c, r) for r in range(rows) for c in range(cols) if g[r, c]]
    rng.shuffle(cells)
    extra = len(cells) - len(tile_ids)
    pool = list(tile_ids)
    if extra < 0:
        dropped = set(rng.sample(pool, -extra))
        pool = [t for t in pool if t not in dropped]
    else:
        pool += [rng.choice(tile_ids) for _ in range(extra)]
    keyed = [(dates_rank[t] if i < len(pool) - max(extra, 0) else rng.random() * len(tile_ids), i, t) for i, t in enumerate(pool)]
    keyed.sort()
    flat, days, last = [], [], 0
    for (c, r), (_, _, t) in zip(cells, keyed):
        flat += [c, r, t]
        last = max(last, tile_day[t])
        days.append(last)
    return {'cols': cols, 'rows': rows, 'count': len(cells), 'duplicates': max(extra, 0),
            'unused': max(-extra, 0), 'cells': flat, 'days': days}


def tile_mask(cell_px, ss=8):
    """一格的透明度蒙版：居中的圆角方块，四周留出缝。先放大 ss 倍画再按面积缩小，边缘抗锯齿、缝宽可以是小数像素。"""
    big = cell_px * ss
    inset = TILE_GAP / 2 * big
    m = Image.new('L', (big, big), 0)
    ImageDraw.Draw(m).rounded_rectangle((inset, inset, big - inset - 1, big - inset - 1),
                                        radius=TILE_RADIUS * big, fill=255)
    return m.resize((cell_px, cell_px), Image.BOX)


def static_image(lay, tiles, path, cell_px):
    """静态成品图：规整方块、细缝、小圆角、透明底（透出页面底色），与 WebGL 落定后的样子一致。"""
    cols, rows = lay['cols'], lay['rows']
    out = Image.new('RGBA', (cols * cell_px, rows * cell_px), (0, 0, 0, 0))
    mask = tile_mask(cell_px)
    inset = 3  # 和着色器的 uInset 一样，每边裁掉 3px，避开方块边缘的压缩毛边
    cells = lay['cells']
    for k in range(0, len(cells), 3):
        c, r, t = cells[k:k + 3]
        im = tiles[t].crop((inset, inset, TILE - inset, TILE - inset)).resize((cell_px, cell_px), Image.LANCZOS).convert('RGBA')
        im.putalpha(mask)
        out.paste(im, (c * cell_px, r * cell_px))
    out.save(path, quality=82, method=6)


def item_kind(it):
    """卡片上的类型：画廊照片 photo；档案条目优先用条目自带的 type（live / video），没有再按 id 猜。"""
    if it['kind'] == 'photo':
        return 'photo'
    if it.get('type') in ('live', 'video'):
        return it['type']
    return 'video' if '-video-' in it['id'] else 'live'


def reuse_mids(out_dir):
    """--skip-mid 时，输出目录没有中图就从旧独立版的 dist/mid/ 硬链过来（跨盘时复制），不重新生成。"""
    src = os.path.join(DEMO, 'dist', 'mid')
    dst = os.path.join(out_dir, 'mid')
    if not os.path.isdir(src) or os.path.abspath(src) == os.path.abspath(dst):
        return 0
    n = 0
    for name in os.listdir(src):
        d = os.path.join(dst, name)
        if os.path.exists(d):
            continue
        try:
            os.link(os.path.join(src, name), d)
        except OSError:
            shutil.copy2(os.path.join(src, name), d)
        n += 1
    return n


def check_mids(out_dir, tiles_sorted, rng, samples=48):
    """抽查中图和图集方块是不是同一张图（中图按序号命名，换过图片顺序后旧中图会对不上）。返回对不上的个数。"""
    bad = 0
    idx = rng.sample(range(len(tiles_sorted)), min(samples, len(tiles_sorted)))
    for i in idx:
        p = os.path.join(out_dir, 'mid', f'{i}.webp')
        if not os.path.exists(p):
            bad += 1
            continue
        with Image.open(p) as im:
            t = np.asarray(square_tile(im.convert('RGB')), dtype=np.float32)
        diff = float(np.abs(t - np.asarray(tiles_sorted[i], dtype=np.float32)).mean())
        if diff > 24:
            bad += 1
    return bad


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', default=os.path.join(DEMO, '.cache', 'covers'))
    ap.add_argument('--out', default=os.path.join(DEMO, 'dist'),
                    help='输出目录；站内页面用 public/mosaic，默认是旧独立版的 demos/mosaic/dist')
    ap.add_argument('--seed', type=int, default=66)
    ap.add_argument('--atlas-quality', type=int, default=70)
    ap.add_argument('--skip-mid', action='store_true', help='中图已生成时跳过，加快重跑')
    a = ap.parse_args()
    rng = random.Random(a.seed)

    items = []
    tiles = []
    mids = []
    for it in collect():
        im = load_image(it, a.cache)
        if im is None:
            continue
        items.append(it)
        tiles.append(square_tile(im))
        if not a.skip_mid:
            m = im.copy()
            m.thumbnail((MID, MID), Image.LANCZOS)
            mids.append(m)
    n = len(items)
    print('images:', n, 'photos:', sum(i['kind'] == 'photo' for i in items))

    # 没日期的照片随机借一个已有日期，让它们散在时间线里
    dated = sorted(i['date'] for i in items if i['date'])
    sort_keys = [(i['date'] or rng.choice(dated), rng.random()) for i in items]
    chrono = sorted(range(n), key=lambda k: sort_keys[k])

    # 手机版只用一部分（格子数由手机版式决定）：按时间均匀抽，各年份都有。
    # 图集里把手机版的排前面，手机只需加载前几张图集
    DESKTOP['grid'] = glyph_grid(DESKTOP['lines'], round(n * DESKTOP['share']))
    MOBILE['grid'] = glyph_grid(MOBILE['lines'], round(n * MOBILE['share']))
    m_cells = int(MOBILE['grid'][2].sum())
    m_n = min(n, m_cells)
    mobile_set = {chrono[min(n - 1, int(i * n / m_n))] for i in range(m_n)}
    order = [k for k in chrono if k in mobile_set] + [k for k in chrono if k not in mobile_set]
    new_index = {old: new for new, old in enumerate(order)}
    rank = {new_index[old]: r for r, old in enumerate(chrono)}

    def day_number(d):
        nums = [int(x) for x in re.findall(r'\d+', d or '2018')[:3]]
        y, m, dd = (nums + [7, 1])[:3] if len(nums) == 1 else (nums + [1])[:3]
        return (datetime.date(y, m, dd) - datetime.date(2010, 1, 1)).days
    tile_day = {new_index[old]: day_number(sort_keys[old][0]) for old in range(n)}
    mobile_tiles = list(range(len(mobile_set)))
    all_tiles = list(range(n))

    os.makedirs(a.out, exist_ok=True)
    os.makedirs(os.path.join(a.out, 'mid'), exist_ok=True)
    tiles_sorted = [tiles[k] for k in order]
    standalone = os.path.abspath(a.out).startswith(DEMO + os.sep)

    # 图集
    atlases = []
    for ai in range((n + PER_ATLAS - 1) // PER_ATLAS):
        sheet = Image.new('RGB', (ATLAS, ATLAS), (240, 236, 228))
        for slot in range(PER_ATLAS):
            t = ai * PER_ATLAS + slot
            if t >= n:
                break
            sheet.paste(tiles_sorted[t], ((slot % PER_ROW) * TILE, (slot // PER_ROW) * TILE))
        name = f'atlas-{ai}.webp'
        sheet.save(os.path.join(a.out, name), quality=a.atlas_quality, method=6)
        atlases.append(name)
        print(name, os.path.getsize(os.path.join(a.out, name)) // 1024, 'KB')

    # 中图
    if not a.skip_mid:
        for new, old in enumerate(order):
            mids[old].save(os.path.join(a.out, 'mid', f'{new}.webp'), quality=78, method=5)
    else:
        linked = reuse_mids(a.out)
        if linked:
            print('mid: reused', linked, 'files from dist/mid')
        bad = check_mids(a.out, tiles_sorted, random.Random(a.seed + 1))
        if bad:
            print(f'WARNING: {bad} 张抽查的中图和图集对不上，去掉 --skip-mid 重新生成中图')
        else:
            print('mid: spot check ok')
    mid_sizes = {}
    for new in range(n):
        p = os.path.join(a.out, 'mid', f'{new}.webp')
        if os.path.exists(p):
            with Image.open(p) as im:
                mid_sizes[new] = im.size

    desktop = layout(DESKTOP, all_tiles, rank, tile_day, rng)
    mobile = layout(MOBILE, mobile_tiles, rank, tile_day, rng)
    for name, lay in (('desktop', desktop), ('mobile', mobile)):
        print(name, lay['cols'], 'x', lay['rows'], lay['count'], 'cells, dup', lay['duplicates'], 'unused', lay['unused'])
    static_image(desktop, tiles_sorted, os.path.join(a.out, 'static-desktop.webp'), 20)
    static_image(mobile, tiles_sorted, os.path.join(a.out, 'static-mobile.webp'), 16)
    for name in ('static-desktop.webp', 'static-mobile.webp'):
        print(name, os.path.getsize(os.path.join(a.out, name)) // 1024, 'KB')

    out_items = []
    for new, old in enumerate(order):
        it = items[old]
        w, h = mid_sizes.get(new, (MID, MID))
        row = {'id': it['id'], 'd': it['date'], 't': it['title'], 'k': item_kind(it), 'w': w, 'h': h}
        if standalone:
            row['u'] = it['link']  # 旧独立版跳到线上站；站内页面按 k 和 id 自己拼站内地址
        out_items.append(row)
    data = {
        'tile': TILE, 'atlasSize': ATLAS, 'perRow': PER_ROW, 'perAtlas': PER_ATLAS,
        'atlases': atlases, 'mobileTiles': len(mobile_tiles),
        'items': out_items,
        'layouts': {'desktop': desktop, 'mobile': mobile},
    }
    with open(os.path.join(a.out, 'data.json'), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print('data.json', os.path.getsize(os.path.join(a.out, 'data.json')) // 1024, 'KB')

    # 站内页面由 Next 渲染，只有旧独立版才需要把 web/ 下的页面拷过去
    if standalone:
        for name in ('index.html', 'mosaic.js', 'mosaic.css'):
            src = os.path.join(DEMO, 'web', name)
            if os.path.exists(src):
                shutil.copy(src, os.path.join(a.out, name))


if __name__ == '__main__':
    main()
