/* 收魚時的即興短句。使用漁獲卡已判定的結果，避免在圖鑑更新後重猜紀錄。
   每一行只對應一段錄音。修改既有台詞時請一併重製對應的音檔。 */
(function(){
  'use strict';
  const script={
    first:['釣到了！我的第一尾！'],
    king:['滄淵，原來你真的在這裡。','海裡的王，終於見到你了。'],
    boss:['好傢伙，這回我贏了！','總算把你請上來了！'],
    quest:['好，任務搞定！','太好了，這下能交差了。'],
    story:['手記上又能記一筆了。','對了，跟著手記走就對了。'],
    record:['哇，比上次那尾還重！','這重量，破紀錄了！','有了！新紀錄！'],
    variant:['咦？這顏色可少見了！','看這身顏色，真漂亮！'],
    fresh:['欸，這種我第一次釣到！','這下圖鑑又多了一筆。','新面孔耶！讓我瞧瞧。'],
    protected:['拍張照，就讓你回去。','輕一點，別傷到牠。'],
    fantasy:['這可不是在做夢吧？','傳說居然是真的！'],
    rare:['今天手氣真好！','這可不常見啊！','哇，居然讓我碰上了！'],
    bluegill:['哈，小太陽來了！'],
    tilapia:['是吳郭魚，老朋友啦！'],
    prawn:['好長的蝦鬚啊！'],
    lobster:['龍蝦！這下可有得瞧了！'],
    shark:['好傢伙，看這一口牙！'],
    tuna:['鮪魚耶！今天沒白跑。'],
    marlin:['這把劍可真威風！'],
    puffer:['小河豚，別生氣啦。'],
    ice:['總算把你拉出冰洞了！'],
    streak:['又一尾！手感來了！'],
    hook:['這一竿，時機剛剛好！'],
    runs:['好會衝啊，差點讓你跑了！'],
    long:['呼，手都快痠了。'],
    metre:['哇，超過一公尺了！'],
    catch:['有啦！上來了！','漂亮，穩穩收下。','好，釣到了！','嘿，讓我看看你。','來，別亂動啊。','這一竿，值得！'],
    release:['好啦，回去吧。','下次再見啦！','慢慢游，不急。','走吧，自由了！']
  };
  const groups={};
  const lines=[];
  for(const [group,phrases] of Object.entries(script)){
    groups[group]=phrases.map((text,i)=>Object.freeze({id:'fish-'+group+'-'+(i+1),role:'player',text,seconds:3.4}));
    lines.push(...groups[group]);
  }
  Object.freeze(lines);
  const species=new Map([
    ['bluegill','bluegill'],['tilapia','tilapia'],['prawn','prawn'],['lobster','lobster'],['puffer','puffer'],
    ['shark','shark'],['gwhite','shark'],['tuna','tuna'],['bigeye','tuna'],['yellowfin','tuna'],
    ['marlin','marlin'],['sail','marlin'],['swordfish','marlin']
  ]);
  const eligible=fd=>fd?.sp?.id&&!fd.item&&fd.sp.id!=='item'&&fd.sp.id!=='mermaid'&&fd.sp.special!=='mermaid';
  const king=sp=>sp.id==='seaking'||sp.special==='king';
  function create(random=Math.random){
    // 兩段各自記憶。連續放生不能讓上一尾的收魚台詞提早再出現。
    const caught=[],released=[];
    let rest=false;
    function draw(names,history,limit){
      const available=names.flatMap(name=>groups[name]).filter(line=>!history.includes(line));
      if(!available.length)return null;
      const chosen=available[Math.floor(random()*available.length)]||available[0];
      history.push(chosen);
      if(history.length>limit)history.shift();
      return chosen;
    }
    function pick(fd,ctx={}){
      if(!eligible(fd))return null;
      const sp=fd.sp;
      const say=name=>draw([name],caught,5);
      // 海王是有台詞的角色。不能說要秤重、賣掉或請他上船。
      if(king(sp))return say('king')||say('fantasy')||say('rare');
      const highlights=[];
      if(ctx.total===1)highlights.push('first');
      if(fd.boss)highlights.push('boss');
      if(ctx.quest)highlights.push('quest');
      if(ctx.isRec)highlights.push('record');
      if(ctx.variant||fd.vr)highlights.push('variant');
      if(ctx.story)highlights.push('story');
      if(ctx.isNew)highlights.push('fresh');
      if(sp.noSell)highlights.push('protected');
      if(sp.rar===5)highlights.push('fantasy');
      for(const group of highlights){
        const line=say(group);
        if(line)return line;
      }
      const detail=species.get(sp.id);
      if(detail){
        const line=say(detail);
        if(line)return line;
      }
      const cues=[];
      if(sp.rar>=1)cues.push('rare');
      if(ctx.loc==='ice')cues.push('ice');
      if(ctx.combo>=3)cues.push('streak');
      if(ctx.perfect)cues.push('hook');
      if(ctx.runs>=3)cues.push('runs');
      if(ctx.ft>=30)cues.push('long');
      if(Number.isFinite(fd.L)&&fd.L>1)cues.push('metre');
      // 六句一般反應比記憶多一句。任何合法漁獲都能找到一句未重複的。
      return draw(cues,caught,5)||say('catch');
    }
    function release(fd){
      if(!eligible(fd)||king(fd.sp))return null;
      if(rest){rest=false;return null;}
      rest=true;
      return draw(['release'],released,3);
    }
    return {pick,release};
  }
  const api=Object.freeze({lines,create,...create()});
  if(typeof window!=='undefined')window.CatchVoice=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})();
