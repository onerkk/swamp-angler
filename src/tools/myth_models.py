#!/usr/bin/env python3
"""Rebuild the three marine legends. Input is the game art at 1167577a.
Python 3.12 + DracoPy 2.2.0 + numpy + scipy + Pillow. No network at build time.
Coordinates in the sculpt functions are thousandths of animal length,
measured from the top of the crown (or from the snout on the sea dragon).
"""
import argparse
import io
import json
import struct
from pathlib import Path

import DracoPy
import numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator

NAMES = ('mermaid_v2', 'king_v2', 'fish_seabeast')
PI = np.pi
sin, cos = np.sin, np.cos


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def sat(v):
    return np.clip(v, 0, 1)


def mix(a, b, f):
    f = np.asarray(f)[..., None]
    return a * (1-f) + b * f


def colour(c):
    return np.array([int(c[k:k+2], 16) for k in (0, 2, 4)])


def grid(w, h):
    return np.meshgrid(np.linspace(0., 1., w+1), np.linspace(0., 1., h+1))


def mesh_normals(p, f):
    a, b, c = p[f].transpose(1, 0, 2)
    nf = unit(np.cross(b-a, c-a))
    n = np.zeros_like(p)
    for i in range(3):
        np.add.at(n, f[:, i], nf)
    return unit(n)


def scales(x, y, nx, ny, seed, low, high):
    """Overlapping scale lips, depth shadow and a mottled mother-of-pearl centre."""
    a, b = x*nx, y*ny
    i, j = np.floor(a), np.floor(b)
    u = ((a+.5*(j % 2)) % 1)-.5
    v = b % 1
    d = np.sqrt((1.34*u)**2+(.17+.8*v)**2)
    # Staggered row behind the leading lip.
    d2 = np.sqrt((1.34*(.5-np.abs(u)))**2+(-.63+.8*v)**2)
    shade = np.where(d<.84, .55+.49*d, .49+.45*d2)
    rim = np.exp(-((d-.792)/.04)**2)
    wear = .105*sin(i*86.52+j*41.73+seed)+.055*sin(42*x+sin(y*35)*5)
    sheen = .27*cos(1.3*a+.2*b)+.16*sin(.88*b+a*.3)
    return (mix(colour(low), colour(high), sat(shade*.82+sheen+wear))*shade[..., None] +
            (rim*67+wear*36)[..., None])


class Creature:
    def __init__(self, file):
        self.name = file.stem
        self.king = self.name == 'king_v2'
        self.dragon = self.name == 'fish_seabeast'
        b = file.read_bytes()
        n = struct.unpack_from('<I', b, 12)[0]
        d = self.doc = json.loads(b[20:20+n])
        if d['asset']['generator'] != 'glTF-Transform v4.5.1':
            raise ValueError('Supply the original 1167577a art, not a rebuilt mesh.')

        def view(i):
            v = d['bufferViews'][i]
            off = 28+n+v.get('byteOffset', 0)
            return b[off:off+v['byteLength']]

        m = DracoPy.decode(view(1))
        p = m.points.astype(float)
        self.c = (p.max(0)+p.min(0))*.5
        self.order = [1, 2, 0] if self.dragon else [0, 1, 2]
        self.H = np.ptp(p[:, self.order[1]])*.001
        self.p = (p-self.c)[:, self.order]/self.H
        self.p[:, 1] = 500-self.p[:, 1]
        self.norm, self.uv = m.normals.astype(float), m.tex_coord.astype(float)
        self.orig_faces = m.faces.astype(int)
        # The old king has a spike from wrist to calf. The dragon has two
        # overlapping triangles connecting a fin to the opposite dorsal crest.
        edges = np.diff(self.p[self.orig_faces[:, [0, 1, 2, 0]]], axis=1)
        self.orig_faces = self.orig_faces[np.max(np.linalg.norm(edges, axis=2), axis=1) < 120]
        self.parts = []
        self.image = np.array(Image.open(io.BytesIO(view(0))).convert('RGB'))
        self.rng = np.random.default_rng(782)
        self.regions = {}
        if self.dragon:
            # Keep the inset of each tiny triangle before the new indexed strips
            # make this a mixed atlas. The game only insets triangle soups.
            f = m.faces.astype(int)
            assert len(np.unique(f)) == f.size
            self.uv[f] = .90*self.uv[f]+.10*self.uv[f].mean(axis=1, keepdims=True)
            self.image = np.pad(self.image, ((0, 0), (0, 512), (0, 0)), mode='edge')
            self.uv[:, 0] *= 2/3

    def swatch(self, name, bounds, paint):
        x0, y0, x1, y1 = bounds
        im = self.image
        h, w = im.shape[:2]
        u, v = grid(x1-x0-1, y1-y0-1)
        ink = paint(u, v)+self.rng.normal(0, 2.45, u.shape+(1,))
        # UV padding that survives filtering on the last row.
        im[y0-3:y1+3, x0-3:x1+3] = np.pad(np.clip(ink, 0, 255).astype('uint8'),
            ((3, 3), (3, 3), (0, 0)), mode='edge')
        self.regions[name] = np.array([[(x0+.5)/w, (y0+.5)/h],
                                       [(x1-x0-1)/w, (y1-y0-1)/h]])

    def add(self, x, y, z, u, v, region, sign=1, wrap=False):
        """Skin a parametric surface; keep UV seams, smooth their vertex normals."""
        p = np.stack(np.broadcast_arrays(x, y, z), axis=-1)
        h, w = p.shape[:2]
        p = p.reshape(-1, 3)
        p[:, 1] = 500-p[:, 1]
        p = p[:, np.argsort(self.order)]*self.H+self.c
        a = np.arange(h*w).reshape(h, w)[:-1, :-1].ravel()
        f = np.concatenate((np.stack([a, a+1, a+w], 1), np.stack([a+1, a+w+1, a+w], 1)))
        if sign < 0:
            f = f[:, ::-1]
        normals = mesh_normals(p, f)
        if wrap:
            j = np.arange(h)*w
            normals[j] = normals[j+w-1] = unit(normals[j]+normals[j+w-1])
        base, span = self.regions[region]
        uv = base+np.stack(np.broadcast_arrays(u, v), -1).reshape(-1, 2)*span
        self.parts.append((p, f, normals, uv))

    def tube(self, path, radii, region, sides=9, steps=18):
        """Swept tapered spur, with an orthonormal frame along its curved axis."""
        u, v = grid(sides, steps)
        t = np.linspace(0, 1, len(path))
        q = PchipInterpolator(t, path)(v[:, 0])
        r = PchipInterpolator(t, radii)(v[:, 0])
        d = unit(np.gradient(q, axis=0))
        axis = np.eye(3)[np.argmin(abs(d[0]))]
        w = []
        for tangent in d:
            axis = unit(axis-(axis@tangent)*tangent)
            w.append(axis)
        w = np.array(w)
        b = np.cross(d, w)
        p = q[:, None, :]+r[:, None, None]*(w[:, None, :]*cos(2*PI*u)[..., None] +
                                             b[:, None, :]*sin(2*PI*u)[..., None])
        self.add(*p.transpose(2, 0, 1), u, v, region, -1, True)

    def paint(self):
        """A separate 2-D material region for translucent-looking bifurcated rays."""
        n = 16 if self.dragon else 15
        low, base, hi = (('112e47', '648ea6', 'f1d393') if self.dragon else
                         ('122a47', '4f8caa', 'e6cf9a') if self.king else
                         ('244d73', '799bc5', 'b9f5eb'))

        def fin(s, t):
            rib = s*n
            branch = .28*sat((t-.36-.115*sin(rib*2.07))/.57)**.9
            dist = np.abs(np.abs(rib-np.rint(rib))-branch)
            ray = np.exp(-(dist/(.095-.058*t))**2)
            mid = np.exp(-((rib-np.rint(rib))/.08)**2)
            stria = sin(2*PI*rib*4.8+.24*sin(53*t))*.045
            band = -.086*cos(47*t+sin(13*s)*4)+.14*sin(10*s+2*t)
            ink = mix(colour(low), colour(base), sat(.25+1.14*t+band+stria))
            edge = sat((t-.64)/.38+.10*sin(27*s+11*t))
            ink = mix(ink, colour(hi), sat(edge+.51*ray+.23*mid))
            dark = (1-.26*cos(2*PI*rib+PI))*(1-.13*sin(t*132)**8*mid)
            ocellus = np.exp(-((t-.72+.04*sin(s*9))/.025)**2)*cos(rib*PI)**14
            # Near the root the rays merge with the scales. Distal edges
            # carry pigments in patches, never uniform white bands.
            veins = .43*sin(12*s+7*t)+.27*cos(s*27+t*5)+.15*sin(t*36-s*5)
            flecks = .5+.5*cos(s*226+sin(t*178+sin(s*39)*3)*2.)
            fluor = sat((veins-.21)*1.5)*flecks**4*sat((t-.21)*4)*sat((.96-t)*6)
            ink = ink*(.69+.31*dark)[..., None]+(ocellus*47+15*veins)[..., None]
            ink = mix(ink, colour('ffc777' if self.king or self.dragon else 'aacedd'), fluor*.61)
            ink = mix(ink, colour('183550' if self.king else '547dab'),
                      sat((.28-t)*4)*.68)
            ink = mix(ink, colour('e0b473' if self.king or self.dragon else 'e8dcca'),
                      sat(.22+sin(s*17-t*7)*.10+.13*veins))
            if not self.king and not self.dragon:
                ink = mix(ink, colour('dae9dd'), .25+.16*sin(9*s+4*t))
                ink = mix(ink, colour('698fc2'), sat(.75-3*t))
            return ink

        def ivory(s, t):
            return mix(colour('61341b'), colour('ffdb9d'),
                       sat(.5+.44*t+.18*cos(10*PI*s)+.055*sin(55*t+14*s)))
        if self.dragon:
            self.swatch('fin', (1034, 6, 1530, 762), fin)
            self.swatch('gold', (1034, 774, 1270, 1016), ivory)
            self.swatch('scale', (1282, 774, 1530, 1016),
                        lambda x, y: scales(x, y, 13, 6, 1, low, base)*.71+colour('b0a585')*.29)
        else:
            self.swatch('fin', (8, 1160, 908, 1510), fin)
            self.swatch('gold', (1856, 1160, 2040, 1510), ivory)
            def caudal(x, y):
                body = scales(x, y, 17, 8, 1, low, base)
                root = np.array([84, 111, 119] if self.king else [147, 178, 192])
                return mix(body, root, .63)+10*cos(10*PI*x)[..., None]
            self.swatch('scale', (918, 1160, 1240, 1510), caudal)
            self.swatch('mail', (1250, 1160, 1844, 1510), self.mail)
            def gem(s, t):
                v = .86+.14*cos(s*PI*8)
                return mix(colour('092944'), colour('83eef8'), sat(v*sin(PI*t)))+(
                     116*np.exp(-((t-.42)/.135)**2)*cos(4*PI*s)**8)[...,None]
            self.swatch('gem', (110, 1126, 545, 1150), gem)

    def mail(self, s, t):
        a, b = ('12253f', '5586ad') if self.king else ('36587a', 'a1cabe')
        plate = scales(s, t, 35, 19, 89, a, b)
        side = abs(s-.5)*2
        c = np.minimum(t, 1-t)
        feather = t+.23*side
        stripe = abs(5*feather-np.round(5*feather))
        border = np.minimum(abs(c-.036), abs(c-.008))
        inlay = sat(1.-stripe*19)*.65+sat(1.-border*104)
        glow = 1+.09*sin(32*s+.8*sin(t*9))
        plate = plate*(.86 if self.king else .78)+colour('3d3327' if self.king else '918e95')*.42
        if self.king:
            # Gilt keel and scuted ventral bands.
            detail = sat((.44-.27*t-side)*24)
            plate *= 1-.25*detail[..., None]
            phase = (t-.21*cos(s*2*PI))*7
            plate += (50*detail*sat(.7+cos(2*PI*phase)*.66))[..., None]
            inlay += sat((.009-np.abs(.44-.27*t-side))*135)
        return mix(plate*glow[..., None], colour('f1cf8b' if self.king else 'e2d6ab'), sat(inlay))

    def retain(self, f):
        p = self.p.copy()
        p[:, 1] = 500-p[:, 1]
        p = p[:, np.argsort(self.order)]*self.H+self.c
        ids, idx = np.unique(f.ravel(), return_inverse=True)
        self.parts.insert(0, (p[ids], idx.reshape(-1, 3), self.norm[ids], self.uv[ids]))

    def save(self, file):
        pos, fac, norm, uv = zip(*self.parts)
        faces = np.concatenate([a+j for a, j in zip(fac, np.cumsum([0]+list(map(len, pos))))])
        pts, uv, normals = np.concatenate(pos), np.concatenate(uv), unit(np.concatenate(norm))
        assert len(pts)==len(uv)==len(normals) and np.isfinite(pts).all()
        stream = DracoPy.encode(pts, faces.astype('uint32'), normals=normals,
                    tex_coord=uv, quantization_bits=15, compression_level=8,
                    normal_quantization_bits=11, tex_coord_quantization_bits=14)
        checked = DracoPy.decode(stream)
        assert np.isfinite(checked.points).all() and len(checked.points)<65536
        d = self.doc
        prim = d['meshes'][0]['primitives'][0]
        attr = {int(v['attribute_type']):int(v['unique_id']) for v in checked.attributes}
        prim['extensions']['KHR_draco_mesh_compression']['attributes'] = dict(
                POSITION=attr[0], NORMAL=attr[1], TEXCOORD_0=attr[3])
        for a in d['accessors']:
            a['count'] = len(checked.points)
        d['accessors'][0]['count'] = int(checked.faces.size)
        d['accessors'][1].update(min=checked.points.min(0).tolist(), max=checked.points.max(0).tolist())
        d['asset']['generator'] = 'Swamp Angler / marine sculpt 1 / DracoPy'
        d['meshes'][0]['name'] = self.name+'_pelagic'
        pic = io.BytesIO()
        if self.dragon:
            Image.fromarray(self.image).save(pic, 'JPEG', quality=89, optimize=True)
        else:
            Image.fromarray(self.image).save(pic, 'WEBP', quality=86, method=5)
        data = pic.getvalue()
        d['bufferViews'][0]['byteLength'] = len(data)
        data += b'\0'*(-len(data)%4)
        d['bufferViews'][1].update(byteOffset=len(data), byteLength=len(stream))
        data += stream
        d['buffers'][0]['byteLength'] = len(data)
        data += b'\0'*(-len(data)%4)
        desc = json.dumps(d, separators=(',', ':')).encode()
        desc += b' '*(-len(desc)%4)
        file.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28+len(desc)+len(data),
                            len(desc), b'JSON')+desc+struct.pack('<I4s', len(data), b'BIN\0')+data)
        print(self.name, 'triangles', len(checked.faces), 'bytes', file.stat().st_size)

    def cuirass(self):
        """Fitted lamellae, sculpted neckline, rolled hem and inset collar jewel."""
        if self.king:
            # y, half width, front, back, centre crease
            rows = [[167, 81, 81, -36, 0], [185, 84, 84, -37, 0], [204, 87, 86, -39, 0], [224, 81, 87, -37, 0], [244, 72, 82, -40, 0],
                    [263, 67, 81, -38, 0], [280, 68, 85, -37, 0], [302, 73, 90, -32, 0],
                    [312, 78, 91, -35, 0], [327, 83, 88, -39, 0]]
        else:
            rows = [[148, 57, 34, -33, 4], [161, 64, 47, -36, 5],
                    [174, 69, 68, -39, 11], [185, 73, 83, -43, 12], [198, 74, 90, -44, 11],
                    [213, 74, 89, -45, 11], [225, 71, 83, -42, 7],
                    [236, 66, 75, -41, 5], [250, 61, 70, -41, 1], [265, 57, 66, -42, 0],
                    [281, 57, 66, -42, 0], [301, 65, 67, -42, 0],
                    [318, 73, 67, -42, 0], [337, 78, 70, -43, 0], [358, 81, 73, -40, 0]]
        curve = PchipInterpolator([row[0] for row in rows], [row[1:] for row in rows])
        def surface(u, v, dr=0.):
            a = (u-.5)*2*PI
            c = cos(a)
            top = (171+22*c**4 if self.king else 150+15*sat(c)**6)
            bottom = (319+9*c**8 if self.king else 317+39*sat(c)**8)
            y = top+(bottom-top)*v
            w, front, back, crease = np.moveaxis(curve(y), -1, 0)
            # The side panels fold under the shoulder, behind the existing cuffs.
            mid = (front+back)*.5
            k = 1+.024*sin(10*PI*(v+.23*np.abs(a/PI)))*(v*(1-v)*4)
            x = (w+dr)*sin(a)*k
            z = mid+(.5*(front-back)+dr)*np.sign(c)*np.abs(c)**.49*k
            z -= crease*np.exp(-sin(a)**2*19)*sat(c)
            # Keep the brow, hair and IK wrist calibration in the same bind space.
            if self.king:
                z = np.minimum(z, 85.)
            else:
                z -= 9.*np.exp(-((y-205)/37)**2)*sat(c)
                z = np.minimum(z, 76.5)
            return x, y, z
        u, v = grid(64, 27)
        # Trim the leading edge into the existing collar; leave no flat sheet.
        dr = -6*sat(1-v*28)-6*sat(1-(1-v)*28)
        self.add(*surface(u, v, dr), u, v, 'mail', -1, True)
        for h in (.038, .967):
            s = np.linspace(.20, .80, 23)
            path = np.stack(surface(s, h, 1.1), -1)
            self.tube(path, np.full(len(s), 1.46), 'gold', 7, 54)
        for side in [-1, 1]:
            t = np.linspace(.045, .958, 18)
            s = .5+side*(.045+.11*(1-t)**2)
            path = np.stack(surface(s, t, 1.36), -1)
            self.tube(path, np.linspace(1.49, .74, len(s)), 'gold', 7, 36)
        # A small nacre gorget on the silver figure, raised lightning chevrons
        # on the king. These cast real highlights with either of the water passes.
        for j in range(3 if self.king else 2):
            s = np.linspace(.35, .65, 29)
            r = sat(abs(s-.5)/.15)
            h = ((.32+.136*j)*(1-r**1.2)+.063+j*.029 if self.king else
                 .049+(.116+.061*j)*(1-r)**1.6)
            path = np.stack(surface(s, h, 1.76), -1)
            self.tube(path, .58+1.08*(1-r), 'gold', 6, 37)
        u, v = grid(18, 10)
        d = .38 if self.king else .213
        radius = 11 if self.king else 6.7
        _, yy, zz = surface(np.array(.5), np.array(d), 0.)
        a = u*2*PI
        b = (v-.5)*PI*.99
        for metal in [True, False]:
            size = radius*(1. if metal else .714)
            x = cos(a)*cos(b)*size
            y = yy+sin(b)*1.51*size
            z = zz+(.7 if metal else .32)*radius+sin(a)*cos(b)*.66*size
            # Front is +Z. Place gemstone in front of its gold mount.
            if not metal:
                z += .68*radius
            self.add(x, y, z, u, v, 'gold' if metal else 'gem', 1, True)

    def peduncle(self, rows):
        """Loft an oval caudal joint, blending the narrow stem into both lobes."""
        u, v = grid(34, 13)
        x0, y0, z0, w, d = np.moveaxis(PchipInterpolator(
                np.linspace(0, 1, len(rows)), rows)(v), -1, 0)
        a = 2*PI*u
        relief = 1+.048*sin(10*a+.98*v)
        self.add(x0+w*cos(a)*relief, y0, z0+d*sin(a)*relief, u, v, 'scale', 1, True)

    def fluke(self, root, side, span, tail, fork, rake, sweep, camber, thickness,
               rays=15, centre=0, centre_tip=0, tilt=0):
        """Individual pressure and suction faces on a continuous ribbed fan.
        Reduce thickness to zero at the free rim. Each ray curves into a tip.
        """
        s, t = grid(rays*4, 18)
        phase = 2*PI*s*rays
        furrow = .5-.5*cos(phase)
        rim = fork+(tail-fork)*s**.9-rake*s**11
        rim -= (6.5+3.7*cos(15*s))*furrow
        rim += (11*sin(s*9)+5*cos(s*18)+5*sin(s*24))*sin(PI*s)
        rim += (2.5*sin(88*s)+1.6*sin(29*s))*sin(PI*s)
        rim += 4*sin(s*8*PI)*sin(PI*s)
        # Final tips are exactly at y=1000, preserving all facial landmarks.
        rim *= 1000/rim.max()
        x0, y0, z0 = root
        # Sweep leading rays, bow trailing rays and impart a slight uneven curl.
        leading = sin(PI*t)**1.3*s**2
        arc = (28 if self.dragon else 37 if self.king else 14)
        bend = sin(PI*t)*sin(PI*s)*(8*sin(t*7)+5*cos(6*s))
        x = side*(s*(x0*(1-t)+span*t+sweep*sin(PI*t))+centre*(1-t)+centre_tip*t +
                  leading*arc+bend)
        if not self.dragon and not self.king:
            x += side*18*sin(.51*PI*t)*sin(2*PI*s)*s**1.7
            x += side*10*sin(PI*s)*t*sin(11*s-2*t+side)
        if self.dragon:
            x += side*t*(8*sin(15*s-1)+4*sin(29*s))*sin(PI*s)
        y = y0+(rim-y0)*t
        z = z0+camber*t**1.22+tilt*s*t
        z += (10*sin(s*13+t*4)+.83*cos(phase)*(.93-.6*t)+9*sin(s*3))*t
        z += side*11*sin(PI*s)*t*sin(5*s+3*t)
        z += side*4*sin(s*23-t*4)*t**2*sin(PI*s)
        half = thickness*(1-.076*furrow)*(1-t)**.73*(1-s**8)**.44
        for face in (1, -1):
            self.add(x, y, z+face*half, s, t, 'fin', -face*side)

    def stabilizers(self):
        """Paired flexible pelvic fans. Buried fan roots share the trunk weights."""
        u, v = grid(32, 10)
        for side in (1, -1):
            if self.king:
                x = (59-26*u)*(1-v)+(123-65*u)*v+12*sin(PI*v)
                y = 430+67*u+v*(66+60*u)+v*(2.4*cos(16*PI*u))
                z = 13+20*cos(PI*u)-45*v
            else:
                x = (57-18*u)*(1-v)+(112-67*u)*v+18*sin(PI*v)
                y = 423+73*u+v*(107+73*u)+v*(2.7*cos(16*PI*u)+9*sin(15*u+side))
                z = 16-12*u-46*v+10*sin(PI*u)
            folds = sin(16*PI*u+v*.85)*1.7+v*6*cos(5.2*u+v*2)
            half = 5*(1-v)**.7*sin(PI*u)**.32
            for face in (1, -1):
                self.add(side*x, y, z+folds+face*half, u*8/15, v, 'fin', face*side)

    def marine(self):
        x, y, z = self.p.T
        # Even out the two human knee/calf bulges from the original reference.
        # The long tail musculature now tapers continuously into the peduncle.
        taper = np.interp(y, [455, 502, 542, 590, 626, 670, 732],
                              [1, 1.04, 1.13, .86, .77, .79, .86])
        x *= taper
        centre = np.interp(y, [455, 538, 630, 700], [15, 8, -12, -22])
        z[:] = centre+(z-centre)*(.6+.4*taper)
        # Deepen the chromatophores from the pelvic girdle to the caudal joint.
        h = len(self.image)
        y_atlas = np.arange(h)/h
        factor = sat((y_atlas-.397)/.321)**1.44
        hue = [.66, .75, .82] if self.king else [.45, .66, .82]
        self.image[:] = self.image * mix(np.ones(3), np.array(hue), factor)[:, None, :]
        # Recess the obsolete shell under the new fitted plates. Keep the
        # head, belt, hair, upper arms and face atlas exactly as they were.
        if not self.king:
            z -= 16*sat((z-32)/18)*sat((y-148)/22)*sat((255-y)/22)*sat((89-abs(x))/24)
            z -= 8*sat((z-39)/19)*sat((y-246)/17)*sat((325-y)/26)*sat((81-abs(x))/19)
        else:
            # Cast shadows baked as wing-like fragments between elbow and torso.
            mask = sat((y-218)/20)*sat((289-y)/20)*sat((abs(x)-43)/27)*sat((-z-14)/12)
            x *= 1-.38*mask
        self.retain(self.orig_faces[np.all(y[self.orig_faces] < 722, 1)])
        self.cuirass()
        self.stabilizers()
        if self.king:
            self.peduncle([[0, 653, -17, 12, 9], [0, 688, -19, 24, 19],
                           [0, 708, -23, 31, 21], [0, 727, -27, 28, 18],
                           [0, 737, -29, 25, 15], [0, 747, -29, 21, 11],
                           [0, 755, -29, 14, 6], [0, 762, -29, 5, .2]])
            for side in (1, -1):
                self.fluke((21, 738, -29), side, 173, 1000, 852, 78, 34, -4, 14, tilt=4)
        else:
            self.peduncle([[0, 650, -13, 13, 9], [0, 683, -14, 25, 16],
                           [0, 707, -13, 28, 20], [0, 727, -14, 25, 18],
                           [0, 743, -16, 24, 15], [0, 750, -16, 21, 10],
                           [0, 758, -16, 15, 5], [0, 763, -16, 5, .15]])
            for side in (1, -1):
                self.fluke((18, 743, -16), side, 184, 1000, 872, 0, 25, -14, 14, tilt=4*side)

    def sea_dragon(self):
        # A single muscular root replacing the visibly doubled caudal lobes.
        # Original coordinates use +Z for the snout.
        x, y, z = self.p.T
        self.retain(self.orig_faces[np.all(y[self.orig_faces] < 792, 1)])
        self.peduncle([[8, 760, 0, 12, 8], [13, 777, 0, 39, 19], [19, 786, 0, 41, 21],
                       [19, 793, 0, 34, 17], [15, 799, 0, 25, 13],
                       [9, 805, 0, 18, 7], [7, 814, 0, 7, .7]])
        self.fluke((29, 783, 0), 1, 157, 997, 952, 75, 45, 10, 16,
                   rays=16, centre=15, centre_tip=-33, tilt=8)
        self.fluke((29, 783, 0), -1, 174, 997, 952, 75, 51, 10, 16,
                   rays=16, centre=-15, centre_tip=33, tilt=-12)
        # Branched brow tines, swept with the direction of flow.
        for k in (-1, 1):
            self.tube([[144, 126, 23*k], [167, 150, 33*k], [194, 164, 43*k],
                       [215, 205, 53*k], [263, 235, 65*k]],
                      [15, 11, 8, 5, .38], 'gold', 11, 22)
            self.tube([[178, 158, 37*k], [201, 151, 50*k], [223, 156, 62*k]],
                      [8, 5, .3], 'gold', 9, 14)
            self.tube([[208, 191, 52*k], [214, 223, 78*k], [241, 257, 87*k]],
                      [5, 3, .26], 'gold', 8, 15)
            self.tube([[-4, 12, 12*k], [-22, 31, 31*k], [-37, 83, 46*k],
                       [-25, 115, 65*k], [-59, 162, 90*k]],
                      [3.3, 2.7, 1.85, .98, .26], 'gold', 7, 31)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('dest', type=Path)
    parser.add_argument('--only', choices=NAMES)
    args = parser.parse_args()
    if args.source.resolve() == args.dest.resolve():
        raise ValueError('Choose separate directories for baseline art and rebuilt models')
    args.dest.mkdir(exist_ok=True, parents=True)
    for name in ([args.only] if args.only else NAMES):
        file = name+'.glb'
        sc = Creature(args.source/file)
        sc.paint()
        if sc.dragon:
            sc.sea_dragon()
        else:
            sc.marine()
        sc.save(args.dest/file)


if __name__ == '__main__':
    main()
