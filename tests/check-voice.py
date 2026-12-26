"""Mobile voice regression tests against the locally assembled game.

Run after building with Python Playwright and Chromium. Set CHROMIUM_PATH for
a custom executable. Pass case names to select a subset. VOICE_QA_OUT optionally
keeps per-line cue timings in an external folder. No account or live save used.

The game clock advances under test control, independently of the real audio
clock. Each checked cue must start the right, non-silent decoded MP3 in Web
Audio. Accelerated cuts test cue routing, not delivery on real phone speakers.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import sys
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CHAPTERS = 'c1 c2 c3 pin c4 ice c5 lantern c6 c7 e1 e2 e3 e4 e5'.split()
MOVIES = ('opening', 'invitation', 'lantern', 'ghost')
CASES = ('settings', 'bay', 'diary', 'intro', 'ending', 'fish', 'mermaid', 'release',
         'fishoff', 'delayed', 'missing', 'muted', 'disabled', 'hidden', *MOVIES)


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def copyfile(self, source, target):
        try:
            super().copyfile(source, target)
        except (BrokenPipeError, ConnectionResetError):
            pass


# Preserve the real fetch, decode, start, stop and audio routing. Only the
# explicitly requested delayed and missing-file cases intercept voice data.
PROBE = r"""
(() => {
  // Preserve callback names, bypassing the game performance logger.
  window.__slowCalls = [];
  const q = window.vqa = {started:[], cues:[], requested:0};
  const raf = requestAnimationFrame.bind(window);
  window.requestAnimationFrame = fn => {
    if (fn.name !== 'frame') return raf(fn);
    q.tick = fn;
    return -1;
  };
  q.sim = (n, done=()=>false) => {
    q.now ??= performance.now();
    const renderer = __W.renderer, render = renderer.render;
    renderer.render = () => {};
    try {
      for (let i=0; i<n && !done(); i++) q.tick(q.now+=40);
    } finally {renderer.render = render;}
  };
  const fetch0 = window.fetch;
  const gate = new Promise(ok => {q.unblock = ok});
  window.fetch = async function(...args) {
    if (String(args[0]?.url || args[0]).includes('voices/')) {
      q.requested++;
      if (q.mode==='delayed') await gate;
      if (q.mode==='missing') return new Response('', {status:404});
    }
    return fetch0.apply(this,args);
  };
  const urls = new WeakMap();
  const read = Response.prototype.arrayBuffer;
  Response.prototype.arrayBuffer = async function(...args) {
    const bytes = await read.apply(this,args);
    const clip = this.url.match(/\/voices\/([\w-]+)\.mp3/);
    if (clip) urls.set(bytes,clip[1]);
    return bytes;
  };
  const decode = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function(bytes,...args) {
    const id = urls.get(bytes), promise = decode.call(this,bytes,...args);
    if (id) promise.then(buffer=>urls.set(buffer,id), ()=>{});
    return promise;
  };
  const proto = AudioBufferSourceNode.prototype, start = proto.start;
  proto.start = function(...args) {
    const id = urls.get(this.buffer);
    if (id) {
      const pcm = this.buffer.getChannelData(0);
      let peak = 0;
      for (let j=0; j<pcm.length; j+=16) peak = Math.max(peak,Math.abs(pcm[j]));
      const row = {id, peak, state:this.context.state, length:this.buffer.duration, ended:false,
                   rate:this.playbackRate.value, start:args[0]||this.context.currentTime};
      this.addEventListener('ended', () => {
        row.ended=true;row.end=this.context.currentTime;
      }, {once:true});
      q.started.push(row);
    }
    return start.apply(this,args);
  };
  q.observe = mode => {
    q.mode = mode;
    const {say, attach} = AnglerVoice;
    AnglerVoice.attach = function(ctx, output, world, score, ...rest) {
      q.context = ctx;
      q.mix = () => [world,score,output].map(node=>node.gain.value);
      return attach.call(this,ctx,output,world,score,...rest);
    };
    AnglerVoice.say = function(line, group, seconds, ...rest) {
      const item = typeof line==='string' ? VoiceScript.get(line) : line;
      if (item) q.cues.push([item.id,item.role,group,seconds]);
      return say.call(this,line,group,seconds,...rest);
    };
  };
  q.next = opening => {
    const count = q.cues.length;
    for(let i=0; i<1100 && count===q.cues.length; i++) {
      if (opening) {
        if (i>=130) break;
        __G.cineTick(.05);
      } else if (__END.on()) {
        __END.tick(.05);
        __END.frame(.05);
      } else break;
    }
  };
  q.hidden = value => {
    Object.defineProperty(document,'hidden',{value,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
  };
})();
"""


def movie(page, case, tap, started):
    opening = case == 'opening'
    if case in ('opening', 'invitation'):
        tap('#storyBtn')
        tap('[data-s=intro]' if opening else '[data-s=invite]')
        expected = [f'intro-{n}' for n in range(6)] if opening else [
            f'invite-{n}' for n in range(5)]
    else:
        omit = {11, 12} if case == 'ghost' else {13, 14, 15}
        expected = [f'ending-{n}' for n in range(47) if n not in omit]
        index = expected.index('ending-43')
        expected[index:index] = ['letter-old', 'letter-player']
    page.wait_for_timeout(1600)
    for index, line in enumerate(expected):
        if page.evaluate('vqa.cues.length') <= index:
            page.evaluate('vqa.next', opening)
        assert page.evaluate('vqa.cues.at(-1)?.[0]') == line, line
        assert started(index) == line, line
    page.evaluate('vqa.next', opening)
    if opening:
        tap('#cinBox .go')
    else:
        assert not page.evaluate('__END.on()')
    cues = page.evaluate('vqa.cues')
    assert [cue[0] for cue in cues] == expected
    if path := os.getenv('VOICE_QA_OUT'):
        out = Path(path)
        out.mkdir(parents=True, exist_ok=True)
        (out / (case + '.json')).write_text(json.dumps(cues, indent=2), encoding='utf8')


def check(page, base, case):
    fresh = case in ('intro', 'delayed', 'missing', 'disabled', 'muted')
    story = dict(done=CHAPTERS, seen=CHAPTERS+["s0"], read=CHAPTERS, backfill=1)
    if not fresh:
        story['intro'] = 1
    if case == 'ghost':
        story['done'] = [key for key in CHAPTERS if key != 'lantern']
    seed = dict(lv=64, total=592, coins=306271, gfx='low', spot=0, sound=case!='muted',
                hour=7.1, story=story, wxMode='clear', wxCur='clear', kayak=1, yacht=1, intro=1)
    if case == 'disabled':
        seed['voice'] = False
    if case == 'bay':
        seed.update(spot=4, hour=23.65)
        story['ending'] = 1
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.route('https://**/*', lambda route: route.abort())
    page.add_init_script(PROBE + f'\nvqa.mode={json.dumps(case)};')
    page.add_init_script("if(!localStorage.getItem('swampAngler.v1'))"
                         f"localStorage.setItem('swampAngler.v1',{json.dumps(json.dumps(seed))})")
    ev = page.evaluate
    wait = page.wait_for_timeout

    def tap(selector):
        if selector == '#storyBtn' and not page.locator(selector).is_visible():
            page.locator('#tackleMenu').tap()
        page.locator(selector).first.tap()

    def boot():
        page.wait_for_function('!!window.__GAME_READY && !!window.vqa.tick', timeout=60000)
        print('START', case, ev('__APP_VER'), flush=True)
        ev('vqa.observe', case)
        tap('#startBtn')
        ev('vqa.sim(3)')
        wait(180)
        for _ in range(120):     # 封面要等第一眼的畫面都畫好才收起
            if ev("document.getElementById('intro').classList.contains('hidden')"):
                break
            ev('vqa.sim(1)')
            wait(150)

    def saved():
        return ev("JSON.parse(localStorage.getItem('swampAngler.v1'))")

    def started(index=0):
        page.wait_for_function(f'vqa.started.length>{index}', timeout=6500)
        row = ev(f'vqa.started[{index}]')
        assert row['peak'] > .005 and row['state'] == 'running' and row['rate'] == 1, row
        return row['id']

    def stopped():
        page.wait_for_function('!AnglerVoice.current() && vqa.started.every(s=>s.ended)', timeout=2200)

    query = '?ending=2' if case in ('ending', 'lantern', 'ghost') else '?fish=bluegill'
    page.goto(base + query, timeout=90000, wait_until='domcontentloaded')
    boot()
    if case in MOVIES:
        movie(page, case, tap, started)
        stopped()
    elif case == 'bay':
        ev("__MOONPH.fix(.5);vqa.sim(100,()=>!!AnglerVoice.current())")
        assert started() == 'bay-0'
        tap('#bSet')
        tap('#voiceTry')
        assert ev("AnglerVoice.current()") == 'bay-0'
        assert page.locator('#voiceTry').text_content() == '取消'
        assert '說完' in page.locator('#voiceHelp').text_content()
        tap('#voiceTry')
        assert ev("AnglerVoice.pendingSample()") is None
        tap('#voiceTry')
        page.locator('#voiceSample').select_option('intro-4')
        assert page.locator('#voiceTry').text_content() == '試聽'
        tap('#voiceTry')
        assert ev("AnglerVoice.pendingSample()") == 'intro-4'
        assert started(1) == 'intro-4'
        bay, sample = ev('vqa.started')
        assert bay['ended'] and bay['end'] >= bay['start'] + bay['length'] - .025, bay
        assert sample['start'] >= bay['end'] + .10, (bay, sample)
        assert page.locator('#voiceTry').text_content() == '停止'
        tap('#shX')
        stopped()
    elif case == 'settings':
        tap('#bSet')
        assert page.locator('#voiceOn').is_checked()
        page.locator('#voiceVol').evaluate("""r=>{
          r.value=43;
          for(const type of ['input','change']) r.dispatchEvent(new Event(type,{bubbles:true}));
        }""")
        options = ev('Array.from(document.querySelector("#voiceSample").options,o=>o.value)')
        assert len(options) == 6
        for index, key in enumerate(options):
            page.locator('#voiceSample').select_option(key)
            tap('#voiceTry')
            assert started(index) == key
            if not index:
                wait(360)
                world, score, master = ev('vqa.mix()')
                assert .59 < world < .64 and .30 < score < .36 and .79 < master < .81
            tap('#voiceTry')
            stopped()
            if not index:
                wait(1100)
                assert min(ev('vqa.mix()')[:2]) > .98
        tap('#voiceTry')
        started(len(options))
        tap('#voiceOn')
        stopped()
        assert saved()['voice'] is False
        page.reload(timeout=90000, wait_until='domcontentloaded')
        boot()
        tap('#bSet')
        assert not page.locator('#voiceOn').is_checked()
        assert page.locator('#voiceVol').input_value() == '43'
        tap('#voiceOn')
        tap('#voiceTry')
        started()
        tap('[data-a=tg][data-v=sound]')
        stopped()
        assert not saved()['sound']
    elif fresh:
        page.wait_for_function('document.body.classList.contains("cine")')
        if case == 'intro':
            assert started() == 'intro-0'
        elif case != 'delayed':
            wait(800)
            ev('vqa.sim(30)')
        tap('#cinBox .sk')
        if case in ('missing', 'delayed'):
            assert ev('vqa.requested') > 0
            ev('vqa.unblock()')
            wait(1100)
        stopped()
        assert saved()['story']['intro'] == 1
        assert ev('vqa.started.length') == (1 if case == 'intro' else 0)
    elif case == 'diary':
        tap('#storyBtn')
        tap('[data-s=read][data-v=c1]')
        tap('[data-voice-id]')
        assert started() == 'page-c1'
        tap('[data-s=back]')
        stopped()
        assert saved()['total'] == seed['total']
    elif case == 'hidden':
        tap('#storyBtn')
        tap('[data-s=intro]')
        assert started() == 'intro-0'
        ev('vqa.hidden(true)')
        page.wait_for_function("vqa.context.state==='suspended' && !AnglerVoice.current()")
        ev('vqa.hidden(false)')
        page.wait_for_function("vqa.context.state==='running'")
        tap('#cinBox .sk')
        stopped()
    elif case == 'ending':
        wait(1200)
        ev('vqa.next(false)')
        assert started() == 'ending-0'
        tap('#endFX .skip')
        assert ev('__END.on()')
        tap('#endFX .skip')
        stopped()
        assert not ev('__END.on()') and not saved()['story'].get('ending')
    elif case == 'mermaid':
        page.wait_for_function("window.__MDL?.fishReady('mermaid')", timeout=45000)
        assert ev('__testMer()')
        ev('vqa.sim(50)')
        assert started() == 'mer-0'
        page.touchscreen.tap(192, 260)
        assert started(1).startswith('mer-')
        page.touchscreen.tap(202, 270)
        page.touchscreen.tap(211, 275)
        wait(250)
        assert ev('vqa.started.filter(v=>!v.ended).length') <= 1
        tap('#merX')
        stopped()
        previous = ev('vqa.started.length')
        tap('#bRel')
        ev('vqa.sim(160,()=>!__G.merShow)')
        assert started(previous) == 'gift-1'
        assert ev("__G.state==='idle'")
    else:
        if case == 'fishoff':
            tap('#bSet')
            tap('#voiceCatch')
            assert saved()['voiceCatch'] is False
            tap('#shX')
        # The same fish must reach the net with audio on and off. Random runs
        # under the dock sometimes lose the fish before the audio assertion.
        # Only the isolated QA tab is seeded, after scene initialization.
        ev("""(() => {
          let seed = 20261223;
          Math.random = () => {
            seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
            return seed / 4294967296;
          };
          __testFight(0,-4.25); vqa.sim(1);
        })()""")
        assert ev("__G.state==='fight'")
        page.keyboard.down('Space')
        ev("vqa.sim(650,()=>__G.state!=='fight'||__G.f.netOn)")
        page.keyboard.up('Space')
        if ev("__G.state==='fight'&&__G.f.netOn"):
            page.keyboard.press('Space')
        ev("vqa.sim(180,()=>__G.state==='catch')")
        assert ev("__G.state==='catch'") and saved()['total'] == seed['total'] + 1, (
            case, ev("__G.state"), saved()['total'])
        if case != 'fishoff':
            assert started().startswith('fish-')
        if case == 'release':
            page.wait_for_function('!AnglerVoice.current()')
        coins = saved()['coins']
        tap('#bSell' if case == 'fish' else '#bRel')
        ev("vqa.sim(150,()=>__G.state==='idle')")
        assert ev("__G.state==='idle'")
        if case == 'fish':
            assert saved()['coins'] > coins
        elif case == 'release':
            assert started(1).startswith('fish-release-')
        else:
            wait(600)
            assert not ev('vqa.started.length') and not ev('AnglerVoice.current()')
    assert not errors and not ev('window.__ERRS?.length'), errors
    print('PASS', case, flush=True)


if __name__ == '__main__':
    cases = sys.argv[1:] or CASES
    if set(cases) - set(CASES):
        raise SystemExit('Select cases from ' + ', '.join(CASES))
    handler = partial(Handler, directory=str(ROOT))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{server.server_port}/'
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
            args=['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader',
                  '--no-proxy-server', '--autoplay-policy=user-gesture-required'])
        try:
            for name in cases:
                tab = browser.new_page(viewport={'width':390,'height':844},
                                       has_touch=True, is_mobile=True)
                try:
                    check(tab, base, name)
                finally:
                    tab.close()
        finally:
            browser.close()
            server.shutdown()
