"""把主角（player）的語音調成和畫面上的中年釣客相符：音高中位數降到 118 Hz 左右、起伏收斂、共鳴腔變大，長度不變。
用法：python3 tools/voice-age.py <原始音檔資料夾> <輸出資料夾>。只處理 role=player。來源一定要用未處理過的原檔，不可以重複套用。"""
import json, subprocess, sys
from pathlib import Path
import numpy as np, parselmouth
from parselmouth.praat import call

ROOT = Path(__file__).resolve().parents[1]
SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])
lines = json.loads(subprocess.check_output(['node', '-p', 'JSON.stringify([...require("./src/voice-script.js").all,...require("./src/catch-voice.js").lines])'], cwd=ROOT))


def read(p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(p), '-ac', '1', '-ar', '24000', '-f', 'f64le', '-'], capture_output=True, check=True).stdout
    return parselmouth.Sound(np.frombuffer(raw, np.float64), 24000)


def median(s):
    f = s.to_pitch_ac(pitch_floor=70, pitch_ceiling=420).selected_array['frequency']
    f = f[f > 0]
    return float(np.median(f)) if len(f) else 0


for x in lines:
    if x['role'] != 'player':
        continue
    s = read(SRC / (x['id'] + '.mp3'))
    was = median(s)
    # 每句保留自己的高低：整體往下移，不是每句都壓成同一個音高
    goal = 118 * (was / 167) ** .45 if was else 0
    y = call(s, 'Change gender', 75, 420, .895, goal, .88, 1.0) if was else s
    v = np.asarray(y.values[0])[:len(s.values[0])]
    v = np.pad(v, (0, len(s.values[0]) - len(v)))
    v *= min(1.0 * np.sqrt((s.values[0] ** 2).mean()) / max(1e-9, np.sqrt((v ** 2).mean())), .92 / max(1e-9, np.abs(v).max()))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f64le', '-ar', '24000', '-ac', '1', '-i', '-', '-af',
                    'equalizer=f=170:t=q:w=1:g=2,equalizer=f=3400:t=q:w=1.1:g=-1.5', '-c:a', 'libmp3lame', '-b:a', '64k', str(OUT / (x['id'] + '.mp3'))],
                   input=v.astype(np.float64).tobytes(), check=True)
    print('%-18s %3.0f → %3.0f Hz' % (x['id'], was, median(parselmouth.Sound(v, 24000))))
