"""Offline smoke check for the standalone gallery. Run from the repository root.
CHROMIUM_PATH=/path/to/chromium python tests/check-fish-studio.py
"""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import os
import re

def run():
    errors,requests=[],[]
    def serve(route):
        url=urlparse(route.request.url)
        name=url.path.lstrip('/')
        if name.endswith('.glb'):
            requests.append(name)
            assert 'v=' in url.query
        route.fulfill(path=name)
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],
            args=['--no-sandbox','--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
        page=b.new_page(viewport={'width':320,'height':568},is_mobile=True,
                        has_touch=True,reduced_motion='reduce')
        page.on('console',lambda e:errors.append(e.text[:340]) if e.type=='error' else None)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('http://studio.local/**',serve)
        page.add_init_script("""for(const name of ['localStorage','sessionStorage']){
          Object.defineProperty(window,name,{get(){throw Error('Studio cannot read game storage')}})
        }""")
        page.goto('http://studio.local/fish-studio.html')
        page.wait_for_function('!!active?.model',timeout=10000)
        assert requests==['models/fish_moonkoi.glb']
        assert page.evaluate('items.length')==90
        assert page.evaluate('items.every(s=>s.name&&s.sci&&s.habitat&&s.desc)')
        missions=re.findall(r'^\| ([a-z0-9]+) \| [^|]* \| [^|]* \| ([^|]+) \|',
            Path('docs/fish-audit.md').read_text(),re.M)
        fixed={k for k,v in missions if v.strip()!='—'}
        assert len(fixed)==32 and set(page.evaluate('Object.keys(assignments)'))==fixed
        page.click('#finder')
        page.get_by_text('傳說與幻想',exact=True).click()
        assert page.locator('#results button').count()==6
        page.get_by_text('任務與挑戰',exact=True).click()
        assert page.locator('#results button').count()==32
        page.fill('#query','江鱈')
        page.click('[data-id=burbot]')
        page.wait_for_function("!!active?.model && selected.id==='burbot'",timeout=8000)
        assert 'id=burbot' in page.url
        page.click('#plus')
        assert page.evaluate('zoom')>1
        page.click('#reset')
        assert page.evaluate('zoom')==1
        yaw=page.evaluate('yaw')
        page.mouse.move(32,192)
        page.mouse.down()
        page.mouse.move(166,214,steps=4)
        page.mouse.up()
        assert abs(page.evaluate('yaw')-yaw)>.5
        page.click('#motion')
        page.wait_for_function('clock>0',timeout=2500)
        page.click('#motion')
        assert page.evaluate('!playing')
        # Check that a previous model (including claws, extra rigs and textures)
        # does not accumulate in GPU memory with every change.
        for index in range(90):
            result=page.evaluate("""async i=>{
              choose(items[i]);
              for(let j=0;j<1000;j++){
                await new Promise(r=>setTimeout(r,10));
                if(!active) throw Error('failed '+selected.id);
                if(!active.model)continue;
                await new Promise(r=>requestAnimationFrame(r));
                return [selected.id,renderer.info.memory,renderer.info.render.calls,renderer.getContext().getError()];
              }
              throw Error('timeout '+selected.id)
            }""",index)
            name,mem,calls,code=result
            assert code==0 and calls>0 and mem['textures']<=10, result
            assert mem['geometries']<=100 and (name in ('prawn','lobster') or mem['geometries']<=12),result
        b.close()
        assert not errors,errors[:3]
        print('Passed 90 selections with bounded live WebGL resources and no storage access.')

if __name__=='__main__':
    run()
