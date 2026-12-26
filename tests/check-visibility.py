"""Run python tests/check-visibility.py [dock reeds ...] after building.
Use "boat" to compare fresh and cached captures in third person.
No game files are changed. Each back-to-back comparison wraps one synchronous
render callback at the original camera/projection, before TAA or the viewmodel.
"""
from pathlib import Path
import json,sys,os,threading,atexit,http.server,functools
from playwright.sync_api import sync_playwright
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
class LocalServer(http.server.ThreadingHTTPServer):
 request_queue_size=128
 def handle_error(self,*args): pass
root=Path(__file__).resolve().parents[1]
server=LocalServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
port=str(server.server_port)
threading.Thread(target=server.serve_forever,daemon=True).start()
atexit.register(server.server_close)
shots=sys.argv[1:] or ['dock','reeds','bank','reverse','turn','left']
seed=dict(lv=64,total=592,coins=306271,spot=0,sound=False,hour=10.25,wxMode='clear',wxCur='clear',kayak=1,yacht=1,intro=1,gfx='high',
          story=dict(done=['c1','c2','c3'],seen=['c1','c2','c3','s0'],read=['c1','c2','c3'],backfill=1,intro=1))
boat=shots==["boat"]
if boat: seed.update(spot=1,hour=23.25)
setup="""(()=>{
window.__slowCalls=[];  // preserve the frame callback name for manual stepping
let seed=7932491;
const stableRandom=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const raf=requestAnimationFrame.bind(window);let last=0;
window.requestAnimationFrame=fn=>{if(fn.name==='frame'){window.tick=fn;return -1}return raf(fn)};
window.stepGame=(steps,draw=false,dt=25)=>{
 let R=__W.renderer,render=R.render;
 if(!draw)R.render=()=>{};
 if(!last)last=performance.now();
 try{for(let i=0;i<steps;i++)tick(last+=dt)}finally{R.render=render}
};
window.compare=()=>{
 const W=__W, R=W.renderer, I=R.info, gl=R.getContext(), original=W.drawVisibility.draw, real=R.render;
 const results={level:__gfxStatus.level,yaw:__G.yaw,pitch:__G.pitch},failure=[];
 if(__gfxStatus.level!==7 || I.autoReset)throw Error("Require high 7 and cumulative counters");
 const check=(ok,msg)=>{if(!ok){failure.push(msg);throw Error(msg)}};
 W.drawVisibility.draw=function(cam,callback){
  const kind=(cam===W.camera)?'main':'reflection', rt=R.getRenderTarget(), sm=R.shadowMap;
  check((kind==='main')===(!rt),'wrong target '+kind);
  const width=rt?.width||gl.drawingBufferWidth,height=rt?.height||gl.drawingBufferHeight;
  const oldShadow=[sm.autoUpdate,sm.needsUpdate], fixedTime=performance.now(), fixedDate=Date.now(), dateNow=Date.now,random=Math.random,initialSeed=seed;
  const sceneTime=W.U.uTime.value,camWorld=cam.matrixWorld.clone(),projection=cam.projectionMatrix.clone();
  let runs=0;
  function capture(visible){
   let counters;
   R.render=function(s,c){
    check(s===W.scene&&c===cam,'unexpected scene/camera');
    check(rt===R.getRenderTarget()&&sceneTime===W.U.uTime.value,'target / time changed');
    check(camWorld.equals(cam.matrixWorld)&&projection.equals(cam.projectionMatrix),'transforms changed');
    const pc=I.render.calls,pt=I.render.triangles;
    const result=real.apply(this,arguments);
    counters={calls:I.render.calls-pc,triangles:I.render.triangles-pt};runs++;
    return result;
   };
   sm.autoUpdate=false;sm.needsUpdate=false;seed=initialSeed;
   R.state.buffers.depth.setMask(true);R.state.buffers.color.setMask(true);
   R.clear(true,true,true);
   if(visible)original.call(W.drawVisibility,cam,callback);else callback();
   const data=new Uint8Array(width*height*4);
   if(rt)R.readRenderTargetPixels(rt,0,0,width,height,data);
   else gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data);
   check(gl.getError()===gl.NO_ERROR,'GL error during '+kind);
   return {data,counters};
  }
  try{
    Object.defineProperty(performance,'now',{configurable:true,value:()=>fixedTime}); Date.now=()=>fixedDate;Math.random=stableRandom;
    const a=capture(false),b=capture(true);
    check(runs===2,'expected 2 renders, got '+runs);
    let changed=0,alpha=0,maxDelta=0,absDelta=0,over1=0,lit=0,signature=0;
    let minX=width,minY=height,maxX=-1,maxY=-1;
    for(let i=0;i<a.data.length;i+=4){
      let diff=0;
      for(let j=i;j<i+3;j++){const d=Math.abs(a.data[j]-b.data[j]);diff=Math.max(diff,d);absDelta+=d;}
      if(a.data[i+3]!==b.data[i+3])alpha++;
      if(a.data[i]||a.data[i+1]||a.data[i+2])lit++;
      signature=(Math.imul(signature,31)+a.data[i]+a.data[i+1]+a.data[i+2])|0;
      if(diff>0){const x=(i/4)%width,y=height-1-Math.floor(i/(4*width));minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);changed++;}
      if(diff>1)over1++;
      maxDelta=Math.max(maxDelta,diff);
    }
    check(lit>0,'empty '+kind);
    results[kind]={width,height,pixels:width*height,lit,signature,changed,alpha,over1,maxDelta,absDelta,box:changed?[minX,minY,maxX,maxY]:null,unculled:a.counters,culled:b.counters,time:sceneTime};
  }finally{
    R.render=real;sm.autoUpdate=oldShadow[0];sm.needsUpdate=oldShadow[1];
    delete performance.now;Date.now=dateNow;Math.random=random;
  }
 };
 try{stepGame(1,true);}finally{W.drawVisibility.draw=original;R.render=real;}
 check(!failure.length&&results.main&&results.reflection,'missing or failed pass '+JSON.stringify(failure));
 return results;
};
})()"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-background-timer-throttling'])
 p=b.new_page(viewport={'width':360,'height':780},device_scale_factor=2,has_touch=True,is_mobile=True,user_agent='Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',service_workers='block')
 p.add_init_script(setup)
 p.add_init_script("localStorage.setItem('swampAngler.v1',JSON.stringify("+json.dumps(seed)+"))")
 p.route('**/*',lambda r:r.continue_() if '127.0.0.1' in r.request.url else r.abort())
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)[:220]))
 p.on('console',lambda e: errors.append(e.text[:280]) if e.type=='error' and 'ERR_FAILED' not in e.text else None)
 print('start',shots,flush=True)
 p.goto('http://127.0.0.1:'+port+'/?fish=bluegill',wait_until='domcontentloaded')
 p.wait_for_function('!!window.__GAME_READY&&!!window.tick',timeout=60000)
 ev=p.evaluate
 ev("document.getElementById('startBtn').click();stepGame(4)")
 p.wait_for_timeout(650)
 print(ev("[__G.state,__G.hour,__gfxStatus.level,__W.renderer.domElement.width]"))
 for _ in range(7):
  ev("stepGame(11)");p.wait_for_timeout(620)
 if boat:
  ev("document.getElementById('boatView').click();stepGame(48)")
  p.wait_for_timeout(750)
  assert ev("__G.boatExterior && __G.spot===1 && __gfxStatus.level===7")
  # The first render refreshes the textures. The second reuses them. No
  # simulation, input, sun movement or projection change between captures.
  ev("""window.compareBoat=()=>{
   const W=__W,R=W.renderer,gl=R.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
   const previous=performance.now(),exposure=R.toneMappingExposure;
   const capture=()=>{
    W.render();
    if(R.toneMappingExposure!==exposure||R.toneMapping!==THREE.ACESFilmicToneMapping)throw Error('capture state leaked');
    const data=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
    if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL failure');
    return {data,stats:JSON.parse(JSON.stringify(__passStats))};
   };
   W.U.uTime.value+=.05;
   // Two consecutive captures must not advance temporal history.
   const taa=window.__noTAA;
   try{
    window.__noTAA=true;
    Object.defineProperty(performance,'now',{configurable:true,value:()=>previous});
    const a=capture(),b=capture();
    let changed=0,max=0,sum=0,lit=0;
    for(let i=0;i<a.data.length;i+=4){
     const diff=Math.max(...[0,1,2].map(j=>Math.abs(a.data[i+j]-b.data[i+j])));
     if(a.data[i+1])lit++;
     if(diff)changed++;
     max=Math.max(max,diff);sum+=diff;
    }
    return {w,h,changed,max,lit,mean:sum/(w*h),fresh:a.stats,cached:b.stats};
   }finally{delete performance.now;window.__noTAA=taa;}
  }""")
  bad=[]
  for name,heading,hour in [('out',.25,23.25),('bank',2.90,23.25),('day',.25,10.25)]:
   ev(f"__G.head={heading};__G.hour={hour};stepGame(65)")
   p.wait_for_timeout(610)
   ev("stepGame(21)")
   result=ev("compareBoat()")
   print(name,json.dumps(result),flush=True)
   assert result['lit']>50000
   for ps in ('sub','refl'):
    assert result['fresh'][ps]['calls']>0 and not result['cached'][ps]['calls']
   if result['max']>1 or result['mean']>.01:bad.append(name)
  assert not errors,errors
  b.close()
  assert not bad,('capture-dependent brightness',bad)
  sys.exit()
 ev("stepGame(2,true)")
 print("warmup",ev("[__passStats,__G.yaw,__G.pitch]"),flush=True)
 poses={'dock':None,'reeds':1.6,'bank':-1.45,'reverse':3.10,'turn':.67,'left':-.72}
 report={}
 for label in shots:
  yaw=poses[label]
  if yaw is not None:ev(f"__G.yaw=__G.yawT={yaw};stepGame(16)")
  print('start pair',label,flush=True)
  measured=ev("compare()")
  print(label,json.dumps(measured),flush=True)
  report[label]=measured
  for kind in ('main','reflection'):
   r=measured[kind]
   assert not r['changed'] and not r['alpha'], (label,kind,r)
   assert r['culled']['triangles'] <= r['unculled']['triangles'], (label,kind,r)
 assert not errors,errors
 assert any(m['main']['culled']['triangles']<m['main']['unculled']['triangles'] for m in report.values())
 b.close()
