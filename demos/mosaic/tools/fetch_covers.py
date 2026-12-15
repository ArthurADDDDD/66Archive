"""把远程封面下载到本地缓存（只需跑一次，已下载的跳过）。

用法：python3 tools/fetch_covers.py [--cache .cache/covers] [--workers 3]
走 curl --noproxy，避免本机代理打断 Python 的 TLS。
"""
import argparse
import json
import os
import random
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor

from sources import collect

UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36'


def fetch(it, cache):
    out = os.path.join(cache, it['cache_name'])
    if os.path.exists(out) and os.path.getsize(out) > 500:
        return it['key'], 'cached'
    time.sleep(random.uniform(0.2, 0.6))
    tmp = out + '.part'
    r = subprocess.run(['curl', '--noproxy', '*', '-sSL', '--max-time', '25', '-A', UA,
                        '-o', tmp, '-w', '%{http_code}', it['remote']], capture_output=True, text=True)
    code = r.stdout.strip()
    if code == '200' and os.path.exists(tmp) and os.path.getsize(tmp) > 500:
        os.replace(tmp, out)
        return it['key'], 'ok'
    if os.path.exists(tmp):
        os.remove(tmp)
    return it['key'], f'fail {code} {r.stderr.strip()[:80]}'


def main():
    ap = argparse.ArgumentParser()
    here = os.path.dirname(os.path.abspath(__file__))
    ap.add_argument('--cache', default=os.path.join(here, '..', '.cache', 'covers'))
    ap.add_argument('--workers', type=int, default=3)
    a = ap.parse_args()
    os.makedirs(a.cache, exist_ok=True)
    todo = [it for it in collect() if 'remote' in it]
    print('remote covers:', len(todo), flush=True)
    stats = {}
    fails = []
    with ThreadPoolExecutor(a.workers) as ex:
        for n, (key, st) in enumerate(ex.map(lambda it: fetch(it, a.cache), todo), 1):
            stats[st.split()[0]] = stats.get(st.split()[0], 0) + 1
            if st.startswith('fail'):
                fails.append((key, st))
                if sum(1 for _ in fails[-20:] if True) >= 20 and all(f[1].split()[1] in ('403', '412') for f in fails[-20:]):
                    print('连续 20 个 403/412，停止', flush=True)
                    break
            if n % 200 == 0:
                print(n, stats, flush=True)
    json.dump(fails, open(os.path.join(a.cache, '_fails.json'), 'w'), ensure_ascii=False, indent=1)
    print('done', stats, flush=True)


if __name__ == '__main__':
    main()
