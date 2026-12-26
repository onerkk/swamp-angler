# 女鬼與霜汐的製作流程

產出 `models/ghost2.glb`（湖裡的女鬼）與 `models/mermaid6.glb`（霜汐）。遊戲端的程式：`src/actor.js`（皮膚、髮絲、擺動鏈、伸手）、`src/ghost.js`、`src/siren.js`。

## 需要的素材

| 素材 | 來源 | 授權 |
| --- | --- | --- |
| 臉：Female Head Textured（Dessen） | sketchfab.com/3d-models/female-head-textured-e774147bf2224e6f83ec89f67ec2ecb6 | CC BY 4.0 |
| 身體：MakeHuman 基礎網格與體型 | github.com/makehumancommunity/makehuman | CC0 |
| 動作捕捉：Microsoft Rocketbox | github.com/microsoft/Microsoft-Rocketbox | MIT |

Python：`bpy numpy scipy opencv-python cairocffi trimesh embreex rtree xatlas numba pillow`；打包：`npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions draco3dgltf sharp`

## 環境變數

- `HUMAN_WORK`：工作資料夾（中間檔 .pkl／.npz／.png 都在這裡，指令也在這裡執行），結尾要有 `/`
- `HUMAN_HEAD`：解開的頭部素材，結尾要有 `/`
- `MH`：`makehuman/data/`；`MOCAP`：動作快取；`ROCKETBOX`：Microsoft-Rocketbox 的位置

## 步驟（`steps/`）

1. `sk.py` 骨架的休息姿勢 → `dhead.py`、`t_head.py` 重塑臉型 → `t_body.py` 身體體型
2. `t_merge.py gh|mer` 頭身接縫、口腔、眼球、表情位移
3. `t_skin.py gh 2048`／`t_merskin.py` 皮膚、眼皮、嘴唇、毛孔、鱗片（顏色＋法線，粗糙度放在法線圖藍色通道）
4. `ghair.py`／`mhair.py tex` 頭髮；`gdress.py`、`gdress2.py` 洋裝布料模擬；`t_tail.py` 魚尾、尾鰭、貝殼、珍珠
5. `ghost.py`／`mermaid.py` 組成 glb（骨架、權重、擺動鏈、動作）
6. `node pack.mjs 來源.glb 輸出.glb`（霜汐加 `SIZES='{"skin_body":2048,"tail":1024,"eye":1024,"lash":1024,"mouth":512}'`）

## 踩過的坑

- 頭髮磨順之後會切進頭皮，最後一定要再推出來一次（`Body.out`），不然頭頂會露出一塊一塊的頭皮。
- 分線旁邊的髮根要從頭皮表面開始（`sink`），埋在頭皮下會露出一公分寬的白線。
- 髮片的正反面和法線方向無關：淺色頭髮要固定用梳頭時朝外的法線，否則受光面反而是暗的。
- 手臂旁邊的頭髮只能往前或往後推（膠囊的 `ax`），往外推會像簾子一樣掛在手臂上。
