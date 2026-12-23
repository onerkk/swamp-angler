# 水下圖鑑

[開啟水下圖鑑](https://onerkk.github.io/swamp-angler/fish-studio.html)可以逐種查看模型與動作。這是獨立的檢視頁，不讀取或改寫遊戲存檔。預設開啟月神鯉。網址帶入圖鑑代號即可直接開啟指定物種，例如[北極紅點鮭](https://onerkk.github.io/swamp-angler/fish-studio.html?id=char)、[江鱈](https://onerkk.github.io/swamp-angler/fish-studio.html?id=burbot)和[美人魚](https://onerkk.github.io/swamp-angler/fish-studio.html?id=mermaid)。切換後複製目前網址即可分享選中的物種。

## 操作

- 右上角「找魚」可搜尋中文、學名或代號。橫向滑動分類可選傳說與幻想、任務與挑戰，或按出沒水域篩選。「上一種」和「下一種」依完整圖鑑順序切換。
- 單指拖曳旋轉，雙指縮放或移動畫面。放大後可檢視局部，按圓形箭頭回正。暫停時也能轉動模型。
- 桌機可用滾輪縮放，放大後按住 Shift 拖曳平移。方向鍵旋轉，空白鍵暫停或播放，Home 回正，Page Up 和 Page Down 切換。
- 點選資訊圖示可查看原遊戲的物種說明、體長範圍、水域與任務。資料沿用遊戲設定，虛構物種的名稱和數值也只適用於遊戲。

## 實作與驗證

[檢視頁](../fish-studio.html)以文字讀取 [c.js](../src/c.js) 中的物種資料，以 [m.js](../src/m.js)、[mer.js](../src/mer.js) 和 [crust.js](../src/crust.js) 的實際載入器與骨架播放動畫。佈光、鏡頭和水下背景為獨立檢視環境。固定任務清單取自[魚獲核對表](fish-audit.md)，改動任務時需要同步更新頁面的 assignments。

啟動時讀取 version.json，在腳本、資料及 GLB 網址加上本次版本號。只下載選中的模型。切換時取消前一次未完成的請求，清理幾何、材質、貼圖和骨架紋理，避免連續查看時 GPU 資源累積。分頁隱藏或顯示物種選單時暫停繪圖。

在專案根目錄安裝 Python 的 Playwright 後，以 Chromium 執行[檢查程式](../tests/check-fish-studio.py)。

```sh
CHROMIUM_PATH=/path/to/chromium python tests/check-fish-studio.py
```

使用 Chromium 和 SwiftShader 模擬 320 × 568 手機畫面，禁止讀取本機與分頁儲存空間，逐一切換 90 筆，均完成載入與繪製。測試涵蓋 32 種固定目標、6 種傳說與幻想生物、中文搜尋、旋轉、縮放、回正、暫停和播放。另測試雙指縮放、學名搜尋、快速連續切換、模擬單一模型下載失敗後切換物種，以及手機橫向和桌面版面。尚未於實體手機量測耗電、幀率或裝置記憶體。
