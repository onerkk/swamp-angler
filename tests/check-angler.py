"""第三人稱主角檢查：站、走、蓄力、拋竿、等魚、搏魚、上岸，每一格都量「人是不是好好站著、手是不是真的在竿子上」。

會擋下的問題：動作資料壞掉整個人翻倒、手離開竿子、搖柄或船槳、腳離地或陷進地板、鏡頭鑽進地底、
切回第一人稱時鏡頭或竿子沒有歸位。用法：CHROMIUM_PATH=... python3 tests/check-angler.py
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
spec = importlib.util.spec_from_file_location('phone', ROOT / 'tests/check-phone-gpu.py')
phone = importlib.util.module_from_spec(spec)
spec.loader.exec_module(phone)
spec = importlib.util.spec_from_file_location('hud', ROOT / 'tests/check-hud-layout.py')
hud = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hud)

SETUP = r"""()=>{const T=THREE,W=__W,G=__G,V=()=>new T.Vector3();let body=null,B=null,reel=null,knob=null,first=[];
 const find=()=>{body=W.scene.getObjectByName('Angler');B={};body.traverse(b=>{if(b.isBone)B[b.name.replace(/^Bip01[ _]?/,'').replace(/[ _]/g,'')]=b;});reel=W.head.getObjectByName('tackleReel');knob=W.head.getObjectByName('ReelKnob');};
 const at=o=>o.getWorldPosition(V());
 // 點到竿子軸線的距離（握把一帶）
 const toRod=p=>{const q=reel.worldToLocal(p.clone());return Math.hypot(q.y,q.z);};
 window.__look=()=>{if(!body)find();W.scene.updateMatrixWorld(true);const bad=[];if(!G.third)return ['沒有顯示主角'];
  const up=at(B.Head).y-at(B.Pelvis).y,foot=Math.min(at(B.RToe0).y,at(B.LToe0).y),floor=body.position.y;
  if(up<.45)bad.push('人倒了 '+up.toFixed(2));if(Math.abs(foot-floor)>.12)bad.push('腳離地 '+(foot-floor).toFixed(2));
  const palm=s=>at(B[s+'Hand']).lerp(at(B[s+'Finger2']),.8);const L=palm('L'),R=palm('R'),k=at(knob);
  const grip=Math.min(toRod(L),toRod(R)),crank=Math.min(L.distanceTo(k),R.distanceTo(k));
  if(grip>.07)bad.push('沒握住竿子 '+grip.toFixed(3));if(!/charge|cast/.test(G.state)&&!G.lateCast&&crank>.09)bad.push('手不在搖柄 '+crank.toFixed(3));
  const c=at(W.camera);if(c.y<floor+.2)bad.push('鏡頭太低 '+(c.y-floor).toFixed(2));if(W.camera.position.length()<1.2)bad.push('鏡頭貼在身上');
  return bad;};
 // 坐著：骨盆在坐墊上、腳在船裡、手在竿子或船槳上
 window.__sit=row=>{if(!body)find();W.scene.updateMatrixWorld(true);const bad=[];if(!body.visible)return['人不見了'];let boat=null,near=4;W.scene.children.forEach(o=>{if(o.isGroup&&o.visible&&o.userData.real){const d=o.position.distanceTo(body.position);if(d<near){near=d;boat=o;}}});if(!boat)return['找不到船'];const L=boat.worldToLocal(at(B.Pelvis)),f=['L','R'].map(s=>boat.worldToLocal(at(B[s+'Foot'])));
  if(Math.abs(L.x)>.12||L.y<.28||L.y>.55)bad.push('沒坐在坐墊上 '+L.toArray().map(v=>v.toFixed(2)));if(f.some(p=>Math.abs(p.x)>.4||p.y<-.2||p.y>.1))bad.push('腳不在船底 '+f.map(p=>p.y.toFixed(2)));if(at(B.Head).y-at(B.Pelvis).y<.42)bad.push('人倒了');
  const palm=s=>at(B[s+'Hand']).lerp(at(B[s+'Finger2']),.8);if(row){const m=boat.getObjectByName('BoatAngler'),p=m&&m.skeleton.bones.find(b=>b.name==='Paddle');if(!p)return['沒有船槳'];for(const[s,x]of[['L',-.28],['R',.28]]){const d=palm(s).distanceTo(p.localToWorld(new T.Vector3(x,0,0)));if(d>.09)bad.push('手不在船槳上 '+d.toFixed(2));}}
  else{const a=palm('L'),b=palm('R');if(Math.min(toRod(a),toRod(b))>.07)bad.push('沒握住竿子');if(Math.min(a.distanceTo(at(knob)),b.distanceTo(at(knob)))>.09)bad.push('手不在搖柄');}return bad;};
 window.__first=()=>{const bad=[];if(G.third)bad.push('主角還在');if(W.camera.position.length()>1e-4)bad.push('鏡頭沒回到眼睛 '+W.camera.position.length().toFixed(3));
  const rig=W.head.getObjectByName('RodCarry');if(rig.position.length()>1e-4||Math.abs(rig.rotation.y)>1e-4)bad.push('竿子沒歸位');return bad;};
 window.__run=(n,tag)=>{const seen={};for(let i=0;i<n;i++){step(1);for(const b of __look()){const k=b.replace(/ .*/,'');seen[k]=seen[k]||[tag+' 第'+i+'格 '+b+'（'+G.state+'）',0];seen[k][1]++;}}return Object.values(seen).map(v=>v[0]+' ×'+v[1]);};}"""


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
        page.on('console', lambda m: m.type == 'error' and print('console', m.text[:300], flush=True))
        page.goto('http://127.0.0.1:%d/index.html' % server.server_port, wait_until='domcontentloaded')
        page.wait_for_function('!!window.__GAME_READY&&!!window.tick')
        page.evaluate("document.getElementById('startBtn').click();step(6)")
        page.evaluate(hud.QUIET)
        page.evaluate("__SAVE.kayak=true;__SAVE.yacht=true;__SAVE.uw=false;__SAVE.auto=false;1")
        page.evaluate(SETUP)

        def goto(spot, third=True):
            i = page.evaluate('id=>SPOTS.findIndex(s=>s.id===id)', spot)
            page.evaluate("i=>{__G.state='idle';__goSpot(i);}", i)
            for _ in range(60):
                page.wait_for_timeout(400)
                page.evaluate('step(8)')
                if page.evaluate("__G.state==='idle'&&!document.getElementById('fade').classList.contains('on')&&(!%s||__G.third&&__W.camera.position.length()>2.4)" % ('true' if third else 'false')):
                    break
            page.evaluate("step(6);document.querySelectorAll('[id$=Box]').forEach(e=>e.classList.add('hidden'));1")

        def run(n, tag):
            got = page.evaluate('([n,t])=>__run(n,t)', [n, tag])
            print(tag, got or 'OK', flush=True)
            fails.extend(got)

        def want(state, script):
            got = page.evaluate(script)
            if got != state:
                fails.append('沒有進到「%s」狀態（%s）' % (state, got))

        press = "()=>{%s;b.dispatchEvent(p('pointerdown'));}" % hud.PRESS
        lift = "()=>{%s;b.dispatchEvent(p('pointerup'));window.dispatchEvent(p('pointerup'));}" % hud.PRESS

        for spot in ('dock', 'atoll', 'ice'):
            goto(spot)
            run(220, spot + ' 站著')
        joy = "([x,y])=>{const j=document.getElementById('joy'),r=j.getBoundingClientRect(),f=(t,a,b)=>j.dispatchEvent(new PointerEvent(t,{pointerId:5,bubbles:true,clientX:a,clientY:b}));if(x===null)return f('pointerup',r.left,r.top);f('pointerdown',r.left+r.width/2,r.top+r.height/2);f('pointermove',r.left+r.width/2+x,r.top+r.height/2+y);}"
        page.evaluate(joy, [0, -50])
        run(140, '往前走')
        page.evaluate(joy, [None, 0])
        page.evaluate(joy, [45, -30])
        run(80, '邊走邊轉')
        page.evaluate(joy, [None, 0])

        # 遊艇：駕駛座（船外視角）來回，回到甲板釣位時主角要重新站好
        goto('atoll')
        page.evaluate("document.getElementById('boatStation').click();step(30)")
        if not page.evaluate("__W.scene.getObjectByName('Angler').visible"):
            fails.append('駕駛座上沒有主角')
        if not page.evaluate('__G.boatExterior'):
            page.evaluate("document.getElementById('boatView').click();step(20)")
        page.evaluate("document.getElementById('boatStation').click();step(90)")
        run(40, '離開駕駛座')

        goto('dock')
        page.evaluate(press)
        run(24, '蓄力')
        page.evaluate(lift)
        page.evaluate('__G.lateCast=true')
        run(30, '拋出去')
        page.evaluate("()=>{__G.lateCast=false;for(let i=0;i<60&&__G.state!=='wait';i++)step(2);step(20);__G.snag=false;__G.timer=40;__G.nib=0;}")
        run(200, '等魚')
        page.evaluate("()=>{%sconst G=__G;for(let k=0;k<160&&G.state!=='fight';k++){if(G.state==='wait'){G.snag=false;G.noBait=false;G.nib=0;G.timer=0;}if(G.state==='bite'){step(9);if(G.state==='bite')tap();}step(1);}}" % hud.PRESS)
        want('fight', '__G.state')
        page.evaluate(press)
        run(260, '搏魚')
        page.evaluate(lift)
        page.evaluate("__G.state='lost';1")

        # 切換視角：鏡頭、竿子都要回到第一人稱原本的位置
        page.evaluate("__SAVE.view3=false;__G.state='idle';step(60)")
        got = page.evaluate('__first()')
        print('切回第一人稱', got or 'OK', flush=True)
        fails.extend(got)
        page.evaluate("__SAVE.view3=true;step(60)")
        run(20, '再切回來')
        # 獨木舟：坐在船上釣魚、划槳都是主角本人；關掉第三人稱要完整回到自己的眼睛
        goto('wood')
        for n, tag in ((60, '獨木舟坐著'),):
            got = page.evaluate('([n,t])=>{const s=new Set();for(let i=0;i<n;i++){step(1);for(const b of __sit(false))s.add(t+b);}return [...s]}', [n, tag])
            print(tag, got or 'OK', flush=True)
            fails.extend(got)
        page.evaluate(joy, [0, -50])
        page.evaluate('step(50)')
        got = page.evaluate("()=>{const s=new Set();for(let i=0;i<70;i++){step(1);for(const b of __sit(true))s.add('划槳'+b);}return [...s]}")
        print('划槳', got or 'OK', flush=True)
        fails.extend(got)
        page.evaluate(joy, [None, 0])
        page.evaluate("document.getElementById('boatView').click();step(30)")
        got = page.evaluate('__first()')
        print('划船時的第一人稱', got or 'OK', flush=True)
        fails.extend(got)
        page.evaluate("__SAVE.view3=false;1")
        goto('dock', third=False)
        goto('wood', third=False)
        got = page.evaluate('__first()')
        print('獨木舟第一人稱', got or 'OK', flush=True)
        fails.extend(got)
        browser.close()
    assert not fails, '\n'.join(fails)
    print('PASS 主角站著、握著竿子、腳踩在地上')


if __name__ == '__main__':
    main()
