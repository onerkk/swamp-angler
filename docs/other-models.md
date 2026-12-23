# 魚體朝向、腹面與甲殼重建

基準為 `1167577a`。這一組含七種重建體形的魚、兩種重建甲殼的蝦與十一種沿原模型加強的魚。其餘物種見[完整核對表](fish-audit.md)。以下的「重建」表示修改實際三維形狀，沒有取得新的生物標本或物種鑑定。

## 先看腹面

上排大比目魚、下排赤魟。左邊是背面，右邊是腹面。下圖以各版本遊戲的 GLB 載入器和靜態展示材質，在相同獨立燈光下擷取 WebGL 畫布。兩次測試的鏡頭、取景比例和光源一致。

### 原版

![原版兩種魚的背腹面](../tests/evidence/ventral-old.webp)

### 重建後

![大比目魚的無眼側和赤魟的腹面](../tests/evidence/ventral-new.webp)

原先兩種魚都把淡化的背部投影貼在腹面。現在沿身長取橫斷面，重做體盤、尾柄和尾部，讓背腹有獨立的 UV 區域。大比目魚的兩眼都保留在有色側，無眼側只留淺色皮膚、鰓蓋弧線和周邊鰭條。赤魟調整盤緣曲率、骨盆鰭與漸細的鞭尾，腹面有口、鼻孔和五對鰓裂的色紋。鰓裂為貼圖，尚未模擬開合。

## 更換與保留的部分

| 魚獲 | 觀察到的問題 | 模型調整 |
| --- | --- | --- |
| 大眼鮪、青甘鰺、巴拉金梭魚、石鯛 | 多視圖投影互相重疊，尾部有多餘的橫向平面，有些只剩半邊尾鰭 | 從每種原始貼圖的側面取色，分別定義頭、腹、背與尾柄截面。左右胸鰭獨立伸出，尾鰭沿垂直面分成兩葉。大眼鮪增加上下兩列離鰭。石鯛保留較高的魚身及黑帶。移除大眼鮪和石鯛舊的翻轉補償。 |
| 雨傘旗魚 | 背面可見多餘的眼睛，腹側有大片黑色薄片 | 解開既有三角形貼圖，從側視色彩重建圓截面長吻、帆狀背鰭與後段小鰭，拉直原始彎姿後才交給遊戲骨架。 |
| 錦繡龍蝦、泰國蝦 | 原先分別沿用日本龍蝦與日本沼蝦，掃描的腿和觸鬚還會與程序零件重疊 | 自建頭胸甲、眼柄、六節腹甲、尾扇、龍蝦甲棘及泰國蝦鋸齒額角。遊戲用同一套關節補上足、觸鬚與螯。標本館把這些零件合成一個額外網格，使用兩次繪製即可展示一隻蝦。單獨在檢視器開啟 GLB 只會看見甲殼本體。 |
| 鱷雀鱔、大口與小口黑鱸、斑點叉尾鮰、扁頭鯰、金目鱸 | 部分材質偏黃或粉紅，兩種鯰魚的頭尾特徵不夠清楚 | 沿原表面法線加強輪廓，修改菱鱗、側帶與斑駁度。加深叉尾鮰尾叉，拉寬扁頭鯰頭部。 |
| 虎鯊、大白鯊、黑鮪魚、虹鱒、旗魚 | 近距離可見直線折角，部分體色對比單一 | 依邊長和曲率插值，保留鰓部與銳邊。調整鯊魚背腹明暗和魚體色素變化，原有骨架、權重索引、動作片段及模型署名保留。 |

## 重建與檢查

工具由專案根目錄執行。使用 Python 3.12、NumPy、SciPy、Pillow 與 DracoPy 2.2。前兩個腳本會以 Git 取回基準模型，淺層複製若缺少該筆提交，可把當時的模型資料夾路徑當作第一個參數。甲殼生成不需原檔。

```sh
python src/tools/fins.py
python src/tools/specimen_detail.py
python src/tools/decapods.py
node --test tests/specimen-detail.test.js tests/intertidal-life.test.js tests/fish-anatomy.test.js tests/wildlife.test.js
```

16 項相關測試通過。另以 Khronos glTF Validator 2.0.0-dev.3.10 檢查這 20 個檔案，沒有格式錯誤。沿用原模型的部分檔案保留切線由引擎產生及蒙皮網格位於非根節點等警告。另以 Chromium 和 SwiftShader 實際載入並檢視側面、斜角、背腹面，蝦類也檢視帶關節與靜態合併的版本。格式檢查不能取代生物學鑑定。部分貼圖沿用原美術素材，未做逐尾實物量測，也未在手機上量測這批較細緻網格的耗電與長時間幀率。

## 外形參考

- [NOAA 大比目魚](https://www.fisheries.noaa.gov/species/pacific-halibut)、[桂濱水族館赤魟](https://katurahama-aquarium.note.jp/n/n1881f6855bd8)。
- [NOAA 大眼鮪](https://www.fisheries.noaa.gov/species/pacific-bigeye-tuna/resources)、[青甘鰺](https://www.fishbase.se/FieldGuide/FieldGuideSummary.php?c_code=710&genusname=Seriola&speciesname=lalandi)、[石鯛科](https://fishesofaustralia.net.au/Home/family/331)、[大梭魚](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/great-barracuda/)、[帆旗魚類外形](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/sailfish/)。
- [錦繡龍蝦](https://marine-lobsters.linnaeus.naturalis.nl/linnaeus_ng/app/views/species/taxon.php?epi=25&id=27994)、[FAO 泰國蝦](https://www.fao.org/fishery/docs/CDrom/aquaculture/I1129m/file/en/en_giantriverprawn.htm)。
- [鱷雀鱔](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/alligator-gar/)、[兩種黑鱸](https://tpwd.texas.gov/publications/pwdpubs/media/pwd_bk_k0700_0717.pdf#page=78)、[叉尾鮰](https://tpwd.texas.gov/huntwild/wild/species/ccf/)、[扁頭鯰](https://tpwd.texas.gov/huntwild/wild/species/catfish/)、[金目鱸](https://fishesofaustralia.net.au/home/species/4643)、[大白鯊](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/white-shark/)。
