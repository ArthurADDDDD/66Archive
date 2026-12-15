"""只服务 dist/ 一个目录的本机静态服务器（给临时隧道用）。

    python3 tools/serve.py [端口，默认 5866]

- 只监听 127.0.0.1，外部只能经由隧道访问
- 不列目录，不跟随符号链接，拒绝点开头的隐藏文件
"""
import functools
import http.server
import os
import sys

# 默认只服务 demos/mosaic/dist；第二个参数可指定别的目录（例如站点静态构建 out/，用来预览站内 /mosaic/ 页面）
ROOT = os.path.realpath(sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist'))


class Handler(http.server.SimpleHTTPRequestHandler):
    def list_directory(self, path):
        self.send_error(404)
        return None

    def send_head(self):
        path = self.translate_path(self.path)
        real = os.path.realpath(path)
        parts = self.path.split('?', 1)[0].split('/')
        if not (real == ROOT or real.startswith(ROOT + os.sep)) or any(p.startswith('.') for p in parts if p):
            self.send_error(404)
            return None
        return super().send_head()

    def end_headers(self):
        p = self.path.split('?', 1)[0]
        if p == '/' or p.endswith(('.html', '.js', '.css', '.json')):
            self.send_header('Cache-Control', 'no-cache')
        else:
            self.send_header('Cache-Control', 'public, max-age=86400')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Robots-Tag', 'noindex, nofollow')
        super().end_headers()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5866
    if not os.path.isdir(ROOT):
        raise SystemExit('dist/ 不存在，先跑 tools/build.py')
    handler = functools.partial(Handler, directory=ROOT)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), handler)
    print(f'serving {ROOT} on http://127.0.0.1:{port}', flush=True)
    srv.serve_forever()


if __name__ == '__main__':
    main()
