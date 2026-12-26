"""Offline Playwright regression for the cabin display and the jewellery gallery.

CHROMIUM_PATH=/path/to/chromium python tests/check-shop.py --source --output /tmp/shop
Default: packaged game. --source assembles src/ in memory. For comparison, use
--before --bundle DIR with app_main.js and index.html from before the redesign.
The test clock controls navigation, not hardware performance. Never follow a store link.
"""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
from runpy import run_path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
common = run_path(str(ROOT / "tests/check-moon-boat.py"))
CHAPTERS = "c1 c2 c3 c4 ice c5 lantern c6 c7 e1 e2 e3 e4 e5".split()
SAVE = dict(lv=64, total=592, coins=311767, home=dict(page=1), spot=0, sound=False, hour=10.2,
            wxMode="clear", wxCur="clear", kayak=1, yacht=1, mer=dict(n=1), intro=1, gfx="high",
            story=dict(ending=1, done=CHAPTERS, seen=CHAPTERS+["s0"], read=CHAPTERS, backfill=1, intro=1))
STORE = "https://tw.shp.ee/BcamsN2F"
WEB = "https://shopee.tw/shop/1505773854"
PROJECT = """([y,z]) => {
  // The three bays are viewed from +X to -X when facing the cabin's rear wall.
  const rect = __W.renderer.domElement.getBoundingClientRect();
  const camera = window.cabinCamera;
  return [.79, 0, -.79].map(x => {
    const v = new THREE.Vector3(x,y,z).project(camera);
    if (Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) >= 1) throw Error("Bay off screen");
    return [rect.left + (1 + v.x) * rect.width/2, rect.top + (1 - v.y) * rect.height/2];
  });
}"""
LAYOUT = """box => {
  const selectors = ['.shop-close','.shop-hero','.shop-next','.shop-prev','a.go'];
  const failures = [];
  if (box.scrollWidth > box.clientWidth+1) failures.push('horizontal overflow');
  for (const sel of selectors) {
    const el = box.querySelector(sel);
    const b = el.getBoundingClientRect();
    if (b.width <= 0 || b.height <= 0 || b.x < 0 || b.y < 0 ||
        b.right > innerWidth+1 || b.bottom > innerHeight+1) failures.push(sel+' out of viewport');
    if(!el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))
      failures.push(sel+' obscured');
  }
  return failures;
}"""


def bundle(page, url, opts):
    if opts.source:
        src = ROOT / "src"
        scripts = re.search(r'^JS="([^"]+)"', (src / "build.sh").read_text(), re.M)[1].split()
        version = json.loads((ROOT / "version.json").read_text())["v"]
        js = "".join((src / f).read_text() for f in scripts)
        js = f"/*APPV:{version}*/\n" + js.replace("__APP_BUILD__", version).replace("__SCAN_BUILD__", version)
        js += f"\n/*ENDAPPV:{version}*/\n"
        html = (src / "a.html").read_text().replace("__APP_BUILD__", version)
        page.route(url+"app_main.js*", lambda r: r.fulfill(body=js, content_type="application/javascript"))
        page.route(url+"index.html", lambda r: r.fulfill(body=html, content_type="text/html; charset=utf-8"))
    elif opts.bundle:
        page.route(url+"app_main.js*", lambda r: r.fulfill(path=opts.bundle/"app_main.js"))
        page.route(url+"index.html", lambda r: r.fulfill(path=opts.bundle/"index.html"))


def face_cabinet(p):
    # Follow the aisle beside the coffee table, then turn to the display.
    def drag(dx, dy=0):
        x = 100 if dx > 0 else 320
        p.mouse.move(x, 320)
        p.mouse.down()
        p.mouse.move(x+dx, 320+dy)
        p.mouse.up()
        p.evaluate("stepGame(32)")

    drag(60, -15)
    box = p.locator("#joy").bounding_box()
    p.mouse.move(box["x"]+box["width"]*.5, box["y"]+box["height"]*.5-46)
    p.mouse.down()
    p.evaluate("stepGame(57)")
    p.mouse.up()
    p.evaluate("stepGame(36)")
    drag(-269)
    drag(-269)


def swipe(p, cdp, hero, direction):
    b = hero.bounding_box()
    for step in range(6):
        x = b["x"] + (.5 + direction*(step-2.5)*.06)*b["width"]
        cdp.send("Input.dispatchTouchEvent", {
            "type": "touchMove" if step else "touchStart",
            "touchPoints": [{"x": x, "y": b["y"] + b["height"]*.5}],
        })
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    p.wait_for_timeout(600)   # Chromium swallows a tap that lands while the fling is still settling


def selected(panel, expected):
    thumb = panel.locator('.shop-thumb[aria-pressed="true"]')
    assert thumb.count() == 1 and thumb.get_attribute("data-photo") == str(expected), expected
    img = panel.locator(".shop-hero img")
    img.evaluate("img => img.decode()")
    assert img.evaluate("img => new URL(img.currentSrc).pathname") == f"/shop{expected}.jpg"
    assert img.is_visible() and img.get_attribute("alt")
    assert panel.locator(".shop-title").inner_text() in img.get_attribute("alt")


def gallery(p, panel, shoot):
    p.keyboard.press("Shift+Tab")
    assert panel.locator(".shop-copy").evaluate("el=>document.activeElement===el")
    p.keyboard.press("Tab")
    assert panel.locator(".shop-close").evaluate("el=>document.activeElement===el")
    panel.locator(".shop-copy").tap()
    p.wait_for_function("!!window.copied")
    assert p.evaluate("copied") == WEB
    choices = panel.locator(".shop-thumb")
    ids = choices.evaluate_all("els=>els.map(el=>Number(el.dataset.photo))")
    assert sorted(ids) == list(range(1, 10)), ids
    go = panel.locator('a.go')
    start = go.bounding_box()['y']
    for i in ids:
        panel.locator(f'.shop-thumb[data-photo="{i}"]').tap()
        selected(panel, i)
        assert abs(go.bounding_box()['y'] - start) < 1, 'Store link moved while browsing'
    panel.locator(".shop-next").tap()
    selected(panel, ids[0])
    panel.locator(".shop-prev").tap()
    selected(panel, ids[-1])
    p.keyboard.press("ArrowRight")
    selected(panel, ids[0])
    p.keyboard.press("ArrowLeft")
    selected(panel, ids[-1])

    hero = panel.locator(".shop-hero")
    img = hero.locator("img")
    touch = p.context.new_cdp_session(p)
    swipe(p, touch, hero, -1)
    selected(panel, ids[0])
    swipe(p, touch, hero, 1)
    selected(panel, ids[-1])
    panel.locator('[data-photo="5"].shop-thumb').tap()
    selected(panel, 5)
    width = img.bounding_box()["width"]

    def zoomed(on):
        p.wait_for_function("""([w,on])=>{
          const box = document.querySelector('#shopUI .shop-hero img').getBoundingClientRect();
          return on ? box.width > 1.25*w : Math.abs(box.width-w) < 1;
        }""", arg=[width, on])

    hero.tap()
    zoomed(True)
    old = img.bounding_box()
    swipe(p, touch, hero, -1)
    selected(panel, 5)
    assert img.bounding_box()["x"] < old["x"]-5, "Zoomed photo did not pan"
    shoot("detail")
    hero.tap()
    zoomed(False)
    hero.tap()
    zoomed(True)
    p.keyboard.press("Escape")
    zoomed(False)
    assert panel.is_visible()
    p.keyboard.press("Escape")
    assert not panel.is_visible()


def check(browser, url, opts):
    p = browser.new_page(viewport={"width": 355, "height": 768}, device_scale_factor=2,
                         is_mobile=True, has_touch=True, service_workers="block",
                         user_agent="Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 "
                                    "(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36")
    p.set_default_timeout(6000)
    p.add_init_script(common["CLOCK"])
    p.add_init_script("localStorage.setItem('swampAngler.v1',JSON.stringify("+json.dumps(SAVE)+"))")
    p.context.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
    bundle(p, url, opts)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)[:240]))
    p.on("console", lambda msg: errors.append(msg.text[:300])
         if "Shader Error" in msg.text or "VALIDATE_STATUS false" in msg.text else None)
    # Record and cancel any synthetic click that lands on a link after a
    # pointerup on the 3D canvas. Also keep the test off the system clipboard.
    p.add_init_script("""
        window.unwantedLinks=[];
        addEventListener('click', e=>{
          const a=e.target.closest?.('#shopUI a[href]');
          if(a){e.preventDefault();unwantedLinks.push(a.href);}
        });
        Object.defineProperty(navigator, 'clipboard', {value:{writeText:async text=>{
          if(window.rejectCopy)throw Error('Clipboard unavailable');
          window.copied=text;
        }}});
    """)
    p.goto(url+"index.html", wait_until="domcontentloaded", timeout=60000)
    p.wait_for_function("!!window.__GAME_READY && !!window.tick", timeout=60000)
    p.evaluate("document.getElementById('startBtn').click();stepGame(10)")
    # The opening waits behind the curtain until the lake, trees and boat have
    # arrived, and the game only accepts travel after that. Asking earlier must
    # name the real reason instead of telling the player to reel in a line.
    if p.evaluate("__G.state==='travel'"):
        note = p.evaluate("__goHome();document.querySelector('.toast,#toast')?.textContent||document.body.innerText")
        assert "先收線" not in note, note[-200:]
    for _ in range(240):
        if p.evaluate("__G.state") == "idle":
            break
        p.evaluate("stepGame(2)")
        p.wait_for_timeout(250)
    assert p.evaluate("__G.state") == "idle", "The lake never finished arriving"
    p.evaluate("__goHome()")
    p.wait_for_function("__G.state==='home'", timeout=20000)
    # 房子、牆面、家具到齊才開門（arrival.hold）：門開了再走
    for _ in range(120):
        p.evaluate("stepGame(4)")
        p.wait_for_timeout(300)
        if not p.evaluate("document.getElementById('fade').classList.contains('on')"):
            break
    assert not p.evaluate("document.getElementById('fade').classList.contains('on')"), "The cabin never opened"
    p.evaluate("stepGame(20)")
    face_cabinet(p)
    panel = p.locator("#shopUI")

    def shoot(name):
        if opts.output:
            opts.output.mkdir(parents=True, exist_ok=True)
            p.wait_for_timeout(250)
            p.screenshot(path=opts.output/(name+".jpg"), quality=95)

    def display(photo=5):
        panel.wait_for(state="visible")
        box = panel.locator('.box[role="dialog"][aria-modal="true"]')
        assert box.is_visible()
        link = box.locator("a.go")
        assert link.get_attribute("href") == STORE and link.get_attribute("target") == "_blank"
        assert {"noopener", "noreferrer"} <= set(link.get_attribute("rel").split())
        if not opts.before:
            assert box.locator("a[href]:visible").count() == 1
            assert box.locator(".shop-hero").get_attribute("aria-pressed") == "false", "Unexpected zoom"
            selected(panel, photo)
            failures = box.evaluate(LAYOUT)
            assert not failures, (p.viewport_size, failures)

    def close():
        panel.locator(".shop-close").tap()
        panel.wait_for(state="hidden")

    for width, height, name in [(355, 768, "portrait"), (768, 355, "landscape")]:
        p.set_viewport_size(dict(width=width, height=height))
        p.wait_for_timeout(200)
        p.evaluate("""() => {
          const r=__W.renderer, render=r.render;
          r.render=function(s,c,...args){
            if (c.far===60 && c.isPerspectiveCamera) {window.cabin=s;window.cabinCamera=c;}
            return render.call(r,s,c,...args);
          };
          try {stepGame(1,true)} finally {r.render=render}
        }""")
        if not opts.before:
            photos = p.evaluate("""() => {
              const cabinet = cabin.getObjectByName('JingYueCabinet');
              if (!cabinet?.visible) throw Error('Missing shop cabinet');
              const maps = [];
              cabinet.traverseVisible(o => {
                // Game assets are decoded from the local store, so the element's own
                // address is a blob. The loader keeps the file name beside it.
                const im = o.material?.map?.image, name = im?.__assetURL;
                if (name && im.naturalWidth && /^shop[0-9]/.test(name)) maps.push('/'+name.split('?')[0]);
              });
              return maps.sort();
            }""")
            assert photos == ["/shop1.jpg", "/shop4.jpg", "/shop5.jpg"], photos
        shoot(name)
        points = p.evaluate(PROJECT, [1.67, 2.545])
        print(name, "cabinet touch targets", points, flush=True)
        for point, photo in zip(points, [4, 5, 1]):
            p.touchscreen.tap(*point)
            display(photo)
            if photo == 5:
                shoot("panel" if name == "portrait" else "panel-landscape")
            close()
        if not opts.before:
            # Touch the tops of the three bead strands, then the orange plaque.
            for point, photo in zip(p.evaluate(PROJECT, [1.32, 2.47]), [4, 5, 1]):
                p.touchscreen.tap(*point)
                display(photo)
                close()
            p.touchscreen.tap(*p.evaluate(PROJECT, [2.191, 2.592])[1])
            display()
            close()
        if name == "portrait":
            p.locator("#bHomeShop").tap()
            display()
            if opts.before:
                close()
            else:
                gallery(p, panel, shoot)
            p.locator("#bSet").tap()
            p.locator("[data-a=shop]").tap()
            display()
            close()
            p.locator("#shX").tap()

    if not opts.before:
        p.locator("#bHomeShop").tap()
        for w, h in [(320, 480), (320, 568), (390, 844), (568, 320), (844, 390), (1024, 768)]:
            p.set_viewport_size(dict(width=w, height=h))
            p.wait_for_timeout(150)
            display()
            shoot(f"panel-{w}x{h}")
        # Exercise the real browser image error and recovery handlers without
        # poisoning the game asset cache or changing any production photo.
        p.route(url+"missing-photo.jpg", lambda r: r.abort())
        panel.locator(".shop-hero img").evaluate("img=>img.src='missing-photo.jpg'")
        panel.locator(".shop-error").wait_for(state="visible")
        panel.locator(".shop-next").tap()
        panel.locator(".shop-error").wait_for(state="hidden")
        selected(panel, 1)
        p.evaluate("window.rejectCopy=true")
        panel.locator(".shop-copy").tap()
        fallback = panel.locator(".shop-link")
        fallback.wait_for(state="visible")
        assert fallback.get_attribute("href") == WEB
        assert {"noopener", "noreferrer"} <= set(fallback.get_attribute("rel").split())
        # Explicit taps must still reach the correct anchor exactly once.
        # Both are intercepted before browser navigation by the init script.
        assert not p.evaluate("unwantedLinks")
        panel.locator("a.go").tap()
        fallback.tap()
        assert p.evaluate("unwantedLinks.splice(0)") == [STORE, WEB]
        close()
    links = p.evaluate("unwantedLinks")
    if opts.before:
        print("Baseline prevented unintended egress:", len(links))
    else:
        assert not links, links
    assert p.evaluate("__G.state==='home'") and len(p.context.pages) == 1
    assert not errors, errors
    print("Cabin, shortcut and settings checks passed.", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--before", action="store_true")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--source", action="store_true")
    mode.add_argument("--bundle", type=Path)
    parser.add_argument("--output", type=Path)
    options = parser.parse_args()
    with common["Host"](("127.0.0.1", 0), partial(common["Handler"], directory=str(ROOT))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                chromium = pw.chromium.launch(
                    executable_path=os.getenv("CHROMIUM_PATH") or os.getenv("CHROMIUM"),
                    args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--disable-dev-shm-usage"])
                check(chromium, f"http://127.0.0.1:{server.server_port}/", options)
                chromium.close()
        finally:
            server.shutdown()
