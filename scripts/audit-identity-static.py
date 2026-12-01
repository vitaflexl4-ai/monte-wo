"""Read-only inventory of every generated HTML file. No site output is changed."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, urljoin, unquote
import json, re, hashlib, collections, xml.etree.ElementTree as ET
ROOT=Path(__file__).resolve().parents[1]; PUBLIC=ROOT/'public'
OUT=ROOT/'docs/identity-seo-audit/evidence'; OUT.mkdir(parents=True,exist_ok=True)
ORIGIN='https://vitaflexbusinessgroup.com'
class Page(HTMLParser):
    def __init__(self,text):
        super().__init__(convert_charrefs=True); self.tags=collections.defaultdict(list); self.title=[]; self.h1=[]; self.body=[]; self.capture=None; self.skip=0; self.inbody=False; self.schemas=[]; self.script=None; self.feed(text)
    def handle_starttag(self,tag,attrs):
        a=dict(attrs); self.tags[tag].append(a)
        if tag=='body': self.inbody=True
        if tag in ('title','h1'): self.capture=tag
        if tag in ('script','style'): self.skip+=1
        if tag=='script' and a.get('type')=='application/ld+json': self.script=[]
    def handle_endtag(self,tag):
        if tag==self.capture: self.capture=None
        if tag=='script' and self.script is not None:
            try:self.schemas.append(json.loads(''.join(self.script)))
            except Exception as e:self.schemas.append({'parseError':str(e)})
            self.script=None
        if tag in ('script','style'):self.skip=max(0,self.skip-1)
        if tag=='body':self.inbody=False
    def handle_data(self,data):
        if self.script is not None:self.script.append(data)
        if self.capture=='title':self.title.append(data)
        if self.capture=='h1':self.h1.append(data)
        if self.inbody and not self.skip:self.body.append(data)

def types(value):
    found=[]
    if isinstance(value,dict):
        t=value.get('@type',[]); found.extend(t if isinstance(t,list) else [t])
        for v in value.values():found.extend(types(v))
    if isinstance(value,list):
        for v in value:found.extend(types(v))
    return sorted(set(found))

files=sorted(PUBLIC.rglob('*.html')); parsed={}; routes={}
for f in files:
    rel=f.relative_to(PUBLIC).as_posix();route='/'+(rel[:-10] if rel.endswith('index.html') else rel)
    routes[route]=f;parsed[route]=Page(f.read_text())
rows=[]; broken=[]; external=set(); inbound=collections.Counter()
for route,f in routes.items():
    p=parsed[route]; metas=p.tags['meta']; get=lambda key:[m.get('content','') for m in metas if (m.get('name') or m.get('property','')).lower()==key]
    canon=[a.get('href') for a in p.tags['link'] if 'canonical' in a.get('rel','').split()]
    images=[]
    for im in p.tags['img']:
        images.append({'src':im.get('src'),'alt':im.get('alt'),'width':im.get('width'),'height':im.get('height'),'loading':im.get('loading'),'srcset':im.get('srcset')})
    for tag,attr in [('a','href'),('img','src'),('script','src'),('link','href')]:
        for a in p.tags[tag]:
            link=a.get(attr,'')
            if not link or link.startswith(('mailto:','tel:','javascript:','data:')):continue
            u=urlsplit(urljoin(ORIGIN+route,link))
            if u.netloc not in ('vitaflexbusinessgroup.com','www.vitaflexbusinessgroup.com'):
                external.add(u.geturl());continue
            path=unquote(u.path)
            if path.startswith('/api/'):continue
            target=PUBLIC/path.lstrip('/');target=target/'index.html' if target.is_dir() else target
            if not target.is_file():
                if path.rstrip('/') in ('/founder',):continue
                broken.append({'from':route,'target':link,'kind':tag,'note':'Not a static file; requires runtime/redirect review'})
            elif tag=='a':
                inbound[path]+=1
                targetpage=parsed.get(path) or parsed.get(path+'/')
                if u.fragment and targetpage:
                    ids={d.get('id') for values in targetpage.tags.values() for d in values}
                    if unquote(u.fragment) not in ids:broken.append({'from':route,'target':link,'kind':'fragment'})
    text=' '.join(' '.join(p.body).split())
    rows.append({'route':route,'file':str(f.relative_to(ROOT)),'bytes':f.stat().st_size,'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'title':''.join(p.title),'titleCount':len(p.tags['title']),'descriptions':get('description'),'canonicals':canon,'robots':get('robots'),'h1Count':len(p.tags['h1']),'h1':''.join(p.h1),'visibleWordCountApprox':len(text.split()),'images':images,'structuredTypes':types(p.schemas),'jsonLd':p.schemas,'og':{k:get(k) for k in ['og:title','og:description','og:url','og:image','og:site_name','og:type','twitter:card','twitter:image']},'textHash':hashlib.sha256(text.encode()).hexdigest()})
sitemap=ET.parse(PUBLIC/'sitemap.xml');urls=[n.text for n in sitemap.findall('.//{*}loc')]
def groups(key):
    d=collections.defaultdict(list)
    for r in rows:d[json.dumps(r[key],sort_keys=True)].append(r['route'])
    return [v for k,v in d.items() if len(v)>1]
summary={'htmlFiles':len(rows),'sitemapUrls':len(urls),'duplicateSitemapUrls':len(urls)-len(set(urls)),'duplicateTitles':groups('title'),'duplicateDescriptions':groups('descriptions'),'duplicateVisibleText':groups('textHash'),'titleCountIssues':[r['route'] for r in rows if r['titleCount']!=1],'descriptionCountIssues':[r['route'] for r in rows if len(r['descriptions'])!=1],'canonicalCountIssues':[r['route'] for r in rows if len(r['canonicals'])!=1],'h1CountIssues':[r['route'] for r in rows if r['h1Count']!=1],'jsonLdParseErrors':[r['route'] for r in rows if any('parseError' in s for s in r['jsonLd'])],'missingImageAlt':[{'route':r['route'],'src':i['src']} for r in rows for i in r['images'] if i['alt'] is None],'missingImageDimensions':[{'route':r['route'],'src':i['src']} for r in rows for i in r['images'] if not i['width'] or not i['height']],'sub100WordPages':[r['route'] for r in rows if r['visibleWordCountApprox']<100],'notInSitemap':[r['route'] for r in rows if ORIGIN+r['route'] not in urls],'indexableWithoutStaticInbound':[r['route'] for r in rows if not inbound[r['route']] and r['route']!='/' and not any('noindex' in v for v in r['robots'])],'unresolvedStaticLinks':broken,'externalLinks':sorted(external)}
(OUT/'static-inventory.json').write_text(json.dumps({'scope':'All generated HTML; word counts and static link findings are diagnostic, not ranking scores. Runtime routes require separate verification.','summary':summary,'pages':rows},indent=2)+'\n')
print(json.dumps(summary,indent=2))
