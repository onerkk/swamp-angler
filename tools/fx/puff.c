/* 一朵朵有厚度的水氣：在體積裡逐步取樣，分別記下從右、左、上、下、後、前六個方向照過來時每個像素有多亮。
   遊戲裡依太陽方向把六張混起來，平面的貼片就有正確的受光面與陰影。gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC puff.c -o puff.so -lm */
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
typedef float F;
static inline uint32_t hs(int x,int y,int z){uint32_t h=(uint32_t)x*374761393u+(uint32_t)y*668265263u+(uint32_t)z*2246822519u;h=(h^(h>>13))*1274126177u;h^=h>>16;h*=2654435761u;return h^(h>>15);}
static inline F h1(int x,int y,int z){return (hs(x,y,z)>>8)*(1.f/16777216.f);}
static inline F mx(F a,F b){return a>b?a:b;}static inline F mn(F a,F b){return a<b?a:b;}
static inline F ss(F a,F b,F x){F t=mn(1,mx(0,(x-a)/(b-a)));return t*t*(3-2*t);}
static F vn(F x,F y,F z){int X=floorf(x),Y=floorf(y),Z=floorf(z);F a=x-X,b=y-Y,c=z-Z;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);
 F q=(h1(X,Y,Z)*(1-a)+h1(X+1,Y,Z)*a)*(1-b)+(h1(X,Y+1,Z)*(1-a)+h1(X+1,Y+1,Z)*a)*b,r=(h1(X,Y,Z+1)*(1-a)+h1(X+1,Y,Z+1)*a)*(1-b)+(h1(X,Y+1,Z+1)*(1-a)+h1(X+1,Y+1,Z+1)*a)*b;return q*(1-c)+r*c;}
static F wo(F x,F y,F z){int X=floorf(x),Y=floorf(y),Z=floorf(z);F m=9;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)for(int k=-1;k<2;k++){int p=X+i,q=Y+j,r=Z+k;F a=p+h1(p,q,r)-x,b=q+h1(q,r,p+9)-y,c=r+h1(r,p,q+31)-z,d=a*a+b*b+c*c;if(d<m)m=d;}return sqrtf(m);}
/* 花椰菜狀：大團上再長小團 */
static F dens(F x,F y,F z,int s,F soft){F o=s*17.3f,ed=ss(1.,.80f,sqrtf(x*x+y*y+z*z));x*=.74f;y*=.74f;z*=.74f;F wx=x+.16f*(vn(x*2.2f+o,y*2.2f,z*2.2f)-.5f),wy=y+.16f*(vn(x*2.2f,y*2.2f+o,z*2.2f)-.5f);
 F r=sqrtf(wx*wx*(1+.35f*h1(s,1,1))+wy*wy*(1+.25f*h1(s,2,1))+z*z);F b=(1-wo(wx*2.1f+o,wy*2.1f,z*2.1f))*.42f+(1-wo(wx*4.6f,wy*4.6f+o,z*4.6f))*.26f+(1-wo(wx*9.7f,wy*9.7f,z*9.7f+o))*.09f+(vn(x*18+o,y*18,z*18)-.5f)*.05f;
 return ss(0,soft,.60f-r+b*.86f-.30f)*ed;}
void puff(int s,int N,F soft,F k,F*A){/* A: N*N*7＝右左上下後前、透明度 */
 const int V=96;F*g=malloc(sizeof(F)*V*V*V),*T=malloc(sizeof(F)*V*V*V*6);
#pragma omp parallel for
 for(int c=0;c<V;c++)for(int b=0;b<V;b++)for(int a=0;a<V;a++)g[(c*V+b)*V+a]=dens((a+.5f)/V*2-1,(b+.5f)/V*2-1,(c+.5f)/V*2-1,s,soft);
 F st=2.f/V;/* 各方向的透光：沿軸累加 */
 for(int d=0;d<6;d++){int ax=d/2,up=d%2==0;
#pragma omp parallel for
  for(int p=0;p<V;p++)for(int q=0;q<V;q++){F t=0;for(int i=0;i<V;i++){int n=up?V-1-i:i;int a=ax==0?n:p,b=ax==1?n:(ax==0?p:q),c=ax==2?n:q;F v=g[(c*V+b)*V+a];t+=v*st*k;T[(((c*V+b)*V+a))*6+d]=.58f*expf(-t)+.42f*expf(-t*.20f);}}}
 #define S(G,m,o) ({F u=(px*.5f+.5f)*V-.5f,v=(py*.5f+.5f)*V-.5f,w=(pz*.5f+.5f)*V-.5f;u=mn(mx(u,0),V-1.01f);v=mn(mx(v,0),V-1.01f);w=mn(mx(w,0),V-1.01f);int i=u,j=v,l=w;u-=i;v-=j;w-=l;F r=0;for(int n=0;n<8;n++)r+=G[(((l+((n>>2)&1))*V+j+((n>>1)&1))*V+i+(n&1))*m+o]*((n&1)?u:1-u)*((n&2)?v:1-v)*((n&4)?w:1-w);r;})
#pragma omp parallel for
 for(int y=0;y<N;y++)for(int x=0;x<N;x++){F px=(x+.5f)/N*2-1,py=1-(y+.5f)/N*2,t=1,L[6]={0};for(int i=0;i<110;i++){F pz=1-(i+.5f)/110*2;F v=dens(px,py,pz,s,soft);if(v<.004f)continue;F a=1-expf(-v*k*2.f/110);for(int d=0;d<6;d++)L[d]+=t*a*S(T,6,d);t*=1-a;if(t<.01f)break;}
  F*o=A+(y*N+x)*7;F al=1-t;for(int d=0;d<6;d++)o[d]=al>.004f?L[d]/al:.5f;o[6]=al;}
 free(g);free(T);}
