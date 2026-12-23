"""Run from game/ with python -Bu tests/bench-entry.py [--bundle DIR] [--runs 3] [--network].
Uses no virtual clock. Intercepts no resources, isolates from external network via Chrome DNS rule.
Draw end is return from game loop after WebGL submission. Following rAF is a paint opportunity, not GPU timing.
"""
from playwright.sync_api import sync_playwright
from functools import partial
from pathlib import Path
from runpy import run_path
from threading import Thread
import os, json, argparse, statistics
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--bundle',type=Path,default=Path.cwd(),help='Directory overriding local index, scripts and assets')
parser.add_argument('--runs',type=int,default=1)
parser.add_argument('--network',action='store_true',help='60ms latency, 2 MiB/s plain HTTP (uncompressed)')
parser.add_argument('--output',type=Path)
parser.add_argument('--fresh',action='store_true',help='No prior save')
parser.add_argument('--manual',action='store_true',help='Use physical tap after observing enabled')
opts=parser.parse_args()
root=Path.cwd().resolve()
fixture=run_path(str(root/'tests/check-moon-boat.py'))
class Bundle(fixture['Handler']):
 def translate_path(self,path):
  p=Path(super().translate_path(path))
  q=opts.bundle/p.relative_to(root)
  return str(q if q.is_file() else p)
class Server(fixture['Host']):
 def handle_error(self,*args): pass
js="""(()=>{
 const now=()=>Math.round(performance.now()),raf=window.requestAnimationFrame.bind(window), m=window.__bench={marks:{},long:[],notes:[],draws:0},t=m.marks;
 performance.setResourceTimingBufferSize(4000);
 new PerformanceObserver(l=>l.getEntries().forEach(e=>m.long.push([Math.round(e.startTime),Math.round(e.duration)]))).observe({type:'longtask',buffered:true});
 for(const proto of [WebGL2RenderingContext.prototype,WebGLRenderingContext.prototype]){
  for(const method of ['drawElements','drawArrays']){
   const orig=proto[method];
   proto[method]=function(...a){if(t.click&&window.__G?.state!=='intro'){if(!t.draw)t.draw=now();m.draws++}return orig.apply(this,a)};
  }
 }
 document.addEventListener('click',e=>{if(e.target.id==='startBtn')t.click=now()},true);
 const obs=new MutationObserver(()=>{
   const btn=document.getElementById('startBtn'),note=document.getElementById('loadNote');
   if(!btn)return;
   if(!t.cover)t.cover=now();
   const msg=btn.textContent+' | '+(note?.textContent||'');
   if(m.notes.at(-1)?.[1]!==msg)m.notes.push([now(),msg]);
   if(!t.ready&&!btn.disabled&&window.__GAME_READY){
    t.ready=now();
    const w=window.__W, render=w.render;
    w.render=function(...args){
     const active=t.click&&window.__G?.state!=='intro';
     const start=now(),result=render.apply(this,args);
     if(active)(m.frames??=[]).push([start,now(),m.draws]);
     if(active&&t.draw&&!t.rendered){
      t.rendered=now();m.drawCount=m.draws;
      raf(()=>{t.next=now();obs.disconnect()});
     }
     return result;
    };
    if(!MANUAL)btn.click();
   }
   if(!t.hidden&&document.getElementById('intro')?.classList.contains('hidden'))t.hidden=now();
 });
 obs.observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','class']});
})()""".replace('MANUAL',json.dumps(opts.manual))
dump="""()=>{
 const b=window.__bench;
 b.res=performance.getEntriesByType('resource').filter(e=>e.name.startsWith(location.origin+'/')).map(e=>[e.name.slice(location.origin.length+1),Math.round(e.startTime),Math.round(e.responseEnd),e.encodedBodySize]);
 b.paint=performance.getEntriesByType('paint').map(e=>[e.name,Math.round(e.startTime)]);
 b.state=window.__G?.state;
 b.nav=performance.getEntriesByType('navigation').map(e=>[Math.round(e.responseEnd),e.encodedBodySize]);
 return b;
}"""
results=[]
with Server(('127.0.0.1', 0),partial(Bundle,directory=str(root))) as srv, sync_playwright() as pw:
 Thread(target=srv.serve_forever,daemon=True).start()
 base=f'http://127.0.0.1:{srv.server_port}'
 state={'origins':[{'origin':base,'localStorage':[{'name':'swampAngler.v1','value':json.dumps(dict(fixture['SAVE'],spot=0,hour=10.2))}]}]}
 for run in range(opts.runs):
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
  ctx=b.new_context(viewport={'width':355,'height':768},is_mobile=True,has_touch=True,storage_state=None if opts.fresh else state,service_workers='block',user_agent='Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36')
  p=ctx.new_page()
  cdp=ctx.new_cdp_session(p)
  cdp.send('Network.enable')
  requests=[]
  cdp.on('Network.requestWillBeSent',lambda e:requests.append([e['timestamp'],e['request']['url']]) if e['request']['url'].startswith(base+'/') else None)
  if opts.network:
   cdp.send('Network.emulateNetworkConditions',dict(offline=False,latency=60,downloadThroughput=2*1024*1024,uploadThroughput=1024*1024))
  errors=[]
  p.on('pageerror',lambda e: errors.append(str(e)))
  p.add_init_script(js)
  p.goto(base+'/index.html',wait_until='commit')
  try:
   if opts.manual:
    p.wait_for_function('!!window.__bench?.marks?.ready',timeout=30000)
    p.locator('#startBtn').tap(timeout=10000)
   p.wait_for_function('!!window.__bench?.marks?.next && window.__bench?.frames?.length>=2',timeout=45000)
  except Exception:
   print(p.evaluate("window.__bench?.marks"),errors)
   raise
  info=p.evaluate(dump);print('FRAMES',info['frames'][:2]);info['errors']=errors
  started=[]
  for stamp,url in requests[1:]:
   rel=url[len(base)+1:].split('?')[0]
   f=opts.bundle/rel
   if not f.is_file(): f=root/rel
   started.append([round((stamp-requests[0][0])*1000),rel,f.stat().st_size if f.is_file() else 0])
  info['initiated']=started
  results.append(info)
  marks=info['marks']
  print('ms',marks,'state',info.get('state'),'draws',info.get('drawCount'),'paint',info.get('paint'),'errors',errors[:2])
  print('notes',info['notes'][:12],'long tasks',info['long'][:8])
  print('scripts', [r for r in info['res'] if r[0].split('?')[0].endswith('.js')][:16])
  for stage in ['ready','rendered','next']:
   if stage not in marks:continue
   done=[r for r in info['res'] if r[1]<=r[2]<=marks[stage]]
   a=[r for r in started if r[0]<=marks[stage]]
   print('initiated before',stage,len(a),'files',sum(r[2] for r in a),'bytes on disk, .glb',sum(r[2] for r in a if r[1].endswith('.glb')))
   print(stage,len(done),'completed',sum(r[3] for r in done),'bytes excluding index',info['nav'],'largest',sorted(done,key=lambda r:r[3],reverse=True)[:6])
  if opts.output:opts.output.write_text(json.dumps(results,ensure_ascii=False,indent=2))
  b.close()
 srv.shutdown()
 if opts.runs>1:print('median',{k:statistics.median(i['marks'][k] for i in results) for k in set.intersection(*(set(i['marks']) for i in results))})
