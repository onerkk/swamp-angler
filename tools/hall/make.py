"""標本館的貼圖 → models/hall/
生態窗背景是遊戲自己的水下場景拍的（tools/hall/README 說明怎麼拍）；地面與牆面是 Poly Haven（CC0）掃描後調色；館名用 OFL 字型預先算好。
用法：python3 tools/hall/make.py <背景照片資料夾> <字型資料夾>"""
import io,json,os,sys,urllib.request
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../');O=R+'models/hall/';os.makedirs(O,exist_ok=True);SRC,FD=sys.argv[1:3]
get=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'swamp-angler-dev'}),timeout=600).read()
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,1e-6,None)**(1/2.4)-.055)
# 名稱：原檔, 亮度, 飽和度
for k,(f,b,s) in dict(blue=('blue2',1.10,.80),blue2=('blue5',1.10,.80),reef=('reef0',1.12,.92),karst=('karst0',1.10,.92),lily=('lily3',1.55,.58),deep=('ice0',1.45,.9)).items():
    im=Image.open(f'{SRC}/{f}.jpg').convert('RGB').resize((1024,529),Image.LANCZOS);a=lin(np.asarray(im,np.float32)/255)*b;g=a@np.array([.2126,.7152,.0722]);a=g[...,None]+(a-g[...,None])*s;Image.fromarray((np.clip(srgb(a),0,1)*255).astype(np.uint8)).save(O+f'dio_{k}.webp',quality=82,method=6)
def scan(a):f=json.loads(get('https://api.polyhaven.com/files/'+a));k=next(x for x in('Diffuse','diffuse') if x in f);return Image.open(io.BytesIO(get(f[k]['1k']['jpg']['url']))).convert('RGB')
# 磨石子地：深灰底、石粒保留
a=lin(np.asarray(scan('terrazzo_tiles').resize((512,512),Image.LANCZOS),np.float32)/255);g=a.mean(-1);n=g/g.mean();c=np.clip((n-1)*1.5+1,.35,2.6)[...,None]*np.array([.060,.066,.072]);warm=np.clip((a[...,0]/(a[...,2]+1e-3)-1.9)*.5,0,1)[...,None];c=c*(1-warm*.4)+c*np.array([1.5,1.15,.85])*warm*.4;Image.fromarray((np.clip(srgb(c),0,1)*255).astype(np.uint8)).save(O+'floor.webp',quality=80,method=6)
a=lin(np.asarray(scan('painted_plaster_wall').resize((256,256),Image.LANCZOS),np.float32)/255);g=a.mean(-1,keepdims=True);n=np.clip((g/g.mean()-1)*1.6+1,.4,1.5);Image.fromarray((srgb(np.clip(np.repeat(n,3,2)*.62,0,1))*255).astype(np.uint8)).save(O+'wall.webp',quality=80,method=6)
# 館名（透明底）
def font(f,s,w):q=ImageFont.truetype(os.path.join(FD,f),s);q.set_variation_by_axes([w]);return q
im=Image.new('RGBA',(1024,300),(255,255,255,0));d=ImageDraw.Draw(im);f=font('NotoSerifTC.ttf',138,700)
for i,ch in enumerate('湖海標本館'):d.text((512+(i-2)*176,104),ch,font=f,fill=(255,255,255,255),anchor='mm')
f=font('NotoSansTC.ttf',30,400)
for i,ch in enumerate('每一件標本，都是和水的一次相遇'):d.text((512+(i-7)*46,240),ch,font=f,fill=(255,255,255,215),anchor='mm')
im.save(O+'title.webp',quality=88,method=6,exact=True)
print({n:os.path.getsize(O+n)//1024 for n in sorted(os.listdir(O))})
