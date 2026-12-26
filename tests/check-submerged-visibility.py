"""After assembling the game, compare actual RGBA8 transmission frames in 浮萍灣.
Run CHROMIUM=/path/to/chromium python tests/check-submerged-visibility.py.
Add --views to test the main and reflected fish culling and the displaced water grid.
Add --shadows to compare daytime views with identical water grids and a fresh
shadow map on both sides. Add --deep to start at 深水中央 instead.
Counters are GPU submissions, not an estimate of phone FPS.
"""
import functools
import http.server
import json
import os
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128


root = Path(__file__).resolve().parents[1]
shadows = '--shadows' in sys.argv
save = dict(lv=64, total=592, coins=306271, spot=3 if '--deep' in sys.argv else 1,
            sound=False, hour=11.5 if shadows else 23.25,
            wxMode='clear', wxCur='clear', kayak=1, yacht=1, intro=1, gfx='high',
            story=dict(done=['c1', 'c2', 'c3'], seen=['c1', 'c2', 'c3', 's0'],
                       read=['c1', 'c2', 'c3'], backfill=1, intro=1))
setup = """(()=>{
  window.__slowCalls=[]; // keep the game RAF callback name for controlled stepping
  const raf=requestAnimationFrame.bind(window);
  window.requestAnimationFrame=f=>{if(f.name==='frame'){window.tick=f;return -1;}return raf(f);};
  let now=0;
  window.advance=n=>{
    const R=__W.renderer,draw=R.render;
    if(!now)now=performance.now();
    R.render=()=>{};
    try{for(let i=0;i<n;i++)tick(now+=25);}finally{R.render=draw;}
  };
  window.orbit=()=>{
    const canvas=__W.renderer.domElement;
    for(const [name,x] of [['pointerdown',82],['pointermove',220],['pointerup',220]])
      canvas.dispatchEvent(new PointerEvent(name,{pointerId:4,clientX:x,clientY:330,bubbles:true}));
    advance(60);
  };
  function compareBytes(a,b){
    let changed=0,lit=0;
    for(let i=0;i<a.rgba.length;i++){
      changed+=a.rgba[i]!==b.rgba[i];
      if(i%4===3&&a.rgba[i])lit++;
    }
    return {full:a.stats,filtered:b.stats,changed,lit};
  }
  window.compare=()=>{
    const W=__W,R=W.renderer,layer=W.submerged,rt=layer.target,S=W.scene,gl=R.getContext();
    const auto=S.autoUpdate,exposure=R.toneMappingExposure,clock=W.U.uTime.value;
    if(__gfxStatus.level!==7||__G.spot!==window.testSpot||!__G.boatExterior||R.info.autoReset)
      throw Error('Expected highest quality in the exterior boat view and cumulative counters');
    function sample(full){
      // A resized target forces a redraw at the same clock. Automatic transform
      // updates select the full, unstaged fallback in submerged.js.
      S.autoUpdate=full;
      rt.setSize(4,4);
      const draw=R.info.render,calls=draw.calls,tris=draw.triangles;
      layer.render();
      const rgba=new Uint8Array(rt.width*rt.height*4);
      R.readRenderTargetPixels(rt,0,0,rt.width,rt.height,rgba);
      if(gl.getError()||W.U.uTime.value!==clock||exposure!==R.toneMappingExposure)
        throw Error('WebGL, clock or exposure mismatch');
      return {rgba,stats:[draw.calls-calls,draw.triangles-tris]};
    }
    try{
      S.updateMatrixWorld();
      return {size:[rt.width,rt.height],eye:W.camera.getWorldPosition(new THREE.Vector3()).toArray(),
        ...compareBytes(sample(true),sample(false))};
    }finally{S.autoUpdate=auto;}
  };
  window.compareViews=(shadows=false)=>{
    const W=__W,R=W.renderer,gl=R.getContext(),layer=W.submerged,orig=layer.drawFish,results={};
    // Save the full grid before drawVisibility narrows the index range.
    // Other (pre-existing) scenery culling runs identically on both sides.
    const water=W.scene.children.find(o=>o.geometry?.userData?.polarGrid);
    if(!water?.visible)throw Error('Expected visible water grid');
    const fullGrid=water.geometry;
    layer.drawFish=function(camera,draw){
      const sm=R.shadowMap,req=sm.needsUpdate,auto=sm.autoUpdate,render=sm.render;
      const rt=R.getRenderTarget(),w=rt?.width||gl.drawingBufferWidth,h=rt?.height||gl.drawingBufferHeight;
      function sample(full){
        sm.needsUpdate=shadows&&!rt;
        const rgba=new Uint8Array(w*h*4);
        R.state.buffers.depth.setMask(true);R.state.buffers.color.setMask(true);R.clear();
        const info=R.info.render,c=info.calls,t=info.triangles;
        if(full){
          const packed=water.geometry;
          try{if(!shadows)water.geometry=fullGrid;draw();}finally{water.geometry=packed;}
        }else orig.call(layer,camera,draw);
        if(sm.render!==render)throw Error('Shadow renderer was not restored');
        if(rt)R.readRenderTargetPixels(rt,0,0,w,h,rgba);
        else gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
        let depth;
        if(shadows&&!rt){
          const map=W.scene.children.find(o=>o.isDirectionalLight&&o.castShadow).shadow.map;
          depth=new Uint8Array(map.width*map.height*4);
          R.readRenderTargetPixels(map,0,0,map.width,map.height,depth);
          if(!depth.some(v=>v!==255))throw Error('Empty shadow map');
        }
        if(gl.getError())throw Error('WebGL error');
        return {rgba,depth,stats:[info.calls-c,info.triangles-t]};
      }
      try{
        sm.needsUpdate=sm.autoUpdate=false;
        const a=sample(true),b=sample(false);
        if(a.depth)results.shadowChanged=compareBytes({rgba:a.depth},{rgba:b.depth}).changed;
        results[rt?'reflection':'main']={size:[w,h],...compareBytes(a,b)};
      }finally{sm.autoUpdate=auto;sm.needsUpdate=req;}
    };
    try{W.U.uTime.value+=.05;W.render();}finally{layer.drawFish=orig;}
    return results;
  };
})()"""

with Server(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root))) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=[
        '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader',
        '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 360, 'height': 780}, device_scale_factor=2,
                            has_touch=True, is_mobile=True, service_workers='block',
                            user_agent='Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36')
    page.add_init_script(setup + ';window.testSpot=' + str(save['spot']))
    page.add_init_script("localStorage.setItem('swampAngler.v1',JSON.stringify(" + json.dumps(save) + "))")
    page.route('**/*', lambda r: r.continue_() if '127.0.0.1' in r.request.url else r.abort())
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:250]))
    page.on('console', lambda e: errors.append(e.text[:300])
            if e.type == 'error' and 'ERR_FAILED' not in e.text else None)
    page.goto('http://127.0.0.1:%s/?fish=bluegill' % server.server_port, wait_until='domcontentloaded')
    page.wait_for_function('!!window.__GAME_READY&&!!window.tick', timeout=60000)
    page.evaluate("document.getElementById('startBtn').click();advance(4)")
    for _ in range(8):
        page.wait_for_timeout(650)
        page.evaluate("advance(10)")
    page.evaluate("document.getElementById('boatView').click();advance(55)")
    results = []
    savings = []
    for i in range(4):
        if i:
            page.evaluate("orbit()")
        result = page.evaluate("compare()")
        print(i, result, flush=True)
        assert result['changed'] == 0 and result['full'][1] >= result['filtered'][1], result
        results.append(result)
        if '--views' in sys.argv or shadows:
            views = page.evaluate("compareViews", shadows)
            print('views', views, flush=True)
            if shadows:
                assert views['shadowChanged'] == 0, views
                savings.append(views['main']['full'][1] - views['main']['filtered'][1])
            for name in ('main', 'reflection'):
                view = views[name]
                assert view['changed'] == 0 and view['full'][1] >= view['filtered'][1], view
    assert not errors, errors
    if shadows:
        assert max(savings) > 0, savings
    assert len({tuple(round(x) for x in r['eye']) for r in results}) == 4
    assert any(r['full'][1] > r['filtered'][1] for r in results)
    assert any(r['lit'] > 0 for r in results)
    browser.close()
    server.shutdown()
