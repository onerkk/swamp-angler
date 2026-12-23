# 三種傳說魚的獨立模型

舊版黃金錦鯉、月神鯉與月光幽靈魚共用 522 面的 `koi.glb`。從側面或水族箱近看，三種魚的頭形、口鬚、眼睛、各鰭位置都一樣，只有程式改色和局部拉伸。這次按[圖鑑的故事設定](../src/c.js)重建三組網格，分別繪製色素、法線及粗糙度與金屬度貼圖。三者都是虛構物種。

| 圖鑑 | 獨立資產 | 三角面 | 外形重點 |
| --- | --- | ---: | --- |
| 黃金錦鯉 | [fish_golden.glb](../models/fish_golden.glb) | 24,576 | 厚實肩背與腹線、兩對口鬚、長背鰭、琥珀色虹膜。鱗緣凹槽與鱗面反光會隨照明改變。 |
| 月神鯉 | [fish_moonkoi.glb](../models/fish_moonkoi.glb) | 23,704 | 背部靛藍色斑、肩後淺色弦月紋、銀藍色鱗片，胸鰭與尾鰭延長，與黃金錦鯉分別建模。 |
| 月光幽靈魚 | [fish_ghost.glb](../models/fish_ghost.glb) | 20,392 | 較窄的尾柄、上位口、深叉尾鰭、較大的眼睛，沒有鯉魚的兩對口鬚。半透明體表可見肌節紋及藍綠發光點。 |

前兩種以 [FAO 的鯉魚形態紀錄](https://www.fao.org/fishery/docs/CDrom/aquaculture/I1129m/file/en/en_commoncarp.htm)作為口鬚長度差異、背鰭、臀鰭與側線鱗列的參考。月神鯉的月紋和長鰭、月光幽靈魚的透明組織與發光點是遊戲的美術設定。全部形體和貼圖都由專案內的[離線程式](../src/tools/legend_koi.py)產生。

## 遊戲模型檢視

以下為遊戲的 WebGL 模型檢查畫面，以相同的攝影機、獨立的固定照明及單色背景比較三種外形。

| 圖鑑 | 靜態側面 | 游動轉身 |
| --- | --- | --- |
| 黃金錦鯉 | ![黃金錦鯉側面](../tests/evidence/fish/golden-side.webp) | ![黃金錦鯉轉身](../tests/evidence/fish/golden-turn.webp) |
| 月神鯉 | ![月神鯉側面](../tests/evidence/fish/moonkoi-side.webp) | ![月神鯉轉身](../tests/evidence/fish/moonkoi-turn.webp) |
| 月光幽靈魚 | ![月光幽靈魚側面](../tests/evidence/fish/ghost-side.webp) | ![月光幽靈魚轉身](../tests/evidence/fish/ghost-turn.webp) |

## 顯示與限制

- 每份檔案含一組索引網格和一種材質。眼球、口鬚、鰓蓋輪廓、胸鰭和尾鰭都有立體幾何。鱗片的細微凹凸由法線貼圖呈現。身體左右使用相同的圖樣。
- [遊戲載入流程](../src/m.js)沿用脊椎、胸鰭、下顎和鰓蓋骨架。為避免遠端眼睛透過頭部重疊，幽靈魚會隱藏從背面看見的眼睛。透明度與發光效果由遊戲處理，單獨在一般 GLB 檢視器打開會看到實色模型。
- 每種檔案約 1.2 至 1.3 MB，幾何與貼圖負荷高於舊版。保留單一網格能限制繪製呼叫增加，實機記憶體與幀率仍須量測。胸鰭隨配對骨架擺動，尚未逐根模擬鰭條受水流的彎曲。透明鰭膜交疊處仍可能受繪製順序影響。

## 重建與檢查

在專案根目錄執行。重建會覆寫表內三份 GLB。使用 Python 3.12、NumPy 2.3.5、SciPy 1.17.0 和 Pillow 13.0.0，第二次產出與第一次逐位元組一致。

```sh
python src/tools/legend_koi.py
node --test tests/legend-koi.test.js
CHROMIUM_PATH=/path/to/chromium python tests/check-catalogue-render.py /tmp/legend-koi golden moonkoi ghost
```

[網格與骨架測試](../tests/legend-koi.test.js)三項通過，檢查獨立的網格和三組貼圖、頭部透明遮罩分區、胸鰭和下顎權重以及游動時的尾鰭位移。Chromium 加 SwiftShader 使用專案的 Three.js 載入器，逐條渲染靜態側面與動態轉身，六次均通過。另由正面、上方、斜側和近景檢查模型接縫。尚未逐項驗證手機上的夜間燈光、長時間遊玩與多魚同時出現的效能。
