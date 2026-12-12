#!/usr/bin/env python3 -I
"""优酷来源核对脚本（只读）。

用法：YK_RAW=<视频页 HTML 目录，文件名 <vid>.html> REPO=<仓库根> OUT=<输出目录> python3 -I scan_youku.py
取数（另行，单线程 4 秒以上间隔）：视频页 HTML 内
  window.__PAGE_CONF__ = {...};  含 title / desc / publishTime / seconds
  页面若只有 window.__INITIAL_DATA__ ={}; 则视为已下架。
输出：OUT/review_rows.csv（扫描命中）、OUT/stats.json（覆盖计数）。
检查：1 来源日期  2 时长  3 同一来源多条目  4 编目有档案没挂  5 失效/状态不符  6 条目附注与来源不符
"""
import os, re, csv, glob, json, base64, datetime as dt, collections
import yaml

REPO = os.environ.get('REPO', '.')
RAW = os.environ['YK_RAW']
OUT = os.environ.get('OUT', 'scan-out')
os.makedirs(OUT, exist_ok=True)
VID_RE = re.compile(r'youku\.com/v_show/id_([A-Za-z0-9=]+)')

def pdate(s):
    try:
        return dt.date.fromisoformat(str(s)[:10])
    except Exception:
        return None

def vid_seq(v):
    """优酷 vid 去掉首字母 X 后 base64 解码为递增数字，可粗估上传先后"""
    try:
        s = v[1:]
        s += '=' * (-len(s) % 4)
        return int(base64.b64decode(s).decode())
    except Exception:
        return None

# ---------------- 页面解析 ----------------
def parse_page(vid):
    p = f'{RAW}/{vid}.html'
    if not os.path.exists(p):
        return None
    h = open(p, encoding='utf-8', errors='replace').read()
    if re.search(r'window\.__INITIAL_DATA__\s*=\s*\{\s*\}\s*;', h):
        # 已下架页：INITIAL_DATA 为空，PAGE_CONF 仍可能残留旧元数据
        mm = re.search(r'window\.__PAGE_CONF__\s*=\s*(\{.*?\});\s*\n\s*window\.__ENV__', h, re.S)
        old = ''
        try:
            old = json.loads(mm.group(1)).get('title') or '' if mm else ''
        except Exception:
            pass
        return {'state': 'dead', 'title': old}
    m = re.search(r'window\.__PAGE_CONF__\s*=\s*(\{.*?\});\s*\n\s*window\.__ENV__', h, re.S)
    if m:
        try:
            j = json.loads(m.group(1))
        except Exception:
            return {'state': 'bad'}
        pt = j.get('publishTime') or ''
        try:
            sec = float(j.get('seconds') or 0)
        except Exception:
            sec = 0
        return {'state': 'ok', 'uid': str(j.get('userid') or ''), 'title': j.get('title') or '', 'desc': j.get('desc') or '',
                'pub': pt, 'pubdt': (dt.datetime.strptime(pt, '%Y-%m-%d %H:%M:%S') if pt else None),
                'sec': sec}
    return {'state': 'bad'}

# ---------------- 日期提取 ----------------
FULL_RE = re.compile(r'(?<!\d)((?:19|20)\d{2})\s*[-_./年]\s*(\d{1,2})\s*[-_./月]\s*(\d{1,2})(?!\d)')
COMPACT_RE = re.compile(r'(?<!\d)((?:19|20)\d{2})(\d{2})(\d{2})(?!\d)')
WEAK_RE = re.compile(r'(?<![\d.:A-Za-z])(\d{1,2})\s*[.月/]\s*(\d{1,2})\s*日?(?![\d:.版代期集话季号级章部])')

def mkdate(y, m, d):
    try:
        return dt.date(int(y), int(m), int(d))
    except Exception:
        return None

def extract_dates(text, ref):
    out = []
    used = []
    for rx in (FULL_RE, COMPACT_RE):
        for m in rx.finditer(text or ''):
            if any(a <= m.start() < b for a, b in used):
                continue
            d = mkdate(m.group(1), m.group(2), m.group(3))
            if d:
                used.append(m.span()); out.append((d, 'full'))
    if not out and ref:
        for m in WEAK_RE.finditer(text or ''):
            mo, da = int(m.group(1)), int(m.group(2))
            if 1 <= mo <= 12 and 1 <= da <= 31:
                best = None
                for y in (ref.year - 1, ref.year, ref.year + 1):
                    c = mkdate(y, mo, da)
                    if c and (best is None or abs((c - ref).days) < abs((best - ref).days)):
                        best = c
                if best:
                    out.append((best, 'weak'))
    return out

# ---------------- 载入 ----------------
def load_entries():
    ents = []
    for f in sorted(glob.glob(REPO + '/data/entries/*.yaml')):
        ents += yaml.safe_load(open(f, encoding='utf-8')) or []
    return ents

def parse_dur(s):
    parts = [int(x) for x in re.findall(r'\d+', s or '')]
    if len(parts) == 2:
        return parts[0] * 60 + parts[1]
    if len(parts) == 3:
        return parts[0] * 3600 + parts[1] * 60 + parts[2]
    return None

ROWS = []
def add(check, entry_id, vid, conf, action, evidence):
    ROWS.append({'entry_id': entry_id, 'source_or_vid': vid, '检查项': check, '最终处置': action,
                 '置信度': conf, '依据摘要': evidence})

def fm(sec):
    sec = int(round(sec))
    return f'{sec // 60}分{sec % 60:02d}秒'

def main():
    ents = load_entries()
    refs = []  # (entry, source, vid)
    for e in ents:
        for s in e.get('sources') or []:
            m = VID_RE.search(s.get('url') or '')
            if m:
                refs.append((e, s, m.group(1)))
    pages = {}
    for _, _, v in refs:
        if v not in pages:
            pages[v] = parse_page(v)
    stats = collections.Counter(ref_count=len(refs), vids=len(pages))
    for v, p in pages.items():
        stats['page_' + (p['state'] if p else 'not_fetched')] += 1
    by_vid = collections.defaultdict(list)
    for e, s, v in refs:
        by_vid[v].append(e['id'])
    by_entry = collections.defaultdict(list)
    for e, s, v in refs:
        by_entry[e['id']].append((e, s, v))

    # 5 失效/状态
    for e, s, v in refs:
        p = pages[v]
        if not p or p['state'] == 'bad':
            continue
        if p['state'] == 'dead' and s.get('status') != 'dead':
            add('5失效', e['id'], v, '确定', '失效', f'页面已下架（无 __PAGE_CONF__），条目 status={s.get("kind")}/{s.get("status")}，需改为 dead')
        elif p['state'] == 'ok' and s.get('status') == 'dead':
            add('5失效', e['id'], v, '确定', '补标注', f'条目标 status=dead，但页面现仍可打开（标题「{p["title"]}」，{fm(p["sec"])}），可复核改回 alive')
        elif p['state'] == 'dead':
            stats['dead_consistent'] += 1
            add('5失效', e['id'], v, '确定', '失效', f'页面已下架（INITIAL_DATA 为空），条目已标 {s.get("kind")}/dead，一致；旧标题「{p.get("title","")}」')

    # 7 账号标注：本人号 uid
    OFFICIAL_UID = '60733827'
    uidc = collections.Counter()
    for e, s_, v in refs:
        p = pages[v]
        if not p or p['state'] != 'ok':
            continue
        uidc['official' if p['uid'] == OFFICIAL_UID else 'other'] += 1
        tag = s_.get('account') == 'youku-official'
        if p['uid'] == OFFICIAL_UID and not tag and s_.get('kind') in ('replay', 'original', 'clip'):
            add('7账号标注', e['id'], v, '确定', '补标注', f'页面作者 uid 为本人号，来源未标 account: youku-official（kind={s_.get("kind")}）')
        elif p['uid'] != OFFICIAL_UID and tag:
            add('7账号标注', e['id'], v, '确定', '补标注', f'来源标了 account: youku-official，但页面作者 uid={p["uid"]} 不是本人号')
    stats.update({'uid_' + k: n_ for k, n_ in uidc.items()})

    # 3 同一来源被多个条目引用
    for v, es in by_vid.items():
        if len(set(es)) > 1:
            add('3共用来源', ','.join(sorted(set(es))), v, '需核', '需人看', f'同一优酷 vid 被 {len(set(es))} 个条目引用')

    # 1 日期、6 附注
    for e, s, v in refs:
        p = pages[v]
        if not p or p['state'] != 'ok':
            continue
        ed = pdate(e.get('date'))
        if not ed:
            continue
        pub = p['pubdt'].date() if p['pubdt'] else None
        is_live = e.get('type') == 'live'
        tds = extract_dates(p['title'] + ' ' + p['desc'], ed)
        full = [d for d, l in tds if l == 'full']
        weak = [d for d, l in tds if l == 'weak']
        if pub and is_live and (ed - pub).days >= 1:
            add('1来源日期', e['id'], v, '需核', '需人看',
                f'上传时间{p["pub"]}早于条目直播日{ed}共{(ed - pub).days}天（上传是上界，不应早于直播）；标题「{p["title"]}」')
        elif pub and not is_live and abs((pub - ed).days) >= 2:
            add('1来源日期', e['id'], v, '可能', '改日期',
                f'视频条目按首发日记，条目{ed}，该优酷来源上传时间{p["pub"]}，差{(pub - ed).days:+d}天；标题「{p["title"]}」；若另有更早首发源（kind={s.get("kind")}）则无需改')
        # 标题/简介自报日期
        cand = full or weak
        if cand and is_live:
            near = min(abs((d - ed).days) for d in cand)
            if near >= 2:
                lv = '确定' if full and (pub and (pub - ed).days >= 0 and (pub - min(cand, key=lambda d: abs((d - ed).days))).days in (0, 1)) else '需核'
                add('1来源日期', e['id'], v, lv, '需人看',
                    f'标题/简介自报日期{[str(d) for d in cand]}与条目{ed}差{near}天；上传{p["pub"]}；标题「{p["title"]}」简介「{p["desc"][:40]}」（标题日期属转述，不自动改挂）')
        # 附注自述核对
        note = s.get('note') or ''
        mt = re.search(r'上传\s*(\d{4}-\d{2}-\d{2})(?:\s+(\d{2}:\d{2}))?', note)
        if mt and p['pubdt'] and mt.group(1) != str(p['pubdt'].date()):
            add('6附注核对', e['id'], v, '确定', '补标注', f'来源附注写上传{mt.group(1)}，页面现示{p["pub"]}')
        md = re.search(r'时长\s*(\d+:\d{2}(?::\d{2})?)', note)
        if md:
            ns = parse_dur(md.group(1))
            if ns is not None and abs(ns - p['sec']) > 5:
                add('6附注核对', e['id'], v, '确定', '补标注', f'来源附注写时长{md.group(1)}，页面现示{fm(p["sec"])}')

    # 2 时长（按条目汇总优酷来源）
    for eid, rs in by_entry.items():
        e = rs[0][0]
        dm = e.get('duration_min')
        if not dm:
            continue
        yk = [(s, v, pages[v]) for _, s, v in rs]
        if any(not x[2] or x[2]['state'] != 'ok' for x in yk):
            stats['dur_skip_unreadable'] += 1
            continue
        nonclip = [x for x in yk if x[0].get('kind') != 'clip']
        if not nonclip:
            continue
        tot = sum(x[2]['sec'] for x in nonclip)
        has_other = any('youku.com' not in (s.get('url') or '') and s.get('kind') != 'clip' for s in (e.get('sources') or []))
        dev = (tot / 60 - dm) / dm
        n = round(tot / 60)
        vs = ' + '.join(f'{fm(x[2]["sec"])}' for x in nonclip)
        # 多个优酷来源可能是分P（求和），也可能是同一场的重复/他人转载（取单个）；任一说法吻合即不报
        cands = [tot / 60] + [x[2]['sec'] / 60 for x in nonclip]
        if any(abs(c - dm) <= max(2, 0.15 * dm) for c in cands):
            if len(nonclip) > 1 and not (abs(tot / 60 - dm) <= max(2, 0.15 * dm)):
                stats['dur_ok_by_single_copy'] += 1
            continue
        if has_other and dev < 0:
            add('2时长不符', eid, ','.join(x[1] for x in nonclip), '确定', '误报无需改',
                f'条目{dm}分，优酷{len(nonclip)}个来源合计{vs}={n}分（{dev * 100:+.0f}%）；条目另有非优酷来源，优酷是不完整副本')
        elif len(nonclip) == 1 and not has_other:
            add('2时长不符', eid, nonclip[0][1], '可能', f'改时长为{n}分钟',
                f'条目{dm}分，唯一来源优酷{vs}（{dev * 100:+.0f}%）；该条目无其他来源可佐证条目时长，若条目时长来自别处则需核')
        else:
            add('2时长不符', eid, ','.join(x[1] for x in nonclip), '需核', '需人看',
                f'条目{dm}分，优酷{len(nonclip)}个来源合计{vs}={n}分（{dev * 100:+.0f}%），单个来源与条目也都不吻合；{"条目另有其他来源，需看其时长" if has_other else "仅优酷来源，可能分P未挂全或多挂"}')

    # 4 编目 vs 档案
    cat = list(csv.DictReader(open(REPO + '/data/catalogs/youku-official-channel.csv', encoding='utf-8-sig', newline='')))
    in_arch = set(by_vid)
    cat_vids = {r['vid']: r for r in cat}
    stats['catalog_rows'] = len(cat)
    for r in cat:
        v = r['vid']
        st = r['status']
        if st == '已在档案' and v not in in_arch:
            add('4编目有档案无', r.get('archive_entry') or '', v, '需核', '需人看', f'编目标「已在档案」（{r.get("archive_entry")}）但档案 sources 中找不到该 vid；{r["title"]}')
        elif st != '已在档案' and v in in_arch:
            add('4编目有档案无', ','.join(by_vid[v]), v, '确定', '补标注', f'编目状态「{st}」但档案已挂在{",".join(by_vid[v])}，编目可更新')
        elif st != '已在档案' and v not in in_arch:
            secs = parse_dur(r['duration']) or 0
            stats['catalog_unattached'] += 1
            if secs >= 1800:
                known = st == '重复投稿'
                add('4编目有档案无', r.get('archive_entry') or '', v, '确定' if known else '需核',
                    '误报无需改' if known else '需人看',
                    f'编目状态「{st}」，{r["duration"]}，上传{r["upload_cst"]}，{r["title"]}（30分钟以上，可能是录播）'
                    + ('；编目已标重复投稿，且档案已挂其同场正版' if known else ''))
    for v, es in by_vid.items():
        if v not in cat_vids:
            stats['archive_not_in_catalog'] += 1
    # 编目的上传时间/时长 与 页面现值对照（8 编目核对）
    for r in cat:
        p = pages.get(r['vid'])
        if not p or p['state'] != 'ok':
            continue
        cs = parse_dur(r['duration'])
        if cs is not None and abs(cs - p['sec']) > 5:
            add('8编目核对', ','.join(by_vid[r['vid']]), r['vid'], '确定', '补标注', f'编目时长{r["duration"]}，页面现示{fm(p["sec"])}')
        if r['upload_cst'][:10] != str(p['pubdt'].date()):
            add('8编目核对', ','.join(by_vid[r['vid']]), r['vid'], '确定', '补标注', f'编目上传{r["upload_cst"]}，页面现示{p["pub"]}')
    # 编目里 archive_entry 与实际挂载不一致
    for r in cat:
        v = r['vid']
        ae = (r.get('archive_entry') or '').strip()
        if r['status'] == '已在档案' and v in in_arch and ae and ae not in by_vid[v] and not any(x in by_vid[v] for x in re.split(r'[,;、 ]+', ae)):
            add('4编目有档案无', ','.join(by_vid[v]), v, '需核', '补标注', f'编目 archive_entry={ae}，实际挂在{",".join(by_vid[v])}')

    fields = ['entry_id', 'source_or_vid', '检查项', '最终处置', '置信度', '依据摘要']
    with open(OUT + '/review_rows.csv', 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.DictWriter(f, fields); w.writeheader(); w.writerows(ROWS)
    json.dump(dict(stats), open(OUT + '/stats.json', 'w'), ensure_ascii=False, indent=1)
    print(dict(stats)); print(len(ROWS), 'rows')
    print(collections.Counter((r['检查项'], r['最终处置'], r['置信度']) for r in ROWS))

if __name__ == '__main__':
    main()
