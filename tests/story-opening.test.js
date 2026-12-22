const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),T=require('../vendor/three.min.js');
const src=fs.readFileSync(require.resolve('../src/v.js'),'utf8');
function story(spot=0,reduced=false,aspect=.46){
  const nodes={},save={lv:1,coins:17},hooks={writes:0};
  const elem=()=>{
    const values=new Set(),children={};
    return {style:{},hidden:true,classList:{add:k=>values.add(k),remove:k=>values.delete(k),
      toggle:(k,on)=>on?values.add(k):values.delete(k),contains:k=>values.has(k)},
      setAttribute(){},appendChild(x){nodes[x.id]=x;},addEventListener(k,cb){this[k]=cb;},
      querySelector(k){return children[k]??=elem();},
      getContext(){return new Proxy({getImageData:()=>({data:new Uint8Array(4)}),
        createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},
        {get:(o,k)=>o[k]||(()=>{})});}};
  };
  const document={createElement:elem,body:elem(),head:elem(),getElementById:k=>nodes[k]};
  const W={player:new T.Group(),head:new T.Group(),camera:new T.PerspectiveCamera(70,aspect,.04,2500),scene:new T.Scene()};
  W.scene.add(W.player);W.player.add(W.head);W.head.add(W.camera);
  const G={spot,loc:spot?'sea':'lake',head:.6,base:new T.Vector3(99,0,41)};
  const api=vm.runInNewContext(src+';createStory(c)',{document,window:{matchMedia:()=>({matches:reduced})},
    performance,setTimeout:()=>{},THREE:T,c:{G,W,save,persist(){hooks.writes++;},pan(active,tick){hooks.active=active;hooks.tick=tick;}}});
  const cin=nodes.cinBox;
  return {W,G,api,save,hooks,cin,close:()=>cin.click({target:{closest:()=>({dataset:{c:'end'}})}})};
}
test('skip a book close-up, free its transient resources once and preserve chapter progress',()=>{
  const {W,api,hooks,cin,save,close}=story();
  const before=JSON.stringify(save.story.prog);
  api.intro();const journal=W.scene.getObjectByName('StoryJournal');
  assert(journal);let freed=0,resources=[];
  journal.traverse(m=>{if(m.isMesh)resources.push(m.material,m.geometry,...(m.material.map?[m.material.map]:[]));});
  for(const item of resources)item.addEventListener('dispose',()=>freed++);
  api.intro();assert.equal(W.scene.children.length,2);
  const lines=new Set();
  for(let i=0;i<170;i++){
    hooks.tick(.1);lines.add(cin.querySelector('.filmSub').textContent);
    assert(W.camera.matrixWorld.elements.every(Number.isFinite));
    assert(W.camera.fov>24&&W.camera.fov<90);
  }
  assert.equal(lines.size,4);assert.equal(save.story.intro,undefined);
  close();assert.equal(hooks.active,false);assert.equal(journal.parent,null);
  assert.equal(freed,resources.length);assert.equal(save.coins,17);assert.equal(save.story.intro,1);
  assert.equal(JSON.stringify(save.story.prog),before);
  api.intro();close();assert.equal(hooks.writes,1);
});
test('all six captions play above the original location on a sea save, reduced motion holds each shot',()=>{
  const {W,G,hooks,api,cin,close}=story(6,true,1.83);
  api.intro();const lines=new Set();
  hooks.tick(.05);const eye=W.camera.matrixWorld.clone();hooks.tick(2);
  assert(eye.equals(W.camera.matrixWorld));
  assert(!W.scene.getObjectByName('StoryJournal'));
  for(let i=0;i<280;i++){
    hooks.tick(.1);lines.add(cin.querySelector('.filmSub').textContent);
    assert.equal(W.player.position.x,G.base.x);assert.equal(W.player.position.z,G.base.z);
  }
  assert.equal(lines.size,6);assert.equal(cin.querySelector('.go').hidden,false);
  assert.equal(G.spot,6);assert.equal(G.head,.6);close();
});
