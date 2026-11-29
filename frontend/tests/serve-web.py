"""Local-only production Expo SPA preview. No browser launch, no access logs."""
import argparse
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'tools'))
from preview_assets import PreviewStaticHandler
from urllib.parse import urlparse
p=argparse.ArgumentParser();p.add_argument('--directory',required=True);p.add_argument('--port',type=int,default=8081);args=p.parse_args()
root=Path(args.directory).resolve()
if not (root/'index.html').is_file():raise SystemExit('Production export not found')
class Handler(PreviewStaticHandler):
    def __init__(self,*a,**kw):super().__init__(*a,directory=str(root),**kw)
    def log_message(self,*a):pass
    def do_GET(self):
        if not Path(self.translate_path(self.path)).is_file() and not Path(urlparse(self.path).path).suffix:self.path='/index.html'
        super().do_GET()
print('Local production preview on loopback; browser not opened.',flush=True)
ThreadingHTTPServer(('127.0.0.1',args.port),Handler).serve_forever()
