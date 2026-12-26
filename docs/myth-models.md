# 霜汐、滄淵與神話海馬獸的水中造型

三者是原創幻想生物，外觀與動作以「在水裡怎麼支撐、怎麼推進」為設計依據。保留專案原設定圖生成的臉、頭髮、冠飾和部分軀幹，沿用設定圖生成素材的署名。這次用 [Python 建模工具](../src/tools/myth_models.py) 重建尾柄、鰭膜和部分身體結構，保留原來的角色識別和任務代號。

| 模型 | 舊面數 | 新面數 | 新檔大小 | 具體改動 |
| --- | ---: | ---: | ---: | --- |
| 霜汐（已換成 [mermaid6.glb](../models/mermaid6.glb)，做法見 tools/human/README.md） | 40,000 | 146,519 | 3,967,960 bytes | 2026-12-27 依使用者的設定圖整個重做：真人比例、動作捕捉、逐束長髮、逐片鱗。 |
| [滄淵](../models/king_v2.glb) | 40,000 | 54,138 | 622,584 bytes | 修掉手腕連到尾部的破面，另刻厚胸甲、金邊與寶石。保留背側鬚髮、側甲，重新設計較寬的尾柄和金色短扇尾。 |
| [神話海馬獸](../models/fish_seabeast.glb) | 12,000 | 21,387 | 731,772 bytes | 原先側視看似單尾，斜看會分成兩片平板。改成一個尾柄帶動一面彎曲的扇鰭，另加成對分叉角與觸鬚。修掉胸鰭連向背部的異常長三角面。 |

面數以檔內三角形計算。兩名角色載入後另有遊戲既有的程序手掌、關節、髮束與飾品。三個 GLB 各維持單一網格、單一材質與 16 位元索引。新建的鰭在表背兩面分別取樣，邊緣漸薄，鰭脈、分叉和色素固定在模型表面。

## 攝影與動作

[角色骨架](../src/mer.js)在尾椎、頭髮、手和表情的控制之外，增加左右腹鰭和兩片尾葉共四個關節。腹鰭在轉向時改變展角，尾葉在換向後跟著偏折。鰭面調低金屬感，甲片與身體採不同粗糙度。臉部表情圖載妥才使用，下載失敗時保留 GLB 原臉。海馬獸仍用遊戲的十二節脊椎。

[標本館](../src/hall.js)改用直立模型的高度對應紀錄體長，雙排皆朝向走道，依尾端頂點實際位置設置銅座。霜汐、滄淵先擺好手指和尾巴，再把姿勢烘焙為靜態網格，同一材質重用烘焙結果。展覽時不持續更新骨架。

以下為測試收藏的 WebGL 畫布，使用直式鏡頭，未含操作按鈕。

| 滄淵 3.11 m | 霜汐 1.83 m |
| --- | --- |
| <img src="../tests/evidence/myth-king-hall.png" width="230" alt="滄淵展座"> | <img src="../tests/evidence/myth-mermaid-hall.png" width="230" alt="霜汐展座"> |

## 重建及驗證

在可讀到 `1167577a` 的完整儲存庫內執行。測試建模環境為 Python 3.12、DracoPy 2.2.0、NumPy 2.3.5、SciPy 1.17.0、Pillow 13.0.0。

```sh
mkdir -p /tmp/legend-base
for id in king_v2 fish_seabeast
do
  git show "1167577a:models/$id.glb" > "/tmp/legend-base/$id.glb"
done
python src/tools/myth_models.py /tmp/legend-base models
node --test tests/myth-models.test.js tests/hall-gallery.test.js tests/marine-actor.test.js tests/story-actors.test.js
# CHROMIUM_PATH 指向本機 Chromium，Python 需有 Playwright。
python tests/check-catalogue-render.py /tmp/legend-view mermaid seaking seabeast
```

本次上述四個 Node 測試檔共 15 項通過。另用 Chromium 與 SwiftShader 檢視三個模型正面、斜面、靜態與活動姿勢，並刻意中止兩張臉部表情圖請求確認備援。直式展座也測了海馬，測試用放大體長只為通過標本館一公尺門檻，沒有改遊戲設定。

仍有局限。鰭條依關節和貼圖表現，沒有逐根計算流體阻力。海馬獸的鬚和角跟隨頭部，頭髮沿用分段骨架，沒有髮絲碰撞。角色臉部仍由原有表情圖及下顎位移驅動。新網格增加了三角形及下載量，未實測個別手機的解壓耗時與持續幀率，也未逐幕核對全劇情。
