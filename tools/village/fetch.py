"""漁村用的 Poly Haven（CC0）材質 → models/village/tex/，道具原檔 → 工作資料夾（再由 props.mjs 壓縮）。
用法：python3 tools/village/fetch.py <工作資料夾>"""
import io,json,os,sys,urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../');O=R+'models/village/tex/';os.makedirs(O,exist_ok=True)
W=sys.argv[1];os.makedirs(W,exist_ok=True)
def get(u):return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'swamp-angler-dev'}),timeout=600).read()
# 名稱：（素材, 顏色圖邊長, 法線圖邊長）
TEX=dict(siding=('weathered_plank_siding',1024,512),boards=('weathered_planks',1024,512),shake=('roof_slates_02',1024,512),redshake=('clay_roof_tiles_03',1024,512),thatch=('thatch_roof_angled',512,512),
 stone=('rustic_stone_wall',1024,512),green=('green_rough_planks',512,512),cedar=('japanese_cedar_planks',512,256),flag=('stone_pavers',512,512))
def tex(k):
    a,cs,ns=TEX[k];f=json.loads(get('https://api.polyhaven.com/files/'+a));out=[]
    for tag,keys,size,q in(('d',('Diffuse','diffuse'),cs,78),('n',('nor_gl',),ns,80)):
        kk=next(x for x in keys if x in f);im=Image.open(io.BytesIO(get(f[kk]['1k']['jpg']['url']))).convert('RGB').resize((size,size),Image.LANCZOS)
        p=O+k+'_'+tag+'.webp';im.save(p,quality=q,method=6);out.append(os.path.getsize(p)//1024)
    return k,a,json.loads(get('https://api.polyhaven.com/info/'+a)).get('dimensions'),out
MODELS='wooden_picnic_table painted_wooden_bench stone_fire_pit hand_truck ocean_buoy rubber_boots standing_chalkboard_01 watering_can_metal_01 wicker_basket_02 concrete_cat_statue wooden_stool_02 periwinkle_plant flower_gazania shrub_04 planter_pot_clay wooden_axe_02 wooden_barrels_01'.split()
def model(a):
    g=json.loads(get('https://api.polyhaven.com/files/'+a))['gltf']['1k']['gltf'];d=W+'/'+a;jobs=[(d+'/'+a+'.gltf',g['url'],g['size'])]+[(d+'/'+k,v['url'],v['size']) for k,v in g['include'].items()]
    for p,u,s in jobs:
        os.makedirs(os.path.dirname(p),exist_ok=True)
        if not os.path.exists(p) or os.path.getsize(p)!=s:open(p,'wb').write(get(u))
    return a,sum(j[2] for j in jobs)//1024
with ThreadPoolExecutor(5) as p:
    for r in p.map(tex,TEX):print(*r,flush=True)
    for r in p.map(model,MODELS):print(*r,'KB',flush=True)
