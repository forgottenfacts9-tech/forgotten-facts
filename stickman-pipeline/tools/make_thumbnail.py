#!/usr/bin/env python3
import json, os, sys
from PIL import Image, ImageDraw, ImageFont, features
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import profiles
with open(profiles.script_file(), encoding='utf-8') as f: d=json.load(f)
if not features.check('raqm'): print('WARNING: Pillow has no libraqm; Devanagari conjuncts/matras in the thumbnail may look wrong. Install: apt-get install libraqm0 libfribidi0')
os.makedirs('output',exist_ok=True); im=Image.new('RGB',(1280,720),'#eee0bd'); dr=ImageDraw.Draw(im)
# simple original explainer thumbnail with bold title and stick figure silhouettes
for x in (930,1080):
    dr.ellipse((x-42,310,x+42,394),outline='#202020',width=12); dr.line((x,394,x,565),fill='#202020',width=14); dr.line((x,435,x-65,500),fill='#202020',width=12); dr.line((x,435,x+65,500),fill='#202020',width=12); dr.line((x,565,x-55,660),fill='#202020',width=12); dr.line((x,565,x+55,660),fill='#202020',width=12)
fontpath=next((p for p in ('composition/ink-theater/assets/NotoSansDevanagari-Regular.ttf','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf') if os.path.isfile(p)),'')
try: font=ImageFont.truetype(fontpath,68)
except: font=ImageFont.load_default()
title=d.get('title','THE UNTOLD STORY').upper(); lines=[]
while title:
    cut=min(22,len(title));
    if cut<len(title) and ' ' in title[:cut]: cut=title.rfind(' ',0,cut)
    lines.append(title[:cut]); title=title[cut:].strip()
y=190
for line in lines[:3]: dr.text((65,y),line,font=font,fill='#172433',stroke_width=2,stroke_fill='white'); y+=86
im.save('output/thumbnail.jpg',quality=92)
with open('output/youtube-metadata.txt','w',encoding='utf-8') as f: f.write('TITLE: '+d.get('title','')+'\n\nDESCRIPTION: '+d.get('description','')+'\n\nTAGS: '+', '.join(d.get('tags',[])))
print('Thumbnail and YouTube metadata created.')
