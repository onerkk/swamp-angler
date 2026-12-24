/* 僅重新驗證遊戲首頁。主程式由啟動器核對版本，素材沿用 HTTP 快取。
   同網域可能還有其他應用，不清除 Cache Storage 或玩家資料。 */
const VER='swamp-20261224172330';
self.addEventListener('install',e=>{ self.skipWaiting(); });
self.addEventListener('activate',e=>{e.waitUntil(self.clients.claim());});
self.addEventListener('fetch',e=>{
  if(e.request.mode!=='navigate'||e.request.method!=='GET')return;
  const path=new URL(e.request.url).pathname,root=new URL(self.registration.scope).pathname;
  if(path!==root&&path!==root+'index.html')return;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).catch(()=>new Response(
    '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><body style="background:#0a1f2e;color:#e8eef2;font-family:sans-serif;text-align:center;padding-top:30vh"><h2>濕地垂釣</h2><p>目前沒有網路連線，請在連線後重試。</p><button style="font-size:18px;padding:12px 24px" onclick="location.reload()">重新載入</button>',
    {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
  )));
});
