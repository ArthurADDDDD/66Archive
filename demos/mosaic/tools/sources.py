"""收集马赛克要用的图片：画廊照片 + 档案条目封面。

每张图一条记录：key、kind、id、date、type（条目的 live / video，照片没有）、title、link，以及 local（仓库内文件）或 remote（要下载的地址）。
同一张封面被多条条目共用时只保留日期最早的一条。
"""
import glob
import hashlib
import os
import yaml

SITE = 'https://nvliu.wiki'


def repo_root():
    here = os.path.dirname(os.path.abspath(__file__))
    return os.path.abspath(os.path.join(here, '..', '..', '..'))


def remote_fetch_url(url):
    if url.startswith('//'):
        url = 'https:' + url
    url = url.replace('http://', 'https://', 1)
    host = url.split('/')[2]
    if host.endswith('hdslb.com') and '@' not in url:
        return url + '@480w.webp'
    return url


def collect():
    root = repo_root()
    items = []
    seen = set()

    photos = yaml.safe_load(open(os.path.join(root, 'data/reports/gallery-photos.yaml'), encoding='utf-8'))['photos']
    for p in photos:
        if p.get('hidden'):
            continue
        path = os.path.join(root, 'public', p['src'].lstrip('/'))
        if not os.path.exists(path):
            continue
        date = p.get('date') or (f"{p['year']}" if p.get('year') else '')
        items.append({
            'key': 'g:' + p['id'], 'kind': 'photo', 'id': p['id'], 'date': str(date or ''),
            'title': p.get('title') or '', 'link': f"{SITE}/gallery/?photo={p['id']}", 'local': path,
        })

    entries = []
    for f in sorted(glob.glob(os.path.join(root, 'data/entries/*.yaml'))):
        d = yaml.safe_load(open(f, encoding='utf-8'))
        es = d.get('entries') if isinstance(d, dict) else d
        for e in es or []:
            if e.get('cover'):
                entries.append(e)
    entries.sort(key=lambda e: (str(e['date']), e['id']))
    for e in entries:
        c = str(e['cover']).strip()
        norm = c.split('@')[0].replace('http://', 'https://')
        if norm in seen:
            continue
        seen.add(norm)
        it = {'key': 'e:' + e['id'], 'kind': 'entry', 'id': e['id'], 'date': str(e['date']),
              'type': e.get('type') or '', 'title': e.get('title') or '', 'link': f"{SITE}/e/{e['id']}/"}
        if c.startswith('/'):
            path = os.path.join(root, 'public', c.lstrip('/'))
            if not os.path.exists(path):
                continue
            it['local'] = path
        else:
            it['remote'] = remote_fetch_url(c)
            it['cache_name'] = hashlib.sha1(it['remote'].encode()).hexdigest()[:16]
        items.append(it)
    return items
