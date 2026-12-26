# 進度紀錄（每段做完就更新；新回覆先讀這裡接續，不重新調查）

## 已上線
- **遠古巨獸（2026-12-27）**：`src/ancients.js`。滄龍從船底游過、撞起鯨魚一起衝出水面；蛇頸龍在晨昏或霧裡伸出長脖子看人（湖上也會）；翼龍群貼水叼魚；魚龍群躍出水面。
  - 抽籤：每次一般美景空檔抽一次，剛出現過休息 9 分鐘，機率 10 % 起、每次沒中加 3.5 %，平均約一刻鐘一次。紀錄 `save.anc`。劇情可用 `window.__ANC.summon(id)` 指定出場。
  - 模型：`tools/creatures`（Blender `pip install bpy`）→ `node pack.mjs`。來源是 Objaverse 索引裡的 CC-BY 模型（作者見 CREDITS）；來路不明、名稱像從別的遊戲拆出來的一律不用。
  - 教訓：three 的環境貼圖片段把 `r0 r1 v0…` 定義成數字，自訂著色器變數不能用這些名字；倒影是另一張小圖，粒子大小要照那張圖算（`onBeforeRender`），否則水面映出一片片大圓盤；脖子豎著時左右轉要繞世界垂直軸（`face()`）。
  - 聲音 `tools/sound/creatures.py`：真實動物錄音降速疊合；手機喇叭放不出低音，要補中頻泛音（`phone()`）。
- **赤焰火山對照 USGS 實拍重做（2026-12-27）**：以前是貼花崗岩掃描的圓錐，水氣是白色圓片。
  - 地形 `tools/wonders/geo.c` 的 `volc()`：緩坡熔岩台地、5～16 公尺碎屑崖（崩塌灣、岩柱、熔岩管洞口、海拱、落石）、火山渣錐與寄生渣丘。重建：`volcano.py`（網格＋光照＋航行圖＋熔岩瀑布路線）→ `place.py volcano` → `pack.mjs volcano` → `chart.py` → `check.py volcano`。不走 `tools/cliffs/clad.py`。
  - 岩面與熔岩貼圖取自 USGS 公有領域照片：`tools/wonders/basalt_tex.py`（`quilt.py` 的 `tile()` 只在邊上接合，看不出拼貼）。
  - `src/lava.js`：熔岩瀑布貼著岩面流，花紋用「流到這裡幾秒」捲動，所以愈往下愈快；`sparks()` 是碰到海水炸開的火星。
  - `src/plume.js`＋`tools/fx/puff`：有厚度的水氣（六個方向受光），由遠到近排序。之後任何煙、霧、水花都用它，不要再用圓片。
  - 測試用自由鏡頭：work/fc.py 覆寫 camera.updateMatrixWorld。
- **海、彩虹、寶物、帽子、文字圖示、霧、洞口外皮、解析度（2026-12-26 深夜，回應「破圖、海流太快、彩虹錯誤、不真實」）**
  - 海面全換：`src/ocean.js`。漣漪是每幀畫一張 256² 的斜率圖（96 道波、真實頻散關係）；反射的天空先烘成低解析度地圖再模糊取樣；太陽碎光、岸邊湧浪泡沫、白浪、淺灘、霧都在同一支著色器，貼圖 16 → 11 張。
  - **「海流太快」的根因**：浪的座標跟著慢慢轉的風向一起旋轉（`windAng`），離原點愈遠滑得愈快，一公里外每秒橫移約 10 公尺。現在每道波的方向固定，風只改大小。教訓：任何「世界座標 × 會變的角度」都會在遠處變成高速滑動。
  - 彩虹：`src/rainbow.js` 依太陽位置算（主虹 42.3°、副虹 50.5°、順序相反、中間較暗），只有太陽高度 1.2～36° 且剛下過雨才出現，雨幕只在雲那一側。中午不會有彩虹。
  - 寶物：每件有自己的拿法（`HOLD_ITEM`），卡片改寫稀有度；帽子放大並往前 26 公釐，頭皮不再露出來（`fitHat`）。
  - 文字裡的小圖示：手機系統的彩色表情換成內建單色字型 `fonts/icons.woff2`（Noto Emoji 子集，`tools/fonts/icons.py`）。新增圖示字元要重跑，否則會退回系統彩色。
  - 溶洞從外面看用三塊合成外皮（`tools/wonders/outside.py` → `cave_out.json`）；岩面、樹、棕櫚改成視錐裁切。
  - 解析度浮動：畫面吃力時 78～100 % 之間調整，效果不拔掉；設定可鎖定最高解析度。
  - 教訓：手機顯示晶片每支著色器最多 16 張貼圖，超過整片水面不畫（黑湖就是這樣來的）；`check-phone-gpu.py` 每次改水都要跑。
- **小屋屋內重建、輕快配樂、村民不再浮空、標本館休息區（2026-12-26 晚上）**：使用者影片回報「庭園的人浮空、小屋裡外不搭、音樂太哀傷」。
  - 屋內：`tools/house`（README 有步驟）產生六○、七○年代台灣老家；`src/oldhouse.js` 接手小屋場景——`HOUSE_MODELS` 把舊家具檔名換成新的，`adopt()` 收掉舊木屋的牆地頂、`settle()`/`arrange()`/`mounts()` 處理擺設。原本的互動、升級、烤魚、水族箱程式都沒動。
  - 光：六組（天光、陽光反彈、吊燈、灶火、魚缸、壁燈）各自烘好，`weights()` 依時辰與開關燈混合；家具依位置從光探針取光寫進頂點。搬動東西之後要重新 `light()`。
  - 魚缸：`src/tank-garden.js`。陸生植物（蕁麻、蕨、草）收掉，淡水種苦草、皇冠草、紅宮廷、牛毛氈、水榕；海水缸是活石礁、五種珊瑚、海葵、海扇、千手。
  - 使用者的存檔是「兩座最大魚缸並排」：後牆整面被佔滿，壁燈和畫會泡在水裡 → `arrange()` 依魚缸外框讓位。改擺設時一定要用 `home3.py 9` 這種滿級狀態看一次，不能只看初始狀態。
  - 教訓：新的房子（牆、桌上茶具、光束、浮塵）會擋住手指的射線，「點壁爐烤魚」就沒反應。背景物件一律 `mute()`（raycast 設成空的），鏤空家具加看不見的外框。
  - 教訓：烘焙時別把「會收起來的東西」算進影子裡（大幅山水的鬼影）。
  - 配樂：`src/bgm.js`＋`tools/music`（六首原創，CC0 實錄樂器）。以前小屋的合成琶音和標本館的 `end_piano.mp3` 會同時響；現在全部由 `bgmPlace()` 一處決定，一次只有一首，劇情、山洞、雷雨時讓開。設定裡有開關與音量。
  - 教訓：口琴、木笛的取樣開頭 40～180 毫秒才出聲，不切掉旋律會整個拖拍（`band.py` 的 `prompt()`）。
  - 村民：小潮蹲著時整個人要往下放（`drop`），福伯坐著的腳用兩段式 IK 踩到地面（`stepDown`）；`src/contact.js` 給人、狗、雞、凳子、盆栽腳邊的接觸陰影。量腳的方法：骨架皮膚最低點減正下方地面。
  - 進門：`OLDHOUSE.missing()`＋`arrival.hold`，房子、牆面貼圖、家具到齊才拉開黑幕（以前固定 1.2 秒就開，手機第一次進門會先看到舊木屋再突然變新屋）。閒置時 `stockUp()` 先把 `houseFiles()` 存進手機。
  - 標本館休息區：`tools/hall/lounge.py` 的館舍家具（長椅、標本茶几、展示櫃），取代不搭的美式家具。
- **水面、海豚群、水花（2026-12-26 傍晚）**：
  - 細波貼圖 `tools/wonders/watertex.py` 重做：原本波峰擠過頭（峰度很高、貝殼狀尖脊），在 19 公尺一格的那層變成一條條筆直摺痕。現在峰度約 3.1（3＝自然）。
  - 湖面改用同一張波譜貼圖三個尺度（以前是一團團的雜訊），解析不到的小波累積成 `lakeRough`，拿去抹開倒影、調菲涅耳。
  - 倒影取樣改成依反射光線真正偏轉的角度：低角度時上下拉長、左右幾乎不動（以前反過來，像晃動的鏡子）。
  - 顏色照實景量：喀斯特湖近處飽和度 0.03～0.17、橄欖灰；以前是 0.5～0.6 的翠綠（`T2`、`inscat`、`trans`）。
  - 海豚：`podLayout`／`podHeight`／`podBend`／`spineFlex`（marine.js）。12 隻同方向、2～4 隻一小隊幾乎同步，一半只露背換氣；身體沿自己的弧線彎（疊在游泳動畫上，每格先還原）。模型減到 5 千面。白浪痕 `TRAIL` 一次畫完。
  - 水花 `spraySys`：每個粒子是一小簇水珠與水絲，會旋轉散開；取代圓球。鯨魚、鯊魚共用。
  - 教訓：**自訂著色器一定要在低畫質跑一次**（低畫質會拿掉法線貼圖，`normalMap` 變成沒宣告，牆整面消失）。`check-boat-view.py` 用低畫質存檔，抓得到這種錯。
- **湖月新村（眷村重建）＋溶洞瞬移（2026-12-26 下午）**：使用者問「真實嗎」，拿真實影片的靜態畫面逐張比對後承認差距，村子差最多（原本是美式木屋）。
  - 建造：`tools/village/fetch.py`（掃描材質打包，alpha＝漆還在不在）→ `signs.py`（招牌、春聯、門牌、菜單、彩繪、花布、九重葛，全部做舊）→ `build.py`（＋`parts.py` 零件庫、`houses.py` 配置）→ `pack.mjs village`。`build.py <輸出> list` 會列出每種零件用掉多少三角形。
  - 頂點資料：`COLOR_0`＝漆色，alpha＝漆還剩多少；`_GLOW`＝夜燈，alpha＝環境遮蔽。`village.js` 的 `aged()`：灰泥→水泥→紅磚三層。遮蔽只乘天光與反射光，不乘陽光（以前乘在顏色上，陰影才死黑）。
  - 只有八棟（釣具行、食堂、守湖人家、A～E 平房）；互動點、村民、路線座標沒動。
  - 對照方法：`i.ytimg.com/vi/<影片>/maxres1～3.jpg` 是影片裡的真實畫面，用雲端瀏覽器截圖（save）存檔，再量亮度分位數與單點顏色比對，不靠感覺調。量出來：陽光下水泥地約 150～200、白牆約 215～235、天空約 (155,209,247)。
  - 正午天空改成量到的淡藍（`photoRelight` 的 horizon／zenith），水面倒影一起變亮。
  - 溶洞瞬移根因：天窗底下沒有洞頂、貼牆時離岸距離不足，`navigable` 都回答「不是水道」，湖岸線的限制就把船整艘縮回湖岸＝洞口；後方出口也一樣。改成從地圖四邊往內淹出「洞外」，其餘都是水道；`holdShore` 保證任何情況最多停在原地，不搬船。`tests/cave-water.test.js` 用真的地圖掃整條水道。
  - 教訓：WebP 的 alpha＝0 像素會丟掉顏色；拿 alpha 存遮罩時最低用 .3。
- **秘境海域（2026-12-24）**：湖上 1 處、外海 8 處自然奇景＋九件古代密寶＋環景＋自動巡航＋海圖＋海龜／魟／企鵝／海鷗；外海半徑 2100 公尺；海面著色器重寫（頻譜法線、泡沫、淺灘、岸浪、岩壁倒影）。說明與重建步驟在 docs/wonders-2026-12-24.md，測試在 tests/wonders.test.js。
  - 教訓：地形網格一定要跑 `tools/wonders/check.py`。峽灣、海拱、溶洞、火山第一版在取樣範圍邊界是開口的，從正面看不出來，繞到背後才發現是空殼。
  - 教訓：重建火山時漏寫熔岩遮罩，岩漿整條不見；已寫回 build.py 並加測試。
  - 2026-12-24 晚：使用者實機回報湖水全黑、樹是平的。水面著色器用了 17 張貼圖，超過手機上限 16 張；已合併並加上 tests/check-phone-gpu.py。樹改成掃描樹轉出的立體葉簇（src/grove.js、tools/trees），溶洞、峰林、海拱、藍洞重新雕刻岩體。
  - 教訓：測試環境的顯示晶片極限比手機寬，沒有模擬手機極限就等於沒測。
  - 還沒做：真機影格率與聲音實聽、sfx/scene/README.md 中標「篩選」的五段錄音要逐頁複核授權。
- **水下鏡頭重做（2026-12-25）**：`src/underwater.js` 取代 e.js 舊的平面水草與假水面。
  - 11 種水（`UW_PLACES`：水色、每公尺吸光、水深、底質、水草／珊瑚／浮冰／噴氣口），17 個釣點用 `uwPlaceOf` 對應；新增釣點或秘境一定要在 `UW_PLACES` 或 `UW_LIKE` 補一筆（有測試）。
  - 水面從下往上看：折射加全反射（倒影用 `reflect()` 鏡射相機）；光柱是沿視線取樣光紋，分三段和場景比深度；遠處一定完全融進水色。
  - 水下有自己的曝光（`waterExposure`），不沿用水面上的曝光，否則夜裡比白天亮。
  - `UW.prepare()`：等魚時每 0.18 秒備好一小件（場景、貼圖、著色器、這片水域的魚），潛下去第一幀從編譯 17 支著色器降到 0～3 支。只留最近兩處的水底在記憶體。
  - 素材：`tools/underwater/weeds.py`（水草圖集）、`CORAL_NEAR=4.5 tools/wonders/coral.py`（珊瑚特寫兩級）。
  - 教訓：PMREMGenerator.fromScene 的自訂著色器一定要 `#include <encodings_fragment>`，少了它反光貼圖是壞的，魚在某些角度整條變黑，白天剛好看不出來。
  - 教訓：`texture.clone()` 在圖片下載完之前呼叫，複本永遠拿不到圖。碼頭木樁與橫樑因此一直是素色；改用 `createTextureVariants`。檢查方法：找 `version>0 && !image` 的貼圖。
  - 檢查：`tests/check-underwater.py`（17 個釣點 × 三個時刻：手機貼圖上限、魚身亮度、朝向、潛下去要編譯幾支、魚名卡不和洩力面板重疊），`tests/underwater.test.js`。
- **聽潮號：水下探索（2026-12-25）**：使用者要求參考 fish-guys.pages.dev 的優點。對方最值得學的是「潛航器」（自己開下水找魚，記錄後比較容易釣到）；抄網、大賽、烤魚、水族箱我們原本就有。沒有搬對方的程式或素材，玩法改成「用聽的找」。
  - `src/dive.js`：開船、魚的行為（`diveSteer`，純函式、有長時間模擬測試）、聲納、拍照、寶箱、介面。`src/underwater.js` 的 `roam()` 只負責把鏡頭交出來（`uwPing`＝聲納波的圓心與半徑，寫在 `uwFog` 裡，所以掃得到每一種材質）。
  - 魚池 `waterPool()` 和 `pickSpecies` 用同一套水域／時辰／天氣權重：水下看到的就是真的釣得到的。拍到後 `save.dive.trace` 五竿內加成，只有真正拋竿會扣（`pickSpecies(true)`），岸邊背景魚不會用掉。
  - 聲源在水下場景，聽者在岸上的鏡頭：`ear()` 每次換算座標，不要直接拿水下座標給 SpatialSound。
  - 每片水域一天一個寶箱（`save.dive.chest`）；大洋、冰洋看不到底，沒有寶箱。冰湖要先鑽洞。
  - `TACKLE`（d.js）＝哪種餌最合胃口＋一鍵換餌調釣棚，水下卡片和圖鑑詳細頁共用。水下拍過的魚，圖鑑先解鎖外觀與愛吃的餌。
  - 淡水水下環境音改用真的水下麥克風錄音（pond），原本只有海裡有。
  - 測試：`tests/dive.test.js`、`tests/check-dive.py`（真的操作一輪，五種螢幕尺寸）。
  - 對方還有、我們沒有的：食堂料理加成、任務引導卡、多人連線、第三人稱走動、外島調查。
- **流暢度重做（2026-12-25 晚）**：使用者錄影比較 fish-guys.pages.dev 和我們。逐格量：對方 37 秒 0 次超過 90 毫秒的停頓；我們 56 秒 35 次，換釣點黑 7 秒，拋竿後每半秒頓 0.1～0.25 秒。
  - 根因一：three.js r128 每遇到一支新著色器就停下來等它編好（checkShaderErrors 預設開著，另外 getUniforms 也會等），全遊戲兩百多支。`tools/three/patch.cjs` 產生改版 `vendor/three.min.js`：背景編譯、貼圖分批上傳、還沒好的物件晚幾格出現、鏡頭外的先備好。用法寫在檔頭。
  - 根因二：換場景的黑幕在等「數量連續 14 格不變」，素材一直進來就等到 7 秒上限。改成 `drawReady()`：看得到的都畫出來了就拉開。
  - 根因三：等魚時的水下預備（UW.prepare）每 0.18 秒當場編一支、傳一整組貼圖，是我自己加出來的卡頓。改成只送出編譯、一次傳一張。
  - 根因四：引擎檔案每次改版都重抓。首頁改成依內容指紋存在手機（Cache Storage `swamp-angler-engine`），第一次從鏡像抓，2.5 秒沒回應就同時向本站要。封面圖 300→144 KB。
  - 封面期間先暖機（`warmCover`，備齊就停手）；岩壁、地面大圖改在背景解碼。
  - **一次性的烘焙（環境貼圖、縮圖、標本）不可以開 `renderer.asyncShaders`**，會烘出缺東西的圖；只有 `W.render`／水下主畫面透過 `lazyPass` 開。
  - 測試裡一口氣推進很多格時要先 `__W.renderer.beginBudget=null`，讓著色器當場編好。
  - 教訓：DRACOLoader 用 `document.currentScript.src` 找自己的網址開背景執行緒；把檔案內容直接執行會拿不到，整批模型默默改在主執行緒解壓縮。已改讀 `data-src`。
  - 量測：`PHONE=1 python3 tools/performance/stall.py`（模擬手機編譯時間）。改前→改後：進場 11.4→4.3 秒、出海 8.6→4.2 秒、回碼頭 6.2→1.7 秒、拋竿等魚 12 秒內的停頓 28→1 次。真機數字還沒有。
- **操作介面重新設計（2026-12-25）**：使用者實機截圖「按鈕都疊一起了」（獨木舟上「下水看看」被「第三人稱」蓋住）。改版前稽核 108 處問題，原因是約 20 個元件各自寫死 `position:fixed` 座標。
  - 只剩兩個定位點，寫在 `a.html` 的「抬頭顯示（HUD）」區塊：`#hud`（上緣：玩家牌、釣況條 `#top2`、選單 `#menuBar`、航行列 `#voyageBar`、左提示 `#hudNotes`、右儀表 `#hudSide`）和 `#hudDock`（右下操控台：`#wxAct`、`#boatTools`、`#dragDock`，永遠疊在主按鈕上方）。
  - **新增按鈕或提示：放進上面的容器，不要再寫 `position:fixed` 或猜座標。** 路亞水下鏡頭小窗（r.js）也是讀容器排出來的位置再畫進去。
  - 拍照鈕真的搬進格子（`dockCameraButton` 接受多個停靠位）；搏魚、水下、漁獲、小屋等列被蓋住時才浮出來自己避位。
  - `--hudY`（l.js）＝左側看得到的最低一列，提示、美人魚字幕、魚名卡都從它往下排；`--hud-side`＝右側要讓開的寬度。
  - 小屋、標本館的按鈕列改成同一套圖示格（線條 SVG，不用 emoji）。樣式變數：`--panel`、`--panel-edge`、`--hair`、`--brass`、`--ink`、`--sea`。
  - 教訓：手記的紅點用了全域 class `.dot`（10×10 px），整顆按鈕被壓成 10 px 寬，以前靠 `!important` 蓋住沒人發現；紅點統一用 `.dotn`。
  - 教訓：只在碼頭檢查新按鈕，沒上船看。新增介面一定要跑完所有狀態。
  - 聽潮號正面頂到木樁會一直卡住（測試的自動駕駛一半機率失敗），改成外殼貼著滑過去。
  - 測試：`tests/check-hud-layout.py`（17 種狀態 × 8 種尺寸，重疊、出界、太小、切字、點不到都算失敗）。
  - 還沒修：小屋吊燈與水族箱的浮空提示字，站在門口的角度會前後重疊；潮間帶沿用自己的介面。
- **素材載入重做（2026-12-24 夜）**：使用者實機出海看到方塊船、假天空、沒有海拱。慢網路（1.5 Mbps）重現：
  ① Draco 解壓縮程式由背景執行緒自己下載、限時 12～15 秒，逾時後整場不再重試，所有模型永久失敗；② 出海時 25 MB 同時搶頻寬，船 4 MB 排在魚後面（秘境素材讓它更嚴重）；
  ③ GitHub Pages 每次部署都改掉所有檔案的 ETag，玩家每次更新都整套重抓；④ 黑幕最多等 10 秒就放行，露出備用船。
  - `src/asset-net.js`：所有 three.js 載入與天空照片、音效走同一條排隊。`assetLane` 決定先後（0＝眼前非有不可），急件來時其他先停、之後用 Range 接續；停滯 20 秒重來、斷線一直重試，只有 4xx 才算失敗；
    下載好的依內容指紋存在 Cache Storage（`swamp-angler-assets`），更新只重抓有變的檔案。指紋與大小由 build.sh 寫進 d.js 的 revisions。
  - `src/arrival.js`：抵達畫面。`sceneMissing()`（d.js）列出非有不可的東西：船、天空、水面、秘境地形；缺一樣就不拉開黑幕，沒有時間上限，20 秒後可先回湖邊。
  - `vendor/DRACOLoader.js`：解壓縮程式改由頁面下載後交給執行緒，失敗會重來。`installSceneRecovery` 對所有 GLB 重試解碼，連兩次失敗就丟掉存檔重抓。
  - 船 3.97→2.05 MB、釣竿 3.94→0.99 MB（只把 PNG 貼圖轉 WebP，幾何不動）。在湖邊閒置時先把出海素材存進手機。
  - 秘境釣位改成船身橫擺，抵達第一眼就是景色（以前面向空海）。發現卡離開該處就收起。自動巡航在景色到齊前停在 230 公尺外等。
  - 診斷資訊新增「素材下載」一行。測試：tests/asset-net.test.js、scene-recovery.test.js。模擬 1.5 Mbps：以前 150 秒船仍沒出現，現在 31 秒全部到齊才開畫面；第二次開啟 0 件重抓，1.5 秒。
  - 教訓：只在本機高速網路測過就等於沒測。凡是「先放替代品、載好再換」的設計，都要用慢網路和斷線各跑一次；替代品不可以讓玩家看到。
- **真岩壁＋海面重做＋自動巡航避障（2026-12-25）**：使用者實機六張截圖問「真實嗎、細節夠嗎」，答案是不夠。
  - 岩壁：六個秘境（海拱、峰林、藍洞、溶洞、峽灣、火山）改用實地掃描的真岩壁包覆，工具在 `tools/cliffs`（README 有步驟）。每個三角形帶兩片岩面，著色器在交界混合；急彎變形、陡面拉長的地方自動換岩片或改三向投影。遠景也由同一張岩面簡化，換級時輪廓接得起來。玄武岩、冰山、環礁還是舊岩面。
  - 海面：波浪改窄頻譜；天空倒影用全景的模糊縮圖層級（以前直接反射清晰的雲，像一塊塊浮冰）；倒影與水色在線性光裡混合；船尾泡沫雜訊在離原點很遠處精度不足變方塊，已修。
  - 自動巡航：`src/route.js` 用 `models/wonders/chart.json`（4 公尺障礙格）做 A* 規劃，撞到或卡住會重新規劃。72 條航線測試零碰撞。改了任何 `*.png` 航行圖都要重跑 `tools/wonders/chart.py`。
  - 下載：我上一版的「停滯 20 秒重來」把慢網路上排隊中的檔案一直砍掉重抓（使用者診斷：停滯 98 次），岩壁貼圖永遠到不了。改成整條線路都沒有動靜才算停滯；同時下載數量依實測網速調整；正式站多一條 jsDelivr 線路（鎖定提交版本、內容核對 SHA-256，不符就改用原站）。
  - 鐘乳石根部整圈埋進洞頂；水面倒影裡的鐘乳石與樹用最精簡的一級，溶洞每幀三角形 230 萬→110 萬。遠處冷杉貼圖補密（以前縮小後只剩黑點）。環景路線避開岩壁（`tools/wonders/tourcheck.py` 檢查）。
  - **發布要兩次提交**：先提交素材 → `bash build.sh`（鏡像網址鎖到那次提交）→ 再提交程式 → 一起推。build.sh 會印「素材鏡像」狀態。
  - 教訓：畫面一定要用手機真實解析度（1007×2183）看；412 寬的截圖看不出糊、方塊、雜點。逾時重試的條件要用慢網路驗過，不然重試本身就是故障。
- **第二批真實化＋效能（2026-12-25 深夜）**：使用者實機峰林 FPS 41、單幀最長 42 ms。
  - 冰山用掃描斷面的裂塊包覆，另寫冰的著色（裂隙越深越藍、上緣積雪、薄處透光）。玄武岩柱每面貼掃描岩面、稜角法線磨圓、柱群傾斜、頂部成群斷落。柱子只能「隨高度等比例」傾斜：用彎的，相鄰兩面高低不同會各走各的直線，中間裂開透光。
  - 水底光網改成離線光線追蹤的貼圖（`tools/wonders/caustic.py`），放在水底石頭貼圖的透明度通道；水面用的雜訊改查表，亂數放在波浪貼圖的透明度通道。水面著色器已經用滿 16 張貼圖，新東西只能這樣塞。
  - 效能：外海與洞裡由近到遠畫，天空最後補；手機上的按鈕不再做背景模糊、看不見的眩光層與雨滴層整層移除。軟體算圖量不出這幾項在真機的效果，要看使用者的診斷。
  - 診斷資訊新增「顯示晶片ms」：水下／倒影／實體／天空／水面／特效／後製各花多少（`src/gpu-timer.js`）。
  - 藤蔓根部貼到真正的岩面；岩壁近處不再泛灰霧。
  - 岩壁上一塊塊黑色污漬：包覆後的岩面有些點落在原本地形裡面，烘光照得到全黑。`clad.py` 先把取樣點推到岩面外再算，七處全部重建。
  - 教訓：`chart.py` 的長度壓縮門檻寫錯，剛好有一段落在 64513～65597 格時整張障礙圖錯位，由測試抓到。
- 終幕回禮水線修正、遠處水面接縫修正
- 遊艇 43 節、wake.js（艏浪、航跡、水花）、撞浪越過甲板
- 進階天賦（搏魚、捲線、定力、尋蹤）、大白鯊女王校準、面板打開收起浮動按鈕
- 大師挑戰 Lv 28～60 共 9 隻（漁獲簿頁面）、潮心石、強化 +15、新裝備
- **第三人稱主角（2026-12-25 晚）**：站著釣的地方（碼頭、冰湖、遊艇甲板）預設從身後看，「視角」鈕切換，存在 `save.view3`。獨木舟、駕駛座、拿魚、鑿冰、潛水、劇情仍是原本的第一人稱。
  - 人物是微軟 Rocketbox `Male_Adult_05`（MIT 授權）＋真人動作捕捉；背包、肩帶、睡墊是 `tools/angler/build.py` 做的，`tools/angler/pack.mjs` 打包成 `models/angler.glb`（約 0.5 MB）。
  - `src/angler.js`：竿子仍掛在眼睛（`W.head`）底下，物理和第一人稱同一套。外面包一層 `RodCarry`，把握把放到手臂搆得到的位置；兩手用反向關節握住握把和搖柄，搆不到時整支竿子往身體收。
  - 教訓：three.js 的 AnimationMixer 遇到和上一格相同的數值不會重寫骨頭，疊加的轉角會一格一格累積。每格先還原再播放（`clean`）。
  - 教訓：Rocketbox 的大腿掛在最下面那節脊椎，轉腰只能轉上面兩節。
  - 教訓：Blender 匯出的動作是曲線插值，切線壓成 16 位元會溢位、人會翻倒；打包時一律改線性。
  - 教訓：手部圖層（`markViewModel`）只認 `head` 的直接子物件，外面多包一層就要把 `userData.viewmodel` 標在那一層。
  - 測試：`tests/check-angler.py`（站、走、蓄力、拋、等、搏魚、切換視角，每格量人有沒有站直、手有沒有在竿子上、腳有沒有踩地、鏡頭有沒有穿地）。測試裡要用 `tackleReel`、`ReelKnob`、`RodCarry` 這幾個名字。
  - `check-hud-layout.py` 新增「文字被切成…」檢查；窄螢幕金幣一百萬以上改寫成「131.2萬」。
- **湖畔漁村（2026-12-25 深夜）**：碼頭後面走得上去的村子：釣具舖、食堂、漁家（玩家小屋的外觀）、公告欄、曬網架、火塘、燈柱、串燈、石板路。
  - 建築：`tools/village/build.py`＋`houses.py`（numpy 直接產生幾何，8 秒重建），`pack.mjs` 打包。`COLOR_0`＝環境遮蔽，`_GLOW`＝每盞燈的照度（有遮擋），夜裡只調一個 `uTownNight`，不用任何即時光源。改配置後要重跑 build → 複製 `village_raw.json` 到 `models/village/village.json` → pack。
  - 地面：`hamletZone`（lakeshore.js）和 build.py 的 `ground()` 是同一條高度曲線，要一起改（有測試）。碼頭末端 z<6.2 不可以整高，會頂到木板。
  - 走動：`src/village.js`。搖桿方向相對鏡頭；`solids` 是碰撞體，`NODE/ROUTE` 是石板路節點，`walkTo()` 只走看得到的直線。停在碼頭前段面向湖就自動拿出竿子（`settle`）。`W.townPose` 決定人在哪。
  - 村民：`src/villagers.js`。五人（湄姐、阿滿姨、阿海、福伯、小潮）＋狗會跟著走、雞、鴨。模型由 `tools/village/people.py` 從 Rocketbox 產生。每天三件委託存在 `save.town`，`FOLK.onCatch` 記進度；食堂料理用既有的 `save.fx`；烤火可以等到指定時辰。
  - HUD：`#quest` 是追蹤牌，點了自動走過去；`#talk` 是對話面板；`body.strolling` 收起釣具面板，`body.talking` 只留對話。
  - 教訓：InstancedMesh 的可見判斷只看單一件，整批要自己給外框（`bounded()`），否則背對村子也在畫。
  - 教訓：畫布貼圖預設不重複，漁網看起來會像帆布；要用 `tile()`。
  - 測試：`tests/check-village.py`（自動走到每個地點、亂走 2800 格、委託全流程、菜單、烤火、八種尺寸）、`tests/village.test.js`。
- **走路與搏魚根治（2026-12-26）**：使用者錄影「走路怪怪的」「魚根本釣不上來」（碼頭、魚距 0.0、體力 0%）。
  - 走路：走和跑兩段動作各播各的、自然速度又填錯，兩腿互相抵銷，像在溜冰。`src/angler.js` 改成**一個共用步頻，由實際走過的公尺數推動**；自然速度與腳跟著地時間在載入時從動作檔量出來（`measure()`），踩地的腳鎖在原地（`plant()`）。換動作檔不必再手填數字。
  - 搏魚：魚會游到自己腳下的碼頭木板底下；線碰到自己站的碼頭、船、隱形的「岸」也算磨線。`LINE_FREE`（physics.js）列出線可以穿過的東西，`碼頭底下`（c.js）只擋搏鬥中的魚。沒力的魚（體力 <12）會沿著 `PH.route` 繞過障礙被拖回來，拖不動超過 4 秒就直接帶到上魚點。
  - 遊艇：`attachYacht` 先掛上船再量尺寸，人已經在海上時量到世界座標，船殼半寬變 126 公尺，魚進不了撈網範圍、海豚也被推走。**量模型一定要在掛進場景之前。**
  - 聽潮號：矮石頭夾成口袋會卡住，約三次有一次開不到寶箱。改成頂到矮石頭就自己抬高越過；`chestSpot` 另外確認整條路是通的。
  - 測試：`tests/check-fight.py`（真的拋竿搏魚，碼頭十個方向＋倒木、環礁、玄武岩，查船殼尺寸）、`tests/check-village.py` 新增步態打滑量。
  - 教訓：加了第三人稱之後，只看了站姿和截圖，沒有真的走一段、真的釣上一條。改到鏡頭、人物或碰撞，兩支測試都要跑。
- **站在哪裡就在哪裡釣、鏡頭不再拉扯（2026-12-26）**：使用者錄影「釣魚時一直被拉回固定位置」「走路邊轉視角畫面一直被拉扯」。
  - 原本釣位寫死在 (0,0)：走回碼頭前段就被 `settle()` 搬過去。現在 `TOWN.stop()` 把 `G.base`／`G.head` 設成人站的地方；`canFish`／`castEnd`／`wet`／`edge`（village.js）負責「前面有沒有水、餌落在哪、魚靠到哪裡撈得到」。要用岸釣位置的程式一律讀 `G.base`，不可以假設碼頭是原點。
  - 可走範圍加到整個湖灣兩側（`lakeTrails`，lakeshore.js）：左右各一條步道通到伸進湖裡的岬角。步道上不長樹、不放石頭。
  - 拉扯的根因：拖曳用「按下時的角度＋總移動量」直接覆寫，走路時鏡頭又自己轉，兩邊互相蓋掉。改成只加這一下的移動量，手指在轉時停掉自動轉。
  - 另一個會搶鏡頭的是 `faceThreat`（鯨魚、鱷魚、鯊魚出現時）：會硬轉視角又切回第一人稱。走路時不再觸發，手指一碰就交還。
  - 牆壁碰撞改用算的（`wallAt`），鏡頭距離連續變化；樹擋在中間用 `GROVE_SEE` 變成網點透出人。
  - 測試：`check-village.py`（邊走邊轉的角度來回次數、原地拿竿、轉整圈）、`check-fight.py`（岬角、碼頭側面也釣得上來）。
- **場景真實度（2026-12-26）**：使用者說「場景不夠真實，要走現實版本，場景、物件、人物、天氣、光影、氛圍都到位」。
  - 溶洞的山重建：以前外形是一顆橢圓球加滿樹，正對碼頭像綠色半顆球。`geo.c` 的 `cave()` 改成八座高低粗細不同的喀斯特峰（`PK`），樹只長在站得住的坡（`place.py`），直立崖面露出掃描岩面。流程：build → clad → place → pack → check → chart → tourcheck，要 `. /home/claude/work/env.sh`，全程約 12 分鐘，記憶體吃緊，**不要同時開瀏覽器測試**。`nt/simp.mjs` 必須是 `tools/wonders/simp.mjs` 那一份（岩石工具有同名檔）。
  - 遠景版（cave far）以前用橢圓公式挖掉洞內，換外形就會把山谷挖穿；改用 `inside()`。跑 `check.py cave` 確認遠景開口只剩天窗。
  - 石筍、矮石筍重做（`speleo` 3、4）：不要等距的圓盤；鐘乳石顏色壓暗並夾泥鏽；船燈近距離不再過曝。
  - `src/film.js`：最後一道調色（暈光、局部對比、冷暖分區、夜裡降彩度、暗角、去色帶）。中、高畫質開，設定可關（`save.film`）。
  - `src/meadow.js`：岸上真的長草（六公尺一格、依距離與畫質檔減量、會被腳踩開、逆光透光）加落葉；泥土材質改成兩種比例疊合＋草皮（h.js `mudMat`）。
  - 晨昏的地平線依太陽方向變色（b.js `photoEnv` 的 `az2`）；對岸蘆葦補上空氣霧（shores.js）。
  - 站在漁村或碼頭時倒影不畫整個村子（`mirror()`），倒影三角形少一半，抵掉草地多出來的。
  - 教訓：`WON.HAZE` 結尾沒有換行，接在著色器前面會和 `#define` 黏在一起，整批東西默默不畫。主控台的 `INVALID_OPERATION: useProgram` 就是著色器編譯失敗，不可以濾掉。
  - 搏魚時的提示不再有自己的座標，跟其他時候一樣讀 `--hudY`；版面測試固定用長提示檢查。
- **主角語音與袖子（2026-12-26）**：主角 53 句原本音高約 161 Hz（二十歲上下），畫面上是中年人。`tools/voice-age.py` 把音高降到約 115 Hz、共鳴放大（voices/README.md 的 cast4，原檔在提交 425b3a4）。第一人稱袖子改成和第三人稱同色的墨綠毛衣（q.js）。
- **真人感：起魚、坐船、臉、語音（2026-12-26）**：使用者說「要真實，需要就重做」。
  - 起魚第三人稱（`src/angler.js` 的 `present`／`portrait`）：魚離水後鏡頭剪到正面，主角雙手捧魚。魚和人同一個比例尺；1.5 公尺以內站著、再大蹲下擱在腿上、2.35 公尺以上放在腳邊。手掌位置由 `profile(g)` 從這尾魚的頂點量出來（第 10／90 百分位，鰭不算身體）。
    - 站位：`scout()` 在起魚那一刻算哪個方向的視線是空的、太陽低時偏向有光的一邊；`clearSet()` 把鏡頭前的小東西（搖椅、水桶）暫時收起來，剪回身後時 `restoreSet()` 放回去。鏡頭一律站著的高度、用轉的取景，不可以為了把人放到畫面上半部而把鏡頭壓低（會鑽到碼頭底下）。
    - `G.trophy`＝{g 魚, front 已換正面, th 甩尾, out 往前送, free 放手了, net 網柄, rect 卡片讓出的區域}。美人魚仍走原本的演出；第一人稱時 `G.trophy` 是 null，走舊流程。
    - 抄網：網柄連到不握竿的那隻手（`netHand`）。
    - 遊艇上 1.5 公尺以上的魚不上船（`boatside`，`trophy.side0`）：魚浮在船舷邊，他拉著導線，放生時往前竄走。小船甲板放不下，硬放會穿過船外機和中控台。
    - 手貼的點：`profile().skin(x,z,up)` 取附近頂點的 18／92 百分位避開鰭；搆不到時依序彎腰、抱高或往前挪、兩手靠近。
  - 坐船（`sitDown`／`crew`）：獨木舟釣魚、划槳、遊艇駕駛都是主角本人。`boat-angler.js` 只剩船槳和動作節奏（`pose`），主角載入前才用舊的小人。船艙有擋水的深度遮罩，坐著時人的 renderOrder 要 −2，不然小腿會不見。坐墊與船底高度在 d.js 的 `canoeSeat`。
  - 臉（`src/face.js`）：主角和村民共用。模型只留五根臉部骨頭（下巴、上眼皮×2、眼球×2），不帶動作軌。湄姐、阿滿姨換成年齡相符的人物（`tools/village/people.py`），圍裙用射線貼在身上再抹平。
  - 語音 cast5：286 句用 Qwen3-TTS 重錄，村民新增 75 句（`src/village-lines.js`，改台詞一定改這裡再重錄）。流程見 `voices/README.md`、`tools/voice-cast.py`。模型約 4.5 GB，錄音要 2.5 小時，和瀏覽器同時跑會記憶體不足：工具每句之前會看 `/tmp/hold`，存在就把引擎關掉讓路。
  - 換場字卡（`fadeSay`）：進小屋、換釣點、烤火等時間不再是全黑，寫出要去哪裡。
  - 測試：`tests/check-catch.py`（五種場合、手到魚的距離、臉和魚在不在畫面裡、道具有沒有放回去）、`check-angler.py` 加坐船與划槳、`tests/face.test.js`。
  - 教訓：模組層的變數不要取常見名字（`face` 被函式裡的角度蓋掉，只有轉身後才爆）。

## 進行中
- 2026-11-14 第 2 批上線：紅甘、鯽魚、線鱧（烏鱧代替）、鯉魚、神仙魚（藍帶荷包魚）、龍蝦、泰國蝦（日本沼蝦代替）、北極紅點鮭（白斑紅點鮭代替），頭朝 −x；龍蝦／泰國蝦走 buildCrust，未在遊戲內確認腳的動作
- 2026-11-14 全換真實模型（第 1 批上線）：真鯛、黑鯛、鸚哥魚（アオブダイ）、青嘴龍占（ハマフエフキ）、正鰹、土魠、黃鰭鮪、鱸鰻（オオウナギ）、鬚鳚（センカエルウオ）→ ffishAsia CC0 實物掃描，頭朝 −x。流程：/tmp/ff/conv.py（下載→simplify→貼圖 JPEG 1024→draco）→ shrink.py（再減到約 3 萬面）→ /tmp/gt/clean.mjs（刪掉掃描附帶的 12 面標記方塊）→ /tmp/simsite/fvt.html 俯視圖確認頭向。
  剩下 AI 生成待找：印度鯪、鱖魚、紅甘、鬼頭刀、雨傘旗魚、弓鰭魚、鯽魚、吳郭魚、線鱧、孔雀鱸、塘蝨、斑點雀鱔、鯉魚、鰱魚、草魚、北極紅點鮭、江鱈、海鱺、曲紋唇魚、湄公河巨鯰、黃金鱸、白鮭、湖紅點鮭、哲羅鮭、劍旗魚、小丑魚、擬刺尾鯛、神仙魚、長吻蝴蝶魚、絲鰺、海馬、變身苦、海雞母、河豚、星點臭肚、棘鰆、龍蝦、泰國蝦
- 2026-11-15 轉場與小屋卡頓：①d.js fadeOutWhenReady 改成等 renderer.info 的 programs／textures／geometries 連續 14 幀不變才拉開黑幕（上限 7 秒）——所有轉場共用（進小屋、換釣點、開場）。②w.js 小屋的 FogExp2 一直掛著、平常 density 0，潛入缸內只改 density（以前 scene.fog 在 null↔Fog 之間切換，全部材質重編：診斷「著色器編譯+14 1645ms」）。測試 scratchpad/h/boot2.js（__goSpot(5) 後黑幕約 9–11 秒拉開，無頭環境本來就慢）。
- 2026-11-15 第三份實機診斷（v111351）：開場長任務從 971／356ms 降到 55／94ms（全景背景解碼有效）。仍在：進小屋 1869ms（編譯 31＋貼圖 11＋幾何 216）＋839＋775＋1128ms；小屋內 35 秒後一次「著色器編譯+14」1645ms；前一段湖區閒置每 1.63 秒一次 161ms「未歸因 JS」（13 次，極規律）。
  1.63 秒那個在無頭環境重現不出來，已排除：大型 TypedArray／getImageData／AudioBuffer 配置（alloc.js：60 秒 0MB）、PMREM 重算（pm.js：遊戲 1 小時＝40 秒，dh>0.35 才重算＝每 14 秒）、建立魚實例的 JS（fishcost.js：1–20ms）、魚的著色器不共用（keys.js：13 種魚只多 7 個程式）。沒有 1.6 秒的 setInterval；最接近的是 b.js lowReflObjects（1500ms 重掃）但應該很輕。
  新增 src/timing-probe.js（bundle 第一個檔）：包住 setInterval／setTimeout／rAF 回呼，>30ms 記到 window.__slowCalls；u.js 的長任務歸因會併入，stage() >30ms 也記（render 附各 pass 的 ms）。下一份診斷的「未歸因」應該會變成具體名稱。
- 2026-11-15 全景照片背景解碼（h.js panoLoad）：band（8192×1366）與 full 改 fetch→createImageBitmap（imageOrientation:'flipY'，flipY=false，t.preFlipped）→立刻 renderer.initTexture；hazeStrip 加 flipped 參數；失敗退回 tl.load。three r128 的 Texture 沒有 userData（第一次寫 userData.preFlipped 整個掉進 fallback）。白天／夜晚／清晨截圖方向正確。只改全景這幾張（一般貼圖不改，避免 ImageBitmap 常駐記憶體）。
  魚不進岸底：h.js 匯出 W.coveShoreZ，d.js 搏魚目標位置在 lake 夾在水線外 1.6m。
- 2026-11-15 碼頭周圍的 3D 岸（方案 B，已上線）：h.js 把原本兩塊長方形 bank() 換成一整片馬蹄形地形（x −44..46、z −17..70，150×145 格）：shoreZ(x)=max(−13.5, 2.9−17·(|x−1.05|/11.2)^6)＋小起伏，高度用「到水線的距離」算（−.45＋A·sstep(−2.6,3.3,dist)，A 在碼頭後 1.27、兩側 .95，後方再升 2.6m），水下部分 3.4·sstep(−1.2,−4.2) 快速變深並把 dist<−4.8 的三角形拿掉（水很清，淺的湖底會整片透出來像陸地；切口要藏在 3m 以下）。船的碰撞盒 3 個（W.fishingPhysics.addBox，label「岸」）。後岸植物用 REAR／REARB 區 scatter＋place。截圖工具 scratchpad/h/lake.js（六個方向）。
  注意：魚的位置只受 shoreR 限制，搏魚時魚可能游到兩側的岸底下（未處理）。
- 2026-11-15 湖放大：b.js shoreR（GLSL）與 shoreR0（JS，LAKE_SCALE=2.8）同步乘 2.8，划船邊界跟著變大（約 150–275m）。四向截圖（scratchpad/h/lake.js）前後幾乎一樣——「回頭都是岸」來自 360° 全景照片本身（env_*_band：後方、左側是近距離的沙岸與枯樹），不是 shoreR；要改觀感得換全景照片（需 CC0 的開闊湖面 HDRI，shell 連不到 Poly Haven）或在碼頭後方做真的 3D 岸。碼頭後面目前是水，沒接到陸地。
  音效：d.js Snd 加 SVAR／smp()（sfx/名稱_編號.mp3 多版本隨機＋音高微調，沒有就退回合成）。已換實錄：coin（Kenney RPG Audio handleCoins×2）、creak（creak1–3）。自然類（青蛙、鳥、老鷹、雷、雨、鱷魚、水聲）Kenney 沒有；freesound、opengameart 這裡連不到、授權無法逐檔確認，未用。候選：GitHub Muges/ambientsounds（README 逐檔列授權）待查；或請玩家自行下載 CC0 音檔上傳。
- 2026-11-15 冰湖可走動：d.js updateKayak 加 onIce 分支（搖桿前後走、左右轉身，1.5 m/s 有慣性，範圍營地 90m，僅 idle；鍵盤 WASD 也可），f.js 冰湖 player 位置跟 G.base（＋G.walkBob），t.js 冰洞鑿好後固定在原地、離開 2.6m 才消失、營地道具鑿好才出現；雪地腳步聲 sfx/step_snow_0–4（Kenney CC0）。測試 scratchpad/h/ice.js（鍵盤 W 25 秒走 16.8m）。
  玩家新需求（未做）：①湖要擴大、地圖邊界太小、在碼頭回頭看四周都是岸（b.js shoreR/shoreR0：以碼頭為圓心半徑約 54m，GLSL 與 JS 各一份，d.js 划船邊界 shoreR-5）②所有聲音改真實錄音：Snd 約 28 種音效只有 reel、splash 是取樣（另有腳步聲、尖叫），其餘 coin/fanfare/plop/gator/click/paddle/snap/sizzle/rumble/plip/nibble/grind/engine/eagle/creak/bite/bird/whoosh/thunder/rain/frog/drip/crackle/環境聲都是合成。來源限 GitHub 可下載的 CC0（Kenney 等）。
  第二份實機診斷（開機 7 秒）：前 10 秒平均 12 FPS，長任務 12 次共 4.3 秒＝著色器編譯＋貼圖上傳（971ms、356ms…）與未歸因 JS（558、905ms）。開場載入要分散。
- 2026-11-15 實機診斷（Adreno 830、畫質 high、PR 2.62、貼圖 2048）：平均 50–78 FPS，問題是長任務（102 次，最長 1.1 秒）：著色器編譯、貼圖／幾何上傳、未歸因 JS。programs 高達 226。
  無頭 CPU profile（scratchpad/h/prof2.js，啟動後 100 秒）：WebGLProgram 編譯（three 的 Jr）5.7 秒、texImage2D 0.8 秒、GLTF 解析 0.2 秒，其餘都很小 → 卡頓主因＝第一次畫到新材質時同步編譯著色器。
  已做：d.js 魚種預熱（state==='wait' 且尚未選魚時，每 1.2 秒把一種本水域、模型已載好的魚放到鏡頭背後 4m、縮到 1cm 畫 3 幀再藏起來；window.__warmedFish）。測試：13 種魚 programs 81→105、textures 119→172，無錯誤（scratchpad/h/warm.js，用 setInterval 強制 G.state='wait'）。
  試過又撤回：TextureLoader 改 createImageBitmap（背景解碼）——ImageBitmap 的解碼資料會常駐記憶體（不像 <img> 可被回收），而且要預先翻轉、h.js hazeStrip 等讀像素的地方要跟著改；有當機史，不值得。
  待查：每種魚約用掉 2 個獨立的著色器程式（13 種 +24），若能讓所有魚共用同一組，編譯次數可大減；進小屋一次編 30 個程式＋212 個幾何（1.5 秒，發生在轉場）；hall.js normalFrom 用 CPU 算法線圖。
- 2026-11-15 效能優化第二批（已上線）：①貼圖預先上傳（m.js warmTextures：模型載好後在非搏魚空檔每 0.3 秒 initTexture 一張；BAKED 不預傳）②釣竿 rod_real2 3.8 萬→1.5 萬面 ③實例化岸邊植物依「最近一株」距離換 LOD（lod.js ilist，userData.lodPts；14m 內原檔、14–30m mid、更遠 far），LOD_MODELS 加 fir_sapling、shrub_03、grass_medium_02。
  量測：月光灣 62.7 萬→35.9 萬 tris/幀；遠洋深藍 88 萬（未再量）；近海 168 萬→66 萬；湖 292 萬→249 萬（無頭 1fps 下陰影每幀重畫，實機較低）。湖剩下的大戶：碼頭 14m 內的實例化植物 17 萬面、高畫質近處樹樁原檔、draw calls 約 500（233 個網格×主畫面＋陰影）。
  下一步需要實機資料：請玩家在卡的地方到設定複製診斷資訊（u.js report，含各階段 ms、calls、tris、effectTier）。
- 2026-11-15 效能優化第一批（已上線）：①倒影那一遍用 __GEOLOD.swapFar() 暫時換成最簡幾何 ②LOD_MODELS 加入 shrub_02、dry_branches、碼頭道具 6 種、yacht（lod 檔用 scratchpad/gt/lod.mjs：weld＋simplify .35/.004 與 .12/.012，去貼圖）③海豚 2.4 萬→9.5 千面（保留骨架動畫）④31 個實物掃描魚全部改烘 1.6 萬面（TRIS=16000 rebake.sh；與 4 萬面並排看不出差別）。量測：湖 scene 95.5 萬→85 萬面（還沒含④）。
  未做：instanced 植被 16.6 萬面全部不裁切（three r128 沒有 InstancedMesh 包圍球）；近處樹樁在高畫質仍用原檔 6 萬面；第一人稱手臂 3.7 萬面；潮間帶、月光灣、遠洋還沒量。
- 2026-11-15 效能量測（scratchpad/h/stat.js：包住 renderer.render 統計每幀各階段的 calls／tris，並列出場景內三角形最多的物件；用地圖面板塞一顆 data-a=go 按鈕換場景）。無頭模式結果：
  湖：每幀 3 個 render（倒影 188x86＋主畫面＋第一人稱層），506 calls、292 萬 tris（其中陰影在無頭 1fps 下每幀都重畫，手機上是 20Hz 以下）；場景可見網格 233 個共 95.5 萬面；倒影那一遍就畫 46 萬面。
  湖的大戶：instanced 植被 28 個 17.6 萬面（全部 frustumCulled=false）、dead_tree_trunk 13.8 萬（10 個）、tree_stump_02 9.2 萬（3 個）、tree_stump_01 6.5 萬、shrub_02 四款共 8.2 萬、dry_branches 三款 6.7 萬、岩石 7.8 萬、碼頭小道具（plastic_crate 1.8 萬、lifebuoy 1 萬、fishermans_hat 1 萬、wine_barrel 1 萬）。
  海（近海礁岩）：143 calls、168 萬 tris；可見 74 個網格 47 萬面：無名 MeshStandard 7 個 17 萬面（疑似魚群用 4 萬面的掃描魚）、Object_37 六個 13.2 萬面（nocull）、Object_6/4/5 共 13 萬面。冰湖只有 6.3 萬 tris。
  下一步（依序）：①倒影那一遍強制用 LOD 遠景幾何或略過小道具 ②shrub_02、dry_branches、fir_sapling、碼頭小道具加入 LOD（lod.js 的 LOD_MODELS，需產生 models/lod/*_lod0/_lod1） ③魚群／遠處的魚用低面數版（bake_scan.py 另烘 5 千面）④查 Object_37 是什麼、instanced 植被能否分區裁切。
- 2026-11-15 收集玩法：新增變異個體（src/variants.js，window.__VAR）：白化／黑化各 1/45、黃金 1/220，保底（save.varPity，每 35 尾沒出機率 +1 倍、上限 4 倍）；prepFish 時決定（魔王、練習、物品、特殊魚不出），價值 ×4／×4／×15；外觀只改共用模型的材質顏色，離開 fight/land/catch 自動還原。存檔 save.vars[sp]={albino,melan,gold}。圖鑑列表顯示已收集的圖示、詳細頁有三格、頂部統計；8 個新成就（var1/10/30/80、varGold1/10、varSet1/10）。tests/variants.test.js。既有的收集：魚種圖鑑、尺寸獎牌、成就、美景拍照、料理圖鑑、月鱗畫像、手記。效能：scratchpad/h/prof.js 用 CDP Profiler 抓主執行緒熱點。
- 2026-11-14 實物掃描破圖的根因：減面（meshopt simplify）會把掃描的碎塊 UV 接縫弄壞（滿身白斑／亂塊）。新流程 tools/bake_scan.py：原始高面數掃描取 700 萬個帶色點 → 幾何減到 4 萬面 → xatlas 重新展 UV → 每個貼圖像素投影回原始表面取色 → 2048 貼圖＋邊緣擴張；再 jpeg＋draco（scratchpad/gt/var.mjs jd）。已重烘：龍膽石斑、河豚、飛扁、鱖魚、塘蝨、海雞母、絲鰺、江鱈、海馬、斑點雀鱔、弓鰭魚。第二輪也已重烘（20 個，uid 清單在 scratchpad/sf/rb2.txt 格式：檔名 uid）：真鯛 96738994、黑鯛 865614b9、鸚哥魚 dac67238、青嘴龍占 7b56a350、正鰹 9431157b、土魠 517178970（與飛扁同檔）、黃鰭鮪 d4eeea97、鱸鰻 13fbb800、鬚鳚 19d18f71、紅甘 a8a9844f、鯽魚 61ec706d、線鱧 f00d3f9e、鯉魚 6b404d20、神仙魚 a5c0bb68、龍蝦 29a12f94、泰國蝦 0d66e123、北極紅點鮭 605079fc、浪人鰺 e6446df5、大眼海鰱 20b2d6ec、青魚 e46b8aa1。所有實物掃描都已改用重烘版本。
- 2026-11-14 龍膽石斑（grouper2）換成 ffishAsia マハタ 695731（原アオハタ掃描的 1024 貼圖碎塊太多，滿身亮點）；實物掃描材質統一半霧面（roughness≥.72、metalness 0、envMapIntensity .7），避免逆光反白；石鯛加 roll（原本肚子朝上）；洩力上鉤前面板移到右側、起鉤按鈕與蝦皮券上方。conv.mjs 支援 TEX=2048、ERR、JOIN 環境變數。
- 2026-11-14 洩力：改成連續滑桿（save.dragV 0–1；dcap=.66+.28v、收線倍率 .75+.45v），上鉤前顯示在 #dragDock（左下角），上鉤後搬回 #fCtl。手：c.js 從真實釣竿模型量出搖柄把手（realRod.knob）與線杯前緣（realRod.spool），捲線器錨點改到 REEL_S（以前停在舊竿 .125）；q.js 依搖柄在哪側決定哪隻手轉（目前左側→左手轉、右手握捲線器座），手腕角度參數在 window.__ARM（grip/crank 各手）。待手機確認角度。測試：scratchpad/h/arm2.js（本機 http.server 8766 + swiftshader，約 6 分鐘一輪）。
- 2026-11-14 走路手感：新增 src/walkfeel.js（window.WalkFeel），依實際移動距離推步伐相位：每步頭部下沉、換腳側晃與側傾、木地板腳步聲（WebAudio 合成，尊重 __SAVE.sound），停下時慢慢收住。接到標本館（hall.js）與小屋（w.js，取代原本原地轉身也會晃的 bobT）。潮間帶 tide.js 本來就有自己的步伐與泥沙腳步聲，沒動。標本館：標本降到視線高度、鏡頭依螢幕水平視角算距離。
- 2026-11-14 第 4 批：斑點雀鱔、弓鰭魚改用 MTSUichthyology 標本掃描（CC BY），標本原本彎成 C/U 形 → scratchpad/gt/straight.mjs（圓弧擬合後展開成直線，保持三角形方向）＋ flat2.mjs（沿身長分段抓中線，去掉上下/左右殘彎）。斑點雀鱔頭朝 −x、弓鰭魚頭朝 +x。江鱈用 ffishAsia マダラ（太平洋鱈，同為鱈形目）頭朝 −x；掃描 UV 碎塊太多，simplify 只能減到 10 萬面（0.79MB）。
- 2026-11-14 第 3 批真實模型：河豚（クサフグ）、飛扁（サワラ）、鱖魚（オヤニラミ）、塘蝨（ナマズ）、海雞母（オキフエダイ）、絲鰺（カイワリ）→ ffishAsia CC0，頭朝 −x；海馬＝RISDNaturelab 標本掃描 CC BY（原檔橫躺，轉檔時繞 z 轉 90° 立起，upYaw π）；白鮭＝Siika NikoNappu CC BY、鰱魚/草魚＝faerbogdan99 CC BY（頭朝 +z）。實物掃描全部移出 BAKED（之前誤留在裡面，會關掉縮圖造成遠處閃爍）。工具改放 scratchpad/gt/conv.mjs（清標記→simplify→JPEG 1024→draco）。
  沒採用：斑點雀鱔、弓鰭魚（MTSU 掃描是彎成 C/U 形的標本，游動會怪）；鬼頭刀、雨傘旗魚、小丑魚、擬刺尾鯛、劍旗魚（只有卡通或無貼圖）；吳郭魚、孔雀鱸、印度鯪、湄公河巨鯰、黃金鱸、哲羅鮭、江鱈、海鱺、變身苦、星點臭肚、曲紋唇魚、湖紅點鮭（找不到可商用授權的真實模型）。
- 2026-11-14 魚王換真實模型：大師挑戰 14 隻中，青魚、石斑、浪人鰺、大眼海鰱換成 ffishAsia CC0 實物掃描（頭朝 −x），巨骨舌魚換成 Sketchfab「Pirarucu」jriver1 CC BY（頭朝 +z）。已是真實模型：鱷雀鱔、鯰魚王、旗魚、大白鯊、黑鮪。仍是 AI 生成（Sketchfab 找不到可用授權的真實模型）：湄公河巨鯰（石佛）、哲羅鮭（冰湖之狼）、劍旗魚（夜行劍客；唯一候選其實是旗魚）、滄淵（神話生物，維持原設計）
  檢查工具：/tmp/simsite/fv.html?f=模型檔名,...（側視圖＋紅色箭頭＝+x）。注意 /tmp/simsite/models 是連結到倉庫 models/，下載測試檔不要放那裡
- 2026-11-13 介面：折扣碼小標籤只在一般釣魚畫面出現（面板、小屋、潮間帶、標本館、搏魚、起魚、劇情、水下都藏），位置移到右下拋竿鈕上方；小屋按鈕改成畫面最下緣一條半透明工具列（圖示在上、字在下，橫向 330×61px），提示文字移到上方 6 秒後淡出；新手釣魚提示在小屋／潮間帶／標本館不顯示
- 2026-11-13 抽獎伺服器上線：Render 服務 swamp-angler-promo（srv-dbrhsfk9v7es73cl54gg，新加坡，Free，Node 20，Root=server）。環境變數：FIREBASE_SA_B64（金鑰 JSON 的 base64，手機貼 JSON 會壞）、PROMO_CODES、PROMO_END。/status 回 open:true remaining:3；沒登入或假 token 抽獎回 401；CORS 只允許 onerkk.github.io；Firestore 規則只開 saves/{uid} 給本人，promo 與 promoUsers 前端讀不到。遊戲 a.html PROMO_URL 已填。
  使用者給的 Render API 金鑰只放 /tmp/sf/.rnd（不進倉庫），活動穩定後請使用者刪除；Firebase 金鑰內容出現在對話中，之後建議換新
- 2026-11-13 釣魚抽蝦皮折扣碼：伺服器在 server/（Node，firebase-admin 驗證 Google 登入、Firestore 交易；集合 promo/state、promoUsers/{uid}；每帳號最多中一次、間隔 12 秒、每天 300 次、高等級魚每天 6 次）。折扣碼只放 Render 環境變數 PROMO_CODES，絕不寫進倉庫。遊戲端 src/promo.js（開始畫面橫幅、右側「剩 N 份」、規則與得獎者名單（名字前兩字＋＊）、中獎全螢幕特效與複製）；d.js 釣到魚時呼叫 __PROMO.onCatch(sp)。a.html window.PROMO_URL='' → 部署後填上網址才會出現。
  使用者待辦：Render 新增 Web Service（Root Directory＝server）、環境變數 FIREBASE_SA／PROMO_CODES／PROMO_END；確認 Firestore 規則不允許前端讀 promo 與 promoUsers
- 2026-11-13 女鬼 A 方案（x.js）：白衣女鬼 ghost.glb 加 wetGhost 材質（越往下越濕越暗越亮、髮尾濕、水往下流的反光、去色灰白）、身上 60 顆水滴往下滴進湖起漣漪、浮上來改成一頓一頓。獨立頁 /tmp/simsite/gw.html 確認著色器可編譯。
- 木船進水：f.js 船艙水線遮罩改成照船身輪廓（水線以上 0～0.32m 的頂點切 28 段取半寬、相鄰取最大、內縮 4cm）做的形狀，取代橢圓。離線量測：艙底 y=-0.18（在水面下）、半寬最寬 .77m
- 2026-11-13 獨木舟換成木船：models/canoe.glb ＝「Wooden Boat」donnichols CC BY（拿掉兩支槳、貼圖轉 JPEG、draco，875KB；原檔船頭在 +z，載入時轉 π）。f.js 改成等比縮放長 4m（寬約 1.55m），水線遮罩 .62×1.72，碰撞盒 ±.75。z.js 小屋碼頭邊的展示船也用同一檔（等比 2.8m）。貞子：有版權，已婉拒，提供原創幽靈造型（加強現有白衣女鬼或另找原創模型）兩個選項待使用者回覆
- 2026-11-13 使用者三件事：(1) 漁獲簿頁（o.js #ledger）橫向被切掉→橫向時書高＝視窗高、頁面可捲、開著時藏拍照鈕；(2) 起鉤量表太慢、大魚跟一般魚差不多→整段 1.25s×win×難度×0.8^稀有度（最短 .45s）；(3) 女鬼全身一樣綠→x.js 自發光只在臉（vGlowH>.84）、脖子漸暗、身體 .015，加邊緣冷光、衣服去色；綠點光改成只照臉 1.8m、不規則閃（未實機確認，測試站難觸發女鬼）
- 2026-11-13 起鉤難度（使用者：現在怎麼拉都會中、應依魚種不同）：另一個工作階段（372c503）把起鉤改成「浮標一沉就按＝必定完美」。i.js hookTiming 加「試探期」early（稀有度、警戒 f.win<1、難度、每次 ±25%）、完美窗隨稀有度變窄；hookResult 回傳 early（太早＝錯過並提示）；量表多一段紅色 #hz0。tests/hook-timing.test.js 改寫（5 項通過）。範例（標準難度）：吳郭魚 試探 .15s 完美 .60s；鯉魚 .26s／.17s；魚王 .41s／.10s
- 2026-11-13 泥灘遠景（tide.js「遠景」區塊）：消波塊 240 個（models/tide/tetrapod.glb，Akihiko Tarutani CC BY，InstancedMesh，岸邊 z≈58～62）、蚵棚竹竿 9 排×44 支＋橫竹（InstancedMesh，z −22～−41）、擱淺小船兩艘（sampan_blue.glb Godot2000、rowboat_green.glb donnichols，CC BY）；泥色調亮。作者標示還沒加到設定頁。
  未驗證：測試站裡 window.__TIDE 改成延遲建立（另一個工作階段的提交 372c503），舊的 __TIDE.enter() 測試方法失效，畫面沒看到
- 2026-11-13 泥灘：上下拖曳改成抬頭低頭（pitch −1.15～.45），走路改用左下 #tdWalk 前進／後退按住鈕；地形退回 220 格（300 格 FPS 59→18）；天空穹頂與霧最低亮度 .22／.2（傍晚不再一片炭灰）。
  「真實」還差：天空是平的灰、地平線一條直線沒有遠景（蚵仔寮應有遠方堤岸、蚵棚、竹竿、漁船）、泥色偏黑
- 2026-11-13 蚵仔寮泥灘「不真實」：tide.js 水邊加細微高低差（泥面紋理＋細雜訊，水邊不再沿著 0.9m 網格走直線）、濕泥粗糙度 .16→.27、法線強度 1.1→.75、環境反射 .45→.75、地形 220→300 格。
  未驗證：測試站進泥灘（window.__TIDE.enter()）後截圖指令卡住沒有完成（swiftshader 太慢），畫面沒親眼看到。另外截圖裡天空很暗：天空穹頂顏色＝.06＋.94×白天亮度，使用者當時可能是傍晚，未確認是不是錯誤；沙蠶的泥條（coil）出現在水面上也還沒處理
- 2026-11-13 穿模根治：b.js 第一人稱圖層（VM=2）。鏡頭父層級上掛的物件（釣竿、捲線器、realRod）與 userData.viewmodel 的物件（q.js 雙手）每 30 幀標到圖層 2；主畫面＋TAA＋光束畫完後 clearDepth、camera.layers.set(2) 再用 radiance.render 畫一次（背景暫時拿掉）；所有燈 enable(2)。出錯會設 window.__noVM 退回。測試確認：轉到 ±0.95 時竿子畫在座椅前面。
  未解：測試環境裡在船上的釣位看不到雙手（加圖層之前就這樣），使用者影片裡有手，原因未查
- 2026-11-13 使用者：水花「太假」不是太大（大的水花比較有感覺）；手還是穿模。
  · 穿模：影片顯示是手臂與竿子往船頭轉時穿過靠背座椅（座椅靠背 z 1.3～1.4、釣位原本 z 1.75）。釣位移到 z 2.15；轉頭上限 ±0.95 rad 時竿子都在座椅外（截圖確認三個方向）。注意：這次截圖裡沒看到手臂（只看到竿與捲線器），原因未查
  · 水花：wake.js 動態模糊改用「相對於船」的速度（uBoatV），以前船速十幾 m/s 時靜止的水全被拉成發亮長線；水團用雜訊撕成不規則邊緣、透明度提高；小船水花高度與量調大。還沒親眼看到：測試裡模擬油門（dispatch keydown KeyW）船沒有動，boatV 只有 0.5，原因未查（可能是 updateKayak 的 can 條件）
- 2026-11-13 小船後續（已上線）：釣位改船中線 (0,1.75)（x=.27 時手肘低過舷緣、穿過插竿座）；Scout_Base／Other_01 換成 MeshPhysicalMaterial 清漆（clearcoat .85、粗糙度×.55、envMap 1.45），共用材質用 seen 對照表一起換；
  wake.js 依船長縮放（Lb/26）：船頭水花矮、量少，大船的白水幕改成小船滑行時船舷兩側貼水面往外甩的低水簾，新增船外機雞尾巴水柱，破浪越過船頭量×.3、高×.42，航跡變窄；極速 22→16.5 m/s（32 節），引擎聲換算跟著改。水花未截圖驗證（測試環境開船畫面太慢）
- 2026-11-13 使用者影片「材質反射不真實、看看有無其他錯誤」：根因＝原檔把 Scout_Base／Other／滅火器標成 alphaMode BLEND，GLTFLoader 會設 transparent＋depthWrite=false → 遠的面蓋過近的面（中控台背面透出前面的 Scout 字、零件像浮在半空、整艘船發白發平）。m.js 改成不透明＋alphaTest .5、envMapIntensity 1.15。白天截圖確認：魚探、羅盤、Yamaha 儀表、方向盤、杯架、置物蓋都正確遮擋、有反光
- 2026-11-13 使用者問駕駛座眼前的橫桿：那是擋風玻璃上緣扶手（高 1.6m），實船也有。真正的錯：駕駛座 z=.55 貼在中控台背面（中控台 z −.3～.5、靠背座椅 z .9～1.4），已改 z=.72；船殼所有材質都是雙面畫，從船內看到外殼背面＝船名、註冊號碼、Scout 字樣左右相反 → Scout_Base／Scout_Other 背面改畫白色內襯（m.js onBeforeCompile，gl_FrontFacing）。夜間截圖確認：中控台儀表在正確的一面、扶手在畫面上緣、沒有反字
- 2026-11-13 使用者選 B：船換成「2004 17' Scout - Center Console」（BoatUS Foundation，CC BY 4.0，uid 185e7c1dbf254b57b42b1979c45e4117）。
  轉檔：/tmp/gt/strip.mjs 拿掉拖車（材質 Scout_Trailer）→ simplify 0.42 → /tmp/gt/tojpg.mjs（無透明的貼圖轉 JPEG）→ draco：12.3 萬面、3.8MB（models/yacht.glb）
  m.js attachYacht：真實尺寸全長 6m、船身置中原點、吃水線 H*.19；Glass 材質改透明；不再放道具。yacht-layout.js：釣位 (.27,1.7) 船尾右舷、駕駛座 (0,.55) 中控台後，艙底板 y≈.11
  已截圖：釣位看得到右舷、船外機 Yamaha 90、滅火器；駕駛座看得到中控台、儀表、擋風玻璃
  未確認：航行速度（目前上限 22m/s≈43 節，17 呎 90 匹實船約 30～35 節）、艏浪航跡位置、抄網位置、船身晃動幅度（小船應該比大遊艇晃得多）
- 2026-11-13 使用者回饋新遊艇「根本不真實」「釣魚時穿模」：
  · 已上線：釣位退到 x=.25（舷牆在 x≈1.4，原本 x=1.0 手臂和竿子穿過欄杆）；m.js attachYacht 依材質貼圖平均色分類換質感（玻璃深色反射、白漆亮面、黑色船身漆、灰色五金金屬、柚木緞面）；道具移到左舷
  · 根本問題沒解決：Yacht II 是 AC3D 來源的中模，29 個材質都是小色塊貼圖、沒有法線／金屬貼圖，第一人稱近看細節不夠。真正要寫實得換高細節模型
  · 候選（Sketchfab，CC BY，BoatUS Foundation 的駕船訓練模擬器用模型，甲板與駕駛台細節完整）：285 Conquest Boston Whaler（61e2b2fae81b4e858b401ce7ccc8d8d2，28.6 萬面，釣魚快艇）、2004 17' Scout Center Console（185e7c1dbf254b57b42b1979c45e4117，38 萬面，帶拖車要去掉）、212X Yamaha（df598113531f4c74ac48c6e0a530b6c0）；Riva 木質快艇（91f0f11ba42b4000abf788d54d73b9b1，32.6 萬面）。等使用者選
- 2026-11-13 新遊艇已上線：models/yacht.glb 換成 Yacht II（gogiart，CC BY 4.0，9.7 萬面、1.2MB；舊的 Frickie's yacht 在 git 歷史裡）。
  m.js attachYacht：obj.rotation.y=π、下沉 H*.128、不再 dressYacht／addMarineHardware，只呼叫 addMarineProps(T,wrap,null)（前甲板：魚箱、工具箱、水桶）
  yacht-layout.js：yachtDeckHeight 改成任何水平面（|n.y|>.8，這個模型甲板面法線朝下）、可指定起始高度；站位 釣位 (1.0,−0.5) 甲板 1.61、駕駛座 (0,2.4) 甲板 3.64
  tests/yacht-layout.test.js 已改成新船的正規化與站位（保留「站著往外看 15 公尺內不會被船擋住」的檢查，通過）
  已截圖：釣位（前甲板右舷，看得到舷牆、白色欄杆、柚木甲板）、駕駛座（上層甲板往船頭看，前甲板、繫纜樁、魚箱）
  未確認：從外面看的吃水線、航行時艏浪與航跡的位置、引擎聲與破浪水花是否對得上新船身、抄網起魚的位置（舷牆比舊船高）
- 遊艇替換（下一輪直接做，座標已量好）：Yacht II by gogiart（agt14032013），CC BY，uid dadc775d1d044aee9f6744fa7b47648e；轉檔：gltf-transform simplify --ratio 0.4 --error 0.0008 → resize 1024 → draco（9.7 萬面、1.2MB；/tmp/sf/yacht.glb，容器重置要重抓）
  預覽工具：/tmp/simsite/yv.html＋/tmp/yv.py（用遊戲同一套正規化：最長邊縮成 26m、z −4.5～21.5、畫 2m 格線的俯視與側視）
  量到的（模型原始朝向，正規化後）：原始尺寸 x22.7 y39.3 z105.2（長邊在 z，不用轉 90°）；**船頭在 +z（21.5）、船尾在 −z**，遊戲要船頭在 −z → 要再轉 180°（遊戲座標 z' = 17 − z、x' = −x）
  外框 x±2.81、y −0.97～8.74；吃水線（黑色船身與米色船底交界）約 y≈0.27 → 下沉量用 H*.13 左右再微調
  甲板高度（原始朝向，由上往下打）：上層柚木大甲板 y≈3.92（z −3～15，船尾端放著小艇）；駕駛艙屋頂 z 7～13 高 5.0～6.5；前甲板（船頭）z 17～21 高 1.87～2.13；船尾下層甲板被上層蓋住（約 y 1.9，要從 y 3.5 往下打）
  建議站位（遊戲座標）：釣位＝前甲板右舷 x'≈1.2、z'≈−2（原始 z≈19），甲板約 1.9～2.1，面向右舷；駕駛座＝上層甲板駕駛艙前方 x'=0、z'≈1.7（原始 z≈15.3），甲板約 3.8，面向船頭
  要改：m.js attachYacht（檔名、轉 180°、下沉量）、yacht-layout.js（站位；甲板高度判斷不能再靠材質名 material_3，改成法線朝上＋可指定起始高度）、marine.js（新船不套 dressYacht、不加甲板五金；道具改放前甲板與駕駛位旁）、m.js RCREDIT 把「Frickie's yacht / dannzjs」換成新作者
- 2026-11-13（接續被中斷的那一輪）已上線：
  · 換地點等新照片（h.js W.photoReady、d.js fadeOutWhenReady）——/tmp/trav1.log 驗證：湖→近海，黑幕等到照片好才拉開，uPhoto 最後是 1
  · 釣竿改用「Canna Da Pesca」by topfrank2013（CC BY 4.0，uid f8031fbbea9a4a9fbd3ab23ee6334c00，models/rod_real2.glb 4MB，無骨架）。c.js realRod：載入時把每個頂點換成（竿上位置 s、往捲線器側、往旁側），頂點著色器用 uRodPts（＝pts 曲線）擺回去，任何釣竿模型都適用；REEL_S=.185（手握處）。舊的 rod_real.glb（ergin3d，骨架版）已移除
    已截圖：軟木握把穿過拳頭、捲線器在手旁、彎曲時竿身跟著曲線。未確認：實機上手指與握把的細部貼合、捲線器握把不會轉、裝備升級不再變色
- 2026-11-13 使用者回報兩件事（都還沒修好上線，嘗試存在分支 wip-rod-photo）：
  1. 海上出現湖邊樹林：根因確定——h.js setPhotoHook 在新地點照片還沒載好時 return null，天空沿用上一個地點的照片；d.js fadeOutWhenReady 只等 3 幀。分支上的修法：W.photoReady(hour)、黑幕最多多等 10 秒、沒載好時 uPhoto=0 先用程式天空。還沒驗證（測試跑到 window.__goSpot(5) 之後沒有輸出，原因未查）
  2. 手沒握在真實釣竿上：骨架連線不是握把中心線。分支上改用頂點算中心線（握把尾端與捲線器上方竿身兩處的中心連線）、捲線器對到 s=.125，結果竿子變得巨大且位置錯——推測蒙皮網格的頂點座標不能只乘 mesh.matrixWorld（要用 SkinnedMesh.boneTransform 取靜止姿勢位置）。下次先在頁面裡印出 tmin/tmax/tReel/k 再調
  3. 遊艇：Yacht II 已下載並轉好（/tmp/sf/yacht.glb，9.7 萬面、1.2MB；容器重置要重抓 uid dadc775d1d044aee9f6744fa7b47648e）。現有遊艇是 Sketchfab「Frickie's yacht」＋ m.js attachYacht（正規化成長 26m、船頭 −z）＋ yacht-layout.js（釣位 x2.12 z15、駕駛座 x.6 z10，甲板高度靠材質名 material_3 判斷）＋ marine.js dressYacht（依材質名換船用材質）；換模型要改這三處
  測試注意：/tmp 測試站的主程式要重試三次才載入（載入器會核對版本標頭），每次開頁多約 10 秒；rod2.py 這類多步驟測試要給 700 秒以上
- 2026-11-12 Sketchfab 下載管道可用：使用者提供 API token（不要寫進倉庫；容器裡放 /tmp/sf/.tok，重置後請使用者再貼一次或重新產生）。
  用法：GET https://api.sketchfab.com/v3/search?type=models&q=…&downloadable=true，下載 GET /v3/models/{uid}/download，標頭 Authorization: Token <token>，回傳 glb／gltf 的短效網址
  · 已上線：真實釣竿 models/rod_real.glb（「Fishing Rod, Rigged and Animated」by ergin3d.com，CC BY 4.0，uid 78991bf44cf54acb8660bef317d72c7a；10 節骨頭 Bone001..010 沿 +X）。c.js realRod／poseRealRod：沿用 pts 彎曲曲線，每幀把骨頭擺到曲線上；載入成功才藏掉程序竿，擺姿勢出錯會退回程序竿。
    已確認：靜止時握在手上、捲線器在手下方。未確認：大彎曲（搏魚）時骨頭有沒有扭、竿色（已把環境反光降到 0.3）、捲線器握把不會轉、裝備升級不再改變竿子顏色
  · 候選（已看過縮圖，都是 CC BY）：遊艇 Yacht II dadc775d1d044aee9f6744fa7b47648e（21.8 萬面）、Motor Yacht a9bc45ee36c04987b59c029862ee0d3b（60 萬面）；浮標 1228159338c74666aabdc0acd54f8ab6（已轉成 /tmp/sf/float.glb 2MB，未使用：原本的浮標做得很細，換掉效益低）；金屬餌桶 97195a30f56443e18e14729bb3718832；珊瑚礁實景掃描 4f134339…／0051900d…／109f3290…
- 2026-11-12 真實度（使用者：主要需要真實模型）：
  · 標本館地板、牆、天花板、桁架改用 Poly Haven 實拍木料（models/home/wood_floor_deck／wood_plank_wall／roof_planks／dark_wood 的 _diff／_nor／_rough.jpg；地板、屋頂、桁架原圖偏橘紅，已用 PIL 降彩度壓暗）——截圖確認
  · 水族箱底櫃換真實櫃子：試過 modern_wooden_cabinet（2.44×0.68×0.68，要拉伸深度 1.7 倍），載入後沒有套用上去（場景裡找不到它的網格，也沒有錯誤訊息，原因未查），已還原，沒上線。dining_table 是鋪格子桌布的桌子，不適合
  · Smithsonian 開放 3D 的搜尋查不到釣具；Poly Haven 沒有釣竿、捲線器、浮標、遊艇、門
  · 需要使用者：Sketchfab API token（設定 → Password & API）或直接上傳 glb：釣竿＋捲線器、浮標、遊艇、木門、水族箱底櫃
- 2026-11-12 FPS 三項上線（main）：
  · lod.js 緩衝帶錯誤：一開始就落在「切換距離～再遠 15%」的物件永遠停在原檔。修正後浮萍灣實測（同一批物件）683,510 → 518,542 三角形；20～23 公尺的樹樁 62k→22k、枯木 83k→10k、岩石 16.5k→5.8k。近處（距離減掉外接球半徑後 <7m）仍是原檔
  · godrays.js 鏡頭靜止時每三幀重算：凍結時間、同一個 evaluate 裡連續 W.render() 比對，完整→沿用差 0.005/255、沿用→完整 0.000，有無光束差 0.648 → 畫面一致
  · d.js 開始畫面載入期間背景每三幀畫一次（introEl／__introTick）：沒有錯誤，實機觀感未確認
  量測方法：/tmp/lodq4.py（等枯木樹樁載入後列出每個物件用哪一版）、/tmp/fpsv.py；比較畫面要在同一個 evaluate 裡連續 render，否則水面動畫會蓋過差異
- 還沒做：小屋水族箱底櫃與門換真實模型（尚未評估有沒有不變形的合適模型）；月光灣、近海、冰湖的每幀負載還沒量；TAA 與光束在實機佔多少 FPS 要等使用者回報
- 2026-11-12 實物掃描道具上線（marine.js 共用 realProp／seatProp）：
  · 碼頭 c.js dockProps：水桶、魚箱＋漁夫帽、工具箱、平放救生圈、橡木桶（板面 y=.88；已截圖確認水桶、魚箱、救生圈貼在板面上）
  · 冰湖 t.js camp：折疊木凳、保溫瓶、木桶、鐵桶爐（跟著冰洞位置與朝向；已截圖確認木桶、木凳在冰面上）
  · 遊艇 marine.js addMarineProps（往下打到甲板表面）：駕駛台望遠鏡＋探照燈、前甲板救生圈、釣位旁魚箱／工具箱／水桶、後甲板救生衣＋救生圈。8 件都有載入；只看到駕駛台桌上那一件，其餘位置還沒親眼確認（船頭 −z、船尾 +z；駕駛座 z≈10、釣位 z≈15 x≈2.1）
  · 標本館入口：青銅鯨魚像、橡木桶上的青銅鯊魚像（未截圖確認）；名牌座酒桶與吊燈已截圖確認
  測試截圖要直接抓 3D 畫布（W.render() 後 toDataURL），用 page.screenshot 會被新手教學蓋住
- 還沒做：小屋水族箱底櫃與門換真實模型；FPS 分支 wip-fps（光束每三幀重算、開始畫面降頻）驗證後合併；倒木／樹樁遠近簡化沒生效的原因；釣竿、捲線器、浮標、遊艇船身需要使用者提供模型
- 2026-11-12 真實模型替換（使用者要求：能用真實模型的都換掉）
  盤點（執行期掃描：幾何是 Box/Cylinder/Sphere… 這類基本形狀的物件）：
  · 戶外每張地圖都有：釣竿＋捲線器（78 個基本形狀，第一人稱永遠在畫面上）、浮標（8）、蜻蜓（3 隻 ×6）
  · 遊艇：甲板五金（34）；yacht.glb 本身是低面數造型模型
  · 小屋：水族箱與木製底櫃（52）、牆上釣竿架（26）、門（7）、另一組 2.5×0.5×0.5（7，未辨識）
  · 標本館：名牌座（方塊）、投射燈（圓筒）→ 已換成 Poly Haven 實物掃描 wine_barrel_01、hanging_industrial_lamp（models/home/，glTF-Transform 4.5.1：resize 512 → draco）
  Poly Haven（CC0，521 個模型）沒有的：釣竿、捲線器、浮標、遊艇、冰鑽——要請使用者從 Sketchfab 下載 CC-BY 模型上傳，或另找來源
  Poly Haven 有、可拿來當真實道具的：lifebuoy、life_jacket、ocean_buoy、lateral_sea_marker、portable_searchlight、metal_toolbox、plastic_crate_01、wooden_bucket_01、wooden_barrels_01、modular_wooden_pier、fishermans_hat、fish_knife、binoculars、seadogs_compass、vintage_radio_transceiver、modified_thermos、folding_wooden_stool、barrel_stove、bronze_shark_statue、bronze_whale_statue、lambis_shell（lifebuoy、portable_searchlight 原檔已下載到 /tmp/ph，容器重置要重抓）
  轉檔指令：npx @gltf-transform/cli@4.5.1 resize in.gltf r.glb --width 512 --height 512 && npx @gltf-transform/cli@4.5.1 draco r.glb out.glb
- 2026-11-11 卡在開始畫面：jsDelivr 對超過 50 MB 的倉庫回 403，CDN 路徑已全部停用（a.html __CDN.on=false、build.sh 載入器只走本站：重試三次→script 標籤→顯示重新載入按鈕）。推送流程不必再做「Pin game scripts」那一步
- 雲端存檔第二版（y.js，2026-11-11）：存檔壓成字串欄位 m2s（gzip+base64；測試帳號 t2s），備份 m2p、每日 m2d0..6；讀取新舊欄位取高分；上傳有 20 秒逾時、失敗顯示原因並重試、每次開遊戲第一次上傳後讀回核對；登入讀不到雲端就重試且不上傳；dirty 改節流（6 秒內必送）；開始畫面 #cloudLine 與設定頁顯示同步狀態、設定新增「立即同步」；舊格式欄位在新格式核對成功後清掉。
  驗證工具：/tmp/cloud_e2e.py（假 Firebase＋會檢查 1MiB／40000 索引上限的假伺服器；容器重置後要重寫，做法：route gstatic firebase-*-compat.js 回傳假的 firebase 物件，expose_function 當伺服器）
  注意：測試腳本裡不要用 pkill -f／pgrep -f 比對自己命令列裡出現的字串，會把自己的 shell 殺掉
- 雲端存檔第二版七個情境全部驗證通過（登入上傳、連續存檔、失敗顯示與補傳、清除瀏覽紀錄後救回、換新手機、登入讀不到雲端、舊格式轉換；皆無重複重新整理）
- 遊艇引擎聲 Snd.engine(on,spd,thr)（d.js，程序合成；駕駛座才發動，updateKayak 每幀更新）
- 待做：FPS（登入畫面與各地圖）——使用者 2026-11-11 要求，先量測再改
- 第一次進入卡頓：新增 window.__WARM（b.js）——所有 GLTF 模型載完立刻在 4×4 小畫布畫一次把幾何送上顯示卡、貼圖 initTexture；TextureLoader 載完（下一個 tick）initTexture；GLTFLoader/TextureLoader 在 d.js 全域包裝。已有：REALDONE 時全場 compile + initTexture、換地點 compile 暖身
- 根治套用存檔被蓋回：c.apply 先換掉記憶體存檔並鎖住 persist／push（__SAVE_LOCK）再重整；已測 restoreBackup 重整後維持 Lv63
- 雲端存檔保護（y.js push）：登入後讀回比對前不上傳（pulledUid）、本機等級低於雲端任一份就拒絕上傳（cloudLv）、每天第一次上傳把雲端舊份存成 daily<星期>_save（7 份）；救回存檔列出每日備份。Google 登入只用彈出視窗（不再 redirect）
- 直向／橫向：manifest 改 any、設定「畫面方向 自動／直向／橫向」（screen.orientation.lock，需全螢幕，切換時自動開全螢幕）；橫向版面沿用既有 landscape CSS，已量測不重疊
- 大眼鮪模型肚子朝上：m.js RFISH 新增 roll 選項翻正；全魚種背暗腹亮自動檢查，只有大眼鮪是反的
- FPS 第一步：小屋陰影改為有變化或每 2 秒才重算（原每秒 20～30 次）、最大邊 <0.6m 的小物不投影。下一步：離開地點釋放資源、預先編譯著色器
- 海報右上角霜汐拍立得（最近收到的月鱗畫像、膠帶斜貼、n/8）
- 舊存檔主線補記已上線（v.js，st.backfill 只做一次；條件：有 grand 且打過滄淵或 Lv30+；安靜補記、獎勵補發；後日談不補）
- TAA 已上線 src/taa.js（高畫質、設定可關）：鏡頭靜止才抖動累積（Halton 2,3、YCoCg 鄰域裁切、混合 0.12），鏡頭一動立即只用當下幀
- 標本館 src/hall.js：獨立場景、◀▶ 切換＋搖桿走動、真實大小吊掛（吊繩打到魚身）、標本皮膚用顏色貼圖算法線＋亮光漆材質、家具擺設（沙發、書櫃、吊燈、壁燈、盆栽、寶箱）、鋼琴背景音樂、每隻標本上方投射燈、整體加亮、油燈移到沙發旁邊桌、牆上畫框（月鱗畫像）、固定曝光（不受外面夜晚影響）、可用家具上方提示牌、小屋 1m 以上標本全移到標本館、家具可用（沙發與腳凳坐下、書櫃翻手記、寶箱、油燈與吊燈開關燈，共用小屋家具效果）
- 標本依真實長度：≤1m 前牆木板（依長度排兩排）、>1m 天花板吊掛（五條吊掛線，最低點 ≥1.65m、鰭展不穿牆）；放不下的巨物寫在牆上紙條。下一步：蓋「標本館」（高天花板大廳）掛大白鯊、旗魚這類巨物
- 戰績海報 v2：主角魚改選與所在水域一致的最大漁獲、下緣沒入水面、依場景亮度調暗。主角魚放進真實 3D 場景拍已完成（根因：直式截圖從上方 30% 裁，只裁到天空；鏡頭改為暫時拆下來直接 lookAt）
- 稱號加成（o.js TITLE_FX，顯示中的稱號生效，1～5 星）：金幣、經驗、張力、收線、魚體力、Boss
- 小屋漂浮：settleOn 從上往下打到家具真正的表面；盆栽改放櫃旁地上
- 14 隻 Boss 起魚展示全部自檢：起魚時視角自動抬到魚整條在水面上；拉近改為每幀從原位置重算
- Boss 展示飛到天上／不見：liftAbove 量到 Boss 光暈 Sprite → 只量魚身網格；低於水面時沿視線把魚拉近（畫面位置不變），不夠才少量上抬。已用大白鯊 6.8m、旗魚 4.1m、滄淵 3.2m 在遊艇上驗證
- 天賦點數改成越高級越貴（1～3 級 1 點、4～6 級 2 點、7～8 級 3 點，全滿 77 點）；舊存檔超過自動免費退回
- 獎勵畫面排隊 __whenFree（漁獲簿、月鱗畫像共用；漁獲卡／結局／過場／面板都關了才播）
- 大型魚展示位置已量：在名稱標籤與漁獲卡之間
- 新開放還沒點的進階天賦顯示「新」
- 月鱗畫像 8 張已放入（media/mergift/mg01～08.jpg）
- Boss／大型魚展示時沉到水面下看不見：liftAbove 讓展示中的魚整條在水面以上（已修）
- 大型魚（Boss、鯊魚、旗魚）展示時掉到水面下看不見：liftAbove 讓展示中的魚整條在水面以上（已修）
- 水花改成細水絲（沿速度拉長的半透明水滴）＋水霧，已上線待實機
- 主畫面第三列（⭐ 天賦＋👑 大師挑戰）排在按鈕列正下方、算進 --hudY，下面提示自動往下（實機待確認）
- 挑戰成功《漁獲簿》翻頁動畫已上線（等漁獲卡收起才播）

- 2026-12-25 環繞音效（第 1 段，已上線）：`src/spatial-sound.js`＝引擎（聽者＝鏡頭；HRTF 方向、距離衰減＋空氣吸收、岩壁遮蔽、音速延遲、六條依岩壁實距算的回音＋洞穴／峽谷殘響；持續音每幀報到、最多 11 條、單發 9 發、解碼上限 44MB）；`src/soundscape.js`＝哪裡有什麼聲音（浪在最近三面岸壁、瀑布在落水點、海鷗跟著畫面上的鳥、滴水、蝙蝠、企鵝、熔岩口、冰層低鳴、引擎三段錄音依轉速交疊、船殼水聲、鳥獸棲位依時段）；`src/sound-bank.js` 與 `sfx/scene/s_*.mp3` 由 `tools/sound/cut.py` 從 50 份 CC0 實地錄音＋1 份 NOAA 公眾領域錄音剪出，來源表在 `sfx/scene/README.md`。
  合成的蛙、鳥、鷹叫與底噪已拿掉（錄音到了就把 `hiss` 整組關掉）；`scene-sound.js` 只剩道具聲與回憶過場。設定裡有「環繞聲：耳機／喇叭」（`save.hrtf`）。
  驗聲音的方法：把 `AudioContext` 換成 `OfflineAudioContext`，每 .1 秒 suspend 一次讓遊戲走 .1 秒，再把輸出畫成頻譜圖看左右音量；新增聲音先照這樣量，不要憑感覺調。

- 2026-12-25 場景（第 2 段）：
  - `src/shores.js`＝湖岸山林與冰湖雪山：極座標地形（岸線 → 林地 → 稜線 → 遠山，半徑 1 公里），樹用 grove.js 的掃描樹（`WON.plantArrays`），岸邊蘆葦、灌木叢；冰湖同一套公式另一組參數，`X.uSnow` 讓樹與地面積雪。分批生成（黑幕時每幀 26ms、平常 6ms），抵達判斷多一項「岸邊樹林」。原本的合成樹與遠岸土丘（coveGrove／distantShore）已刪；`coveTrees` 只剩位置表。
  - 霧色：湖與冰湖取前後 37 度平均（`hazeSpread`），遠山不會有直線；水上秘境照舊。
  - 木船：`shadeCanoe` 用 dark_wood 依船身公尺座標補近看木紋（頂點屬性 aBoat）。
  - `src/palms.js`＋`tools/wonders/palm.py`＝椰子樹；`src/corals.js`＋`tools/wonders/coral.py`（coral.mjs、coralsimp.mjs 放到 WONDER_NODE 跑）＝五種珊瑚，種在 REEF 表裡的秘境與近海礁岩。航行圖多解一個水深通道（cell 第 3 格）。`mat.userData.clearWater`＝清澈海水的衰減。
  - 測試 `tests/scenery.test.js`。`check-boat-view.py` 會等 `__SHORE.ready()`。

- 2026-12-25 場景（第 3 段）：玄武岩洞洞頂細縫補好（`sealRoof`：柱後墊一層岩體）、洞內加水面反射的藍綠光；冰湖冰面改風雕雪脊、雪的邊界變清楚、雪面貼圖兩種尺寸輪流看不出重複（t.js，注意 three 的 CubeUV 片段把 r0、r1、v0、m0… 定義成巨集，著色器變數不能用這些名字）。

- 2026-12-25 岩石全面換成實地掃描（第 4 段）：
  - `src/rocks.js`＝全遊戲唯一的石頭來源：`loadRocks(T,'lake'|'reef',…)`（同一套只下載、上傳一次）、`placeRock`、`fitRock`（塞進指定外框，碰撞盒不變）、`rockField`（一大片、三級精細度、只送畫面扇形內）、`rockSkin`（水線水痕、藻、潮間帶黑帶、深處融進水色；給 `extra` 會加遠方霧色）。石頭寬度＝1。
  - 素材：`tools/rocks/`（reef.py 從海岸掃描沿描好的輪廓切出七顆＋重烘貼圖；lake.py 七顆灰岩；textures.py、pack.mjs；proxy.py 產生月光灣替身的取樣）。輸出 rock_lake.glb、rock_reef.glb、models/lod/rock_*、models/tide/rubble.glb。
  - 用到的地方：湖岸石堆與碎石（h.js）、月光灣六石（p.js，外框與舊的相同所以航道不變）、近海礁岩（j.js，到釣點才下載，`SEA.reefReady` 列入抵達條件）、環礁（wonders.js `placeRocks`，位置在 atoll.json 的 rocks）、水下鏡頭（e.js `bedStones`）、潮間帶堤腳（tide.js `tideRubble`）、結局（z.js）。演出與水下鏡頭要用 `material.clone()` 重新 `rockSkin`：主場景那份已交給水面繪製，水下部分會被丟掉。
  - 小屋水族箱造景仍用 rock_moss_set_01（自己的貼圖）。
  - 遠山霧色：時間或地點跳掉時立刻重畫（`drawHaze`），否則演出切鏡頭有半秒遠山會發白。
  - 離開釣點被拒時照實說原因（`busyNote`）。橫向時霜汐字幕讓到航行指引下面。
  - 測試：`tests/rocks.test.js`；`check-shop.py`、`check-moon-assets.py` 已改成配合現在的下載與抵達流程，全部通過。

- 2026-12-26 標本館重做成「湖海標本館」（第 3 段）：每件標本一座拱形生態窗（背景＝遊戲自己的水下場景 `models/hall/dio_*.webp`，依魚的棲地選 `waterOf`）、深藍牆、天窗水紋光、地面倒影（`drawMirror`，低畫質關）、打光柱、解說牌（`plate`）。
  做法與重做指令在 `tools/hall/README`。走到標本前面時搖桿與名牌淡掉（`.look`）。測試 `tests/hall-gallery.test.js`、`tests/myth-models.test.js`。

## 待做（依序）
1.（進行中：已做小屋陰影有變化才重算、小物不投影、戶外靜止時陰影 0.5 秒一次、換地點與新模型載入後預先編譯著色器 window.__warm）全面 FPS 優化（不減特效，優化不必要計算）：診斷顯示資源累積（lake→sea→ice→home 幾何 113→431、程式 238）、長任務來自著色器編譯與貼圖上傳、小屋陰影圖每秒 30 次、potted_plant 卵石 32k 三角形投影。下一段先做：靜態場景陰影改成有變化才更新、離開地點釋放幾何貼圖、預先編譯著色器、裝飾物不投影
0.（已完成 god rays、TAA）畫面技術移植（參考 VictorZakharov/threejs-nanites，WebGPU 專案，只移植 WebGL 能做的）：
   a. 後處理骨架：主畫面改畫進半浮點 RT（含深度貼圖），最後一次合成到螢幕；只在高畫質開
   b. 螺旋式光束（god rays）：半解析度、從每個像素往太陽螢幕位置走 40 步，累加深度=遠平面的天空、越近太陽越亮、每步衰減 0.97；疊在色調映射前；小屋窗戶光束同法（以窗為光源）
   c. TAA：Halton(2,3) 抖動、用深度與上一幀相機重投影、YCoCg 3x3 鄰域裁切、感知空間混合；解決草、水面、細枝閃爍
   d. 霧色取天空在視線方向的顏色（我們已有實拍全景，做法相同）
   e. 遠處樹木 impostor、Nanite 叢集 LOD、軟體光柵化：依賴 WebGPU compute，不移植
4. 水花外觀實機調整

## 測試工具（不在儲存庫）
- /tmp/sim.js、/tmp/cal2.js、/tmp/verall.js：用 d.js 真正的 updateFight 模擬 Boss 對戰
- /tmp/mksite.sh：測試站（加 __EJUMP、__WAKE 掛鉤，正式版沒有）
