/* 正交投影光柵化：每個像素留下最靠近鏡頭的三角形與重心座標 */
#include <math.h>
#include <stdint.h>
void raster(const float*v,int nv,const int32_t*t,int nt,int W,int H,float*z,int32_t*id,float*bc){
  for(int i=0;i<W*H;i++){z[i]=-1e30f;id[i]=-1;}
  for(int k=0;k<nt;k++){const float*a=v+3*t[3*k],*b=v+3*t[3*k+1],*c=v+3*t[3*k+2];
    double A=((double)b[0]-a[0])*((double)c[1]-a[1])-((double)b[1]-a[1])*((double)c[0]-a[0]);if(fabs(A)<1e-12)continue;
    int x0=(int)floorf(fminf(a[0],fminf(b[0],c[0]))),x1=(int)ceilf(fmaxf(a[0],fmaxf(b[0],c[0]))),y0=(int)floorf(fminf(a[1],fminf(b[1],c[1]))),y1=(int)ceilf(fmaxf(a[1],fmaxf(b[1],c[1])));
    if(x0<0)x0=0;if(y0<0)y0=0;if(x1>W-1)x1=W-1;if(y1>H-1)y1=H-1;
    for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){double px=x+.5,py=y+.5;
      double w0=(((double)b[0]-px)*((double)c[1]-py)-((double)b[1]-py)*((double)c[0]-px))/A,w1=(((double)c[0]-px)*((double)a[1]-py)-((double)c[1]-py)*((double)a[0]-px))/A,w2=1-w0-w1;
      if(w0<-1e-5||w1<-1e-5||w2<-1e-5)continue;float d=(float)(w0*a[2]+w1*b[2]+w2*c[2]);int i=y*W+x;if(d>z[i]){z[i]=d;id[i]=k;bc[2*i]=(float)w0;bc[2*i+1]=(float)w1;}}}
}
