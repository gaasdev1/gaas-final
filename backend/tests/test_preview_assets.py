import gzip,http.client,sys,tempfile,threading,unittest
from pathlib import Path
from http.server import ThreadingHTTPServer
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'tools'))
from preview_assets import PreviewStaticHandler,accepts_gzip,compressed_asset

class PreviewAssetsTests(unittest.TestCase):
    def test_negotiation_and_bounded_cache(self):
        self.assertTrue(accepts_gzip('br, gzip, deflate'))
        self.assertFalse(accepts_gzip('gzip;q=0, br'))
        self.assertFalse(accepts_gzip('gzip;q=invalid'))
        self.assertEqual(compressed_asset.cache_info().maxsize,8)

    def test_compression_head_conditional_and_identity_preserve_the_asset(self):
        with tempfile.TemporaryDirectory() as folder:
            data=b'const synthetic = "TEST ONLY";\n'*1000
            Path(folder,'entry.js').write_bytes(data)
            class Handler(PreviewStaticHandler):
                def __init__(self,*args,**kwargs):super().__init__(*args,directory=folder,**kwargs)
                def log_message(self,*args):pass
            server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
            thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
            try:
                def request(method,headers):
                    conn=http.client.HTTPConnection('127.0.0.1',server.server_port)
                    conn.request(method,'/entry.js',headers=headers);r=conn.getresponse();body=r.read();result=(r.status,dict(r.getheaders()),body);conn.close();return result
                status,headers,body=request('GET',{'Accept-Encoding':'gzip'})
                self.assertEqual(status,200);self.assertEqual(gzip.decompress(body),data);self.assertLess(len(body),len(data))
                self.assertEqual(headers['Vary'],'Accept-Encoding')
                status,head,body=request('HEAD',{'Accept-Encoding':'gzip'})
                self.assertEqual(status,200);self.assertEqual(body,b'');self.assertEqual(head['Content-Length'],headers['Content-Length'])
                self.assertEqual(request('GET',{'Accept-Encoding':'gzip','If-Modified-Since':headers['Last-Modified']})[0],304)
                status,identity,body=request('GET',{'Accept-Encoding':'gzip;q=0'})
                self.assertEqual(body,data);self.assertNotIn('Content-Encoding',identity)
            finally:server.shutdown();server.server_close();thread.join()
