"""秘境近景從外面看得到哪些三角形 → models/wonders/<id>_out.json
溶洞的近景切成三百多塊給洞裡用；站在碼頭或村裡遠遠看，只需要外皮，合成幾次繪製就好（src/wonders.js 的 outerShell()）。
  node undraco.mjs models/wonders/cave_near.glb /tmp/raw/cave_near.glb   （解開 draco，三角形順序和遊戲裡一樣）
  python3 tools/wonders/outside.py /tmp/raw/cave_near.glb models/wonders/cave_out.json"""
import base64, json, struct, sys
import numpy as np
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh

b = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bin_ = b[28 + n:]
CT = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}


def acc(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; t = CT[a['componentType']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0); w = np.dtype(t).itemsize * k
    if st and st != w:
        return np.stack([np.frombuffer(bin_, t, k, o + q * st) for q in range(a['count'])])
    return np.frombuffer(bin_, t, a['count'] * k, o).reshape(-1, k)


M = []
for nd in j['nodes']:
    if 'mesh' in nd:
        p = j['meshes'][nd['mesh']]['primitives'][0]; M.append((nd.get('name') or j['meshes'][nd['mesh']].get('name'), acc(p['attributes']['POSITION']).astype(np.float64), acc(p['indices']).reshape(-1, 3).astype(np.int64)))
T = np.vstack([p[f] for _, p, f in M]); S = rs.EmbreeScene(); TriangleMesh(S, T.astype(np.float32)); N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12; C = T.mean(1)
lo, hi = T.min((0, 1)), T.max((0, 1)); cx, cz = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2; seen = np.zeros((2, len(T)), bool); SAMP = [C] + [C * .25 + T[:, k] * .75 for k in range(3)]
V = []
for d in (45, 80, 130, 200, 300):
    for i in range(32):
        a = 2 * np.pi * (i + .5 * (d % 3)) / 32; x, z = np.cos(a), np.sin(a); hx, hz = (hi[0] - lo[0]) / 2, (hi[2] - lo[2]) / 2; t = min(hx / max(abs(x), 1e-6), hz / max(abs(z), 1e-6)) + d
        for y in (1.6, 4., 9.):
            V.append((cx + x * t, y, cz + z * t))
V.sort(key=lambda v: v[2] < hi[2] + 12)                               # 先算湖這一側（碼頭、村子），再算其餘方向
for v in V:
    v = np.array(v); side = int(v[2] < hi[2] + 12)
    if side and not seen[1].any():
        seen[1] = seen[0]
    for p in SAMP:
        i = np.where(~seen[side])[0]; q = p[i] + N[i] * .02; d = v - q; l = np.linalg.norm(d, axis=1); d /= l[:, None]; f = (d * N[i]).sum(1) > .0
        i, q, d, l = i[f], q[f], d[f], l[f]
        if len(i):
            h = S.run(q.astype(np.float32), d.astype(np.float32), dists=l.astype(np.float32), query='OCCLUDED'); seen[side][i[h == -1]] = True
out = {}; o = 0
for name, p, f in M:                                                   # 取樣漏掉的小三角形：和看得到的共用頂點就一起留（往外兩圈）
    _, w = np.unique(p.round(3), axis=0, return_inverse=True); g = w.ravel()[f]; out[name] = []
    for k in (0, 1):                                                   # 0＝從湖這一側看，1＝任何方向
        s = seen[k][o:o + len(f)].copy()
        for _ in range(2 - (k == 0)):
            t = np.zeros(g.max() + 1, bool); t[g[s].ravel()] = True; s = t[g].any(1)
        out[name].append(base64.b64encode(np.packbits(s, bitorder='little').tobytes()).decode()); print(name, len(f), '→', int(s.sum()), '(%.0f%%)' % (100 * s.mean()))
    o += len(f)
out['front'] = float(hi[2] + 12)
json.dump(out, open(sys.argv[2], 'w')); print(len(V), '個視點')
