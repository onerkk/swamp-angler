const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const lines=require('../src/voice-script.js');
const source=name=>fs.readFileSync(require.resolve('../src/'+name+'.js'),'utf8');
const rawTable=(file,constant)=>{
  const js=source(file),at=js.indexOf('const '+constant+'=[');
  assert.notEqual(at,-1);
  return js.slice(at,js.indexOf('];',at)+2);
};
const table=(file,constant)=>vm.runInNewContext(rawTable(file,constant)+constant);
const clean=x=>JSON.parse(JSON.stringify(x));

test('the offline recording script and the live chapter, book, boss and moon texts agree',()=>{
  const ctx=vm.createContext({window:{}});
  const globals=[['o','BOSS'],['p','MOON_STORY'],['z','STORY_BOOK']].map(([file,k])=>rawTable(file,k)).join('\n');
  vm.runInContext(globals+'\n'+source('voice-script'),ctx);
  const api=ctx.window.VoiceScript;
  const story=table('v','CH');
  api.chapters(story);
  api.chapters(story); // Loading a second save must not append another script.
  assert.deepEqual(clean(api.all),lines.all);
  const checks=[['boss',14],['chapter',25],['page',25],['book',10],['moon',8],['gift',16]];
  for(const [prefix,count] of checks)
    assert.equal(lines.all.filter(e=>e.id.startsWith(prefix+'-')).length,count,prefix);
  assert.match(lines.get('page-lantern').text,/爸爸不怪妳/);
  assert.match(lines.get('page-c5').text,/船塢/);
  assert.match(lines.get('boss-oldblue').text,/竹竿/);
  assert.match(lines.get('book-9').text,/換我守著這片湖/);
  assert.match(lines.get('moon-7').text,/月神之竿/);
  assert.equal(lines.get('letter-player').role,'player');
  assert.equal(lines.get('letter-old').role,'old');
});

test('each cutscene line has the right speaker, time window and raw subtitle including both lantern branches',()=>{
  const opening=table('v','OPEN'),lengths=table('v','duration');
  assert.equal(opening.length,6);
  for(const [index,line] of opening.entries()){
    const row=lines.lookup(line.replace(/，/g,'，\n'));
    assert.equal(row.id,'intro-'+index);
    assert.equal(row.role,index===4?'old':'narrator');
    assert.ok(row.seconds<=lengths[index]);
  }
  const shots=source('z').split(/\n\s*\{d:([.\d]+),hour:/);
  const seen=new Set();
  for(let i=1;i<shots.length;i+=2){
    const time=+shots[i];
    const cues=shots[i+1].matchAll(/\[([.\d]+),'([^']+)','[^']*',([.\d]+)\]/g);
    for(const [,start,raw,duration] of cues){
      const line=raw.replaceAll('\\n','\n'), row=lines.lookup(line);
      assert.ok(row,line);
      assert.equal(lines.lookup(line.replaceAll('\n','')),row);
      assert.ok(+start+row.seconds<=time-.175,row.id);
      assert.ok(row.seconds<=+duration,row.id);
      assert.equal(row.role,({'霜汐':'mermaid','滄淵':'king','林秋月':'girl'})[line.split('：')[0]]||'narrator');
      seen.add(row.id);
    }
  }
  for(const line of lines.all.filter(o=>/^(ending|invite)-/.test(o.id)))assert.ok(seen.has(line.id),line.id);
  assert.equal(seen.size,52);
});

test('boat, lantern and bay interactions resolve only authored lines and exclude UI instructions',()=>{
  for(const [i,[s]] of table('d','MER_LINES').entries()){
    assert.equal(lines.lookup(s).id,'mer-'+i);
    assert.equal(lines.lookup(s).role,'mermaid');
  }
  for(const [i,s] of table('x','LINES').entries()){
    assert.equal(lines.lookup(s).id,'lantern-'+i);
    assert.equal(lines.lookup(s).role,'girl');
  }
  const bay=source('p'), talk=bay.slice(bay.indexOf('function sayLines()'),bay.indexOf('function updSay('));
  const words=Array.from(talk.matchAll(/'([^']*[\u3400-\u9fff][^']*)'/g),m=>m[1]);
  assert.equal(words.length,15);
  for(const text of words)assert.equal(lines.lookup(text)?.role,'mermaid',text);
  for(const input of [undefined,[],null,{},'','__proto__','任意訊息','獲得：🍀','前往木碼頭'])assert.equal(lines.lookup(input),null);
  for(const line of lines.all){
    assert.match(line.id,/^[a-z0-9-]+$/);
    assert.equal(lines.get(line.id),line);
    assert.ok(line.text&&line.seconds>0&&Number.isFinite(line.seconds));
    assert.doesNotMatch(line.text,/[<>「」『』（）\n]|提示：|操作|解鎖|獲得經驗|獲得金幣/);
    assert.ok(line.text.replace(/[^\u3400-\u9fff]/g,'').length<=Math.ceil(line.seconds*4.6),line.id);
  }
});
