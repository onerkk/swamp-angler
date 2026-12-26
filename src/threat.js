/* ===== 搶魚的掠食者 =====
   鯊魚、鱷魚不是中魚當下擲骰子就來，是「拖太久」才被掙扎的水花引過來：
   1. 前面一段是安全時間，手腳快的人永遠不會遇到（海上至少 24 秒、湖裡至少 20 秒）。
   2. 過了之後每秒有一點機率被注意到；牠從三十公尺外開始靠近，背鰭看得到，也會先提醒。
   3. 靠近也要時間；趁這段時間把魚拉上來就沒事。輕鬆模式、驅趕劑、物品與人魚都不會引來。
   抄網、出水那一刻不再另外抽籤：只有牠已經追到旁邊，才會在出水的瞬間撲上來。 */
const THREAT={sea:{safe:24,rate:.045,from:32,rar:1,speed:2.1},lake:{safe:20,rate:.035,from:22,rar:1,speed:1.35}};
/* 這條魚會不會引來掠食者。fd：魚、o：{easy,repel,loc} */
function threatWants(fd,o){if(!fd||o.easy||o.repel||fd.item||fd.boss||fd.sp.special||/^(shark|gwhite)$/.test(fd.sp.id))return false;const c=THREAT[o.loc==='sea'?'sea':o.loc==='lake'?'lake':''];return!!c&&fd.sp.rar>=c.rar;}
/* 搏鬥 t 秒時，這一格（dt 秒）被注意到的機率。魚越大、天賦越低越容易 */
function threatChance(loc,t,dt,o={}){const c=THREAT[loc==='sea'?'sea':'lake'],safe=c.safe+(o.calm||0);if(t<safe)return 0;return dt*c.rate*(1+.5*Math.min(1,(t-safe)/40))*(o.big?1.4:1)*(1-.12*(o.rank||0));}
if(typeof module!=='undefined'&&module.exports)module.exports={THREAT,threatWants,threatChance};
