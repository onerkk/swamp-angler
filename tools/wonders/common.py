import ctypes as C,numpy as np,os,math
WORK=os.environ.get('WONDER_WORK',os.path.join(os.path.dirname(os.path.abspath(__file__)),'.work'));os.makedirs(WORK,exist_ok=True)   # 中間檔放這裡，不進版本庫
L=C.CDLL(os.path.join(WORK,'geo.so'));f=C.POINTER(C.c_float);ip=C.POINTER(C.c_int)
fp=lambda a:a.ctypes.data_as(f)
# 峰林：x,z,半徑,高,朝向
_r=np.random.RandomState(11)
def towers():
    T=[(2,28,26,64,.2),(-62,-30,22,78,1.2),(58,-22,18,52,2.2),(-28,-92,30,92,.7),(48,-96,20,70,1.9),(112,38,24,58,.4),(-118,52,20,66,2.6),(-128,-60,26,84,1.0),(120,-68,28,88,.1),(-70,104,17,44,1.5),(66,102,15,38,.6),(4,-168,34,104,2.0),(-86,-158,22,72,.3),(92,-158,24,66,1.1),(-172,8,18,50,.8),(172,-10,17,46,2.4),(24,-46,7,17,.5),(-34,54,6,15,1.1),(-6,92,8,20,1.8),(152,96,15,40,.9),(-156,110,13,34,.2)]
    return np.array(T,np.float32)
def init(site):
    L.set_site(site)
    if site==2:
        t=towers();L.set_towers(fp(t),len(t))
def ev(p):
    p=np.ascontiguousarray(p,np.float32);o=np.empty(len(p),np.float32);L.eval(fp(p),len(p),fp(o));return o
def preview(eye,at,w=480,h=270,fov=60,far=900,lamp=0.):
    e=np.array(eye,float);d=np.array(at,float)-e;d/=np.linalg.norm(d);r=np.cross(d,[0,1,0]);r/=np.linalg.norm(r);u=np.cross(r,d)
    a=[x.astype(np.float32) for x in(e,d,r,u)];o=np.empty((h,w,3),np.uint8)
    L.preview(*[fp(x) for x in a],C.c_float(math.tan(math.radians(fov/2))),w,h,C.c_float(far),C.c_float(lamp),o.ctypes.data_as(C.POINTER(C.c_uint8)));return o
