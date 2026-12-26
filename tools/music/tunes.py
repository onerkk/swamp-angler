"""Original cheerful tunes for the everyday places of the game.
    python3 tools/music/tunes.py SAMPLES OUT [name ...]
SAMPLES holds `vcsl/` (github.com/sgossner/VCSL, CC0) and `gtr/`
(github.com/freepats/spanish-classical-guitar, CC0)."""
import os, re, sys
import numpy as np
import band
from band import SR, midi, seed

GTR = [40, 45, 50, 55, 59, 64]
UKE = [67, 60, 64, 69]
G = dict(p.split(':') for p in '''G:320003 G7:320001 C:x32010 Cadd9:x32030 C/E:032010 C7:x32310 D:xx0232 D/F#:200232 D7:xx0212 Dm7:xx0211 Dm:xx0231
Em:022000 Em7:022030 E7:020100 Am:x02210 Am7:x02010 A:x02220 A7:x02020 A7sus:x02030 Bm7:x20202 F:133211 Fmaj7:xx3210 G/B:x20003 G/D:xx0003 B7:x21202
Dmaj7:xx0222 Gmaj7:320002 F#m7:202222 Em9:022002 Asus:x02230 Cm6:x3124x'''.split())
U = dict(p.split(':') for p in '''C:0003 G:0232 Am:2000 F:2010 D:2220 D7:2223 Em:0432 A:2100 A7:0100 E7:1202 Bm7:2222 Dm:2210 G7:0212 C7:0001 F#m:2120 Em7:0202 Am7:0000 Dm7:2213 Cadd9:0203 Gmaj7:0222 Dmaj7:2224'''.split())
TONES = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'maj7': (0, 4, 7, 11), 'add9': (0, 4, 7, 14), 'm9': (0, 3, 7, 14), '7sus': (0, 5, 7, 10), 'sus': (0, 5, 7), 'm6': (0, 3, 7, 9)}


def split(ch):
    top, _, low = ch.partition('/')
    m = re.fullmatch(r'([A-G][#b]?)(.*)', top)
    r = midi(m[1] + '3') % 12
    return r, TONES[m[2]], (midi(low + '3') % 12 if low else r)


class Song:
    def __init__(self, B, name, bpm, swing=.5, key=0, lay=.0):
        self.B, self.name, self.bpm, self.swing, self.key = B, name, bpm, swing, key
        self.r = seed(name)
        self.bar = 0
        self.parts = []
        self.end = 0

    def at(self, beat):
        b = np.floor(beat); p = beat - b
        s = self.swing
        p = p * 2 * s if p < .5 else s + (p - .5) * 2 * (1 - s)
        return .25 + (b + p) * 60 / self.bpm

    def open(self, bars, tail=3.2):
        self.m = band.Mix(self.at(bars * 4) + tail)

    def j(self, s=.006):
        return float(np.clip(self.r.normal(0, s), -2.2 * s, 2.2 * s))

    # ---- strings
    def _string(self, bus, inst, m, t, until, vel, pan=0., bright=1., damp=None, send=.2):
        B = self.B['gtr']
        skip = 1 if self.r.random() < .3 else 0
        x = B.tone('n', m + (12 if inst == 'none' else 0), skip)
        x = x[:int((until - t + .3) * SR)]
        if damp:
            x = x * np.exp(-np.arange(len(x)) / SR / damp)[:, None].astype('float32')
        f = np.clip((900 + 9000 * vel ** 1.5) * bright, 500, 15000)
        x = band.shape(x, 'lp', f, .6)
        self.m.add(bus, max(0, t), x, .25 + .75 * vel, pan, send, max(.03, until - t), .035)

    def frets(self, ch, uke=False):
        s = (U if uke else G)[ch]
        base = UKE if uke else GTR
        return [None if c == 'x' else base[i] + int(c) + self.key for i, c in enumerate(s)]

    def strum(self, chart, pat, vel=.6, uke=True, bus=None, pan=.25):
        """pat: eighth notes of one bar, D/U loud, d/u soft, x muted, . let ring, - stop."""
        bus = bus or ('uke' if uke else 'gtr')
        ev = []
        for i, c in enumerate(chart):
            half = c.split('+')
            for k, p in enumerate(pat[i % len(pat)] if isinstance(pat, list) else pat):
                if p != '.':
                    ev.append(((self.bar + i) * 4 + k / 2, p, half[min(len(half) - 1, k // 4)]))
        ev.append(((self.bar + len(chart)) * 4, '-', chart[-1].split('+')[-1]))
        for (b, p, ch), nx in zip(ev, ev[1:]):
            if p == '-':
                continue
            f = [m for m in self.frets(ch, uke) if m is not None]
            up = p in 'Uu'
            v = vel * (1 if p in 'DU' else .62) * (.86 if up else 1) * (1.08 if b % 4 == 0 else 1) * (1 + self.j(.05))
            if up:
                f = f[::-1][:4 if not uke else 3 + int(self.r.random() < .6)]
            t = self.at(b) + self.j(.005)
            gap = (.011 if uke else .013) * (1.15 - .35 * v) * (1 if not up else .8)
            u = self.at(nx[0]) + .004
            if p == 'x':
                u = t + .055
            for i, m in enumerate(f):
                self._string(bus, 'uke' if uke else 'gtr', m, t + i * gap, u + i * gap * .6, float(np.clip(v * (1 - .04 * i), .1, 1)), pan, 1.25 if uke else 1, .55 if uke else None)

    def pick(self, chart, pat, vel=.55, bus='gtr', pan=-.22, uke=False):
        """pat: eighth (8 tokens) or sixteenth (16) steps; B bass, b second bass, digits = strings from the top."""
        ring = {}
        out = []
        for i, c in enumerate(chart):
            half = c.split('+')
            P = (pat[i % len(pat)] if isinstance(pat, list) else pat).split()
            for k, tok in enumerate(P):
                if tok == '.':
                    continue
                pos = k * 4 / len(P)
                f = self.frets(half[min(len(half) - 1, int(pos // 2))], uke)
                low = [q for q in range(len(f)) if f[q] is not None]
                for a in tok:
                    s = low[0] if a == 'B' else low[1] if a == 'b' else len(f) - int(a)
                    if s in low:
                        out.append(((self.bar + i) * 4 + pos, s, f[s], a in 'Bb'))
        out.sort(key=lambda e: e[0])
        last = {}
        ends = {}
        for e in reversed(range(len(out))):
            b, s, m, lo = out[e]
            ends[e] = min(last.get(s, 1e9), (np.floor(b / 4) + 1) * 4 + (.0 if lo else .5))
            last[s] = b
        for e, (b, s, m, lo) in enumerate(out):
            v = vel * (1.12 if lo else 1) * (1.06 if b % 2 == 0 else .94) * (1 + self.j(.07))
            self._string(bus, 'gtr', m, self.at(b) + self.j(.006) - .002 * lo, self.at(ends[e]), float(np.clip(v, .1, 1)), pan)

    def bass(self, chart, pat='1...5...', vel=.7, pan=0.):
        """Upright-bass part: guitar notes an octave down; pat in eighths: 1 root, 5 fifth, 3 third, 8 octave, > walk-up to the next chord."""
        for i, c in enumerate(chart):
            half = c.split('+')
            P = pat[i % len(pat)] if isinstance(pat, list) else pat
            ev = [(k, p) for k, p in enumerate(P) if p != '.']
            for (k, p), nx in zip(ev, ev[1:] + [(8, '')]):
                r, tn, lo = split(half[min(len(half) - 1, k // 4)])
                r = lo if p == '1' else r
                m = 28 + (r + self.key - 4) % 12
                if p == '5':
                    m += 7 if m < 34 else -5
                elif p == '3':
                    m += tn[1]
                elif p == '8':
                    m += 12
                elif p == '>':
                    q = split((chart[(i + 1) % len(chart)]).split('+')[0])[2]
                    q = 28 + (q + self.key - 4) % 12
                    m = q - 1 if (q - 1 - 28) >= 0 else q + 2
                t = self.at((self.bar + i) * 4 + k / 2) + self.j(.004)
                u = self.at((self.bar + i) * 4 + nx[0] / 2) - .03
                x = self.B['gtr'].tone('n', m + 0., 0)
                x = band.shape(x[:int((u - t + .2) * SR)], 'lp', 700, .6)
                self.m.add('bass', t, x, vel * (1 + self.j(.05)), pan, .05, u - t, .05)

    # ---- voices
    def lead(self, inst, text, vel=.7, bus=None, pan=0., send=.3, harm=None, chart=None, up=0, hv=.55, late=.008, soft=False, leg=.96):
        bus = bus or inst
        ev = []
        b = self.bar * 4
        for tok in text.replace('|', ' ').split():
            n, _, d = tok.partition(':')
            d = float(d)
            if n != 'r':
                ev.append([b, d, midi(n) + self.key + up])
            b += d
        assert abs((b - self.bar * 4) % 4) < 1e-6, (self.name, inst, b - self.bar * 4)
        prev = -9
        for i, (b, d, m) in enumerate(ev):
            first = b - prev > .3
            prev = b + d
            t = self.at(b) + late + self.j(.006)
            u = self.at(b + d * leg)
            if i + 1 < len(ev) and ev[i + 1][0] == b + d and ev[i + 1][2] == m:
                u = min(u, self.at(b + d) - .055)
            dur = u - t
            v = vel * (1.06 if b % 2 == 0 else .96) * (1 + self.j(.05))
            self.voice(inst, bus, m, t, dur, v, pan, send, first, soft)
            if harm:
                ch = chart[int(b // 4) - self.bar].split('+')
                r, tn, _ = split(ch[min(len(ch) - 1, int(b % 4 // 2))])
                c = [q for q in range(int(m) - 9, int(m) - 2) if (q - r - self.key) % 12 in [z % 12 for z in tn]]
                if c:
                    self.voice(harm, harm + 'h', c[-1], t + abs(self.j(.008)) + .004, dur, v * hv, -pan if pan else .3, send, first, True)

    def voice(self, inst, bus, m, t, dur, v, pan, send, first, soft):
        B = self.B[inst]
        r = self.r
        if inst in ('harp', 'rec', 'alto', 'oca'):
            drift = r.normal(0, .035)
            scoop = (.42 if inst == 'harp' else .2) * (r.random() * .6 + .4) if first or r.random() < .18 else .05
            depth = {'harp': 0., 'rec': .1, 'alto': 0., 'oca': 0.}[inst] * min(1, max(0, dur - .3) * 2.2)
            rate = r.normal(5.1, .2)
            ph = r.random() * 6.28
            bend = lambda s: drift - scoop * np.exp(-s / .035) + depth * np.sin(6.283 * rate * s + ph) * np.clip((s - .22) / .35, 0, 1)
            if inst == 'harp':
                k = 'Soft' if soft else 'Vib' if dur > .62 else 'Normal'
            else:
                k = 'sus' if dur > .2 else 'stac'
            x = B.tone(k, m, 0, bend, dur + .12)
            n = len(x)
            s = np.arange(n) / SR
            e = np.clip(s / (.016 if first else .024), 0, 1) ** .8
            if dur > .7:
                e *= .86 + .14 * np.sin(np.clip(s / dur, 0, 1) * np.pi)
            x = x * e[:, None].astype('float32')
            self.m.add(bus, t, x, v, pan, send, dur, .05 if inst == 'harp' else .06)
            if inst == 'harp' and dur > .25:
                y = self.B['harpoff'].tone('rel', m, 0)
                self.m.add(bus, t + dur, y, v * .22, pan, send)
        elif inst in ('mar', 'vib', 'glock', 'kal', 'lyre'):
            ks = {'mar': ('soft', 'med', 'loud'), 'vib': ('soft', 'hard'), 'glock': ('soft', 'med'), 'kal': ('n',), 'lyre': ('n',)}[inst]
            k = ks[min(len(ks) - 1, int(v * len(ks)))]
            x = B.tone(k, m, 0, None, 5)
            ring = {'mar': None, 'glock': None, 'vib': dur + .12, 'kal': None, 'lyre': dur + .8}[inst]
            self.m.add(bus, t, x, v, pan, send, ring, .18)

    def arp(self, inst, chart, pat, vel=.45, lo=50, pan=0., bus=None, send=.25, up=0):
        """Broken chords for mallets: digits pick chord tones counted upward from `lo`."""
        for i, c in enumerate(chart):
            half = c.split('+')
            P = (pat[i % len(pat)] if isinstance(pat, list) else pat)
            for k, a in enumerate(P):
                if a in '. ':
                    continue
                pos = k * 4 / len(P)
                r, tn, low = split(half[min(len(half) - 1, int(pos // 2))])
                L = [m for m in range(lo, lo + 56) if (m - r - self.key) % 12 in [z % 12 for z in tn]]
                m = L[int(a, 36)] + up
                v = vel * (1.15 if pos % 1 == 0 else .9) * (1 + self.j(.07))
                self.voice(inst, bus or inst, m, self.at((self.bar + i) * 4 + pos) + self.j(.005), 60 / self.bpm, float(v), pan, send, False, False)

    def drums(self, bars, vel=1., **pats):
        """One bar in sixteenths, digits = strength."""
        pan = {'c1': .06, 'c2': 0, 'c3': 0, 'shd': .34, 'shu': .34, 'clap': -.2, 'snap': .22, 'tamb': -.32, 'tsh': -.32, 'wood': .42, 'bhi': -.36, 'bhm': -.36, 'blo': -.26, 'fd': 0}
        grp = {'c1': 'caj', 'c2': 'caj', 'c3': 'caj', 'shd': 'shk', 'shu': 'shk', 'tamb': 'tmb', 'tsh': 'tmb', 'bhi': 'bng', 'bhm': 'bng', 'blo': 'bng'}
        for k, p in pats.items():
            p = p if isinstance(p, list) else [p]
            for i in range(bars):
                for q, a in enumerate(p[i % len(p)]):
                    if a in '. ':
                        continue
                    v = int(a) / 9 * vel * (1 + self.j(.08))
                    x = self.B['kit'].hit(k)
                    if v < .5:
                        x = band.shape(x, 'lp', 2500 + 9000 * v, .6)
                    self.m.add(grp.get(k, k), max(0, self.at((self.bar + i) * 4 + q / 4) + self.j(.005)), x, v, pan[k], .16)

    def roll(self, beat, ch, vel=.6, uke=False, gap=.05, bus='gtr', pan=-.1, hold=4.):
        t = self.at(self.bar * 4 + beat)
        for i, m in enumerate(q for q in self.frets(ch, uke) if q is not None):
            self._string(bus, 'gtr', m, t + i * gap, t + hold, vel, pan)


CAJ = dict(c2='8.......7.......', c1='....6..2....6...')
CAJ2 = dict(c2=['9.....4.8.......', '9.......7.4.....'], c1=['....7..2....7..3', '....7..2....7.2.'])
SHK = dict(shd='6...5...6...5...', shu='..4...4...4...4.')
SHK16 = dict(shd='7.3.6.3.7.3.6.3.', shu='.2.2.2.2.2.2.2.3')


def village(B):
    """Lane of the lakeside military village in the afternoon: harmonica, nylon guitar, cajon."""
    s = Song(B, 'village', 108, .57)
    s.open(41)
    I = 'G C G D7'.split()
    A1 = 'G D/F# Em7 C G Am7 D D7'.split()
    A2 = 'G D/F# Em7 C G/D D7 G G'.split()
    M = 'C D Bm7 Em7 C A7 D D7'.split()
    a1 = '''B4:1.5 D5:.5 D5:.5 E5:.5 D5:1 | B4:1 A4:.5 G4:.5 A4:2 | G4:.5 A4:.5 B4:1 D5:1 E5:1 | E5:1.5 D5:.5 C5:1 E5:1
          | D5:1.5 B4:.5 B4:.5 A4:.5 G4:1 | A4:.5 C5:.5 E5:1.5 D5:.5 C5:1 | D5:3 r:1 | r:4'''
    a2 = '''B4:1.5 D5:.5 D5:.5 E5:.5 D5:1 | B4:1 A4:.5 G4:.5 A4:2 | G4:.5 A4:.5 B4:1 D5:1 G5:1 | E5:1.5 D5:.5 E5:1 G5:1
          | D5:1.5 B4:.5 D5:1 E5:1 | D5:1 C5:.5 B4:.5 A4:1 F#4:1 | G4:3 r:1 | r:4'''
    m = '''E5:1 E5:.5 D5:.5 E5:1 G5:1 | F#5:1 F#5:.5 E5:.5 D5:2 | D5:1 D5:.5 B4:.5 D5:1 F#5:1 | E5:2 D5:.5 E5:.5 G5:1
          | G5:1 G5:.5 E5:.5 C5:1 E5:1 | G5:.5 E5:.5 C#5:1 E5:2 | D5:1 E5:1 F#5:1 A5:1 | A5:2.5 r:1.5'''
    P = ['B 3 2 3 b 3 1 3', 'B 3 2 3 b 2 1 2']
    # intro
    s.pick(I, P, .55)
    s.lead('glock', 'r:4 | r:2 G5:.5 E5:.5 C5:1 | r:4 | r:1 D5:.5 F#5:.5 A5:1 r:1', .4, pan=.3, up=12)
    s.drums(4, .7, **SHK)
    s.bar = 2
    s.drums(2, .7, **CAJ)
    s.bass(I[2:], '1...5.5.', .55)
    s.bar = 4
    s.pick(A1, P, .55); s.lead('harp', a1, .72, pan=-.05)
    s.drums(8, .75, **SHK); s.drums(8, .72, **CAJ)
    s.bass(A1, '1...5...', .62)
    s.lead('glock', 'r:4 | r:4 | r:4 | r:4 | r:4 | r:4 | r:2 A5:.5 F#5:.5 D5:1 | r:.5 D5:.5 E5:.5 F#5:.5 A5:1 r:1', .42, pan=.3, up=12)
    s.bar = 12
    s.pick(A2, P, .58); s.strum(A2, '..D.d.Du', .34, False, 'gtr2', .4); s.lead('harp', a2, .76, pan=-.05)
    s.drums(8, .85, **SHK); s.drums(8, .85, **CAJ2)
    s.bass(A2, ['1...5.5.', '1...5..>'], .66)
    s.lead('rec', 'r:4 | r:4 | r:4 | r:4 | r:4 | r:4 | r:1.5 B5:.5 D6:.5 E6:.5 D6:1 | B5:.5 A5:.5 G5:1 D5:.5 E5:.5 D5:1', .5, pan=.28)
    s.bar = 20
    s.pick(M, P, .55); s.strum(M, 'D.du.uDu', .42, False, 'gtr2', .4); s.lead('harp', m, .8, pan=-.05)
    s.drums(8, .95, **SHK16); s.drums(8, .95, **CAJ2); s.drums(8, .5, clap='....8.......8...')
    s.bass(M, ['1..15.5.', '1..15..>'], .7)
    s.lead('rec', 'r:4 | r:2.5 F#5:.5 A5:1 | r:4 | r:4 | r:4 | r:2 A5:.5 G5:.5 E5:1 | r:4 | r:1.5 A5:.5 C6:.5 B5:.5 A5:.5 F#5:.5', .5, pan=.28)
    s.bar = 28
    s.pick(A2, P, .6); s.strum(A2, 'D.du.uDu', .42, False, 'gtr2', .4); s.lead('harp', a2, .82, pan=-.08, harm='harp', chart=A2, hv=.5)
    s.drums(8, .95, **SHK16); s.drums(8, .95, **CAJ2); s.drums(8, .5, clap='....8.......8...')
    s.bass(A2, ['1..15.5.', '1..15..>'], .7)
    s.lead('glock', 'B4:1.5 D5:.5 D5:.5 E5:.5 D5:1 | r:4 | G4:.5 A4:.5 B4:1 D5:1 G5:1 | r:4 | r:4 | r:4 | r:1.5 B4:.5 D5:.5 E5:.5 D5:1 | B4:.5 A4:.5 G4:1 r:2', .34, pan=.3, up=24)
    s.bar = 36
    T = 'C D7 G G'.split()
    s.pick(T[:3], P, .55); s.strum(T[:2], 'D.du.uDu', .4, False, 'gtr2', .4)
    s.lead('harp', 'E5:1 E5:.5 D5:.5 E5:1 G5:1 | F#5:.5 E5:.5 D5:1 A4:1 B4:1 | G4:4 | r:4', .78, pan=-.08, harm='harp', chart=T, hv=.5)
    s.drums(2, .9, **SHK16); s.drums(2, .9, **CAJ2); s.bass(T[:3], '1..15.5.', .65)
    s.bar = 39
    s.roll(0, 'G', .55, gap=.045, hold=4.5); s.lead('glock', 'G5:1 D5:.5 G5:2.5', .4, pan=.3, up=12)
    s.drums(1, .8, c2='7...............', tsh='6...............')
    return s, dict(ir=band.room(.75, .6, .01), wet=.17,
                   lv=dict(harp=-19, harph=-26, gtr=-23.5, gtr2=-28.5, bass=-25, rec=-25.5, glock=-30, caj=-25.5, shk=-34, clap=-33, tmb=-34),
                   eq=dict(gtr=[('hp', 90), ('pk', 2600, 1, 2)], gtr2=[('hp', 180)], harp=[('hp', 200), ('pk', 3000, .9, -2.5), ('hs', 7000, .7, -3)], harph=[('hp', 200), ('hs', 5000, .7, -4)], rec=[('hs', 6000, .7, -3)], shk=[('hp', 1500)]))


def home(B):
    """Grandfather's front room: capoed guitar, alto recorder, finger snaps, a bit of swing."""
    s = Song(B, 'home', 94, .63, key=5)
    s.open(37)
    I = 'C F+G7'.split()
    A1 = 'C Am7 Dm7 G7 C E7 F G7'.split()
    A2 = 'C Am7 Dm7 G7 C F+G7 C C'.split()
    M = 'F G Em7 Am7 Dm7 G7 C G7'.split()
    a1 = '''G4:1.5 E4:.5 G4:1 A4:1 | C5:1.5 A4:.5 G4:2 | F4:1 A4:.5 G4:.5 F4:1 E4:1 | D4:2.5 r:.5 G4:.5 F4:.5
          | E4:1.5 E4:.5 G4:1 C5:1 | B4:1.5 G#4:.5 B4:2 | A4:1 C5:1 A4:1 F4:1 | G4:2.5 r:1.5'''
    a2 = '''G4:1.5 E4:.5 G4:1 A4:1 | C5:1.5 A4:.5 G4:2 | F4:1 A4:.5 G4:.5 F4:1 D4:1 | D4:.5 F4:.5 G4:1 B4:1 D5:1
          | C5:1.5 G4:.5 E4:1 G4:1 | A4:1 C5:1 B4:1 D5:1 | C5:3 r:1 | r:4'''
    m = '''A4:.5 A4:.5 A4:1 C5:1 A4:1 | B4:.5 B4:.5 B4:1 D5:2 | G4:.5 G4:.5 G4:1 B4:1 G4:1 | C5:3 r:1
          | D5:1 C5:.5 A4:.5 F4:1 A4:1 | G4:1 B4:1 D5:1 E5:1 | E5:1.5 D5:.5 C5:2 | r:2 D5:.5 B4:.5 G4:1'''
    P = ['B . 23 4 b . 12 3', 'B 3 12 . b 3 2 3']
    S = dict(shd='5...4...5...4...', shu='..3...3...3...3.')
    s.pick(I, P, .58); s.drums(2, .7, snap='....7.......7...')
    s.lead('glock', 'r:4 | r:2 G5:.5 A5:.5 B5:1', .36, pan=.3, up=0)
    s.bar = 2
    s.pick(A1, P, .56); s.lead('alto', a1, .7, pan=.06); s.drums(8, .75, snap='....7.......7...'); s.drums(8, .7, **S); s.bass(A1, '1...5...', .6)
    s.lead('glock', 'r:4 | r:4 | r:4 | r:4 | r:4 | r:4 | r:4 | r:1.5 G5:.5 B5:.5 A5:.5 G5:1', .34, pan=.3)
    s.bar = 10
    s.pick(A2, P, .58); s.lead('alto', a2, .74, pan=.06); s.drums(8, .8, snap='....8.......8...'); s.drums(8, .8, **S)
    s.drums(8, .55, c2='7.......6..3....'); s.bass(A2, ['1..15.5.', '1...5..>'], .64)
    s.strum(A2, '..d...d.', .32, True, 'uke', .38)
    s.lead('glock', 'r:4 | r:4 | r:4 | r:4 | r:4 | r:4 | r:1 E5:.5 G5:.5 A5:.5 G5:.5 E5:1 | D5:.5 E5:.5 G5:1 r:2', .34, pan=.3)
    s.bar = 18
    s.pick(M, P, .56); s.lead('alto', m, .76, pan=.06); s.drums(8, .85, snap='....8.......8...'); s.drums(8, .85, **S)
    s.drums(8, .65, c2='7.......6..3....', c1='....3.......3..2'); s.bass(M, ['1..15.5.', '1...5..>'], .66)
    s.strum([c if c != 'Em7' else 'Em7' for c in M], '..D..uD.', .36, True, 'uke', .38)
    s.lead('vib', 'r:4 | r:4 | r:4 | r:1 E4:1 G4:1 C5:1 | r:4 | r:4 | r:4 | r:4', .4, pan=-.3)
    s.bar = 26
    s.pick(A2, P, .6); s.lead('alto', a2, .78, pan=.1, harm='alto', chart=A2, hv=.46); s.drums(8, .9, snap='....8.......8...'); s.drums(8, .9, **S)
    s.drums(8, .7, c2='7.......6..3....', c1='....3.......3..2'); s.bass(A2, ['1..15.5.', '1...5..>'], .66)
    s.strum(A2, '..D..uD.', .36, True, 'uke', .38)
    s.lead('glock', 'G4:1.5 E4:.5 G4:1 A4:1 | C5:1.5 A4:.5 G4:2 | r:4 | r:4 | C5:1.5 G4:.5 E4:1 G4:1 | r:4 | r:1 E5:.5 G5:.5 A5:.5 G5:.5 E5:1 | r:4', .28, pan=.3, up=12)
    s.bar = 34
    s.pick(['F+G7'], P, .56); s.lead('alto', 'A4:1 C5:.5 A4:.5 B4:1 D5:1 | C5:4 | r:4', .74, pan=.06); s.bass(['F+G7'], '1...1...', .6)
    s.drums(1, .8, snap='....8.......8...', c2='7.......6.......')
    s.bar = 35
    s.roll(0, 'C', .55, gap=.05, hold=5); s.lead('glock', 'E5:.5 G5:.5 C6:3', .36, pan=.3)
    s.bass(['C'], '1.......', .55)
    return s, dict(ir=band.room(.42, .45, .006, 5), wet=.15, air=5.,
                   lv=dict(alto=-20, altoh=-27.5, gtr=-21.5, uke=-29.5, bass=-25.5, glock=-31, vib=-30, snap=-33, shk=-36, caj=-28.5),
                   eq=dict(gtr=[('hp', 100), ('pk', 2400, 1, 1.5)], uke=[('hp', 260), ('pk', 520, 1.2, 3)], alto=[('hp', 250), ('hs', 6000, .7, -2)], altoh=[('hs', 4000, .7, -3)], shk=[('hp', 1500)]))


def hall(B):
    """The undersea-window hall: marimba bubbles, vibraphone tune, thumb piano, small bells."""
    s = Song(B, 'hall', 102, .5)
    s.open(41)
    I = 'Dmaj7 Gmaj7 Dmaj7 A'.split()
    A1 = 'Dmaj7 Gmaj7 Bm7 A Gmaj7 D/F# Em7 A7'.split()
    A2 = 'Dmaj7 Gmaj7 Bm7 A Gmaj7 Em7+A7 D D'.split()
    M = 'G A F#m7 Bm7 Em7 A7 Dmaj7 A7'.split()
    a1 = '''F#4:1 A4:.5 D5:1.5 C#5:1 | B4:1 D5:.5 A4:2.5 | F#4:1 B4:.5 D5:1.5 E5:1 | C#5:2 A4:2
          | B4:1 D5:.5 G5:1.5 F#5:1 | E5:1 D5:.5 A4:2.5 | G4:1 B4:.5 E5:1.5 D5:1 | C#5:1.5 E5:.5 A5:2'''
    a2 = '''F#4:1 A4:.5 D5:1.5 C#5:1 | B4:1 D5:.5 A4:2.5 | F#4:1 B4:.5 D5:1.5 E5:1 | C#5:1 E5:1 A5:2
          | G5:1 F#5:.5 D5:1.5 B4:1 | E5:1 D5:1 C#5:1 E5:1 | D5:3 r:1 | r:4'''
    m = '''D5:.5 B4:.5 D5:1 G5:2 | E5:.5 C#5:.5 E5:1 A5:2 | C#5:.5 A4:.5 C#5:1 E5:1 F#5:1 | D5:3 r:1
          | E5:.5 D5:.5 B4:1 G4:1 B4:1 | C#5:1 E5:1 G5:1 E5:1 | F#5:2.5 A5:1.5 | r:4'''
    Q = ['0.2.3.4.3.2.4.3.', '0.2.4.3.5.3.4.2.']
    Q2 = ['0.2.3.4.3.245.3.', '0.2.4.3.5.364.2.']
    K = ['..3...5...4...6.', '....5...4...7...']
    SH = dict(shd='5.2.4.2.5.2.4.2.')
    s.arp('mar', I, Q, .5, 48, -.18)
    s.arp('kal', I[2:] and I, K, .4, 60, .35)
    s.bar = 2; s.drums(2, .7, **SH); s.bass(I[2:], '1.....5.', .5)
    s.bar = 4
    s.arp('mar', A1, Q, .52, 48, -.18); s.lead('vib', a1, .55, pan=.12, send=.4); s.arp('kal', A1, K, .36, 60, .35)
    s.drums(8, .75, **SH); s.bass(A1, '1.....5.', .6); s.drums(8, .5, c2='7.....5.........')
    s.bar = 12
    s.arp('mar', A2, Q2, .55, 48, -.18); s.lead('vib', a2, .6, pan=.12, send=.4, chart=A2); s.arp('kal', A2, K, .38, 60, .35)
    s.drums(8, .85, **SH); s.bass(A2, ['1..1..5.', '1.....5>'], .64); s.drums(8, .65, c2='8.....6...3.....', c1='....3.......4...', wood='............5.4.')
    s.lead('glock', 'r:4 | r:2 D5:.5 A4:.5 D5:1 | r:4 | r:4 | r:4 | r:4 | r:1 F#5:.5 A5:.5 D6:.5 C#6:.5 A5:1 | F#5:.5 E5:.5 D5:1 r:2', .4, pan=.4, up=12)
    s.bar = 20
    s.arp('mar', M, Q2, .55, 48, -.18); s.lead('vib', m, .64, pan=.12, send=.4); s.arp('lyre', M, '0.2.4.6.........', .4, 57, -.35)
    s.drums(8, .95, **SH); s.bass(M, ['1..1..5.', '1..1..5>'], .68); s.drums(8, .75, c2='8.....6...3.....', c1='....4.......5...', wood='..........5...4.')
    s.lead('oca', 'r:4 | r:4 | r:4 | r:1 F#5:.5 A5:.5 B5:1 A5:1 | r:4 | r:4 | r:4 | r:.5 E5:.5 G5:.5 A5:.5 B5:.5 A5:.5 G5:.5 E5:.5', .5, pan=.3)
    s.bar = 28
    s.arp('mar', A2, Q2, .56, 48, -.18); s.lead('vib', a2, .62, pan=.12, send=.4, harm='vib', chart=A2, hv=.6); s.arp('kal', A2, K, .38, 60, .35)
    s.arp('lyre', A2, '0.2.4.6.........', .38, 57, -.35)
    s.drums(8, .95, **SH); s.bass(A2, ['1..1..5.', '1..1..5>'], .68); s.drums(8, .8, c2='8.....6...3.....', c1='....4.......5...', wood='..........5...4.')
    s.lead('glock', a2.replace('C#5:1 E5:1 A5:2', 'r:4', 1), .34, pan=.4, up=12)
    s.bar = 36
    T = 'Gmaj7 A7'.split()
    s.arp('mar', T, Q2, .52, 48, -.18); s.lead('vib', 'B4:.5 D5:.5 G5:1 F#5:1 D5:1 | E5:1 C#5:1 E5:1 A5:1 | D5:4', .6, pan=.12, send=.4); s.bass(T, '1..1..5.', .6); s.drums(2, .8, **SH)
    s.bar = 38
    s.arp('mar', ['D'], '0.2.3.4.5.......', .45, 50, -.18); s.lead('glock', 'r:1 A5:.5 D6:2.5', .4, pan=.4); s.bass(['D'], '1.......', .55)
    s.arp('lyre', ['D'], '02468a..........', .4, 50, -.2)
    return s, dict(ir=band.room(1.9, .55, .02, 9), wet=.24, air=4.5,
                   lv=dict(vib=-20, vibh=-27, mar=-22.5, kal=-29.5, lyre=-28, glock=-31, oca=-27, bass=-25, shk=-36.5, caj=-28, wood=-37),
                   eq=dict(vib=[('hp', 180)], mar=[('hp', 90), ('pk', 700, .8, -1.5)], kal=[('hp', 250)], shk=[('hp', 2000)], glock=[('hs', 8000, .7, -4)]))


def lake(B):
    """Off to fish: ukulele, ocarina that whistles the tune, claps."""
    s = Song(B, 'lake', 104, .6)
    s.open(41)
    I = 'C F C G7'.split()
    A1 = 'C C F C C Am D7 G7'.split()
    A2 = 'C C F C F G7 C C'.split()
    M = 'F C G7 C F C D7 G7'.split()
    a1 = '''E5:.5 G5:.5 G5:1 r:.5 A5:.5 G5:1 | E5:.5 D5:.5 C5:1 r:2 | F5:.5 A5:.5 A5:1 r:.5 C6:.5 A5:1 | G5:2.5 r:1.5
          | E5:.5 G5:.5 G5:1 r:.5 A5:.5 G5:1 | E5:.5 D5:.5 C5:1 A4:1 C5:1 | D5:1 D5:.5 E5:.5 F#5:1 D5:1 | G5:2.5 r:1.5'''
    a2 = '''E5:.5 G5:.5 G5:1 r:.5 A5:.5 G5:1 | E5:.5 D5:.5 C5:1 r:2 | F5:.5 A5:.5 A5:1 r:.5 C6:.5 A5:1 | G5:1 E5:1 C5:2
          | A5:1 A5:.5 G5:.5 F5:1 A5:1 | G5:.5 F5:.5 D5:1 B4:1 D5:1 | C5:2.5 r:1.5 | r:4'''
    m = '''A5:1.5 G5:.5 F5:1 A5:1 | G5:1.5 E5:.5 C5:2 | D5:.5 D5:.5 D5:1 F5:1 D5:1 | E5:3 r:1
          | A5:1.5 G5:.5 F5:1 A5:1 | G5:1 E5:1 C5:1 E5:1 | D5:1 F#5:1 A5:1 C6:1 | B5:2 G5:2'''
    N = 'D.DU.UDU'
    s.strum(I, 'D.D.D.DU', .55); s.drums(4, .6, wood='6...4...6...4.4.')
    s.bar = 2; s.bass(I[2:], '1...5...', .6); s.drums(2, .7, **SHK)
    s.bar = 4
    s.strum(A1, N, .56); s.lead('oca', a1, .72, pan=-.08); s.drums(8, .75, **SHK); s.bass(A1, '1...5...', .64); s.drums(8, .6, wood='6...4...6...4.4.')
    s.lead('glock', 'r:4 | r:2 G5:.5 E5:.5 C5:1 | r:4 | r:2.5 G5:.5 E5:.5 G5:.5 | r:4 | r:4 | r:4 | r:2.5 B5:.5 A5:.5 G5:.5', .38, pan=.3)
    s.pick(A1, ['. . . . . . . .'], .5)
    s.bar = 12
    s.strum(A2, N, .58); s.lead('oca', a2, .76, pan=-.08); s.drums(8, .85, **SHK); s.bass(A2, ['1...5.5.', '1...5..>'], .68); s.drums(8, .8, **CAJ)
    s.pick(A2, ['B . 3 . b . 2 .', 'B . 2 . b 3 1 .'], .46, pan=-.35)
    s.lead('glock', 'r:4 | r:2 G5:.5 E5:.5 C5:1 | r:4 | r:4 | r:4 | r:4 | r:1.5 G5:.5 A5:.5 G5:.5 E5:1 | D5:.5 E5:.5 G5:1 r:2', .38, pan=.3)
    s.bar = 20
    s.strum(M, N, .6); s.lead('oca', m, .8, pan=-.08); s.drums(8, .95, **SHK16); s.bass(M, ['1..15.5.', '1..15..>'], .7); s.drums(8, .92, **CAJ2); s.drums(8, .55, clap='....8.......8...')
    s.pick(M, ['B . 3 . b . 2 .', 'B . 2 . b 3 1 .'], .46, pan=-.35)
    s.lead('harp', 'C5:3 r:1 | C5:2 E5:2 | B4:3 r:1 | C5:3 r:1 | C5:3 r:1 | C5:2 G4:2 | A4:2 C5:2 | B4:3 r:1', .5, pan=.32, soft=True)
    s.bar = 28
    s.strum(A2, N, .6); s.lead('oca', a2, .8, pan=-.12, harm='oca', chart=A2, hv=.46); s.drums(8, .95, **SHK16); s.bass(A2, ['1..15.5.', '1..15..>'], .7); s.drums(8, .95, **CAJ2); s.drums(8, .58, clap='....8.......8...')
    s.pick(A2, ['B . 3 . b . 2 .', 'B . 2 . b 3 1 .'], .46, pan=-.35)
    s.lead('glock', 'r:4 | r:2 G5:.5 E5:.5 C5:1 | r:4 | r:4 | r:4 | r:4 | r:1.5 G5:.5 A5:.5 G5:.5 E5:1 | D5:.5 E5:.5 G5:1 r:2', .38, pan=.3)
    s.bar = 36
    T = 'F G7 C C'.split()
    s.strum(T[:2], N, .58); s.lead('oca', 'A5:1 A5:.5 G5:.5 F5:1 A5:1 | G5:.5 F5:.5 D5:1 B4:1 D5:1 | C5:1 E5:.5 G5:.5 C6:2', .78, pan=-.1); s.drums(2, .9, **SHK16); s.drums(2, .9, **CAJ2); s.bass(T[:2], '1..15.5.', .66)
    s.bar = 38
    s.strum(['C'], 'D.......', .6); s.bass(['C'], '1.......', .6); s.drums(1, .8, c2='8...............', tsh='6...............')
    s.bar = 39
    s.strum(['C'], 'U.......', .5); s.lead('glock', 'E5:.5 G5:.5 C6:3', .36, pan=.3)
    return s, dict(ir=band.room(.6, .6, .012, 4), wet=.16, air=5.,
                   lv=dict(oca=-19.5, ocah=-27, uke=-22.5, gtr=-28, bass=-25, glock=-31, harp=-30, caj=-26, shk=-35, clap=-33, wood=-35, tmb=-34),
                   eq=dict(uke=[('hp', 200), ('pk', 480, 1.1, 3), ('pk', 3200, 1, 1.5)], gtr=[('hp', 110)], oca=[('hp', 300), ('pk', 2800, 1.2, -1.5)], harp=[('hs', 5000, .7, -4)], shk=[('hp', 1500)]))


def sea(B):
    """Open water on a bright day: marimba and ukulele over bongos, the harmonica sings the middle part."""
    s = Song(B, 'sea', 118, .5, key=0)
    s.open(41)
    I = 'D G A7 D'.split()
    A = 'D G A7 D D G A7 D'.split()
    M = 'G D A7 D G D E7 A7'.split()
    a1 = '''A5:1.5 F#5:1.5 A5:1 | B5:1.5 G5:1.5 B5:1 | A5:.5 G5:.5 E5:1 C#5:1 E5:1 | F#5:1.5 D5:1 r:1.5
          | A5:1.5 F#5:1.5 A5:1 | B5:1.5 D6:1.5 B5:1 | A5:.5 B5:.5 A5:.5 G5:.5 E5:1 C#5:1 | D5:2 r:2'''
    a2 = '''A5:.5 A5:1 F#5:1.5 A5:1 | B5:.5 B5:1 G5:1.5 B5:1 | A5:.5 G5:.5 E5:1 C#5:1 E5:1 | F#5:1.5 D5:1 A5:.5 D6:1
          | A5:.5 A5:1 F#5:1.5 A5:1 | B5:.5 B5:1 D6:1.5 B5:1 | A5:.5 B5:.5 A5:.5 G5:.5 E5:1 C#5:1 | D5:2 r:2'''
    m = '''B4:2 D5:1 G5:1 | F#5:3 r:1 | E5:2 C#5:1 E5:1 | D5:3 r:1
          | B4:2 D5:1 B5:1 | A5:2 F#5:2 | G#5:1 F#5:.5 E5:.5 G#5:1 B5:1 | A5:3 r:1'''
    N = 'D.DU.UDU'
    BG = dict(bhi=['7..4..6...4.6.4.', '7..4..6...4.6.66'], blo=['......7.......6.', '......7.....6...'], bhm='..3...........3.')
    s.strum(I, N, .55); s.drums(4, .8, **BG); s.drums(4, .7, **SHK16)
    s.bar = 2; s.bass(I[2:], '1..5..8.', .62)
    s.bar = 4
    s.strum(A, N, .56); s.lead('mar', a1, .8, pan=-.1, harm='mar', chart=A, hv=.7); s.drums(8, .85, **BG); s.drums(8, .8, **SHK16); s.bass(A, '1..5..8.', .66)
    s.bar = 12
    s.strum(A, N, .58); s.lead('mar', a2, .84, pan=-.1, harm='mar', chart=A, hv=.7); s.drums(8, .92, **BG); s.drums(8, .88, **SHK16); s.bass(A, ['1..5..8.', '1..5..5>'], .7)
    s.drums(8, .8, c2='8.....6.8.......', c1='....5.......6...')
    s.lead('glock', 'r:4 | r:4 | r:4 | r:2.5 F#5:.5 A5:.5 D6:.5 | r:4 | r:4 | r:4 | r:2 D6:.5 A5:.5 F#5:1', .4, pan=.32)
    s.bar = 20
    s.strum(M, N, .56); s.lead('harp', m, .78, pan=.05); s.drums(8, .92, **BG); s.drums(8, .9, **SHK16); s.bass(M, ['1..5..8.', '1..5..5>'], .7)
    s.drums(8, .8, c2='8.....6.8.......', c1='....5.......6...'); s.drums(8, .5, clap='....8.......8...')
    s.arp('mar', M, ['0..3..4.', '4..3..2.'], .5, 59, -.25, 'mar2')
    s.lead('oca', 'r:4 | r:2 A5:.5 B5:.5 A5:1 | r:4 | r:1.5 F#5:.5 A5:.5 B5:.5 A5:1 | r:4 | r:4 | r:4 | r:1 E5:.5 G5:.5 A5:.5 B5:.5 C#6:1', .5, pan=.3)
    s.bar = 28
    s.strum(A, N, .6); s.lead('mar', a2, .86, pan=-.1, harm='mar', chart=A, hv=.7); s.drums(8, .96, **BG); s.drums(8, .92, **SHK16); s.bass(A, ['1..5..8.', '1..5..5>'], .72)
    s.drums(8, .9, c2='8.....6.8.......', c1='....5.......6...'); s.drums(8, .55, clap='....8.......8...')
    s.lead('oca', 'F#5:2 A5:2 | G5:2 D5:2 | E5:2 G5:2 | F#5:3 r:1 | F#5:2 A5:2 | G5:2 B5:2 | A5:2 G5:2 | F#5:3 r:1', .46, pan=.3)
    s.bar = 36
    T = 'G A7 D D'.split()
    s.strum(T[:2], N, .58); s.lead('mar', 'B5:.5 B5:1 G5:1.5 B5:1 | C#6:.5 B5:.5 A5:1 G5:1 E5:1 | D5:1 F#5:.5 A5:.5 D6:2', .84, pan=-.1, harm='mar', chart=T, hv=.7); s.drums(2, .9, **BG); s.drums(2, .9, **SHK16); s.bass(T[:2], '1..5..8.', .68)
    s.bar = 38
    s.strum(['D'], 'D.......', .6); s.bass(['D'], '1.......', .62); s.drums(1, .9, c2='8...............', tsh='6...............', bhi='7...............'); s.lead('glock', 'r:1 F#5:.5 A5:.5 D6:2', .36, pan=.32)
    return s, dict(ir=band.room(.7, .65, .012, 6), wet=.16, air=3.,
                   lv=dict(mar=-20, marh=-26, mar2=-29, uke=-23, harp=-21, oca=-27.5, bass=-24.5, glock=-31.5, bng=-27.5, caj=-28, shk=-35.5, clap=-34, tmb=-35),
                   eq=dict(uke=[('hp', 200), ('pk', 480, 1.1, 3), ('pk', 3200, 1, 1.5)], harp=[('hp', 200), ('pk', 3000, .9, -2.5), ('hs', 7000, .7, -3)], shk=[('hp', 1500)], mar=[('hp', 200)], marh=[('hp', 200)]))


def dusk(B):
    """Heading home under a warm sky: easy fingerpicking, soft harmonica, vibraphone; content rather than wistful."""
    s = Song(B, 'dusk', 88, .56)
    s.open(37)
    I = 'G Cadd9'.split()
    A1 = 'G Cadd9 G/B C G Em7 Am7 D7'.split()
    A2 = 'G Cadd9 G/B C G/D D7 G G'.split()
    M = 'C D Bm7 Em7 C G/B Am7 D7'.split()
    a1 = '''D5:1.5 B4:.5 D5:1 G5:1 | E5:3 r:1 | D5:1.5 B4:.5 G4:1 B4:1 | C5:1 E5:1 G5:2
          | D5:1.5 B4:.5 D5:1 G5:1 | B5:1.5 G5:.5 E5:2 | C5:1 E5:1 G5:1 E5:1 | D5:1 F#5:1 A5:2'''
    a2 = '''D5:1.5 B4:.5 D5:1 G5:1 | E5:3 r:1 | D5:1.5 B4:.5 G4:1 B4:1 | C5:1 E5:1 G5:2
          | B5:1 A5:.5 G5:.5 D5:1 G5:1 | F#5:1 E5:.5 D5:.5 A4:1 C5:1 | B4:3 r:1 | r:4'''
    m = '''G5:1.5 E5:.5 G5:1 C6:1 | A5:2 F#5:1 D5:1 | F#5:1.5 D5:.5 F#5:1 A5:1 | G5:3 r:1
          | G5:1.5 E5:.5 C5:1 E5:1 | D5:1.5 B4:.5 D5:1 G5:1 | E5:1 G5:1 C6:1 A5:1 | A5:2.5 r:1.5'''
    P = ['B 3 2 3 b 3 1 2', 'B 3 2 1 b 2 3 2']
    S = dict(shd='4...4...4...4...', shu='..3...3...3...3.')
    s.pick(I, P, .55)
    s.bar = 2
    s.pick(A1, P, .55); s.lead('harp', a1, .66, pan=.04, send=.4); s.bass(A1, '1...5...', .58); s.drums(8, .65, **S)
    s.lead('vib', 'r:4 | r:1 G4:.5 C5:.5 E5:2 | r:4 | r:4 | r:4 | r:4 | r:4 | r:4', .36, pan=-.3, send=.4)
    s.bar = 10
    s.pick(A2, P, .58); s.lead('harp', a2, .7, pan=.04, send=.4); s.bass(A2, ['1...5.5.', '1...5..>'], .62); s.drums(8, .75, **S); s.drums(8, .6, c2='7.......6..3....', c1='....3.......4...')
    s.strum(A2, '..d...d.', .3, True, 'uke', .4) if all(c in U for c in A2) else None
    s.lead('vib', 'r:4 | r:1 G4:.5 C5:.5 E5:2 | r:4 | r:4 | r:4 | r:4 | r:1 D5:.5 G5:.5 B5:1 G5:1 | A5:.5 G5:.5 D5:1 r:2', .38, pan=-.3, send=.4)
    s.bar = 18
    s.pick(M, P, .57); s.lead('oca', m, .7, pan=.08, send=.36); s.bass(M, ['1..15.5.', '1...5..>'], .64); s.drums(8, .85, **S); s.drums(8, .7, c2='7.......6..3....', c1='....4.......5...')
    s.lead('harp', 'E4:3 r:1 | F#4:3 r:1 | D4:3 r:1 | G4:2 E4:2 | E4:3 r:1 | D4:3 r:1 | E4:2 G4:2 | F#4:3 r:1', .5, pan=-.25, soft=True, bus='harp2', send=.4)
    s.bar = 26
    s.pick(A2, P, .6); s.lead('harp', a2, .74, pan=.06, send=.4, harm='harp', chart=A2, hv=.46); s.bass(A2, ['1..15.5.', '1...5..>'], .64); s.drums(8, .85, **S); s.drums(8, .72, c2='7.......6..3....', c1='....4.......5...')
    s.lead('glock', 'r:4 | r:2 G5:.5 E5:.5 C5:1 | r:4 | r:4 | r:4 | r:4 | r:1 D5:.5 G5:.5 B5:1 G5:1 | r:4', .32, pan=.32)
    s.bar = 34
    s.pick(['Cadd9'], P, .54); s.lead('harp', 'E5:1.5 D5:.5 E5:1 G5:1 | D5:4', .66, pan=.04, send=.4, harm='harp', chart='Cadd9 G'.split(), hv=.45); s.bass(['Cadd9'], '1...5...', .55)
    s.bar = 35
    s.roll(0, 'G', .5, gap=.07, hold=5.5); s.lead('vib', 'r:1 B4:.5 D5:.5 G5:2', .4, pan=-.3, send=.4); s.bass(['G'], '1.......', .5)
    return s, dict(ir=band.room(1.1, .5, .016, 8), wet=.2,
                   lv=dict(harp=-20, harph=-27.5, harp2=-29.5, oca=-20.5, gtr=-21.5, bass=-25, vib=-28.5, glock=-32, shk=-37, caj=-28.5),
                   eq=dict(gtr=[('hp', 85), ('pk', 2400, 1, 1.5)], harp=[('hp', 200), ('pk', 3000, .9, -2.5), ('hs', 6500, .7, -4)], harph=[('hs', 4500, .7, -4)], harp2=[('hs', 4000, .7, -4)], shk=[('hp', 1800)]))


TITLE = dict(village='湖月新村', home='阿公的客廳', hall='水底的窗', lake='去釣魚', sea='大海大海', dusk='晚霞回航')


def main():
    src, out, *want = sys.argv[1:]
    B = band.load(src)
    os.makedirs(out, exist_ok=True)
    for n in want or list(TITLE):
        s, mx = globals()[n](B)
        x, rep, pk = s.m.out(mx['ir'], mx['lv'], mx['eq'], mx['wet'], air=mx.get('air', 0.))
        e = np.abs(x).max(1)
        k = len(x) - np.argmax(e[::-1] > .0016)
        x = x[:min(len(x), k + int(.2 * SR))]
        band.save(x, os.path.join(out, n + '.mp3'), title=TITLE[n])
        np.save(os.path.join('/tmp', 'tune_' + n + '.npy'), x.astype('float16'))
        print(n, '%.1fs' % (len(x) / SR), 'LUFS %.1f' % band.lufs(x), 'peak %.1f' % pk, rep, flush=True)


if __name__ == '__main__':
    main()
