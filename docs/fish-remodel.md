# 濕地垂釣｜魚獲模型改版

[在手機上旋轉模型](https://onerkk.github.io/swamp-angler/fish-studio.html?id=moonkoi) · [90 種的來源、任務及雙角度圖](fish-audit.md) · [圖鑑操作](fish-studio.md)

以 [1167577a](https://github.com/onerkk/swamp-angler/tree/1167577a) 為比較基準。先前有三種傳說魚共用一份網格，還有部分圖鑑名稱與素材來源對不上，某些側面看似完整的魚，轉向時可見尾鰭或腹面缺陷。這次逐筆比對圖鑑、任務、模型和實際渲染，讓 90 筆各自對應不同的 GLB。範圍含 74 種現實魚類、10 種其他水生生物、6 種傳說與幻想角色。

## 改版前後

兩欄均由 WebGL 載入對應版本模型後擷取，使用展示燈光和固定取景。每隻依長度置中，不表示牠們在自然界的大小比例。點名稱可以開啟新版 3D 檢視。

| 魚獲 | 先前 | 本次 |
| --- | --- | --- |
| [月神鯉](https://onerkk.github.io/swamp-angler/fish-studio.html?id=moonkoi) | <img src="../tests/evidence/before/moonkoi-side.webp" width="300" alt="月神鯉原版"> | <img src="../tests/evidence/fish/moonkoi-side.webp" width="300" alt="月神鯉新版"> |
| [月光幽靈魚](https://onerkk.github.io/swamp-angler/fish-studio.html?id=ghost) | <img src="../tests/evidence/before/ghost-side.webp" width="300" alt="月光幽靈魚原版"> | <img src="../tests/evidence/fish/ghost-side.webp" width="300" alt="月光幽靈魚新版"> |
| [江鱈](https://onerkk.github.io/swamp-angler/fish-studio.html?id=burbot) | <img src="../tests/evidence/before/burbot-side.webp" width="300" alt="江鱈原版"> | <img src="../tests/evidence/fish/burbot-side.webp" width="300" alt="江鱈新版"> |
| [北極紅點鮭](https://onerkk.github.io/swamp-angler/fish-studio.html?id=char) | <img src="../tests/evidence/before/char-side.webp" width="300" alt="北極紅點鮭原版"> | <img src="../tests/evidence/fish/char-side.webp" width="300" alt="北極紅點鮭新版"> |
| [石斑](https://onerkk.github.io/swamp-angler/fish-studio.html?id=grouper) | <img src="../tests/evidence/before/grouper-side.webp" width="300" alt="石斑原版"> | <img src="../tests/evidence/fish/grouper-side.webp" width="300" alt="石斑新版"> |
| [青魚](https://onerkk.github.io/swamp-angler/fish-studio.html?id=blackcarp) | <img src="../tests/evidence/before/blackcarp-side.webp" width="300" alt="青魚原版"> | <img src="../tests/evidence/fish/blackcarp-side.webp" width="300" alt="青魚新版"> |
| [絲鰺](https://onerkk.github.io/swamp-angler/fish-studio.html?id=threadfin) | <img src="../tests/evidence/before/threadfin-side.webp" width="300" alt="絲鰺原版"> | <img src="../tests/evidence/fish/threadfin-side.webp" width="300" alt="絲鰺新版"> |
| [大眼鮪](https://onerkk.github.io/swamp-angler/fish-studio.html?id=bigeye) | <img src="../tests/evidence/before/bigeye-side.webp" width="300" alt="大眼鮪原版"> | <img src="../tests/evidence/fish/bigeye-side.webp" width="300" alt="大眼鮪新版"> |

## 哪些模型有改

61 份新增或改動的 GLB 分成下列七組，前五組共 44 份，後兩組是 17 份網格或色彩校正。另 29 份沿用原檔，包含標本掃描、現有專用模型及潮間帶生物。學名、來源與尚待確認處逐筆列於[核對表](fish-audit.md)。

| 數量 | 改動 | 可重製的來源 |
| ---: | --- | --- |
| 18 | 由側線、截面和鰭的位置重建魚體。江鱈加單根頦鬚、長臀鰭，青魚去掉原鯉魚觸鬚，絲鰺改用高體、細尾柄與延長鰭條。各有皮膚色圖與法線圖。 | [輪廓](../src/tools/ichthyology/species.py)、[網格](../src/tools/ichthyology/loft.py)、[色素和鱗片](../src/tools/ichthyology/pigments.py) |
| 3 | 黃金錦鯉、月神鯉、月光幽靈魚各有獨立頭身、鰭、尾與皮膚。 | [三種傳說魚對照](legend-koi.md) |
| 3 | 保留霜汐、滄淵的臉、髮與既有表情，重建鱗甲、腹鰭、尾柄、尾鰭和動作骨架。神話海馬獸修正胸鰭破面，改造角、鬚和尾扇。 | [角色造型與標本館畫面](myth-models.md) |
| 7 | 大眼鮪、青甘鰺、石鯛、巴拉金梭魚、雨傘旗魚、大比目魚、赤魟重做體形，保留原有部分色紋，修正尾部或背腹。 | [腹面對照](other-models.md)、[網格工具](../src/tools/fins.py) |
| 13 | 兩種蝦重建分節外殼與肢體。另十一種魚沿原模型修整曲面和局部紋理。 | [蝦](../src/tools/decapods.py)、[曲面](../src/tools/specimen_detail.py) |
| 16 | 保留原始色圖與 UV 接縫，整理退化三角形、表面法線及曲面。包括湄公河巨鯰、公子小丑魚及擬刺尾鯛。 | [修整工具](../src/tools/ichthyology/restore.py) |
| 1 | 淡水神仙魚修正超出允許範圍的頂點色。 | [神仙魚生成器](../src/tools/scalare.cjs) |

## 遊戲內的表現

- 模型載入後，依體形分配脊柱、尾部或鰭的動作。新建的十八種魚用貼圖分區辨識胸鰭。濕潤反光依展示狀態調整。直立角色在標本館由底座支撐。
- 確定任務目標後提早請求正確模型。縮小誤用共用鱸魚外形的備援範圍。下載未完成或連線失敗時，遊戲仍會使用備援造型。
- 打包時把模型內容版本寫入載入器，避免手機拿到舊檔卻套用新方向。維持原畫質設定。離線建模與壓縮不佔手機每幀運算時間，部分新模型首次下載與解碼的成本會增加。
- 圖鑑頁面單獨載入，僅請求當前選取的模型。支援切換 32 種固定任務與挑戰目標、搜尋、旋轉、雙指縮放和暫停，不讀寫遊戲存檔。

## 複核與限制

- 以 Python、NumPy、SciPy、Pillow 和 DracoPy 2.2 建模。從專案根目錄執行 `python src/tools/ichthyology/loft.py` 可重製十八種模型，後面加代號可單獨重建。需讀舊檔的其他工具在各檔開頭註明來源，請保留基準提交。
- `bash src/build.sh`、`node --check app_main.js` 和 `node --test tests/*.test.js` 通過，401 項測試涵蓋圖鑑和任務對照、檔案內容去重、骨架與遊戲既有功能。
- `node tests/validate-catalogue.cjs` 使用 Khronos glTF Validator 2.0.0-dev.3.10。90 份模型共 0 個錯誤。32 項警告是執行時建立切線空間，12 項是帶蒙皮的網格不在場景根層。不同渲染器的法線貼圖及骨架父層變換仍需留意。
- 設定 `CHROMIUM_PATH` 後用 Playwright 與 Chromium 軟體 WebGL 執行 [雙角度擷取](../tests/check-catalogue-render.py)、[手機檢視頁](../tests/check-fish-studio.py)和[船上操作](../tests/check-boat-view.py)。取得 90 × 2 張模型畫面，逐種切換通過資源回收與存檔隔離檢查，划船、轉向、切換視角、換地圖和拋竿均通過。
- 船上高畫質可見性回歸測試在 720 × 1560 的外水面、岸邊和日間三組固定條件下，分別比較剛繪製與重用反射的影格，三組差異像素皆為零。此測試不涵蓋移動中的所有畫面。
- 原型參考、標本掃描、外形重建和幻想設計的證據程度不同。海馬與鯽魚等仍需物種鑑定。尚未逐種以活體影片校準動作，亦未實測 Galaxy S25 Ultra 的幀率或長時間溫度。

<img src="../tests/evidence/studio-mobile.png" width="300" alt="手機版水下圖鑑實際畫面">
