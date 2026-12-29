# 濕地垂釣 Swamp Angler

[開始釣魚](https://onerkk.github.io/swamp-angler/)

在木碼頭練習拋竿、起鉤與收線，再探索湖泊、冰湖、潮間帶與海上釣點。魚獲可以放生、出售或帶回小屋。

開船出海還有九處以真實景點為靈感的秘境：鐘乳石溶洞、白堊海拱、藍洞、喀斯特峰林、玄武岩柱、峽灣瀑布、冰山、火山與環礁。可以自由航行、自動巡航、看環景、開寶箱找古代密寶，也能在裡面釣魚。製作方式見 docs/wonders-2026-12-24.md。

[12 月 22 日航行視角、船體操控與水面更新](docs/boat-view-2026-12-22.md)

划木船時推動搖桿，出海時點「前往駕駛座」，就能從船外看風景。單指環視、雙指縮放，點「回正」跟隨船尾。右側可切換第一人稱與第三人稱。

[12 月 22 日舊存檔、圖鑑與畫面修正](docs/legacy-dex-2026-12-22.md)

[12 月 22 日場景更新與維護說明](docs/realism-2026-12-22.md)

## 開發與部署

```sh
bash src/build.sh
node --test tests/*.test.js
python -m http.server 8000
```

從瀏覽器開啟 `http://localhost:8000/`。修改遊戲時編輯 `src/`，再重建網頁、主程式與版本號。GitHub Pages 直接使用 `main` 的根目錄產物。

- `src/d.js` 管理釣魚狀態、輸入與場景切換。起鉤判定在 `src/i.js`，計時在 `src/frame-timing.js`，碰撞和抄網分別在 `src/physics.js` 與 `src/landing.js`。
- `src/b.js` 管理戶外渲染。`src/graphics.js` 與 `src/effect-budget.js` 管理自動畫質和各檔負載。
- `src/y.js` 管理雲端存檔、PWA 與版本提示。確認更新後才會重新載入。

[目前的畫質與船上站位](docs/rendering-and-yacht.md)
