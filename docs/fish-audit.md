# 魚獲模型與任務魚核對

[開啟 3D 檢視頁](https://onerkk.github.io/swamp-angler/fish-studio.html) · [模型改版與測試紀錄](fish-remodel.md) · [原版清單](https://github.com/onerkk/swamp-angler/blob/1167577a/docs/fish-audit.md)

90 筆圖鑑各自對應一份不同的 3D 檔案。按遊戲分類，74 筆是現實魚類，10 筆是蝦、蟹、貝類與沙蠶，6 筆是傳說或幻想角色。學名沿用遊戲資料。獨立檔案、實物掃描、手工造型各有不同意義，不能由網格數量推斷物種鑑定結果。

主線與後日談有 21 個指定物種的捕獲條件，其中北極紅點鮭出現兩次。20 種指定魚獲加上第六章月神鯉、14 項大師挑戰，扣除重複的鱷雀鱔、哲羅鮭與旗魚，共 32 種固定目標。隨機任務依等級、釣點及稀有度抽取。挑戰沿用對應圖鑑模型，另有戰鬥與體長參數。

表中的「正側」為固定展示姿勢，直立角色朝向鏡頭。「轉身」為另一角度的骨架姿勢。均使用遊戲載入器與獨立固定燈光。三角面只計 GLB 內網格，未計執行時附加的肢體、表情和道具。九種潮間帶生物另有[現場採集模型](../src/tide.js)。載入期間或網路失敗時，遊戲可顯示備援造型。

## 固定任務與大師挑戰（32）

| 代號 | 圖鑑名稱 | 遊戲所列學名 | 固定任務 | 模型檔 | 三角面 | 說明與畫面 |
| --- | --- | --- | --- | --- | ---: | --- |
| bluegill | 藍鰓太陽魚 | Lepomis macrochirus | 第一章 | bluegill.glb | 21120 | 重建高側扁身體、長胸鰭、鰓蓋暗斑和背鰭眼斑。 [外形參考](https://ohiodnr.gov/discover-and-learn/animals/fish/bluegill-sunfish) [正側](../tests/evidence/fish/bluegill-side.webp) · [轉身](../tests/evidence/fish/bluegill-turn.webp) |
| crappie | 黑斑刺蓋太陽魚 | Pomoxis nigromaculatus | 第二章 | crappie.glb | 21660 | 重建深身、長口裂、背臀鰭及不規則深色斑。原模型僅 608 面。 [外形參考](https://tpwd.texas.gov/huntwild/wild/species/crappie/) [正側](../tests/evidence/fish/crappie-side.webp) · [轉身](../tests/evidence/fish/crappie-turn.webp) |
| channel | 斑點叉尾鮰 | Ictalurus punctatus | 第三章 | channel.glb | 16280 | 保留原素材並修整曲面、輪廓及貼圖。 原題「Channel catfish」。 [正側](../tests/evidence/fish/channel-side.webp) · [轉身](../tests/evidence/fish/channel-turn.webp) |
| gar | 鱷雀鱔 | Atractosteus spatula | 第四章、挑戰「巨型鱷雀鱔」 | gar.glb | 17586 | 保留原素材並修整曲面、輪廓及貼圖。 原題「Alligator Gar」。 [正側](../tests/evidence/fish/gar-side.webp) · [轉身](../tests/evidence/fish/gar-turn.webp) |
| trout | 虹鱒 | Oncorhynchus mykiss | 第五章 | trout.glb | 15680 | 保留原素材並修整曲面、輪廓及貼圖。 原題「Rainbow Trout」。 [正側](../tests/evidence/fish/trout-side.webp) · [轉身](../tests/evidence/fish/trout-turn.webp) |
| char | 北極紅點鮭 | Salvelinus alpinus | 第五章、後日談二 | fish_char.glb | 20814 | 重建深背、淺斑、暖色腹、下鰭白緣和脂鰭。參考繁殖期體色，不再使用白斑紅點鮭。 [外形參考](https://www.adfg.alaska.gov/index.cfm?adfg=arcticchar.printerfriendly) [正側](../tests/evidence/fish/char-side.webp) · [轉身](../tests/evidence/fish/char-turn.webp) |
| moonkoi | 月神鯉 | Cyprinus selene（傳說） | 第六章月鱗 | fish_moonkoi.glb | 23704 | 獨立重建。弦月紋、長胸鰭及銀藍鱗片。第七片月鱗的任務條件不變。 [正側](../tests/evidence/fish/moonkoi-side.webp) · [轉身](../tests/evidence/fish/moonkoi-turn.webp) |
| amber | 紅甘 | Seriola dumerili | 第七章 | fish_amber.glb | 16000 | 掃描。紅甘鰺，紀錄 a8a9844f。 [正側](../tests/evidence/fish/amber-side.webp) · [轉身](../tests/evidence/fish/amber-turn.webp) |
| grouper | 石斑 | Epinephelus coioides | 第七章 | grouper.glb | 21174 | 重建海水石斑的圓尾、口裂、斜帶和橙色小點。原 429 面淡水素材已替換。 [外形參考](https://ciesm.org/atlas/fishes_2nd_edition/Epinephelus_coioides.pdf#page=1) [正側](../tests/evidence/fish/grouper-side.webp) · [轉身](../tests/evidence/fish/grouper-turn.webp) |
| marlin | 旗魚 | Makaira nigricans | 終章、挑戰「旗魚王」 | marlin.glb | 15260 | 保留原素材並修整曲面、輪廓及貼圖。 原題「Blue Marlin」。 [正側](../tests/evidence/fish/marlin-side.webp) · [轉身](../tests/evidence/fish/marlin-turn.webp) |
| sail | 雨傘旗魚 | Istiophorus platypterus | 終章 | fish_sail.glb | 23286 | 重建細長吻部與帆狀背鰭，校正眼睛和尾部。 [正側](../tests/evidence/fish/sail-side.webp) · [轉身](../tests/evidence/fish/sail-turn.webp) |
| seaking | 滄淵 | Rex abyssi（傳說） | 終章、挑戰「滄淵」 | king_v2.glb | 54138 | 保存原角色臉部與體態，另建鱗甲、腰部穩定鰭、尾部和鰭骨。 [正側](../tests/evidence/fish/seaking-side.webp) · [轉身](../tests/evidence/fish/seaking-turn.webp) |
| hardclam | 文蛤 | Meretrix lusoria | 後日談一 | fish_hardclam.glb | 12000 | 潮間帶。圓拱殼瓣、鉸鏈與殼面照片。 [正側](../tests/evidence/fish/hardclam-side.webp) · [轉身](../tests/evidence/fish/hardclam-turn.webp) |
| razor | 竹蟶 | Solen strictus | 後日談一 | fish_razor.glb | 12000 | 潮間帶。長筒雙殼、斧足與兩根水管。 [正側](../tests/evidence/fish/razor-side.webp) · [轉身](../tests/evidence/fish/razor-turn.webp) |
| hermit | 寄居蟹 | Coenobita rugosus | 後日談一 | fish_hermit.glb | 16000 | 潮間帶。螺殼、眼柄與縮回殼內的動作。 [正側](../tests/evidence/fish/hermit-side.webp) · [轉身](../tests/evidence/fish/hermit-turn.webp) |
| burbot | 江鱈 | Lota lota | 後日談二 | fish_burbot.glb | 27504 | 重建長身、單根頦鬚、兩段背鰭和長臀鰭。原先套用了太平洋鱈。 [外形參考](https://www.adfg.alaska.gov/static/education/educators/curricula/pdfs/lets_go_ice_fishing_ch10_fish_identification_guide.pdf#page=2) [正側](../tests/evidence/fish/burbot-side.webp) · [轉身](../tests/evidence/fish/burbot-turn.webp) |
| taimen | 哲羅鮭 | Hucho taimen | 後日談二、挑戰「冰湖之狼」 | fish_taimen.glb | 11992 | 設定圖生成。後日談和挑戰共用。 保留原有貼圖，修整曲面、三角面與法線。 [正側](../tests/evidence/fish/taimen-side.webp) · [轉身](../tests/evidence/fish/taimen-turn.webp) |
| gomphina | 赤嘴蛤 | Gomphina aequilatera | 後日談三 | fish_gomphina.glb | 11999 | 潮間帶。按赤嘴蛤比例建立殼瓣，另有殼面照片。 [正側](../tests/evidence/fish/gomphina-side.webp) · [轉身](../tests/evidence/fish/gomphina-turn.webp) |
| mudskip | 彈塗魚 | Periophthalmus modestus | 後日談三 | fish_mudskip.glb | 12000 | 潮間帶。依輪廓建立身體，另有眼睛和胸鰭。 [正側](../tests/evidence/fish/mudskip-side.webp) · [轉身](../tests/evidence/fish/mudskip-turn.webp) |
| fiddler | 招潮蟹 | Uca arcuata | 後日談三 | fish_fiddler.glb | 16000 | 潮間帶。大小螯、眼柄與步足關節。 [正側](../tests/evidence/fish/fiddler-side.webp) · [轉身](../tests/evidence/fish/fiddler-turn.webp) |
| laketrout | 湖紅點鮭 | Salvelinus namaycush | 後日談四 | fish_laketrout.glb | 11998 | 設定圖生成。斑紋和尾鰭未逐一比對。 保留原有貼圖，修整曲面、三角面與法線。 [正側](../tests/evidence/fish/laketrout-side.webp) · [轉身](../tests/evidence/fish/laketrout-turn.webp) |
| whitefish | 白鮭 | Coregonus clupeaformis | 後日談四 | fish_whitefish.glb | 20868 | 重建鈍吻、小口、銀色側身和脂鰭。 [外形參考](https://www.michigan.gov/dnr/education/michigan-species/fish-species/whitefish) [正側](../tests/evidence/fish/whitefish-side.webp) · [轉身](../tests/evidence/fish/whitefish-turn.webp) |
| flathead | 扁頭鯰 | Pylodictis olivaris | 挑戰「鯰魚之王」 | flathead.glb | 16494 | 保留原素材並修整曲面、輪廓及貼圖。 原題「Flathead Catfish」。 [正側](../tests/evidence/fish/flathead-side.webp) · [轉身](../tests/evidence/fish/flathead-turn.webp) |
| gwhite | 大白鯊 | Carcharodon carcharias | 挑戰「大白鯊女王」 | gwhite.glb | 14760 | 保留原素材並修整曲面、輪廓及貼圖。 原題「Great White Shark」。 [正側](../tests/evidence/fish/gwhite-side.webp) · [轉身](../tests/evidence/fish/gwhite-turn.webp) |
| arapaima | 巨骨舌魚 | Arapaima gigas | 挑戰「沉鐘」 | fish_arapaima.glb | 99930 | 原題「Pirarucu」。標題為通稱。材質名含 tripo_material，建模方法未確認。 [正側](../tests/evidence/fish/arapaima-side.webp) · [轉身](../tests/evidence/fish/arapaima-turn.webp) |
| mekong | 湄公河巨鯰 | Pangasianodon gigas | 挑戰「石佛」 | fish_mekong.glb | 11997 | 設定圖生成。挑戰「石佛」沿用此檔。 保留原有貼圖，修整曲面、三角面與法線。 [正側](../tests/evidence/fish/mekong-side.webp) · [轉身](../tests/evidence/fish/mekong-turn.webp) |
| grouper2 | 龍膽石斑 | Epinephelus lanceolatus | 挑戰「礁洞之主」 | fish_grouper2.glb | 21174 | 依成魚設計厚頭、寬口、厚尾柄、雲斑與帶斑圓鰭。原先使用マハタ。 [外形參考](https://australian.museum/learn/animals/fishes/queensland-groper-epinephelus-lanceolatus-bloch-1790/) [正側](../tests/evidence/fish/grouper2-side.webp) · [轉身](../tests/evidence/fish/grouper2-turn.webp) |
| gt | 浪人鰺 | Caranx ignobilis | 挑戰「斷線者」 | fish_gt.glb | 15998 | 掃描。紀錄為ロウニンアジ，e6446df5。 [正側](../tests/evidence/fish/gt-side.webp) · [轉身](../tests/evidence/fish/gt-turn.webp) |
| tuna | 黑鮪魚 | Thunnus orientalis | 挑戰「黑潮之王」 | tuna.glb | 12176 | 保留原素材並修整曲面、輪廓及貼圖。 原題「Bluefin Tuna」。 [正側](../tests/evidence/fish/tuna-side.webp) · [轉身](../tests/evidence/fish/tuna-turn.webp) |
| swordfish | 劍旗魚 | Xiphias gladius | 挑戰「夜行劍客」 | fish_swordfish.glb | 11989 | 設定圖生成。使用獨立檔案，須核對長吻細節。 保留原有貼圖，修整曲面、三角面與法線。 [正側](../tests/evidence/fish/swordfish-side.webp) · [轉身](../tests/evidence/fish/swordfish-turn.webp) |
| tarpon | 大眼海鰱 | Megalops cyprinoides | 挑戰「月下銀王」 | fish_tarpon.glb | 15999 | 掃描。紀錄為イセゴイ，20b2d6ec。挑戰長度倍率 2.6。 [正側](../tests/evidence/fish/tarpon-side.webp) · [轉身](../tests/evidence/fish/tarpon-turn.webp) |
| blackcarp | 青魚 | Mylopharyngodon piceus | 挑戰「老青」 | fish_blackcarp.glb | 20256 | 重建較低的長體形、短背鰭和大暗鱗，去掉原鯉魚口鬚。 [外形參考](https://fishdb.sinica.edu.tw/taxon/381018-fishdb) [正側](../tests/evidence/fish/blackcarp-side.webp) · [轉身](../tests/evidence/fish/blackcarp-turn.webp) |

## 其他傳說和幻想角色（4）

| 代號 | 圖鑑名稱 | 遊戲所列學名 | 固定任務 | 模型檔 | 三角面 | 說明與畫面 |
| --- | --- | --- | --- | --- | ---: | --- |
| golden | 黃金錦鯉 | Cyprinus aurum（傳說） | — | fish_golden.glb | 24576 | 獨立重建。高肩、長背鰭、兩對口鬚和琥珀色眼。 [正側](../tests/evidence/fish/golden-side.webp) · [轉身](../tests/evidence/fish/golden-turn.webp) |
| ghost | 月光幽靈魚 | Lumina spectra（傳說） | — | fish_ghost.glb | 20392 | 獨立重建。窄尾柄、透明肌節、發光點和深叉尾。 [正側](../tests/evidence/fish/ghost-side.webp) · [轉身](../tests/evidence/fish/ghost-turn.webp) |
| seabeast | 神話海馬獸 | Hippocampus draconis（幻想） | — | fish_seabeast.glb | 21387 | 保留原有頭身，另建分岔角、鬚、長尾和放射狀尾鰭。 [正側](../tests/evidence/fish/seabeast-side.webp) · [轉身](../tests/evidence/fish/seabeast-turn.webp) |
| mermaid | 美人魚 | Sirena paludis（幻想） | — | mermaid6.glb | 146519 | 依使用者的霜汐設定圖重做：真人比例的臉與身體（Dessen 頭部 CC BY 4.0、MakeHuman CC0）、動作捕捉、逐束長髮、逐片鱗與透光尾鰭。 [正側](../tests/evidence/fish/mermaid-side.webp) · [轉身](../tests/evidence/fish/mermaid-turn.webp) |

## 其他魚種與水生生物（54）

| 代號 | 圖鑑名稱 | 遊戲所列學名 | 固定任務 | 模型檔 | 三角面 | 說明與畫面 |
| --- | --- | --- | --- | --- | ---: | --- |
| threadfin | 絲鰺 | Alectis ciliaris | — | fish_threadfin.glb | 23096 | 選用具有絲狀延長鰭條的年輕形態，重建扁高身、細尾柄與深叉尾。不同體長沿用此造型。 [外形參考](https://watlfish.com/species/caragidae/archives/2012/05/15/alectis-ciliaris/) [正側](../tests/evidence/fish/threadfin-side.webp) · [轉身](../tests/evidence/fish/threadfin-turn.webp) |
| maori | 海雞母 | Lutjanus rivulatus | — | fish_maori.glb | 21120 | 重建額線、藍色波紋臉、紅褐體色及細斑。 [外形參考](https://fishesofaustralia.net.au/home/species/564) [正側](../tests/evidence/fish/maori-side.webp) · [轉身](../tests/evidence/fish/maori-turn.webp) |
| puffer | 河豚 | Arothron hispidus | — | fish_puffer.glb | 18764 | 重建自然游動體形、白點、腹側條紋、小口、胸鰭及後置背臀鰭。未做膨脹狀態。 [外形參考](https://www.surg.org.au/species/arothron-hispidus-linnaeus-1758/) [正側](../tests/evidence/fish/puffer-side.webp) · [轉身](../tests/evidence/fish/puffer-turn.webp) |
| wahoo | 飛扁 | Acanthocybium solandri（棘鰆） | — | fish_wahoo.glb | 22740 | 獨立長吻、纖身、橫帶及上下各九枚小離鰭。已取消原共用檔的拉伸處理。 [外形參考](https://txmarspecies.tamug.edu/fishdetails.cfm?scinameID=Acanthocybium+solandri) [正側](../tests/evidence/fish/wahoo-side.webp) · [轉身](../tests/evidence/fish/wahoo-turn.webp) |
| sawara | 土魠 | Scomberomorus commerson | — | fish_sawara.glb | 22536 | 獨立短一些的吻部、較高魚身、波紋、側線和上下各八枚小離鰭。 [外形參考](https://fish-commercial-names.ec.europa.eu/fish-names/species/scomberomorus-commerson_en) [正側](../tests/evidence/fish/sawara-side.webp) · [轉身](../tests/evidence/fish/sawara-turn.webp) |
| clarias | 塘蝨 | Clarias batrachus | — | fish_clarias.glb | 28120 | 重建寬扁頭、四對鬚、長背臀鰭和無鱗外觀。 [外形參考](https://www.fishbase.org/summary/3054) [正側](../tests/evidence/fish/clarias-side.webp) · [轉身](../tests/evidence/fish/clarias-turn.webp) |
| snakehead | 線鱧 | Channa striata | — | fish_snakehead.glb | 22794 | 重建長筒身、斜紋、長背鰭和圓尾。 [外形參考](https://fish-commercial-names.ec.europa.eu/fish-names/species/channa-striata_en) [正側](../tests/evidence/fish/snakehead-side.webp) · [轉身](../tests/evidence/fish/snakehead-turn.webp) |
| perch | 鱖魚 | Siniperca chuatsi | — | fish_mandarin.glb | 21228 | 重建較大的上斜口、斑駁花紋和棘狀背鰭。 [外形參考](https://www.fao.org/fishery/culturedspecies/Siniperca_chuatsi/en) [正側](../tests/evidence/fish/perch-side.webp) · [轉身](../tests/evidence/fish/perch-turn.webp) |
| lobster | 龍蝦 | Panulirus ornatus（錦繡龍蝦） | — | crust_lobster.glb | 15910 | 重建有斑紋的分節甲殼。頭胸甲、腹板與尾扇配合遊戲中的長觸鬚與步足。 [正側](../tests/evidence/fish/lobster-side.webp) · [轉身](../tests/evidence/fish/lobster-turn.webp) |
| prawn | 泰國蝦 | Macrobrachium rosenbergii（羅氏沼蝦） | — | crust_prawn.glb | 14232 | 重建灰綠色蝦身、鋸齒額角和分節腹板，搭配原有的長螯、步足與觸鬚。 [正側](../tests/evidence/fish/prawn-side.webp) · [轉身](../tests/evidence/fish/prawn-turn.webp) |
| angelfish | 神仙魚 | Pterophyllum scalare | — | fish_angelfish.glb | 27552 | 原創數位模型。側扁銀色身體、四道黑色條紋、高背鰭與臀鰭、成對絲狀腹鰭。各鰭共用身體骨架，未模擬逐根軟鰭的流體阻力。 校正鰭膜色彩範圍。 [正側](../tests/evidence/fish/angelfish-side.webp) · [轉身](../tests/evidence/fish/angelfish-turn.webp) |
| blenny | 鬚鳚 | Blenniidae（鳚科） | — | fish_blenny.glb | 15999 | 掃描。紀錄為センカエルウオ，19d18f71。圖鑑僅列科名。 [正側](../tests/evidence/fish/blenny-side.webp) · [轉身](../tests/evidence/fish/blenny-turn.webp) |
| seahorse | 海馬 | Hippocampus kuda | — | fish_seahorse.glb | 15998 | RISDNaturelab 標本掃描。原題僅 Seahorse，物種未確認。使用直立骨架。 [正側](../tests/evidence/fish/seahorse-side.webp) · [轉身](../tests/evidence/fish/seahorse-turn.webp) |
| eel | 鱸鰻 | Anguilla marmorata | — | fish_eel.glb | 15998 | 掃描。紀錄為オオウナギ，13fbb800。使用長身骨架。 [正側](../tests/evidence/fish/eel-side.webp) · [轉身](../tests/evidence/fish/eel-turn.webp) |
| porgy | 黑鯛 | Acanthopagrus schlegelii | — | fish_porgy.glb | 15999 | 掃描。紀錄 865614b9。 [正側](../tests/evidence/fish/porgy-side.webp) · [轉身](../tests/evidence/fish/porgy-turn.webp) |
| parrot | 鸚哥魚 | Scarus ghobban | — | fish_parrot.glb | 21362 | 按終末期色型重建喙、寬鱗、藍綠體色和細色緣。 [外形參考](https://fishesofaustralia.net.au/home/species/2360) [正側](../tests/evidence/fish/parrot-side.webp) · [轉身](../tests/evidence/fish/parrot-turn.webp) |
| redbream | 真鯛 | Pagrus major | — | fish_redbream.glb | 15999 | 掃描。紀錄 96738994。 [正側](../tests/evidence/fish/redbream-side.webp) · [轉身](../tests/evidence/fish/redbream-turn.webp) |
| emperor | 青嘴龍占 | Lethrinus nebulosus | — | fish_emperor.glb | 20796 | 重建長吻、眼位、藍綠頰斑與離散亮斑。 [外形參考](https://australian.museum/learn/animals/fishes/spangled-emperor-lethrinus-nebulosus/) [正側](../tests/evidence/fish/emperor-side.webp) · [轉身](../tests/evidence/fish/emperor-turn.webp) |
| skipjack | 正鰹 | Katsuwonus pelamis | — | fish_skipjack.glb | 15999 | 掃描。紀錄 9431157b。 [正側](../tests/evidence/fish/skipjack-side.webp) · [轉身](../tests/evidence/fish/skipjack-turn.webp) |
| yellowfin | 黃鰭鮪 | Thunnus albacares | — | fish_yellowfin.glb | 16000 | 掃描。紀錄 d4eeea97。 [正側](../tests/evidence/fish/yellowfin-side.webp) · [轉身](../tests/evidence/fish/yellowfin-turn.webp) |
| spgar | 斑點雀鱔 | Lepisosteus oculatus | — | fish_spgar.glb | 15998 | MTSUichthyology 標本掃描，將彎曲標本拉直。 [正側](../tests/evidence/fish/spgar-side.webp) · [轉身](../tests/evidence/fish/spgar-turn.webp) |
| bowfin | 弓鰭魚 | Amia calva | — | fish_bowfin.glb | 15996 | MTSUichthyology 標本掃描，將彎曲標本拉直。 [正側](../tests/evidence/fish/bowfin-side.webp) · [轉身](../tests/evidence/fish/bowfin-turn.webp) |
| carp | 鯉魚 | Cyprinus carpio | — | fish_carp.glb | 15998 | 掃描。紀錄 6b404d20，與青魚條目的來源不同。 [正側](../tests/evidence/fish/carp-side.webp) · [轉身](../tests/evidence/fish/carp-turn.webp) |
| crucian | 鯽魚 | Carassius auratus | — | fish_crucian.glb | 15999 | 掃描。紀錄 61ec706d，物種待核。 [正側](../tests/evidence/fish/crucian-side.webp) · [轉身](../tests/evidence/fish/crucian-turn.webp) |
| silvercarp | 鰱魚 | Hypophthalmichthys molitrix | — | fish_silvercarp.glb | 30000 | 原題「Silver Carp」。名稱相符，未見標本編號。 [正側](../tests/evidence/fish/silvercarp-side.webp) · [轉身](../tests/evidence/fish/silvercarp-turn.webp) |
| grasscarp | 草魚 | Ctenopharyngodon idella | — | fish_grasscarp.glb | 30000 | 原題「Grass carp」。名稱相符，未見標本編號。 [正側](../tests/evidence/fish/grasscarp-side.webp) · [轉身](../tests/evidence/fish/grasscarp-turn.webp) |
| lmbass | 大口黑鱸 | Micropterus salmoides | — | lmbass.glb | 17052 | 保留原素材並修整曲面、輪廓及貼圖。 原題「Largemouth bass」。 [正側](../tests/evidence/fish/lmbass-side.webp) · [轉身](../tests/evidence/fish/lmbass-turn.webp) |
| smbass | 小口黑鱸 | Micropterus dolomieu | — | smbass.glb | 16962 | 保留原素材並修整曲面、輪廓及貼圖。 原題「Smallmouth bass」。 [正側](../tests/evidence/fish/smbass-side.webp) · [轉身](../tests/evidence/fish/smbass-turn.webp) |
| barra | 金目鱸 | Lates calcarifer | — | barra.glb | 16416 | 保留原素材並修整曲面、輪廓及貼圖。 原題「Barramundi fish」。 [正側](../tests/evidence/fish/barra-side.webp) · [轉身](../tests/evidence/fish/barra-turn.webp) |
| pike | 白斑狗魚 | Esox lucius | — | pike.glb | 11905 | 原題「Northern Pike (Esox lucius)」。標題含圖鑑所列學名。 [正側](../tests/evidence/fish/pike-side.webp) · [轉身](../tests/evidence/fish/pike-turn.webp) |
| ribbon | 白帶魚 | Trichiurus lepturus | — | ribbon.glb | 18304 | 原題「hairtail fish」。執行時只取頂點數最多的部分。使用長身骨架。 [正側](../tests/evidence/fish/ribbon-side.webp) · [轉身](../tests/evidence/fish/ribbon-turn.webp) |
| shark | 虎鯊 | Galeocerdo cuvier | — | tigershark.glb | 15828 | 保留原素材並修整曲面、輪廓及貼圖。 原題「Tiger Shark」。 [正側](../tests/evidence/fish/shark-side.webp) · [轉身](../tests/evidence/fish/shark-turn.webp) |
| clownfish | 公子小丑魚 | Amphiprion ocellaris | — | fish_clownfish.glb | 11994 | 設定圖生成。胸鰭分側驅動。 保留原有貼圖，修整曲面、三角面與法線。 [正側](../tests/evidence/fish/clownfish-side.webp) · [轉身](../tests/evidence/fish/clownfish-turn.webp) |
| bluetang | 擬刺尾鯛 | Paracanthurus hepatus | — | fish_bluetang.glb | 11990 | 設定圖生成。色帶、體形仍須比對。 保留原有貼圖，修整曲面、三角面與法線。 [正側](../tests/evidence/fish/bluetang-side.webp) · [轉身](../tests/evidence/fish/bluetang-turn.webp) |
| copperband | 長吻蝴蝶魚 | Chelmon rostratus | — | fish_copperband.glb | 11998 | 設定圖生成。長吻與眼斑仍須比對。 保留原有貼圖，修整曲面、三角面與法線。 [正側](../tests/evidence/fish/copperband-side.webp) · [轉身](../tests/evidence/fish/copperband-turn.webp) |
| scat | 變身苦 | Scatophagus argus | — | fish_scat.glb | 16000 | 設定圖生成。sea2 留有製作紀錄。 保留原有貼圖，修整曲面、三角面與法線。 [正側](../tests/evidence/fish/scat-side.webp) · [轉身](../tests/evidence/fish/scat-turn.webp) |
| rabbit | 星點臭肚 | Siganus guttatus | — | fish_rabbit.glb | 16000 | 設定圖生成。sea2 留有製作紀錄。 保留原有貼圖，修整曲面、三角面與法線。 [正側](../tests/evidence/fish/rabbit-side.webp) · [轉身](../tests/evidence/fish/rabbit-turn.webp) |
| yperch | 黃金鱸 | Perca flavescens | — | fish_yperch.glb | 11992 | 設定圖生成。未見相符實物掃描紀錄。 保留原有貼圖，修整曲面、三角面與法線。 [正側](../tests/evidence/fish/yperch-side.webp) · [轉身](../tests/evidence/fish/yperch-turn.webp) |
| cobia | 海鱺 | Rachycentron canadum | — | fish_cobia.glb | 11992 | 設定圖生成。未見相符實物掃描紀錄。 保留原有貼圖，修整曲面、三角面與法線。 [正側](../tests/evidence/fish/cobia-side.webp) · [轉身](../tests/evidence/fish/cobia-turn.webp) |
| wrasse | 曲紋唇魚 | Cheilinus undulatus | — | fish_wrasse.glb | 11988 | 設定圖生成。未見相符實物掃描紀錄。 保留原有貼圖，修整曲面、三角面與法線。 [正側](../tests/evidence/fish/wrasse-side.webp) · [轉身](../tests/evidence/fish/wrasse-turn.webp) |
| tilapia | 吳郭魚 | Oreochromis niloticus | — | fish_tilapia.glb | 11996 | 設定圖生成。未見相符實物掃描紀錄。 保留原有貼圖，修整曲面、三角面與法線。 [正側](../tests/evidence/fish/tilapia-side.webp) · [轉身](../tests/evidence/fish/tilapia-turn.webp) |
| peacock | 孔雀鱸 | Cichla ocellaris | — | fish_peacock.glb | 11994 | 設定圖生成。未見相符實物掃描紀錄。 保留原有貼圖，修整曲面、三角面與法線。 [正側](../tests/evidence/fish/peacock-side.webp) · [轉身](../tests/evidence/fish/peacock-turn.webp) |
| reba | 印度鯪 | Cirrhinus reba | — | fish_reba.glb | 11988 | 設定圖生成。未見相符實物掃描紀錄。 保留原有貼圖，修整曲面、三角面與法線。 [正側](../tests/evidence/fish/reba-side.webp) · [轉身](../tests/evidence/fish/reba-turn.webp) |
| mahi | 鬼頭刀 | Coryphaena hippurus | — | fish_mahi.glb | 11988 | 設定圖生成。未見相符實物掃描紀錄。 保留原有貼圖，修整曲面、三角面與法線。 [正側](../tests/evidence/fish/mahi-side.webp) · [轉身](../tests/evidence/fish/mahi-turn.webp) |
| barracuda | 巴拉金梭魚 | Sphyraena barracuda | — | fish_barracuda.glb | 23178 | 重建長吻輪廓、尾叉和背鰭，校正背腹。 [正側](../tests/evidence/fish/barracuda-side.webp) · [轉身](../tests/evidence/fish/barracuda-turn.webp) |
| bigeye | 大眼鮪 | Thunnus obesus | — | fish_bigeye.glb | 23858 | 重建體形、雙葉尾鰭與小離鰭，修復背腹貼圖。 [正側](../tests/evidence/fish/bigeye-side.webp) · [轉身](../tests/evidence/fish/bigeye-turn.webp) |
| stingray | 赤魟 | Hemitrygon akajei | — | fish_stingray.glb | 20884 | 重建盤體、胸鰭與長尾，修復腹面。 [正側](../tests/evidence/fish/stingray-side.webp) · [轉身](../tests/evidence/fish/stingray-turn.webp) |
| amberjack | 青甘鰺 | Seriola lalandi | — | fish_amberjack.glb | 23178 | 重建尾叉及鰭，重新投射黃帶及背腹紋理。 [正側](../tests/evidence/fish/amberjack-side.webp) · [轉身](../tests/evidence/fish/amberjack-turn.webp) |
| knifejaw | 石鯛 | Oplegnathus fasciatus | — | fish_knifejaw.glb | 22998 | 重建高側扁魚身及完整尾鰭，修復背腹貼圖。 [正側](../tests/evidence/fish/knifejaw-side.webp) · [轉身](../tests/evidence/fish/knifejaw-turn.webp) |
| halibut | 大比目魚 | Hippoglossus stenolepis | — | fish_halibut.glb | 19512 | 重建扁平身體與邊鰭，下側改為淺色無眼面。 [正側](../tests/evidence/fish/halibut-side.webp) · [轉身](../tests/evidence/fish/halibut-turn.webp) |
| sunfish | 翻車魚 | Mola mola | — | fish_sunfish.glb | 16000 | 多視圖貼圖。程式校正側面貼圖方向，背鰭、臀鰭分別驅動。 [正側](../tests/evidence/fish/sunfish-side.webp) · [轉身](../tests/evidence/fish/sunfish-turn.webp) |
| tellin | 海瓜子 | Moerella iridescens | — | fish_tellin.glb | 12000 | 潮間帶。薄殼比例與專用殼面照片。 [正側](../tests/evidence/fish/tellin-side.webp) · [轉身](../tests/evidence/fish/tellin-turn.webp) |
| ghostcrab | 沙蟹 | Ocypode ceratophthalmus | — | fish_ghostcrab.glb | 16000 | 潮間帶。雙螯、眼柄及分節步足。 [正側](../tests/evidence/fish/ghostcrab-side.webp) · [轉身](../tests/evidence/fish/ghostcrab-turn.webp) |
| ragworm | 沙蠶 | Perinereis aibuhitensis | — | fish_ragworm.glb | 12000 | 潮間帶。分節身體隨相位彎動。 [正側](../tests/evidence/fish/ragworm-side.webp) · [轉身](../tests/evidence/fish/ragworm-turn.webp) |
