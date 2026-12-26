"""魚龍：FreddyFoxFreddy「ichthyosaurus」（CC-BY 4.0）。拉直、減面；游動在頂點著色器裡彎，不用骨架"""
from lib import *
LEN=4.4
def main():
    s=fresh();L=load('ef8609f5');M=[o for o in L if o.type=='MESH'];print([(o.name,len(o.data.vertices),[m.name for m in o.data.materials]) for o in M]);o=join(M,'i_body')
    for q in list(bpy.data.objects):
        if q is not o:bpy.data.objects.remove(q)
    weld(o,.002);P=co(o);lo,hi=P[:,1].min(),P[:,1].max();Y,X,Z=centerline(P,lo,hi,60);Q=straighten(P,Y,X);Q[:,1]-=Q[:,1].min();k=LEN/Q[:,1].max();Q*=k;Q[:,1]-=LEN*.42;mid=Q[np.abs(Q[:,1])<.2][:,2];Q[:,2]-=(mid.min()+mid.max())/2;setco(o,Q);outward(o);smooth(o)
    print('材質',[(m.name,base_image(m).size[:]) for m in o.data.materials]);decimate(o,11000);smooth(o);print('外框',co(o).min(0).round(2),co(o).max(0).round(2))
    atlas(o,{'body':(0,0,1024,1024),'head':(1024,0,1024,1024),'teeth':(2048,0,256,256),'eye1':(2048,256,256,256)},TMP+'icht_d.jpg',2304,1024);mat(o,'skin',TMP+'icht_d.jpg',None,.36)
    vcol(o,np.full((len(o.data.vertices),3),.5));export(TMP+'ichthyosaur.glb',[o])
main()
