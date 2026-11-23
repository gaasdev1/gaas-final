"""Local HTTPS web preview for a physical phone. Backend stays on loopback.
No certificate installation, firewall change, public tunnel, access logs or credentials on disk.
"""
import argparse,ssl,tempfile,ipaddress,json,posixpath
from urllib.parse import urlsplit,unquote
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from datetime import datetime,timedelta,timezone
import httpx
from cryptography import x509
from cryptography.x509.oid import NameOID
from cryptography.hazmat.primitives import hashes,serialization
from cryptography.hazmat.primitives.asymmetric import rsa

def main():
 parser=argparse.ArgumentParser();parser.add_argument('--host',required=True);parser.add_argument('--port',type=int,default=8443);parser.add_argument('--directory',required=True);args=parser.parse_args()
 address=ipaddress.ip_address(args.host)
 if not address.is_private or address.is_loopback:raise SystemExit('Use only the verified private LAN address')
 build=Path(args.directory).resolve()
 if not (build/'index.html').is_file():raise SystemExit('Production web build missing')
 with tempfile.TemporaryDirectory(prefix='gaas-phone-tls-') as directory:
  folder=Path(directory);key=rsa.generate_private_key(public_exponent=65537,key_size=2048)
  name=x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,'GAAS local phone test')]);now=datetime.now(timezone.utc)
  cert=x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key()).serial_number(x509.random_serial_number()).not_valid_before(now-timedelta(minutes=5)).not_valid_after(now+timedelta(days=2)).add_extension(x509.SubjectAlternativeName([x509.IPAddress(address),x509.DNSName('localhost')]),critical=False).sign(key,hashes.SHA256())
  (folder/'key.pem').write_bytes(key.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption()))
  public=cert.public_bytes(serialization.Encoding.PEM);(folder/'cert.pem').write_bytes(public)
  Path(__file__).with_name('gaas-phone-local-cert.pem').write_bytes(public)
  class Handler(SimpleHTTPRequestHandler):
   def __init__(self,*a,**kw):super().__init__(*a,directory=str(build),**kw)
   def log_message(self,*a):pass
   def list_directory(self,path):self.send_error(404);return None
   def do_GET(self):
    if self.path.startswith('/api/'):return self.forward_api()
    requested=self.translate_path(self.path)
    if not Path(requested).is_file() and '.' not in self.path.rsplit('/',1)[-1]:self.path='/index.html'
    return super().do_GET()
   def do_POST(self):return self.forward_api()
   def do_PUT(self):return self.forward_api()
   def do_OPTIONS(self):return self.forward_api()
   def forward_api(self):
    url=urlsplit(self.path);path=posixpath.normpath(unquote(url.path.removeprefix('/api')))
    root=path.lstrip('/').split('/')[0]
    allowed={'profile','discovery','swipes','sessions','favorites','interaction','onboarding','health'}
    if not url.path.startswith('/api/') or any(ord(c)<32 for c in path) or (root not in allowed and path not in ['/auth/login','/auth/token','/auth/refresh','/auth/logout']):return self.send_error(404)
    if url.query:path+='?'+url.query
    try:length=int(self.headers.get('Content-Length','0'))
    except ValueError:return self.send_error(400)
    if length<0 or length>65536:return self.send_error(413)
    body=self.rfile.read(length) if length else None
    headers={k:v for k,v in self.headers.items() if k.lower() not in {'host','connection','content-length'}}
    try:
     with httpx.Client(timeout=httpx.Timeout(55,connect=5)) as client:response=client.request(self.command,'http://127.0.0.1:8000'+path,headers=headers,content=body)
     content=response.content;self.send_response(response.status_code)
     for k,v in response.headers.items():
      if k.lower() not in {'connection','transfer-encoding','content-encoding','content-length'}:self.send_header(k,v)
    except httpx.RequestError:
     content=json.dumps({'detail':{'code':'local_proxy_unavailable'}}).encode();self.send_response(503);self.send_header('Content-Type','application/json')
    self.send_header('Content-Length',str(len(content)));self.end_headers();self.wfile.write(content)
  server=ThreadingHTTPServer((args.host,args.port),Handler)
  context=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);context.minimum_version=ssl.TLSVersion.TLSv1_2;context.load_cert_chain(str(folder/'cert.pem'),str(folder/'key.pem'))
  server.socket=context.wrap_socket(server.socket,server_side=True)
  print('GAAS phone preview: https://'+args.host+':'+str(args.port),flush=True)
  print('Local self-signed certificate, manual phone trust only; no OS trust or firewall modified.',flush=True)
  try:server.serve_forever()
  finally:server.server_close()
if __name__=='__main__':main()
