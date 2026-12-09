"""比对两次静态构建产物（去掉构建哈希/BUILD_ID 后）。
用法: python3 -I outdiff.py <out_a> <out_b>
- 非 _next 文件：按路径一一比对规范化内容
- _next/static 文件：路径里的哈希去掉后可能重名，按「规范化内容的 sha256」做多重集比对
"""
import hashlib, os, re, sys, collections

TEXT_EXT = {'.html', '.js', '.json', '.css', '.txt', '.xml', '.webmanifest', '.svg', '.map', '.rsc'}
HASH_RE = re.compile(rb'(?<=[-._/])[0-9a-f]{16,20}(?=\.(?:js|css|woff2?|json))')
CHUNKREF_RE = re.compile(rb'static/chunks/[A-Za-z0-9_\-/\.\[\]%]+?\.(?:js|css)')


def build_id(root):
    p = os.path.join(root, '_next', 'static')
    ids = [d for d in os.listdir(p) if d not in ('chunks', 'css', 'media') and os.path.isdir(os.path.join(p, d))]
    return ids[0].encode() if ids else b'@@none@@'


def norm(data, bid):
    for v in (bid, bid.replace(b'-', b'_')):
        data = data.replace(v, b'BUILDID')
    data = CHUNKREF_RE.sub(b'static/chunks/CHUNK', data)
    data = HASH_RE.sub(b'HASH', data)
    return data


def walk(root):
    bid = build_id(root)
    plain, nxt = {}, collections.Counter()
    nxt_names = collections.defaultdict(list)
    for d, _, fs in os.walk(root):
        for f in fs:
            full = os.path.join(d, f)
            rel = os.path.relpath(full, root)
            raw = open(full, 'rb').read()
            ext = os.path.splitext(f)[1]
            data = norm(raw, bid) if (ext in TEXT_EXT or not ext) else raw
            h = hashlib.sha256(data).hexdigest()
            if rel.startswith('_next' + os.sep):
                nxt[h] += 1
                nxt_names[h].append(rel)
            else:
                plain[rel.replace(bid.decode(), 'BUILDID')] = (h, full)
    return plain, nxt, nxt_names


a, b = sys.argv[1], sys.argv[2]
pa, na, nna = walk(a)
pb, nb, nnb = walk(b)
only_a = sorted(set(pa) - set(pb))
only_b = sorted(set(pb) - set(pa))
changed = sorted(k for k in set(pa) & set(pb) if pa[k][0] != pb[k][0])
print(f'plain files: {len(pa)} vs {len(pb)}; only_a={len(only_a)} only_b={len(only_b)} changed={len(changed)}')
for k in only_a[:20]: print('  ONLY_A', k)
for k in only_b[:20]: print('  ONLY_B', k)
for k in changed[:40]: print('  CHANGED', k)
da = na - nb
db = nb - na
print(f'_next files: {sum(na.values())} vs {sum(nb.values())}; content-multiset diff a-b={sum(da.values())} b-a={sum(db.values())}')
for h in list(da)[:20]: print('  NEXT_ONLY_A', nna[h][:2])
for h in list(db)[:20]: print('  NEXT_ONLY_B', nnb[h][:2])
ok = not (only_a or only_b or changed or da or db)
print('IDENTICAL' if ok else 'DIFFERENT')
sys.exit(0 if ok else 1)
