import re,glob,os
from fontTools.ttLib import TTFont
from fontTools import subset,merge
S='/home/claude/swamp-angler/src/'
ch=set()
for f in glob.glob(S+'*.js')+[S+'a.html']:
    if os.path.basename(f) in('scan.js','w.js','y.js'):continue
    ch|=set(re.findall('[\U0001F000-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF\u23E9-\u23FA\u231A\u231B]',open(f).read()))
# 讀不到內容的兩個檔也可能用到：把釣魚遊戲常見的補齊
ch|=set('🐟🐠🐡🦈🐬🐳🐋🐙🦑🦐🦞🦀🐚🪸🐢🐊🐍🐸🦆🦅🦢🦉🐦🎣🪝🪱🌊🌅🌄🌇🌃🌆🌈☀🌤⛅🌥☁🌦🌧⛈🌩🌨❄🌬💨🌪🌫🌙🌑🌒🌓🌔🌕🌖🌗🌘⭐🌟✨💫🔥💧💦⚡🏆🥇🥈🥉🏅🎖🎁🎉🎊💰🪙💎💍👑🗝🔑🔒🔓🔔🔕🔊🔇🔉🎵🎶🎧📷📸🎥🎬🖼🗺🧭📍🚩⚓⛵🛥🚤🛶🚢🏠🏡🏕⛺🏝🏞🛏🚪🪑🛋🪟🪴🌿🌱🍃🍂🌲🌳🌴🌵🌾🌸🌺🌼🍚🍜🍲🍳🍣🍤🥢🍺🍵☕🍶🧂🍋🌶🧄🧅🥕🌽🍠🛒🏪💡🔦🕯🪔🏮📖📚📜📝📋📊📈📅📆⏰⏳⌛⏱🔍🔎⚙🔧🔨🛠⛏🪓🧰🧲🧪🧫🔬🔭📡💾📱💬💭❤🧡💛💚💙💜🤍🖤💔💕💗💖👍👎👏🙏💪✋👋👀👁👂🧠🧍🚶🏃🧘🧜🧚👻💀☠👽🤖😀😃😄😁😊😍😎😢😭😡😱😴🤔❓❗⚠🚫✅❌➕➖▶⏸⏹⏭🔄🔁↩⬆⬇⬅➡↗↘↙↖🆕🆙🔝🎯🎲🎮🧩🛡⚔🏹🧳👣🧵🪡🧤🧥👒🎩👓🕶🥾🧊🪨🪵🌋🦴🐉🐲🦕🦖🐧🦭🦦🐾🪶🌐🌏⛩👢🛞🏺📦⌚')
ch={c for c in ch if c not in '✕✓✗★☆♀♂♥♡'}
t=TTFont('package/files/noto-emoji-emoji-500-normal.woff2');cm=set(map(chr,t.getBestCmap()))
print(len(ch),'缺',''.join(sorted(ch-cm)))
o=subset.Options();o.layout_features=[];o.glyph_names=False;o.hinting=False;o.name_IDs=['*'];s=subset.Subsetter(o);s.populate(unicodes=[ord(c) for c in ch&cm]);s.subset(t)
O='/home/claude/swamp-angler/fonts/';os.makedirs(O,exist_ok=True);t.flavor='woff2';t.save(O+'icons.woff2');print(os.path.getsize(O+'icons.woff2')//1024,'KB')
