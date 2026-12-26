"""Mobile navigation smoke test. Run with Playwright and optional CHROMIUM_PATH.

Use an isolated browser, the assembled game, real PointerEvents and a touch
joystick. Keep requestAnimationFrame under test control to allow slow software
WebGL. The simulation ticks at 40 ms, with rendering on the final frame of
each step. This test cannot measure real hardware FPS.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def copyfile(self, source, target):
        try:
            super().copyfile(source, target)
        except (ConnectionResetError, BrokenPipeError):
            pass


def check(browser, url):
    errors = []
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True,
                            is_mobile=True, service_workers="block")
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text[:400]) if msg.type == "error" else None)
    page.route("https://**/*", lambda request: request.abort())
    page.set_default_timeout(60000)
    # A veteran save with the remote ocean unlocked. Chapter cards must
    # not take focus away from the joystick while the page is under test.
    chapters = ["c1", "c2", "c3", "c4", "ice", "c5", "c6", "c7"]
    save = dict(spot=3, lv=64, total=592, coins=306271, kayak=1, yacht=1,
                hour=13, gfx="low", story=dict(intro=1, backfill=1, done=chapters, seen=chapters+["lantern", "e1", "s0"]))
    save['view3'] = False   # 這裡驗證的是「自己的眼睛」視角；甲板上的第三人稱由 check-angler.py 驗證
    page.add_init_script("localStorage.setItem('swampAngler.v1'," + json.dumps(json.dumps(save)) + ")")
    page.add_init_script("""
      // Keep the game frame named so the timing probe cannot wrap this test hook.
      window.__slowCalls = [];
      const nativeBoatRAF = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => {
        if (fn.name !== 'frame') return nativeBoatRAF(fn);
        window.nextTick = fn;
        return -1;
      };
    """)
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_function("!!window.__GAME_READY")
    page.evaluate("__W.renderer.beginBudget=null")   # 這裡一口氣推進很多格，著色器要當場編好
    assert not errors, errors
    assert page.evaluate("typeof window.nextTick === 'function'")
    driver = page.context.new_cdp_session(page)

    def touch(event, *points):
        driver.send("Input.dispatchTouchEvent", {
            "type": event,
            "touchPoints": [dict(x=x, y=y, id=i+1) for i, (x, y) in enumerate(points)]
        })

    def advance(count=4):
        page.evaluate("""n=>{
            const r=__W.renderer, draw=r.render;
            window.testClock ??= performance.now();
            try {
              r.render=()=>{};
              for(let i=1;i<n;i++) nextTick(testClock+=40);
            } finally { r.render=draw; }
            nextTick(testClock+=40);
        }""", count)
        assert not errors, errors

    def tap(name):
        print("Tap", name, flush=True)
        page.locator("#"+name).tap()
        page.wait_for_timeout(125)
        advance()

    def distance():
        return page.evaluate("__W.camera.getWorldPosition(new THREE.Vector3()).distanceTo(__G.base)")

    def drive():
        box = page.locator("#joy").bounding_box()
        x = box["x"] + box["width"]/2
        y = box["y"] + box["height"]/2
        touch("touchStart", (x, y))
        touch("touchMove", (x+3, y-40))
        advance(25)
        assert page.evaluate("__G.voyaging && __G.boatExterior && __G.boatV>0.5")
        assert page.evaluate("!__PROPS.rodGroup.visible && !__PROPS.bobber.visible")
        touch("touchEnd")
        advance(160)
        assert page.evaluate("__G.boatDrive===0 && Math.abs(__G.boatV)<0.1")

    def first_person():
        assert page.evaluate("!__G.boatExterior && __W.camera.position.length()<.001")
        assert page.evaluate("__W.camera.quaternion.angleTo(new THREE.Quaternion())<.001")

    tap("startBtn")
    page.wait_for_function("__W.scene.children.some(g=>g.children.some(c=>c.userData.hullCap))")
    for _ in range(80):   # 岸邊的立體山林分批生成，黑幕會等它
        advance()
        if page.evaluate("__SHORE.ready() && __G.state==='idle'"):
            break
        page.wait_for_timeout(120)
    advance()
    drive()
    # Two fingers zoom, one finger pans, neither turns the hull.
    advance(32)
    start = distance()
    bearing = page.evaluate("__G.head")
    touch("touchStart", (56, 320), (330, 320))
    touch("touchMove", (142, 320), (230, 320))
    touch("touchEnd")
    advance(32)
    assert distance() > start*1.45
    touch("touchStart", (215, 335))
    touch("touchMove", (85, 380))
    touch("touchEnd")
    advance(16)
    assert abs(page.evaluate("__G.head")-bearing) < .002
    tap("boatCenter")
    advance(36)
    restore = distance()
    assert abs(restore-start)<.4, (start, restore)
    assert page.locator("#boatCenter").is_hidden()
    tap("boatView")
    first_person()
    tap("boatView")
    assert page.evaluate("__G.boatExterior")
    tap("boatMenu")
    assert page.locator("#boatMenu").is_visible()
    assert page.locator("#bLog").is_visible()
    tap("boatMenu")
    assert not page.locator("#bLog").is_visible()
    print("Rowing, orbit, pinch, centering, navigation menus and first person passed")
    # Reverse the camera toward the pier from Moon Bay. The former
    # photo mask used the camera direction to cut holes in the lake.
    page.evaluate('() => {__G.base.set(-10,0,-40);__G.head=20*Math.PI/180;}')
    advance(40)
    touch("touchStart", (327, 340))
    touch("touchMove", (48, 377))
    touch("touchEnd")
    advance(48)
    assert page.locator("#boatHeading").text_content() == "340°"
    assert page.evaluate('''() => {
      const W=__W, view=W.camera.getWorldDirection(new THREE.Vector3());
      return view.z>.79 && W.U.uCoveField.value.isDataTexture && W.U.uCoveUV.value.z>0 &&
        ['CoveBank','CoveSedges','Shore-lake'].every(name=>
          W.scene.getObjectByName(name)?.visible) && __SHORE.sets.lake.n>4000;
    }''')
    tap("boatCenter")
    advance(36)
    print("Moon Bay, looking back toward the 3D shore at heading 340 passed")
    # A completed save used to add a second 80 m square above the hull.
    # Hold a full moon at the reported 250 degree heading in the timber zone.
    page.evaluate("""()=>{
        __G.saveRef.story.ending=1;
        __MOONPH.fix(.5);
        __G.hour=21.4;
        __G.base.set(-27,0,-22);
        __G.head=110*Math.PI/180;
    }""")
    advance(200)
    assert page.locator("#boatRegion").text_content() == "倒木區"
    assert page.locator("#boatHeading").text_content() == "250°"
    assert page.evaluate("""__G.boatExterior && __W.U.uMoonTide.value>.53 && __W.U.uBoat.value.w===1
      && !__W.scene.children.some(o=>o.visible && o.isMesh && o.geometry.parameters?.width===80)""")
    tap("boatView")
    first_person()
    assert page.evaluate("__W.U.uMoonTide.value>.53 && __W.U.uBoat.value.w===1")
    tap("boatView")
    assert page.evaluate("__G.boatExterior")
    print("Full moon after the ending, timber zone at 250 degrees, both views passed")
    # An in-game map change while outside must clear the view and motion.
    page.evaluate("__goSpot(6)")
    page.wait_for_function("__G.spot===6 && __G.state==='idle'")
    advance()
    page.wait_for_function("__W.scene.children.some(x=>x.userData.hull)")
    page.wait_for_function("!document.getElementById('fade').classList.contains('on')")
    advance()
    first_person()
    assert page.evaluate("!__G.voyaging && __G.boatV===0")
    assert page.evaluate("__W.U.uMoonTide.value===0 && __W.U.uBoat.value.w===0")
    assert page.evaluate("""['CoveBank','CoveSedges','Shore-lake'].every(name=>
      __W.scene.getObjectByName(name)?.visible===false)""")
    page.evaluate("__MOONPH.fix(null)")
    tap("boatStation")
    drive()
    assert page.locator("#boatUnits").text_content() == "節"
    tap("boatView")
    first_person()
    tap("boatView")
    assert page.evaluate("__G.boatExterior")
    tap("actBtn")
    first_person()
    assert page.evaluate("!__G.voyaging && __G.boatStation==='fishing' && __PROPS.rodGroup.visible")
    box = page.locator("#actBtn").bounding_box()
    touch("touchStart", (box["x"]+box["width"]/2, box["y"]+box["height"]/2))
    advance(18)
    assert page.evaluate("__G.state==='charge'")
    touch("touchEnd")
    advance(4)
    assert page.evaluate("__G.state==='cast' && !__G.boatExterior")
    assert not errors and not page.evaluate("window.__ERRS?.length"), errors
    print("Change of map, powerboat, returning to the fishing station and casting passed")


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
