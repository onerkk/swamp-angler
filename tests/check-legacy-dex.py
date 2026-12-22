"""Exercise the built game against an isolated, incomplete local save.

Run with Python Playwright and Chromium installed. Set CHROMIUM_PATH to use
a specific executable. HTTP only serves this checkout on the loopback interface.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def copyfile(self, source, outputfile):
        # Chromium cancels in-flight thumbnail requests when a modal closes.
        try:
            super().copyfile(source, outputfile)
        except (ConnectionResetError, BrokenPipeError):
            pass

    def log_message(self, *args):
        pass


ROOT = Path(__file__).resolve().parents[1]
SEED = {
    "spot": 1, "hour": 13.083, "kayak": 1, "lv": 64, "depth": 2,
    "coins": 306271, "total": 592, "gfx": "low", "titleSel": "老漁人的傳人",
    "titles": ["老漁人的傳人"], "story": {"intro": 1, "backfill": 1, "seen": ["c1"]},
    "dex": {"bluegill": 1, "crappie": True, "gar": "1", "lmbass": {"n": 7},
            "pike": {"bw": 3.126, "n": 5, "bl": .63, "md": 3}, "gwhite": 1},
    "catchLog": [{"id": "gwhite", "w": 1544.6, "L": 6.76, "t": 1761231234040},
                 {"id": "lmbass", "w": "3.1", "L": "0.55", "t": 1761256563050}],
}


def check(page):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("https://**/*", lambda route: route.abort())
    page.add_init_script("localStorage.setItem('swampAngler.v1'," + json.dumps(json.dumps(SEED)) + ")")
    page.goto(url, wait_until="domcontentloaded", timeout=90000)
    page.wait_for_function("!!window.__GAME_READY", timeout=45000)
    page.locator("#startBtn").tap(timeout=30000)
    page.wait_for_function("window.__G?.state==='idle'", timeout=30000)
    page.locator("#bLog").tap(timeout=30000)
    page.locator(".dexrow").first.wait_for(state="visible")
    page.locator("#shX").tap(timeout=30000)
    result = page.evaluate("""() => {
        const save = __G.saveRef, el = id => document.getElementById(id);
        const open = () => el('bLog').click(), close = () => el('shX').click();
        const body = () => el('shB').textContent;
        const rows = () => [...document.querySelectorAll('[data-a=dex]')];
        const invalid = text => /NaN|undefined|Invalid Date/.test(text);
        for (let i=0; i<3; i++) open();
        const ids = rows().map(row => row.dataset.v);
        const bad = [];
        if (!ids.length || invalid(body())) throw new Error('missing or invalid dex');
        const record = structuredClone(save.dex);
        for (const id of Object.keys(record)) {
            open();
            rows().find(row => row.dataset.v===id).click();
            const text = body();
            if (invalid(text) || (id==='bluegill' && !text.includes('未記錄'))
                || (id==='pike' && !text.includes('3.13 kg'))) bad.push([id,text.slice(-250)]);
            close();
        }
        open();
        document.querySelector('[data-a=logmode][data-v=list]').click();
        if (invalid(body())) bad.push('catchLog');
        document.querySelector('[data-a=logmode][data-v=dex]').click();
        close();
        // Exercise every detail page under the weakest valid data contract.
        for (const id of ids) save.dex[id] = {partial:true};
        for (const id of ids) {
            open();
            rows().find(row => row.dataset.v===id).click();
            const text = body();
            if (invalid(text) || !text.includes('已發現')
                || (id==='hardclam' && (!text.includes('潮間帶') || text.includes('拉扯型態'))))
                bad.push([id,text.slice(-250)]);
            close();
        }
        return {count:ids.length, bad, record, errors:window.__ERRS,
                player:[save.lv, save.coins, save.total, save.depth],
                blocked:document.body.classList.contains('sheetOn')};
    }""")
    assert not errors and not result["errors"], (errors, result["errors"])
    assert not result["bad"] and not result["blocked"], result
    assert result["count"] >= 90 and result["player"] == [64, 306271, 592, 2], result
    assert result["record"]["pike"] == SEED["dex"]["pike"]
    assert result["record"]["lmbass"]["bw"] == 3.1
    assert result["record"]["gwhite"]["n"] == 1
    print(f"Legacy save, catch log, and {result['count']} species passed")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT))) as server:
        url = f"http://127.0.0.1:{server.server_port}/"
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                    args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--no-proxy-server"])
                try:
                    check(browser.new_page(viewport={"width": 384, "height": 832},
                                           has_touch=True, is_mobile=True, service_workers="block"))
                finally:
                    browser.close()
        finally:
            server.shutdown()
