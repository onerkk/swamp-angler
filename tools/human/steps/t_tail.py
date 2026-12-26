import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[os.path.dirname(HERE),HERE];WORK=os.environ.get('HUMAN_WORK','./');HEAD=os.environ.get('HUMAN_HEAD','./head_src/')
import sys,pickle,numpy as np;pass
import tail as T,rn
from hair import vnormals,SM
R=pickle.load(open('mer_join.pkl','rb'));t=T.tube(R);k=T.fluke();s=T.shells(R);L=T.jewels(R,s);p=T.pearls(L,R);print('尾',len(t['f']),'鰭',len(k['f']),'貝',len(s['f']),'珠',len(L),len(p['f']))
pickle.dump(dict(tube=t,fluke=k,shell=s,pearl=p,L=L),open('mer_tail.pkl','wb'))
v,f=R['v'].copy(),R['f'];n=vnormals(v,f);th=np.arctan2(v[:,0],-(v[:,1]+.02));trunk=np.abs(v[:,0])<.25;d=T.edge(th)-v[:,2];v-=n*(.007*SM(.002,.016,d)*trunk)[:,None]
c=v[f].mean(1);th=np.arctan2(c[:,0],-(c[:,1]+.02));keep=(c[:,2]>T.edge(th)-.09)|(np.abs(c[:,0])>.25)
if len(sys.argv)<2:sys.exit()
sc=rn.scene(430,900,10);rn.light(sc,(-1.6,-2,1.6),90,1.2);rn.light(sc,(2,-1,.4),25,1.6,col=(.75,.85,1));rn.light(sc,(1,2,1),50,.8)
rn.add(sc,v,f[keep],'b',(.78,.6,.52),.45)
for q in R['eyes']:rn.add(sc,q['v'],q['f'],'e',(.8,.78,.75),.1)
rn.add(sc,t['v'],t['f'],'t',(.12,.42,.46),.3);rn.add(sc,k['v'],k['f'],'k',(.45,.68,.74),.3);rn.add(sc,s['v'],s['f'],'s',(.8,.7,.68),.25);rn.add(sc,p['v'],p['f'],'p',(.9,.88,.86),.15)
rn.shots(sc,'/tmp/tail1.jpg',.42,2.6,[0,45,180],fov=20)
sc.render.resolution_y=560;rn.shots(sc,'/tmp/tail2.jpg',1.16,.62,[0,45,180],fov=20)
