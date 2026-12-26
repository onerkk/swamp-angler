"""起魚檢查：魚離水 → 換成正面鏡頭 → 雙手捧著 → 賣出或放生，直向、橫向、碼頭、獨木舟、遊艇、冰湖都跑。

會擋下的問題：鏡頭變成無效數字（整個畫面黑掉）、手沒有碰到魚、臉或魚跑出畫面、被卡片蓋住、
為了拍照收起來的搖椅水桶沒放回去、收完魚鏡頭沒回到身後。用法：CHROMIUM_PATH=... python3 tests/check-catch.py
"""
import importlib.util
import json
import os
import threading
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'tests' / file)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


phone, hud = load('phone', 'check-phone-gpu.py'), load('hud', 'check-hud-layout.py')

SETUP = r"""()=>{const T=THREE,W=__W,G=__G,V=()=>new T.Vector3();let B=null;
 const bones=()=>{if(B)return B;B={};W.scene.getObjectByName('Angler').traverse(b=>{if(b.isBone)B[b.name.replace(/^Bip01[ _]?/,'').replace(/[ _]/g,'')]=b;});return B;};
 const at=o=>o.getWorldPosition(V()),px=p=>{const q=p.clone().project(W.camera);return[(q.x+1)/2*innerWidth,(1-q.y)/2*innerHeight,q.z];};
 // 場景裡每一件東西看不看得到、擺在哪裡：收起來的道具要原封不動放回去
 window.__props=()=>{const m={};W.scene.traverse(o=>{if(o.isInstancedMesh&&o.count<400){const a=o.instanceMatrix.array;let z='';for(let i=0;i<o.count;i++)if(Math.abs(a[i*16])+Math.abs(a[i*16+1])+Math.abs(a[i*16+2])<1e-9)z+=i+',';m[o.uuid]=z;}else if(o.isMesh&&!o.isSkinnedMesh)m[o.uuid]=o.visible;});return m;};
 // 只比對「平常不會自己變」的東西（鳥、魚、水花一直在變，不算）
 window.__still=()=>{const a=__props();step(40);const b=__props();step(40);const c=__props();window.__fixed={};for(const k in a)if(a[k]===b[k]&&b[k]===c[k])__fixed[k]=a[k];return Object.keys(__fixed).length;};
 // 只算「被收起來沒放回去」：身邊的東西消失、整批小道具多了空位（天上的鳥、遠處的東西自己會來來去去）
 window.__restored=()=>{const now=__props(),by={},n=[],me=V();W.player.getWorldPosition(me);W.scene.traverse(o=>by[o.uuid]=o);for(const k in __fixed){if(!(k in now)||now[k]===__fixed[k])continue;const o=by[k];if(o.isInstancedMesh){const had=new Set(__fixed[k].split(','));if(now[k].split(',').every(i=>had.has(i)))continue;}else{if(now[k])continue;o.geometry.computeBoundingSphere();if(o.localToWorld(o.geometry.boundingSphere.center.clone()).distanceTo(me)>9)continue;}n.push((o.name||o.parent?.name||o.type)+' '+o.material.type);}return n;};
 window.__hook=(L,net)=>{const p=V();W.player.getWorldPosition(p);const r=W.player.rotation.y;for(let k=0;k<12;k++){__testFight(p.x-Math.sin(r)*3,p.z-Math.cos(r)*3);step(3);if(!(G.fd?.item&&L>.6))break;G.fish.group.visible=false;G.state='idle';step(3);}   // 鉤到罐子、箱子時不放大，重抽一尾魚
  if(G.state!=='fight')return'沒有進入搏魚 '+G.state;
  G.fd.L=L;G.fd.w=L*L*L*11;G.fish.group.scale.setScalar(L);G.f.pos&&G.f.pos.set(p.x-Math.sin(r)*2.6,-.05,p.z-Math.cos(r)*2.6);G.f.netted=net;window.__ASSIST=Object.assign({},window.__ASSIST,{active:()=>true});for(let i=0;i<30&&G.state==='fight';i++){G.f.slk=1;step(1);}return G.state==='land'?'':'沒有起魚 '+G.state;};
 window.__held=()=>{const bad=[],b=bones(),g=G.fish.group;W.scene.updateMatrixWorld(true);if(!W.camera.matrixWorld.elements.every(Number.isFinite))return['鏡頭是無效數字'];if(!G.trophy?.front)return['沒有換成正面鏡頭'];
  if(G.trophy.side0){   // 船舷邊的大魚：手要拉著導線、線要連到魚嘴、魚要浮在水面
   const l=W.scene.getObjectByName('Leader');if(!l||!l.visible)return['沒有導線'];const a=l.localToWorld(new T.Vector3(0,-.5,0)),z=l.localToWorld(new T.Vector3(0,.5,0));const palm=s=>at(b[s+'Hand']).lerp(at(b[s+'Finger2']),.8);if(palm('L').distanceTo(a)>.16)bad.push('手沒拉著導線 '+palm('L').distanceTo(a).toFixed(2));
   const box=new T.Box3().setFromObject(g),w=W.swell(z.x,z.z,G.t);if(box.max.y<w||box.min.y>w)bad.push('魚沒浮在水面');if(z.distanceTo(box.clampPoint(z,V()))>.1)bad.push('導線沒連到魚');return bad;}
  // 手掌到魚身表面的最近距離
  const pts=[],inv=new T.Matrix4();g.traverseVisible(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position,st=Math.max(1,Math.floor(a.count/1500));for(let i=0;i<a.count;i+=st)pts.push(V().fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld));});
  for(const s of['L','R']){const palm=at(b[s+'Hand']).lerp(at(b[s+'Finger2']),.8);let d=9;for(const p of pts)d=Math.min(d,p.distanceTo(palm));if(d>.12+.04*G.fd.L)bad.push((s==='L'?'左':'右')+'手沒碰到魚 '+d.toFixed(2)+' m');}
  const h=at(b.Head),up=h.y-at(b.Pelvis).y;if(up<.30)bad.push('人趴下去了 '+up.toFixed(2));return bad;};
 window.__framed=()=>{const bad=[],r=G.trophy.rect,b=bones(),g=G.fish.group;W.scene.updateMatrixWorld(true);const box=new T.Box3();g.traverseVisible(o=>{if(o.isMesh)box.expandByObject(o);});const L=G.fd.L,m=innerWidth*.05;
  for(const[n,p]of[['臉',at(b.Head)],['魚頭',g.localToWorld(new T.Vector3(.42,0,0))],['魚尾',g.localToWorld(new T.Vector3(-.42,0,0))]]){const[x,y,z]=px(p);if(z>1||x<r.left-m||x>r.left+r.width+m||y<r.top-m||y>r.top+r.height+m)bad.push(n+'在畫面外 '+[x,y].map(Math.round)+'（可用 '+[r.left,r.top,r.width,r.height].map(Math.round)+'）');}return bad;};
 window.__back=()=>{const bad=[];if(G.state!=='idle')bad.push('沒有回到待機 '+G.state);if(G.trophy)bad.push('起魚狀態沒清掉');if(!G.third)bad.push('主角不見了');if(!(W.camera.position.length()>1.2))bad.push('鏡頭沒回到身後 '+W.camera.position.length().toFixed(2));if(Math.abs(W.camera.rotation.y)>.02)bad.push('鏡頭歪掉');if(G.fish.group.visible)bad.push('魚還留在畫面上');return bad;};}"""

CASES = [
    # 地點、直向或橫向、[(魚長, 抄網, 收法)]
    ('dock', 'p', [(.16, False, 'bSell'), (.5, False, 'bRel'), (1.2, True, 'bSell'), (1.8, True, 'bRel'), (2.2, True, 'bSell')]),
    ('dock', 'l', [(.5, False, 'bSell'), (1.4, True, 'bRel')]),
    ('lily', 'p', [(.4, False, 'bSell'), (1.3, True, 'bRel')]),
    ('atoll', 'p', [(.6, True, 'bSell'), (2.6, True, 'bRel'), (4.4, True, 'bSell')]),
    ('ice', 'p', [(.45, False, 'bSell')]),
]


def main():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(phone.H, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    fails = []
    with sync_playwright() as pw:
        opt = dict(args=['--ignore-gpu-blocklist', '--disable-dev-shm-usage'])
        if os.getenv('CHROMIUM_PATH'):
            opt['executable_path'] = os.environ['CHROMIUM_PATH']
        browser = pw.chromium.launch(**opt)
        page = browser.new_context(viewport=dict(width=412, height=892), has_touch=True, is_mobile=True).new_page()
        page.set_default_timeout(150000)
        page.on('pageerror', lambda e: fails.append('頁面錯誤 ' + str(e)[:300]))
        page.route('**/*', lambda r: r.continue_() if '127.0.0.1' in r.request.url else r.abort())
        page.add_init_script("if(!localStorage.getItem('swampAngler.v1'))localStorage.setItem('swampAngler.v1',%s)" % json.dumps(json.dumps(phone.SAVE)))
        page.add_init_script(phone.LIMIT)
        page.goto('http://127.0.0.1:%d/index.html' % server.server_port, wait_until='domcontentloaded')
        page.wait_for_function('!!window.__GAME_READY&&!!window.tick')
        page.evaluate("document.getElementById('startBtn').click();step(6)")
        page.evaluate(hud.QUIET)
        page.evaluate("__SAVE.kayak=true;__SAVE.yacht=true;__SAVE.uw=false;__SAVE.auto=false;__SAVE.view3=true;1")
        page.evaluate(SETUP)
        for spot, way, fish in CASES:
            page.set_viewport_size(dict(width=412, height=892) if way == 'p' else dict(width=892, height=412))
            i = page.evaluate('id=>SPOTS.findIndex(s=>s.id===id)', spot)
            page.evaluate("i=>{__G.state='idle';if(__G.spot!==i)__goSpot(i);}", i)
            for _ in range(60):
                page.wait_for_timeout(400)
                page.evaluate('step(8)')
                if page.evaluate("__G.state==='idle'&&!document.getElementById('fade').classList.contains('on')&&__G.third&&__W.camera.position.length()>2"):
                    break
            for L, net, done in fish:
                tag = '%s%s %.2f m%s' % (spot, '（橫向）' if way == 'l' else '', L, ' 抄網' if net else '')
                page.evaluate("document.querySelectorAll('[id$=Box]').forEach(e=>e.classList.add('hidden'));step(6)")
                page.evaluate('__still()')
                bad = [x for x in [page.evaluate('([L,n])=>__hook(L,n)', [L, net])] if x]
                if not bad:
                    page.evaluate('step(62)')
                    for _ in range(4):
                        bad += page.evaluate('step(12);__held()')
                    page.wait_for_timeout(500)
                    page.evaluate('step(40)')
                    bad += page.evaluate("__G.state==='catch'?__framed():['卡片沒出現 '+__G.state]")
                    page.evaluate("id=>{const b=document.getElementById(id);(b.classList.contains('hidden')?document.getElementById('bRel'):b).click();step(70);}", done)
                    page.evaluate("document.querySelectorAll('[id$=Box]').forEach(e=>e.classList.add('hidden'));1")
                    bad += page.evaluate('__back()')
                    lost = page.evaluate('__restored()')
                    if lost:
                        bad.append('收起來的道具沒有放回去 %d 件：%s' % (len(lost), '；'.join(lost[:6])))
                bad = list(dict.fromkeys(bad))
                print(tag, page.evaluate("__G.fd&&__G.fd.sp?(__G.fd.item?__G.fd.item.id:__G.fd.sp.id):''"), bad or 'OK', flush=True)
                fails += [tag + '：' + b for b in bad]
        browser.close()
    assert not fails, '\n'.join(fails)
    print('PASS 起魚、捧魚、收魚')


if __name__ == '__main__':
    main()
