/* 《月潮》配音本。只收錄寫好的原句，不接受任意畫面、任務提示或存檔作為台詞。
   seconds 是可用秒數的上限。過場按鏡頭分配，閱讀畫面則讓演員自然唸完。
   如需調整唸法，把口語版本放在原字幕後面，保留原字幕供查表和回歸測試。 */
(function(){
  'use strict';
  const node=typeof module!=='undefined'&&module.exports&&typeof require==='function';
  const cast={霜汐:'mermaid',滄淵:'king',林秋月:'girl'};
  const byId=new Map(),byCaption=new Map();
  function key(s){return s.replace(/\s+/g,'');}
  function spoken(s){
    return s.replace(/^(霜汐|滄淵|林秋月)：/,'')
      .replace(/<br\s*\/?>/gi,'').replace(/（[^）]*）/g,'')
      .replace(/[「」『』\s]/g,'').replace(/——/g,'，').replace(/^……/,'')
      .replace(/：/g,'，').replace(/[，。]，/g,'，');
  }
  function add(id,role,seconds,caption,take){
    const text=spoken(take||caption);
    const line=Object.freeze({id,role,text,seconds:seconds||Math.ceil(text.length/3.4+.8)});
    byId.set(id,line);
    byCaption.set(key(caption),line);
  }

  // 序幕。第五句是封面上的題字，切換到老漁人的聲音。
  [
    [3.7,'三年前的冬天，湖邊的老漁人走了。'],
    [5.4,'他把碼頭留給了你——一座歪斜的木碼頭，和一間堆滿釣具的小屋。','他留給你一座歪斜的木碼頭，和一間堆滿釣具的小屋。'],
    [4.55,'整理小屋時，你在漁具箱底找到一本泡過水的手記。','你在漁具箱底，找到一本泡過水的手記。'],
    [3.9,'大半頁都被撕走了，封面上只剩一行字：','大半頁都被撕走了，封面只剩一行字。'],
    [3.65,'「給下一個守著這片湖的人。」'],
    [4.6,'湖面起霧了。你拿起他留下的釣竿，走上碼頭。']
  ].forEach(([sec,raw,take],i)=>add('intro-'+i,i===4?'old':'narrator',sec,raw,take));

  // 含尚未替秋月提燈的分支。以完整字幕索引，同一個鏡位可以有不同的台詞數。
  function cue(id,sec,raw,take){
    const speaker=raw.split('：',1)[0];
    add(id,cast[speaker]||'narrator',sec,raw,take);
  }
  cue('invite-0',4.8,'滿月的夜晚，月光灣的水面亮了起來。');
  cue('invite-1',3.2,'遠處的水面，輕輕動了一下。');
  cue('invite-2',4.6,'霜汐：「你替我們守住了這片湖。」');
  cue('invite-3',3,'霜汐：「跟我來。」');
  cue('invite-4',3.8,'霜汐：「這次，換我帶你看月光。」');
  cue('ending-0',4.2,'滄淵沉回深淵之前，停了下來。');
  cue('ending-1',4.6,'他認出了船頭那盞舊提燈。');
  cue('ending-2',4.4,'他一直以為，是人偷走了月潮。');
  cue('ending-3',4.8,'他口中的「月潮」，\n是他的女兒——霜汐。');
  cue('ending-4',4.2,'那一夜，月亮從雲後出來。');
  cue('ending-5',4.6,'海面湧起銀色的大潮，\n一路往河口推過去。');
  cue('ending-6',4.25,'河口的堤防，在浪裡一道一道裂開。');
  cue('ending-7',4.5,'四十年來關住的門，終於開了。');
  cue('ending-8',4.5,'月光順著河道流進湖裡。');
  cue('ending-9',4.4,'銀光流過倒木區，流過深水中央。');
  cue('ending-10',4.8,'沉在湖底四十年的月光，\n回來了。');
  cue('ending-11',4.4,'浮萍灣的水面上，站著一個提燈的女孩。');
  cue('ending-12',4.8,'她朝你點點頭，提著燈，\n往月光灣的方向走去。');
  cue('ending-13',4.4,'浮萍灣的水面上，站著一個白衣女孩。');
  cue('ending-14',4.6,'三十年來，她一直在這裡，\n等一盞燈。');
  cue('ending-15',4,'她轉過身，往月光灣的方向走去。');
  cue('ending-16',5,'霜汐：「四十年前，堤防關上的那晚，\n我回不去了。」');
  cue('ending-17',5.95,'霜汐：「老漁人第一個發現我。他只說，\n『我會想辦法讓妳回家。』」');
  cue('ending-18',6.4,'霜汐：「每個滿月，他都提燈來。後來他走不動了，\n就坐在碼頭上，把燈舉得高高的，讓我看得見。」','每個滿月，他都提燈來。後來走不動了，就在碼頭把燈舉得高高的。');
  cue('ending-19',5.4,'霜汐：「他說，他欠一個女孩一盞燈。」');
  cue('ending-20',4.2,'霜汐：「那個女孩叫林秋月，是他的女兒。」');
  cue('ending-21',5.4,'霜汐：「三十年前的颱風夜，是她的生日。\n他答應過，那天會早點回家。」','三十年前，颱風那晚是她生日。他答應過，會早點回家。');
  cue('ending-22',5.4,'霜汐：「可是那一夜，我被倒下的樹困住了。\n他冒著雨，划來救我……」','那晚我被倒下的樹困住了。他冒著雨，划來救我……');
  cue('ending-23',3,'三十年前。');
  cue('ending-24',5,'霜汐：「她提著燈，在浮萍灣等。」');
  cue('ending-25',5,'霜汐：「等不到爸爸，她就自己划了出去。」');
  cue('ending-26',5.4,'霜汐：「我聽見她的聲音，\n卻游不過那些倒木。」');
  cue('ending-27',2.2,'燈，熄了。');
  cue('ending-28',5.2,'霜汐：「我趕到的時候，\n只撈起了她的髮簪。」');
  cue('ending-29',4.8,'霜汐：「堤防關著，月潮進不來。\n困在湖裡的，不只我一個。」','堤防關著，月潮進不來。困在湖裡的，不只我。');
  cue('ending-30',4.35,'林秋月：「……幫我跟爸爸說，\n我不怪他。」');
  cue('ending-31',3.4,'霜汐：「……爸爸。」');
  cue('ending-32',4.8,'霜汐：「對不起。我只是想看看人類的燈。」');
  cue('ending-33',5,'滄淵：「是我不好。四十年，\n我把整片海都翻了過來……」');
  cue('ending-34',5,'滄淵：「卻沒想過，妳只是在等一盞燈，\n帶妳回家。」');
  cue('ending-35',5,'霜汐：「謝謝你，替他把路走完。」');
  cue('ending-36',4.2,'滄淵：「人類……謝謝你。」');
  cue('ending-37',3.6,'她們回頭看了你一眼。');
  cue('ending-38',4.3,'月潮帶著霜汐和林秋月，回到了大海。');
  cue('ending-39',4.4,'天快亮的時候，你划回了碼頭。');
  cue('ending-40',5.4,'碼頭盡頭，老漁人的舊椅子還在。\n椅邊靠著他的竹竿。');
  cue('ending-41',3.6,'你把燈，放在椅子旁邊。');
  cue('ending-42',3.8,'椅子上，多了一支舊髮簪——是林秋月的。');
  cue('ending-43',4.2,'陽光照上了碼頭。');
  cue('ending-44',4.2,'晨光裡，碼頭盡頭站著兩個人——\n老漁人，和林秋月。','晨光裡，老漁人和林秋月，站在碼頭盡頭。');
  cue('ending-45',4.6,'林秋月：「爸，我們回家了。」');
  cue('ending-46',3.8,'月潮回來了。');

  // 手寫鏡頭，正文逐字出現約 17 秒，接著換成釣者的筆跡。
  add('letter-old','old',16.7,'孩子，月潮回來了。我沒能帶秋月回家，所以想讓另一個孩子回家。對不起，也謝謝你。湖就交給你了。記得，湖會告訴你很多事，只要你願意等。');
  add('letter-player','player',5,'月潮回來了。換我守著這片湖。');

  // 湖上的交談。旁白用括號補充的身份不會跟著唸出來。
  [
    '「你的燈……好溫暖。」','「我叫霜汐。你呢？」','「謝謝你，沒有傷害我。」',
    '「月亮圓的時候，我會再來。」','「人類的手，原來是暖的。」',
    '「別告訴別人你看過我，好嗎？」','「湖底很安靜……但有點寂寞。」'
  ].forEach((raw,i)=>add('mer-'+i,'mermaid',3.2,raw,({
    0:'你這盞燈……好溫暖。',5:'別告訴別人你看過我，好不好？'
  })[i]));
  [
    '……燈。','是爸爸的燈。','我等了好久……好久。','謝謝你，把燈提到這裡來。','替我跟他說——我要回家了。'
  ].forEach((raw,i)=>add('lantern-'+i,'girl',3.2,raw));
  [
    '我回來看看你。海很好，爸爸（滄淵）也很好。',
    '林秋月說，她在海的那一邊，也看得見碼頭的燈。',
    '今晚的月潮，是為你亮的。',
    '老漁人的椅子……你一直替他擦得很乾淨呢。',
    '林秋月最近常常坐在浮萍灣，望著碼頭的方向。',
    '謝謝你，把那盞燈帶給她（林秋月）。',
    '河口的門外面就是海。我已經四十年沒聞過海的味道了。',
    '如果你在海上遇見很大很大的影子……別怕他。',
    '他（滄淵）其實不兇。他只是一直在找人。',
    '颱風那年倒下的樹，到現在還橫在湖裡。',
    '他（老漁人）說過，總有一天會有人把手記找齊。',
    '浮萍灣那邊……夜裡別划太近。',
    '……你也是來看燈的嗎？',
    '這座湖，以前每個滿月都會有一盞燈。',
    '你身上，有老漁人手記的味道。'
  ].forEach((raw,i)=>add('bay-'+i,'mermaid',4.8,raw,
    i===6?'門外就是海。四十年沒聞過海的味道了。':null));

  // 「人魚之約」只說送禮的心情，獎勵、數值及操作留在畫面上。
  [
    '月光灣……只告訴你。',
    '我還記得你。這是我在水底找到的餌。',
    '這支釣竿送你。你看，竿子上還刻著字呢。',
    '閉上眼睛。我唱一小段給你聽。',
    '你看，連螢火蟲也來聽我唱歌了。',
    '接好囉！像不像一把小星星？',
    '潮水會告訴你，傳說在哪裡呼吸。',
    '魚市的人會知道，這是被人魚祝福過的魚。',
    '這只箱子，在那艘沉船裡躺了好久。',
    '把手給我。這次，我想再唱久一點。',
    '這些給你，滿月的晚上用。',
    '爸爸要我把這個交給你。',
    '仔細聽。海的那一頭，也在回應我呢。',
    '這樣，湖裡的大家都知道你來了。',
    '謝謝你，一直守著這片湖。'
  ].forEach((raw,i)=>add('gift-'+(i+1),'mermaid',0,raw));
  add('gift-again','mermaid',3.6,'路過這裡，來看看你。');

  function chapters(rows){
    for(const ch of rows){
      const intro=ch.intro.split('\n')[0];
      const line=(ch.id==='e4'||ch.id==='e5'||ch.id==='lantern')?intro.match(/「([^」]+)」/)?.[1]:null;
      add('chapter-'+ch.id,line?'mermaid':'narrator',0,intro,line);
      const page=ch.page.slice(ch.page.indexOf('\n')+1);
      const voice=ch.id==='c7'?'narrator':ch.id==='e1'?'mermaid':ch.id.startsWith('e')?'player':'old';
      const quote=ch.id==='e1'?page.match(/『([^』]+)——霜汐』/)?.[1]:null;
      add('page-'+ch.id,voice,0,page,quote);
    }
  }
  function books(bosses,moons,book){
    bosses.forEach(b=>add('boss-'+b.id,'old',0,b.page));
    moons.forEach((ch,i)=>add('moon-'+i,'mermaid',0,ch.b));
    book.forEach((ch,i)=>add('book-'+i,'narrator',0,ch[1]));
  }

  // 配音工具與測試直接讀遊戲原稿的字串常值，不執行 DOM、遊戲或網路程式。
  if(node){
    function rows(file,name){
      const source=require('node:fs').readFileSync(require.resolve('./'+file+'.js'),'utf8');
      const at=source.indexOf('const '+name+'=[');
      if(at<0)throw Error('Missing dialogue source '+name);
      return source.slice(at,source.indexOf('];',at));
    }
    const props=(src,re)=>Array.from(src.matchAll(re),m=>m.slice(1).map(x=>x.replace(/\\n/g,'\n')));
    const bosses=props(rows('o','BOSS'),/\{id:'([^']+)'[^]*?\bpage:'([^']+)'/g).map(([id,page])=>({id,page}));
    const moons=props(rows('p','MOON_STORY'),/\bb:'([^']+)'/g).map(([b])=>({b}));
    const book=props(rows('z','STORY_BOOK'),/\['([^']+)','([^']+)'\]/g);
    const story=props(rows('v','CH'),/\{id:'([^']+)'[^]*?\bintro:'([^']+)'[^]*?\bpage:'([^']+)'/g);
    books(bosses,moons,book);
    chapters(story.map(([id,intro,page])=>({id,intro,page})));
  }else{
    // 在 z.js 後、d.js 前裝載。測試或精簡頁面可以只載入過場字幕。
    books(typeof BOSS==='undefined'?[]:BOSS,
          typeof MOON_STORY==='undefined'?[]:MOON_STORY,
          typeof STORY_BOOK==='undefined'?[]:STORY_BOOK);
  }
  const api=Object.freeze({
    get:id=>byId.get(id)||null,
    lookup:caption=>typeof caption==='string'?byCaption.get(key(caption))||null:null,
    get all(){return Array.from(byId.values());},
    chapters
  });
  if(node)module.exports=api;
  if(typeof window!=='undefined')window.VoiceScript=api;
})();
