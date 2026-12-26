"""眷村用的 Poly Haven（CC0）材質 → models/village/tex/，道具原檔 → 工作資料夾（再由 pack.mjs props 壓縮）。
牆、漆木、鐵皮的貼圖把「漆還在不在」存在 alpha（.3＝掉光、1＝完整；不用 0，全透明的像素會被解碼器丟掉顏色）：遊戲裡同一張圖可以刷成任何顏色，掉漆的地方照樣露出水泥、木頭或鐵鏽。
用法：python3 tools/village/fetch.py <工作資料夾>"""
import io,json,os,sys,urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image,ImageFilter
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../');O=R+'models/village/tex/';os.makedirs(O,exist_ok=True)
W=sys.argv[1];os.makedirs(W,exist_ok=True)
def get(u):return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'swamp-angler-dev'}),timeout=600).read()
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,1e-6,None)**(1/2.4)-.055)
def maps(a):
    f=json.loads(get('https://api.polyhaven.com/files/'+a));k=next(x for x in('Diffuse','diffuse') if x in f)
    return [Image.open(io.BytesIO(get(f[q]['1k']['jpg']['url']))).convert('RGB') for q in(k,'nor_gl')]
def ratio(d,sel,top):                                                              # 對「漆還在」的平均色做正規化，存成比例
    a=lin(np.asarray(d,np.float32)/255);m=a[sel].mean(0);return srgb(np.clip(a/m/top,0,1))
def save(im,name,size,q):im=im.resize((size,size),Image.LANCZOS);im.save(O+name+'.webp',quality=q,alpha_quality=70,method=6);return os.path.getsize(O+name+'.webp')//1024
def pack(rgb,al):al=.3+.7*al;return Image.fromarray((np.dstack([rgb,al])*255).astype(np.uint8),'RGBA')
sm=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
def wall():
    d,n=maps('white_rough_plaster');L=np.asarray(d.convert('L').filter(ImageFilter.GaussianBlur(1)),np.float32);m=sm(128,176,L);return save(pack(ratio(d,m>.9,1.6),m),'wall_d',1024,70),save(n,'wall_n',768,70)
def grime():
    d,_=maps('worn_mossy_plasterwall');return save(Image.fromarray((ratio(d,np.ones(d.size[::-1],bool),1.8)*255).astype(np.uint8)),'grime_d',1024,64)
def brick():
    d,n=maps('brick_wall_006');a=lin(np.asarray(d,np.float32)/255);g=a.mean(-1,keepdims=True);a=np.clip(g+(a-g)*.96,0,1)*np.array([.93,.86,.82]);return save(Image.fromarray((srgb(a)*255).astype(np.uint8)),'brick_d',1024,72),save(n,'brick_n',768,70)
def paint():                                                                       # 剝漆木頭：橘褐色是木頭，深藍是漆。轉 90 度讓木紋直向
    d,n=maps('wood_peeling_paint_weathered');d=d.rotate(90);a=np.asarray(d.filter(ImageFilter.GaussianBlur(1)),np.float32);m=1-sm(4,34,a[...,0]-a[...,2]);r=ratio(d,m>.9,2.2);w=lin(np.asarray(d,np.float32)/255)*1.35;w=srgb(np.clip(w/2.2/.30,0,1));o=r*m[...,None]+w*(1-m[...,None])
    b=np.asarray(n.rotate(90),np.float32)/255;N=np.dstack([1-b[...,1],b[...,0],b[...,2]]);return save(pack(o,m),'paint_d',512,66),save(Image.fromarray((N*255).astype(np.uint8)),'paint_n',512,78)
def tin():                                                                         # 鐵皮：白漆與鐵鏽
    d,n=maps('rusty_metal_04');a=np.asarray(d.filter(ImageFilter.GaussianBlur(1)),np.float32);m=1-sm(18,58,a[...,0]-a[...,2]);r=ratio(d,m>.9,1.8);w=lin(np.asarray(d,np.float32)/255)*1.7;o=r*m[...,None]+srgb(np.clip(w/1.8/.55,0,1))*(1-m[...,None]);return save(pack(o,m),'tin_d',512,66)
def slab():
    d,n=maps('cracked_concrete');a=lin(np.asarray(d,np.float32)/255);g=a.mean(-1,keepdims=True);a=(g+(a-g)*.45)*np.array([1.02,1.,.95])*1.75;return save(Image.fromarray((srgb(np.clip(a,0,1))*255).astype(np.uint8)),'slab_d',1024,68),save(n,'slab_n',512,76)
def cedar():
    d,n=maps('japanese_cedar_planks');return save(d,'cedar_d',512,78),save(n,'cedar_n',256,80)
MODELS='painted_wooden_bench stone_fire_pit hand_truck ocean_buoy rubber_boots standing_chalkboard_01 watering_can_metal_01 wicker_basket_02 concrete_cat_statue wooden_stool_02 periwinkle_plant flower_gazania shrub_04 planter_pot_clay small_lpg_tank plastic_monobloc_chair_01 potted_plant_01 potted_plant_02 potted_plant_04 exterior_aircon_unit plastic_crate_02 plastic_crate_03 wooden_broom dustpan cardboard_box_01 old_tyre barrel_03 chinese_stool plastic_bottle_gallon round_wooden_table_02 modular_electricity_poles'.split()
def model(a):
    g=json.loads(get('https://api.polyhaven.com/files/'+a))['gltf']['1k']['gltf'];d=W+'/'+a;jobs=[(d+'/'+a+'.gltf',g['url'],g['size'])]+[(d+'/'+k,v['url'],v['size']) for k,v in g['include'].items()]
    for p,u,s in jobs:
        os.makedirs(os.path.dirname(p),exist_ok=True)
        if not os.path.exists(p) or os.path.getsize(p)!=s:open(p,'wb').write(get(u))
    return a,sum(j[2] for j in jobs)//1024
with ThreadPoolExecutor(5) as p:
    for f,r in [(f,p.submit(f)) for f in(wall,grime,brick,paint,tin,slab,cedar)]:print(f.__name__,r.result(),flush=True)
    for r in p.map(model,MODELS):print(*r,'KB',flush=True)
