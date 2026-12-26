"""標本館入口休息區：長椅、標本茶几、圓凳、展示櫃、邊几。
    python3 tools/hall/lounge.py <輸出資料夾> <未壓縮的 coral.glb、lambis.glb 所在資料夾>
    （先用 gltf-transform 解開 draco；做完用 tools/house/pack.mjs furn 壓縮到 models/hall）
造型是館舍家具：深色木頭、黃銅、青綠皮面，展示櫃裡放遊戲已有的史密森尼珊瑚掃描、千手螺，加上自己車出來的貝殼與標本瓶。"""
import sys, os, struct, json
OUT, RAW = sys.argv[1:3]
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'house'))
_a = sys.argv; sys.argv = ['x']
import lib
from lib import *
sys.argv = _a
TEX.update(glass=1., strip=1., sand=.6, coral=1., shell=1., fluid=1., label=1.)
O = X(); BR = col('brass', 1.15); DK = 1.15


def mesh(T, mat, name, node, x, y, z, s, ry=0., tint=(1, 1, 1), rx=0., rz=0.):
    """放一件已經在遊戲裡的掃描（珊瑚、千手螺）"""
    sc = trimesh.load(name, process=False)
    for n in sc.graph.nodes_geometry:
        M, g = sc.graph[n]
        if node and node not in n and node not in g:
            continue
        m = sc.geometry[g]; p = trimesh.transform_points(m.vertices, M); nn = np.asarray(m.vertex_normals)
        S = X(x, y, z, ry=ry, rx=rx, rz=rz, parent=T); uv = getattr(m.visual, 'uv', None)
        uv = np.zeros((len(p), 2)) if uv is None else np.asarray(uv)
        c = np.asarray(m.visual.vertex_colors, float)[:, :3] / 255 if m.visual.kind == 'vertex' else np.ones((len(p), 3))
        if mat == 'coral':                                                         # R＝縫隙陰影，G＝越靠近尖端越亮
            t = np.asarray(tint, float); q = .45 + .55 * c[:, 1:2]; c = np.clip((t * q + .5 * np.clip(c[:, 1:2] - .5, 0, 1) * 2 * np.array([.5, .47, .40])) * (.30 + .85 * c[:, :1]), 0, 1.3)
        n0 = sum(len(v) for v in lib.G.get(mat, {}).get('p', []))
        add(mat, S.p(p * s), S.n(nn), uv, np.asarray(m.faces).ravel(), (1, 1, 1), 0.)
        lib.G[mat]['c'][-1][:, :3] = c if mat == 'coral' else np.asarray(tint, float)


def label(T, x, y, z, w=.075, h=.028):
    """黃銅說明牌：兩行刻字"""
    S = X(x, y, z, rx=-.62, parent=T); box(S, 'steel', 0, 0, 0, w, h, .003, bev=.001, tint=BR)
    for k, q in ((.005, .55), (-.004, .38)):
        box(S, 'plain', 0, k, .0018, w * q, .0022, .0006, bev=0, tint=(.05, .04, .03))


def sofa():
    w, d = 2.20, .86
    for sx in (-1, 1):
        for sz in (-1, 1):
            cyl(O, 'steel', sx * (w / 2 - .10), .05, sz * (d / 2 - .09), .016, .10, n=14, tint=BR)
    box(O, 'rose', 0, .135, 0, w, .075, d - .02, bev=.010, tint=DK, cut=.3)
    box(O, 'steel', 0, .178, 0, w - .012, .008, d - .032, bev=.002, tint=BR, cut=.4)
    for s in (-1, 1):                                                              # 扶手：弧面木板包皮
        box(O, 'rose', s * (w / 2 - .035), .36, .02, .055, .40, d - .08, bev=.020, tint=DK, cut=.2)
        cushion(O, 'leather', s * (w / 2 - .035), .575, .02, .105, .075, d - .08, n=9, k=5.5, wr=.0015, seed=7)
    box(O, 'rose', 0, .40, -d / 2 + .045, w - .10, .50, .045, bev=.012, tint=DK, cut=.25)
    cw = (w - .16) / 3
    for i in range(3):
        x = (i - 1) * cw
        cushion(O, 'leather', x, .275, .045, cw - .012, .185, d - .16, n=12, k=5.5, sag=.014, wr=.0030, seed=20 + i)
        S = X(x, .545, -.255, rx=-.17, parent=O); cushion(S, 'leather', 0, 0, 0, cw - .016, .43, .15, n=12, k=5., wr=.0035, seed=40 + i)
        for a in (-1, 0, 1):                                                       # 靠墊扣子
            ball(S, 'leather', a * cw * .27, .045, .074, .011, sy=.9, tint=.8, n=8)


def table():
    w, d, h = 1.24, .66, .43
    for sx in (-1, 1):
        for sz in (-1, 1):
            box(O, 'rose', sx * (w / 2 - .030), h / 2, sz * (d / 2 - .030), .046, h, .046, bev=.006, tint=DK, cut=.2)
            box(O, 'steel', sx * (w / 2 - .030), .012, sz * (d / 2 - .030), .050, .024, .050, bev=.002, tint=BR)
    for y, t in ((.215, .035), (h - .018, .036)):
        for sz in (-1, 1):
            box(O, 'rose', 0, y, sz * (d / 2 - .020), w - .08, t, .030, bev=.004, tint=DK, cut=.3)
        for sx in (-1, 1):
            box(O, 'rose', sx * (w / 2 - .020), y, 0, .030, t, d - .08, bev=.004, tint=DK, cut=.3)
    box(O, 'plain', 0, .222, 0, w - .07, .014, d - .07, bev=.002, tint=(.05, .075, .10), cut=.25)
    # 白砂：中間微微隆起
    n = 26; m = 14; r = np.random.default_rng(4); U, V_ = np.meshgrid(np.linspace(-1, 1, n + 1), np.linspace(-1, 1, m + 1)); H = .234 + .020 * np.clip(1 - U ** 4, 0, 1) * np.clip(1 - V_ ** 4, 0, 1) * (1 + .5 * np.sin(U * 5 + V_ * 3) * np.sin(V_ * 4 - U * 2)); P = np.stack([U * (w / 2 - .045), H, V_ * (d / 2 - .045)], -1); N = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)); N *= np.sign(N[..., 1:2]); N /= np.linalg.norm(N, axis=-1)[..., None]; I = []
    for j in range(m):
        for i in range(n):
            k = j * (n + 1) + i; I += [k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2]
    add('sand', P.reshape(-1, 3), N.reshape(-1, 3), P.reshape(-1, 3)[:, [0, 2]] / .6, I, (1., .95, .84))
    mesh(O, 'shell', RAW + '/lambis.glb', '', -.30, .250, .04, 1.55, ry=.5)
    mesh(O, 'coral', RAW + '/coral.glb', 'fav0', .12, .240, -.10, .17, ry=.8, tint=(.72, .66, .52)); mesh(O, 'coral', RAW + '/coral.glb', 'aga1', .40, .243, .06, .22, ry=2.1, tint=(.74, .62, .50))
    whelk(O, .02, .262, .16, .070, ry=.9); whelk(O, -.06, .258, -.17, .045, ry=2.4, c=(.86, .70, .56)); cowrie(O, .25, .262, .19, .036); cowrie(O, .31, .260, .165, .026, c=(.82, .74, .62)); star(O, -.47, .250, -.14, .062, .4); star(O, .50, .250, -.17, .050, 1.2, c=(.80, .52, .34))
    for x, z in ((-.30, .245), (.12, .245), (.42, .245)):
        label(O, x, .262, z)
    glass(O, (-w / 2 + .012, h, d / 2 - .012), (w / 2 - .012, h, d / 2 - .012), (w / 2 - .012, h, -d / 2 + .012), (-w / 2 + .012, h, -d / 2 + .012))
    for s in (-1, 1):
        q = d / 2 - .020; a, b = -w / 2 + .052, w / 2 - .052; y0, y1 = .232, h - .036
        glass(O, *([(a, y0, q), (b, y0, q), (b, y1, q), (a, y1, q)] if s > 0 else [(b, y0, -q), (a, y0, -q), (a, y1, -q), (b, y1, -q)]))


def glass(T, a, b, c, d):
    quad(T, 'glass', a, b, c, d, uv=[(0, 0), (1, 0), (1, 1), (0, 1)], cut=9)


def whelk(T, x, y, z, s, ry=0., c=(.90, .80, .64)):
    """捲貝：管子沿對數螺線收細"""
    S = X(x, y, z, ry=ry, rz=1.25, parent=T); n = 46; P = []; R = []
    for i in range(n):
        t = i / (n - 1); a = t * 2 * math.pi * 4.6; k = math.exp(-3.2 * (1 - t)); P.append((math.cos(a) * s * .46 * k, s * (1.55 - 1.9 * k), math.sin(a) * s * .46 * k)); R.append(s * .50 * k)
    tube(S, 'shell2', P, np.array(R), n=9, tint=c)


def cowrie(T, x, y, z, s, c=(.72, .52, .34)):
    S = X(x, y, z, ry=.7, parent=T); a = np.linspace(0, 2 * math.pi, 23); b = np.linspace(0, math.pi, 13); P = []; N = []; UV = []; I = []; C = []
    for v in b:
        for u in a:
            d = np.array([math.sin(v) * math.cos(u), math.cos(v), math.sin(v) * math.sin(u)]); P.append(d * [1.35 * s, .72 * s, .86 * s]); m = d / [1.35, .72, .86]; N.append(m / np.linalg.norm(m)); UV.append((u, v)); C.append(np.array(c) * (.55 + .75 * max(0, d[1])) if math.sin(u * 7) * math.sin(v * 9) < .45 else np.array(c) * 1.5)
    for j in range(12):
        for i in range(22):
            k = j * 23 + i; I += [k, k + 1, k + 23, k + 1, k + 24, k + 23]
    add('shell2', S.p(np.array(P)), S.n(np.array(N)), UV, I, (1, 1, 1)); lib.G['shell2']['c'][-1][:, :3] = np.clip(np.array(C), 0, 1.3)


def star(T, x, y, z, s, ry=0., c=(.78, .42, .30)):
    """海星：五隻手臂，背面隆起"""
    S = X(x, y, z, ry=ry, parent=T)
    for i in range(5):
        a = i * 2 * math.pi / 5; tube(S, 'shell2', [(math.cos(a) * s * t, .006 + s * .10 * (1 - t), math.sin(a) * s * t) for t in np.linspace(.02, 1, 7)], np.array([.25, .24, .21, .17, .12, .08, .03]) * s, n=8, tint=c)


def stool():
    lathe(O, 'rose', 0, 0, 0, [(0, .0), (.205, .0), (.212, .008), (.212, .050), (.200, .060)], n=40, tint=DK)
    lathe(O, 'steel', 0, .060, 0, [(.200, 0), (.206, .002), (.206, .012), (.200, .014)], n=40, tint=BR)
    lathe(O, 'leather', 0, .070, 0, [(.196, 0), (.226, .030), (.238, .090), (.240, .190), (.234, .280), (.214, .330), (.170, .352), (.090, .360), (0, .361)], n=44, tint=1.)
    for i in range(12):                                                            # 側面車線
        a = i * math.pi / 6; tube(O, 'leather', [(math.cos(a) * r, y + .070, math.sin(a) * r) for r, y in ((.229, .030), (.241, .090), (.243, .190), (.237, .280), (.216, .332), (.172, .354), (.030, .364))], .0028, n=4, tint=.72)
    ball(O, 'leather', 0, .432, 0, .016, sy=.6, tint=.8, n=10)


def case():
    w, d, h = 1.60, .44, 2.20; t = .045; yb = .30
    box(O, 'rose', 0, .06, .0, w - .04, .12, d - .05, bev=.006, tint=.8, cut=.3); box(O, 'rose', 0, .20, 0, w, .16, d, bev=.008, tint=DK, cut=.3)
    for s in (-1, 1):                                                              # 抽屜
        box(O, 'rose', s * w / 4, .20, d / 2 + .004, w / 2 - .06, .115, .016, bev=.005, tint=DK * 1.05, cut=.3); tube(O, 'steel', [(s * w / 4 - .05, .20, d / 2 + .012), (s * w / 4 - .05, .20, d / 2 + .032), (s * w / 4 + .05, .20, d / 2 + .032), (s * w / 4 + .05, .20, d / 2 + .012)], .0050, n=8, tint=BR)
    for sx in (-1, 1):
        for sz in (-1, 1):
            box(O, 'rose', sx * (w / 2 - t / 2), (yb + h - .10) / 2 - .01, sz * (d / 2 - t / 2), t, h - .10 - yb + .04, t, bev=.006, tint=DK, cut=.25)
    box(O, 'rose', 0, h - .055, 0, w, .11, d, bev=.010, tint=DK, cut=.3); box(O, 'rose', 0, h + .012, 0, w + .05, .028, d + .04, bev=.010, tint=DK, cut=.3); box(O, 'steel', 0, h - .112, d / 2 + .001, w - .06, .006, .004, bev=.001, tint=BR)
    box(O, 'plain', 0, (yb + h - .10) / 2, -d / 2 + .010, w - .07, h - .10 - yb, .014, bev=.001, tint=(.060, .115, .150), cut=.12); box(O, 'rose', 0, yb - .012, 0, w - .06, .024, d - .06, bev=.003, tint=DK, cut=.2)
    box(O, 'rose', 0, (yb + h - .10) / 2, d / 2 - .014, .034, h - .10 - yb, .022, bev=.004, tint=DK, cut=.25); [ball(O, 'steel', s * .030, 1.18, d / 2 + .010, .010, tint=BR, n=10) for s in (-1, 1)]
    Y = [yb, .74, 1.16, 1.58]
    for y in Y[1:]:
        quad(O, 'glass', (-w / 2 + t, y, d / 2 - .06), (w / 2 - t, y, d / 2 - .06), (w / 2 - t, y, -d / 2 + .02), (-w / 2 + t, y, -d / 2 + .02), uv=[(0, 0)] * 4, cut=9); box(O, 'edge', 0, y - .004, d / 2 - .058, w - 2 * t, .008, .004, bev=0, tint=(.45, .85, .80))
    for s in (-1, 1):                                                              # 直立燈條
        box(O, 'strip', s * (w / 2 - t - .006), (yb + h - .10) / 2, d / 2 - t - .012, .006, h - .16 - yb, .010, bev=0)
    box(O, 'strip', 0, h - .114, d / 2 - t - .02, w - .12, .006, .012, bev=0)
    for s in (-1, 1):
        a, b = (s * .018, s * (w / 2 - .012)); a, b = min(a, b), max(a, b); glass(O, (a, yb, d / 2 - .012), (b, yb, d / 2 - .012), (b, h - .11, d / 2 - .012), (a, h - .11, d / 2 - .012))
        q = w / 2 - .010; glass(O, *([(q, yb, d / 2 - t), (q, yb, -d / 2 + t), (q, h - .11, -d / 2 + t), (q, h - .11, d / 2 - t)] if s > 0 else [(-q, yb, -d / 2 + t), (-q, yb, d / 2 - t), (-q, h - .11, d / 2 - t), (-q, h - .11, -d / 2 + t)]))
    # 下層：手記與圖鑑
    books(O, -.70, -.12, Y[0], -.02, 5, hmax=.30); pb = [('#2f4258', .30, .21, .034), ('#6b2a20', .28, .20, .028), ('#87795a', .26, .19, .024)]; y = Y[0]
    for i, (c, bw, bd, bh) in enumerate(pb):
        pilebook(O, .22, y, .0, bw, bd, bh, K(c), ry=(.06, -.09, .13)[i]); y += bh
    whelk(O, .22, y + .040, .0, .052, ry=.5); jar(O, .52, Y[0], -.02, .070, .30, (.60, .70, .34), 'eel'); jar(O, .66, Y[0], .02, .048, .22, (.74, .66, .34), 'crab'); label(O, .52, Y[0] + .012, .125)
    # 第二層：珊瑚
    for k, x, s, c, ry in (('sec1', -.52, .34, (.80, .74, .62), .4), ('poc1', -.12, .27, (.86, .76, .66), 1.4), ('aga1', .24, .30, (.70, .56, .42), 2.4), ('fav1', .58, .24, (.72, .68, .52), .2)):
        stand(x, Y[1], .11); mesh(O, 'coral', RAW + '/coral.glb', k, x, Y[1] + .028, -.03, s, ry=ry, tint=c); label(O, x, Y[1] + .012, .125)
    # 第三層：貝殼
    mesh(O, 'shell', RAW + '/lambis.glb', '', -.50, Y[2] + .030, -.02, 2.1, ry=.3); stand(-.50, Y[2], .13)
    for i, (x, s, c) in enumerate(((-.12, .080, (.92, .82, .68)), (.10, .062, (.86, .62, .48)), (.28, .050, (.94, .88, .78)))):
        stand(x, Y[2], .055); whelk(O, x, Y[2] + .028 + s * .55, -.02, s, ry=.4 + i * 1.3, c=c)
    cowrie(O, .46, Y[2] + .055, -.02, .052); stand(.46, Y[2], .06); star(O, .64, Y[2] + .036, -.02, .075, .3); stand(.64, Y[2], .07)
    for x in (-.50, -.12, .10, .28, .46, .64):
        label(O, x, Y[2] + .012, .125, w=.060)
    # 最上層：標本瓶
    for i, (x, r, hh, c, kind) in enumerate(((-.60, .060, .30, (.66, .72, .40), 'fish'), (-.42, .052, .24, (.72, .70, .42), 'weed'), (-.22, .066, .33, (.62, .70, .46), 'eel'), (.02, .055, .26, (.74, .68, .40), 'crab'), (.24, .062, .31, (.64, .72, .48), 'weed'), (.44, .050, .22, (.72, .66, .36), 'fish'), (.62, .060, .29, (.66, .70, .44), 'eel'))):
        jar(O, x, Y[3], -.02, r, hh, c, kind); label(O, x, Y[3] + .012, .115, w=.055)


def stand(x, y, r):
    lathe(O, 'rose', x, y, -.03, [(0, 0), (r, 0), (r, .010), (r * .92, .018), (r * .92, .026), (0, .028)], n=16, tint=.9)


def jar(T, x, y, z, r, h, c, kind):
    """標本瓶：玻璃、微黃的保存液、軟木塞與封蠟、裡面的標本"""
    lathe(T, 'glass', x, y, z, [(0, .003), (r * .94, .003), (r, .014), (r, h * .84), (r * .80, h * .90), (r * .80, h * .95)], n=16, tint=1.)
    lathe(T, 'fluid', x, y, z, [(0, .008), (r * .93, .010), (r * .95, .02), (r * .95, h * .76), (0, h * .76)], n=14, tint=c)
    lathe(T, 'plain', x, y, z, [(r * .78, h * .90), (r * .86, h * .905), (r * .86, h * .985), (r * .80, h), (0, h)], n=16, tint=(.16, .045, .035))
    S = X(x, y + .02, z, ry=x * 5, parent=T); q = h * .66; pale = (.86, .80, .62)
    if kind == 'eel':
        tube(S, 'shell2', [(math.cos(t * 9) * r * .45, q * (.05 + .9 * t), math.sin(t * 9) * r * .45) for t in np.linspace(0, 1, 30)], np.interp(np.linspace(0, 1, 30), [0, .1, .6, 1], [.004, .011, .010, .002]), n=8, tint=pale)
    elif kind == 'fish':
        tube(S, 'shell2', [(0, q * t, .004 * math.sin(t * 5)) for t in np.linspace(.06, .95, 14)], np.interp(np.linspace(0, 1, 14), [0, .12, .4, .85, 1], [.004, r * .32, r * .40, r * .10, r * .05]), n=10, tint=pale)
        for y0, a in ((.90, .5), (.55, .32)):
            quad(S, 'shell2', (0, q * y0, 0), (r * a, q * (y0 + .06), 0), (r * a, q * (y0 - .06), 0), (0, q * (y0 - .05), 0), tint=pale, cut=9); quad(S, 'shell2', (0, q * (y0 - .05), 0), (r * a, q * (y0 - .06), 0), (r * a, q * (y0 + .06), 0), (0, q * y0, 0), tint=pale, cut=9)
    elif kind == 'crab':
        ball(S, 'shell2', 0, q * .34, 0, r * .46, sy=.55, tint=(.74, .50, .34), n=14)
        for s in (-1, 1):
            for i in range(4):
                a = .35 + i * .42; tube(S, 'shell2', [(s * math.sin(a) * r * .40, q * .34, math.cos(a) * r * .40), (s * math.sin(a) * r * .75, q * .44, math.cos(a) * r * .70), (s * math.sin(a) * r * .84, q * .22, math.cos(a) * r * .78)], [.0045, .0036, .0014], n=5, tint=(.72, .48, .32))
    else:
        for i in range(9):
            a = i * 2.4; tube(S, 'shell2', [(math.cos(a) * r * (.15 + .45 * t) + .006 * math.sin(t * 9 + i), q * (.02 + (.55 + .045 * i) * t), math.sin(a) * r * (.15 + .45 * t)) for t in np.linspace(0, 1, 9)], np.linspace(.0030, .0008, 9), n=4, tint=(.34, .42, .16))


def side():
    lathe(O, 'rose', 0, .545, 0, [(0, 0), (.225, 0), (.240, .006), (.244, .016), (.240, .026), (0, .027)], n=44, tint=DK)
    lathe(O, 'steel', 0, 0, 0, [(0, 0), (.150, 0), (.156, .005), (.150, .014), (.040, .026), (.014, .050), (.0125, .30), (.0125, .50), (.030, .532), (.060, .545)], n=36, tint=BR)


TEX.update(shell2=1., edge=1.)
MODELS = dict(lounge_sofa=sofa, lounge_table=table, lounge_stool=stool, lounge_case=case, lounge_side=side)
_f = open(os.path.join(ROOT, 'tools/house/furn.py'), encoding='utf-8').read(); _f = _f[_f.index('from embreex import rtcore_scene as rs'):_f.index('MODELS=dict(')].replace("not in('lace','glow')", "not in('glass','fluid','strip','edge')").replace("refine(M[n],.085)", "refine(M[n],.30)"); exec(_f)
os.makedirs(OUT, exist_ok=True)
for n, f in MODELS.items():
    lib.begin(); globals()['G'] = lib.G; f(); M = arrays(lib.G); ao(M); lo, hi = bounds(lib.G)
    for m in M.values():                                                           # 自己的遮蔽寫進頂點顏色的 alpha
        if 'L0' in m:
            m['c'] = np.hstack([m['c'][:, :3], m['L0'][:, :1] / 255.]); del m['L0']
    kb = write(f'{OUT}/{n}.glb', list(M.items()), name='Scene_' + n); print(n, {k: len(m['i']) // 3 for k, m in M.items()}, sum(len(m['i']) // 3 for m in M.values()), '三角形', kb, 'KB', np.round(lo, 2), np.round(hi, 2))
