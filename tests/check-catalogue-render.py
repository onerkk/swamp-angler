"""Render each entry through the shipped loader and exercise live and display materials.
Run from the repo root with CHROMIUM_PATH set. Write the captures outside the repo."""
import os, sys, base64, json
from pathlib import Path
from playwright.sync_api import sync_playwright

def main(out, ids):
    out=Path(out);out.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--no-sandbox','--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
        errors=[]
        for start in range(0,len(ids) or 90,10):
            p=b.new_page()
            p.on('console',lambda e:errors.append(e.text[:500]) if e.type=='error' else None)
            p.on('pageerror',lambda e:errors.append(str(e)[:400]))
            p.route('http://loc/**',lambda r:r.fulfill(path=r.request.url.split('http://loc/')[1]) if r.request.url!='http://loc/' else r.fulfill(body='<html><body></body></html>',content_type='text/html'))
            p.goto('http://loc/')
            for f in ['three.min','GLTFLoader','DRACOLoader']:p.add_script_tag(url='http://loc/vendor/'+f+'.js')
            for f in ['crust','mer','m']:p.add_script_tag(path='src/'+f+'.js')
            listing=p.evaluate("""()=>{
              const T=THREE,dl=new T.DRACOLoader();dl.setDecoderPath('vendor/draco/');
              const parse=T.GLTFLoader.prototype.parse;
              T.GLTFLoader.prototype.parse=function(...args){this.setDRACOLoader(dl);return parse.apply(this,args)};
              const R=new T.WebGLRenderer({antialias:true});R.setSize(760,490);R.outputEncoding=T.sRGBEncoding;R.toneMapping=T.ACESFilmicToneMapping;
              const S=new T.Scene();S.background=new T.Color(0x18343a);S.add(new T.HemisphereLight(0xd6f6ff,0xa5ceda,.90));const A=new T.DirectionalLight(0xfff4e2,1.32);A.position.set(-3,4,2);S.add(A);
              const B=new T.DirectionalLight(0xa2d4ee,.62);B.position.set(1,-1,-3);S.add(B);
              const C=new T.OrthographicCamera(-.56,.56,.361,-.361,.01,10);C.position.set(0,.015,3);
              const M=window.model=createModels({});
              window.draw=(id,stat)=>{
                const F=M.fish({id},stat),g=F.group;S.add(g);
                const sz=new T.Box3().setFromObject(g).getSize(new T.Vector3());
                C.zoom=.99/Math.max(sz.x,1.6*sz.y,sz.z);C.updateProjectionMatrix();
                if(!stat){F.uni.uSwim.value=1.84;F.uni.uAmp.value=.058;M.update(.05);g.rotation.set(.20,2.69,0)}
                else g.rotation.y=Math.PI;
                if(id==="stingray"||id==="halibut"){
                  g.rotation.set(stat?1.43:.98,Math.PI+(stat?0:.58),0);
                  C.zoom=.965/Math.max(sz.x,1.63*sz.z,1.6*sz.y);C.updateProjectionMatrix();
                }
                if(id==="mermaid"||id==="seaking"){g.rotation.set(0,stat?0:.54,0);if(!stat)g.userData.merCtl?.advance?.(.42)}
                R.render(S,C);S.remove(g);
                const gl=R.getContext(),buf=new Uint8Array(760*490*4);gl.readPixels(0,0,760,490,gl.RGBA,gl.UNSIGNED_BYTE,buf);
                let n=0;for(let i=4;i<buf.length;i+=4)if(buf[i]!==buf[0]||buf[i+1]!==buf[1]||buf[i+2]!==buf[2])n++;
                if(n<100||gl.getError()!==0)throw new Error(id+' render invalid '+n);
                return R.domElement.toDataURL('image/webp',.95)
              };return Object.keys(RFISH)
            }""")
            if not ids:ids=listing
            for fid in ids[start:start+10]:
                p.evaluate('id=>model.want(id)',fid)
                p.wait_for_function("model.fishReady("+json.dumps(fid)+")",timeout=10000)
                if fid in ('mermaid','seaking'):
                    # Rig creation initiates a separate portrait atlas request.
                    p.evaluate('id=>{draw(id,true)}',fid)
                    p.wait_for_function('window.__MER.faceReady('+json.dumps(fid=='seaking')+')',timeout=10000)
                for tag in ['side','turn']:
                    im=p.evaluate('([id,s])=>draw(id,s)',[fid,tag=='side'])
                    (out/(fid+'-'+tag+'.webp')).write_bytes(base64.b64decode(im.split(',')[1]))
                print(fid,flush=True)
            p.close()
        b.close()
        if errors:raise RuntimeError(errors[:4])
        print('passed',len(ids),'x 2')
if __name__=='__main__':main(sys.argv[1],sys.argv[2:])
