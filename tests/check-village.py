"""漁村檢查：真的用搖桿走、真的點按鈕，確認能走到每個地方、不會穿牆落水、對話與委託整條流程能完成、回釣位能立刻拋竿。
用法：CHROMIUM_PATH=... python3 tests/check-village.py"""
import importlib.util
import json
import os
import threading
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def mod(name, file):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'tests' / file)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


phone, hud = mod('phone', 'check-phone-gpu.py'), mod('hud', 'check-hud-layout.py')
JOY = "([x,y])=>{const j=document.getElementById('joy'),r=j.getBoundingClientRect(),f=(t,a,b)=>j.dispatchEvent(new PointerEvent(t,{pointerId:5,bubbles:true,clientX:a,clientY:b}));if(x===null)return f('pointerup',r.left,r.top);f('pointerdown',r.left+r.width/2,r.top+r.height/2);f('pointermove',r.left+r.width/2+x,r.top+r.height/2+y);}"
# 亂走：隨機方向推搖桿，每格確認人沒有掉進水裡、沒有走進牆裡、鏡頭沒有進到地底或屋裡
WANDER = """([seed,n])=>{const T=__TOWN,m=T.me,bad=[],j=document.getElementById('joy'),r=j.getBoundingClientRect(),f=(t,a,b)=>j.dispatchEvent(new PointerEvent(t,{pointerId:5,bubbles:true,clientX:a,clientY:b}));let s=seed;const rnd=()=>((s=Math.imul(48271,s)%2147483647+(s<0?2147483647:0))>>>0)%1000/1000;let far=0;
 for(let i=0;i<n;i++){if(i%14===0){const a=rnd()*6.283;f('pointerdown',r.left+r.width/2,r.top+r.height/2);f('pointermove',r.left+r.width/2+Math.cos(a)*46,r.top+r.height/2+Math.sin(a)*46);}
  step(1);if(!T.active())continue;const y=T.floorAt(m.x,m.z);if(!Number.isFinite(m.x+m.z+m.y))return ['位置壞掉'];if(y<.2)bad.push('落水 '+m.x.toFixed(1)+','+m.z.toFixed(1));if(Math.abs(m.y-1.6-y)>.75)bad.push('懸空 '+m.x.toFixed(1)+','+m.z.toFixed(1)+' '+(m.y-1.6-y).toFixed(2));
  const c=__W.camera.getWorldPosition(new THREE.Vector3());if(c.z>6.5&&c.y<T.groundY(c.x,c.z)+.15)bad.push('鏡頭入地 '+c.x.toFixed(1)+','+c.z.toFixed(1));far=Math.max(far,m.z);}
 f('pointerup',r.left,r.top);return [...new Set(bad)].slice(0,6);}"""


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
        page.add_init_script(phone.LIMIT)
        page.add_init_script("if(!localStorage.getItem('swampAngler.v1'))localStorage.setItem('swampAngler.v1',%s)" % json.dumps(json.dumps(dict(phone.SAVE, spot=0))))
        page.goto('http://127.0.0.1:%d/index.html' % server.server_port, wait_until='domcontentloaded')
        page.wait_for_function('!!window.__GAME_READY&&!!window.tick')
        page.evaluate("document.getElementById('startBtn').click();step(6)")
        page.evaluate(hud.QUIET)
        page.evaluate("__SAVE.uw=false;__SAVE.auto=false;__SAVE.fps=true;1")
        for _ in range(60):
            page.wait_for_timeout(500)
            page.evaluate('step(8)')
            if page.evaluate("__G.state==='idle'&&__TOWN.ready()&&Object.keys(__FOLK.people).length===5&&!document.getElementById('fade').classList.contains('on')"):
                break

        def ok(name, value, detail=''):
            print(name, 'OK' if value else '✗ ' + str(detail), flush=True)
            if not value:
                fails.append('%s %s' % (name, detail))

        def layout(name, sizes=hud.SIZES):
            for w, h in sizes:
                page.set_viewport_size(dict(width=w, height=h))
                page.evaluate('step(2)')
                page.wait_for_timeout(200)
                got = page.evaluate(hud.AUDIT) + page.evaluate("""()=>{const t=document.getElementById('talk'),o=[];if(t.hidden)return o;const b=t.getBoundingClientRect();if(b.left<0||b.right>innerWidth||b.top<0||b.bottom>innerHeight+.5)o.push('對話框出界');
                  for(const e of t.querySelectorAll('button')){const r=e.getBoundingClientRect();if(!r.width)continue;if(r.height<43)o.push('太小 '+e.textContent);if(e.scrollWidth>e.clientWidth+1)o.push('字被切 '+e.textContent);}return o;}""")
                if got:
                    fails.append('%s %d×%d：%s' % (name, w, h, '、'.join(got)))
            page.set_viewport_size(dict(width=412, height=892))
            page.evaluate('step(2)')
            print(name, '版面看過', len(sizes), '種尺寸', flush=True)

        ok('村民到齊', page.evaluate('Object.keys(__FOLK.people).length') == 5)
        ok('碼頭就有走動搖桿', page.evaluate("!document.getElementById('joy').classList.contains('hidden')&&/走動/.test(document.getElementById('joy').textContent)"))
        ok('第一次有人找你', '湄姐' in page.evaluate("document.getElementById('quest').textContent"))
        layout('碼頭與追蹤牌')

        # 點追蹤牌：自己沿石板路走到湄姐面前並開口
        page.evaluate("document.getElementById('quest').click()")
        for _ in range(60):
            page.evaluate('step(20)')
            if page.evaluate('__FOLK.isOpen()'):
                break
        ok('自動走到湄姐面前', page.evaluate("__FOLK.isOpen()&&document.querySelector('#talk b').textContent==='湄姐'"), page.evaluate('[__TOWN.me.x,__TOWN.me.z]'))
        page.wait_for_timeout(1200)
        page.evaluate('step(30)')
        layout('第一次見面')
        coins = page.evaluate('__SAVE.coins')
        page.evaluate("document.querySelector('#talk .tk-row button').click();step(4)")
        ok('收到見面禮', page.evaluate('__SAVE.coins') == coins + 300 and page.evaluate('__SAVE.baits.shrimp') >= 5)
        page.evaluate('__FOLK.close()')

        # 每一個地方都走得到，主按鈕也對
        for spot, word in (('food', '阿滿姨'), ('home', '小屋'), ('board', '公告'), ('nets', '阿海'), ('bench', '福伯'), ('fire', '烤火'), ('shop', '湄姐')):
            page.evaluate("s=>__TOWN.walkTo(s)", spot)
            for _ in range(70):
                page.evaluate('step(16)')
                if not page.evaluate('!!__TOWN.me.auto'):
                    break
            page.evaluate('step(10)')
            label = page.evaluate("document.getElementById('actLbl').textContent")
            ok('走到 ' + spot, word in label, [label, page.evaluate('[__TOWN.me.x.toFixed(1),__TOWN.me.z.toFixed(1)]')])

        # 接委託、完成、交付
        page.evaluate("""()=>{const L=__FOLK.state.list;__FOLK.state.met={mei:1,man:1,hai:1,fu:1,chao:1};L[0].who='mei';L[0].t='perfect';L[0].n=2;L[0].have=0;L[0].on=L[0].paid=0;L.length=1;}""")
        page.evaluate("document.getElementById('actBtn').dispatchEvent(new PointerEvent('pointerdown',{pointerId:1,bubbles:true}));step(20)")
        ok('按主按鈕開始對話', page.evaluate('__FOLK.isOpen()'))
        press = "t=>{const b=[...document.querySelectorAll('#talk .tk-row button')].find(b=>b.textContent.includes(t));b.click();step(6);}"
        page.evaluate(press, '幫忙')
        page.wait_for_timeout(700)
        layout('委託內容')
        page.evaluate(press, '沒問題')
        page.evaluate("__FOLK.close();__FOLK.onCatch({sp:{id:'carp'},w:1,L:.4},{perfect:true,per:'day'});__FOLK.onCatch({sp:{id:'carp'},w:1,L:.4},{perfect:true,per:'day'});step(12)")
        ok('追蹤牌提示回報', '回報' in page.evaluate("document.getElementById('quest').textContent"), page.evaluate("document.getElementById('quest').textContent"))
        coins, reward = page.evaluate('[__SAVE.coins,__FOLK.state.list[0].coin]')
        page.evaluate("__FOLK.talk('mei');step(4)")
        page.evaluate(press, '交付')
        ok('領到報酬', page.evaluate('__SAVE.coins') == coins + reward and page.evaluate('__FOLK.state.rep.mei') == 1)
        ok('不能重複領', page.evaluate("[...document.querySelectorAll('#talk .tk-row button')].every(b=>!b.textContent.includes('交付'))"))
        page.evaluate("__FOLK.close();__FOLK.talk('man');step(4)")
        page.evaluate(press, '點一道菜')
        page.wait_for_timeout(500)
        layout('菜單')
        page.evaluate("document.querySelector('#talk .tk-item').click();step(4)")
        ok('料理有效果', page.evaluate("__ECO.fxOn('meal_str')"))
        page.evaluate('__FOLK.close();__FOLK.board();step(30)')
        layout('公告欄')
        page.evaluate("__FOLK.close();__FOLK.talk('chao');step(4)")
        page.evaluate(press, '烤火')
        hour = page.evaluate('__G.hour')
        page.evaluate("[...document.querySelectorAll('#talk .tk-item')].find(b=>b.textContent.includes('黃昏')).click()")
        page.wait_for_timeout(1500)
        page.evaluate('step(20)')
        ok('烤火等到黃昏', abs(page.evaluate('__G.hour%24') - 17.6) < .6 and page.evaluate('__G.hour') > hour, page.evaluate('__G.hour'))
        page.wait_for_timeout(1500)
        page.evaluate('step(20)')

        for seed in (7, 1234, 98765, 424242):
            page.evaluate("__TOWN.walkTo('fire');step(30);__TOWN.me.auto=null")
            got = page.evaluate(WANDER, [seed, 700])
            ok('亂走 %d' % seed, not got, got)
        layout('走動中')

        # 步態：踩在地上的那隻腳不可以滑（滑＝腳步和前進的距離對不起來，看起來像溜冰）
        for name, push, limit in (('走', -30, .3), ('跑', -50, .62)):
            page.evaluate("()=>{__TOWN.walkTo('fire');step(6);const m=__TOWN.me;m.auto=null;m.x=.3;m.z=8.6;m.cam=m.face=3.14;}")
            page.evaluate(JOY, [0, push])
            slip = page.evaluate("""()=>{const R=__W.scene.getObjectByName('Angler'),B={};R.traverse(b=>{if(b.isBone)B[b.name.replace(/^Bip01[ _]?/,'').replace(/[ _]/g,'')]=b;});const p=n=>B[n].getWorldPosition(new THREE.Vector3());step(16);let last=null,low=9,swing=0;const go=[],sl=[],mid=a=>a.sort((x,y)=>x-y)[a.length>>1];
              for(let i=0;i<44;i++){step(1);__W.scene.updateMatrixWorld(true);const a={L:p('LToe0'),R:p('RToe0'),b:R.position.clone()};if(last){go.push(Math.hypot(a.b.x-last.b.x,a.b.z-last.b.z));sl.push(Math.min(...['L','R'].map(s=>Math.hypot(a[s].x-last[s].x,a[s].z-last[s].z))));}
                low=Math.min(low,...['L','R'].map(s=>a[s].y-__TOWN.floorAt(a[s].x,a[s].z)));swing=Math.max(swing,Math.hypot(a.L.x-a.R.x,a.L.z-a.R.z));last=a;}return{ratio:+(mid(sl)/mid(go)).toFixed(2),low:+low.toFixed(3),stride:+swing.toFixed(2)};}""")
            page.evaluate(JOY, [None, 0])
            ok(name + '路腳不打滑', slip['ratio'] < limit and slip['stride'] > .55 and slip['low'] > -.07, slip)
            print('   ', slip)

        # 一邊走一邊用手指轉視角：鏡頭只能聽手指的，角度不可以來回跳，鏡頭位置也不可以突然衝一段
        page.evaluate(JOY, [None, 0])
        for name, at, push, step in (('往右轉', (-8, 12, 1.2), (-34, -20), -4), ('往左轉', (-3, 20, 0), (20, -45), 5), ('岸邊步道', (-14.6, 3, 0), (30, -36), -5)):
            page.evaluate('p=>{__TOWN.place(...p);step(4)}', at)
            page.evaluate(JOY, push)
            page.evaluate('step(16)')
            got = page.evaluate("""d=>{const c=__W.renderer.domElement,o=[];let x=230;const f=t=>c.dispatchEvent(new PointerEvent(t,{pointerId:9,bubbles:true,clientX:x,clientY:300}));f('pointerdown');for(let i=0;i<40;i++){x+=d;f('pointermove');step(1);__W.scene.updateMatrixWorld(true);const p=__W.camera.getWorldPosition(new THREE.Vector3());o.push([__W.player.rotation.y,p.x,p.y,p.z]);}f('pointerup');
              let back=0,jump=0,a=null,v=null;for(let i=1;i<o.length;i++){const y=o[i][0]-o[i-1][0],w=Math.hypot(o[i][1]-o[i-1][1],o[i][2]-o[i-1][2],o[i][3]-o[i-1][3]);if(a!==null&&a*y<-1e-6)back++;if(v!==null)jump=Math.max(jump,Math.abs(w-v));a=y;v=w;}return{back,jump:+jump.toFixed(3)};}""", step)
            ok('走路' + name + '鏡頭不拉扯', got['back'] == 0 and got['jump'] < .12, got)
            print('   ', got)
            page.evaluate(JOY, [None, 0])

        # 停在岸邊任何地方：竿子在原地拿出來，人和鏡頭方向都不會被拉走
        for name, at in (('碼頭中段', (-.4, 1.2, 1.1)), ('西岬', (-13.9, -8.4, .3)), ('東岬', (16.4, -8.4, -.4))):
            page.evaluate('p=>{__TOWN.place(...p);step(40)}', at)
            got = page.evaluate("[__TOWN.active(),__G.base.x,__G.base.z,Math.atan2(Math.sin(__W.player.rotation.y),Math.cos(__W.player.rotation.y)),document.getElementById('actLbl').textContent]")
            ok(name + '原地就能釣', not got[0] and abs(got[1] - at[0]) + abs(got[2] - at[1]) < .3 and abs(got[3] - at[2]) < .05 and '蓄力' in got[4], got)
            layout(name)
        # 站著可以轉一整圈；背對湖時不會把魚餌丟到岸上
        page.evaluate("""()=>{const c=__W.renderer.domElement;let x=300;const f=t=>c.dispatchEvent(new PointerEvent(t,{pointerId:9,bubbles:true,clientX:x,clientY:300}));f('pointerdown');for(let i=0;i<60;i++){x-=10;f('pointermove');step(1);}f('pointerup');step(20);}""")
        ok('轉身超過半圈', abs(page.evaluate('__G.yaw')) > 3, page.evaluate('__G.yaw'))

        # 回碼頭
        page.evaluate("__TOWN.walkTo('dock',()=>__TOWN.face(0),[0,.6])")
        for _ in range(80):
            page.evaluate('step(16)')
            if not page.evaluate('__TOWN.active()'):
                break
        ok('走回碼頭', page.evaluate("!__TOWN.active()&&Math.abs(__G.base.x)<.4&&Math.abs(__G.base.z-.6)<.5&&/蓄力/.test(document.getElementById('actLbl').textContent)"), page.evaluate("[__TOWN.me.x,__TOWN.me.z,__TOWN.me.cam,document.getElementById('actLbl').textContent]"))
        page.evaluate("()=>{const b=document.getElementById('actBtn');b.dispatchEvent(new PointerEvent('pointerdown',{pointerId:1,bubbles:true,clientX:200,clientY:600}));step(12);}")
        ok('立刻能蓄力', page.evaluate("__G.state==='charge'&&__G.third"), page.evaluate('__G.state'))
        browser.close()
    assert not fails, '\n'.join(fails)
    print('PASS 漁村走得到、講得通、領得到')


if __name__ == '__main__':
    main()
