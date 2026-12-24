/* 距離場三線性內插 */
#include <stddef.h>
void tri(const float*g,float ox,float oy,float oz,float h,int nx,int ny,int nz,const float*p,int n,float*o){
#pragma omp parallel for
 for(int q=0;q<n;q++){float a=(p[q*3]-ox)/h,b=(p[q*3+1]-oy)/h,c=(p[q*3+2]-oz)/h;if(a<0)a=0;if(b<0)b=0;if(c<0)c=0;if(a>nx-1.01f)a=nx-1.01f;if(b>ny-1.01f)b=ny-1.01f;if(c>nz-1.01f)c=nz-1.01f;
  int i=a,j=b,k=c;a-=i;b-=j;c-=k;size_t s=nx,w=(size_t)nx*ny;const float*r=g+k*w+j*s+i;
#define M(x,y,t) ((x)+((y)-(x))*(t))
  o[q]=M(M(M(r[0],r[1],a),M(r[s],r[s+1],a),b),M(M(r[w],r[w+1],a),M(r[w+s],r[w+s+1],a),b),c);}}
/* 每個三角形從三個頂點共同查得到的岩片裡，選分數最高的一片（skip 是要排除的那一片）。
   cp/cu/cv/cf：每個頂點 K 筆（岩片編號、紋理座標、分數）；輸出岩片編號、三點紋理座標、三點分數 */
void pick(const int*F,int nf,const int*skip,const int*cp,const float*cu,const float*cv,const float*cf,int K,int*lab,float*uv,float*sc){
#pragma omp parallel for schedule(dynamic,4096)
 for(int t=0;t<nf;t++){const int*v=F+t*3;float bs=-1e9f;int bl=-1;lab[t]=-1;
  for(int k=0;k<K;k++){int l=cp[(size_t)v[0]*K+k];if(l<0||(skip&&l==skip[t]))continue;int seen=0;for(int q=0;q<k;q++)if(cp[(size_t)v[0]*K+q]==l){seen=1;break;}if(seen)continue;
   int at[3];float s=0,lo=1e9f;int ok=1;for(int c=0;c<3&&ok;c++){size_t o=(size_t)v[c]*K;float b=-1e9f;at[c]=-1;for(int q=0;q<K;q++)if(cp[o+q]==l&&cf[o+q]>b){b=cf[o+q];at[c]=q;}if(at[c]<0){ok=0;break;}s+=b;if(b<lo)lo=b;}
   if(!ok)continue;s=s/3.f;if(s>bs){bs=s;bl=l;for(int c=0;c<3;c++){size_t o=(size_t)v[c]*K+at[c];uv[t*6+c*2]=cu[o];uv[t*6+c*2+1]=cv[o];sc[t*3+c]=cf[o];}}}
  lab[t]=bl;}}
/* 某一片岩片在每個三角形三個頂點上的分數（查不到就給很低） */
void score(const int*F,int nf,const int*l,const int*cp,const float*cf,int K,float*sc){
#pragma omp parallel for
 for(int t=0;t<nf;t++)for(int c=0;c<3;c++){size_t o=(size_t)F[t*3+c]*K;float b=-9.f;for(int q=0;q<K;q++)if(cp[o+q]==l[t]&&cf[o+q]>b)b=cf[o+q];sc[t*3+c]=b;}}
