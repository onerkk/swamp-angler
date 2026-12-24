"""把六塊岩面裁切成三張浮雕貼圖（每張上下兩塊，2:1）。輸出 models/wonders/tex/cliff_<k>_d.webp、_n.webp 與 <CLIFF_WORK>/sheets.npz（高度）"""
import sys;from relief import *
OUT=os.path.join(HERE,'../../models/wonders/tex/')
#   名稱: [(掃描, 觀看參數, x0,x1,y0,y1), 下半]
SHEETS={'lime':[('coastal_cliff_02',{},3.2,18.2,.95,8.45),('coastal_cliff_02',{},-15.2,-.2,.72,8.22)],
        'bed':[('rock_face_01',{},-1.92,2.42,.42,3.02),('rock_face_02',{},-2.25,-.30,.92,2.14)],
        'joint':[('namaqualand_cliff_02',{},-5.4,6.0,.35,6.05),('mountainside',{},-3.6,4.7,3.5,7.65)]}
def one(a,view,x0,x1,y0,y1,W=2048,H=1024):
    V,U,F,im=scan(a,'2k');R=frame(V,F,**view);cy=(y0+y1)/2;hh=(x1-x0)/4;y0,y1=cy-hh,cy+hh;c,ao,n,z,h=bake(a,R,(x0,x1,y0,y1),W,H)
    print(a,'公尺',round(x1-x0,2),'x',round(y1-y0,2),'每像素',round((x1-x0)/W*100,2),'公分  缺洞',round(h.mean()*100,2),'%',flush=True)
    big=nd.binary_dilation(h,iterations=2);c,ao,n,z=[fill(q,big) for q in(c,ao,n,z)]
    # 大尺度的起伏交給秘境地形，這裡只留公尺以下到數公尺的浮雕
    s=W*.17;zz=z-np.median(z);low=nd.gaussian_filter(zz,s,mode='nearest');rel=zz-low;rel=np.clip(rel,np.percentile(rel,.3),np.percentile(rel,99.7));m=(x1-x0);n=n.copy()
    gx,gy=np.gradient(low,m/W,axis=1),-np.gradient(low,m/W,axis=0);n[...,0]+=gx*n[...,2]*.8;n[...,1]+=gy*n[...,2]*.8;n/=np.linalg.norm(n,axis=2,keepdims=True)
    # 自身遮蔽：掃描附的 AO 加上由高度算出的凹陷
    cav=np.clip(1+(rel-nd.gaussian_filter(rel,22))/(m*.012),.25,1.0);ao=np.clip(ao,0,1)*(.35+.65*cav)
    return c,ao,n,rel/m,m
if __name__=='__main__':
    hs={}
    for k,parts in SHEETS.items():
        if len(sys.argv)>1 and k not in sys.argv[1:]:continue
        D=[];N=[]
        for i,p in enumerate(parts):
            c,ao,n,h,m=one(*p);lum=c.mean();c=np.clip(c**1.0,0,1);D.append(c);N.append(np.stack([n[...,0]*.5+.5,n[...,1]*.5+.5,ao],2));hs[f'{k}{i}']=np.asarray(Image.fromarray(h.astype(np.float32)).resize((512,256),Image.BOX));print('  平均亮度',round(float(lum),3),'浮雕',round(float(h.min()*m),2),round(float(h.max()*m),2),'公尺')
        D=np.vstack(D);N=np.vstack(N);u=lambda a:(np.clip(a,0,1)*255+.5).astype(np.uint8)
        Image.fromarray(u(D)).save(OUT+f'cliff_{k}_d.webp',quality=80,method=6);Image.fromarray(u(N)).save(OUT+f'cliff_{k}_n.webp',quality={'lime':50,'joint':56,'bed':62}[k],method=6)      # 石灰岩坑洞多，同樣品質檔案特別大
        Image.fromarray(u(D)).resize((512,512),Image.BOX).save(OUT+f's/cliff_{k}_d.webp',quality=74,method=6)
        for f in(f'cliff_{k}_d.webp',f'cliff_{k}_n.webp',f's/cliff_{k}_d.webp'):print('  ',f,os.path.getsize(OUT+f)//1024,'KB')
    f=WORK+'/sheets.npz';old=dict(np.load(f)) if os.path.exists(f) else {};old.update(hs);np.savez_compressed(f,**old)
