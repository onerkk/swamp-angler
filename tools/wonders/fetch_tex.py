"""Poly Haven（CC0）岩石貼圖 → models/wonders/tex/"""
import json,urllib.request,io,os
from PIL import Image,ImageEnhance
O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../models/wonders/tex/');os.makedirs(O,exist_ok=True)
U={'User-Agent':'swamp-angler-dev'};get=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers=U),timeout=60).read()
M=dict(lime='marble_cliff_05',cave='rock_08',basalt='dark_rock_02',lava='dark_rock',chalk='rock_boulder_dry',grass='aerial_grass_rock',sand='coast_sand_01',snow='snow_02',gneiss='rock_face_04')
for k,a in M.items():
    f=json.loads(get('https://api.polyhaven.com/files/'+a))
    for tag,keys,q in(('d',('Diffuse','diffuse'),80),('n',('nor_gl',),82)):
        kk=next(x for x in keys if x in f);im=Image.open(io.BytesIO(get(f[kk]['1k']['jpg']['url']))).convert('RGB');im.save(O+k+'_'+tag+'.jpg',quality=q);print(k,a,tag,im.size,os.path.getsize(O+k+'_'+tag+'.jpg')//1024,'KB')
