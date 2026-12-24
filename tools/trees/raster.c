/* 正交投影軟體光柵：把真實葉片與細枝的三角形拍成葉簇貼圖（顏色、法線、遮罩、深度） */
#include <math.h>
#include <string.h>
#define F float
/* P: 螢幕 x,y 與深度（大＝近）；U: 貼圖座標；N: 卡片空間法線；tex: RGBA8 */
void rast(int nt,const F*P,const F*U,const F*N,const unsigned char*tex,int tw,int th,int W,int H,int cut,F*Z,F*rgb,F*nrm,F*A){
 for(int t=0;t<nt;t++){const F*a=P+t*9,*b=a+3,*c=a+6;F ar=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(fabsf(ar)<1e-7f)continue;
  int x0=(int)floorf(fminf(a[0],fminf(b[0],c[0]))),x1=(int)ceilf(fmaxf(a[0],fmaxf(b[0],c[0]))),y0=(int)floorf(fminf(a[1],fminf(b[1],c[1]))),y1=(int)ceilf(fmaxf(a[1],fmaxf(b[1],c[1])));
  if(x0<0)x0=0;if(y0<0)y0=0;if(x1>W-1)x1=W-1;if(y1>H-1)y1=H-1;const F*ua=U+t*6,*na=N+t*9;
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){F px=x+.5f,py=y+.5f;F w0=((b[0]-px)*(c[1]-py)-(b[1]-py)*(c[0]-px))/ar,w1=((c[0]-px)*(a[1]-py)-(c[1]-py)*(a[0]-px))/ar,w2=1-w0-w1;if(w0<0||w1<0||w2<0)continue;
   F z=w0*a[2]+w1*b[2]+w2*c[2];int k=y*W+x;if(z<=Z[k])continue;
   F u=w0*ua[0]+w1*ua[2]+w2*ua[4],v=w0*ua[1]+w1*ua[3]+w2*ua[5];u-=floorf(u);v-=floorf(v);int tx=(int)(u*tw),ty=(int)(v*th);if(tx>=tw)tx=tw-1;if(ty>=th)ty=th-1;const unsigned char*q=tex+(ty*tw+tx)*4;if(q[3]<cut)continue;
   Z[k]=z;A[k]=1;for(int i=0;i<3;i++){rgb[k*3+i]=q[i]/255.f;nrm[k*3+i]=w0*na[i]+w1*na[3+i]+w2*na[6+i];}}}}
/* 樹冠遮蔽：沿 nd 個方向穿過葉密度格，回傳天空可見度與彎曲法線 */
void occ(int n,const F*C,const F*dens,int gx,int gy,int gz,F ox,F oy,F oz,F h,int nd,const F*D,F k,F*out){
 for(int i=0;i<n;i++){F bx=0,by=0,bz=0,s=0,wt=0;for(int d=0;d<nd;d++){F dx=D[d*3],dy=D[d*3+1],dz=D[d*3+2],sum=0;for(int j=1;j<48;j++){F t=j*h*.9f;int x=(int)((C[i*3]+dx*t-ox)/h),y=(int)((C[i*3+1]+dy*t-oy)/h),z=(int)((C[i*3+2]+dz*t-oz)/h);if(x<0||y<0||z<0||x>=gx||y>=gy||z>=gz)break;sum+=dens[(z*gy+y)*gx+x];}
   F v=expf(-sum*k),w=.35f+.65f*fmaxf(0,dy);s+=v*w;wt+=w;bx+=dx*v;by+=dy*v;bz+=dz*v;}
  F l=sqrtf(bx*bx+by*by+bz*bz)+1e-6f;out[i*4]=bx/l;out[i*4+1]=by/l;out[i*4+2]=bz/l;out[i*4+3]=s/wt;}}
