"""Exercise the assembled browser game after bash src/build.sh.

Run with CHROMIUM pointing to a WebGL-capable Chromium. Default mode checks
the ice rig. --travel checks the return to open water and compares the main
framebuffer with and without the sky draw range. --output saves raw captures.
The clock and the hook are controlled. This is not a frame-rate benchmark.
"""
import argparse
import base64
import functools
import http.server
import json
import os
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class Host(http.server.ThreadingHTTPServer):
    request_queue_size = 128


args = argparse.ArgumentParser()
args.add_argument('--travel', action='store_true')
args.add_argument('--output', type=Path)
opts = args.parse_args()
if opts.output:
    opts.output.mkdir(parents=True, exist_ok=True)
chapters = ['c1','c2','c3','c4','c5']
seed = dict(lv=64, total=592, coins=306271, spot=7, sound=False,
            hour=12 if opts.travel else 20.15, wxMode='clear', wxCur='clear',
            kayak=1, yacht=1, intro=1, gfx='high', view3=False,   # 量的是自己眼睛看到的冰洞位置
           
            story=dict(done=chapters, seen=chapters+["s0"], read=chapters, backfill=1, intro=1))
setup="""(()=>{
window.__slowCalls=[];  // preserve the frame callback name for manual stepping
let seed=7932491;
const stableRandom=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
Math.random=stableRandom;const raf=requestAnimationFrame.bind(window);let last=0;
window.requestAnimationFrame=fn=>{if(fn.name==='frame'){window.tick=fn;return -1}return raf(fn)};
window.stepGame=(steps,draw=false,dt=25)=>{
 let R=__W.renderer,render=R.render;
 if(!draw)R.render=()=>{};
 if(!last)last=performance.now();
 try{for(let i=0;i<steps;i++)tick(last+=dt)}finally{R.render=render}
};
})()"""

root = Path(__file__).resolve().parents[1]
handler = functools.partial(Quiet, directory=str(root))
with Host(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
    port = str(server.server_port)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-background-timer-throttling'])
    p=b.new_page(viewport={'width':360,'height':780},device_scale_factor=float(os.getenv('DPR','1')),has_touch=True,is_mobile=True,user_agent='Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',service_workers='block')
    p.add_init_script(setup)
    p.add_init_script("localStorage.setItem('swampAngler.v1',JSON.stringify("+json.dumps(seed)+"))")
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:'+port+'/') else r.abort())
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)[:220]))
    p.on('console',lambda e: errors.append(e.text[:280]) if e.type=='error' and 'ERR_FAILED' not in e.text else None)
    p.goto('http://127.0.0.1:'+port+'/?fish=bluegill',wait_until='domcontentloaded')
    p.wait_for_function('!!window.__GAME_READY&&!!window.tick',timeout=60000)
    ev=p.evaluate
    ev("document.getElementById('startBtn').click();stepGame(4)")
    p.wait_for_timeout(650)
    print(ev("[__G.state,__G.hour,__gfxStatus.level,__W.renderer.domElement.width]"))
    for _ in range(7):
        ev("stepGame(11)");p.wait_for_timeout(620)


    assert ev("__gfxStatus.level >= 6 && __W.renderer.domElement.width >= 720")
    if opts.travel:
        ev('stepGame(20);stepGame(1,true)')
        for dest in (3,5):
            ev(f'__goSpot({dest})')
            p.wait_for_timeout(1250)
            ev('stepGame(20)')
            p.wait_for_timeout(1900)
            ev('stepGame(5);stepGame(1,true)')
            result=ev('[__G.spot,__G.loc,__G.state,__passStats.sub.on,__passStats.refl.on]')
            print('travel',result,flush=True)
            assert result[0]==dest and result[2:] == ['idle',True,True]
            ev("document.getElementById(__G.spot===5?'boatStation':'boatView').click();stepGame(60)")
            p.wait_for_timeout(700)
            ev('stepGame(1,true)')
            res=ev("""()=>{
       const W=__W,R=W.renderer,C=R.domElement,gl=R.getContext();
       const geo=W.scene.children.find(x=>x.geometry?.parameters?.radius===900).geometry;
       const old=geo.setDrawRange;
       window.__noTAA=true;
       function sample(){
         W.render();
         const a=new Uint8Array(C.width*C.height*4);
         gl.readPixels(0,0,C.width,C.height,gl.RGBA,gl.UNSIGNED_BYTE,a);
         return a;
       }
       let count=0,maxdiff=0,range=0;
       try{
         sample();
         geo.setDrawRange=function(start,n){range=Math.max(range,n===Infinity?0:n);old.call(this,start,n)};
         const a=sample();
         geo.setDrawRange=function(){old.call(this,0,Infinity)};
         const b=sample();
         for(let i=0;i<a.length;i++)if(a[i]!==b[i]){count++;maxdiff=Math.max(maxdiff,Math.abs(a[i]-b[i]))}
       }finally{geo.setDrawRange=old;window.__noTAA=false;}
       return {boat:__G.boatExterior,range,count,maxdiff,width:C.width,height:C.height,gl:gl.getError()};
      }""")
            print('sky',res,flush=True)
            assert res['gl']==0 and res['range']==3600 and res['count']==0
    else:
        def snap(state):
            data,info=ev("""()=>{
       stepGame(1,true);
       const P=__PROPS,G=__G,h=__ICE.holePos(),u=P.bobber.position,T=P.rod.tipW, W=__W,
        v=h.clone().project(W.camera),gl=W.renderer.getContext();
       return [W.renderer.domElement.toDataURL("image/webp",.94),
        {state:G.state,t:G.stT,r:Math.hypot(h.x-u.x,h.z-u.z),floatY:u.y,rodY:T.y,view:[v.x,v.y],
        ice:__ICE.drilled(),gl:gl.getError(),sub:__passStats.sub.calls,refl:__passStats.refl.calls}]
      }""")
            print(state,info,flush=True)
            if opts.output: (opts.output/(state+'.webp')).write_bytes(base64.b64decode(data.split(',')[1]))
            assert info['gl']==0
            assert info['state']==state.split('-')[0]
            if state in ('wait','bite','fight'):
                assert info['r']<.036 and info['floatY']<0 and info['ice']
                assert abs(info['view'][0])<.2 and abs(info['view'][1])<.25
                assert info['rodY']>0
            assert info['sub']==info['refl']==0
        ev('__SAVE.uw=false;__G.pitch=__G.pitchT=0;stepGame(30)')
        p.keyboard.down('Space');ev('stepGame(30)');snap('idle-drill')
        ev('stepGame(21)');snap('idle-mid');ev('stepGame(22)');snap('idle-deep');ev('stepGame(22)');p.keyboard.up('Space');ev('stepGame(55)');snap('idle-hole')
        p.keyboard.press('Space');ev('__G.timer=9;stepGame(55)');snap('wait')
        p.keyboard.press('Space');ev("stepGame(1)");snap('retrieve')
        ev("stepGame(133)");snap('idle-return')
        p.keyboard.press('Space')
        ev('__G.timer=15;stepGame(46);__G.nib=0;__G.timer=.001;stepGame(11)')
        snap('bite')
        # Start a known hook at the hole, then force exhaustion for a repeatable landing.
        ev('const h=__ICE.holePos();__testFight(h.x,h.z);stepGame(30)')
        snap('fight')
        ev("__G.f.stam=0;__G.f.d=2;__G.held=true;stepGame(15)")
        print(ev("[__G.state,__G.stT,__G.f?.d]"),flush=True)
        snap("land")

    assert not errors, errors[:4]
    b.close()
    server.shutdown()
