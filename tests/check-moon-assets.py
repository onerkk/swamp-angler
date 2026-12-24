"""Exercise Mobile Moon Bay model loading at 04:36, entirely on loopback.

CHROMIUM_PATH=/path/to/chromium python3 tests/check-moon-assets.py --output /tmp/moon
Use --case wasm (repeatable) to run specific cases. For --case control, the
df38a70 shell, main and loaders are read from Git. A historical build folder
provided with --bundle can replace Git in a shallow checkout.
"""
from collections import Counter
from functools import partial
from pathlib import Path
from runpy import run_path
from threading import Thread
from time import monotonic
from urllib.parse import urlsplit
import argparse
import json
import os
import subprocess

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
fixture = run_path(str(ROOT / 'tests/check-moon-boat.py'))
CASES = ('normal', 'wasm', 'corrupt', 'decode-error', 'worker', 'blob', 'first-failure', 'lod', 'blocked', 'control')
CRITICAL = {'models/arms.glb', 'models/canoe.glb', 'models/rod_real2.glb',
            'models/mermaid_v2.glb', 'rock_lake.glb'}
HISTORICAL = ('index.html', 'app_main.js', 'vendor/DRACOLoader.js', 'vendor/GLTFLoader.js')
LOD = {'models/lod/rock_lake_lod0.glb', 'models/lod/rock_lake_lod1.glb'}
KEY = 'swampAngler.v1'

# Observe actual visible scene geometry, not just response codes or __GAME_READY.
PROBE = """() => {
  const s=__W.scene, reef=s.getObjectByName('MoonBayReef'), out={
    rocks:0,wood:false,arms:0,rod:false,mer:false,plastic:false,timber:false,
    grips:['L','R'].filter(k=>s.getObjectByName('HoldoverGrip'+k)?.visible).length,
    proxies:0,round:0, colliders:__W.fishingPhysics.boxes.filter(b=>b.label==='月光灣礁石').length
  };
  reef.traverseVisible(m=>{
    if(!m.isMesh)return;
    if(m.name.startsWith('LakeRock')&&m.material.map?.image)out.rocks++;
    else{
      out.proxies++;
      // Check actual local vertices, since a scan-derived rock may reuse a
      // sphere topology while deforming its surface by a large amount.
      const p=m.geometry.attributes.position;
      let min=Infinity,max=0;
      for(let i=0;i<p.count;i++){
        const radius=Math.hypot(p.getX(i),p.getY(i),p.getZ(i));
        min=Math.min(min,radius);max=Math.max(max,radius);
      }
      if(max-min<max*.01)out.round++;
    }
  });
  // Only count the skinned quest NPC under the two moon lights. Another
  // avatar's glTF also has a node named geometry_0.
  s.children.find(o=>o.visible&&o.children.filter(c=>c.isPointLight).length===2)?.traverseVisible(m=>{
    if(m.isSkinnedMesh&&m.material.map?.image)out.mer=true;
  });
  s.traverseVisible(m=>{
    if(!m.isMesh)return;
    if(m.name==='Base_PBR_0'&&m.material.map?.image)out.wood=true;
    if(m.name==='Object_6'&&m.isSkinnedMesh&&m.material.map?.image)out.arms++;
    if(m.material.color?.getHex()===0xf2b705 && m.geometry.type==='SphereGeometry')out.plastic=true;
    if(Array.isArray(m.material)&&m.material.some(k=>k.customProgramCacheKey()==='realRodCurve'))
      out.rod=m.layers.mask===4;
  });
  s.getObjectByName('MoonSkiffTimber')?.traverseVisible(m=>{
    if(m.isMesh&&[m.material].flat().some(k=>k.map?.image))out.timber=true;
  });
  return out;
}"""


def historical(bundle):
    if bundle:
        return {name: (bundle/name).read_bytes() for name in HISTORICAL if (bundle/name).exists()}
    return {name: subprocess.check_output(['git', 'show', 'df38a70:'+name], cwd=ROOT)
            for name in HISTORICAL}


def check(browser, url, case, args):
    before = historical(args.bundle) if case == 'control' else {}
    if case == 'control':
        assert 'index.html' in before and 'app_main.js' in before
    save = dict(fixture['SAVE'], hour=4.6)
    state = {'origins': [{'origin': url, 'localStorage': [{'name': KEY, 'value': json.dumps(save)}]}]}
    ctx = browser.new_context(storage_state=state, viewport={'width': 355, 'height': 768},
                              device_scale_factor=2 if args.output else 1,
                              is_mobile=True, has_touch=True, service_workers='block',
                              user_agent='Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 '
                                         '(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36')
    page = ctx.new_page()
    page.add_init_script(fixture['CLOCK'])
    if case in ('worker', 'blob'):
        page.add_init_script("""window.Worker=class extends Worker{
          constructor(src,...args){
            if(%s || String(src).startsWith('blob:'))
              throw new DOMException('Worker blocked by test','SecurityError');
            super(src,...args);
          }
        }""" % json.dumps(case == 'worker'))
    errors, hits, held = [], Counter(), []
    page.on('pageerror', lambda error: errors.append(str(error)[:200]))

    def route(r):
        if not r.request.url.startswith(url+'/'):
            return r.abort()
        path = urlsplit(r.request.url).path.lstrip('/')
        if path in before:
            return r.fulfill(body=before[path], content_type='text/html' if path.endswith('html')
                             else 'application/javascript')
        if case == 'lod' and path in LOD:
            held.append(r)  # Withhold both optional meshes until the page closes.
            hits[path] += 1
            return
        if path.endswith('draco_decoder.wasm') and case in ('control', 'wasm', 'corrupt'):
            hits['wasm'] += 1
            if case == 'corrupt':
                return r.fulfill(status=200, body=b'\x00asm\x01\x00\x00\x00\x01\x80',
                                 content_type='application/wasm')
            return r.fulfill(status=404, body='Missing decoder')
        if case=='decode-error' and path=='models/arms.glb' and not hits[path]:
            # Valid glTF container with one broken compressed primitive.
            data=bytearray((ROOT/path).read_bytes())
            n=int.from_bytes(data[12:16],'little')
            doc=json.loads(data[20:20+n].decode())
            ext=doc['meshes'][0]['primitives'][0]['extensions']['KHR_draco_mesh_compression']
            offset=28+n+doc['bufferViews'][ext['bufferView']].get('byteOffset',0)
            data[offset:offset+8]=bytes(8)
            hits[path]+=1
            return r.fulfill(body=bytes(data),content_type='model/gltf-binary')
        if path=='models/moon_rescue.glb':
            hits['rescue'] += 1
        if path in CRITICAL:
            hits[path] += 1
            # A dropped connection is retried for as long as the player waits, so
            # only a definite refusal (a filtering proxy, a removed file) may
            # bring in the uncompressed swimmer and the simple boat for good.
            if case == 'blocked':
                return r.fulfill(status=403, body='Filtered')
            if case == 'first-failure' and hits[path] == 1:
                return r.abort('connectionreset')
        return r.continue_()

    page.route('**/*', route)
    try:
        page.goto(url+'/index.html', wait_until='domcontentloaded')
        page.wait_for_function('!!window.__GAME_READY && !!window.tick', timeout=60000)
        ev = page.evaluate
        ev("document.getElementById('startBtn').click();__MOONPH.fix(.5);stepGame(4)")
        ev("__G.base.set(-10,0,-43.5);__G.head=.1;__G.pitch=__G.pitchT=.27;stepGame(1)")
        start = monotonic()
        while True:
            page.wait_for_timeout(250)
            ev('__G.hour=4.6;stepGame(2)')
            result = ev(PROBE)
            elapsed = monotonic()-start
            if case == 'blocked' and page.locator('#arrival button').is_visible():
                # The curtain waits for the real canoe, then offers to go ahead without it.
                page.locator('#arrival button').click()
                ev("__G.base.set(-10,0,-43.5);__G.head=.1;__G.pitch=__G.pitchT=.27;stepGame(2)")
            if case in ('control', 'blocked'):
                if elapsed >= 5 and (case == 'control' or ev("__G.state==='idle'")) and CRITICAL.issubset(hits) and (case=='control' or result['mer']):
                    break
            elif (result['rocks'] == 6 and result['arms'] == 2 and result['wood']
                  and result['rod'] and result['mer']
                  # Full assets may arrive before either queued variant is requested.
                  and (case != 'lod' or LOD.issubset(hits))):
                break
            assert elapsed < 75, (case, result, hits, errors[:3])
        assert ev("__G.state==='idle' && !__G.boatExterior && __MOON.active()")
        assert ev('__G.saveRef.lv===64 && __G.saveRef.coins===311767')
        assert result['colliders'] == 6 and CRITICAL.issubset(hits), (result, hits)
        if case == 'lod':
            assert LOD.issubset(hits), hits
        if case in ('control', 'wasm', 'corrupt'):
            assert hits['wasm'], 'No decoder request failed'
        if case == 'control':
            assert result['plastic'] and result['round'] == 6 and result['arms'] == 0, result
            assert not any(result[k] for k in ('rocks', 'wood', 'rod', 'mer')), result
        elif case == 'blocked':
            assert result['timber'] and not result['plastic'] and not result['wood'], result
            assert result['proxies'] == 6 and not result['round'], result
            assert result['grips']==2 and result['mer'] and hits['rescue']==1, (result,hits)
            assert all(hits[path] <= 3 for path in CRITICAL if path in ('models/arms.glb','models/canoe.glb')), hits
        else:
            assert not (result['proxies'] or result['plastic'] or result['grips'] or hits['rescue']), result
            if case=='decode-error':
                assert hits['models/arms.glb']==2, hits
            if case == 'first-failure':
                assert all(hits[path] >= 2 for path in CRITICAL), hits
        if args.output:
            args.output.mkdir(parents=True, exist_ok=True)
            ev('__G.hour=4.6;stepGame(1,true)')
            page.screenshot(path=args.output/(case+'.jpg'), quality=92)
        if case != 'control':
            assert not errors, errors[:3]
        print(case, 'PASS', result, 'page errors', len(errors), flush=True)
    finally:
        for request in held:
            request.abort()
        ctx.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--case', choices=CASES, action='append')
    parser.add_argument('--bundle', type=Path, help='Historical control only')
    parser.add_argument('--output', type=Path)
    options = parser.parse_args()
    serve = partial(fixture['Handler'], directory=str(ROOT))
    with fixture['Host'](('127.0.0.1', 0), serve) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            chrome = pw.chromium.launch(
                executable_path=os.getenv('CHROMIUM_PATH') or os.getenv('CHROMIUM'),
                args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader',
                      '--disable-dev-shm-usage', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
            for name in options.case or CASES:
                check(chrome, f'http://127.0.0.1:{server.server_port}', name, options)
            chrome.close()
        finally:
            server.shutdown()
