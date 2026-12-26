# recursion-fixture-server.py: a local dev helper for recording RECURSION save fixtures (a copy of
# ascend-fixture-server.py pointed at RECURSION's folder). Serves site/ like a normal static server, and
# also accepts PUT /__fixture/<name>, writing ONLY into site/js/recursion/test/fixtures/. Existing
# fixtures are never overwritten (manifest.json excepted).
#
#   python tools/recursion-fixture-server.py site 8761
#   then open http://127.0.0.1:8761/lab.html and run the snippet in docs/recursion/RECURSION-PLAN.md.
#
# Use a port you haven't used in this browser before: it gives a fresh origin with no cached modules.
# Never deploy this; it isn't under site/.
import http.server, os, re, sys, functools

SITE = sys.argv[1]
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8761
OUT = os.path.join(SITE, 'js', 'recursion', 'test', 'fixtures')

class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def do_PUT(self):
        m = re.fullmatch(r'/__fixture/([A-Za-z0-9._-]+)', self.path)
        if not m:
            self.send_error(403); return
        path = os.path.join(OUT, m.group(1))
        if os.path.exists(path) and m.group(1) != 'manifest.json':
            self.send_error(409, 'fixture exists; fixtures are never overwritten'); return
        data = self.rfile.read(int(self.headers['Content-Length']))
        with open(path, 'wb') as f:
            f.write(data)
        self.send_response(201); self.end_headers()

print(f'serving {SITE} on http://127.0.0.1:{PORT} (fixtures -> {OUT})')
http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Handler, directory=SITE)).serve_forever()
