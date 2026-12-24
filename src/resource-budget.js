/* Bound decoded source images before they become GPU textures. Keep HDR/data textures intact. */
function deviceResourcePolicy(agent='',mode='auto',recovery=false){const mobile=/iPhone|iPad|iPod|Android/i.test(agent);return{mobile,recovery,textureEdge:recovery?512:mobile&&mode!=='high'?1024:2048,panoramaEdge:recovery?2048:mobile&&mode!=='high'?4096:8192,anisotropy:mobile?4:16};}
function budgetImageSize(width,height,policy){const edge=width/Math.max(1,height)>4?policy.panoramaEdge:policy.textureEdge,k=Math.min(1,edge/Math.max(width,height));return{width:Math.max(1,Math.round(width*k)),height:Math.max(1,Math.round(height*k))};}
function createImageBudget(policy,makeCanvas=()=>document.createElement('canvas')){
 const cache=new WeakMap(),stats={images:0,resized:0,sourcePixels:0,retainedPixels:0,failures:0,policy};
 function resize(image){if(!image)return image;if(cache.has(image))return cache.get(image);if(!image.width||!image.height||image.data)return image;const size=budgetImageSize(image.width,image.height,policy);stats.images++;stats.sourcePixels+=image.width*image.height;let out=image;
  if(size.width!==image.width||size.height!==image.height){let cv;try{cv=makeCanvas();cv.width=size.width;cv.height=size.height;const ctx=cv.getContext('2d',{alpha:true});if(!ctx)throw Error('image resize unavailable');ctx.drawImage(image,0,0,size.width,size.height);out=cv;stats.resized++;}catch(_){stats.failures++;if(cv){cv.width=cv.height=1;}}}
  stats.retainedPixels+=out.width*out.height;cache.set(image,out);return out;
 }
 return{resize,stats};
}
function installImageBudget(T,budget){for(const name of['ImageLoader','ImageBitmapLoader']){if(!T[name])continue;const original=T[name].prototype.load;T[name].prototype.load=function(url,loaded,progress,failed){return original.call(this,url,image=>{const result=budget.resize(image);try{result.__assetURL=String(url).split('/').pop().slice(0,160);}catch(_){}try{if(loaded)loaded(result);}finally{if(result!==image&&typeof image.close==='function')image.close();}},progress,failed);};}}
function createTextureVariants(T,loader){const textures=new Map(),sources=new Map();return function(file,rx=1,ry=1,rotation=0){const key=[file,rx,ry,rotation].join('|');if(textures.has(key))return textures.get(key);let source=sources.get(file);if(!source){source={variants:[],ready:false};sources.set(file,source);source.texture=loader.load(file,loaded=>{source.ready=true;source.texture=loaded;for(const t of source.variants){t.image=loaded.image;t.needsUpdate=true;}});}const t=source.texture.clone();source.variants.push(t);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);t.rotation=rotation;t.anisotropy=4;textures.set(key,t);return t;};}
if(typeof module!=='undefined'&&module.exports)module.exports={deviceResourcePolicy,budgetImageSize,createImageBudget,installImageBudget,createTextureVariants};

// 下載的先後與重試由 asset-net 負責。這裡處理「檔案到了，解壓縮或解析卻失敗」（背景執行緒被系統收掉、記憶體一時不足）：
// 每一個模型都會重來，一次意外不會變成整場缺一艘船。放在遠近細節（LOD）外層之前安裝。
function installSceneRecovery(T,host=window){
 const proto=T.GLTFLoader?.prototype;
 if(!proto||proto.__sceneRecovery)return;
 const load=proto.load,delays=[600,2500,9000];
 proto.__sceneRecovery=true;
 proto.load=function(url,done,progress,failed){
   if(typeof done!=='function')return load.call(this,url,done,progress,failed);
   const loader=this;
   let handed=false,attempt=0,current=0;
   function request(){
     const run=current=++attempt;
     function fail(error){
       // 交出去之後才發生的錯誤屬於使用端，不能重複安裝同一個模型
       if(handed||run!==current)return;
       current=0;
       const gone=error?.status>=400&&error.status<500;
       if(gone||attempt>delays.length){
         handed=true;
         if(failed)failed(error);else console.warn('Scene model unavailable',url,error);
         return;
       }
       if(attempt>1)host.__NET?.forget(url);          // 連續兩次解不開：可能是存著的檔案壞了，重新下載
       host.setTimeout(request,delays[attempt-1]);
     }
     return load.call(loader,url,g=>{
       if(handed||run!==current)return;
       if(!g?.scene?.getObjectByProperty('isMesh',true)&&attempt<=delays.length){
         fail(new Error('Model has no mesh: '+url));return;
       }
       handed=true;
       try{done(g);}catch(error){console.error('模型安裝失敗',url,error);if(failed)failed(error);}
     },progress,fail);
   }
   return request();
 };
}
if(typeof module!=='undefined'&&module.exports)module.exports.installSceneRecovery=installSceneRecovery;
