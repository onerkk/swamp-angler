/* ===== 眼前看得到什麼 =====
   會「自己跳出來」的提示和美景，都先問這裡再決定要不要出現：
   人在哪（洞裡、村裡、屋裡、水下、正在說話、面板開著）、頭頂有沒有天空、那個方向是不是被山壁擋住、東西在不在畫面裡。
   以前每個提示各自計時、只看時段和天氣，所以人在溶洞裡也會叫你拍流星。 */
const SENSE_TOP={cave:70,karst:90,grotto:50,arch:45,basalt:30,berg:45,atoll:3,fjord:600,volcano:260};   // 各處岩壁大約多高（公尺）
/* 從 (x,z) 往方位 az、仰角 el 看出去有沒有被岩壁擋住。sd＝離岸距離（負的在岩石裡，最多記到 -8） */
function senseClear(sd,topAt,x,z,y,az,el,far=300){
  const sx=-Math.sin(az),sz=-Math.cos(az),t=Math.tan(el);
  for(let d=3;d<far;d+=Math.max(2.5,d*.07)){const px=x+sx*d,pz=z+sz*d,s=sd(px,pz);if(s>-.6)continue;const top=topAt(px,pz),h=s<=-7.4?top:Math.min(top,-s*2.5+3);if(y+t*d<h)return false;}
  return true;
}
function createSense(W,c){
  const G=c.G,T=THREE,B=document.body.classList,p=new T.Vector3(),q=new T.Vector3(),eye=new T.Vector3(),$=id=>document.getElementById(id);
  const UI=['talking','merDialogue','merDeparture','sheetOn','cine','diving','underwater','athome','tideDig','catching','furnOn','wxQuiet'],BOX=['storyBox','goal','talBox','grillUI','shopUI','tourDlg','endBox','moonBox','wxAtlas','hallUI','dive'];
  const open=e=>!!e&&!e.hidden&&!e.classList.contains('hidden')&&(!e.getClientRects||e.getClientRects().length>0);   // 有的面板是靠樣式藏起來的，要看它是不是真的畫在畫面上
  const busy=()=>UI.some(k=>B.contains(k))||BOX.some(k=>open($(k)))||$('fade')?.classList.contains('on')||false;
  /* 離開了看得到湖面的地方：洞裡另外算（看 sky） */
  const away=()=>G.state==='home'||G.state==='travel'||G.state==='intro'||!!W.townPose||!!c.tide?.()||!!c.under?.();
  const won=()=>window.__WON;
  const sky=()=>{const w=won();if(!w)return 1;W.camera.getWorldPosition(eye);return Math.min(w.openSky(G.base.x,G.base.z),w.openSky(eye.x,eye.z));};
  const clear=(az,el,far)=>{const w=won();if(!w)return true;W.camera.getWorldPosition(eye);return senseClear((x,z)=>w.sd(x,z),(x,z)=>SENSE_TOP[w.siteAt(x,z)?.w.id]??40,eye.x,eye.z,eye.y,az,el,far);};
  const heading=()=>{W.camera.getWorldDirection(p);return Math.atan2(-p.x,-p.z);};
  /* 頭頂露天、那個方向也沒被擋住 */
  const sees=(az,el)=>sky()>.55&&clear(az,el);
  /* 東西在不在畫面裡；不在的話往哪邊轉。pad＝容許超出邊框的比例 */
  function frame(at,pad=.04){
    q.copy(at);W.camera.updateMatrixWorld();p.copy(q).applyMatrix4(W.camera.matrixWorldInverse);const front=p.z<0,x=p.x,y=p.y,z=-p.z;p.applyMatrix4(W.camera.projectionMatrix);
    const ok=front&&Math.abs(p.x)<1+pad&&Math.abs(p.y)<1+pad;let turn='';
    if(!ok){if(!front||Math.abs(p.x)>=1+pad)turn=(front?p.x:x)>0?'右':'左';else turn=p.y>0?'上':'下';}
    void y;void z;return{ok,turn};
  }
  /* 指著方向的東西（天空、彩虹、太陽）：換成很遠的一點 */
  const far=(az,el,r=900)=>{W.camera.getWorldPosition(eye);return new T.Vector3(eye.x-Math.sin(az)*Math.cos(el)*r,eye.y+Math.sin(el)*r,eye.z-Math.cos(az)*Math.cos(el)*r);};
  /* 站著或坐著釣魚、沒在忙別的事：這時候才適合跳提示 */
  const fishing=()=>/^(idle|wait|lure|cast)$/.test(G.state)&&!G.voyaging&&!away()&&!busy();
  const quiet=()=>/^(idle|wait)$/.test(G.state)&&!away()&&!busy()&&!window.__GUIDE?.active();
  /* 一次性的說明：條件對了才出現，等太久就算了。need：sky 看得到天空、water 正在釣魚、quiet 沒在忙（在水邊）、free 沒有畫面或對話擋著（哪裡都可以） */
  const wait=[];let clock=0;
  const free=()=>!busy()&&!G.merShow&&!G.cinePan&&G.state!=='catch';                       // 沒有在看魚獲、劇情、對話或面板（村裡也算）
  const TEST={sky:()=>sky()>.7,water:fishing,quiet,free};
  const fits=need=>need.every(k=>TEST[k]());
  function tip(text,cls,ms,need=['quiet'],ttl=0){if(fits(need)){c.toast(text,cls,ms);return true;}if(ttl)wait.push({text,cls,ms,need,ttl});return false;}
  function update(dt){if((clock-=dt)>0)return;clock=.4;for(let i=wait.length-1;i>=0;i--){const w=wait[i];if(fits(w.need)){wait.splice(i,1);c.toast(w.text,w.cls,w.ms);return;}if((w.ttl-=.4)<=0)wait.splice(i,1);}}
  return{busy,away,sky,clear,sees,frame,far,heading,fishing,quiet,fits,tip,update};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createSense,senseClear,SENSE_TOP};
