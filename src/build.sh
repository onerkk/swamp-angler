#!/bin/bash
# 組裝 index.html，並替這次部署蓋上同一個版本號：網頁內 APP_VER、version.json、sw.js 的快取版本
set -e
cd "$(dirname "$0")"
JS="catch-records.js conditions.js timing-probe.js walkfeel.js variants.js asset-net.js arrival.js route.js resource-budget.js lod.js batching.js rocks.js draw-visibility.js crust.js effect-budget.js aquarium-display.js aquarium.js assist.js home-interactions.js tank-garden.js oldhouse.js home-runtime.js screenshot.js frame-timing.js graphics.js presentation.js physics.js landing.js shop.js water.js ocean.js rainbow.js optics.js submerged.js godrays.js lens.js film.js taa.js wake.js surface-life.js finishes.js material-lighting.js marine.js yacht-layout.js boat-angler.js face.js angler.js meadow.js contact.js village.js village-lines.js villagers.js boat-camera.js boat-motion.js radiance.js gpu-timer.js b.js mer.js c.js e.js f.js grove.js palms.js corals.js underwater.js dive.js plume.js lava.js wonders.js shores.js threat.js sense.js guide.js explore.js sealife.js g.js lakeshore.js h.js i.js ancients.js leviathan.js j.js k.js l.js m.js stars.js n.js o.js p.js q.js r.js s.js t.js u.js score.js bgm.js story-stage.js v.js mermaid-reward.js mergift.js poster.js hall.js w.js actor.js ghost.js siren.js folk.js x.js y.js z.js voice-script.js catch-voice.js voice.js fish-foley.js sound-bank.js spatial-sound.js soundscape.js scene-sound.js tut.js sch.js tide.js d.js"
bundle=$(mktemp)
trap 'rm -f "$bundle"' EXIT
cat $JS > "$bundle"
node --check < "$bundle"
python3 tools/lintc.py >/dev/null
STAMP=$(python3 - <<'BUILDSTAMP'
from datetime import datetime,timedelta,timezone
import json,subprocess
now=datetime.now(timezone.utc).replace(tzinfo=None)
try:
    versions=[json.load(open('../version.json'))['v']]
    try:versions.append(json.loads(subprocess.check_output(['git','show','HEAD:version.json'],cwd='..'))['v'])
    except subprocess.CalledProcessError:pass
    previous=max(datetime.strptime(v,'%Y%m%d%H%M%S')for v in versions)
    now=max(now,previous+timedelta(seconds=1))
except (OSError,ValueError,KeyError):pass
print(now.strftime('%Y%m%d%H%M%S'))
BUILDSTAMP
)
# 掃描魚是可選資產。主程式單獨啟動，需要時才載入掃描魚。
if ! tail -n +2 ../app_scan.js 2>/dev/null | cmp -s scan.js -; then
  { echo "/*APPV:$STAMP*/"; cat scan.js; } > ../app_scan.js
fi
SCAN_VERSION=$(sha256sum scan.js | cut -c1-12)
{ echo "/*APPV:$STAMP*/"; cat "$bundle"; printf "\n/*ENDAPPV:%s*/\n" "$STAMP"; } > ../app_main.js
sed -i -e "s/__APP_BUILD__/$STAMP/" -e "s/__SCAN_BUILD__/$SCAN_VERSION/" ../app_main.js


# 資產指紋與模型版本網址。主程式的首尾版本標記供首頁確認下載完整。
( cd .. && python3 - <<'PY'
import os,hashlib,json,re
out={}
for root,ds,fs in os.walk('.'):
    ds[:]=sorted(d for d in ds if d not in ('.git','src','dist','tests','.openai'))
    if root.startswith('./src') or root.startswith('./.git'): continue
    for f in sorted(fs):
        if f.lower().endswith(('.glb','.jpg','.jpeg','.png','.webp','.hdr','.mp3')):
            p=os.path.join(root,f)[2:]; out[p]=hashlib.md5(open(os.path.join(root,f),'rb').read()).hexdigest()[:12]
try:
    with open('assets.json') as f: unchanged=json.load(f)==out
except (OSError,ValueError):
    unchanged=False
# Every asset is addressed by content. Only changed files need downloading again.
with open('app_main.js') as f: bundle=f.read()
marker='/*FISH_REVISIONS*/{}'
assert bundle.count(marker)==1
with open('app_main.js','w') as f:
    # 內容指紋（前 8 碼）＋檔案大小（36 進位）：素材依指紋長期存在手機，更新版本只重抓有變的檔案；大小用來顯示下載進度
    def b36(n):
        s=''
        while n: n,r=divmod(n,36); s='0123456789abcdefghijklmnopqrstuvwxyz'[r]+s
        return s or '0'
    more=['vendor/draco/draco_decoder.js','vendor/draco/draco_decoder.wasm','vendor/draco/draco_wasm_wrapper.js']
    more+=sorted('models/wonders/'+f for f in os.listdir('models/wonders') if f.endswith('.json'))
    names=sorted(list(out)+more)
    stamps={name:hashlib.sha256(open(name,'rb').read()).hexdigest()[:8]+b36(os.path.getsize(name)) for name in names}
    # 鏡像指向「素材和現在完全一樣」的那個提交：素材要先提交，再建置一次。有沒提交的素材就不用鏡像
    import subprocess
    git=lambda *a:subprocess.run(['git',*a],capture_output=True,text=True).stdout.strip()
    dirty=[l for l in git('status','--porcelain','--untracked-files=all').splitlines() if l[3:].strip('"') in stamps]
    ref='' if dirty else git('rev-parse','HEAD')
    print('素材鏡像：'+(ref or '停用，有 %d 個素材還沒提交'%len(dirty)))
    mark="/*ASSET_MIRROR*/''"; assert bundle.count(mark)==1
    bundle=bundle.replace(mark,json.dumps('https://cdn.jsdelivr.net/gh/onerkk/swamp-angler@'+ref+'/' if ref else ''))
    open('.mirror','w').write(json.loads(re.search(r'mirror=("[^"]*")',bundle).group(1)) if re.search(r'mirror=("[^"]*")',bundle) else '')
    bundle=bundle.replace('\ufe0f','')   # 去掉「要彩色表情」的標記，介面圖示一律用 fonts/icons.woff2
    f.write(bundle.replace(marker,json.dumps(stamps,sort_keys=True,separators=(',',':'))))
if not unchanged:
    with open('assets.json','w') as f: json.dump(out,f,separators=(',',':'))
PY
)

# Use the decoded stream size after injecting model revisions, not the compressed HTTP length.
APP_BYTES=$(wc -c < ../app_main.js | tr -d ' ')
sed -e "s/__APP_BUILD__/$STAMP/g" -e "s/__APP_BYTES__/$APP_BYTES/g" a.html > ../index.html
# 引擎檔案的內容指紋與鏡像位置寫進首頁（鏡像沿用素材那一個提交；引擎有改還沒提交就不用鏡像）
( cd .. && python3 - <<'PY'
import hashlib,json,os,subprocess
names=['vendor/three.min.js','vendor/GLTFLoader.js','vendor/DRACOLoader.js','vendor/SkeletonUtils.js','vendor/RGBELoader.js']
page=open('index.html',encoding='utf-8').read()
files=[[n,hashlib.sha256(open(n,'rb').read()).hexdigest()[:16]] for n in names]
dirty=subprocess.run(['git','status','--porcelain','--',*names],capture_output=True,text=True).stdout.strip()
mirror=open('.mirror').read();os.remove('.mirror')
for mark,value in (('/*ENGINE_FILES*/[]',json.dumps(files,separators=(',',':'))),("/*ENGINE_MIRROR*/''",json.dumps('' if dirty else mirror))):
    assert page.count(mark)==1,mark
    page=page.replace(mark,value)
page=page.replace('\ufe0f','')
open('index.html','w',encoding='utf-8').write(page)
PY
)
sed -i "s/const VER='[^']*'/const VER='swamp-$STAMP'/" ../sw.js
echo "{\"v\":\"$STAMP\"}" > ../version.json
echo "BUILT $STAMP"
