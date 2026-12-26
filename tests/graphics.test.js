const {test}=require('node:test'),assert=require('node:assert/strict');
const {graphicsProfiles,createAdaptiveGraphics}=require('../src/graphics.js');
function fixture(){const changes=[],samples=[];const c=createAdaptiveGraphics({cap:()=>2.5,apply:s=>changes.push(s),onSample:s=>samples.push(s)});c.configure('auto');return{c,changes,samples};}
function run(c,fps,seconds,opts={}){for(let i=0;i<Math.ceil(fps*seconds);i++)c.sample(1/fps,opts);}
test('raw 10 FPS timing triggers real load reduction including resolution below one',()=>{const {c,samples}=fixture();run(c,10,22);assert.equal(c.status().level,0);assert(c.status().pr<1);assert.equal(c.status().reflection,0);assert.equal(c.status().shadow,'off');assert(Math.abs(samples.at(-1).fps-10)<.1);});
test('120 FPS progressively reaches every quality ceiling and stays there',()=>{const {c,changes}=fixture();run(c,120,90);assert.equal(c.status().level,7);assert.equal(c.status().pr,2.5);assert.equal(c.status().reflection,1);assert.equal(c.status().water,1);assert.equal(c.status().shadow,'ultra');const n=changes.length;run(c,120,25);assert.equal(changes.length,n);});
test('60 Hz displays can recover from low quality to maximum without impossible >60 samples',()=>{const {c}=fixture();run(c,10,22);run(c,60,150);assert.equal(c.status().level,7);});
test('failed upward quality probe rolls back and does not oscillate immediately',()=>{const {c,changes}=fixture();run(c,60,16);assert.equal(c.status().level,5);run(c,53,10);assert.equal(c.status().level,4);const n=changes.length;run(c,60,25);assert.equal(c.status().level,4);assert.equal(changes.length,n);run(c,60,40);assert(c.status().level>=5);});
test('temporary frame stutter and scene loading do not trigger quality changes',()=>{const {c,changes}=fixture();run(c,60,7);const before=changes.length;for(let i=0;i<3;i++)c.sample(.3);run(c,60,1);assert.equal(changes.length,before);run(c,5,15,{ready:false});run(c,60,2,{scene:'home'});assert.equal(changes.length,before);});
test('manual modes stay fixed despite low and high FPS while reporting actual FPS',()=>{for(const mode of ['low','mid','high']){const {c,changes}=fixture();c.configure(mode);if(mode==='high')c.lock(true);const n=changes.length;run(c,10,20);run(c,144,30);assert.equal(changes.length,n);assert(Math.abs(c.status().fps-144)<.01);}});
test('recovering FPS restores shadow, reflection, water detail and effects together',()=>{const {c}=fixture();run(c,15,22);assert.equal(c.status().effect,'low');run(c,90,140);const s=c.status();assert.equal(s.effect,'high');assert.equal(s.reflection,1);assert.equal(s.water,1);assert.equal(s.shadow,'ultra');for(const cap of [.8,1,1.5,2.5])for(const p of graphicsProfiles(cap))assert(p.pr<=cap);});

test('highest detail increases physical water tessellation and recovers the full device pixel ceiling',()=>{const {waterDetailSettings}=require('../src/graphics.js');const low=waterDetailSettings('low'),high=waterDetailSettings('ultra');assert(high[0]*high[1]>low[0]*low[1]*8);const c=createAdaptiveGraphics({cap:()=>3,apply:()=>{}});c.configure('high');assert.equal(c.status().pr,3);assert.equal(c.status().shadow,'ultra');assert.equal(c.status().geometry,'ultra');});
test('texture sampling sharpens normal UV maps without bleeding packed fish atlases',()=>{const T=require('../vendor/three.min.js'),{tuneTextureSampling}=require('../src/graphics.js');const t=new T.Texture({width:1024,height:1024});t.generateMipmaps=false;t.minFilter=T.LinearFilter;tuneTextureSampling(T,t,16);assert.equal(t.anisotropy,16);assert(t.generateMipmaps);assert.equal(t.minFilter,T.LinearMipmapLinearFilter);const atlas=new T.Texture({width:1024,height:1024});atlas.generateMipmaps=false;atlas.minFilter=T.LinearFilter;tuneTextureSampling(T,atlas,16,true);assert.equal(atlas.anisotropy,16);assert.equal(atlas.generateMipmaps,false);assert.equal(atlas.minFilter,T.LinearFilter);});
test('sustained severe FPS responds during warmup without treating a few stalls as sustained load',()=>{const {c}=fixture();run(c,10,1.1);assert(c.status().level<=2);});
test('returning to a slow scene reuses its stable quality instead of repeatedly starting high',()=>{
 const {c}=fixture();run(c,10,12,{scene:'lake'});const lake=c.status().level;run(c,15,15,{scene:'home-aquarium'});const tank=c.status().level;c.sample(1/60,{scene:'lake'});assert.equal(c.status().level,lake);c.sample(1/60,{scene:'home-aquarium'});assert.equal(c.status().level,tank);assert.equal(tank,0);
});
test('固定高畫質：特效一項都不關，解析度只在 78～100% 之間微調，順了會調回來',()=>{
 const seen=[],ctl=createAdaptiveGraphics({cap:()=>2.4,apply:s=>seen.push(s)});ctl.configure('high');
 for(let i=0;i<400;i++)ctl.sample(1/21,{scene:'sea'});
 let s=ctl.status();assert.equal(s.level,7);assert.equal(s.effect,'high');assert(Math.abs(s.pr-2.4*.78)<1e-9);
 assert(seen.every(q=>q.level===7&&q.pr>=2.4*.78-1e-9));
 for(let i=0;i<60*200;i++)ctl.sample(1/60,{scene:'sea'});
 assert.equal(ctl.status().pr,2.4);
 ctl.lock(true);for(let i=0;i<400;i++)ctl.sample(1/21,{scene:'sea'});assert.equal(ctl.status().pr,2.4);
});
test('fixed high stays at full resolution when the player pins it, even with long frames on a high-DPR phone',()=>{
 const save={gfx:'high',coins:9999999,lv:64};
 const ctl=createAdaptiveGraphics({cap:()=>3.75,apply:()=>{}});
 ctl.configure(save.gfx);ctl.lock(true);
 for(const scene of ['lake','home','hall','lake']){
  for(let i=0;i<135;i++)ctl.sample(.108,{scene});
  assert.equal(ctl.status().level,7);
  assert.equal(ctl.status().pr,3.75);
 }
 const src=require('fs').readFileSync(require.resolve('../src/d.js'),'utf8');
 assert.doesNotMatch(src,/recoverMobileGraphics|save\.gfx\s*=\s*['"]auto/);
 assert.deepEqual(save,{gfx:'high',coins:9999999,lv:64});
});
test('mobile starts at its safe budget without allocating an intermediate high framebuffer and can still improve',()=>{const applied=[],c=createAdaptiveGraphics({cap:()=>3,initialLevel:1,apply:s=>applied.push(s)});c.configure('auto');assert.deepEqual(applied.map(x=>x.level),[1]);assert(Math.abs(c.status().pr-.85)<1e-9);run(c,90,150);assert.equal(c.status().level,7);});
test('sustained 28 FPS reduces effect quality during warmup rather than accepting a rate below 30',()=>{const{c}=fixture();run(c,28,1.1);assert(c.status().level<4);run(c,28,5);assert.equal(c.status().level,0);assert(c.status().pr<=.65);});
test('mobile cabin auto adjusts resolution without toggling material shaders while outdoor and manual high remain intact',()=>{
 const{stableCabinGraphicsProfile}=require('../src/aquarium-display.js'),{effectBudget}=require('../src/effect-budget.js');for(const scope of['home','home-aquarium']){const profiles=graphicsProfiles(3),mapped=profiles.map(p=>stableCabinGraphicsProfile({...p,mode:'auto'},scope,true));assert(mapped.at(-1).pr>mapped[0].pr);for(const p of mapped){assert.equal(p.effectLevel,1);assert.equal(p.shadow,'low');assert.equal(p.reflection,0);assert.equal(effectBudget(p.effectLevel,'mid').environment,true);assert.equal(effectBudget(p.effectLevel,'mid').surfaceMaps,true);}}
 const high={...graphicsProfiles(3)[7],mode:'high'};assert.equal(stableCabinGraphicsProfile(high,'home',true),high);const auto={...high,mode:'auto'};assert.equal(stableCabinGraphicsProfile(auto,'lake',true),auto);assert.equal(stableCabinGraphicsProfile(auto,'home',false),auto);
});
