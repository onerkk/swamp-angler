const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const story=require('../src/voice-script.js').all;
const fish=require('../src/catch-voice.js').lines;
const cast=require('../tools/story-direction.json'),angler=require('../tools/catch-direction.json');
test('every spoken cue has an acting direction and a unique stress target in the actual spoken text',()=>{
  for(const [rows,notes] of [[story,cast],[fish,angler]]){
    assert.deepEqual(Object.keys(notes).sort(),rows.map(l=>l.id).sort());
    for(const {id,text} of rows){
      const [mood,stress,intensity]=notes[id];
      assert.ok(stress&&text.includes(stress),id);
      assert.equal(text.indexOf(stress),text.lastIndexOf(stress),id);
      assert.ok([1,2,3].includes(intensity),id);
      assert.match(mood,/^(calm|warm|memory|curious|playful|joy|wonder|sad|afraid|urgent|stern|angry|relief|whisper|resolve|grateful)$/);
    }
  }
  for(const id of ['fish-first-1','fish-record-1','fish-record-2','fish-record-3'])assert.equal(angler[id][0],'joy');
  assert.deepEqual(['ending-28','ending-31','ending-33','ending-36'].map(k=>cast[k][0]),['sad','relief','sad','grateful']);
});
test('foley assets and every new mix are part of the deployment',()=>{
  const root=path.join(__dirname,'..'),manifest=require('../assets.json');
  for(const name of ['scene','fish']){
    for(const file of fs.readdirSync(path.join(root,'sfx',name)).filter(f=>f.endsWith('.mp3'))){
      const rel='sfx/'+name+'/'+file;
      assert.equal(manifest[rel],require('node:crypto').createHash('md5').update(fs.readFileSync(path.join(root,rel))).digest('hex').slice(0,12));
    }
  }
  const bundle=fs.readFileSync(path.join(root,'app_main.js'),'utf8');
  for(const file of ['scene-sound','fish-foley','voice'])assert.ok(bundle.includes(fs.readFileSync(path.join(root,'src',file+'.js'),'utf8').trim()),file);
  assert.ok(!bundle.includes('mp3?v=take1'));
});
