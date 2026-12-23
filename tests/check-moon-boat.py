"""Reproduce the stationary 056° skiff at Moon Bay and check the actual rendered meshes.

Run with Playwright and optional CHROMIUM_PATH. --output saves a landscape JPEG.
For the failing control, use --before --bundle DIR with app_main.js and index.html
from cba155c. The same shot is staged for both runs. The 40 ms test clock is not
a performance measurement.
"""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import math
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CHAPTERS = ["c1", "c2", "c3", "c4", "ice", "c5", "c6", "c7"]
SAVE = dict(lv=64, total=592, coins=311767, spot=4, sound=False, hour=23.65,
            wxMode="clear", wxCur="clear", kayak=1, yacht=1, mer=dict(n=1), intro=1, gfx="high",
            story=dict(ending=1, done=CHAPTERS, seen=CHAPTERS+["lantern", "e1"], read=CHAPTERS, backfill=1, intro=1))
CLOCK = """(()=>{
  window.__slowCalls=[];
  let seed=7932491,last=0;
  Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const raf=requestAnimationFrame.bind(window);
  window.requestAnimationFrame=fn=>{if(fn.name==='frame'){window.tick=fn;return -1}return raf(fn)};
  window.stepGame=(steps,draw=false)=>{
    const r=__W.renderer,render=r.render;
    if(!last)last=performance.now();
    if(!draw)r.render=()=>{};
    try{for(let i=0;i<steps;i++)tick(last+=40)}finally{r.render=render}
  };
})()"""

MESH_CHECK = """
() => {
  const G=__G,W=__W,T=THREE,rocks=[];
  W.scene.traverseVisible(o=>{
    if(o.isMesh && o.name.startsWith('rock_moss_set_01_rock') &&
       o.getWorldPosition(new T.Vector3()).distanceTo(new T.Vector3(-10.48,0,-51.53))<5.1) rocks.push(o);
  });
  rocks.sort((a,b)=>a.name.localeCompare(b.name));
  const boat=W.scene.children.find(o=>o.children.some(c=>c.userData.hullCap));
  const shell=boat.getObjectByName('Base_PBR_0');
  if(rocks.length!==6 || !shell || !boat.visible || !G.boatExterior || !__MOON.active())
    throw Error('Missing reef, full canoe mesh, or Moon Bay at night');
  // Independent, conservative oracle. Project the actual glTF vertices to XZ,
  // including a full-height prism of the canoe to cover its heave, pitch and roll.
  function vertices(mesh,space){
    mesh.updateWorldMatrix(true,false);
    const m=space?space.clone().multiply(mesh.matrixWorld):mesh.matrixWorld;
    const p=mesh.geometry.attributes.position;
    return Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(m));
  }
  function outline(points){
    const half=arr=>{
      const h=[];
      for(const p of arr){
        while(h.length>1){
          const a=h[h.length-2],b=h[h.length-1];
          if((b.x-a.x)*(p.z-a.z)>(b.z-a.z)*(p.x-a.x))break;
          h.pop();
        }
        h.push(p);
      }
      return h.slice(0,-1);
    };
    points.sort((a,b)=>a.x-b.x||a.z-b.z);
    return half(points).concat(half(points.reverse()));
  }
  function separated(a,b){
    return a.some((p,i)=>{
      const q=a[(i+1)%a.length];
      return b.every(r=>(q.x-p.x)*(r.z-p.z)<=(q.z-p.z)*(r.x-p.x));
    });
  }
  const shore=rocks.map(r=>outline(vertices(r)));
  boat.updateWorldMatrix(true,false);
  const pts=vertices(shell,boat.matrixWorld.clone().invert()),bounds=new T.Box3().setFromPoints(pts);
  const prism=outline(pts).flatMap(v=>[v.clone().setY(bounds.min.y),v.clone().setY(bounds.max.y)]);
  // Test the moving paddle separately. Its centreline can penetrate a stone
  // while the entire wooden hull stays clear.
  const shaft=boat.getObjectByName('Paddle'),ray=new T.Raycaster(),tip=new T.Vector3();
  function sample(){
    boat.updateWorldMatrix(true,false);
    if(!boat.visible || !Number.isFinite(G.base.x+G.base.z+G.head) ||
       Math.hypot(boat.position.x-G.base.x,boat.position.z-G.base.z)>.001)
      throw Error('Invalid or stale boat transform');
    for(const side of [-1,1]){
      ray.ray.origin.setFromMatrixPosition(shaft.matrixWorld);
      tip.set(side*1.43,0,0).applyMatrix4(shaft.matrixWorld);
      ray.far=ray.ray.origin.distanceTo(tip);
      ray.ray.direction.subVectors(tip,ray.ray.origin).normalize();
      const rock=ray.intersectObjects(rocks)[0];
      if(rock)throw Error('Paddle struck '+rock.object.name+' at '+rock.distance+' m, base '+G.base.toArray());
    }
    const hull=outline(prism.map(p=>p.clone().applyMatrix4(boat.matrixWorld)));
    return shore.findIndex(poly=>!separated(hull,poly)&&!separated(poly,hull))+1;
  }
  function place(x,z,degrees){
    G.base.set(x,0,z);
    G.head=-degrees*Math.PI/180;
  }
  function key(code,on){ dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code:'Key'+code})); }
  function trace(n,input=''){
    const start=[G.base.x,G.base.z,G.head];
    if(input)key(input,true);
    let hit=0,count=0,jump=0,last=G.base.clone();
    for(let i=0;i<n;i++){
      stepGame(1);
      const r=sample();
      if(r){hit=hit||r;count++;}
      jump=Math.max(jump,last.distanceTo(G.base));last.copy(G.base);
    }
    if(input)key(input,false);
    return {n,start,end:[G.base.x,G.base.z,G.head],hit,count,jump};
  }
  window.checkReef={place,trace,rocks};
  place(-9.93,-49.53,56);
  const first=trace(1),rest=trace(40);
  return {first,rest,angle:document.getElementById('boatHeading').textContent,
    colliders:W.fishingPhysics.boxes.filter(b=>b.label==='月光灣礁石').length};
}
"""

DRIVE = """() => {
  const {rocks,trace,place}=checkReef;
  const out={};
  for(const [i,r] of rocks.entries()){
    const v=r.getWorldPosition(new THREE.Vector3());
    place(v.x,v.z,i*60);
    out['rock'+(i+1)]=trace(1);
    out['stationary'+(i+1)]=trace(4);
  }
  place(-10.28,-46.25,270);
  out.broadside=trace(1);
  out.paddle=trace(47,'D');
  out.coast=trace(40);
  place(-10.28,-45.54,270);
  out.side=trace(4);
  out.turn=trace(47,'D');
  out.pause=trace(40);
  place(-10.28,-43.5,0);
  out.bow=trace(65,'W');
  out.back=trace(38,'S');
  out.rest=trace(135);
  place(-7.1,-42,320);
  out.slide=trace(97,'W');
  out.stop=trace(140);
  // The mermaid disappears in daylight, the reef remains solid.
  __G.hour=12;
  place(-10.28,-43.5,180);
  out.stern=trace(95,'S');
  if(__MOON.active()||!__W.scene.getObjectByName('MoonBayReef').visible)throw Error('Daytime reef lost');
  return out;
}"""


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def copyfile(self, source, target):
        try:
            super().copyfile(source, target)
        except (ConnectionResetError, BrokenPipeError):
            pass


class Host(ThreadingHTTPServer):
    request_queue_size = 128


def check(browser, url, opts):
    p = browser.new_page(viewport={"width": 768, "height": 355}, device_scale_factor=2,
                         is_mobile=True, has_touch=True, service_workers="block",
                         user_agent="Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 "
                                    "(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36")
    p.add_init_script(CLOCK)
    p.add_init_script("localStorage.setItem('swampAngler.v1',JSON.stringify("+json.dumps(SAVE)+"))")
    p.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
    if opts.bundle:
        p.route(url+"app_main.js*", lambda r: r.fulfill(path=opts.bundle/"app_main.js"))
        p.route(url+"index.html", lambda r: r.fulfill(path=opts.bundle/"index.html"))
    held, errors = [], []
    if not opts.before:
        p.route(url+"rock_moss_set_01.glb*", lambda r: held.append(r))
    p.on("pageerror", lambda e: errors.append(str(e)[:240]))
    p.goto(url+"index.html", wait_until="domcontentloaded")
    p.wait_for_function("!!window.__GAME_READY && !!window.tick", timeout=60000)
    ev = p.evaluate
    ev("document.getElementById('startBtn').click();__MOONPH.fix(.5);stepGame(4)")
    p.wait_for_function("__W.scene.getObjectByName('Base_PBR_0')!==undefined", timeout=60000)
    for _ in range(6):
        ev("stepGame(11)")
        p.wait_for_timeout(620)
    ev("document.getElementById('boatView').click();stepGame(40)")
    if not opts.before:
        # Delay the real GLB so a moored skiff must clear the visible placeholders first.
        assert held, "Reef asset not intercepted"
        proxies, colliders, position = ev("""()=>{
          const reef=__W.scene.getObjectByName('MoonBayReef');
          __G.base.set(-9.93,0,-49.53);__G.head=-56*Math.PI/180;stepGame(1);
          return [reef.children[0].children.length,
            __W.fishingPhysics.boxes.filter(b=>b.label==='月光灣礁石').length,__G.base.toArray()];
        }""")
        assert proxies == colliders == 6 and math.dist(position, [-9.93, 0, -49.53]) > 1
        p.unroute(url+"rock_moss_set_01.glb*")
        for request in held:
            request.continue_()
        p.wait_for_function("""__W.scene.getObjectByName('MoonBayReef')
            .getObjectByName('rock_moss_set_01_rock01')!==undefined""")
        assert math.dist(position, ev("stepGame(5);__G.base.toArray()")) < .001
    p.mouse.move(390, 110)
    p.mouse.down()
    p.mouse.move(352, 170)
    p.mouse.up()
    shot = ev(MESH_CHECK)
    print("056°", shot, flush=True)
    assert shot["angle"] == "056°" and shot["rest"]["jump"] == 0
    if opts.output:
        opts.output.mkdir(parents=True, exist_ok=True)
        # Wait for the same live subtitle as in the original report.
        ev("""()=>{
          const lines=Array.from(document.body.children);
          const ready=()=>lines.some(line=>line.style.opacity==='1' && line.textContent.includes('林秋月說'));
          for(let i=0;i<250&&!ready();i++)stepGame(1);
          if(!ready())throw Error('Expected dialogue did not play');
          stepGame(1,true);
        }""")
        p.wait_for_timeout(400)
        p.screenshot(path=opts.output/("before.jpg" if opts.before else "after.jpg"), quality=94)
    if opts.before:
        assert shot["first"]["hit"] == 5 and shot["rest"]["count"] == 40
        assert not errors, errors
        return
    assert shot["colliders"] == 6 and 1 < shot["first"]["jump"] < 5
    runs = ev(DRIVE)
    for name, data in runs.items():
        assert data["count"] == 0, (name, data)
        if name == "broadside":
            assert data["jump"] < 1, (name, data)
        elif name.startswith("rock"):
            assert 1 < data["jump"] < 5, (name, data)
        elif name.startswith("stationary") or name in ("side", "turn"):
            assert data["jump"] == 0, (name, data)
        else:
            assert data["jump"] < .10, (name, data)
    # Verify the controls actually moved, reached a barrier and allowed escape.
    assert .1 < abs(runs["turn"]["end"][2]-runs["turn"]["start"][2]) < .8
    assert -45.4 < runs["bow"]["end"][1] < -44.6
    assert runs["back"]["end"][1] > runs["bow"]["end"][1]+.6
    assert -46 < runs["stern"]["end"][1] < -45
    start, end = runs["slide"]["start"], runs["slide"]["end"]
    # The shore is parallel to X. The glancing blow must add sideways travel.
    assert start[0]-end[0] > (start[1]-end[1])*math.tan(math.radians(40))+.1
    assert not shot["first"]["count"] and not shot["rest"]["count"] and not errors, errors
    print("No overlapping glTF footprints in", 41+sum(r["n"] for r in runs.values()), "frames")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--before", action="store_true")
    parser.add_argument("--bundle", type=Path)
    parser.add_argument("--output", type=Path)
    options = parser.parse_args()
    with Host(("127.0.0.1", 0), partial(Handler, directory=str(ROOT))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            chromium = pw.chromium.launch(
                executable_path=os.getenv("CHROMIUM_PATH") or os.getenv("CHROMIUM"),
                args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--disable-dev-shm-usage"])
            check(chromium, f"http://127.0.0.1:{server.server_port}/", options)
            chromium.close()
        finally:
            server.shutdown()
