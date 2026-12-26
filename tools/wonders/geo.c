/* 秘境地形產生器：有向距離場 → surface nets → 天空可見度與間接光。
   gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC geo.c -o geo.so -lm
   y 向上，水面在 y=0；回傳負值代表岩石內部。 */
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
typedef float F;
#define INL static inline __attribute__((always_inline))
INL F mn(F a,F b){return a<b?a:b;} INL F mx(F a,F b){return a>b?a:b;}
INL F cl(F x,F a,F b){return x<a?a:x>b?b:x;} INL F ss(F a,F b,F x){F t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t);}
INL F mixf(F a,F b,F t){return a+(b-a)*t;}
INL F smin(F a,F b,F k){F h=mx(k-fabsf(a-b),0)/k;return mn(a,b)-h*h*k*.25f;} INL F smax(F a,F b,F k){return -smin(-a,-b,k);}
INL uint32_t hs(int x,int y,int z){uint32_t h=(uint32_t)x*374761393u+(uint32_t)y*668265263u+(uint32_t)z*2246822519u;h=(h^(h>>13))*1274126177u;h^=h>>16;h*=2654435761u;return h^(h>>15);}
INL F h1(int x,int y,int z){return (hs(x,y,z)>>8)*(1.f/16777216.f);}
INL F gr(int x,int y,int z,F a,F b,F c){uint32_t h=hs(x,y,z)&15;F u=h<8?a:b,v=h<4?b:(h==12||h==14?a:c);return((h&1)?-u:u)+((h&2)?-v:v);}
static F ns(F x,F y,F z){int X=(int)floorf(x),Y=(int)floorf(y),Z=(int)floorf(z);F a=x-X,b=y-Y,c=z-Z;
 F u=a*a*a*(a*(a*6-15)+10),v=b*b*b*(b*(b*6-15)+10),w=c*c*c*(c*(c*6-15)+10);
 F p=mixf(gr(X,Y,Z,a,b,c),gr(X+1,Y,Z,a-1,b,c),u),q=mixf(gr(X,Y+1,Z,a,b-1,c),gr(X+1,Y+1,Z,a-1,b-1,c),u);
 F r=mixf(gr(X,Y,Z+1,a,b,c-1),gr(X+1,Y,Z+1,a-1,b,c-1),u),s=mixf(gr(X,Y+1,Z+1,a,b-1,c-1),gr(X+1,Y+1,Z+1,a-1,b-1,c-1),u);
 return mixf(mixf(p,q,v),mixf(r,s,v),w);}
static F fb(F x,F y,F z,int o){F s=0,a=.5f;for(int i=0;i<o;i++){s+=a*ns(x,y,z);F t=x*2.02f+7.1f;x=y*2.02f+3.7f;y=z*2.02f+1.9f;z=t;a*=.5f;}return s;}
static F fbk(F x,F y,F z,int o){F s=0,a=.5f;for(int i=0;i<o;i++){s+=a*ns(x,y,z);x=x*2.03f+7.1f;y=y*2.03f+3.7f;z=z*2.03f+1.9f;a*=.5f;}return s;}
static F rg(F x,F y,F z,int o){F s=0,a=.5f,w=1;for(int i=0;i<o;i++){F n=1-fabsf(ns(x,y,z))*1.6f;n=mx(n,0);n*=n*w;w=cl(n*1.8f,0,1);s+=a*n;x=x*2.03f+7.1f;y=y*2.03f+3.7f;z=z*2.03f+1.9f;a*=.5f;}return s;}
/* 蜂窩：回傳最近與次近距離差（裂隙、節理） */
static F wor(F x,F y,F z){int X=(int)floorf(x),Y=(int)floorf(y),Z=(int)floorf(z);F a=9,b=9;
 for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)for(int k=-1;k<2;k++){int p=X+i,q=Y+j,r=Z+k;F dx=p+h1(p,q,r)-x,dy=q+h1(q,r,p+9)-y,dz=r+h1(r,p,q+31)-z,d=dx*dx+dy*dy+dz*dz;if(d<a){b=a;a=d;}else if(d<b)b=d;}
 return sqrtf(b)-sqrtf(a);}
INL F ell(F x,F y,F z,F a,F b,F c){F k0=sqrtf(x*x/(a*a)+y*y/(b*b)+z*z/(c*c)),k1=sqrtf(x*x/(a*a*a*a)+y*y/(b*b*b*b)+z*z/(c*c*c*c));return k0<1e-4f?-mn(a,mn(b,c)):k0*(k0-1)/k1;}
/* 兩點間的扁圓通道：水平半徑 r→s、垂直半徑比例 v */
static F tun(F x,F y,F z,const F*a,const F*b){F dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],t=cl(((x-a[0])*dx+(y-a[1])*dy+(z-a[2])*dz)/(dx*dx+dy*dy+dz*dz),0,1);
 F r=mixf(a[3],b[3],t),v=mixf(a[4],b[4],t);return ell(x-a[0]-dx*t,y-a[1]-dy*t,z-a[2]-dz*t,r,v,r);}
INL F boxd(F x,F y,F z,F a,F b,F c){x=fabsf(x)-a;y=fabsf(y)-b;z=fabsf(z)-c;return sqrtf(mx(x,0)*mx(x,0)+mx(y,0)*mx(y,0)+mx(z,0)*mx(z,0))+mn(mx(x,mx(y,z)),0);}

/* ---- 1 湖畔溶洞 ---- 入口朝 +z，內部往 −z */
static const F CV[][5]={{0,1.8f,14,7.5f,6.2f},{-1,1.6f,-6,6.2f,5.2f},{-7,1.8f,-26,6.5f,6},{-14,4.5f,-50,17,12.5f},{-8,2.4f,-76,8,6.4f},{4,1.2f,-96,6.5f,5},{17,1.4f,-116,7,5.2f},{26,6.5f,-146,23,18},{15,2.4f,-176,9,7}};
static F cave(F x,F y,F z){
 F wx=x+2.6f*ns(x*.06f,y*.07f,z*.06f)+.8f*ns(x*.21f+4,y*.21f,z*.21f),wz=z+2.6f*ns(x*.06f+30,y*.07f,z*.06f),wy=y+1.1f*ns(x*.09f+60,y*.1f,z*.09f);
 F v=1e3f;for(int i=0;i<8;i++)v=smin(v,tun(wx,wy,wz,CV[i],CV[i+1]),4.5f);
 /* 天窗：大廳頂部塌陷的豎井 */
 F sx=wx-29-.06f*y,sz=wz+150;F sh=sqrtf(sx*sx+sz*sz)-(5.2f+.9f*ns(x*.2f,y*.12f,z*.2f)+.05f*mx(y-18,0));sh=smax(sh,14-y,3);v=smin(v,sh,5);
 F sx2=wx+15,sz2=wz+45;F s2=sqrtf(sx2*sx2*1.6f+sz2*sz2)-1.9f;s2=smax(s2,12-y,2);v=smin(v,s2,2.5f);
 /* 流石帷幕：洞壁垂直溝槽，往下變密 */
 F wa=x+.9f*ns(x*.17f,y*.09f,z*.17f),wb=z+.9f*ns(x*.17f+9,y*.09f,z*.17f);
 F n1=ns(wa*.30f,y*.045f,wb*.30f),n2=ns(wa*.92f,y*.075f,wb*.92f),n3=ns(wa*2.3f,y*.16f+4,wb*2.3f);F big=expf(-11*n1*n1),rib=expf(-13*n2*n2),fine=expf(-12*n3*n3); /* 圓滑的流石肋條 */
 F ph=y*.62f+1.7f*ns(x*.13f,y*.05f,z*.13f)+.5f*ns(x*.45f,2,z*.45f),st=ph-floorf(ph);F shelf=(1-st)*st*st*3.2f*ss(-.15f,.3f,ns(x*.09f+5,y*.07f,z*.09f)); /* 流石一階階往外鼓、下緣收成裙邊 */
 F low=ss(17,2.5f,y);v+=(.90f*big+.40f*rib+.12f*fine)*(.35f+.65f*low)+.62f*shelf*low+.30f*fbk(x*.5f,y*.4f,z*.5f,4)-.42f;
 v+=.10f*ss(.22f,0,wor(x*.8f,y*.8f,z*.8f))*ss(6,14,y); /* 洞頂溶蝕小窩 */
 /* 河岸：右側留一條淺灘 */
 F bed=-3.4f+1.5f*ns(x*.08f,0,z*.08f)+.5f*ns(x*.3f,3,z*.3f);
 F isl=ell(x-31,y+1.2f,z+153,9.5f,3.4f,7);bed=y-bed;bed=smin(bed,isl+.35f*fbk(x*.4f,y*.4f,z*.4f,3),1.6f);
 bed=smin(bed,ell(x+27,y+1.6f,z+53,6,3.2f,8)+.3f*fbk(x*.4f,y*.4f,z*.4f,3),1.5f);
 F void_=smax(v,-bed,1.0f);
 /* 大型石柱 */
 static const F C[][4]={{-20,-42,1.5f,.8f},{-6,-58,1.1f,.55f},{-24,-60,1.9f,1},{12,-146,1.7f,.9f},{38,-138,2.2f,1.1f},{34,-162,1.5f,.8f},{18,-160,1.2f,.6f},{43,-150,1.3f,.7f},{16,-134,1.1f,.55f}};
 F col=1e3f;for(int i=0;i<9;i++){F cx=x-C[i][0]-.5f*ns(y*.12f,i*9.f,0),cz=z-C[i][1]-.5f*ns(y*.12f,i*9.f,5);F d=sqrtf(cx*cx+cz*cz);if(d>9){col=mn(col,d-7);continue;}F an=atan2f(cz,cx);
  F top=C[i][2]*2.2f*ss(4,17,y)+C[i][2]*1.8f*ss(3.5f,-3,y),r=C[i][3]+top*.75f+.16f*sinf(an*9+1.7f*ns(y*.3f,i,0)*3)+.045f*sinf(y*8+3*ns(an,y*.5f,i))+.22f*ns(an*1.6f,y*.35f,i*3.f);col=mn(col,(d-r)*.8f);}
 void_=smax(void_,-col,1.6f);
 /* 外部山體 */
 F hx=x-8,hz=z+88;
 /* 喀斯特孤峰群：六座高低、粗細、朝向都不同的陡峰，從同一片低矮的岩座長出來。以前是一個橢圓球，遠看像綠色的半顆球 */
 static const F PK[][6]={{-22,-94,34,72,.5f,1.28f},{34,-52,26,50,2.1f,1.2f},{31,-143,42,62,1.1f,1.12f},{-37,-40,21,35,2.7f,1.22f},{54,-14,13,19,.2f,1.15f},{-45,-152,25,46,.9f,1.18f},{2,-14,20,25,1.5f,1.25f},{2,-66,24,33,.1f,1.1f}};
 F e=ell(hx,y+6,hz,74,25,99);
 for(int i=0;i<8;i++){const F*t=PK[i];F cs=cosf(t[4]),sn=sinf(t[4]),dx=x-t[0],dz=z-t[1];if(dx*dx+dz*dz>(t[2]*2.f+16)*(t[2]*2.f+16))continue;
  F u=(dx*cs+dz*sn)/t[5],w=(-dx*sn+dz*cs)*t[5],bx=u+6.f*ns(x*.032f+i*11,y*.02f,z*.032f)+2.f*ns(x*.09f,y*.035f,z*.09f+i*5),bz=w+6.f*ns(x*.032f+50,y*.02f,z*.032f+i*7)+2.f*ns(x*.09f+31,y*.035f,z*.09f);
  F lean=1+.16f*ns(y*.05f,i*3.7f,2),rho=sqrtf(bx*bx+bz*bz)/(t[2]*lean),yy=mx(y,0)/(t[3]*(1+.22f*ns(x*.055f,i*5.f,z*.055f)));F k=powf(powf(rho,2.5f)+powf(yy,1.75f),1/2.1f);
  e=smin(e,(k-1)*mn(t[2],t[3])*.78f,4);}
 e=smax(e,(sqrtf(hx*hx/(75*75)+hz*hz/(100*100))-1)*75,7); /* 岸線不超出原本的範圍，航道不變 */
 F ridge=5.5f*rg(x*.028f,y*.02f,z*.028f,3)+2.2f*fbk(x*.09f,y*.05f,z*.09f,3);F lay=y*.21f+1.1f*ns(x*.028f,0,z*.028f),lf=lay-floorf(lay);F strata=1.25f*ss(0,.10f,lf)*ss(1,.42f,lf)*(.5f+.9f*fabsf(ns(x*.04f,floorf(lay)*3.f,z*.04f)))-.5f; /* 石灰岩層理：一層層外凸的岩簷 */
 strata=-strata;
 strata*=(.25f+.75f*ss(-.15f,.35f,ns(x*.03f+7,y*.03f,z*.03f)))*(1-.75f*ss(26,52,y)); /* 岩層只在部分崖面露出來，不是一圈圈的千層糕 */
 F hill=e*.85f-ridge*(.55f+.45f*ss(4,30,y))*(1-.5f*ss(40,62,y))+strata+.7f*ss(.1f,0,wor(x*.07f,y*.02f,z*.07f))+1.5f*fabsf(ns(x*.15f,y*.025f,z*.15f))-3.1f*rg(x*.05f,y*.022f,z*.05f,3)-1.15f*rg(x*.17f,y*.05f,z*.17f,3)+.42f*fabsf(ns(x*.62f,y*.07f,z*.62f))-.35f*fbk(x*.5f,y*.5f,z*.5f,3)+2.1f+1.9f*expf(-((y-.8f)/1.2f)*((y-.8f)/1.2f));
 hill=smax(hill,-(z-19+4*ns(x*.06f,y*.05f,1))*-1.f,4); /* 正面削成崖 */
 F g=smin(hill,y+3.6f-.9f*ns(x*.05f,0,z*.05f),1);
 return smax(g,-void_,1.1f);}

/* ---- 2 喀斯特峰林 ---- */
typedef struct{F x,z,r,h,sx;}Tw;static Tw TW[64];static int TN=0;
void set_towers(const F*d,int n){TN=n>64?64:n;for(int i=0;i<TN;i++){TW[i].x=d[i*5];TW[i].z=d[i*5+1];TW[i].r=d[i*5+2];TW[i].h=d[i*5+3];TW[i].sx=d[i*5+4];}}
static F karst(F x,F y,F z){F bed=y+7-2*ns(x*.03f,0,z*.03f);F d=1e3f;
 for(int i=0;i<TN;i++){Tw t=TW[i];F a=t.sx,cs=cosf(a),sn=sinf(a),dx=x-t.x,dz=z-t.z;F far=sqrtf(dx*dx+dz*dz)-t.r*1.5f;if(far>14){d=mn(d,far-6);continue;}
  F u=(dx*cs+dz*sn)*.82f,w=(-dx*sn+dz*cs)*1.18f;F px=u+4.2f*ns(x*.045f,y*.03f,z*.045f+i*7),pz=w+4.2f*ns(x*.045f+50,y*.03f,z*.045f+i*7);
  F rho=sqrtf(px*px+pz*pz)/t.r,yy=mx(y,0)/t.h;F k=powf(powf(rho,3.f)+powf(yy,3.6f),1/3.f);F e=(k-1)*mn(t.r,t.h)*.72f;
  d=smin(d,e,3);}
 if(d<14){F flute=ns(x*.17f+.6f*ns(y*.05f,x*.05f,3),y*.022f,z*.17f);d-=2.3f*rg(x*.055f,y*.03f,z*.055f,3)-.8f;d+=1.25f*fabsf(flute);
  d+=1.3f*ss(.16f,0,wor(x*.075f,y*.03f,z*.075f));d+=.35f*fbk(x*.33f,y*.25f,z*.33f,2);
  F nt=(y-.9f)/1.5f;d+=2.4f*expf(-nt*nt); /* 潮蝕凹槽 */
  {F lay=y*.155f+1.25f*ns(x*.022f,0,z*.022f),lf=lay-floorf(lay);d-=1.7f*ss(0,.12f,lf)*ss(1,.40f,lf)*fabsf(ns(x*.035f,floorf(lay)*3.f,z*.035f))*1.9f*ss(3,9,y)-.35f;} /* 層理岩簷：寬窄不一、有時中斷 */
  d-=.85f*rg(x*.16f,y*.045f,z*.16f,3)-.30f;d+=.42f*fabsf(ns(x*.62f,y*.055f,z*.62f))-.12f;d-=.30f*fbk(x*.55f,y*.45f,z*.55f,3);
  /* 兩座穿洞 */
  F t1[5]={-2,1,46,9,10.5f},t2[5]={6,1,10,8,10};d=smax(d,-tun(x+1.5f*ns(x*.1f,y*.1f,z*.1f),y,z,t1,t2),2.2f);}
 return smin(d,bed,2);}

/* ---- 3 藍洞 ---- 入口 +z */
static F grot(F x,F y,F z){F e=ell(x,y+4,z+14,66,37,50);
 e=e*.9f-5*rg(x*.035f,y*.03f,z*.035f,3)-1.8f*fbk(x*.1f,y*.06f,z*.1f,3)+1.f*ss(.14f,0,wor(x*.1f,y*.06f,z*.1f))+.5f*sinf(y*.8f+2*ns(x*.05f,0,z*.05f))+2.2f*expf(-((y-1)/1.4f)*((y-1)/1.4f));
 {F lay=y*.24f+1.1f*ns(x*.03f,0,z*.03f),lf=lay-floorf(lay);e-=1.0f*ss(0,.12f,lf)*ss(1,.42f,lf)*fabsf(ns(x*.05f,floorf(lay)*3.f,z*.05f))*1.8f-.25f;}e-=.55f*rg(x*.2f,y*.06f,z*.2f,3)-.2f;e+=.30f*fabsf(ns(x*.8f,y*.08f,z*.8f));
 e=smax(e,z-31+3*ns(x*.08f,y*.08f,2),3);
 F wx=x+1.4f*ns(x*.1f,y*.1f,z*.1f),wy=y+.8f*ns(x*.12f+9,y*.12f,z*.12f),wz=z+1.4f*ns(x*.1f,y*.1f+7,z*.1f);
 F a[5]={0,.4f,40,5.4f,4.5f},b[5]={-.6f,.5f,-3,5.6f,4.9f};F v=tun(wx,wy,wz,a,b); /* 通道一直伸進大廳，頸部才不會窄到船過不去 */
 v=smin(v,ell(wx+2,wy-.5f,wz+15,24,10.5f,17),3.5f);v=smin(v,ell(wx-17,wy-.2f,wz+30,9,6,8),3);
 F u1[5]={-15,-5.5f,-10,6,3.2f},u2[5]={-24,-6,40,8,3.6f};v=smin(v,tun(wx,wy,wz,u1,u2),1.5f);
 {F wa=x+.8f*ns(x*.2f,y*.1f,z*.2f),wb=z+.8f*ns(x*.2f+9,y*.1f,z*.2f),n1=ns(wa*.42f,y*.09f,wb*.42f),n2=ns(wa*1.2f,y*.14f,wb*1.2f);v+=.55f*expf(-10*n1*n1)+.24f*expf(-12*n2*n2)-.22f+.36f*fbk(x*.5f,y*.5f,z*.5f,4);} /* 藍洞內壁：被海浪磨圓的肋條 */
 F shelf=ell(x+9,y+.9f,z+30,8,2.6f,4);v=smax(v,-(shelf+.25f*fbk(x*.5f,y*.5f,z*.5f,2)),.8f);
 return smax(smin(e,y+9.5f-ns(x*.05f,0,z*.05f),2),-v,.9f);}

/* ---- 4 天門海拱 ---- */
static F arch(F x,F y,F z){F ax=x+7*ns(x*.012f,0,4),b=z-10*sinf(x*.02f);F top=40+9*ns(x*.02f,0,z*.02f)-16*ss(40,118,x);
 F wid=17+8*ns(x*.025f,8,0)+18*ss(-40,-120,x);F e=smax(fabsf(b)-wid+.10f*y,y-top,5);e=smax(e,x-112,6);e=smax(e,-146-x+5*ns(z*.05f,y*.03f,2)+.12f*y,9); /* 內陸端也收成崖壁，繞到背後不會看到切面 */
 F dn=x-142,dz=z-7;F need=sqrtf(dn*dn+dz*dz)-(10.5f-.17f*y+1.2f*ns(y*.12f,3,1));need=smax(need,y-47,2);e=smin(e,need,2);
 F st=0;{F q=y*.26f+1.5f*ns(x*.014f,y*.05f,z*.014f)+.5f*ns(3,y*.35f,9);int L=(int)floorf(q);F f=q-L;st=(.25f+.95f*h1(L,3,3))*ss(0,.12f,f)*ss(1,.8f,f)*(.55f+.9f*fabsf(ns(x*.05f,y*.1f,z*.05f)));} /* 水平岩層 */
 e-=st;e-=3.4f*rg(x*.032f,y*.014f,z*.032f,4)-1.2f;e+=1.5f*fabsf(ns(x*.13f,y*.02f,z*.13f));e+=.9f*ss(.13f,0,wor(x*.07f,y*.025f,z*.07f));e+=.55f*ss(.11f,0,wor(x*.15f,y*.10f,z*.15f));e-=.45f*rg(x*.19f,y*.10f,z*.19f,3)-.16f;e+=.22f*fabsf(ns(x*.7f,y*.06f,z*.7f));e+=.34f*fbk(x*.4f,y*.4f,z*.4f,3);
 F px=(x-66)/15.5f,py=(y+3)/(27.f);F v=(powf(powf(fabsf(px),2.4f)+powf(fabsf(py),2.4f),1/2.4f)-1)*13;v+=.7f*fbk(x*.16f,y*.16f,z*.16f,3)*2;e=smax(e,-v,2.5f);
 F p2=(x+18)/7.5f,q2=(y+2)/12.5f;F v2=(sqrtf(p2*p2+q2*q2)-1)*7;v2=smax(v2,-(z-1),3);e=smax(e,-(v2+.8f*fbk(x*.2f,y*.2f,z*.2f,2)),1.5f);
 e+=1.7f*expf(-((y-.7f)/1.2f)*((y-.7f)/1.2f));
 F beach=y-(2.4f*ss(34,12,z)*ss(-112,-60,x)*ss(30,-20,x)-3.2f+.5f*ns(x*.05f,0,z*.05f));F reefp=y+5-1.5f*ns(x*.04f,0,z*.04f);
 (void)ax;return smin(smin(e,beach*.8f,1.5f),reefp,1);}

/* ---- 5 白練峽灣 ---- 開口 +z */
static F fjord(F x,F y,F z){F c=26*sinf(z*.0085f)+9*sinf(z*.021f+1);F ends=ss(-190,-268,z);F w=58+10*ns(z*.012f,2,0)-26*ends;
 F ax=fabsf(x-c);F but=rg(x*.008f+3,0,z*.0105f,3)*30-13+9*ns(x*.03f,y*.004f,z*.03f);F t=(ax-w+but)/(92+20*ns(x*.01f,7,z*.01f));F hh=172+46*ns(x*.006f,1,z*.006f)+34*ns(x*.014f,5,z*.014f);hh*=1-.78f*ss(120,255,z);
 F tt=cl(t,0,1);F H=-22+(hh+22)*(1-powf(1-tt,2.35f));H=mixf(H,mx(H,140*ss(-216,-276,z)),ends);
 { /* 外側也是山坡與斷崖：船可以繞到背後，不能是空殼 */
  F nz=15*ns(x*.013f,3,z*.013f)+7*ns(x*.034f,5,z*.034f);F ox=(fabsf(x)-184+nz)/74,ob=(-z-282+nz*.7f)/48,of=(z-204+nz*.9f)/42;F oe=smax(smax(ox,ob,.18f),of,.18f);H=mn(H,-24+224*powf(cl(1-oe,0,1),.60f));}
 F d=(y-H)*.42f;
 d-=7.f*(rg(x*.014f,y*.005f,z*.014f,4)-.5f);d-=3.4f*rg(x*.05f,y*.014f,z*.05f,4);d+=2.2f*fabsf(ns(x*.06f,y*.007f,z*.06f));d+=1.1f*ss(.1f,0,wor(x*.035f,y*.01f,z*.035f));
 F q=y*.05f+1.9f*ns(x*.012f,y*.01f,z*.012f);int L=(int)floorf(q);F f=q-L;d-=2.4f*h1(L,1,1)*ss(0,.2f,f)*ss(1,.5f,f)*ss(-.1f,.35f,ns(x*.02f,y*.02f,z*.02f+4));
 d+=.5f*fbk(x*.2f,y*.15f,z*.2f,2);return mn(d,y+30);}

/* ---- 6 冰洋 ---- */
static const F IB[][8]={/* x,z,rx,h,rz,rot,type,seed */
 {-10,-20,34,30,22,.4f,2,1},{75,-70,46,17,34,-.3f,0,2},{-95,-60,26,44,22,1.1f,1,3},{-60,60,18,16,14,.2f,1,4},{95,45,30,12,24,.8f,0,5},{30,95,12,8,10,0,3,6},{-140,35,40,15,30,.5f,0,7},{140,-20,16,26,14,2,1,8},{-35,-125,38,36,26,.1f,1,9},{45,-150,24,14,20,.9f,0,10},{-120,-140,20,24,18,1.6f,1,11},{10,45,7,4,6,.3f,3,12},{55,20,8,5,7,1,3,13},{-30,20,6,3.4f,8,2,3,14},{-75,120,14,9,12,.7f,3,15},{120,110,18,20,14,.2f,1,16}};
static F ice(F x,F y,F z){F d=1e3f;
 for(int i=0;i<16;i++){const F*b=IB[i];F dx=x-b[0],dz=z-b[1];F R=mx(b[2],b[4]);F far=sqrtf(dx*dx+dz*dz)-R*1.35f;if(far>10){d=mn(d,far-3);continue;}
  F cs=cosf(b[5]),sn=sinf(b[5]),u=dx*cs+dz*sn,w=-dx*sn+dz*cs;F sd=b[7]*13.7f;int ty=(int)b[6];F e;
  u+=2.4f*ns(x*.06f,y*.05f+sd,z*.06f);w+=2.4f*ns(x*.06f+20,y*.05f+sd,z*.06f);
  if(ty==0){F q=powf(powf(fabsf(u/b[2]),4.f)+powf(fabsf(w/b[4]),4.f),.25f);e=(q-1)*mn(b[2],b[4]);e=smax(e,y-b[3]-.06f*u-1.2f*ns(x*.05f,0,z*.05f),1.2f);}
  else if(ty==3){e=ell(u,y+b[3]*.5f,w,b[2],b[3]*1.4f,b[4]);}
  else{F q=sqrtf(u*u/(b[2]*b[2])+w*w/(b[4]*b[4]));F cu=u*.13f+sd,cw=w*.13f;int CI=(int)floorf(cu+.25f*ns(w*.2f,sd,0)),CJ=(int)floorf(cw+.3f*ns(u*.2f,sd,4));F ch=h1(CI,CJ,i);F rd=mx(0,1-1.05f*sqrtf((u/b[2]-.18f)*(u/b[2]-.18f)*1.7f+w*w/(b[4]*b[4])*1.3f));F pk=b[3]*(.26f+(.42f+.42f*ch)*powf(rd,.6f))+b[3]*.22f*rg(u*.05f+sd,0,w*.05f,3)-.18f*b[3]*(1-rd)*ch;e=smax((q-1)*mn(b[2],b[4]),(y-pk)*.55f,1.2f);
   /* 斜切面 */for(int k=0;k<7;k++){F a=6.283f*h1(i,k,3),nx=cosf(a)*.8f,nz=sinf(a)*.8f;F pl=u*nx+w*nz+y*.55f-(.62f+.5f*h1(i,k,8))*mn(b[2],b[4])-b[3]*.42f;e=smax(e,pl*.9f,.8f);}}
  if(ty==2){F px=(u-3)/11.5f,py=(y+2)/17.5f;F v=(powf(powf(fabsf(px),2.2f)+powf(fabsf(py),2.2f),1/2.2f)-1)*10;e=smax(e,-(v+.7f*ns(x*.2f,y*.2f,z*.2f)),2.6f);}
  F sc=ns(x*.32f+sd,y*.32f,z*.32f);e+=.42f*sc*sc*2-.2f; /* 融冰淺凹 */ e+=.5f*fabsf(ns(u*.4f+sd,y*.03f,w*.4f))*ss(b[3],0,y);
  F nt=(y-.35f)/.7f;e+=1.5f*expf(-nt*nt);d=smin(d,e,.6f);}
 return d;}

/* ---- 7 火山 ---- 對照夏威夷基拉韋厄海岸：一層層疊上去的繩狀熔岩、海邊十公尺上下的碎屑崖、內陸的火山渣錐 */
static const F VA[3]={1.15f,2.35f,-.5f};
INL F vang(F r,int i){return VA[i]+.30f*ns(r*.018f,i*5.f,0)+.13f*ns(r*.05f,i*5.f,3);}
INL F wrap(F d){return d>3.14159f?d-6.28318f:d<-3.14159f?d+6.28318f:d;}
/* 熔岩河：0 沒有、1 河心。b 是到最近那條河心的距離（以河寬為單位），做堤岸用 */
static F river(F r,F a,F*b){F m=0;*b=9;for(int i=0;i<3;i++){F w=(1.7f+r*.017f)*(.85f+.5f*ns(r*.06f,i,9)),q=fabsf(wrap(a-vang(r,i)))*r/w;*b=mn(*b,q+(i==2?6*ss(96,120,r):0));m=mx(m,ss(1.15f,.60f,q)*ss(14,24,r)*(i==2?ss(118,96,r):1));}return m;}
F lava_mask(F x,F z){F r=sqrtf(x*x+z*z),a=atan2f(z,x),b;return mx(river(r,a,&b),ss(15.5f,12.5f,r));}
static F vcoast(F a){F c=cosf(a),s=sinf(a);return 178+22*ns(c*1.6f,s*1.6f,2)+9*ns(c*5,s*5,7);}
/* 出海口：熔岩一層層披下來，崖緣是圓的 */
INL F vmouth(F r,F a){F k=0;for(int i=0;i<2;i++){F d=fabsf(wrap(a-vang(178,i)))*r;k=mx(k,ss(24,9,d));}return k;}
void volc_coast(const F*p,int n,F*o){for(int i=0;i<n;i++)o[i]=vcoast(atan2f(p[i*3+2],p[i*3]));}
void volc_mouths(F*o){for(int i=0;i<2;i++)o[i]=vang(178,i);}
static F volcH(F x,F z,F r,F a,F s,F k){F c=cosf(a),n=sinf(a),t=cl(s/150,0,1);
 F H=9.f+7.5f*ns(c*1.7f,n*1.7f,11)+3.f*ns(c*4.6f,n*4.6f,2)-1.4f*k+25*powf(t,1.15f)+82*powf(cl(1-(r-21)/122,0,1),1.17f);H=mx(H,4.2f+.04f*s);
 /* 山腰的寄生火山渣丘：不讓整座山左右對稱 */
 static const F PC[3][4]={{104,31,34,17},{-92,-62,27,12},{-58,96,22,8}};for(int i=0;i<3;i++){F dx=x-PC[i][0],dz=z-PC[i][1],d=sqrtf(dx*dx+dz*dz)+2.4f*ns(x*.06f,i,z*.06f);H+=PC[i][3]*powf(cl(1-d/PC[i][2],0,1),.95f)-PC[i][3]*.42f*ss(PC[i][2]*.30f,0,d);}
 F gul=rg(c*2.9f+.5f*ns(r*.03f,2,0),n*2.9f,r*.006f,3);H-=(1-gul)*3.0f*ss(26,60,r)*ss(150,96,r);
 /* 一道道流下來又凝固的熔岩：邊緣厚，頂面起伏；愈靠海愈寬 */
 for(int i=0;i<5;i++){F q=ns(c*(4.2f+i*2.2f)+i*7.3f+.55f*ns(r*.035f,i,1),n*(4.2f+i*2.2f)+.4f*ns(r*.05f,i,4),r*(.010f+.004f*i)+i*9.1f);H+=(1.75f-.24f*i)*(ss(.02f,.085f,q)-.35f)*ss(30,58,r);}
 F b,m=river(r,a,&b);H+=-1.9f*m*ss(20,30,r)+1.15f*expf(-((b-1.55f)/.42f)*((b-1.55f)/.42f))*ss(26,40,r);
 F cr=ss(24.5f,16,r);H=mixf(H,92+.8f*ns(x*.1f,0,z*.1f),cr);H+=ss(36,25,r)*ss(17,23,r)*(5.f*ns(c*1.25f+4.f,n*1.25f,1)+1.3f*ns(c*4.f,n*4.f,6));
 return H+1.5f*fbk(x*.055f,0,z*.055f,3)*ss(20,36,r)+.75f*rg(x*.13f+2*ns(x*.03f,0,z*.03f),3,z*.13f,3)*ss(150,30,s);}
static F volc(F x,F y,F z){F r=sqrtf(x*x+z*z);if(r<1e-3f)r=1e-3f;F a=atan2f(z,x),c=x/r,n=z/r,co=vcoast(a),s=co-r;if(s<-30)return mn(-s-22,y+14);
 F k=vmouth(r,a),H=volcH(x,z,r,a,s,k),top=(y-H)*mixf(.86f,.66f,ss(120,60,r));if(s>34)return mn(top,y+14)-.22f*fbk(x*.3f,y*.3f,z*.3f,2);
 /* 海崖：垂直的岩壁，硬的熔岩層凸出來、鬆的渣層凹進去；一段一段崩落成凹灣和突出的岩柱 */
 F q=y*.34f+1.7f*ns(c*5,n*5,y*.05f)+.55f*ns(x*.09f,y*.12f,z*.09f)+.22f*ns(x*.4f,y*.2f,z*.4f);int L=(int)floorf(q);F f=q-L,hard=ss(0,.07f,f)*ss(1,.45f,f)*(.10f+1.05f*h1(L,7,3)*ss(-.30f,.35f,ns(x*.035f+L*3.7f,2,z*.035f)));
 F bay=8.f*ss(.02f,.40f,ns(c*8.5f+3,n*8.5f,5))+3.8f*rg(c*12,n*12,y*.02f,3),rib=1.7f*fabsf(ns(x*.17f,y*.025f,z*.17f))+.8f*ss(.16f,0,wor(x*.16f,y*.10f,z*.16f));
 F chunk=1.15f*(fabsf(ns(x*.19f,y*.30f,z*.19f))+.5f*fabsf(ns(x*.43f+5,y*.62f,z*.43f))),w=-s+(bay+rib+chunk-3.4f)*(1-.72f*k)-hard*(1-.65f*k)+.75f*fbk(x*.5f,y*.6f,z*.5f,4)+k*(2.8f*ss(2,11,y)-1.4f)-.13f*(y-4)*(1-k);
 F d=smax(w*.86f,top,mixf(1.3f,6.5f,k));
 { /* 熔岩管的洞口：黑色的圓洞，有的還在流 */
  static const F TB[7][3]={{-2.62f,4.4f,2.3f},{-1.12f,3.6f,1.9f},{.36f,5.2f,2.6f},{1.83f,3.2f,1.7f},{2.86f,4.8f,2.2f},{-1.78f,5.6f,1.6f},{.72f,2.9f,1.5f}};
  for(int i=0;i<7;i++){F t=wrap(a-TB[i][0])*r;if(fabsf(t)>7||s>15)continue;F e=sqrtf(t*t+(y-TB[i][1])*(y-TB[i][1])*1.35f)-TB[i][2]-.35f*ns(x*.5f,y*.5f,z*.5f);d=smax(d,-smax(e,s-13,1.5f),.6f);}}
 { /* 海拱：崖頂伸出去的熔岩橋，底下被浪掏空 */
  F t=wrap(a+2.02f)*r;if(fabsf(t)<22){F o=-s,wd=5.2f+1.1f*ns(o*.2f,y*.12f,3)+.05f*(12-y),sl=smax(smax(fabsf(t)-wd,o-17.5f-1.2f*ns(t*.2f,y*.2f,1),1.4f),y-H+.6f*fabsf(ns(x*.2f,0,z*.2f))+.035f*o*o*.35f,1.6f);sl-=hard*.6f-.3f;
   F u=(o-6.2f)/4.9f,v=(y+1)/8.8f,hole=(powf(powf(fabsf(u),2.3f)+powf(fabsf(v),2.3f),1/2.3f)-1)*4.6f+.5f*ns(x*.3f,y*.3f,z*.3f);d=smax(smin(d,sl,1.4f),-hole,1.f);}}
 { /* 崖腳的落石堆：大塊大塊的，浪打得到 */
  F tl=ss(-.05f,.30f,ns(c*9.5f,n*9.5f,17))*(1-k);if(tl>.01f&&s<8){F B=1e3f;const F g=2.7f;int X=(int)floorf(x/g),Z=(int)floorf(z/g);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){int p=X+i,o=Z+j;F bx=(p+.2f+.6f*h1(p,o,5))*g,bz=(o+.2f+.6f*h1(o,p,6))*g,rr=.55f+1.15f*h1(p,o,8);F br=sqrtf(bx*bx+bz*bz),bs=vcoast(atan2f(bz,bx))-br,by=-1.5f+2.3f*ss(-8,1,bs)*tl;if(bs<-9||h1(p,o,11)>.35f+.6f*tl)continue;
    F e=ell(x-bx,y-by,z-bz,rr*(1+.35f*h1(p,o,2)),rr*(.62f+.3f*h1(p,o,3)),rr);e=mx(e,((x-bx)*(h1(p,o,21)-.5f)+(y-by)*.8f+(z-bz)*(h1(p,o,22)-.5f))*.95f-rr*.52f);B=smin(B,e,.25f);}
   d=smin(d,B+.10f*fbk(x*1.1f,y*1.1f,z*1.1f,2),.3f);}}
 F nt=(y-.5f)/.9f;d+=.8f*expf(-nt*nt)*(1-.6f*k);                       /* 浪蝕的凹槽 */
 return mn(d,y+14);}

/* ---- 8 洞穴裝飾（單件） ---- 懸掛件 y=0 為洞頂、往下長；石筍 y=0 為地面、往上長 */
static F drip(F x,F y,F z,F r0,F L,F sd){/* 往 -y 長 */F t=cl(-y/L,0,1);x+=.10f*r0*ns(y*1.3f,sd,0);z+=.10f*r0*ns(y*1.3f,sd,7);F a=atan2f(z,x);
 F r=r0*(powf(1-t,.62f)*.62f+.30f*expf(-t*9)+.055f);r*=1+.075f*sinf(-y*(9/r0*.28f)+1.6f*ns(a,y,sd))+.05f*sinf(a*7+sd+2*ns(y*.6f,sd,2));F d=sqrtf(x*x+z*z)-r;d=smax(d,-(y+L),.05f);return smax(d,y-.25f,.1f)*.8f;}
static F speleo(int k,F x,F y,F z){F d=1e3f;
 if(k==0){d=drip(x,y,z,.52f,3.6f,1);d=smin(d,drip(x-.46f,y,z-.1f,.26f,1.5f,2),.22f);d=smin(d,drip(x+.36f,y,z-.38f,.3f,2.0f,3),.22f);d=smin(d,drip(x+.1f,y,z+.5f,.2f,1.0f,4),.2f);}
 else if(k==1){for(int i=0;i<15;i++){F a=i*2.399f,r=.17f*sqrtf(i);d=smin(d,drip(x-r*cosf(a)*1.25f,y,z-r*sinf(a)*.8f,.13f+.12f*h1(i,1,1),.7f+2.0f*h1(i,2,5)*h1(i,4,5),i+10.f),.12f);}}
 else if(k==2){/* 石簾 */F wv=.34f*sinf(x*2.3f)+.16f*sinf(x*5.1f+1);F bot=-1.9f-.75f*sinf(x*1.1f+.6f)-.18f*fabsf(sinf(x*7));F th=.075f+.05f*fabsf(sinf(x*13+wv*3))+.22f*ss(-.5f,0,y);d=fabsf(z-wv*(1-.25f*y*-.3f))-th;d=smax(d,bot-y,.08f);d=smax(d,fabsf(x)-1.7f-.1f*y,.15f);d=smax(d,y-.25f,.1f);d*=.55f;}
 else if(k==3){/* 石筍：流石一層層裹上去，層次寬窄不一、有直向的水溝，旁邊黏著兩根小的。以前是等距的圓盤，像鮮奶油 */
  F h=2.7f,sx=x+.10f*ns(y*.9f,3,1),sz=z+.10f*ns(y*.9f,9,4),a=atan2f(sz,sx),t=cl(y/h,0,1);F r=.56f*powf(1-t,.8f)+.13f+.34f*expf(-y*2.2f);
  F q=y*2.1f+1.1f*ns(sx*1.6f,y*.5f,sz*1.6f),f=q-floorf(q);r+=.045f*(1-f)*(.3f+1.4f*fabsf(ns(floorf(q)*3.1f,a,2)))*(1-.5f*t);r+=.055f*ns(a*1.9f,y*.35f,6)+.028f*ns(a*5.f,y*.5f,1)-.018f*rg(a*3.f,y*.3f,5,2);
  d=sqrtf(sx*sx+sz*sz)-r;d=smax(d,y-h,.26f);d=smax(d,-y-.4f,.1f);d*=.7f;
  static const F Q[2][4]={{.72f,-.25f,.27f,1.25f},{-.48f,.55f,.20f,.8f}};for(int i=0;i<2;i++){F x2=x-Q[i][0]+.05f*ns(y*2,i,0),z2=z-Q[i][1],a2=atan2f(z2,x2);F r2=Q[i][2]*powf(1-cl(y/Q[i][3],0,1),.7f)+.07f+.18f*expf(-y*3)+.03f*ns(a2*2,y,i+4.f);F d2=smax(sqrtf(x2*x2+z2*z2)-r2,y-Q[i][3],.14f);d2=smax(d2,-y-.4f,.1f);d=smin(d,d2*.7f,.24f);}}
 else if(k==4){/* 矮胖石筍：歪斜的土丘，邊緣有流掛 */F a=atan2f(z,x),r=sqrtf(x*x+z*z);F h=1.05f+.16f*ns(x*1.1f,2,z*1.1f);F R=1.02f-.34f*y+.10f*ns(a*1.4f,y*.8f,1)+.05f*ns(a*4.f,y*1.2f,5);d=smax(r-R,y-h-.16f*ns(x*1.7f,0,z*1.7f),.5f);d=smax(d,-y-.4f,.1f);F q=y*3+.9f*ns(x*1.3f,y*.6f,z*1.3f);F f=q-floorf(q);d+=.030f*f-.02f*rg(a*3.f,y*.5f,2,2);d*=.7f;}
 else{/* 巨型鐘乳 */d=drip(x,y,z,1.15f,6.4f,21);for(int i=0;i<7;i++){F a=i*.9f+.3f;d=smin(d,drip(x-cosf(a)*(.7f+.3f*h1(i,7,7)),y,z-sinf(a)*(.7f+.3f*h1(i,8,7)),.34f,1.6f+2.4f*h1(i,9,2),i+30.f),.4f);}}
 return d-.012f*fbk(x*6,y*3,z*6,2);}

/* ---- 動物（公尺，頭朝 +z） ---- */
static F blade(F x,F y,F z,const F(*P)[4],int n,F th){/* 折線葉片：P=x,z,半寬,y */F best=1e3f;for(int i=0;i<n-1;i++){F ax=P[i][0],az=P[i][1],bx=P[i+1][0],bz=P[i+1][1],dx=bx-ax,dz=bz-az,t=cl(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);F w=mixf(P[i][2],P[i+1][2],t),Y=mixf(P[i][3],P[i+1][3],t);F d=sqrtf((x-ax-dx*t)*(x-ax-dx*t)+(z-az-dz*t)*(z-az-dz*t));F k=d/w;F hh=th*sqrtf(mx(0,1-k*k*.9f))*(.45f+.55f*w/.13f);F e=mx(d-w,fabsf(y-Y)-hh);best=smin(best,e*.75f,.03f);}return best;}
static F turtle(F x,F y,F z){F ax=fabsf(x);F tp=1-.30f*ss(-.05f,-.52f,z)-.06f*ss(.25f,.5f,z);F sh=ell(ax/tp,y-.045f,z+.02f,.385f,.175f,.50f);sh=smax(sh,-(y+.055f+.02f*cosf(ax*5)),.05f);sh-=.010f*ss(.05f,0,ax)*ss(0,.1f,y);sh+=.006f*fabsf(sinf(z*16))*ss(.30f,.37f,ax/tp);
 F pl=ell(ax,y+.045f,z,.30f,.055f,.40f);F b=smin(sh,pl,.03f);F nk=ell(ax,y+.005f,z-.50f,.105f,.085f,.16f);F hd=ell(ax,y-.02f,z-.665f,.082f,.082f,.115f);hd=smin(hd,ell(ax,y+.012f,z-.755f,.045f,.045f,.055f),.035f);b=smin(b,smin(nk,hd,.05f),.045f);
 F ey=sqrtf((ax-.069f)*(ax-.069f)+(y-.035f)*(y-.035f)+(z-.712f)*(z-.712f))-.0165f;b=smin(b,ey,.008f);
 static const F FF[6][4]={{.27f,.31f,.105f,-.015f},{.44f,.385f,.105f,-.02f},{.62f,.37f,.115f,-.028f},{.80f,.26f,.105f,-.034f},{.94f,.10f,.075f,-.036f},{1.02f,-.07f,.028f,-.032f}};static const F RR[4][4]={{.19f,-.38f,.085f,-.02f},{.29f,-.51f,.085f,-.03f},{.37f,-.63f,.085f,-.035f},{.40f,-.73f,.045f,-.035f}};
 b=smin(b,blade(ax,y,z,FF,6,.034f),.035f);b=smin(b,blade(ax,y,z,RR,4,.026f),.03f);b=smin(b,ell(ax,y+.03f,z+.56f,.03f,.022f,.08f),.02f);return b;}
static F penguin(F x,F y,F z){F ax=fabsf(x);F lean=z-.02f-.05f*ss(.1f,.6f,y);F b=ell(ax,y-.27f,lean,.125f-.012f*ss(.3f,.5f,y),.255f,.120f);b=smin(b,ell(ax,y-.47f,lean-.012f,.082f,.12f,.080f),.06f);b=smin(b,ell(ax,y-.592f,z-.058f,.062f,.062f,.070f),.045f);b=smin(b,ell(ax,y-.585f,z-.130f,.013f,.013f,.048f),.018f);
 F fx=ax-.128f-.05f*ss(.42f,.18f,y),fy=y-.31f;F fl=ell(fx,fy,z-.015f,.015f,.150f,.042f);b=smin(b,fl,.018f);b=smin(b,ell(ax-.058f,y-.016f,z-.055f,.040f,.018f,.070f),.02f);F tl=ell(ax,y-.05f,z+.13f,.030f,.022f,.06f);return smin(b,tl,.03f);}
static int SITE=0;static F site(F x,F y,F z){switch(SITE){case 1:return cave(x,y,z);case 2:return karst(x,y,z);case 3:return grot(x,y,z);case 4:return arch(x,y,z);case 5:return fjord(x,y,z);case 6:return ice(x,y,z);case 7:return volc(x,y,z);case 30:return turtle(x,y,z)*.8f;case 31:return penguin(x,y,z)*.8f;}return speleo(SITE-10,x,y,z);}
void set_site(int s){SITE=s;}
void eval(const F*p,int n,F*o){
#pragma omp parallel for schedule(dynamic,512)
 for(int i=0;i<n;i++)o[i]=site(p[i*3],p[i*3+1],p[i*3+2]);}
/* 網格取樣：8³ 區塊先取中心值，遠離表面就填粗略距離 */
void sample(F ox,F oy,F oz,F h,int nx,int ny,int nz,F*g){const int B=6;
#pragma omp parallel for schedule(dynamic) collapse(2)
 for(int bz=0;bz<nz;bz+=B)for(int by=0;by<ny;by+=B)for(int bx=0;bx<nx;bx+=B){int ex=bx+B<nx?bx+B:nx,ey=by+B<ny?by+B:ny,ez=bz+B<nz?bz+B:nz;
  F c=site(ox+(bx+B*.5f)*h,oy+(by+B*.5f)*h,oz+(bz+B*.5f)*h);int far=fabsf(c)>B*h*2.1f;
  for(int k=bz;k<ez;k++)for(int j=by;j<ey;j++)for(int i=bx;i<ex;i++)g[(size_t)(k*ny+j)*nx+i]=far?c:site(ox+i*h,oy+j*h,oz+k*h);}}
/* surface nets */
int nets(const F*g,F ox,F oy,F oz,F h,int nx,int ny,int nz,F*V,int*T,int mv,int mt,int*nt){
 size_t N=(size_t)nx*ny*nz;int*id=malloc(N*sizeof(int));memset(id,-1,N*sizeof(int));int nv=0,t=0;size_t sx=1,sy=nx,sz=(size_t)nx*ny;
 for(int k=0;k<nz-1;k++)for(int j=0;j<ny-1;j++)for(int i=0;i<nx-1;i++){size_t o=k*sz+j*sy+i;F c[8];int m=0;for(int q=0;q<8;q++){c[q]=g[o+(q&1)*sx+((q>>1)&1)*sy+((q>>2)&1)*sz];if(c[q]<0)m|=1<<q;}
  if(m==0||m==255)continue;F px=0,py=0,pz=0;int n=0;static const int E[12][2]={{0,1},{2,3},{4,5},{6,7},{0,2},{1,3},{4,6},{5,7},{0,4},{1,5},{2,6},{3,7}};
  for(int e=0;e<12;e++){int a=E[e][0],b=E[e][1];if((c[a]<0)==(c[b]<0))continue;F u=c[a]/(c[a]-c[b]);px+=(a&1)+u*((b&1)-(a&1));py+=((a>>1)&1)+u*(((b>>1)&1)-((a>>1)&1));pz+=((a>>2)&1)+u*(((b>>2)&1)-((a>>2)&1));n++;}
  if(nv>=mv){free(id);return -1;}V[nv*3]=ox+(i+px/n)*h;V[nv*3+1]=oy+(j+py/n)*h;V[nv*3+2]=oz+(k+pz/n)*h;id[o]=nv++;}
 for(int k=1;k<nz-1;k++)for(int j=1;j<ny-1;j++)for(int i=1;i<nx-1;i++){size_t o=k*sz+j*sy+i;int s=g[o]<0;size_t D[3]={sx,sy,sz};
  for(int a=0;a<3;a++){if((g[o+D[a]]<0)==s)continue;size_t u=D[(a+1)%3],v=D[(a+2)%3];int q0=id[o],q1=id[o-u],q2=id[o-u-v],q3=id[o-v];if(q0<0||q1<0||q2<0||q3<0)continue;if(t+2>mt){free(id);return -2;}
   int*r=T+t*3;if(!s){r[0]=q0;r[1]=q2;r[2]=q1;r[3]=q0;r[4]=q3;r[5]=q2;}else{r[0]=q0;r[1]=q1;r[2]=q2;r[3]=q0;r[4]=q2;r[5]=q3;}t+=2;}}
 free(id);*nt=t;return nv;}
static F emit(const F*q,int k){if(SITE==3&&k==2){F dx=q[0]+17,dz=q[2]+6;F a=dx*dx+dz*dz;F ddx=q[0],ddz=q[2]-14;return 1.25f*expf(-a/520.f)+.35f*expf(-(ddx*ddx+ddz*ddz)/150.f)*(q[2]<26?1:0);}
 if(SITE==7&&k==1){F r=sqrtf(q[0]*q[0]+q[2]*q[2]);(void)r;return lava_mask(q[0],q[2])>.5f?1.f:0;}return 0;}
/* 光照：每個頂點往半球射線。out: skyvis, bx,by,bz, cavity, irr（含三次反彈） */
static const F*GG;static F GO[3],GH;static int GN[3];
INL F gs(F x,F y,F z){F a=(x-GO[0])/GH,b=(y-GO[1])/GH,c=(z-GO[2])/GH;if(a<0||b<0||c<0||a>=GN[0]-1||b>=GN[1]-1||c>=GN[2]-1)return 1e3f;int i=a,j=b,k=c;a-=i;b-=j;c-=k;size_t s=GN[0],w=(size_t)GN[0]*GN[1];const F*p=GG+k*w+j*s+i;
 return mixf(mixf(mixf(p[0],p[1],a),mixf(p[s],p[s+1],a),b),mixf(mixf(p[w],p[w+1],a),mixf(p[w+s],p[w+s+1],a),b),c);}
/* 回傳：0 天空，1 岩石（命中點寫入 q），2 水面 */
static int march(F x,F y,F z,F dx,F dy,F dz,F far,F*q){F t=GH*1.1f;for(int i=0;i<90&&t<far;i++){F X=x+dx*t,Y=y+dy*t,Z=z+dz*t;if(Y<0&&dy<0&&y>0){q[0]=X;q[1]=0;q[2]=Z;return 2;}F d=gs(X,Y,Z);if(d>=999)return 0;if(d<GH*.12f){q[0]=X;q[1]=Y;q[2]=Z;return 1;}t+=mx(d*.8f,GH*.35f);}return 0;}
void light(const F*g,F ox,F oy,F oz,F h,int nx,int ny,int nz,const F*P,const F*Nn,int n,int rays,F far,int bounces,F alb,F*out){
 GG=g;GO[0]=ox;GO[1]=oy;GO[2]=oz;GH=h;GN[0]=nx;GN[1]=ny;GN[2]=nz;F cs=mx(h*2.2f,.4f);int cx=(int)(nx*h/cs)+2,cy=(int)(ny*h/cs)+2,cz=(int)(nz*h/cs)+2;size_t CN=(size_t)cx*cy*cz;F*ca=calloc(CN,4),*cw=calloc(CN,4);F*irr=calloc(n,4);
 for(int b=0;b<=bounces;b++){
#pragma omp parallel for schedule(dynamic,256)
  for(int i=0;i<n;i++){const F*p=P+i*3,*m=Nn+i*3;F hit=0,sum=0,bx=0,by=0,bz=0,in=0,em=0;F q[3];F rot=6.283f*h1(i,b,77);
   for(int r=0;r<rays;r++){F u=(r+.5f)/rays,ph=r*2.399963f+rot;F ct=sqrtf(1-u),st=sqrtf(u);/* 餘弦分佈 */
    F ux,uy,uz;if(fabsf(m[1])<.9f){ux=-m[2];uy=0;uz=m[0];}else{ux=0;uy=m[2];uz=-m[1];}F l=1/sqrtf(ux*ux+uy*uy+uz*uz+1e-9f);ux*=l;uy*=l;uz*=l;F vx=m[1]*uz-m[2]*uy,vy=m[2]*ux-m[0]*uz,vz=m[0]*uy-m[1]*ux;
    F ca_=cosf(ph)*st,sa=sinf(ph)*st;F dx=ux*ca_+vx*sa+m[0]*ct,dy=uy*ca_+vy*sa+m[1]*ct,dz=uz*ca_+vz*sa+m[2]*ct;int k=march(p[0],p[1],p[2],dx,dy,dz,far,q);sum++;
    if(k==0){F s=dy>-.03f?1.f:.25f;hit+=s;bx+=dx;by+=dy;bz+=dz;in+=s;}
    else if(b==0)em+=emit(q,k);else if(b>0){int a=(int)((q[0]-ox)/cs),c=(int)((q[1]-oy)/cs),e=(int)((q[2]-oz)/cs);F v=0,w=0;for(int A=-1;A<2;A++)for(int C=-1;C<2;C++)for(int D=-1;D<2;D++){int x=a+A,y=c+C,z=e+D;if(x<0||y<0||z<0||x>=cx||y>=cy||z>=cz)continue;size_t o=((size_t)z*cy+y)*cx+x;v+=ca[o];w+=cw[o];}if(w>0)in+=(k==2?.30f:alb)*v/w;}}
   F*o=out+i*7;if(b==0){o[0]=hit/sum;F l=sqrtf(bx*bx+by*by+bz*bz)+1e-6f;o[1]=bx/l;o[2]=by/l;o[3]=bz/l;F cav=0;for(int s=1;s<=4;s++){F t=s*s*.16f*mx(1,h*1.3f);cav+=mx(0,1-gs(p[0]+m[0]*t,p[1]+m[1]*t,p[2]+m[2]*t)/t)*.25f;}o[4]=1-cl(cav,0,1);o[6]=em/sum;}irr[i]=in/sum;}
  memset(ca,0,CN*4);memset(cw,0,CN*4);for(int i=0;i<n;i++){int a=(int)((P[i*3]-ox)/cs),c=(int)((P[i*3+1]-oy)/cs),e=(int)((P[i*3+2]-oz)/cs);if(a<0||c<0||e<0||a>=cx||c>=cy||e>=cz)continue;size_t o=((size_t)e*cy+c)*cx+a;ca[o]+=irr[i];cw[o]+=1;}}
 for(int i=0;i<n;i++)out[i*7+5]=irr[i];free(ca);free(cw);free(irr);}
void lava_eval(const F*p,int n,F*o){for(int i=0;i<n;i++)o[i]=lava_mask(p[i*3],p[i*3+2]);}
/* 快速預覽：直接光線行進 */
void preview(const F*cam,const F*fwd,const F*right,const F*up,F fov,int w,int h,F far,F headlamp,uint8_t*o){
#pragma omp parallel for schedule(dynamic,4)
 for(int j=0;j<h;j++)for(int i=0;i<w;i++){F a=(2*(i+.5f)/w-1)*fov*w/h,b=(1-2*(j+.5f)/h)*fov;F dx=fwd[0]+a*right[0]+b*up[0],dy=fwd[1]+a*right[1]+b*up[1],dz=fwd[2]+a*right[2]+b*up[2],l=1/sqrtf(dx*dx+dy*dy+dz*dz);dx*=l;dy*=l;dz*=l;
  F t=.3f;int hit=0;F tw=dy<0?-cam[1]/dy:1e9f;for(int s=0;s<220&&t<far;s++){F d=site(cam[0]+dx*t,cam[1]+dy*t,cam[2]+dz*t);if(d<.0015f*t+.01f){hit=1;break;}t+=d*.6f;if(t>tw)break;}
  F r=.55f+.25f*dy,g=.68f+.2f*dy,bl=.85f;if(t>tw){t=tw;r=.12f;g=.25f;bl=.3f;hit=0;}
  else if(hit){F X=cam[0]+dx*t,Y=cam[1]+dy*t,Z=cam[2]+dz*t,e=.02f+.001f*t;F nx=site(X+e,Y,Z)-site(X-e,Y,Z),ny=site(X,Y+e,Z)-site(X,Y-e,Z),nz=site(X,Y,Z+e)-site(X,Y,Z-e);F q=1/sqrtf(nx*nx+ny*ny+nz*nz+1e-9f);nx*=q;ny*=q;nz*=q;
   F sh=1;if(!headlamp){F st=.6f;for(int s=0;s<50;s++){F d=site(X+nx*.2f+.45f*st,Y+ny*.2f+.62f*st,Z+nz*.2f+.64f*st);if(d<.02f){sh=0;break;}st+=mx(d*.7f,.3f);if(st>160)break;}}
   F sun=mx(0,.45f*nx+.62f*ny+.64f*nz)*sh,amb=.35f+.25f*ny;F c=headlamp?mx(0,-(nx*dx+ny*dy+nz*dz))*(headlamp/(1+t*t*.012f))+.05f:sun*.75f+amb*.6f;F base=.78f;r=c*base;g=c*base*.95f;bl=c*base*.86f;}
  F f=headlamp?0:1-expf(-t*.0011f);if(hit||t==tw){r=mixf(r,.65f,f);g=mixf(g,.74f,f);bl=mixf(bl,.84f,f);}
  uint8_t*p=o+(j*w+i)*3;p[0]=255*sqrtf(cl(r,0,1));p[1]=255*sqrtf(cl(g,0,1));p[2]=255*sqrtf(cl(bl,0,1));}}
/* 可見集合：從每個相機格往四面八方射線（碰到水面會反射一次），記下看得到哪些岩壁區塊 */
void pvs(const F*g,F ox,F oy,F oz,F h,int nx,int ny,int nz,const F*cam,const int*cell,int nc,int rays,F x0,F z0,F w,int cx,int cz,unsigned char*out){
 GG=g;GO[0]=ox;GO[1]=oy;GO[2]=oz;GH=h;GN[0]=nx;GN[1]=ny;GN[2]=nz;
#pragma omp parallel for schedule(dynamic,2)
 for(int i=0;i<nc;i++){unsigned char*o=out+(size_t)cell[i]*cx*cz;for(int r=0;r<rays;r++){F y=1-2*(r+.5f)/rays,s=sqrtf(mx(0,1-y*y)),a=r*2.399963f+i;F d[3]={cosf(a)*s,y,sinf(a)*s},q[3],p[3]={cam[i*3],cam[i*3+1],cam[i*3+2]};/* 相機在取樣範圍外：先走到範圍邊界再開始 */
  F t0=0,t1=1e4;const F lo[3]={ox+h,oy+h,oz+h},hi[3]={ox+(nx-2)*h,oy+(ny-2)*h,oz+(nz-2)*h};int out_=0;for(int a=0;a<3;a++){if(p[a]<lo[a]||p[a]>hi[a])out_=1;F iv=1/(fabsf(d[a])<1e-6f?1e-6f:d[a]),u=(lo[a]-p[a])*iv,v=(hi[a]-p[a])*iv;t0=mx(t0,mn(u,v));t1=mn(t1,mx(u,v));}
  if(out_){if(t0>=t1)continue;for(int a=0;a<3;a++)p[a]+=d[a]*(t0+h*.5f);}
  int k=march(p[0],p[1],p[2],d[0],d[1],d[2],400,q);
  if(k==2){d[1]=-d[1];p[0]=q[0];p[1]=.05f;p[2]=q[2];k=march(p[0],p[1],p[2],d[0],d[1],d[2],400,q);}
  if(k==1)for(int e=0;e<4;e++){int X=(int)floorf((q[0]-x0+(e&1?1.6f:-1.6f))/w),Z=(int)floorf((q[2]-z0+(e&2?1.6f:-1.6f))/w);if(X>=0&&Z>=0&&X<cx&&Z<cz)o[(size_t)Z*cx+X]=1;} /* 三角形會跨過區塊邊界，左右各放寬 1.6 公尺 */}}}
