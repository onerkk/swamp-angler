"""Moon Bay HUD regression test in the assembled game, with optional screenshots.

Run CHROMIUM_PATH=/path/to/chromium MOON_SHOTS=/tmp/shots python tests/check-moon-hud.py.
Use real navigation and NPC events, then probe caption bounds with edge projections.
The controlled WebGL clock is for layout checks, not performance measurement.
"""
from functools import partial
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
from runpy import run_path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
Handler = run_path(str(ROOT / "tests/check-boat-view.py"))["Handler"]
SIZES = [  # width, height, horizontal safe area, top, bottom
    (844, 390, 0, 0, 0), (844, 390, 47, 0, 21), (568, 320, 0, 0, 0),
    (667, 375, 0, 0, 0), (740, 360, 32, 0, 16), (932, 430, 59, 0, 21),
    (1024, 768, 0, 0, 20), (320, 480, 0, 0, 0), (320, 568, 0, 0, 0),
    (360, 640, 0, 24, 0), (390, 844, 0, 47, 34), (430, 932, 0, 59, 34),
]

PROBE = """async () => {
  const byId=id=>document.getElementById(id);
  const bubble=byId('moonSay'), scene=byId('scene'), center=byId('boatCenter');
  const restore=[bubble.style.cssText,bubble.textContent,center.hidden,scene.className,scene.innerHTML];
  // Concurrent scene notification and orbit reset are optional in normal play.
  if (__G.boatExterior) center.hidden=false;
  scene.textContent='✨ 歸鳥成群';
  scene.classList.remove('hidden');
  // 上緣是自動排列的：提示換行後，下一格畫面才會更新字幕的起點
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const errors=[];
  const visible=n=>n && n.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
  const targets=['act','joy','moonTalk','moonSay'];
  const controls=['boatView','boatCenter','boatMenu','boatDial','bCam','fpsDisplay','dragDock','boatChart','diveBtn','scene','top','top2','bossBtn','actSub'];
  const nodes=targets.concat(controls).map(byId).filter(visible);
  for(const id of targets) if(!visible(byId(id)))errors.push('missing '+id);
  for(const id of ['actBtn','moonTalk','joy','boatMenu','boatView','boatCenter']) {
    const n=byId(id); if(!visible(n))continue;
    const r=n.getBoundingClientRect(), at=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    if(!n.contains(at))errors.push(id+' covered by '+at?.id);
  }
  // The scale reward must finish at the actual button in every orientation.
  const fx=byId('scaleFx');
  fx.classList.add('go');
  const fly=fx.getAnimations().find(anim=>anim.animationName==='scF');
  fly.pause();
  fly.currentTime=fly.effect.getComputedTiming().endTime;
  const to=byId('moonTalk').getBoundingClientRect(), at=fx.getBoundingClientRect();
  if(Math.abs(to.x+to.width/2-at.x-at.width/2)>1 || Math.abs(to.y+to.height/2-at.y-at.height/2)>1)
    errors.push('scale reward missed the button');
  fx.classList.remove('go');
  for(const x of [-2000,2000]) for(const y of [-2000,2000]) {
    bubble.textContent='河口的門外面就是海。我已經四十年沒聞過海的味道了。';
    bubble.style.setProperty('--sx',x+'px');
    bubble.style.setProperty('--sy',y+'px');
    const rects=nodes.map(n=>n.getBoundingClientRect());
    for(let i=0;i<targets.length;i++){
      const a=rects[i]; if(!a)continue;
      if(a.left<0||a.top<0||a.right>innerWidth||a.bottom>innerHeight)errors.push(nodes[i].id+' out of bounds');
      for(let j=i+1;j<nodes.length;j++){
        const b=rects[j];
        if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)
          errors.push(nodes[i].id+' meets '+nodes[j].id+' @ '+[x,y]);
      }
    }
  }
  [bubble.style.cssText,bubble.textContent,center.hidden,scene.className,scene.innerHTML]=restore;
  return errors;
}"""


def check(browser, url):
    page = browser.new_page(viewport={"width": 844, "height": 390}, has_touch=True,
                            is_mobile=True, service_workers="block")
    page.set_default_timeout(60000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("https://**/*", lambda request: request.abort())
    chapters = ["c1", "c2", "c3", "c4", "ice", "c5", "c6", "c7"]
    save = dict(spot=4, lv=64, total=592, coins=306271, kayak=1, hour=22.5,
                story=dict(intro=1, ending=1, backfill=1, done=chapters, seen=chapters+["lantern", "e1", "s0"]))
    page.add_init_script("localStorage.setItem('swampAngler.v1'," + json.dumps(json.dumps(save)) + ")")
    page.add_init_script("""
      window.__slowCalls=[];  // Avoid wrapping the named frame callback in timing-probe.js.
      const raf=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=fn=>fn.name==='frame'?(window.nextTick=fn,-1):raf(fn);
    """)
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_function("!!window.__GAME_READY")
    page.evaluate("__W.renderer.beginBudget=null")   # 這裡一口氣推進很多格，著色器要當場編好

    def step(count=1, draw=False):
        page.evaluate("""([count,draw])=>{
          const r=__W.renderer, render=r.render;
          window.testClock ??= performance.now();
          try {
            r.render=()=>{};
            for(let i=0;i<count;i++){
              if(draw && i===count-1)r.render=render;
              nextTick(testClock+=40);
            }
          } finally { r.render=render; }
        }""", [count, draw])

    def size(w,h,side,top,bottom):
        page.set_viewport_size({"width": w, "height": h})
        # Desktop Chromium can report a zero inset even in mobile emulation.
        # Substitute test variables into the CSS in this isolated page.
        page.evaluate(r"""([side,top,bottom])=>{
          if(!window.safeVars) {
            for(const s of document.querySelectorAll('style')){
              if(s.textContent.includes('env(safe-area-inset-'))
                s.textContent=s.textContent.replace(/env\(safe-area-inset-(\w+)/g,'var(--safe-$1');
            }
            window.safeVars=true;
          }
          for(const [k,v] of Object.entries({left:side,right:side,top,bottom}))
            document.documentElement.style.setProperty('--safe-'+k,v+'px');
          window.dispatchEvent(new Event('fishing-tools-change'));
        }""",[side,top,bottom])

    page.locator("#startBtn").tap()
    page.wait_for_function("__G.state==='idle'&&!__ARRIVAL.active()", timeout=60000)
    step(259, True)
    page.wait_for_timeout(500)
    assert page.locator("#moonTalk").is_visible()
    assert "林秋月" in page.locator("#moonSay").text_content()
    shots = os.getenv("MOON_SHOTS")
    for mode in ["fishing", "voyage", "menu"]:
        print("Checking", mode, flush=True)
        size(*SIZES[0])
        if mode!="fishing":
            page.locator("#boatView" if mode=="voyage" else "#boatMenu").tap()
            step(3)
        assert page.evaluate("[__G.voyaging,document.body.classList.contains('navOpen')]")==[mode!="fishing",mode=="menu"]
        for dims in SIZES:
            size(*dims)
            shot = shots and dims[0] in (844,390,568)
            if shot:
                page.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
            step(draw=bool(shot))
            if shot:
                page.wait_for_timeout(140)
                page.screenshot(path=Path(shots)/f"{mode}-{dims[0]}x{dims[1]}-{dims[2]}.jpg", quality=95)
            errors.extend((mode,dims,e) for e in page.evaluate(PROBE))
    size(*SIZES[0])
    page.locator("#moonTalk").tap()
    page.wait_for_selector("#moonBox:not(.hidden)")
    assert not page.locator("#moonSay").is_visible()
    page.locator('#moonBox [data-m=x]').tap()
    assert page.locator("#moonTalk").is_visible()
    assert not errors, errors
    print(f"Moon Bay HUD passed in {len(SIZES)} viewports × 3 modes, all four screen corners, and dialogue open/close.")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                    args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--no-proxy-server"])
                try:
                    check(browser, f"http://127.0.0.1:{server.server_port}/")
                finally:
                    browser.close()
        finally:
            server.shutdown()
