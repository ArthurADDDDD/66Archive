"""生成马赛克 demo 的全部静态资源，输出到 dist/。

    python3 tools/fetch_covers.py   # 先把远程封面下到 .cache/（只需一次）
    python3 tools/build.py          # 切小方块、打图集、算字形格子、写 data.json、拷页面

输出：
  dist/index.html, mosaic.js, mosaic.css   页面（从 web/ 拷过去）
  dist/atlas-N.webp                        小方块图集，每张 2048×2048，1024 块
  dist/mid/<序号>.webp                     悬停预览用的中图（长边 400）
  dist/static-desktop.webp / static-mobile.webp   减弱动态或不支持 WebGL 时的静态图
  dist/data.json                           每块对应的图片 id、日期、标题、链接，以及两套字形格子
"""
import argparse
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
# 字形用苹果自带的「点阵宋体」（12×12 方点阵），放大 SCALE 倍后横竖各加粗几格，得到粗像素字。
PIXEL_FONT = '/Library/Fonts/DottedSongtiSquareRegular.otf'
DESKTOP = {'lines': ['女流66'], 'scale': 4, 'bold': (2, 1)}   # 电脑一行
MOBILE = {'lines': ['女流', '66'], 'scale': 3, 'bold': (2, 1)}  # 手机两行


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


def pixel_glyph(ch, size=480):
    """把点阵宋体的一个字读成布尔矩阵（每个方点一格），返回 (矩阵, 顶端在 12 格字身里的行号)。"""
    font = ImageFont.truetype(PIXEL_FONT, size)
    im = Image.new('L', (size * 2, size * 2), 0)
    ImageDraw.Draw(im).text((size // 2, size // 2), ch, font=font, fill=255)
    a = np.asarray(im) > 128

    def centers(v):
        idx = np.where(v)[0]
        runs, s0, prev = [], idx[0], idx[0]
        for i in idx[1:]:
            if i != prev + 1:
                runs.append((s0 + prev) / 2)
                s0 = i
            prev = i
        runs.append((s0 + prev) / 2)
        return runs

    cx, cy = centers(a.any(0)), centers(a.any(1))
    pitch = min(np.diff(cx).min() if len(cx) > 1 else 1e9, np.diff(cy).min() if len(cy) > 1 else 1e9)
    cells = [(round((y - cy[0]) / pitch), round((x - cx[0]) / pitch)) for y in cy for x in cx if a[int(y), int(x)]]
    m = np.zeros((max(r for r, _ in cells) + 1, max(c for _, c in cells) + 1), bool)
    for r, c in cells:
        m[r, c] = True
    top = round((cy[0] - size // 2) / pitch)
    return m, top


def pixel_grid(spec):
    """按版式拼出整块字形格子：每个点阵格放大 scale 倍，再向右加粗 bold[0]、向下加粗 bold[1]。"""
    s, (bx, by) = spec['scale'], spec['bold']
    gap = s + 1

    def glyph(ch):
        m, top = pixel_glyph(ch)
        m = np.kron(m, np.ones((s, s), bool))
        o = np.zeros((m.shape[0] + by, m.shape[1] + bx), bool)
        for dy in range(by + 1):
            for dx in range(bx + 1):
                o[dy:dy + m.shape[0], dx:dx + m.shape[1]] |= m
        return o, top * s

    lines = []
    for ln in spec['lines']:
        gs = [glyph(ch) for ch in ln]
        H = max(g.shape[0] + t for g, t in gs)
        W = sum(g.shape[1] for g, _ in gs) + gap * (len(gs) - 1)
        out = np.zeros((H, W), bool)
        x = 0
        for g, t in gs:
            out[t:t + g.shape[0], x:x + g.shape[1]] |= g
            x += g.shape[1] + gap
        lines.append(out)
    W = max(l.shape[1] for l in lines)
    H = sum(l.shape[0] for l in lines) + gap * (len(lines) - 1)
    g = np.zeros((H, W), bool)
    y = 0
    for l in lines:
        x = (W - l.shape[1]) // 2
        g[y:y + l.shape[0], x:x + l.shape[1]] |= l
        y += l.shape[0] + gap
    return W, H, g


def layout(spec, tile_ids, dates_rank, rng):
    """把 tile_ids 随机撒到字形格子里；格子比图多时随机重复几张。按时间先后排出贴的顺序。"""
    cols, rows, g = spec['grid']
    cells = [(c, r) for r in range(rows) for c in range(cols) if g[r, c]]
    rng.shuffle(cells)
    extra = len(cells) - len(tile_ids)
    pool = list(tile_ids) + [rng.choice(tile_ids) for _ in range(extra)]
    # 贴的顺序：按日期；重复的那几张随机插在中间
    keyed = [(dates_rank[t] if i < len(tile_ids) else rng.random() * len(tile_ids), i, t) for i, t in enumerate(pool)]
    keyed.sort()
    flat = []
    for (c, r), (_, _, t) in zip(cells, keyed):
        flat += [c, r, t]
    return {'cols': cols, 'rows': rows, 'count': len(cells), 'duplicates': extra, 'cells': flat}


def static_image(lay, tiles, path, cell_px):
    cols, rows = lay['cols'], lay['rows']
    gap = max(1, cell_px // 12)
    out = Image.new('RGBA', (cols * cell_px, rows * cell_px), (0, 0, 0, 0))  # 透明底，透出页面的纸纹
    cells = lay['cells']
    for k in range(0, len(cells), 3):
        c, r, t = cells[k:k + 3]
        im = tiles[t].resize((cell_px - gap, cell_px - gap), Image.LANCZOS).convert('RGBA')
        out.paste(im, (c * cell_px + gap // 2, r * cell_px + gap // 2))
    out.save(path, quality=82, method=6)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', default=os.path.join(DEMO, '.cache', 'covers'))
    ap.add_argument('--out', default=os.path.join(DEMO, 'dist'))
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
    DESKTOP['grid'] = pixel_grid(DESKTOP)
    MOBILE['grid'] = pixel_grid(MOBILE)
    m_cells = int(MOBILE['grid'][2].sum())
    m_n = min(n, m_cells)
    mobile_set = {chrono[min(n - 1, int(i * n / m_n))] for i in range(m_n)}
    order = [k for k in chrono if k in mobile_set] + [k for k in chrono if k not in mobile_set]
    new_index = {old: new for new, old in enumerate(order)}
    rank = {new_index[old]: r for r, old in enumerate(chrono)}
    mobile_tiles = list(range(len(mobile_set)))
    all_tiles = list(range(n))

    os.makedirs(a.out, exist_ok=True)
    os.makedirs(os.path.join(a.out, 'mid'), exist_ok=True)
    tiles_sorted = [tiles[k] for k in order]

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
    mid_sizes = {}
    for new in range(n):
        p = os.path.join(a.out, 'mid', f'{new}.webp')
        if os.path.exists(p):
            with Image.open(p) as im:
                mid_sizes[new] = im.size

    desktop = layout(DESKTOP, all_tiles, rank, rng)
    mobile = layout(MOBILE, mobile_tiles, rank, rng)
    print('desktop', desktop['cols'], 'x', desktop['rows'], desktop['count'], 'cells, dup', desktop['duplicates'])
    print('mobile', mobile['cols'], 'x', mobile['rows'], mobile['count'], 'cells, dup', mobile['duplicates'])
    static_image(desktop, tiles_sorted, os.path.join(a.out, 'static-desktop.webp'), 16)
    static_image(mobile, tiles_sorted, os.path.join(a.out, 'static-mobile.webp'), 14)

    out_items = []
    for new, old in enumerate(order):
        it = items[old]
        w, h = mid_sizes.get(new, (MID, MID))
        out_items.append({'id': it['id'], 'd': it['date'], 't': it['title'], 'u': it['link'], 'w': w, 'h': h})
    data = {
        'tile': TILE, 'atlasSize': ATLAS, 'perRow': PER_ROW, 'perAtlas': PER_ATLAS,
        'atlases': atlases, 'mobileTiles': len(mobile_tiles),
        'items': out_items,
        'layouts': {'desktop': desktop, 'mobile': mobile},
    }
    with open(os.path.join(a.out, 'data.json'), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print('data.json', os.path.getsize(os.path.join(a.out, 'data.json')) // 1024, 'KB')

    for name in ('index.html', 'mosaic.js', 'mosaic.css'):
        src = os.path.join(DEMO, 'web', name)
        if os.path.exists(src):
            shutil.copy(src, os.path.join(a.out, name))


if __name__ == '__main__':
    main()
