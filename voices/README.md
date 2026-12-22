# 《濕地垂釣》國語語音庫

這裡的 MP3 是預先生成的國語合成語音。遊戲只按事件載入需要的檔案，手機端不用安裝模型，不用麥克風，不把玩家資料送往語音服務。這套聲線未模仿指定真人，也不標榜特定地區口音。

## 素材與處理方式

- 文字來源為本遊戲原有故事、手記與新增的漁獲反應。保留繁體中文字幕。部分鏡頭的語音會在原意範圍內精簡，避免對白被下一鏡截斷。
- 合成採用 [Kokoro-82M v1.1-zh](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh)（模型隨附 Apache-2.0 授權），以 [sherpa-onnx 的 ONNX 發行包](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_1.tar.bz2) 離線執行。這個目錄沒有模型權重或語音引擎。
- 在這份發行包中，林秋月、霜汐、旁白、老漁人、釣客、滄淵分別使用聲線 3、4、13、94、96、101。換模型須重聽角色，不能假定編號相同。
- OpenCC 與發音替換只用在合成輸入。Praat 調整收魚重音，SciPy、FFmpeg 處理停頓、濾波、空間感與動態。輸出為 24 kHz、單聲道、64 kbps MP3。

## 重製

從專案根目錄執行，需要 Node.js、Python 3、FFmpeg（含 libmp3lame）。將模型解壓到專案外的同層目錄。

```sh
python -m pip install sherpa-onnx==2.0.4 soundfile numpy scipy opencc-python-reimplemented praat-parselmouth
python tools/perform-lines.py takes --model ../kokoro-multi-lang-v1_1 --work ../voice-takes
python tools/perform-lines.py mix --work ../voice-takes
bash src/build.sh
node --test tests/*.test.js
```

修改故事請同步檢查 `src/voice-script.js` 與字幕原文。收魚請調整 `src/catch-voice.js`。兩個製音步驟都可追加 `--only '^fish-'` 限定片段。保留原始 WAV 以便重混。更換既有音檔後要更新 `src/voice.js` 中的快取版本再建置。完成前檢查輸出有無 missing、Check pace 和越過字幕時間的音檔，並人工聽關鍵片段。
