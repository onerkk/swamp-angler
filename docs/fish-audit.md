# 魚獲模型與任務魚核對

**圖鑑 90 筆都有可載入的 3D 模型，其中有些借用其他物種的外形。** 現實魚類有 74 筆，含海馬與彈塗魚。另有 10 筆蝦、蟹、貝類與沙蠶，6 筆在遊戲中標為傳說或幻想。圖鑑的學名欄照錄遊戲設定，尚未經生物分類鑑定。

## 任務中會遇到的差異

- 第五章和後日談二的北極紅點鮭，用的是白斑紅點鮭掃描。後日談二的江鱈取自太平洋鱈。第七章的海水石斑，模型原題卻寫「淡水」，且只有 429 個三角面。
- 第六章收集第七片月鱗要釣月神鯉。牠和黃金錦鯉、月光幽靈魚共用 `koi.glb`，遊戲再分別調整輪廓、色澤或透明度。
- 14 項大師挑戰按 `BOSS.sp` 選圖鑑物種，另設定體長和搏魚參數。「礁洞之主」用龍膽石斑條目的マハタ掃描，「老青」用青魚條目的鯉魚掃描。「石佛」「冰湖之狼」「夜行劍客」和「滄淵」各有依設定圖生成的模型。
- 主線與後日談有 21 個指定物種的捕獲條件，北極紅點鮭重複一次，共 20 種。再納入月神鯉和 14 項挑戰，扣除重複的鱷雀鱔、哲羅鮭與旗魚，共 **32 種固定目標**。終章的滄淵已計入挑戰。隨機任務會依等級、可到達的釣點及稀有度選魚，不另列為固定目標。

## 如何讀這份清單

依 [圖鑑](../src/c.js)、[模型對照與署名](../src/m.js)、[素材更換紀錄](../src/PROGRESS.md)、[生成流程](../src/fish6/sea2/README.md) 和 GLB 內嵌資料核對。早期製作流程與後來有更換紀錄的檔案有出入時，以後者為準。舊檔名或著色器的 `BAKED` 分組不足以判定是否為實物掃描。

| 判定依據 | 圖鑑筆數 | 可確認的範圍 |
| --- | ---: | --- |
| 實物或標本掃描紀錄 | 30 | 含代用素材。表內短碼沿用專案紀錄，未向原典藏單位確認學名。 |
| 原創程序建模 | 1 | 淡水神仙魚用[建模腳本](../src/tools/scalare.cjs)生成，取代舊版藍帶荷包魚。形態參考 [FishBase](https://www.fishbase.org/FieldGuide/FieldGuideSummary.php?GenusName=Pterophyllum&SpeciesName=scalare&pda=1&sps=)。 |
| GLB 內嵌模型標題與作者 | 23 | 含共用錦鯉的 3 筆。名稱相符只代表素材標題對得上，製作方式仍可能不同。 |
| 依設定圖生成 | 20 | 含 17 筆現實魚類、神話海馬獸、滄淵與美人魚。 |
| 潮間帶現場採程式模型 | 9 | 圖鑑對照有 GLB，現場採集另組裝網格和貼圖。 |
| 可辨識多視圖貼圖，網格來源待查 | 7 | 逐一查看內嵌貼圖，尚無足夠證據確認原始建模方式。 |

90 筆對應 88 個 GLB 路徑。逐檔比較 SHA-256 後有 87 份相異內容。除了三款傳說鯉共用一檔，飛扁與土魠雖分成兩個檔案，位元內容完全相同。

飛扁與土魠原先直接沿用同一份日本馬加鰆掃描（專案紀錄為 ffishAsia-and-floraZia，CC0）。現在載入後依[農業部的兩魚比較](https://fae.moa.gov.tw/map/food_item.php?id=218&type=AS01)與 [FishBase 棘鰆形態描述](https://www.fishbase.org/summary/Acanthocybium-solandri)區分體形、吻部、尾叉與體側橫帶。兩種外形都是近似，尚缺各自物種的掃描。以 Chromium 與 SwiftShader 同視角檢視兩魚，並以 `node --test tests/mackerel.test.js` 檢查三角面朝向、體長、貼圖座標及游動與展示時的外形。

下表的檔名以 `models/` 為起點。三角面數加總檔內所有網格，實際顯示可能選取部分網格、刪除破面或新增部位。面數有助於找出近景輪廓可能簡化的模型，不能單獨拿來評定寫實度。固定任務來自[故事章節](../src/v.js)、[月鱗條件](../src/p.js)與[大師挑戰](../src/o.js)，「—」表示未列為固定捕獲目標。

## 固定任務與大師挑戰（32）

| 代號 | 圖鑑名稱 | 遊戲所列學名 | 固定任務 | 模型檔 | 三角面 | 來源、外形及限制 |
| --- | --- | --- | --- | --- | ---: | --- |
| bluegill | 藍鰓太陽魚 | Lepomis macrochirus | 第一章 | bluegill.glb | 976 | 原題「Low-Poly Bluegill Fish」。低面數。程式補鰓蓋暗斑與臉頰色。 |
| crappie | 黑斑刺蓋太陽魚 | Pomoxis nigromaculatus | 第二章 | crappie.glb | 608 | 原題「Black Crappie」。只有 608 面，近看輪廓細節有限。 |
| channel | 斑點叉尾鮰 | Ictalurus punctatus | 第三章 | channel.glb | 8000 | 原題「Channel catfish」。名稱相符，未見標本編號。 |
| gar | 鱷雀鱔 | Atractosteus spatula | 第四章、挑戰「巨型鱷雀鱔」 | gar.glb | 7296 | 原題「Alligator Gar」。名稱相符。挑戰長度倍率 1.5。 |
| trout | 虹鱒 | Oncorhynchus mykiss | 第五章 | trout.glb | 3920 | 原題「Rainbow Trout」。名稱相符。原檔分魚身、鰭、嘴、眼。 |
| char | 北極紅點鮭 | Salvelinus alpinus | 第五章、後日談二 | fish_char.glb | 15999 | 代用。白斑紅點鮭掃描，兩次故事任務沿用。 |
| moonkoi | 月神鯉 | Cyprinus selene（傳說） | 第六章月鱗 | koi.glb | 522 | 原題「Koi Fish」。共用錦鯉，調整尾部輪廓及銀藍色。第七片月鱗的條件。 |
| amber | 紅甘 | Seriola dumerili | 第七章 | fish_amber.glb | 16000 | 掃描。紅甘鰺，紀錄 a8a9844f。 |
| grouper | 石斑 | Epinephelus coioides | 第七章 | grouper.glb | 429 | 原題「lowpoly freshwater grouper」。來源存疑。標題寫淡水，圖鑑設定海水。僅 429 面。 |
| marlin | 旗魚 | Makaira nigricans | 終章、挑戰「旗魚王」 | marlin.glb | 8262 | 原題「Blue Marlin」。名稱相符。有別於雨傘旗魚及劍旗魚的 GLB。 |
| sail | 雨傘旗魚 | Istiophorus platypterus | 終章 | fish_sail.glb | 12000 | 設定圖生成。圖鑑的帆狀背鰭及吻部比例仍須對照實魚。 |
| seaking | 滄淵 | Rex abyssi（傳說） | 終章、挑戰「滄淵」 | king_v2.glb | 40000 | 傳說。依設定圖生成，使用滄淵角色骨架與表情。 |
| hardclam | 文蛤 | Meretrix lusoria | 後日談一 | fish_hardclam.glb | 12000 | 潮間帶。圓拱殼瓣、鉸鏈與殼面照片。 |
| razor | 竹蟶 | Solen strictus | 後日談一 | fish_razor.glb | 12000 | 潮間帶。長筒雙殼、斧足與兩根水管。 |
| hermit | 寄居蟹 | Coenobita rugosus | 後日談一 | fish_hermit.glb | 16000 | 潮間帶。螺殼、眼柄與縮回殼內的動作。 |
| burbot | 江鱈 | Lota lota | 後日談二 | fish_burbot.glb | 15999 | 代用。太平洋鱈（マダラ）掃描。遊戲以長身骨架驅動。 |
| taimen | 哲羅鮭 | Hucho taimen | 後日談二、挑戰「冰湖之狼」 | fish_taimen.glb | 12000 | 設定圖生成。後日談和挑戰共用。 |
| gomphina | 赤嘴蛤 | Gomphina aequilatera | 後日談三 | fish_gomphina.glb | 11999 | 潮間帶。按赤嘴蛤比例建立殼瓣，另有殼面照片。 |
| mudskip | 彈塗魚 | Periophthalmus modestus | 後日談三 | fish_mudskip.glb | 12000 | 潮間帶。依輪廓建立身體，另有眼睛和胸鰭。 |
| fiddler | 招潮蟹 | Uca arcuata | 後日談三 | fish_fiddler.glb | 16000 | 潮間帶。大小螯、眼柄與步足關節。 |
| laketrout | 湖紅點鮭 | Salvelinus namaycush | 後日談四 | fish_laketrout.glb | 12000 | 設定圖生成。斑紋和尾鰭未逐一比對。 |
| whitefish | 白鮭 | Coregonus clupeaformis | 後日談四 | fish_whitefish.glb | 2230 | 原題「Siika - Whitefish」。來源只給通稱，不能確認與圖鑑的種相符。 |
| flathead | 扁頭鯰 | Pylodictis olivaris | 挑戰「鯰魚之王」 | flathead.glb | 8000 | 原題「Flathead Catfish」。名稱相符。挑戰長度倍率 1.45。 |
| gwhite | 大白鯊 | Carcharodon carcharias | 挑戰「大白鯊女王」 | gwhite.glb | 3690 | 原題「Great White Shark」。標題相符，材質卻命名為 mat_0-megalodon.jpg，仍須查證貼圖。 |
| arapaima | 巨骨舌魚 | Arapaima gigas | 挑戰「沉鐘」 | fish_arapaima.glb | 99930 | 原題「Pirarucu」。標題為通稱。材質名含 tripo_material，建模方法未確認。 |
| mekong | 湄公河巨鯰 | Pangasianodon gigas | 挑戰「石佛」 | fish_mekong.glb | 12000 | 設定圖生成。挑戰「石佛」沿用此檔。 |
| grouper2 | 龍膽石斑 | Epinephelus lanceolatus | 挑戰「礁洞之主」 | fish_grouper2.glb | 15999 | 代用。紀錄為マハタ，695731，未見圖鑑物種的標本佐證。 |
| gt | 浪人鰺 | Caranx ignobilis | 挑戰「斷線者」 | fish_gt.glb | 15998 | 掃描。紀錄為ロウニンアジ，e6446df5。 |
| tuna | 黑鮪魚 | Thunnus orientalis | 挑戰「黑潮之王」 | tuna.glb | 3044 | 原題「Bluefin Tuna」。標題只到 Bluefin Tuna，無法判斷是哪一種黑鮪。 |
| swordfish | 劍旗魚 | Xiphias gladius | 挑戰「夜行劍客」 | fish_swordfish.glb | 12000 | 設定圖生成。使用獨立檔案，須核對長吻細節。 |
| tarpon | 大眼海鰱 | Megalops cyprinoides | 挑戰「月下銀王」 | fish_tarpon.glb | 15999 | 掃描。紀錄為イセゴイ，20b2d6ec。挑戰長度倍率 2.6。 |
| blackcarp | 青魚 | Mylopharyngodon piceus | 挑戰「老青」 | fish_blackcarp.glb | 15998 | 代用。紀錄為コイ（鯉魚），e46b8aa1。與鯉魚條目的檔案不同。 |

## 其他代用與共用模型（10）

| 代號 | 圖鑑名稱 | 遊戲所列學名 | 固定任務 | 模型檔 | 三角面 | 來源、外形及限制 |
| --- | --- | --- | --- | --- | ---: | --- |
| threadfin | 絲鰺 | Alectis ciliaris | — | fish_threadfin.glb | 16000 | 代用。平線若鰺掃描。圖鑑所述的長絲狀鰭仍須核對。 |
| maori | 海雞母 | Lutjanus rivulatus | — | fish_maori.glb | 16000 | 代用。來源寫黃足笛鯛掃描，開發紀錄寫オキフエダイ。 |
| puffer | 河豚 | Arothron hispidus | — | fish_puffer.glb | 16000 | 代用。來源寫黑點多紀魨，圖鑑描述為白點叉鼻魨。 |
| wahoo | 飛扁 | Acanthocybium solandri（棘鰆） | — | fish_wahoo.glb | 15999 | 代用。載入後收窄魚身、拉長上下頜、減淺尾叉，補藍綠背色與較寬的橫帶。 |
| sawara | 土魠 | Scomberomorus commerson | — | fish_sawara.glb | 15999 | 代用。保留日本馬加鰆掃描的原始輪廓，補上較密的細波紋。 |
| clarias | 塘蝨 | Clarias batrachus | — | fish_clarias.glb | 15999 | 代用。紀錄以鯰魚（ナマズ）掃描，未證實與圖鑑物種相同。 |
| snakehead | 線鱧 | Channa striata | — | fish_snakehead.glb | 15999 | 代用。來源寫烏鱧，紀錄 f00d3f9e。 |
| perch | 鱖魚 | Siniperca chuatsi | — | fish_mandarin.glb | 16000 | 代用。來源寫日本少鱗鱖，紀錄為オヤニラミ。 |
| lobster | 龍蝦 | Panulirus ornatus（錦繡龍蝦） | — | crust_lobster.glb | 16000 | 代用。圖鑑寫錦繡龍蝦，來源寫日本龍蝦。另加分節觸角與步足。 |
| prawn | 泰國蝦 | Macrobrachium rosenbergii（羅氏沼蝦） | — | crust_prawn.glb | 15999 | 代用。圖鑑寫羅氏沼蝦，來源寫日本沼蝦。另加分節長螯。 |

## 淡水神仙魚（1）

| 代號 | 圖鑑名稱 | 遊戲所列學名 | 固定任務 | 模型檔 | 三角面 | 來源、外形及限制 |
| --- | --- | --- | --- | --- | ---: | --- |
| angelfish | 神仙魚 | Pterophyllum scalare | — | fish_angelfish.glb | 27552 | 原創數位模型。側扁銀色身體、四道黑色條紋、高背鰭與臀鰭、成對絲狀腹鰭。各鰭共用身體骨架，未模擬逐根軟鰭的流體阻力。 |

## 其他有掃描紀錄的模型（13）

| 代號 | 圖鑑名稱 | 遊戲所列學名 | 固定任務 | 模型檔 | 三角面 | 來源、外形及限制 |
| --- | --- | --- | --- | --- | ---: | --- |
| blenny | 鬚鳚 | Blenniidae（鳚科） | — | fish_blenny.glb | 15999 | 掃描。紀錄為センカエルウオ，19d18f71。圖鑑僅列科名。 |
| seahorse | 海馬 | Hippocampus kuda | — | fish_seahorse.glb | 15998 | RISDNaturelab 標本掃描。原題僅 Seahorse，物種未確認。使用直立骨架。 |
| eel | 鱸鰻 | Anguilla marmorata | — | fish_eel.glb | 15998 | 掃描。紀錄為オオウナギ，13fbb800。使用長身骨架。 |
| porgy | 黑鯛 | Acanthopagrus schlegelii | — | fish_porgy.glb | 15999 | 掃描。紀錄 865614b9。 |
| parrot | 鸚哥魚 | Scarus ghobban | — | fish_parrot.glb | 15999 | 掃描。紀錄為アオブダイ，dac67238。與圖鑑學名的對應待核。 |
| redbream | 真鯛 | Pagrus major | — | fish_redbream.glb | 15999 | 掃描。紀錄 96738994。 |
| emperor | 青嘴龍占 | Lethrinus nebulosus | — | fish_emperor.glb | 16000 | 掃描。紀錄為ハマフエフキ，7b56a350。與圖鑑學名的對應待核。 |
| skipjack | 正鰹 | Katsuwonus pelamis | — | fish_skipjack.glb | 15999 | 掃描。紀錄 9431157b。 |
| yellowfin | 黃鰭鮪 | Thunnus albacares | — | fish_yellowfin.glb | 16000 | 掃描。紀錄 d4eeea97。 |
| spgar | 斑點雀鱔 | Lepisosteus oculatus | — | fish_spgar.glb | 15998 | MTSUichthyology 標本掃描，將彎曲標本拉直。 |
| bowfin | 弓鰭魚 | Amia calva | — | fish_bowfin.glb | 15996 | MTSUichthyology 標本掃描，將彎曲標本拉直。 |
| carp | 鯉魚 | Cyprinus carpio | — | fish_carp.glb | 15998 | 掃描。紀錄 6b404d20，與青魚條目的來源不同。 |
| crucian | 鯽魚 | Carassius auratus | — | fish_crucian.glb | 15999 | 掃描。紀錄 61ec706d，物種待核。 |

## 其他有內嵌來源的模型（8）

| 代號 | 圖鑑名稱 | 遊戲所列學名 | 固定任務 | 模型檔 | 三角面 | 來源、外形及限制 |
| --- | --- | --- | --- | --- | ---: | --- |
| silvercarp | 鰱魚 | Hypophthalmichthys molitrix | — | fish_silvercarp.glb | 30000 | 原題「Silver Carp」。名稱相符，未見標本編號。 |
| grasscarp | 草魚 | Ctenopharyngodon idella | — | fish_grasscarp.glb | 30000 | 原題「Grass carp」。名稱相符，未見標本編號。 |
| lmbass | 大口黑鱸 | Micropterus salmoides | — | lmbass.glb | 8000 | 原題「Largemouth bass」。名稱相符，未見標本編號。 |
| smbass | 小口黑鱸 | Micropterus dolomieu | — | smbass.glb | 8000 | 原題「Smallmouth bass」。名稱相符，未見標本編號。 |
| barra | 金目鱸 | Lates calcarifer | — | barra.glb | 4104 | 原題「Barramundi fish」。一般載入此檔，備援另有 Microsoft 掃描。 |
| pike | 白斑狗魚 | Esox lucius | — | pike.glb | 11905 | 原題「Northern Pike (Esox lucius)」。標題含圖鑑所列學名。 |
| ribbon | 白帶魚 | Trichiurus lepturus | — | ribbon.glb | 18304 | 原題「hairtail fish」。執行時只取頂點數最多的部分。使用長身骨架。 |
| shark | 虎鯊 | Galeocerdo cuvier | — | tigershark.glb | 4832 | 原題「Tiger Shark」。名稱相符。原始網格名稱標為 lowpoly。 |

## 其他依設定圖生成的模型（12）

| 代號 | 圖鑑名稱 | 遊戲所列學名 | 固定任務 | 模型檔 | 三角面 | 來源、外形及限制 |
| --- | --- | --- | --- | --- | ---: | --- |
| clownfish | 公子小丑魚 | Amphiprion ocellaris | — | fish_clownfish.glb | 12000 | 設定圖生成。胸鰭分側驅動。 |
| bluetang | 擬刺尾鯛 | Paracanthurus hepatus | — | fish_bluetang.glb | 12000 | 設定圖生成。色帶、體形仍須比對。 |
| copperband | 長吻蝴蝶魚 | Chelmon rostratus | — | fish_copperband.glb | 12000 | 設定圖生成。長吻與眼斑仍須比對。 |
| scat | 變身苦 | Scatophagus argus | — | fish_scat.glb | 16000 | 設定圖生成。sea2 留有製作紀錄。 |
| rabbit | 星點臭肚 | Siganus guttatus | — | fish_rabbit.glb | 16000 | 設定圖生成。sea2 留有製作紀錄。 |
| yperch | 黃金鱸 | Perca flavescens | — | fish_yperch.glb | 12000 | 設定圖生成。未見相符實物掃描紀錄。 |
| cobia | 海鱺 | Rachycentron canadum | — | fish_cobia.glb | 12000 | 設定圖生成。未見相符實物掃描紀錄。 |
| wrasse | 曲紋唇魚 | Cheilinus undulatus | — | fish_wrasse.glb | 12000 | 設定圖生成。未見相符實物掃描紀錄。 |
| tilapia | 吳郭魚 | Oreochromis niloticus | — | fish_tilapia.glb | 12000 | 設定圖生成。未見相符實物掃描紀錄。 |
| peacock | 孔雀鱸 | Cichla ocellaris | — | fish_peacock.glb | 12000 | 設定圖生成。未見相符實物掃描紀錄。 |
| reba | 印度鯪 | Cirrhinus reba | — | fish_reba.glb | 12000 | 設定圖生成。未見相符實物掃描紀錄。 |
| mahi | 鬼頭刀 | Coryphaena hippurus | — | fish_mahi.glb | 12000 | 設定圖生成。未見相符實物掃描紀錄。 |

## 多視圖貼圖，尚未釐清網格來源（7）

| 代號 | 圖鑑名稱 | 遊戲所列學名 | 固定任務 | 模型檔 | 三角面 | 來源、外形及限制 |
| --- | --- | --- | --- | --- | ---: | --- |
| barracuda | 巴拉金梭魚 | Sphyraena barracuda | — | fish_barracuda.glb | 16000 | 多視圖貼圖。可見長吻、齒列、體側黑斑。網格來源待查。 |
| bigeye | 大眼鮪 | Thunnus obesus | — | fish_bigeye.glb | 16000 | 多視圖貼圖。程式翻正身體，背腹貼圖分區仍須核對。 |
| stingray | 赤魟 | Hemitrygon akajei | — | fish_stingray.glb | 16000 | 多視圖貼圖。腹面圖沿用淡化背紋。胸鰭分側驅動。 |
| amberjack | 青甘鰺 | Seriola lalandi | — | fish_amberjack.glb | 16000 | 多視圖貼圖。可見側線黃帶與黃色尾鰭。網格來源待查。 |
| knifejaw | 石鯛 | Oplegnathus fasciatus | — | fish_knifejaw.glb | 16000 | 多視圖貼圖。可見黑白條紋。程式將身體翻正。 |
| halibut | 大比目魚 | Hippoglossus stenolepis | — | fish_halibut.glb | 16000 | 多視圖貼圖。腹面圖保留淡化的眼部與背紋。使用扁平魚骨架。 |
| sunfish | 翻車魚 | Mola mola | — | fish_sunfish.glb | 16000 | 多視圖貼圖。程式校正側面貼圖方向，背鰭、臀鰭分別驅動。 |

## 其他傳說、幻想及潮間帶生物（7）

| 代號 | 圖鑑名稱 | 遊戲所列學名 | 固定任務 | 模型檔 | 三角面 | 來源、外形及限制 |
| --- | --- | --- | --- | --- | ---: | --- |
| golden | 黃金錦鯉 | Cyprinus aurum（傳說） | — | koi.glb | 522 | 原題「Koi Fish」。共用錦鯉。加高魚身、改為金色。 |
| ghost | 月光幽靈魚 | Lumina spectra（傳說） | — | koi.glb | 522 | 原題「Koi Fish」。共用錦鯉。收窄魚身、加高尾部、改為半透明。 |
| seabeast | 神話海馬獸 | Hippocampus draconis（幻想） | — | fish_seabeast.glb | 12000 | 幻想。依設定圖生成，使用 12 節主骨架。 |
| mermaid | 美人魚 | Sirena paludis（幻想） | — | mermaid_v2.glb | 40000 | 幻想。霜汐的設定圖生成模型，另有角色骨架與表情。 |
| tellin | 海瓜子 | Moerella iridescens | — | fish_tellin.glb | 12000 | 潮間帶。薄殼比例與專用殼面照片。 |
| ghostcrab | 沙蟹 | Ocypode ceratophthalmus | — | fish_ghostcrab.glb | 16000 | 潮間帶。雙螯、眼柄及分節步足。 |
| ragworm | 沙蠶 | Perinereis aibuhitensis | — | fish_ragworm.glb | 12000 | 潮間帶。分節身體隨相位彎動。 |

## 玩家實際看到的模型

- [一般魚獲](../src/c.js)先取已載入的 GLB。尚未載妥或失敗時可能顯示程序模型。另有 11 筆在 `SCANMAP` 中設定金目鱸掃描備援，使用時調整顏色或比例。[圖鑑](../src/e.js)會檢查載入狀態，模型就緒後可重建。這些備援未算作各物種的獨立掃描。
- [潮間帶](../src/tide.js)以 `creaModel` 建立 9 種生物。[水族箱](../src/w.js)也會呼叫潮間帶模型。龍蝦和泰國蝦另用 [crust.js](../src/crust.js) 組裝會動的足與觸角。
- [標本館](../src/hall.js)使用靜態網格。[美人魚與滄淵](../src/mer.js)在動態展示用角色骨架和表情控制器。月光灣的霜汐在模型就緒前可先顯示平面圖。上述處理會影響不同場景的觀感。

## 怎麼重跑

新增 [模型稽核測試](../tests/fish-audit.test.js)，避免出現模型能載入，卻漏查任務目標或共用檔案的情況。從專案根目錄執行下列命令，無須連網。

```sh
node --test tests/fish-audit.test.js
```

本次三項通過。測試核對圖鑑、任務、表格、內嵌貼圖參照與檔案內容，使用專案的 Three.js 和 Draco 解壓模型，逐筆檢查網格、骨架權重、骨骼矩陣和兩個時點的取樣頂點位移，另組裝 9 種潮間帶生物並確認貼圖檔存在。

測試以 [native-glb.cjs](../tests/native-glb.cjs) 讀取靜態幾何，再套用遊戲的執行期骨架。沒有還原原檔所有蒙皮動畫，也沒有在 GPU 上逐筆繪製、逐種實釣、逐款手機測速或對照實魚標本。若更換資產，請更新表內檔名、面數、來源及共用關係，重新檢查近景與腹面。
