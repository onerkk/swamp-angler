# 真岩壁

把實地掃描的岩壁包到秘境地形上。掃描來源全部是 Poly Haven（CC0）：coastal_cliff_02、rock_face_01、rock_face_02、namaqualand_cliff_02、mountainside。

環境變數：`WONDER_WORK`（tools/wonders 的工作資料夾）、`CLIFF_WORK`（中間檔）、`CLIFF_SRC`（下載好的掃描檔）、`WONDER_NODE`（裝有 meshoptimizer、gltf-transform 的資料夾）、`WONDER_OUT`（輸出到 models/wonders/）。

1. `relief.py`、`raster.c`：把掃描的 3D 岩壁正射烘成浮雕（顏色、法線、遮蔽、高度）。
2. `sheets.py`：排成三張岩面 `cliff_lime`、`cliff_bed`、`cliff_joint`（各兩款）。
3. `clad.py <地點…>`：包覆，寫出 `raw/<地點>_clad.glb` 與新的航行圖。只重算航行圖加 `--nav`。
4. `../wonders/place.py <地點…>`：樹、藤蔓、鐘乳石、寶箱平台重新貼到岩面。
5. `../wonders/pack.mjs <地點…>`：打包到 models/wonders。
6. `../wonders/chart.py`：重算自動巡航用的障礙圖（航行圖有變就要跑）。
7. `../wonders/tourcheck.py`：檢查環景路線離岩壁夠不夠遠。

每個地點的岩片種類、大小、起伏、三角形預算在 `clad.py` 的 `SITE`；顏色在 `src/wonders.js` 的 `TONE`。
