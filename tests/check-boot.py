"""Mobile boot regression, against actual game bundles and isolated browser storage.

Run after bash src/build.sh, with Playwright and optionally CHROMIUM_PATH.
The default run requires the two historical Git commits. In shallow checkouts
pass --skip-historical to skip the historical control. The default mode steps
the game clock manually so that software WebGL cannot starve browser clicks.
Use --realtime to leave requestAnimationFrame untouched.
No access to a production website, service worker, or player profile is needed.
"""
import argparse
from functools import partial
import json
import os
from pathlib import Path
from runpy import run_path
import subprocess
from threading import Thread
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
fixture = run_path(str(ROOT / 'tests/check-shop.py'))
SAVE = fixture['SAVE']
Host = fixture['common']['Host']
Handler = fixture['common']['Handler']
KEY = 'swampAngler.v1'
CASES = ('historical', 'normal', 'old-page', 'old-script', 'truncated', 'persistent')
PROGRESS = ('lv', 'coins', 'total', 'spot', 'kayak', 'yacht')


def historical(revision, filename):
    return subprocess.check_output(['git', 'show', f'{revision}:{filename}'], cwd=ROOT)


def check(browser, origin, case, output, realtime):
    version = json.loads((ROOT / 'version.json').read_text())['v']
    html = (ROOT / 'index.html').read_bytes()
    js = (ROOT / 'app_main.js').read_bytes()
    assert js.startswith(f'/*APPV:{version}*/'.encode()) and version.encode() in html
    stale = b'20261223113553'
    assert stale < version.encode()
    old_html = html.replace(version.encode(), stale)
    old_js = js.replace(version.encode(), stale)
    if case == 'historical':
        html = historical('422618f', 'index.html')
        js = historical('fbde0af', 'app_main.js')
        assert stale in html and js.startswith(b'/*APPV:20261223122218*/')

    # Seed only once, before the first navigation. add_init_script would
    # repopulate lost save data on each reload, hiding a data-loss regression.
    initial = {'origins': [{'origin': origin, 'localStorage': [
        {'name': KEY, 'value': json.dumps(SAVE)},
        {'name': 'boot-test-sentinel', 'value': 'untouched'},
    ]}]}
    context = browser.new_context(storage_state=initial, viewport={'width': 355, 'height': 768},
                                  is_mobile=True, has_touch=True, service_workers='block',
                                  user_agent='Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 '
                                             '(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36')
    docs, scripts, errors = [], [], []
    page = context.new_page()
    if not realtime:
        page.add_init_script(fixture['common']['CLOCK'])
    page.set_default_timeout(60000)
    page.add_init_script("""if (location.protocol === 'http:' && !sessionStorage.getItem('first-history'))
        sessionStorage.setItem('first-history',String(history.length));""")
    page.on('pageerror', lambda err: errors.append(str(err)[:250]))
    expected_docs = {'old-page': 2, 'persistent': 3}.get(case, 1)

    def route(r):
        url = r.request.url
        if not url.startswith(origin + '/'):
            return r.abort()
        path = urlsplit(url).path
        if r.request.is_navigation_request() and r.request.frame == page.main_frame:
            docs.append(url)
            if len(docs) > expected_docs:
                return r.fulfill(status=409, content_type='text/html', body='<div id="unexpected"></div>')
            stale_page = (case == 'old-page' and len(docs) == 1 or
                          case == 'persistent' and len(docs) <= 2)
            return r.fulfill(content_type='text/html; charset=utf-8', body=old_html if stale_page else html)
        if path == '/app_main.js':
            scripts.append(url)
            stale_script = case == 'old-script' and len(scripts) == 1
            response = old_js if stale_script else js
            if case == 'truncated' and len(scripts) == 1:
                response = js[:len(js)//2]
            return r.fulfill(content_type='application/javascript', body=response)
        return r.continue_()

    context.route('**/*', route)

    def shoot(name):
        if output:
            output.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=output / f'{case}-{name}.jpg', quality=92)

    try:
        page.goto(origin + '/index.html?src=pwa#fishing', wait_until='commit')
        if case == 'historical':
            # The original loader retries three times with the same version
            # baked into the cached HTML, then offers a manual reload.
            page.get_by_text('正在重新下載遊戲主程式…（第 2 次）', exact=True).wait_for()
            shoot('retry')
            page.get_by_role('button', name='重新載入', exact=True).wait_for()
            assert not page.evaluate('!!window.__GAME_READY')
            assert len(scripts) == 4 and all(
                parse_qs(urlsplit(url).query)['v'] == [stale.decode()] for url in scripts)
        else:
            if case == 'persistent':
                # The cache also served stale HTML to the first automatic
                # re-navigation. Stop there until a player explicitly retries.
                retry = page.get_by_role('button', name='重新載入', exact=True)
                retry.wait_for()
                assert len(docs) == len(scripts) == 2
                assert not page.evaluate('!!window.__GAME_READY')
                assert json.loads(page.evaluate('k=>localStorage.getItem(k)', KEY)) == SAVE
                with page.expect_navigation(wait_until='commit'):
                    retry.tap()
            page.wait_for_function("""() => window.__GAME_READY ||
              document.querySelector('#unexpected') || document.querySelector('#startBtn:enabled')""")
            assert len(docs) == expected_docs, docs
            assert page.evaluate('!!window.__GAME_READY'), page.locator('#loadNote').inner_text()
            assert page.evaluate('window.__APP_VER') == version
            history_preserved = page.evaluate("history.length === Number(sessionStorage.getItem('first-history'))")
            assert history_preserved, 'Version recovery created an extra history entry'
            assert len(scripts) == {'normal': 1, 'persistent': 3}.get(case, 2), scripts
            assert parse_qs(urlsplit(scripts[-1]).query).get('v') == [version], scripts
            final_url = urlsplit(page.url)
            expected_query = {'src': ['pwa']}
            if case in ('old-page', 'persistent'):
                expected_query['v'] = [version]
            assert parse_qs(final_url.query) == expected_query and final_url.fragment == 'fishing', page.url
            start = page.locator('#startBtn')
            assert start.is_enabled() and '開始釣魚' in start.inner_text()
            shoot('ready')
            start.tap()
            if not realtime:
                page.evaluate("stepGame(6)")
            # 岸邊的立體山林要靠連續幾幀分批生成，等待時得繼續推進遊戲
            page.wait_for_function(("" if realtime else "stepGame(2)||")+"window.__G?.state==='idle' && document.querySelector('#intro.hidden')", polling=100)
            assert page.locator('#lvN').inner_text() == '64'
            assert page.evaluate("window.__SAVE_KEY") == KEY
            if output and not realtime:
                page.evaluate('stepGame(1,true)')
            shoot('idle')
            live = page.evaluate('window.__G.saveRef')
            for field in PROGRESS:
                assert live[field] == SAVE[field], (field, live[field])
        saved = json.loads(page.evaluate('k=>localStorage.getItem(k)', KEY))
        for field in PROGRESS:
            assert saved[field] == SAVE[field], (field, saved[field])
        assert set(SAVE['story']['done']).issubset(saved['story']['done'])
        assert page.evaluate("localStorage.getItem('boot-test-sentinel')") == 'untouched'
        assert len(docs) == expected_docs and len(context.pages) == 1, docs
        assert not errors, errors
        print(case, 'PASS', len(docs), 'document(s),', len(scripts), 'main response(s),',
              'retry reproduced' if case == 'historical' else 'idle, Lv 64', flush=True)
    except Exception:
        print(case, 'failed', docs, scripts, errors, flush=True)
        raise
    finally:
        context.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path)
    parser.add_argument('--skip-historical', action='store_true')
    parser.add_argument('--realtime', action='store_true')
    parser.add_argument('--case', choices=CASES, action='append')
    args = parser.parse_args()
    with Host(('127.0.0.1', 0), partial(Handler, directory=str(ROOT))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = pw.chromium.launch(
                executable_path=os.getenv('CHROMIUM_PATH') or os.getenv('CHROMIUM'),
                args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
            for case in args.case or CASES:
                if args.skip_historical and case == 'historical':
                    continue
                check(browser, f'http://127.0.0.1:{server.server_port}', case, args.output, args.realtime)
            browser.close()
        finally:
            server.shutdown()
