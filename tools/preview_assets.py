"""Bounded gzip cache for local previews; application/API payloads are untouched."""
import gzip
import io
from email.utils import parsedate_to_datetime
from functools import lru_cache
from http.server import SimpleHTTPRequestHandler
from pathlib import Path


@lru_cache(maxsize=8)
def compressed_asset(path,modified_ns,size):
    return gzip.compress(Path(path).read_bytes(),compresslevel=6,mtime=0)


def accepts_gzip(header):
    for entry in header.lower().split(','):
        parts=[part.strip() for part in entry.split(';')]
        if parts[0]!='gzip':continue
        try:return all(float(part[2:])>0 for part in parts[1:] if part.startswith('q='))
        except ValueError:return False
    return False


class PreviewStaticHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Vary','Accept-Encoding')
        if Path(self.translate_path(self.path)).suffix not in {'.js','.css','.json','.svg','.png','.jpg','.jpeg','.ttf','.woff','.woff2'}:
            self.send_header('Cache-Control','no-store')
        super().end_headers()

    def send_head(self):
        path=Path(self.translate_path(self.path))
        if (path.suffix not in {'.js','.css','.json','.svg'} or not path.is_file()
            or 'Range' in self.headers or not accepts_gzip(self.headers.get('Accept-Encoding',''))):
            return super().send_head()
        stat=path.stat()
        if stat.st_size>8*1024*1024:return super().send_head()
        if 'If-Modified-Since' in self.headers and 'If-None-Match' not in self.headers:
            try:
                since=parsedate_to_datetime(self.headers['If-Modified-Since'])
                if since.tzinfo is not None and int(stat.st_mtime)<=int(since.timestamp()):
                    self.send_response(304);self.end_headers();return None
            except (ValueError,TypeError,OverflowError):pass
        payload=compressed_asset(str(path),stat.st_mtime_ns,stat.st_size)
        self.send_response(200)
        self.send_header('Content-Type',self.guess_type(str(path)))
        self.send_header('Content-Encoding','gzip')
        self.send_header('Content-Length',str(len(payload)))
        self.send_header('Last-Modified',self.date_time_string(stat.st_mtime))
        self.end_headers()
        return io.BytesIO(payload)
