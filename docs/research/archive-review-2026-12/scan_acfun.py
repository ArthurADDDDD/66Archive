#!/usr/bin/env python3 -I
"""档案来源核对脚本（只读）。python3 -I scan.py [--pilot]"""
import sys, os, re, csv, glob, json, datetime as dt, collections
import yaml

REPO = os.environ.get('REPO', '.')
RAW = os.environ['ACF_RAW']  # view 接口原始响应目录：<AC>.json
OUT = os.environ.get('OUT', 'scan-out')
BJ = dt.timezone(dt.timedelta(hours=8))
PILOT = ['2026-02-05-live-03', '2026-03-08-live-01', '2026-08-08-live-01', '2020-08-11-live-01',
         '2020-10-05-live-01', '2021-05-22-live-01', '2018-11-29-live-01', '2023-03-29-live-01',
         '2026-07-02-live-05', '2025-06-24-live-01']
AC_RE = re.compile(r'acfun\.cn/v/(ac\d+)')
def acid_of(u):
    m = AC_RE.search(u or '')
    return m.group(1) if m else None

# ---------------- 载入 ----------------
def load_entries():
    ents = []
    for f in sorted(glob.glob(REPO + '/data/entries/*.yaml')):
        for e in yaml.safe_load(open(f, encoding='utf-8')) or []:
            ents.append(e)
    return ents

STAT = collections.Counter()
def load_cache(bv):
    p = f'{RAW}/{bv}.json'
    if not os.path.exists(p):
        return None
    try:
        j = json.load(open(p, encoding='utf-8'))
    except Exception:
        STAT['cache_unreadable'] += 1
        return None
    if not j.get('ok'):
        STAT['cache_' + str(j.get('err'))] += 1
        return {'error': j.get('err') or 'x'}
    vl = j.get('videoList') or []
    return {'title': j.get('title') or '', 'pubdate': (j.get('createTimeMillis') or 0) // 1000,
            'duration': (j.get('durationMillis') or 0) // 1000, 'owner': j.get('user'),
            'pages': [{'page': k + 1, 'part': v.get('title') or '', 'duration': round((v.get('dur') or 0) / 1000), 'cid': str(v.get('id'))} for k, v in enumerate(vl)]}

def pdate(s):
    try:
        return dt.date.fromisoformat(str(s)[:10])
    except Exception:
        return None

# ---------------- 日期提取 ----------------
# 返回 [(date, level, time|None)]；level: rec(录播机时间戳) > full(完整年月日) > weak(无年份月日)
FULL_RE = re.compile(r'(?<!\d)((?:19|20)\d{2})\s*[-_./年]\s*(\d{1,2})\s*[-_./月]\s*(\d{1,2})(?!\d)(?:\s*[日T_ ]\s*(\d{1,2})[_:.时](\d{2})(?:[_:.分](\d{2}))?)?')
COMPACT_RE = re.compile(r'(?<!\d)((?:19|20)\d{2})(\d{2})(\d{2})(?!\d)(?:[_T ]?(\d{2})(\d{2})(\d{2})?)?')
SIX_RE = re.compile(r'(?<!\d)(2[0-7])(\d{2})(\d{2})(?!\d)')
WEAK_RE = re.compile(r'(?<![\d.:A-Za-z一-鿿])(\d{1,2})\s*[.\-月/]\s*(\d{1,2})\s*日?(?![\d:.版代期集话季号级章部])')

def mkdate(y, m, d):
    try:
        return dt.date(int(y), int(m), int(d))
    except Exception:
        return None

def extract_dates(text, ref_year):
    """返回 list of (date, level, datetime|None)"""
    out = []
    if not text:
        return out
    used = []
    for m in FULL_RE.finditer(text):
        d = mkdate(m.group(1), m.group(2), m.group(3))
        if not d:
            continue
        used.append(m.span())
        t = None
        lvl = 'full'
        if m.group(4) is not None and m.group(5) is not None and int(m.group(4)) < 24:
            t = dt.datetime(d.year, d.month, d.day, int(m.group(4)), int(m.group(5)), int(m.group(6) or 0))
            lvl = 'rec'
        out.append((d, lvl, t))
    for m in COMPACT_RE.finditer(text):
        if any(a <= m.start() < b for a, b in used):
            continue
        d = mkdate(m.group(1), m.group(2), m.group(3))
        if not d:
            continue
        used.append(m.span())
        t = None
        lvl = 'full'
        if m.group(4) and int(m.group(4)) < 24 and int(m.group(5)) < 60:
            t = dt.datetime(d.year, d.month, d.day, int(m.group(4)), int(m.group(5)), int(m.group(6) or 0))
            lvl = 'rec'
        out.append((d, lvl, t))
    if not out:
        for m in SIX_RE.finditer(text):
            d = mkdate(2000 + int(m.group(1)), m.group(2), m.group(3))
            if d:
                out.append((d, 'full', None))
    if not out and ref_year:
        # 弱信号：月.日，取离参考日期最近的年份由调用方处理，这里先放参考年
        for m in WEAK_RE.finditer(text):
            if any(a <= m.start() < b for a, b in used):
                continue
            mo, da = int(m.group(1)), int(m.group(2))
            if not (1 <= mo <= 12 and 1 <= da <= 31):
                continue
            d = mkdate(ref_year, mo, da)
            if d:
                out.append((d, 'weak', None))
    return out

def nearest_year(d, ref):
    """弱日期换算到离 ref 最近的年份"""
    best = d
    for y in (ref.year - 1, ref.year, ref.year + 1):
        c = mkdate(y, d.month, d.day)
        if c and abs((c - ref).days) < abs((best - ref).days):
            best = c
    return best

# ---------------- 来源解析 ----------------
def parse_label_pages(label):
    if not label:
        return None
    pages = set()
    found = False
    for m in re.finditer(r'P\s*(\d+)\s*[–—\-~～至到]+\s*P?\s*(\d+)', label):
        a, b = int(m.group(1)), int(m.group(2))
        if a <= b:
            pages.update(range(a, b + 1)); found = True
    rest = re.sub(r'P\s*\d+\s*[–—\-~～至到]+\s*P?\s*\d+', '', label)
    for m in re.finditer(r'P\s*(\d+)', rest):
        pages.add(int(m.group(1))); found = True
    return pages if found else None

def parse_url_p(url):
    m = re.search(r'[?&]p=(\d+)', url)
    return int(m.group(1)) if m else None

class Ref:
    pass

def build_refs(ents):
    refs = []
    for e in ents:
        for i, s in enumerate(e.get('sources') or []):
            m = AC_RE.search(s['url'])
            if not m:
                continue
            m = re.match(r'(ac\d+)', m.group(1))
            r = Ref()
            r.entry = e; r.idx = i; r.src = s; r.bv = m.group(1)
            r.p = parse_url_p(s['url'])
            r.label_pages = parse_label_pages(s.get('label'))
            r.pd = s.get('part_details') or []
            r.cache = load_cache(r.bv)
            r.info = None
            refs.append(r)
    return refs

def cache_pages(c):
    if not c or 'error' in c:
        return None
    pg = c.get('pages') or []
    return {p['page']: {'name': p.get('part') or '', 'dur': p.get('duration'), 'cid': p.get('cid')} for p in pg}

def resolve(r):
    """填充 r.pages(全部分P信息 dict)、r.owned(归属页集合)、r.attr(归属依据)、r.pinfo_src"""
    cp = cache_pages(r.cache)
    pdp = {p['page']: {'name': p.get('title') or '', 'dur': p.get('duration_sec'), 'cid': None} for p in r.pd}
    if cp:
        r.pages = cp; r.pinfo_src = '接口缓存'
    elif pdp:
        r.pages = pdp; r.pinfo_src = 'part_details'
    else:
        r.pages = {}; r.pinfo_src = '无'
    total = len(r.pages)
    pd_pages = set(pdp)
    if r.p:
        r.owned = {r.p}; r.attr = f'?p={r.p}'
    elif r.label_pages:
        r.owned = set(r.label_pages); r.attr = f'label {sorted(r.label_pages)[0]}-{sorted(r.label_pages)[-1]}' if len(r.label_pages) > 1 else f'label P{sorted(r.label_pages)[0]}'
    elif pd_pages and not (total and pd_pages >= set(r.pages) and len(pd_pages) == total and r.pinfo_src == '接口缓存' and False):
        r.owned = pd_pages; r.attr = 'part_details'
    else:
        r.owned = set(r.pages); r.attr = '无归属信息(全部分P)'
    # 全部分P 时，属于接口页号之外的忽略
    r.owned_known = {p for p in r.owned if p in r.pages}
    r.attributed = r.attr != '无归属信息(全部分P)'

def fmt_pages(ps):
    ps = sorted(ps)
    if not ps:
        return '-'
    out = []; a = b = ps[0]
    for x in ps[1:]:
        if x == b + 1:
            b = x
        else:
            out.append(f'P{a}' if a == b else f'P{a}-P{b}'); a = b = x
    out.append(f'P{a}' if a == b else f'P{a}-P{b}')
    return ','.join(out)

def hhmm(sec):
    return f'{sec // 3600}:{sec % 3600 // 60:02d}:{sec % 60:02d}'

# ---------------- 检查 ----------------
ROWS = []
def add(check, r_or_none, conf, evidence, suggestion, entry_id=None, idx=None, bv=None, action='需人看'):
    ROWS.append({
        'check': check,
        'entry_id': entry_id or (r_or_none.entry['id'] if r_or_none else ''),
        'source_index': idx if idx is not None else (r_or_none.idx if r_or_none else ''),
        'bv': bv or (r_or_none.bv if r_or_none else ''),
        'confidence': conf, 'evidence': evidence, 'suggestion': suggestion, '建议操作': action})

def part_dates(r, ed):
    """返回 [(page, date, level, datetime|None, name)] 对该 ref 所有页（owned 标记另行）"""
    res = []
    for pg in sorted(r.pages):
        name = r.pages[pg]['name']
        ds = extract_dates(name, ed.year)
        if ds:
            d, lvl, t = ds[0]
            if lvl == 'weak':
                d = nearest_year(d, ed)
            res.append((pg, d, lvl, t, name))
    return res

def check_date(r):
    e = r.entry; ed = pdate(e.get('date'))
    if not ed:
        return
    C = r.cache if (r.cache and 'error' not in r.cache) else None
    pds = part_dates(r, ed)
    owned_pds = [x for x in pds if x[0] in r.owned_known]
    strong_exist = any(x[2] != 'weak' for x in owned_pds)
    if strong_exist:
        owned_pds = [x for x in owned_pds if x[2] != 'weak']
    title_dates = extract_dates(C['title'], ed.year) if C else []
    # --- 分P 日期判定 ---
    if owned_pds:
        match = [x for x in owned_pds if abs((x[1] - ed).days) <= 1]
        mism = [x for x in owned_pds if abs((x[1] - ed).days) > 1]
        allp = part_dates(r, ed)
        tnote = ''
        if title_dates:
            td = title_dates[0]
            if td[1] == 'weak':
                td = (nearest_year(td[0], ed), td[1], td[2])
            if abs((td[0] - ed).days) > 1 and match:
                tnote = f'；标题日期{td[0]}与条目不符但分P日期相符，以分P为准'
            elif abs((td[0] - ed).days) <= 1 and mism and not match:
                tnote = f'；标题日期{td[0]}与条目相符但分P日期不符，以分P为准'
        def ev(xs):
            return ' | '.join(f'P{x[0]}「{x[4]}」→{x[1]}' for x in xs[:6]) + (f' …共{len(xs)}个' if len(xs) > 6 else '')
        if mism:
            if match and (len(match) > len(mism) or r.attributed):
                if len(match) > len(mism):
                    add('1来源日期', r, '需人看', f'疑似页名笔误：{ev(mism)}；其余{len(match)}个归属分P与条目日期{ed}相符{tnote}',
                        '页名日期可能手误，来源整体无需改挂；必要时核对该页画面', action='页名笔误无需改')
                else:
                    add('1来源日期', r, '需人看', f'归属分P中{len(mism)}个日期不符/{len(match)}个相符：{ev(mism)}{tnote}', '核对归属范围是否划错')
            elif match and not r.attributed:
                pass  # 无归属的合集，有相符的分P即可
            elif all(x[2] == 'weak' for x in owned_pds) and (
                    any(abs((nearest_year(td[0], ed) - ed).days) <= 1 for td in title_dates) or
                    (C and abs((dt.datetime.fromtimestamp(C['pubdate'], BJ).date() - ed).days) <= 2)):
                STAT['weak_mismatch_suppressed'] += 1
            else:
                # 全部不符
                rec_all = all(x[2] == 'rec' for x in owned_pds)
                alld = [x for x in allp if x[2] != 'weak']
                span_ok = (max(x[1] for x in alld) - min(x[1] for x in alld)).days <= 1 if alld else False
                mind = min(abs((x[1] - ed).days) for x in mism)
                dset = {x[1] for x in owned_pds if x[2] != 'weak'}
                cl = (C and dt.datetime.fromtimestamp(C['pubdate'], BJ).date())
                tgt = None
                if len(dset) == 1 and cl and mind >= 2:
                    D = next(iter(dset))
                    if 0 <= (cl - D).days <= 1:
                        g = set(e.get('games') or [])
                        for x in ENTS_BY_DATE.get(D, []):
                            if x['id'] != e['id'] and not x.get('sources') and g and g & set(x.get('games') or []):
                                tgt = x; break
                if tgt:
                    add('1来源日期', r, '确定', f'全部归属分P写同一日期{D}（{ev(mism)}），投稿时间{cl}在其当天/次日，档案中{D}已有同游戏且无来源的条目{tgt["id"]}；条目{ed}与之不符{tnote}',
                        f'来源移到{tgt["id"]}，原条目{e["id"]}日期待核', action=f'改挂到{tgt["id"]}')
                elif rec_all and mind >= 2 and span_ok and len(alld) == len(r.pages):
                    add('1来源日期', r, '确定', f'录播机时间戳全部不符（最小差{mind}天，该投稿全部{len(r.pages)}个分P同日）：{ev(mism)}{tnote}',
                        f'该来源挂错场次，实际是{alld[0][1]}前后的直播')
                else:
                    why = '仅1个归属分P，可能是页名笔误' if len(owned_pds) == 1 else '归属分P日期全部不符'
                    add('1来源日期', r, '需人看', f'{why}：{ev(mism)}{tnote}', '核对是否挂错场次/多日合集归属范围')
        return
    # --- 无分P日期：标题 ---
    if title_dates:
        ds = []
        for d, l, t in title_dates:
            ds.append(nearest_year(d, ed) if l == 'weak' else d)
        lo, hi = min(ds), max(ds)
        if len(ds) >= 2 and lo - dt.timedelta(1) <= ed <= hi + dt.timedelta(1):
            return
        if any(abs((d - ed).days) <= 1 for d in ds):
            return
        far = min(abs((d - ed).days) for d in ds)
        add('1来源日期', r, '需人看', f'无分P日期；投稿标题「{C["title"]}」日期{[str(d) for d in ds]}与条目{ed}差{far}天（标题日期可能是投稿日/合集）',
            '核对分P或画面', )
        return

def check_pubdate(ents_refs):
    by_entry = collections.defaultdict(list)
    for r in ents_refs:
        by_entry[r.entry['id']].append(r)
    for eid, rs in by_entry.items():
        e = rs[0].entry
        nc = [x for x in (e.get('sources') or []) if x.get('kind') != 'clip']
        if len(nc) != 1:
            continue
        rr = [x for x in rs if x.src.get('kind') != 'clip']
        if not rr:
            continue
        r = rr[0]
        C = r.cache
        if not C or 'error' in C:
            continue
        ed = pdate(e.get('date'))
        if not ed:
            continue
        pub = dt.datetime.fromtimestamp(C['pubdate'], BJ).date()
        if (pub - ed).days >= 30:
            add('1来源日期(pubdate弱信号)', r, '需人看', f'唯一来源投稿时间{pub}（北京时间）晚于条目日期{ed}共{(pub - ed).days}天；补投/合集常见，仅供参考', '不作为挂错证据，必要时看分P')
        elif (pub - ed).days <= -2:
            add('1来源日期(pubdate弱信号)', r, '需人看', f'唯一来源投稿时间{pub}早于条目日期{ed}共{(ed - pub).days}天（先于直播投稿，不合常理）', '核对条目日期或来源')

def own_duration(r):
    ds = [r.pages[p]['dur'] for p in r.owned_known if r.pages[p].get('dur')]
    if not ds or len(ds) != len(r.owned_known):
        return None
    return sum(ds)

def check_duration(refs_by_entry, bv_entries):
    for eid, rs in refs_by_entry.items():
        e = rs[0].entry
        dm = e.get('duration_min')
        if not dm:
            continue
        elig = []
        for r in rs:
            if r.src.get('kind') == 'clip' or r.p:
                STAT['dur_skip_clip_or_p'] += 1; continue
            if len(bv_entries[r.bv]) > 1 and not r.label_pages and len(r.pages) <= 1:
                STAT['dur_skip_shared_single'] += 1; continue
            d = own_duration(r)
            if d:
                elig.append((d, r))
        if not elig:
            STAT['dur_no_info'] += 1
            continue
        devs = [((d / 60 - dm) / dm, d, r) for d, r in elig]
        if any(abs(x[0]) <= 0.15 for x in devs):
            continue
        dev, d, r = max(devs, key=lambda x: x[1])
        note = f'；共{len(elig)}个可比来源全部偏差>15%'
        if not r.attributed:
            note += '；该来源无页范围，合计为整个投稿全部分P，若是合集则偏差不可信'
        n = round(d / 60)
        add('3时长不符', r, '需人看',
            f'条目duration_min={dm}分；所属{fmt_pages(r.owned_known)}合计{d // 60}分{d % 60}秒（{r.pinfo_src}），偏差{dev * 100:+.0f}%；归属依据：{r.attr}{note}',
            '核对条目时长或来源归属', action=(f'改时长为{n}分钟' if r.attributed else '标注页范围'))

def split_runs(pages):
    """pages: {page: {name,dur}} -> [ [pages], ... ] 或 None"""
    items = []
    for pg in sorted(pages):
        ds = extract_dates(pages[pg]['name'], 2000)
        ds = [x for x in ds if x[1] != 'weak']
        items.append((pg, ds[0] if ds else None, pages[pg].get('dur') or 0))
    if not items:
        return None, '无分P信息'
    if all(it[1] and it[1][2] for it in items):
        runs = [[items[0]]]
        for prev, cur in zip(items, items[1:]):
            end = prev[1][2] + dt.timedelta(seconds=prev[2])
            gap = (cur[1][2] - end).total_seconds() / 60
            lim = 30 if end.date() != cur[1][2].date() else 20
            if gap > lim:
                runs.append([cur])
            else:
                runs[-1].append(cur)
        return runs, '录播机时间戳(断档>20分钟，跨零点30分钟)'
    if all(it[1] for it in items):
        runs = [[items[0]]]
        for prev, cur in zip(items, items[1:]):
            if cur[1][0] != prev[1][0]:
                runs.append([cur])
            else:
                runs[-1].append(cur)
        return runs, '仅按分P日期(无时刻)'
    return None, '分P名缺日期/时刻，无法切分'

def run_start_date(run):
    d, l, t = run[0][1]
    if t:
        return (t - dt.timedelta(hours=0)).date()
    return d

def check_shared(refs):
    byb = collections.defaultdict(list)
    for r in refs:
        byb[r.bv].append(r)
    shared_rows = []
    for bv, rs in byb.items():
        eids = {r.entry['id'] for r in rs}
        if len(eids) < 2:
            continue
        # 同一条目的重复引用只保留一份
        seen = set(); uniq = []
        for r in rs:
            k = (r.entry['id'], r.idx)
            uniq.append(r)
        if all(r.attributed for r in uniq):
            continue
        STAT['shared_bv_groups'] += 1
        pages = None
        for r in uniq:
            if r.pages:
                pages = r.pages
                if r.pinfo_src == '接口缓存':
                    break
        runs, how = (None, '无分P信息') if not pages else split_runs(pages)
        # 分配
        assign = {}
        by_date = collections.defaultdict(list)
        for eid in sorted(eids):
            e = next(r.entry for r in uniq if r.entry['id'] == eid)
            by_date[pdate(e.get('date'))].append(e)
        for k in by_date:
            by_date[k].sort(key=lambda e: (str(e.get('time') or '99:99'), e['id']))
        notes = {}
        if runs:
            rl = [(run, run_start_date(run)) for run in runs]
            used = set()
            for d, es in by_date.items():
                cand = [i for i, (run, rd) in enumerate(rl) if d and abs((rd - d).days) <= 0] or \
                       [i for i, (run, rd) in enumerate(rl) if d and abs((rd - d).days) <= 1]
                cand = [i for i in cand if i not in used]
                if len(cand) == len(es):
                    for e, i in zip(es, cand):
                        assign[e['id']] = [rl[i][0]]
                    used.update(cand)
                elif len(es) == 1 and cand:
                    assign[es[0]['id']] = [rl[i][0] for i in cand]; used.update(cand)
                else:
                    for e in es:
                        notes[e['id']] = f'同日{len(es)}个条目 vs 候选分段{len(cand)}个，数量对不上，需人看'
        for r in uniq:
            e = r.entry
            dm = e.get('duration_min')
            if r.attributed:
                cur = f'已标归属（{r.attr}）'
            else:
                cur = '未标归属'
            sug = ''
            dev = ''
            conf = '需人看'
            if e['id'] in assign:
                runlist = assign[e['id']]
                pgs = [it[0] for run in runlist for it in run]
                dur = sum(it[2] for run in runlist for it in run)
                sug = f'建议归属{fmt_pages(pgs)}，合计{hhmm(dur)}；切分依据：{how}'
                if dm:
                    dev = f'{(dur / 60 - dm) / dm * 100:+.0f}%'
            else:
                sug = notes.get(e['id']) or f'无法自动切分：{how}'
            row = {'bv': bv, 'entry_id': e['id'], 'source_index': r.idx, 'entry_date': e.get('date'),
                   'entry_time': e.get('time') or '', 'duration_min': dm or '', 'current_attribution': cur,
                   'total_pages': len(r.pages) if r.pages else '', 'suggested': sug, 'duration_dev': dev,
                   'hint': ('单P整份录像被多条目共用且无页范围，需写清前后段（已不参与时长比较）' if (not r.attributed and len(r.pages) <= 1) else ''), 'confidence': conf, 'also_cited_by': ';'.join(sorted(eids - {e['id']}))}
            shared_rows.append(row)
    return shared_rows


def own_set(r):
    return r.owned if r.attributed else {'ALL'}

def check_cross_date(refs):
    byb = collections.defaultdict(list)
    for r in refs:
        byb[r.bv].append(r)
    for bv, rs in byb.items():
        uniq = {}
        for r in rs:
            uniq.setdefault(r.entry['id'], r)
        ids = sorted(uniq)
        for i in range(len(ids)):
            for j in range(i + 1, len(ids)):
                a, b = uniq[ids[i]], uniq[ids[j]]
                da, db = pdate(a.entry.get('date')), pdate(b.entry.get('date'))
                if not da or not db or da == db:
                    continue
                sa, sb = own_set(a), own_set(b)
                if not ('ALL' in sa or 'ALL' in sb or sa & sb):
                    continue
                C = a.cache if a.cache and 'error' not in a.cache else (b.cache if b.cache and 'error' not in b.cache else None)
                pub = dt.datetime.fromtimestamp(C['pubdate'], BJ).date() if C else None
                def side(r, d):
                    pds = [x for x in part_dates(r, d) if x[0] in r.owned_known or not r.attributed]
                    ds = sorted({str(x[1]) for x in pds if x[2] != 'weak'})
                    return pds, ds
                pa, dsa = side(a, da); pb, dsb = side(b, db)
                pds = pa or pb
                pdset = {x[1] for x in pds if x[2] != 'weak'}
                def fits(d):
                    if pdset:
                        return any(abs((x - d).days) <= 1 for x in pdset)
                    return bool(pub) and 0 <= (pub - d).days <= 1
                fa, fb = fits(da), fits(db)
                gam = set(a.entry.get('games') or []) == set(b.entry.get('games') or []) and bool(a.entry.get('games'))
                if fa and not fb:
                    judge, good, bad = f'{ids[i]}（{da}）对得上，{ids[j]}（{db}）对不上', ids[i], ids[j]
                elif fb and not fa:
                    judge, good, bad = f'{ids[j]}（{db}）对得上，{ids[i]}（{da}）对不上', ids[j], ids[i]
                elif fa and fb:
                    judge, good, bad = '两边日期都在证据范围内（可能真是跨日合集）', None, None
                else:
                    judge, good, bad = '两边日期都对不上证据', None, None
                ev = (f'{ids[i]}({da} 《{a.entry.get("title")}》 {a.entry.get("duration_min")}分, 归属{a.attr}) vs '
                      f'{ids[j]}({db} 《{b.entry.get("title")}》 {b.entry.get("duration_min")}分, 归属{b.attr})；'
                      f'{bv} pubdate={pub or "无缓存"}；分P日期={sorted({str(x[1]) for x in pds}) or "无"}（{"; ".join(f"P{x[0]}「{x[4]}」" for x in pds[:4])}）；判断：{judge}')
                conf = '确定' if (good and gam and pdset and C and abs((da - db).days) >= 2) else '需人看'
                add('7跨日期同一份录像', a, conf, ev, '确认两条是否同场；日期错的一边应改日期或改挂',
                    entry_id=f'{ids[i]}|{ids[j]}', action=(f'改挂到{good}' if conf == '确定' else '需人看'))

def check_pub_other(ents, refs):
    by_entry = collections.defaultdict(list)
    for r in refs:
        by_entry[r.entry['id']].append(r)
    for e in ents:
        nc = [x for x in (e.get('sources') or []) if x.get('kind') != 'clip']
        rs = [r for r in by_entry.get(e['id'], []) if r.src.get('kind') != 'clip' and r.cache and 'error' not in r.cache]
        if len(nc) != 1 or len(rs) != 1 or not e.get('duration_min'):
            continue
        r = rs[0]; ed = pdate(e.get('date'))
        pub = dt.datetime.fromtimestamp(r.cache['pubdate'], BJ).date()
        if not ed or abs((pub - ed).days) < 2:
            continue
        for x in ENTS_BY_DATE.get(pub, []):
            if x['id'] == e['id'] or not x.get('duration_min'):
                continue
            if any(acid_of(s['url']) == r.bv for s in x.get('sources') or []):
                continue
            if abs(x['duration_min'] - e['duration_min']) / e['duration_min'] > 0.05:
                continue
            g1, g2 = set(e.get('games') or []), set(x.get('games') or [])
            if not (g1 & g2):
                continue
            conf = '确定' if g1 == g2 else '需人看'
            add('7疑似日期挂错(pubdate落在同游戏条目当天)', r, conf,
                f'{e["id"]}({ed}, {e.get("games")}, {e["duration_min"]}分)唯一非切片来源{r.bv}投稿于{pub}，恰为{x["id"]}（{x.get("title")}，{x["duration_min"]}分，games={x.get("games")}）的日期，时长相差{abs(x["duration_min"]-e["duration_min"])/e["duration_min"]*100:.1f}%，且{x["id"]}未引用该来源',
                f'{e["id"]}可能是{x["id"]}的重复/日期误标，核对后合并或改日期', action=f'改挂到{x["id"]}')

def check_timeline(ents, refs):
    tl = yaml.safe_load(open(REPO + '/data/game-timelines.yaml', encoding='utf-8')) or []
    emap = {e['id']: e for e in ents}
    cnt = 0
    for t in tl:
        eid = t.get('entry'); basis = t.get('basis') or ''
        e = emap.get(eid)
        if not e:
            add('4时间轴', None, '确定', f'时间轴引用的条目{eid}不存在', '删除或改正', entry_id=eid); continue
        cnt += 1
        norm = lambda u: u.split('?')[0].rstrip('/')
        urls = [s['url'] for s in e.get('sources') or []]
        bvm = AC_RE.search(basis)
        if bvm: bvm = re.match(r'(ac\d+)', bvm.group(1))
        ok = any(norm(u) == norm(basis) for u in urls) or (bvm and any(bvm.group(1) in u for u in urls))
        if not ok:
            add('4时间轴', None, '确定', f'basis={basis} 不是该条目任何来源；来源={urls}', '改 basis 或补来源', entry_id=eid)
            continue
        if not bvm:
            continue
        bv = bvm.group(1)
        c = load_cache(bv)
        if not c or 'error' in c:
            STAT['timeline_no_cache'] += 1; continue
        STAT['timeline_checked'] += 1
        pg = {p['page']: p for p in c.get('pages') or []}
        for part in t.get('parts') or []:
            n = part.get('page')
            if n not in pg:
                add('4时间轴', None, '确定', f'basis {bv} 接口共{len(pg)}页，时间轴 page={n} 超出', '核对分P是否被重排/删除', entry_id=eid, bv=bv)
                continue
            d = pg[n].get('duration')
            if part.get('duration_sec') is not None and d is not None and abs(part['duration_sec'] - d) > 2:
                add('4时间轴', None, '确定', f'P{n} 时间轴duration_sec={part["duration_sec"]} vs 接口{d}（差{abs(part["duration_sec"] - d)}秒）', '平台可能替换了分P，重核时间轴', entry_id=eid, bv=bv)
            if part.get('id') is not None and pg[n].get('cid') and str(part['id']) != pg[n]['cid']:
                add('4时间轴(id≠cid)', None, '需人看', f'P{n} 时间轴id={part["id"]} vs 接口cid={pg[n]["cid"]}', '分P可能被重排，核对', entry_id=eid, bv=bv)

def check_pd_vs_api(refs):
    for r in refs:
        if not r.pd or not r.cache or 'error' in r.cache:
            continue
        cp = cache_pages(r.cache)
        for p in r.pd:
            n = p['page']
            if n not in cp:
                add('6part_details对照接口', r, '确定', f'part_details page={n} 超出接口页数{len(cp)}', '核对分P'); continue
            d = cp[n]['dur']
            if p.get('duration_sec') and d is not None and abs(p['duration_sec'] - d) > 2:
                add('6part_details对照接口', r, '确定', f'P{n} part_details={p["duration_sec"]}s vs 接口{d}s', '平台可能替换了分P')

def check_dups(refs):
    by = collections.defaultdict(list)
    for r in refs:
        by[(r.entry.get('date'), r.bv)].append(r)
    for (d, bv), rs in by.items():
        es = {}
        for r in rs:
            es.setdefault(r.entry['id'], r)
        if len(es) < 2:
            continue
        ids = sorted(es)
        for i in range(len(ids)):
            for j in range(i + 1, len(ids)):
                a, b = es[ids[i]], es[ids[j]]
                pa = a.owned_known or a.owned; pb = b.owned_known or b.owned
                inter = set(pa) & set(pb)
                if inter:
                    add('5疑似重复', a, '需人看', f'{ids[i]} 与 {ids[j]} 同日({d})引用同一 {bv}，重叠分P：{fmt_pages(inter)}（{ids[i]}归属{a.attr}；{ids[j]}归属{b.attr}）',
                        '确认是否两条目重复或其一应拆归属')

# ---------------- 主流程 ----------------
def run():
    ents = load_entries()
    refs = build_refs(ents)
    global ENTS_BY_DATE
    ENTS_BY_DATE = collections.defaultdict(list)
    for e in ents:
        d = pdate(e.get('date'))
        if d: ENTS_BY_DATE[d].append(e)
    for r in refs:
        resolve(r)
    STAT['entries'] = len(ents); STAT['bili_refs'] = len(refs)
    bvs = {r.bv for r in refs}
    cached = {b for b in bvs if os.path.exists(f'{RAW}/{b}.json')}
    good = {b for b in cached if (lambda c: c and 'error' not in c)(load_cache(b))}
    STAT['bv_total'] = len(bvs); STAT['bv_cached_files'] = len(cached); STAT['bv_cached_ok'] = len(good)
    STAT['raw_files_total'] = len(glob.glob(RAW + '/*.json'))
    nopages = sum(1 for r in refs if r.pinfo_src == '无')
    STAT['refs_no_page_info'] = nopages
    STAT['refs_page_info_from_pd'] = sum(1 for r in refs if r.pinfo_src == 'part_details')
    STAT['refs_page_info_from_cache'] = sum(1 for r in refs if r.pinfo_src == '接口缓存')
    STAT['skipped_missing_bv_refs'] = sum(1 for r in refs if r.cache is None)
    for r in refs:
        check_date(r)
    check_pubdate(refs)
    by_entry = collections.defaultdict(list)
    for r in refs:
        by_entry[r.entry['id']].append(r)
    bv_entries = collections.defaultdict(set)
    for r in refs:
        bv_entries[r.bv].add(r.entry['id'])
    check_duration(by_entry, bv_entries)
    check_cross_date(refs)
    check_pub_other(ents, refs)
    shared = check_shared(refs)
    check_timeline(ents, refs)
    check_pd_vs_api(refs)
    check_dups(refs)
    return ents, refs, shared, by_entry

def write_csv(path, rows, fields):
    with open(path, 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        for r in rows:
            w.writerow(r)

def write_pilot(ents, refs, shared, by_entry):
    emap = {e['id']: e for e in ents}
    lines = ['# 试跑 pilot\n']
    ids = list(PILOT)
    sub = {}
    for i in list(ids):
        if i not in emap:
            day = i[:10]
            alt = sorted(x for x in emap if x.startswith(day))
            if alt:
                sub[i] = alt[0]; ids[ids.index(i)] = alt[0]
    for old, new in sub.items():
        lines.append(f'> 注：{old} 不存在，改用同日 {new}。\n')
    for i in ids:
        e = emap.get(i)
        if not e:
            lines.append(f'## {i}\n不存在，无同日条目。\n'); continue
        lines.append(f'## {i}  date={e.get("date")} time={e.get("time", "")} duration_min={e.get("duration_min")} 标题「{e.get("title")}」')
        for r in by_entry.get(i, []):
            C = r.cache if r.cache and 'error' not in r.cache else None
            ed = pdate(e.get('date'))
            lines.append(f'- 来源#{r.idx} {r.src["url"]} kind={r.src.get("kind")} label={r.src.get("label")} part_details={len(r.pd)}页')
            lines.append(f'  - 归属：{r.attr} → 页{fmt_pages(r.owned_known)}；页信息来自：{r.pinfo_src}')
            if C:
                pub = dt.datetime.fromtimestamp(C['pubdate'], BJ)
                td = extract_dates(C['title'], ed.year)
                lines.append(f'  - 标题提取日期：{[(str(a), b) for a, b, c in td]}')
                lines.append(f'  - 接口：标题「{C["title"]}」 pubdate={pub:%Y-%m-%d %H:%M}(北京) 共{len(r.pages)}页 总时长{hhmm(C["duration"])}')
            else:
                lines.append(f'  - 接口缓存：{"缺失(已跳过)" if r.cache is None else "接口无数据 code=" + str(r.cache.get("error"))}')
            ed = pdate(e.get('date'))
            shown = sorted(r.pages)[:12]
            for pg in shown:
                pi = r.pages[pg]
                ds = extract_dates(pi['name'], ed.year)
                dstr = ' '.join(f'{d}({l}{" "+t.strftime("%H:%M:%S") if t else ""})' for d, l, t in ds) or '无日期'
                mark = '*' if pg in r.owned_known else ' '
                lines.append(f'    {mark}P{pg} 「{pi["name"]}」 {hhmm(pi["dur"]) if pi["dur"] else "?"} 日期={dstr}')
            if len(r.pages) > len(shown):
                lines.append(f'    …另有{len(r.pages) - len(shown)}页未列')
            d = own_duration(r)
            if d and e.get('duration_min'):
                lines.append(f'  - 所属分P合计 {hhmm(d)}，对比 duration_min={e["duration_min"]} 偏差{(d / 60 - e["duration_min"]) / e["duration_min"] * 100:+.0f}%')
        hits = [x for x in ROWS if x['entry_id'] == i]
        sh = [x for x in shared if x['entry_id'] == i]
        lines.append('- 判定：' + ('无疑点（可评估的检查均通过）' if not hits and not sh else ''))
        for h in hits:
            lines.append(f'  - [{h["check"]}][{h["confidence"]}] 来源#{h["source_index"]} {h["bv"]}：{h["evidence"]} → {h["suggestion"]}')
        for h in sh:
            lines.append(f'  - [2共用投稿][{h["confidence"]}] {h["bv"]} {h["current_attribution"]}：{h["suggested"]}；偏差{h["duration_dev"]}')
        lines.append('')
    open(OUT + '/pilot.md', 'w', encoding='utf-8').write('\n'.join(lines))

def main():
    ents, refs, shared, by_entry = run()
    fields = ['check', 'entry_id', 'source_index', 'bv', 'confidence', '建议操作', 'evidence', 'suggestion']
    write_csv(OUT + '/candidates.csv', ROWS, fields)
    sf = ['bv', 'entry_id', 'source_index', 'entry_date', 'entry_time', 'duration_min', 'current_attribution', 'total_pages', 'suggested', 'duration_dev', 'hint', 'confidence', 'also_cited_by']
    write_csv(OUT + '/shared.csv', shared, sf)
    cnt = collections.Counter((r['check'], r['confidence']) for r in ROWS)
    sm = ['# 全量扫描 summary\n', f'条目 {STAT["entries"]}；A 站来源引用 {STAT["bili_refs"]} 处；涉及 AC {STAT["bv_total"]} 个',
          f'缓存覆盖：raw 目录文件 {STAT["raw_files_total"]}，其中被条目引用且接口有效 {STAT["bv_cached_ok"]}/{STAT["bv_total"]}（缺失 AC 的引用 {STAT["skipped_missing_bv_refs"]} 处已跳过缓存类检查）',
          f'分P信息来源：接口缓存 {STAT["refs_page_info_from_cache"]} 处、part_details 回退 {STAT["refs_page_info_from_pd"]} 处、无 {STAT["refs_no_page_info"]} 处',
          '\n## 命中数\n', '| 检查项 | 置信度 | 行数 |', '|---|---|---|']
    for (c, f), n in sorted(cnt.items()):
        sm.append(f'| {c} | {f} | {n} |')
    sm.append(f'| 2共用投稿(shared.csv) | 需人看 | {len(shared)} 行 / {STAT["shared_bv_groups"]} 个 AC |')
    sm.append('\n## 其他计数\n')
    for k, v in sorted(STAT.items()):
        sm.append(f'- {k}: {v}')
    open(OUT + '/summary.md', 'w', encoding='utf-8').write('\n'.join(sm) + '\n')
    write_pilot(ents, refs, shared, by_entry)
    print('\n'.join(sm))

if __name__ == '__main__':
    main()
