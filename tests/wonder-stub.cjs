/* 測試用：沒有秘境時的中性介面（開闊水域、不擋船、不改落點） */
module.exports=W=>({
  WON:{keepWet:(from,p)=>p,navigable:()=>false,pushHull:()=>({hit:0,turn:0}),near:()=>null,at:()=>false,siteAt:()=>null,shade:()=>1,reach:()=>1},
  XPL:{autopilot:()=>null,touring:()=>false,busy:()=>false,openAtlas(){}},
  boatChart:{},shoreLimit:(x,z)=>W&&W.shoreR?W.shoreR(Math.atan2(x,-z)):1e6
});
