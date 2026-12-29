# 魚與釣具的聲音

同一聲水花同時用在拋竿、魚躍和放生時，很難靠聽覺分辨魚正靠近或已經離手。這次將浮標的短促吸水聲、捲線器棘輪、受力釣線、魚尾打水、濕鰭摩擦、網袋瀝水與游走的氣泡分開製作。魚聲由水與材質的實錄片段重組，沒有替魚加上擬人的叫聲。這些音效是模擬，不是水下錄到特定物種的發聲。

## 音源

- CeoxBlackj 的 [Water Drops](https://opengameart.org/content/water-drops)，CC0。使用原始 MP3 的水滴、氣泡、液體流動與細碎碰撞。為了去除水杯與周圍雜音，每次只取數十分之一秒到一秒多。
- You're Perfect Studio 的 [Fisheefects](https://opengameart.org/content/fisheefects)，選用 CC0 版本。專案既有的 `sfx_splash.mp3` 與 `sfx_reel.mp3` 分別提供入水、破水及機械摩擦聲。
- Kenney [Impact Sounds](https://kenney.nl/assets/impact-sounds) 與 [RPG Audio](https://kenney.nl/assets/rpg-audio)，CC0。專案原有 `sfx/step_wood_1..3.mp3` 與 `sfx/coin_1.mp3` 的敲擊段經濾波移調後，疊在拋線環與濕魚接觸聲上。
- 收魚時的四組 D 大調短句為本遊戲新編曲。一般漁獲兩種彈奏交替，新圖鑑與破紀錄另有收尾。使用遊戲的 [《潮汐的信》鋼琴模型](../../music/README.md)，含 Centurion_of_war〈Emotional Piano〉的單音起音，CC0。刻意讓主要重音落在收魚語音之前。
- 其他素材為程式模擬的釣線振動、揮竿空氣聲與撥弦泛音。全部混合為 32 kHz 單聲道 MP3，播放期間不需另行合成。

## 製作與接線

1. 從 Water Drops 的作品頁下載原始 `water drops.mp3`，不要用預覽檔。從專案根目錄執行 `python src/tools/fish_foley.py "/path/to/water drops.mp3"`，需要 NumPy、SciPy、soundfile 及 FFmpeg。
2. 比對製音腳本輸出的每段開始時間與 `src/fish-foley.js` 的 offsets，後者單位為 0.1 秒。共 23 段，各自保留頭尾緩衝。更新既有音檔應遞增請求的版本參數。
3. `src/d.js` 的音效初始化把取樣器接在戶外總線，沿用音效開關、室內外、潛水濾波與說話時的壓低音量。事件掛在浮標、魚體、網框、離水及放生動作上。魚長、距離與鏡頭方向會影響音高、增益與聲像。冰洞不播放開放水面的追逐尾浪。冰釣放餌保留入水當下的一次聲音，避免重複。
4. 這個音軌約 233 KiB，解碼成 48 kHz 單聲道浮點 PCM 時約 3.63 MiB。若載入失敗會保留原有音效，稍後再次觸發時再試。最多同時 12 個聲源，預留一個給收魚樂句。關閉音效或頁面進入背景時停止取樣。

## 驗證

執行 `node --test tests/fish-foley.test.js tests/fishing-integration.test.js tests/angling-motion.test.js tests/home-audio.test.js tests/voice.test.js`。本次 41 項通過。另以 Chromium 的離線音訊環境抽聽 13 秒連續動作，包含拋竿、咬餌、魚躍入水、網袋瀝水、魚尾掙扎、重疊舊版破紀錄配音及放生。此測試著重單次事件的音色與相對音量，並非手機喇叭或新配音全混音的驗證。
