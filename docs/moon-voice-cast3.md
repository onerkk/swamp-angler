# 月光灣對話與國語配音更新

2026-12-23，基準版本 cba155c。所有台詞維持原 ID、劇情分支與繁體中文字幕。已載入的聲音在裝置上播放，不使用手機麥克風或線上即時合成。

## 錄影中發生了什麼

比對 31 秒錄影與本地 MP3，約 1.22 秒開始講「我回來看看你」。到 4.56 秒，設定試聽直接取代尚未播完的 bay-0。「爸爸也很好」的後兩字消失，聽起來像接著說「我叫霜汐」。釣客說完「哇，這尾更重耶」又隔了一段才出現不同音色的笑聲。老漁人的短句重音過於平均，聽起來像照稿念。

## 遊戲中的修正

- 試聽遇到已在說話的月光灣角色，先預載選取的聲音，等前一句自然結束 0.16 秒後才播放。只保留一筆待播，換角色、取消、關閉設定、靜音、隱藏頁面或更高優先序事件都不會殘留舊試聽。
- 開啟音效後預解碼已下載的開場，增加過場預讀範圍。取消載入遲到時最高 1.115 倍的加速變調。超過鏡頭可用時間的台詞會略過，避免語音追著下一幕跑。mouth 的時間以實際播放時鐘為準。
- 霜汐、林秋月、滄淵、老漁人、旁白分別以 Sound 的原創合成聲線製作，逐句聽取候選並以本機 SenseVoice 輔助比對。音量與片段邊界用 SciPy、FFmpeg 處理，輸出 24 kHz 單聲道 MP3。ending-21 離線調整約 0.2% 長度，播放端一律原速。聲線識別碼、原始錄音和私人續作資料不進入遊戲。
- 釣客沿用舊聲線。25 句剪輯記在[收魚語音](catch-edit.md)。其他版本仍可能聽到語氣偏平、口音或新舊聲線差異。重錄候選中有地名、魚名、道具的讀音不準，部分切句會換聲，這些情況優先保留原句。沒有真人配音或全角色重錄完成的保證。

## 檔案清單

下列編號均對應 voices/ 內的同名 MP3。各列分類互斥，後續可以直接以 ID 重新選取素材。

### 霜汐

- 新錄音 63 句　invite-3、invite-4、ending-16、ending-17、ending-18、ending-19、ending-20、ending-21、ending-24、ending-25、ending-26、ending-28、ending-29、ending-31、ending-32、ending-35、mer-0、mer-1、mer-2、mer-3、mer-4、mer-5、mer-6、bay-0、bay-1、bay-2、bay-3、bay-4、bay-5、bay-6、bay-7、bay-8、bay-9、bay-10、bay-11、bay-12、bay-13、bay-14、gift-1、gift-2、gift-3、gift-4、gift-5、gift-6、gift-7、gift-8、gift-9、gift-10、gift-11、gift-12、gift-13、gift-14、gift-15、gift-again、moon-0、moon-2、moon-3、moon-5、moon-6、moon-7、chapter-lantern、chapter-e4、chapter-e5
- 原音 5 句　invite-2、ending-22、moon-1、moon-4、page-e1

### 林秋月

- 新錄音 6 句　ending-30、ending-45、lantern-1、lantern-2、lantern-3、lantern-4
- 原音 1 句　lantern-0

### 滄淵

- 新錄音 3 句　ending-33、ending-34、ending-36

### 老漁人

- 新錄音 15 句　intro-4、letter-old、boss-flat、boss-marlin、boss-king、boss-arapaima、boss-mekong、boss-grouper、boss-sword、boss-tarpon、boss-oldblue、page-c1、page-ice、page-c4、page-lantern
- 原音 9 句　boss-gar、boss-gw、boss-taimen、boss-gt、boss-tuna、page-c2、page-c3、page-c5、page-c6

### 旁白

- 新錄音 35 句　intro-0、invite-0、invite-1、ending-0、ending-1、ending-2、ending-3、ending-4、ending-6、ending-7、ending-10、ending-11、ending-12、ending-13、ending-14、ending-15、ending-23、ending-27、ending-37、ending-38、ending-39、ending-43、ending-44、ending-46、book-0、book-1、book-2、book-6、book-7、book-8、book-9、chapter-c1、chapter-c2、chapter-ice、chapter-c5
- 原音 21 句　intro-1、intro-2、intro-3、intro-5、ending-5、ending-8、ending-9、ending-40、ending-41、ending-42、book-3、book-4、book-5、chapter-c3、chapter-c4、chapter-c6、chapter-c7、page-c7、chapter-e1、chapter-e2、chapter-e3

### 釣客

- 剪輯 25 句　fish-first-1、fish-king-1、fish-boss-1、fish-boss-2、fish-quest-1、fish-record-1、fish-record-2、fish-record-3、fish-variant-1、fish-fresh-2、fish-fresh-3、fish-fantasy-1、fish-fantasy-2、fish-rare-1、fish-rare-3、fish-tilapia-1、fish-shark-1、fish-ice-1、fish-streak-1、fish-runs-1、fish-long-1、fish-metre-1、fish-catch-1、fish-catch-6、fish-release-2
- 原音 28 句　letter-player、page-e2、page-e3、page-e4、page-e5、fish-king-2、fish-quest-2、fish-story-1、fish-story-2、fish-variant-2、fish-fresh-1、fish-protected-1、fish-protected-2、fish-rare-2、fish-bluegill-1、fish-prawn-1、fish-lobster-1、fish-tuna-1、fish-marlin-1、fish-puffer-1、fish-hook-1、fish-catch-2、fish-catch-3、fish-catch-4、fish-catch-5、fish-release-1、fish-release-3、fish-release-4

## 驗證與限制

- 以 FFmpeg 逐一解碼 211 個 MP3，檢查非靜音、有限取樣值、峰值、字句長度。最高絕對取樣值 0.833 以下，最短預留時間 145 毫秒。所有檔案都可解碼，這項檢查無法代替聽感判斷。
- 初次檢查 fishoff 在收魚前未進入漁獲畫面，後續單獨重跑通過。為了讓語音開關對照測試重現同樣的魚況，僅在 Playwright 測試頁掛魚前固定偽隨機種子。保留實際收魚、數量和靜音斷言。一般遊戲不受影響。
- 建置後執行 node --test tests/*.test.js，以及 tests/check-voice.py、tests/check-moon-boat.py、tests/check-moon-hud.py、tests/check-boat-view.py。429 項 Node 測試、18 項語音情境及三項船艇與介面腳本全數通過。瀏覽器控制測試時鐘，檢查事件、解碼、音量、停止和換場。未量測實機幀率、藍牙延遲或手機揚聲器聽感。
- 同批碰撞與介面記錄見[船艇與礁石](moon-collision.md)、[月光灣操作介面](moon-hud-2026-12-23.md)以及[重現圖](../tests/evidence/reef/README.md)。
