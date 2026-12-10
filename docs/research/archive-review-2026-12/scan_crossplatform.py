#!/usr/bin/env python3 -I
"""跨平台来源核对（只读，不联网）。

同一条目挂了 >=2 个平台的来源时：
  X1 各来源自带直播日互相比对、与条目 date 比对；
  X2 各平台（所挂分P）时长互相比对。
斗鱼 start_time 为权威（北京时间，凌晨 6 点前算前一天）；B 站/A 站取（所挂）分P名或标题里的日期；
优酷取标题日期。缓存路径全部由命令行传入，不读任何账号凭据。

用法：
  python3 -I scan_crossplatform.py --repo <仓库根> --bili <bili/raw> --acfun <acfun/raw> \
      --douyu <douyu 目录(含 list/ one/)> --youku <youku/raw> --reports <archive-review-2026-12 目录> --out <输出目录>
"""
import sys, os, re, csv, glob, json, argparse, datetime as dt, collections
import yaml

ap = argparse.ArgumentParser()
for k in ('repo', 'bili', 'acfun', 'douyu', 'youku', 'reports', 'out'):
    ap.add_argument('--' + k, required=True)
A = ap.parse_args()
BJ = dt.timezone(dt.timedelta(hours=8))
BV_RE = re.compile(r'BV[0-9A-Za-z]{10}')
AC_RE = re.compile(r'acfun\.cn/v/(ac\d+)')
DY_RE = re.compile(r'v\.douyu\.com/show/([0-9A-Za-z]+)')
YK_RE = re.compile(r'youku\.com/v_show/id_([^.?&/]+(?:==)?)')

# ---------------- 日期提取（同前几轮）----------------
FULL_RE = re.compile(r'(?<!\d)((?:19|20)\d{2})\s*[-_./年]\s*(\d{1,2})\s*[-_./月]\s*(\d{1,2})(?!\d)(?:\s*[日T_ ]\s*(\d{1,2})[_:.时](\d{2})(?:[_:.分](\d{2}))?)?')
COMPACT_RE = re.compile(r'(?<!\d)((?:19|20)\d{2})(\d{2})(\d{2})(?!\d)(?:[_T ]?(\d{2})(\d{2})(\d{2})?)?')
SIX_RE = re.compile(r'(?<!\d)(2[0-7])(\d{2})(\d{2})(?!\d)')
WEAK_RE = re.compile(r'(?<![\d.:A-Za-z一-鿿])(\d{1,2})\s*[.\-月/]\s*(\d{1,2})\s*日?(?![\d:.版代期集话季号级章部])')

def mkdate(y, m, d):
    try:
        return dt.date(int(y), int(m), int(d))
    except Exception:
        return None

def nearest_year(m, d, ref):
    best = None
    for y in (ref.year - 1, ref.year, ref.year + 1):
        c = mkdate(y, m, d)
        if c and (best is None or abs((c - ref).days) < abs((best - ref).days)):
            best = c
    return best

def extract_dates(text, ref):
    """-> [(直播日, level)]，level: rec(带时间戳，<6点算前一天) / full / weak"""
    out = []
    if not text:
        return out
    used = []
    for rx in (FULL_RE, COMPACT_RE):
        for m in rx.finditer(text):
            if any(a <= m.start() < b for a, b in used):
                continue
            d = mkdate(m.group(1), m.group(2), m.group(3))
            if not d:
                continue
            used.append(m.span())
            lvl = 'full'
            if m.group(4) is not None and m.group(5) is not None and int(m.group(4)) < 24 and int(m.group(5)) < 60:
                lvl = 'rec'
                if int(m.group(4)) < 6:
                    d = d - dt.timedelta(days=1)
            out.append((d, lvl))
    if not out:
        for m in SIX_RE.finditer(text):
            d = mkdate(2000 + int(m.group(1)), m.group(2), m.group(3))
            if d:
                out.append((d, 'full'))
    if not out and ref:
        for m in WEAK_RE.finditer(text):
            mo, da = int(m.group(1)), int(m.group(2))
            if 1 <= mo <= 12 and 1 <= da <= 31:
                d = nearest_year(mo, da, ref)
                if d:
                    out.append((d, 'weak'))
    return out

def pdate(s):
    try:
        return dt.date.fromisoformat(str(s)[:10])
    except Exception:
        return None

def liveday(ts):
    t = dt.datetime.fromtimestamp(ts, BJ)
    d = t.date()
    return (d - dt.timedelta(days=1)) if t.hour < 6 else d

def fm(sec):
    sec = int(sec)
    return f'{sec // 3600}:{sec % 3600 // 60:02d}:{sec % 60:02d}'

def mins(sec):
    return round(sec / 60)

# ---------------- 缓存读取 ----------------
def jload(p):
    try:
        return json.load(open(p, encoding='utf-8'))
    except Exception:
        return None

def bili_cache(bv):
    j = jload(f'{A.bili}/{bv}.json')
    if not j or j.get('code') != 0 or not j.get('data'):
        return None
    d = j['data']
    return {'title': d.get('title') or '', 'pages': {p['page']: {'name': p.get('part') or '', 'dur': p.get('duration') or 0} for p in (d.get('pages') or [])}}

def acfun_cache(ac):
    j = jload(f'{A.acfun}/{ac}.json')
    if not j or not j.get('ok'):
        return None
    return {'title': j.get('title') or '', 'pages': {k + 1: {'name': v.get('title') or '', 'dur': round((v.get('dur') or 0) / 1000)} for k, v in enumerate(j.get('videoList') or [])}}

def youku_cache(vid):
    p = f'{A.youku}/{vid}.html'
    if not os.path.exists(p):
        return None
    h = open(p, encoding='utf-8', errors='replace').read()
    if re.search(r'window\.__INITIAL_DATA__\s*=\s*\{\s*\}\s*;', h):
        return None
    m = re.search(r'window\.__PAGE_CONF__\s*=\s*(\{.*?\});\s*\n\s*window\.__ENV__', h, re.S)
    if not m:
        return None
    try:
        j = json.loads(m.group(1))
        return {'title': j.get('title') or '', 'dur': float(j.get('seconds') or 0)}
    except Exception:
        return None

# 斗鱼：list/*.json（场次列表）+ one/*.json（单页）
DY_HASH = {}   # hash -> {show_id,start,dur,title}
DY_SHOW_TOTAL = {}
def dur_hms(x):
    p = [int(a) for a in x.split(':')]
    return p[0] * 3600 + p[1] * 60 + p[2] if len(p) == 3 else p[0] * 60 + p[1]
for f in glob.glob(A.douyu + '/list/*.json'):
    j = jload(f)
    for s in ((j or {}).get('data') or {}).get('list') or []:
        DY_SHOW_TOTAL[s['show_id']] = dur_hms(s['replay_duration'])
        for v in s.get('video_list') or []:
            DY_HASH[v['hash_id']] = {'show': s['show_id'], 'start': v.get('start_time') or 0, 'dur': dur_hms(v['video_str_duration']), 'title': v.get('title') or ''}
for f in glob.glob(A.douyu + '/one/*.json'):
    o = jload(f)
    if o and o.get('ok'):
        DY_HASH[o['hash']] = {'show': o['show_id'], 'start': o.get('start_time') or 0, 'dur': round(o['duration']), 'title': o.get('title') or ''}

# ---------------- 载入条目 ----------------
ents = []
for f in sorted(glob.glob(A.repo + '/data/entries/*.yaml')):
    ents += yaml.safe_load(open(f, encoding='utf-8')) or []
ENT = {e['id']: e for e in ents}
BY_DATE = collections.defaultdict(list)
for e in ents:
    BY_DATE[str(e['date'])].append(e['id'])

def plat_of(u):
    if BV_RE.search(u) and 'bilibili' in u:
        return 'B站'
    if AC_RE.search(u):
        return 'A站'
    if DY_RE.search(u):
        return '斗鱼'
    if YK_RE.search(u):
        return '优酷'
    return None

# 容器被几个条目引用（判断未归属的整 BV 时长可信度）
CONT_USERS = collections.defaultdict(set)
for e in ents:
    for s in e.get('sources') or []:
        pl = plat_of(s['url'])
        if pl in ('B站', 'A站'):
            cid = (BV_RE.search(s['url']) or AC_RE.search(s['url']))
            CONT_USERS[cid.group(1) if pl == 'A站' else cid.group()].add(e['id'])

def label_pages(label):
    if not label:
        return None
    pages = set(); found = False
    for m in re.finditer(r'P\s*(\d+)\s*[–—\-~～至到]+\s*P?\s*(\d+)', label):
        a, b = int(m.group(1)), int(m.group(2))
        if a <= b:
            pages.update(range(a, b + 1)); found = True
    rest = re.sub(r'P\s*\d+\s*[–—\-~～至到]+\s*P?\s*\d+', '', label)
    for m in re.finditer(r'P\s*(\d+)', rest):
        pages.add(int(m.group(1))); found = True
    return pages if found else None

# 独立来源分组：女流录像小屋在 B 站、A 站同批双发（accounts.yaml 已注明），算同一来源
SAME_UPLOADER = {'bili-fan-record-house': 'record-house', 'acfun-fan-record-house': 'record-house'}
def ugroup(pl, s):
    a = s.get('account')
    if a:
        return SAME_UPLOADER.get(a, a)
    return pl + '-无账号'

# ---------------- 逐条目收集各平台证据 ----------------
class Plat:
    def __init__(s):
        s.dates = []        # (date, level, 依据文字)
        s.dur = 0           # 秒
        s.dur_ok = False
        s.partial = False   # 时长只是下限（斗鱼只挂了部分分段、或整容器被多条目共用）
        s.explained = False # 来源带 label / part_details / note，对时长有附注
        s.n = 0
        s.ids = []
        s.cont = {}   # 容器 -> 时长（同一平台多个容器可能是分段，也可能是不同版本）
        s.groups = collections.Counter()   # 上传者分组（同一搬运者双发 B/A 站只算一个独立来源）

def collect(e):
    ed = pdate(e['date'])
    P = collections.OrderedDict()
    seen_pages = collections.defaultdict(set)  # 容器 -> 已计页
    dy_shows = collections.defaultdict(set)
    for s in e.get('sources') or []:
        if s.get('status') != 'alive' or s.get('kind') == 'clip':
            continue
        u = s['url']
        pl = plat_of(u)
        if not pl:
            continue
        pp = P.setdefault(pl, Plat())
        pp.n += 1
        pp.groups[ugroup(pl, s)] += 1
        if s.get('label') or s.get('part_details') or s.get('note'):
            pp.explained = True
        if pl in ('B站', 'A站'):
            if pl == 'B站':
                cid = BV_RE.search(u).group(); c = bili_cache(cid)
            else:
                cid = AC_RE.search(u).group(1); c = acfun_cache(cid)
            pp.ids.append(cid)
            if not c:
                continue
            pm = re.search(r'[?&]p=(\d+)', u)
            lp = label_pages(s.get('label'))
            pd = s.get('part_details') or []
            if pm:
                owned = {int(pm.group(1))}; attr = True
            elif lp:
                owned = lp; attr = True
            elif pd:
                owned = {p['page'] for p in pd}; attr = True
            else:
                owned = set(c['pages']); attr = False
            owned = {p for p in owned if p in c['pages']}
            # 日期：先看所挂分P名，没有再看标题
            ds = []
            for p in sorted(owned):
                for d, lv in extract_dates(c['pages'][p]['name'], ed):
                    ds.append((d, lv, f'{cid}分P{p}「{c["pages"][p]["name"]}」'))
            if not ds:
                for d, lv in extract_dates(c['title'], ed):
                    ds.append((d, lv, f'{cid}标题「{c["title"]}」'))
            pp.dates.append(ds)
            new = owned - seen_pages[cid]
            seen_pages[cid] |= owned
            # 弹幕版分P与普通版是同一场的重复，不重复计时长
            # （仅当弹幕分P合计与非弹幕分P合计相近时才认作同场重复，否则整个容器本身就是弹幕版，全部计入）
            dm = {p for p in new if '弹幕' in c['pages'][p]['name']}
            nodm = new - dm
            sd, sn = sum(c['pages'][p]['dur'] for p in dm), sum(c['pages'][p]['dur'] for p in nodm)
            use = nodm if (dm and nodm and sn and 0.75 <= sd / sn <= 1.33) else new
            cd = sum(c['pages'][p]['dur'] for p in use)
            pp.dur += cd
            pp.cont[cid] = pp.cont.get(cid, 0) + cd
            if pl == 'B站' and not attr and len(CONT_USERS[cid]) > 1:
                pp.partial = True   # 整个 BV 被多条目共用且未标归属：时长只是上界，不当下限也不当整场
                pp.explained = True
            else:
                pp.dur_ok = True
        elif pl == '斗鱼':
            h = DY_RE.search(u).group(1)
            pp.ids.append(h)
            i = DY_HASH.get(h)
            if not i:
                continue
            ds = []
            if i['start']:
                ds.append((liveday(i['start']), 'auth', f'斗鱼{h} start_time={dt.datetime.fromtimestamp(i["start"], BJ):%Y-%m-%d %H:%M}'))
            else:
                for d, lv in extract_dates(i['title'], ed):
                    ds.append((d, lv, f'斗鱼{h}标题「{i["title"]}」'))
            pp.dates.append(ds)
            if (h not in seen_pages['dy']):
                seen_pages['dy'].add(h)
                pp.dur += i['dur']; pp.dur_ok = True; pp.cont[h] = i['dur']
            dy_shows[i['show']].add(h)
        elif pl == '优酷':
            vid = YK_RE.search(u).group(1)
            pp.ids.append(vid)
            c = youku_cache(vid)
            if not c:
                continue
            pp.dates.append([(d, lv, f'优酷{vid}标题「{c["title"]}」') for d, lv in extract_dates(c['title'], ed)])
            if vid not in seen_pages['yk']:
                seen_pages['yk'].add(vid)
                pp.dur += c['dur']; pp.dur_ok = True; pp.cont[vid] = c['dur']
    # 斗鱼挂的分段少于整场 -> 下限
    if '斗鱼' in P:
        tot = sum(DY_SHOW_TOTAL.get(sid, 0) for sid in dy_shows)
        if tot and P['斗鱼'].dur < tot - 300:
            P['斗鱼'].partial = True
    # 平台级日期：容器之间取多数
    for pl, pp in P.items():
        flat = []
        for ds in pp.dates:
            ds2 = collections.OrderedDict()
            for d, lv, w in ds:
                ds2.setdefault(d, (d, lv, w))
            flat += list(ds2.values()) if len(ds2) == 1 else []   # 一个容器内出现多个不同日期 -> 视为多日，不作证据
        pp.vote = None
        if flat:
            cnt = collections.Counter(d for d, _, _ in flat)
            top, n = cnt.most_common(1)[0]
            if n * 10 >= len(flat) * 6:
                best = [x for x in flat if x[0] == top]
                order = {'auth': 0, 'rec': 1, 'full': 2, 'weak': 3}
                pp.vote = sorted(best, key=lambda x: order[x[1]])[0]
            pp.n_dates = len(cnt)
    return P

# ---------------- 已报条目 ----------------
REPORTED = {}
for d in glob.glob(A.reports + '/verification*/review.csv'):
    tag = os.path.basename(os.path.dirname(d))
    with open(d, encoding='utf-8-sig') as fh:
        rd = csv.reader(fh)
        hdr = next(rd)
        ci = next((i for i, h in enumerate(hdr) if '检查项' in h), 2)
        for r in rd:
            if len(r) <= ci or r[ci].startswith('4') or '补挂' in r[ci]:
                continue   # 「列表有而档案没挂」类不算日期/时长问题
            REPORTED.setdefault(r[0], set()).add(tag.replace('verification-', '').replace('verification', 'B站'))

# ---------------- 比对 ----------------
ROWS = []
STAT = collections.Counter()
def add(eid, src, chk, disp, conf, why):
    ROWS.append((eid, src, chk, disp, conf, why))

LVL = {'auth': '斗鱼start_time', 'rec': '录播时间戳', 'full': '完整日期', 'weak': '无年份月日'}
STRONG = ('auth', 'rec', 'full')
NOTE_WORDS = re.compile(r'笔误|定日|一手确认|画面|转写|task-\d+|核查|校正|已核|跨零点|合并|同一场')

def other_entries(d, eid):
    return [x for x in BY_DATE.get(str(d), []) if x != eid]

def same_broadcast(e, o, top, own_groups):
    """o 是 top 日的另一个条目：同游戏/同标题、时长相近，且 o 自己有与 e 的来源不同源的证据指向 top。"""
    ge, go = set(e.get('games') or []), set(o.get('games') or [])
    if not ((ge & go) or (e.get('title') and e.get('title') == o.get('title'))):
        return None
    de, do = e.get('duration_min') or 0, o.get('duration_min') or 0
    if not de or not do or abs(de - do) > max(15, 0.1 * max(de, do)):
        return None
    Po = collect(o)
    for pl, pp in Po.items():
        v = pp.vote
        g = pp.groups.most_common(1)[0][0] if pp.groups else None
        if v and v[0] == top and v[1] in STRONG and g not in own_groups:
            return f'{o["id"]}（{do}分，同游戏，其{pl}来源{v[2]}独立指向{top}）'
    return None

def hit_note(e):
    t = [e.get('note') or ''] + [s.get('note') or '' for s in e.get('sources') or []]
    t = ' '.join(t)
    m = NOTE_WORDS.search(t)
    return m.group() if m else None

def main():
    for e in ents:
        P = collect(e)
        if len(P) < 2:
            continue
        STAT['multi_platform_entries'] += 1
        ed = pdate(e['date'])
        eid = e['id']
        reported = REPORTED.get(eid)
        pre = '已报' if reported else None
        # X1 日期
        votes = {pl: pp.vote for pl, pp in P.items() if pp.vote}
        if len(votes) >= 2:
            STAT['date_comparable'] += 1
            cnt = collections.Counter(v[0] for v in votes.values())
            top, n = cnt.most_common(1)[0]
            alld = set(cnt)
            desc = '；'.join(f'{pl}:{v[0]}({LVL[v[1]]}, {v[2]})' for pl, v in votes.items())
            if len(alld) == 1 and top == ed:
                STAT['date_consistent'] += 1
            else:
                nte = hit_note(e)
                tail = f'条目date={ed}。' + (f'条目附注含「{nte}」，可能已人工定日。' if nte else '')
                def finish(disp, conf, why, chk='X1跨平台日期'):
                    if pre:
                        add(eid, ','.join(sorted(votes)), chk, '已报', '-', f'已在{"/".join(sorted(reported))}轮清单出现；本轮跨平台所见：{why}')
                        STAT['已报'] += 1
                    else:
                        add(eid, ','.join(sorted(votes)), chk, disp, conf, why)
                        STAT[f'X1_{disp}_{conf}'] += 1
                agree = [pl for pl, v in votes.items() if v[0] == top]
                strong_agree = [pl for pl in agree if votes[pl][1] in STRONG]
                def ngroups(pls):
                    return len({P[x].groups.most_common(1)[0][0] for x in pls if P[x].groups})
                if n >= 2 and top != ed:
                    # >=2 平台互相印证的日期 != 条目日期
                    oth = other_entries(top, eid)
                    sug = f'；{top}已有条目{"、".join(oth)}（可能是挂错条目）' if oth else f'；{top}无其它条目'
                    own_groups = {P[x].groups.most_common(1)[0][0] for x in agree if P[x].groups}
                    dup = next((m for m in (same_broadcast(e, ENT[o], top, own_groups) for o in oth) if m), None)
                    if dup and not nte and len(strong_agree) >= 2:
                        finish('改挂', '确定', f'{"/".join(agree)}（同一搬运者双发）均指向{top}，与条目日期{ed}不符；{top}的条目{dup}与本条同一场（疑重复条目或本条来源挂错，宜合并/改挂到该条）。{desc}')
                    elif len(strong_agree) >= 2 and ngroups(strong_agree) >= 2 and not nte:
                        finish('改日期' if not oth else '改挂', '确定', f'{"/".join(agree)}均指向{top}，与条目日期{ed}不符。{desc}{sug}')
                    else:
                        finish('需人看', '可能', f'{"/".join(agree)}均指向{top}，但{"证据含弱信号" if len(strong_agree) < 2 else ("这些来源是同一搬运者双发、不算独立来源" if ngroups(strong_agree) < 2 else "条目附注疑有人工定日")}。{tail}{desc}{sug}')
                elif n >= 2 and top == ed:
                    # 多数与条目一致，少数派 outlier
                    outl = [pl for pl in votes if votes[pl][0] != top]
                    for pl in outl:
                        v = votes[pl]
                        d2 = v[0]
                        gap = (d2 - ed).days
                        ofull = [x for x in votes if x != pl]
                        oth = other_entries(d2, eid)
                        # 时长是否也对不上
                        pp = P[pl]; others = [P[x] for x in ofull if P[x].dur_ok and not P[x].partial]
                        durnote = ''
                        mism = False
                        if pp.dur_ok and others:
                            ref = max(o.dur for o in others)
                            if pp.dur and ref and not pp.partial and (pp.dur < ref * 0.6 or pp.dur > ref * 1.6):
                                mism = True
                            durnote = f'；{pl}合计{mins(pp.dur)}分 vs 其它平台{mins(ref)}分'
                        if pl == '斗鱼':
                            finish('需人看', '可能', f'斗鱼 start_time（权威）为{d2}，而其它平台{"/".join(ofull)}与条目均为{ed}（差{gap:+d}天）{durnote}；{desc}')
                        elif mism and v[1] in STRONG and ngroups(ofull) >= 2:
                            finish('改挂', '确定', f'{pl}日期{d2}（{LVL[v[1]]}）与条目{ed}不符，另{len(ofull)}个平台（{ngroups(ofull)}个独立来源）都与条目一致，且时长也对不上{durnote}；{desc}'
                                   + (f'；{d2}已有条目{"、".join(oth)}' if oth else ''))
                        elif mism:
                            finish('需人看', '可能', f'{pl}日期{d2}与条目{ed}不符，且时长对不上{durnote}；{tail}{desc}')
                        else:
                            finish('误报无需改', '可能', f'{pl}日期{d2}（{LVL[v[1]]}）与条目{ed}差{gap:+d}天，但其它平台{"/".join(ofull)}与条目一致，时长相符，属上传者转述笔误；{desc}')
                else:
                    finish('需人看', '待核', f'各平台日期互不一致、无多数。{tail}{desc}')
        # X2 时长
        comp = {pl: pp for pl, pp in P.items() if pp.dur_ok and pp.dur > 0}
        if len(comp) >= 2:
            STAT['dur_comparable'] += 1
            bad = []
            pls = list(comp)
            for i in range(len(pls)):
                for j in range(i + 1, len(pls)):
                    a, b = comp[pls[i]], comp[pls[j]]
                    lo, hi = (a, b) if a.dur <= b.dur else (b, a)
                    lon, hin = (pls[i], pls[j]) if a.dur <= b.dur else (pls[j], pls[i])
                    # 下限（partial）源不能小于对方不算错；只在 partial 源反而超过对方时才算
                    if hi.partial and not lo.partial:
                        if hi.dur > lo.dur * 1.3 + 600 and hin != '斗鱼':
                            pass
                        elif hi.dur > lo.dur * 1.3 + 600:
                            bad.append((lon, hin, lo, hi))
                        continue
                    if lo.partial:
                        continue
                    # 同一平台挂了多个容器时，既可能是分段（求和）也可能是不同版本（取最大），取最接近对方的口径
                    ca = {a.dur} | ({max(a.cont.values())} if len(a.cont) > 1 else set())
                    cb = {b.dur} | ({max(b.cont.values())} if len(b.cont) > 1 else set())
                    if all(min(x, y) < max(x, y) * 0.5 and max(x, y) - min(x, y) >= 3600 for x in ca for y in cb):
                        bad.append((lon, hin, lo, hi))
            if bad:
                lon, hin, lo, hi = bad[0]
                explained = lo.explained or hi.explained
                dd = '；'.join(f'{pl}{mins(pp.dur)}分{"(下限)" if pp.partial else ""}' for pl, pp in comp.items())
                why = f'条目时长{e.get("duration_min")}分；各平台合计 {dd}；{lon}只有{hin}的{lo.dur / hi.dur:.0%}'
                if explained:
                    why += '；来源带 label/part_details/附注，可能已解释差异'
                if pre:
                    add(eid, ','.join(comp), 'X2跨平台时长', '已报', '-', f'已在{"/".join(sorted(reported))}轮清单出现；{why}')
                    STAT['已报'] += 1
                else:
                    disp = '误报无需改' if explained else '需人看'
                    add(eid, ','.join(comp), 'X2跨平台时长', disp, '可能' if explained else '待核', why)
                    STAT[f'X2_{disp}'] += 1
            else:
                STAT['dur_consistent'] += 1

main()

os.makedirs(A.out, exist_ok=True)
with open(A.out + '/review.csv', 'w', encoding='utf-8-sig', newline='') as fh:
    w = csv.writer(fh)
    w.writerow(['entry_id', 'source_or_hash', '检查项', '最终处置', '置信度', '依据摘要'])
    for r in sorted(ROWS, key=lambda r: (r[3] != '改挂' and r[3] != '改日期', r[4] != '确定', r[0], r[2])):
        w.writerow(r)
json.dump(STAT, open(A.out + '/stats.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps(STAT, ensure_ascii=False, indent=1))
print(len(ROWS), 'rows')
