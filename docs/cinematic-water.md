# 濕地垂釣｜冰釣、晨光與海上夜航

版本 `20261223103354`，比較基準為 `ca5fa02e`。這次針對直式錄影裡清晨的白色光柱、晴夜海面的太陽、冰釣近景和駕船卡頓調整。沒有調低渲染解析度、陰影尺寸、貼圖細節或幀率上限。

## 同場景前後比較

以下為遊戲 WebGL 畫布直接輸出的 WebP，沒有疊加介面，也沒有事後調色。手機直式視窗 360 × 780，畫布 720 × 1560，固定高畫質、晴天、同一釣點與遊戲時刻。第一人稱仍有呼吸起伏，模型載入和水波可能相差少許。夜航第三人稱取自整合期間的版本，後續調整了第一人稱衣袖和冰鑽。

| 場景 | 更新前 | 更新後 |
| --- | --- | --- |
| 深水中央約 06:34 | ![晨光舊版](../tests/evidence/outdoor/dawn-before.webp) | ![晨光新版](../tests/evidence/outdoor/dawn-after.webp) |
| 深水中央約 12:04 | ![白天舊版](../tests/evidence/outdoor/midday-before.webp) | ![白天新版](../tests/evidence/outdoor/midday-after.webp) |
| 近海礁岩約 19:19 | ![海釣舊版](../tests/evidence/outdoor/sea-before.webp) | ![海釣新版](../tests/evidence/outdoor/sea-after.webp) |
| 同時段的第三人稱 | ![駕船舊版](../tests/evidence/outdoor/helm-before.webp) | ![駕船新版](../tests/evidence/outdoor/helm-after.webp) |
| 冰湖約 20:13 | ![冰湖舊版](../tests/evidence/outdoor/ice-before.webp) | ![冰湖新版](../tests/evidence/outdoor/ice-after.webp) |

## 晨光與夜航

- `src/s.js` 移除面向鏡頭的十片光束和每次三十條遮擋射線。晨霧受風、太陽方向及可見度控制。原本會隨地景遮擋的螢幕空間光散射仍保留。
- `src/h.js` 和 `src/b.js` 讓天光、水中反射和高光共用遊戲日照時序。遊戲約 18:24 後停止直射光。19:19 礁岩場景的太陽可見度由約 0.471 降至 0。從海上全景取出雲層明暗，避開照片原始日輪，天空、薄霧與水面共同過渡至夜色。共用同一張海上日間貼圖。
- `src/wake.js` 和 `src/j.js` 在原本的船身材質加入隨夜色漸亮的甲板暖光、儀表冷光，免去新光源與陰影貼圖。光照範圍用船體座標近似。詳見[吃水、槳葉與尾流](boat-wake.md)。

## 冰面到冰下

| 鑿洞 | 等魚 | 咬餌 | 搏魚 | 起魚 |
| --- | --- | --- | --- | --- |
| ![鑿洞](../tests/evidence/outdoor/idle-mid.webp) | ![等魚](../tests/evidence/outdoor/wait.webp) | ![咬餌](../tests/evidence/outdoor/bite.webp) | ![搏魚](../tests/evidence/outdoor/fight.webp) | ![起魚](../tests/evidence/outdoor/land.webp) |

- `src/t.js` 以世界座標固定表層裂紋，冰下細紋隨視角偏移。霜粒、風痕和覆雪使用含多層縮圖的固定雜訊。洞口直徑約 34 公分，水面低於冰面 6 公分。碎冰集中於洞緣並在一次繪製中完成。冰鑽加上連續螺旋刀片。
- `src/c.js`、`src/d.js`、`src/presentation.js` 與 `src/q.js` 讓角色靠近冰鑽握柄，補足袖口後方，低頭時抬腕。掛竿時浮標、短線和竿身共用前景深度，放線後恢復場景遮擋。
- 冰下放線長度和搏魚體力維持原規則。釣線以洞口為支點，浮標水平偏移最多 3.5 公分，收線先向上離開洞壁，起魚位置也取自洞口。可自行轉頭看景物。這次的自動操作樣本測得等魚時竿尖離冰面約 41 公分，搏魚時約 33 公分。

## 畫質與運算量

- 冰面與洞內的水使用各自的材質。封冰時停止渲染無人取樣的開放水面倒影及水下目標，回湖、出海後立即恢復。在夜間冰面對照幀中，原本倒影的 25 次繪製與 7,060 個三角形都省下。原本此幀的水下目標沒有可見幾何，這部分只省目標處理。
- 遠水改成環形，內緣留在 139 公尺精確裁切線之內，保留接縫的重疊。一般水面上方的主鏡頭跳過水面完全擋住的下方天空，保留地平線下第一圈。完整天空仍用於反射、探針和劇情。於湖上和海上分別鎖住同一幀，關閉時間抗鋸齒的歷史混合以隔離差異，強制畫回完整天空後比對 RGBA，兩次皆為 0 差異。正式遊戲的抗鋸齒設定未改。
- 浮萍灣四鏡位測試中，單獨比較岸景及水下魚群篩選，重算陰影的主畫面少提交 15.2% 三角形，沿用陰影時少 25.2%，倒影少 26.1%。畫面、倒影、陰影圖讀回值無差異。詳見[場景篩選與水波計算](boat-visibility.md)。這些數值只量到幾何提交量，無法換算成實機 FPS。

## 驗證與限制

建置後以 Node、Chromium SwiftShader 和 Mesa EGL 驗證。測試使用隔離存檔，指定一般魚，控制時鐘、咬鉤時機及魚的體力，方便重現各階段。測試未連接正式玩家存檔。

```sh
bash src/build.sh
node --check app_main.js
node --test tests/*.test.js
python tests/check-water-gpu.py
python tests/check-boat-view.py
python tests/check-ice-and-sky.py
python tests/check-ice-and-sky.py --travel
python tests/check-submerged-visibility.py --shadows
python tests/check-submerged-visibility.py --shadows --deep
```

本次 415 項 Node 測試通過。水面與尾流著色器通過 WebGL 1、2 編譯和水面影像檢查，駕船換圖、切換視角、回釣位及拋竿通過。Python 瀏覽器測試需要 Playwright，`CHROMIUM` 和 `CHROMIUM_PATH` 可指向本機 Chromium。

仍使用全景遠景、即時近景及近似的水流與光照。超大型魚起魚時沒有完整模擬擴孔或碎冰破裂。尚未使用 Galaxy S25 Ultra 長時間測溫、檢查逐幀時間和特定驅動程式上的閃爍。實機複測應固定畫質、天氣、船速和航線，記錄切換視角及進出冰湖前後的慢幀分布。
