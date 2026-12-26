"""標本館端牆的大海圖 → models/hall/chart.webp
海岸線是遊戲真正的外海（models/wonders/chart.json，每格 4 公尺），秘境位置、方位、距離也是遊戲裡的座標。
用法：python3 tools/hall/chart.py <字型資料夾>（NotoSerifTC.ttf、LXGWWenKaiTC-Bold.ttf，OFL）"""
import base64, json, math, os, re, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import distance_transform_edt, gaussian_filter, zoom

R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../'); FD = sys.argv[1]
W, H, S = 1792, 704, 2
INK, SEPIA, RED, BLUE = (46, 38, 30), (104, 82, 56), (150, 48, 34), (92, 138, 150)


def font(px, w=500, f='NotoSerifTC.ttf'):
    q = ImageFont.truetype(os.path.join(FD, f), int(px * S))
    if f.startswith('Noto'):
        q.set_variation_by_axes([w])
    return q


j = json.load(open(R + 'models/wonders/chart.json')); b = base64.b64decode(j['b']); g = np.zeros(j['n'] ** 2, np.uint8); o = i = 0
while i < len(b):
    c = b[i]; i += 1; k = c & 63
    if k == 63:
        k += b[i] + 256 * b[i + 1]; i += 2
    g[o:o + k] = c >> 6; o += k
g = g.reshape(j['n'], j['n']); land = g == 0
SITES = [(m[0], float(m[2]), float(m[3])) for m in re.findall(r"name:'([^']+)',loc:'(sea)',(?:[^}]*?)at:\[([-\d.]+),([-\d.]+)\]", open(R + 'src/wonders.js', encoding='utf-8').read())]

# ---------- 紙
r = np.random.default_rng(3); n = lambda s: zoom(r.standard_normal((H * S // s + 3, W * S // s + 3)), s, order=1)[:H * S, :W * S]
paper = np.array([226, 211, 178.])[None, None] * (1 + .030 * gaussian_filter(n(96), 60) * 2.2 + .010 * n(5) + .010 * r.standard_normal((H * S, W * S)))[..., None]
yy, xx = np.mgrid[0:H * S, 0:W * S]; e = np.minimum(np.minimum(xx, W * S - xx), np.minimum(yy, H * S - yy)) / S
paper *= (1 - .20 * np.exp(-e / 26))[..., None]
im = Image.fromarray(np.clip(paper, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im, 'RGBA')

# ---------- 中央：海圖本體
MX, MY, MS = 540 * S, 34 * S, (H - 68) * S; X0, Z0, SPAN = -1210., -1330., 2960.; K = MS / SPAN
X0 = -1400.
q = zoom(land.astype(np.float32), 1)
a = int((X0 + j['r']) / 4); bz = int((Z0 + j['r']) / 4); cells = int(SPAN / 4); W2 = int(712 * S)
cw = int(W2 / K / 4)
sub = land[max(0, bz):bz + cells, max(0, a):a + cw].astype(np.float32)
m = np.asarray(Image.fromarray((gaussian_filter(sub, .9) * 255).astype(np.uint8)).resize((W2, MS), Image.BICUBIC), float) / 255
is_land = m > .42; dist = distance_transform_edt(~is_land) / K; ins = distance_transform_edt(is_land) / K
lay = np.asarray(im, float).copy(); box = lay[MY:MY + MS, MX:MX + W2]
wash = np.clip(1 - dist / 95, 0, 1)[..., None] * (~is_land)[..., None]; box[:] = box * (1 - wash * .55) + np.array(BLUE) * wash * .55 * (box / 226)
deep = np.clip(dist / 420, 0, 1)[..., None] * (~is_land)[..., None]; box[:] *= 1 - .05 * deep
lt = is_land[..., None]; relief = gaussian_filter(np.minimum(ins, 90) + 6 * gaussian_filter(r.standard_normal(ins.shape), 9) * 6, 3); gx = np.gradient(relief)[1] + np.gradient(relief)[0]
box[:] = np.where(lt, np.array([203, 172, 118.]) * (1 + np.clip(gx * .85, -.26, .22))[..., None], box)
im = Image.fromarray(np.clip(lay, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im, 'RGBA')


def contour(level, col, dash=0):
    t = dist > level; ed = (t ^ np.roll(t, 1, 0)) | (t ^ np.roll(t, 1, 1)); ed[0] = 0; ed[:, 0] = 0
    if dash:
        ed &= ((xx[:MS, :W2] + yy[:MS, :W2]) // (dash * S)) % 2 == 0
    p = np.asarray(im, float).copy(); q_ = p[MY:MY + MS, MX:MX + W2]; k = gaussian_filter(ed.astype(float), .7)[..., None] * 1.5; q_[:] = q_ * (1 - np.clip(k, 0, .85)) + np.array(col) * np.clip(k, 0, .85); return Image.fromarray(np.clip(p, 0, 255).astype(np.uint8))


for lv, c, ds in ((.5, INK, 0), (28, BLUE, 0), (70, BLUE, 5), (150, (120, 140, 140), 7), (290, (136, 146, 140), 9), (480, (150, 152, 140), 11)):
    im = contour(lv, c, ds)
d = ImageDraw.Draw(im, 'RGBA')
P = lambda x, z: (MX + (x - X0) * K, MY + (z - Z0) * K)
# 方位線
cx, cz = P(0, 0)
for i in range(32):
    t = i * math.pi / 16; L = 1500 * S; x1, y1 = cx + math.cos(t) * L, cz + math.sin(t) * L
    d.line([(cx, cz), (x1, y1)], fill=(130, 100, 70, 34 if i % 4 else 66), width=1)
im2 = Image.fromarray(np.clip(paper, 0, 255).astype(np.uint8)); mask = Image.new('L', im.size, 0); ImageDraw.Draw(mask).rectangle([MX, MY, MX + W2, MY + MS], fill=255); im = Image.composite(im, im2, mask); d = ImageDraw.Draw(im, 'RGBA')
# 水深數字：離岸愈遠愈深
f = font(8.5, 400); used = []
for i in range(1500):
    x = r.integers(20 * S, W2 - 20 * S); y = r.integers(14 * S, MS - 14 * S); v = dist[y, x]
    if v < 24 or any(abs(x + MX - P(sx, sz)[0]) < 62 * S and abs(y + MY - P(sx, sz)[1]) < 34 * S for _, sx, sz in SITES) or math.hypot(x + MX - cx, y + MY - cz) < 58 * S:
        continue
    if any(abs(x - a_) < 30 * S and abs(y - b_) < 17 * S for a_, b_ in used):
        continue
    used.append((x, y)); d.text((MX + x, MY + y), str(int(3 + (v / 7.5) ** 1.12 + r.uniform(-1, 2))), font=f, fill=SEPIA + (150,), anchor='mm')
f = font(16.5, 700); fs = font(9, 500)
for k, (name, sx, sz) in enumerate(SITES):
    x, y = P(sx, sz); up = -1 if name not in ('赤焰火山', '翡翠環礁') else 1; ty = y + up * 38 * S
    w = d.textlength(name, font=f) / 2 + 8 * S; d.rounded_rectangle([x - w, ty - 13 * S, x + w, ty + 13 * S], 4 * S, fill=(232, 219, 188, 222), outline=SEPIA + (190,), width=S); d.text((x, ty), name, font=f, fill=INK, anchor='mm')
    d.ellipse([x - 4 * S, y - 4 * S, x + 4 * S, y + 4 * S], outline=RED, width=int(1.6 * S)); d.line([(x, y + up * 5 * S), (x, ty - up * 13 * S)], fill=RED + (170,), width=S)
d.ellipse([cx - 6 * S, cz - 6 * S, cx + 6 * S, cz + 6 * S], fill=RED); d.text((cx + 12 * S, cz - 1), '湖月港', font=font(15, 800), fill=RED, anchor='lm')


# ---------- 圖框：雙線加經緯刻度
def frame(x0, y0, x1, y1, tick=True):
    d.rectangle([x0, y0, x1, y1], outline=INK, width=2 * S); g_ = 7 * S; d.rectangle([x0 - g_, y0 - g_, x1 + g_, y1 + g_], outline=INK, width=S)
    if tick:
        st = 22 * S; k = 0; x = x0
        while x < x1:
            if k % 2 == 0:
                for y in (y0 - g_, y1):
                    d.rectangle([x, y + 2, min(x + st, x1), y + g_ - 2], fill=INK)
            x += st; k += 1
        y = y0; k = 0
        while y < y1:
            if k % 2 == 0:
                for x in (x0 - g_, x1):
                    d.rectangle([x + 2, y, x + g_ - 2, min(y + st, y1)], fill=INK)
            y += st; k += 1


frame(MX, MY, MX + W2, MY + MS)
# ---------- 左：圖名與羅盤
lx = 268 * S
d.text((lx, 82 * S), '湖月外海圖', font=font(60, 800), fill=INK, anchor='mm'); d.line([(lx - 178 * S, 126 * S), (lx + 178 * S, 126 * S)], fill=RED, width=2 * S); d.text((lx, 148 * S), '潮汐　水深　航道　九處秘境', font=font(18, 500), fill=SEPIA, anchor='mm')
ccx, ccy, rr = lx, 392 * S, 168 * S
for q_, w in ((1., 2), (.955, 1), (.80, 1), (.30, 1)):
    d.ellipse([ccx - rr * q_, ccy - rr * q_, ccx + rr * q_, ccy + rr * q_], outline=INK, width=w * S)
for i in range(360):
    t = math.radians(i); a0 = .955; a1 = 1. if i % 10 == 0 else .985 if i % 5 == 0 else .972
    d.line([(ccx + math.sin(t) * rr * a0, ccy - math.cos(t) * rr * a0), (ccx + math.sin(t) * rr * a1, ccy - math.cos(t) * rr * a1)], fill=INK, width=S)
for i in range(0, 360, 30):
    t = math.radians(i); d.text((ccx + math.sin(t) * rr * .905, ccy - math.cos(t) * rr * .905), str(i), font=font(11, 500), fill=SEPIA, anchor='mm')


def star(k, r0, r1, col, off=0.):
    for i in range(k):
        t = 2 * math.pi * i / k + off; dt = math.pi / k
        A = (ccx + math.sin(t) * r1, ccy - math.cos(t) * r1); B = (ccx + math.sin(t + dt) * r0, ccy - math.cos(t + dt) * r0); C = (ccx + math.sin(t - dt) * r0, ccy - math.cos(t - dt) * r0)
        d.polygon([A, B, (ccx, ccy)], fill=col); d.polygon([A, C, (ccx, ccy)], fill=(232, 219, 188)); d.line([A, B, (ccx, ccy), C, A], fill=INK, width=S)


star(8, rr * .20, rr * .52, SEPIA, math.pi / 8); star(4, rr * .17, rr * .66, SEPIA, math.pi / 4); star(4, rr * .15, rr * .79, RED)
for i, c in enumerate('北東南西'):
    t = i * math.pi / 2; d.ellipse([ccx + math.sin(t) * rr * .70 - 15 * S, ccy - math.cos(t) * rr * .70 - 15 * S, ccx + math.sin(t) * rr * .70 + 15 * S, ccy - math.cos(t) * rr * .70 + 15 * S], fill=(232, 219, 188), outline=INK, width=S); d.text((ccx + math.sin(t) * rr * .70, ccy - math.cos(t) * rr * .70), c, font=font(18, 800), fill=RED if i == 0 else INK, anchor='mm')
km = K * 1000; x = lx - km / 2 * .8; d.text((lx, 606 * S), '一公里', font=font(14, 500), fill=SEPIA, anchor='mm')
for i in range(5):
    d.rectangle([x + km * .8 * i / 5 * 1.25, 622 * S, x + km * .8 * (i + 1) / 5 * 1.25, 629 * S], fill=INK if i % 2 == 0 else (232, 219, 188), outline=INK, width=S)
d.text((lx, 656 * S), '老漁人手繪　湖月釣具行重製', font=font(16, 400, 'LXGWWenKaiTC-Bold.ttf'), fill=SEPIA, anchor='mm')
# ---------- 右：九處秘境的方位與距離（八處在外海，一處在湖裡）
rx = (540 + 712 + 40) * S; d.text((rx, 62 * S), '秘　境', font=font(32, 800), fill=INK, anchor='lm'); d.text((rx + 440 * S, 66 * S), '自湖月港起算', font=font(15, 400), fill=SEPIA, anchor='rm'); d.line([(rx, 92 * S), (rx + 440 * S, 92 * S)], fill=RED, width=2 * S)
DIR = '北 東北 東 東南 南 西南 西 西北'.split(); y = 128
rows = [('龍宮溶洞', '湖北岸', '鐘乳石、地下湖')] + [(n_, DIR[int(round(math.degrees(math.atan2(sx, -sz)) / 45)) % 8] + '　%.1f 公里' % (math.hypot(sx, sz) / 1000), t) for (n_, sx, sz), t in zip(SITES, ('白堊海拱', '洞內藍光', '石灰岩峰林', '六角石柱', '千尺瀑布', '浮冰與極光', '夜裡看得到紅光', '白砂與椰林'))]
for i, (n_, w, t) in enumerate(rows):
    yy_ = y + i * 58; d.text((rx, yy_ * S), n_, font=font(25, 700), fill=INK, anchor='lm'); d.text((rx + 440 * S, (yy_ - 1) * S), w, font=font(17, 500), fill=RED, anchor='rm'); d.text((rx + 2 * S, (yy_ + 23) * S), t, font=font(14, 400), fill=SEPIA, anchor='lm'); d.line([(rx, (yy_ + 38) * S), (rx + 440 * S, (yy_ + 38) * S)], fill=SEPIA + (90,), width=S)
# 摺痕
A = np.asarray(im, float); fold = np.ones((H * S, W * S))
for k in (1 / 4, 1 / 2, 3 / 4):
    fold *= 1 - .10 * np.exp(-((xx / (W * S) - k) * W / 2.2) ** 2) + .05 * np.exp(-(((xx / (W * S) - k) * W - 4) / 2.5) ** 2)
fold *= 1 - .08 * np.exp(-((yy / (H * S) - .5) * H / 2.2) ** 2)
im = Image.fromarray(np.clip(A * fold[..., None], 0, 255).astype(np.uint8)).resize((W, H), Image.LANCZOS)
im.save(R + 'models/hall/chart.webp', quality=82, method=6); print(im.size, os.path.getsize(R + 'models/hall/chart.webp') // 1024, 'KB', SITES)
