"""Bake the lightweight grip embedded in src/q.js, using the actual 3D source.

From repo root, run python3 tools/bake-grip.py, or add --write to refresh
the payload. Requires NumPy, Playwright and Chromium (optional CHROMIUM_PATH).
Only serves local files on loopback. Does not launch the game or touch saves.
"""
import argparse
import base64
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import struct
from threading import Thread

import numpy as np
from playwright.sync_api import sync_playwright


class Assets(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def capture(q):
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Assets, directory=Path.cwd())) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        origin = f'http://127.0.0.1:{server.server_port}/'
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
            page = browser.new_page(service_workers='block')
            page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin) else r.abort())
            page.route(origin, lambda r: r.fulfill(content_type='text/html', body='<body></body>'))
            page.goto(origin)
            for script in ['three.min', 'GLTFLoader', 'DRACOLoader', 'SkeletonUtils']:
                page.add_script_tag(url='vendor/'+script+'.js')
            page.add_script_tag(content=q.replace('return {update};', 'return {update,arms};'))
            page.evaluate("""()=>{
              const T=THREE;
              const decoder=new T.DRACOLoader().setDecoderPath('vendor/draco/').setWorkerLimit(1);
              const orig=T.GLTFLoader.prototype.load;
              T.GLTFLoader.prototype.load=function(url,setup){
                this.setDRACOLoader(decoder);
                orig.call(this,url,setup);
              };
              const state=createArms({scene:new T.Scene(),camera:new T.PerspectiveCamera(),
                U:{uDay:{value:1}},renderer:{toneMappingExposure:1}},
                {reelObj:new T.Group(),crankObj:new T.Group(),rod:{}});
              window.rig=state;
            }""")
            page.wait_for_function('rig.arms.every(a=>a.grp.name.startsWith("AnglerGrip"))')
            page.evaluate('rig.update(true,"idle",0,.016)')
            result = page.evaluate(EXTRACT)
            browser.close()
        server.shutdown()
    return result


def encode(sample):
    points = np.array(sample['pos'])
    faces = np.array(sample['tri']).reshape(-1, 3)
    a, b, c = points[faces].transpose((1, 0, 2))
    # setup() intentionally shrinks the opposite skeleton to almost zero.
    area = np.linalg.norm(np.cross(a-b, c-b), axis=-1)/2
    v, indices = np.unique(faces[area > 1.e-8].flatten(), return_inverse=True)
    if len(v) != 2123 or len(indices) != 3620*3:
        raise ValueError('Mesh changed. Update the holdoverGrips vertex and face counts.')
    data = bytearray()
    for (x, y, z), (r, g, b) in zip(points[v], np.array(sample['rgb'])[v]):
        data += struct.pack('<BBHH', round((x+.128)*1000), round((y+.128)*1000),
                            round((z+.88)*10000), ((r >> 3) << 11)+((g >> 2) << 5)+(b >> 3))
    prev = 0
    for k in indices:
        delta = k-prev
        prev = k
        d = delta*2 if delta >= 0 else -2*delta-1
        if d >= 128:
            data.append((d & 127)+128)
            d >>= 7
        data.append(d)
    return base64.b64encode(data).decode()


EXTRACT = """
()=>{
 const T=THREE,a=rig.arms.find(m=>m.side==='L'),grp=a.grp;
 grp.updateMatrixWorld(true);
 let mesh;grp.traverse(o=>{if(o.isSkinnedMesh)mesh=o});
 const mat=mesh.material,tex=mat.map;
 const canvas=document.createElement('canvas'),im=tex.image;canvas.width=im.width;canvas.height=im.height;
 const ctx=canvas.getContext('2d');ctx.drawImage(im,0,0);
 const data=ctx.getImageData(0,0,im.width,im.height).data;
 const inv=grp.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
 const w=a.ld.clone(),v=new T.Vector3(0,1,0);v.addScaledVector(w,-v.dot(w)).normalize();const u=new T.Vector3().crossVectors(v,w);
 const pos=[],rgb=[],uv=mesh.geometry.attributes.uv;
 for(let i=0;i<mesh.geometry.attributes.position.count;i++){
   const p=mesh.boneTransform(i,new T.Vector3()).applyMatrix4(inv).sub(a.pl).multiplyScalar(.5/a.L0);
   pos.push([p.dot(u),p.dot(v),p.dot(w)]);
   const uvP=tex.transformUv(new T.Vector2().fromBufferAttribute(uv,i));
   const idx=4*(Math.min(im.height-1,Math.floor(uvP.y*im.height))*im.width+Math.min(im.width-1,Math.floor(uvP.x*im.width)));
   rgb.push([...data.slice(idx,idx+3)]);
 }
 return {pos,rgb,tri:[...mesh.geometry.index.array]};
}
"""

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    options = parser.parse_args()
    path = Path('src/q.js')
    src = path.read_text()
    payload = encode(capture(src))
    begin = src.index('\n', src.index('const packed=atob('))+1
    end = src.index('\n  );', begin)
    result = src[:begin] + '+\n'.join("    '"+payload[i:i+144]+"'" for i in range(0, len(payload), 144)) + src[end:]
    if options.write:
        path.write_text(result)
    print(len(payload), 'base64 chars.', 'Up to date.' if src == result else 'Changed.')
