from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
import os
ROOT=Path(__file__).resolve().parents[2]
PREVIEW=ROOT/'previews/corporate'
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(ROOT/'public'),**kw)
 def do_GET(self):
  path=self.path.split('?')[0]
  if path in ['/preview.css','/preview.js','/contact.js','/navigation.js','/holiday.js','/vitaflex-logo.png','/business-hero.jpg','/business-loop.mp4','/contact-atmosphere.jpg']:
   self.send_file(PREVIEW/path[1:]);return
  if path in ['/sony/','/sony']:
   data=(ROOT/'public/sony/index.html').read_text().replace('href="/#ventures">Back to Ventures','href="/">Back to VitaFlex Business Group').encode()
   self.send_file(ROOT/'public/sony/index.html',data);return
  if path=='/' or path.startswith(('/about-the-group','/divisions','/ventures','/insights','/business-contact')):
   self.send_file(PREVIEW/'index.html');return
  super().do_GET()
 def send_file(self,path,data=None):
  if data is None:data=path.read_bytes()
  self.send_response(200);self.send_header('Content-Type',self.guess_type(str(path)));self.send_header('Content-Length',str(len(data)));self.send_header('X-Robots-Tag','noindex, nofollow');self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(data)
ThreadingHTTPServer(('0.0.0.0',int(os.environ.get('PORT','8090'))),Handler).serve_forever()
