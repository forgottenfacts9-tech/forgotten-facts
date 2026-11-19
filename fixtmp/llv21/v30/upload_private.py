#!/usr/bin/env python3
"""Upload one QC-passed video as PRIVATE to YouTube using OAuth refresh token."""
import json, os, re, sys, time
from pathlib import Path
from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaFileUpload

video=Path(sys.argv[1] if len(sys.argv)>1 else 'work/v31_final.mp4')
if not video.is_file(): raise SystemExit(f'Missing video: {video}')
need=['CLIENT_ID','CLIENT_SECRET','REFRESH_TOKEN']
missing=[x for x in need if not os.getenv(x)]
if missing: raise SystemExit('Missing GitHub secrets: '+', '.join(missing))
creds=Credentials(None,refresh_token=os.environ['REFRESH_TOKEN'],token_uri='https://oauth2.googleapis.com/token',
    client_id=os.environ['CLIENT_ID'],client_secret=os.environ['CLIENT_SECRET'],
    scopes=['https://www.googleapis.com/auth/youtube.upload'])
creds.refresh(Request())
yt=build('youtube','v3',credentials=creds,cache_discovery=False)
stem=re.sub(r'[_-]+',' ',video.stem)
title=(f'{stem.title()} | Creepy Cute 3D Monster Loop #Shorts')[:100]
description=('An original AI-assisted creepy-cute 3D creature animation.\n\n'
             'Created for the Lovely Loops project.\n#Shorts #3DAnimation #MonsterAnimation #CreepyCute')
body={'snippet':{'title':title,'description':description,'tags':['3D animation','monster animation','creepy cute','original animation','shorts','loop'],'categoryId':'24'},
      'status':{'privacyStatus':'private','selfDeclaredMadeForKids':False}}
req=yt.videos().insert(part='snippet,status',body=body,media_body=MediaFileUpload(str(video),mimetype='video/mp4',chunksize=8*1024*1024,resumable=True))
response=None; retries=0
while response is None:
    try: _,response=req.next_chunk()
    except HttpError as e:
        if getattr(e.resp,'status',0) in (500,502,503,504) and retries<5:
            retries+=1; time.sleep(2**retries); continue
        raise
vid=response['id']
Path(os.getenv('UPLOAD_REPORT_PATH', 'work/v31_upload.json')).write_text(json.dumps({'video_id':vid,'privacy':'private','url':f'https://youtube.com/watch?v={vid}'},indent=2))
print('PRIVATE_UPLOAD_SUCCESS',vid)
