# 《濕地垂釣》國語語音庫

這裡的 MP3 是預先生成的國語合成語音。遊戲只按事件載入需要的檔案，手機端不用安裝模型，不用麥克風，不把玩家資料送往語音服務。這套聲線未模仿指定真人，也不標榜特定地區口音。

## 上線版 cast6（cast5 全部重錄；cast6 換掉福伯、小潮的聲音並加錄遠航篇）

2026-12-26 更新。286 句全部換成 [Qwen3-TTS 1.7B](https://huggingface.co/Qwen)（Apache-2.0，GGUF 版本 [Serveurperso/Qwen3-TTS-GGUF](https://huggingface.co/Serveurperso/Qwen3-TTS-GGUF)，引擎 [qwentts.cpp](https://github.com/ServeurpersoCom/qwentts.cpp)）。舊的 Kokoro 聲線不會換氣、語氣一樣平，換模型才治本。

- **聲線**：VoiceDesign 模型依文字描述（年齡、性別、個性）設計，沒有模仿任何真人。每個角色試錄多個版本，量音高、起伏、語速、氣音，選一段當參考。
- **逐句錄音**：Base 模型用同一段參考唸完該角色每一句，聲音從頭到尾是同一個人。釣到魚的興奮語氣也是主角自己的聲音錄的參考。
- **角色**：釣客 五十歲上下（畫面上是灰鬍子的中年人）、老漁人 七十五、旁白 四十五歲女聲、霜汐 二十、林秋月 十歲、滄淵 六十歲男低音；村民 湄姐 三十六、阿滿姨 五十八、阿海 四十二、福伯 七十（男聲、低而沙）、小潮 十五（變聲後的少年）。
- **村民**：75 句，文字就是 `src/village-lines.js`，畫面上寫什麼就唸什麼。
- **製作**：`python3 tools/voice-cast.py record／mix／audit --work <專案外的資料夾>`。模型、原始錄音都不進專案。mix 負責修頭尾、收長停頓、對過場時間、響度（故事 -19.6、釣魚 -18.6 LUFS）與各角色所在空間的殘響。
- **限制**：這裡只能用量測檢查（長度、語速、音高、響度），沒有人耳逐句聽過。聽到唸錯的字，把那一句的同音寫法加進工具裡的 `SAY` 再用 `--only` 重錄。

## 村民作息加錄（2026-12-28）

- 77 句：三個新角色（阿哲 三十歲上下的夜班店員、阿成 二十六歲的夜班廚師、老周 五十二歲的巡守員），加上原本五個人下班、被敲門、被撞到、清早、玩耍、交班時說的話。村民現在共 160 句。
- 聲線做法與 cast6 相同，全部依文字描述設計。先錄多個版本再量音高與共鳴：阿哲中位 106 Hz、阿成 110 Hz、老周 86 Hz，都是清楚的成年男聲。
- 音高偏離這個人平常、或沙啞比例太高的句子，用 5 個種子重挑過。

## 前一版 cast4

2026-12-26 更新。主角（player，53 句）原本音高中位數約 161 Hz，像二十歲上下，和畫面上的中年釣客對不上。用 `tools/voice-age.py`（Praat）把音高降到約 115 Hz、共鳴腔放大 11%、起伏收斂 12%，長度不變，其他角色沒有動。原始音檔在提交 425b3a4 的 `voices/`；**重跑一定要從原檔開始，不可以疊加**。這只修正年齡感，合成聲線本身的平板感要換模型重錄才會改善。

## 前一版 cast3

2026-12-23 更新。使用 Sound 原創國語合成聲線重錄 122 句，另剪輯 25 句釣客既有素材，保留其餘 64 句。選取結果、來源與驗證見[重配紀錄](../docs/moon-voice-cast3.md)。以下是舊版製程，執行 mix 會覆寫同名音檔。若只更動個別錄音，請用 --only 限定範圍並保留其他成品。

## 原有素材與處理方式

- 文字來源為本遊戲原有故事、手記與新增的漁獲反應。保留繁體中文字幕。部分鏡頭的語音會在原意範圍內精簡，避免對白被下一鏡截斷。
- 合成採用 [Kokoro-82M v1.1-zh](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh)（模型隨附 Apache-2.0 授權），以 [sherpa-onnx 的 ONNX 發行包](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_1.tar.bz2) 離線執行。這個目錄沒有模型權重或語音引擎。
- 在這份發行包中，林秋月、霜汐、旁白、老漁人、釣客、滄淵分別使用聲線 3、4、13、94、96、101。換模型須重聽角色，不能假定編號相同。
- 第二版（cast2）在聲音解碼前依每句的情緒、重音與強度調整音素時間、音高和力度。OpenCC、拼音及讀音修正只用在合成輸入。Praat、SciPy 與 FFmpeg 處理停頓、空間感與動態。釣客的笑聲、人物吸氣等短反應採用[真人錄音選段](../tools/performance/SOURCES.md)。輸出為 24 kHz、單聲道、64 kbps MP3。
- 收魚配樂與魚尾打水的來源見[魚與釣具的聲音](../sfx/fish/README.md)。水岸、鳥蟲、天氣和物件來源見[場景與物件音效](../sfx/scene/README.md)。

## 重製舊版 cast2

從專案根目錄執行，需要 Node.js、Python 3、FFmpeg（含 libmp3lame）。將上方 ONNX 發行包解壓到專案外的同層目錄。這版指定 model.onnx 的 SHA-256 為 `99db0bc8fd0c5033d249fe922db16768b71b4a6b26cfd93d206fbf66c76efb5f`。內部節點名稱與這份模型對應，換模型時須先核對節點，另建工作目錄。

```sh
python -m pip install onnx onnxruntime pypinyin opencc-python-reimplemented numpy scipy soundfile praat-parselmouth
python tools/direct-voices.py record --model ../kokoro-multi-lang-v1_1 --work ../voice-direct --jobs 4
python tools/direct-voices.py mix --work ../voice-direct
python tools/direct-voices.py audit --work ../voice-direct
bash src/build.sh
node --test tests/*.test.js
```

重錄先核對字幕、`src/voice-script.js`、`src/catch-voice.js` 的台詞及 `tools/story-direction.json`、`tools/catch-direction.json` 的表演設定。設定由情緒、只出現一次的重讀詞與強度（1 至 3）構成。特別拆句或補錄的台詞另見 `tools/direct-voices.py` 的 turns 和 pickups。

三個步驟都可用 `--only '^fish-'` 限制範圍。引擎或參數異動後，record 加上 `--force` 以免沿用舊的 WAV。工作目錄含離線模型副本與未混音的 WAV，請留在專案外。舊的 `tools/perform-lines.py` 僅供追溯第一版。更換既有 MP3 後，記得更換 `src/voice.js` 的音檔版本並重新建置。檢查時長、字幕邊界、關鍵詞讀音和笑聲前後的接點，再試聽低音量下的對白。

2026-12-31 更新。拉大魚時的 17 句喊話（`fish-big*`）：角色 `player_x`，用主角原本四句興奮的錄音（fish-catch-1、fish-record-1、fish-runs-1、fish-record-2）當參考，再照新的字錄，所以是同一個人。參考檔（很小）放在 `tools/voice-cast/`，下次要補錄就複製到工作目錄的 `cast/`；模型和原始錄音仍留在專案外。每一句都用聽寫核對過。
