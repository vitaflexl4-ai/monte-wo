"""Reproducible image derivatives of the owner-supplied portrait. Requires Pillow.
Run manually with Pillow installed; normal site builds use committed optimized assets.
Only resizing/cropping/layout: no synthesis, retouching or facial alterations.
"""
from pathlib import Path
from PIL import Image, ImageOps, ImageDraw, ImageFont
import json
ROOT=Path(__file__).resolve().parents[1]
source=ROOT/'brand-assets/sony/sony-alexis-black-polo-original.png'
out=ROOT/'public/assets/sony';out.mkdir(parents=True,exist_ok=True)
im=Image.open(source).convert('RGB')
assert im.size==(1122,1402),'Review crops explicitly if the source portrait changes'
variants=[]
for width in [480,768,1122]:
    height=round(im.height*width/im.width)
    name=f'sony-alexis-black-polo-{width}.webp'
    im.resize((width,height),Image.Resampling.LANCZOS).save(out/name,'WEBP',quality=86,method=6)
    variants.append({'src':'/assets/sony/'+name,'width':width,'height':height})
# Dedicated wide headshot: full hairline and face retained inside the original image.
im.crop((0,0,1122,748)).resize((768,512),Image.Resampling.LANCZOS).save(out/'sony-alexis-black-polo-perspective.webp','WEBP',quality=87,method=6)
# Sharing canvas uses a contained portrait rather than cutting a tall photo to 1.91:1.
canvas=Image.new('RGB',(1200,630),'#0b0c0b')
portrait=ImageOps.contain(im,(600,630),Image.Resampling.LANCZOS)
canvas.paste(portrait,(1200-portrait.width,0))
draw=ImageDraw.Draw(canvas)
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf',62)
small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',18)
draw.line((65,205,155,205),fill='#c6a66a',width=2)
draw.text((60,245),'Sony Alexis',font=font,fill='#f2efe8')
draw.text((65,345),'vitaflexbusinessgroup.com/sony',font=small,fill='#c6a66a')
canvas.save(out/'sony-alexis-black-polo-social.jpg','JPEG',quality=90,optimize=True)
media=json.loads((ROOT/'content/sony/profile-media.json').read_text())
media['hero']={**variants[-1],'variants':variants,'sizes':'(max-width: 760px) 90svh, 62vw','position':'50% 0%','alt':'Sony Alexis smiling in a black polo shirt against a dark background'}
media['secondary']={'src':'/assets/sony/sony-alexis-black-polo-perspective.webp','width':768,'height':512,'alt':'Sony Alexis smiling in a black polo shirt'}
media['social']={'src':'/assets/sony/sony-alexis-black-polo-social.jpg','width':1200,'height':630,'alt':'Sony Alexis in a black polo shirt, alongside his name and official personal profile address'}
(ROOT/'content/sony/profile-media.json').write_text(json.dumps(media,indent=2)+'\n')
