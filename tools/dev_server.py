"""로컬 확인용 서버 (운영의 Nginx 역할을 흉내 냄)
  http://localhost:5500/admin/  → ../admin-web 폴더의 index.html, script.js, style.css
  http://localhost:5500/api/... → Express API(기본 http://127.0.0.1:4000)로 그대로 전달
실행: python tools/dev_server.py   (종료: Ctrl+C)
API 주소 변경: $env:ADMIN_API_ORIGIN="http://127.0.0.1:4000"; python tools/dev_server.py
"""
import http.server, os, pathlib, urllib.error, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent / "admin-web"
API = os.environ.get("ADMIN_API_ORIGIN", "http://127.0.0.1:4000").rstrip("/")
PREFIX = "/admin/"
PORT = 5500


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def translate_path(self, path):
        return super().translate_path("/" + path[len(PREFIX):] if path.startswith(PREFIX) else path)

    def do_GET(self):
        if self.path.startswith("/api/"):
            return self.proxy()
        if self.path in ("/", "/admin"):
            self.send_response(301); self.send_header("Location", PREFIX); self.end_headers(); return
        if not self.path.startswith(PREFIX):
            return self.send_error(404)
        super().do_GET()

    def do_POST(self): self.proxy()
    def do_PATCH(self): self.proxy()
    def do_PUT(self): self.proxy()
    def do_DELETE(self): self.proxy()

    def proxy(self):
        if not self.path.startswith("/api/"):
            return self.send_error(404)
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length) if length else None
        headers = {k: v for k, v in self.headers.items() if k.lower() in ("content-type", "authorization")}
        req = urllib.request.Request(API + self.path, data=body, headers=headers, method=self.command)
        try:
            resp = urllib.request.urlopen(req, timeout=30)
        except urllib.error.HTTPError as err:
            resp = err
        except urllib.error.URLError:
            return self.send_error(502, "Bad Gateway", f"API 서버({API})가 실행 중인지 확인하세요")
        data = resp.read()
        self.send_response(resp.status)
        self.send_header("Content-Type", resp.headers.get("Content-Type", "application/json"))
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    print(f"관리자 웹: http://localhost:{PORT}{PREFIX}  (API → {API})")
    http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
