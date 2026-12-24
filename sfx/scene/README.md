# 場景與物件音效

這 23 個片段由可再利用的 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 來源重新剪輯。下列名稱省略 .mp3。角色台詞及配樂另列在各自的目錄。

| 遊戲片段 | 原始錄音或素材 |
| --- | --- |
| lapping | RandomMind 的 [Sea and River Wave Sounds](https://opengameart.org/content/sea-and-river-wave-sounds)，VistulaShort.mp3 的 17.12 至 32.72 秒 |
| surge1、surge2 | jasinski 原錄、qubodup 整理的 [Beach Ocean Waves](https://opengameart.org/content/beach-ocean-waves)，alkaibeach 第 1、2 段 |
| paddle1、paddle2 | transitking 原錄、qubodup 整理的 [Water Waves](https://opengameart.org/content/water-waves)，wavesound 第 1、2 段短剪，重新調速模擬槳葉入水 |
| birds | Isaiah658 的 [Ambient Bird Sounds](https://opengameart.org/content/ambient-bird-sounds)，birds-isaiah658_0.ogg |
| crickets | Wolfgang 的 [Crickets Ambient Noise Loopable](https://opengameart.org/content/crickets-ambient-noise-loopable)，crickets_1.mp3 |
| frog1、frog2 | ezduzziteh 的 [Ribbit Frog Sounds](https://opengameart.org/content/ribbit-frog-sounds)，ribbit_01、ribbit_02 調速濾波，加入短反射 |
| rain、thunder | WuxiaScrub 的 [Rain & Long Thunder](https://opengameart.org/content/rain-long-thunder)，rain-thunder.ogg 的 3.1 至 14.6 秒與 21.45 至 27.25 秒 |
| timber | AntumDeluge 的 [Tree Creaking](https://opengameart.org/content/tree-creaking)，tree_creak.flac |
| leaf1、leaf2、leaf3、journal、shut | Kenney 的 [RPG Audio](https://kenney.nl/assets/rpg-audio)，book_flip_1 至 3、book_open、book_close |
| door、depart、latch、lid、light、rocker | 同組的 door_open_1、door_close_2、metal_latch 疊合 creak_1、book_place_1、metal_click、creak_3。使用 [CC0 封裝版](https://github.com/Boyquotes/kenney-rpg-audio-for-godot) |

### 秘境海域（2026-12-24，14 段，檔名以 w_ 開頭）

都取自 [Freesound](https://freesound.org/) 標示 CC0 的錄音。「授權頁」欄標「已看」的是逐一打開該錄音頁確認過 CC0；「篩選」的是從網站「只列 CC0」的搜尋結果取得，還沒逐頁複核。

| 遊戲片段 | 原始錄音 | 授權頁 |
| --- | --- | --- |
| w_chest | [271377](https://freesound.org/s/271377/)，rodincoil，十九世紀木箱開啟 | 已看 |
| w_shore | [490340](https://freesound.org/s/490340/)，muse88，OCEAN_NEAR | 已看 |
| w_cave、w_bergs、w_lava、w_seabirds | [804853](https://freesound.org/s/804853/)、[342448](https://freesound.org/s/342448/)、[883450](https://freesound.org/s/883450/)、[587956](https://freesound.org/s/587956/) | 已看 |
| w_falls | [530170](https://freesound.org/s/530170/) | 篩選 |
| w_calve | [271008](https://freesound.org/s/271008/) | 篩選 |
| w_penguins | [150873](https://freesound.org/s/150873/) | 篩選 |
| w_seacave | [196717](https://freesound.org/s/196717/) | 篩選 |
| w_drop1 至 w_drop4 | [663021](https://freesound.org/s/663021/) 分段剪出 | 篩選 |

## 混音與驗證

- 自然環境錄音去除次低頻、調整音量，循環段將首尾做等功率交疊。動作音裁去空白、淡入淡出，最後輸出 24 kHz 單聲道 64 kbps。部分物件聲用相近材質重組，例如以木材受力和低雷模擬水門崩落。
- 場景層依水域、時段、降雨、浸水和房間狀態調整。海面浪湧與湖畔蛙聲間隔略有變化。船槳依左右手與入水時間發聲。過場聲音依鏡頭計時，在雷雨回憶、木船失衡、水門崩開、翻頁等畫面觸發。切換或略過時撤銷未播提示。
- 主要入口是 src/scene-sound.js。短音效用語音可壓低的環境總線，戶外音景與船槳再經原本的室外開關和水下濾波。室內開門、看書及漁具箱避開室外濾波。檔案無法取得時保留原本的環境聲。更新檔案時要同步調整下載版本並重建 assets.json。
- 在專案根目錄執行 `node --test tests/scene-sound.test.js tests/home-audio.test.js`，涵蓋地點、時間、切換小屋、跳過時取消延遲提示、靜音、槳聲聲像與檔案完整性。手機實際音量和耳機左右分離度仍需真機檢查。
