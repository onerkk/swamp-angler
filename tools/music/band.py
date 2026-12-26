"""A small band that plays from recorded notes (CC0): Versilian Community Sample
Library and the FreePats Spanish classical guitar. The scores are in tunes.py."""
import glob, os, re, subprocess, zlib
import numpy as np
import soundfile as sf
from scipy import signal
from scipy.ndimage import map_coordinates

SR = 44100
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def midi(name):
    m = re.fullmatch(r'([A-G])(#|b)?(-?\d)', name)
    return NOTE[m[1]] + (1 if m[2] == '#' else -1 if m[2] == 'b' else 0) + 12 * (int(m[3]) + 1)


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def pitch(x, near):
    """Fundamental in midi, searched within +-1.6 octaves of `near` (names differ by an octave between makers)."""
    a = x[int(.09 * SR):int(.09 * SR) + 32768]
    if len(a) < 8192:
        a = x[:32768]
    a = a * np.hanning(len(a))
    n = 1 << 18
    s = np.abs(np.fft.rfft(a, n))
    f = np.arange(len(s)) * SR / n
    best, bm = -1, near
    for m in np.arange(near - 19, near + 19, .04):
        h = hz(m) * np.arange(1, 9)
        h = h[h < SR / 2.2]
        i = np.round(h * n / SR).astype(int)
        w = .84 ** np.arange(len(i))
        v = (np.log1p(s[i] * 60 / (s.max() + 1e-9)) * w).sum()
        half = np.round(hz(m) * (np.arange(1, 6) - .5) * n / SR).astype(int)
        half = half[half < len(s)]
        v -= .55 * (np.log1p(s[half] * 60 / (s.max() + 1e-9)) * .84 ** np.arange(len(half))).sum()
        if v > best:
            best, bm = v, m
    return bm


def read(path):
    x, sr = sf.read(path, dtype='float32', always_2d=True)
    if x.shape[1] == 1:
        x = np.repeat(x, 2, 1)
    x = x[:, :2]
    if sr != SR:
        g = np.gcd(sr, SR)
        x = signal.resample_poly(x, SR // g, sr // g, axis=0).astype('float32')
    e = np.abs(x).max(1)
    k = np.argmax(e > e.max() * .02)
    x = x[max(0, k - int(.0015 * SR)):]
    n = min(len(x), int(.0015 * SR))
    x[:n] *= np.linspace(0, 1, n)[:, None]
    return x


def db(v):
    return 10 ** (v / 20)


def shape(x, kind, f, q=.707, g=0):
    """One biquad (RBJ cookbook)."""
    w = 2 * np.pi * f / SR
    c, s = np.cos(w), np.sin(w)
    al = s / 2 / q
    A = 10 ** (g / 40)
    if kind == 'lp':
        b = [(1 - c) / 2, 1 - c, (1 - c) / 2]; a = [1 + al, -2 * c, 1 - al]
    elif kind == 'hp':
        b = [(1 + c) / 2, -1 - c, (1 + c) / 2]; a = [1 + al, -2 * c, 1 - al]
    elif kind == 'pk':
        b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]
    else:
        r = 2 * np.sqrt(A) * al
        k = 1 if kind == 'ls' else -1
        b = [A * ((A + 1) - k * (A - 1) * c + r), k * 2 * A * ((A - 1) - k * (A + 1) * c), A * ((A + 1) - k * (A - 1) * c - r)]
        a = [(A + 1) + k * (A - 1) * c + r, -k * 2 * ((A - 1) + k * (A + 1) * c), (A + 1) + k * (A - 1) * c - r]
    return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0).astype('float32')


def bar_pitch(x, near):
    """Struck bars have inharmonic overtones: the strongest low partial close to the named note, in any octave."""
    a = x[int(.03 * SR):int(.03 * SR) + 32768]
    n = 1 << 18
    s = np.abs(np.fft.rfft(a * np.hanning(len(a)), n))
    f = np.arange(len(s)) * SR / n
    m = 69 + 12 * np.log2(np.maximum(f, 1) / 440)
    d = np.abs((m - near + 6) % 12 - 6)
    ok = (d < .6) & (np.abs(m - near) < 25)
    i = np.argmax(np.where(ok, s / np.maximum(f, 30) ** .5, 0))
    return m[i]


def prompt(x, speak):
    """Skip the slow start of a reed or a breath so that every note speaks within `speak` seconds of the beat."""
    y = np.abs(x).max(1)
    w = int(.006 * SR)
    e = np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'same'))[:int(.6 * SR)]
    k = np.argmax(e > np.percentile(e, 97) * .30) - int(speak * SR)
    if k > 0:
        x = x[k:].copy()
        n = int(min(speak, .010) * SR)
        x[:n] *= (.5 - .5 * np.cos(np.linspace(0, np.pi, n)))[:, None]
    return x


class Notes:
    """Pitched instrument: nearest recorded note, retuned."""

    def __init__(self, files, level=.2, tune=pitch, octave=0, speak=.006):
        self.s = {}
        for key, path in files:
            x = read(path)
            name = re.search(r'(?:^|[_/])([A-G]#?-?\d)(?=[_.])', path)[1]
            m = midi(name) + 12 * octave
            if tune:
                p = tune(x.mean(1), m)
                m = p if abs((p - m + 6) % 12 - 6) < .8 else m
            x = prompt(x, speak)
            r = np.sqrt((x[:int(.35 * SR)] ** 2).mean()) + 1e-9
            self.s.setdefault(key, []).append((m, x * (level / r)))
        for k in self.s:
            self.s[k].sort(key=lambda t: t[0])
        self.memo = {}

    def range(self):
        return {k: (round(v[0][0], 1), round(v[-1][0], 1), len(v)) for k, v in self.s.items()}

    def pick(self, key, m, skip=0):
        L = sorted(self.s[key], key=lambda t: abs(t[0] - m) + (.5 if t[0] < m else 0))
        return L[min(skip, len(L) - 1)]

    def tone(self, key, m, skip=0, bend=None, length=None):
        """Recorded note at pitch m; bend = function(seconds array) -> semitones."""
        k = (key, round(m, 2), skip, length if bend is None else None)
        if bend is None and k in self.memo:
            return self.memo[k]
        base, x = self.pick(key, m, skip)
        n = int((length or 9) * SR)
        r = 2 ** ((m - base) / 12)
        t = np.arange(n) / SR
        rate = np.full(n, r) if bend is None else r * 2 ** (bend(t) / 12)
        pos = np.cumsum(rate) - rate[0]
        pos = pos[pos < len(x) - 2]
        if abs(r - 1) < 1e-4 and bend is None:
            y = x[:len(pos)].copy()
        else:
            y = np.stack([map_coordinates(x[:, c], [pos], order=3, mode='nearest') for c in (0, 1)], 1).astype('float32')
        if bend is None:
            self.memo[k] = y
        return y


class Kit:
    """Unpitched hits, several takes each."""

    def __init__(self, groups, level=.3):
        self.g = {}
        for name, paths in groups.items():
            self.g[name] = []
            for p in paths:
                x = read(p)
                self.g[name].append(x * (level / (np.abs(x).max() + 1e-9)))
        self.n = {k: 0 for k in self.g}

    def hit(self, name):
        L = self.g[name]
        self.n[name] += 1
        return L[(self.n[name] * 7 + self.n[name] // len(L)) % len(L)]


def load(root):
    V = os.path.join(root, 'vcsl')
    f = lambda p: sorted(glob.glob(os.path.join(V, p), recursive=True))
    H = 'Aerophones/Free Aerophones/Harmonica-Hohner-Special20-C/'
    B = {}
    B['harp'] = Notes([(k, p) for k in ('Vib', 'Normal', 'Soft') for p in f(H + f'Sustains/{k}/*.wav')], .16, speak=0.022)
    B['harpoff'] = Notes([('rel', p) for p in f(H + 'Releases/Normal/*.wav')], .16, False)
    B['gtr'] = Notes([('n', p) for p in sorted(glob.glob(os.path.join(root, 'gtr/samples/*.flac')))], .2)
    R = 'Aerophones/Edge-blown Aerophones/'
    B['rec'] = Notes([('sus', p) for p in f(R + 'Baroque Soprano Recorder/Sustain/*.wav')] + [('stac', p) for p in f(R + 'Baroque Soprano Recorder/Staccato/*.wav')], .16, speak=0.011)
    B['alto'] = Notes([('sus', p) for p in f(R + 'Baroque Alto Recorder/SusVib/*.wav')] + [('stac', p) for p in f(R + 'Baroque Alto Recorder/Staccato/*.wav')], .16, speak=0.011)
    B['oca'] = Notes([('sus', p) for p in f(R + 'Ocarina, Typical/Sustains/SusVib/*.wav')] + [('stac', p) for p in f(R + 'Ocarina, Typical/Sustains/Sus/*.wav')], .16, speak=0.011)
    I = 'Idiophones/Struck Idiophones/'
    B['mar'] = Notes([(k, p) for k in ('soft', 'med', 'loud') for p in f(I + f'Marimba/*_{k}_01.wav')], .16, bar_pitch)
    B['vib'] = Notes([('soft', p) for p in f(I + 'Vibraphone/Soft Mallets/*_v2_*.wav')] + [('hard', p) for p in f(I + 'Vibraphone/Hard Mallets/*_v2_*.wav')], .16, bar_pitch)
    B['glock'] = Notes([('soft', p) for p in f(I + 'Glockenspiel/glock_soft_*.wav')] + [('med', p) for p in f(I + 'Glockenspiel/glock_medium_*.wav')], .14, bar_pitch)
    B['kal'] = Notes([('n', p) for p in f('Idiophones/Plucked Idiophones/Kalimba, Tanzania/*.wav')], .16, bar_pitch)
    B['lyre'] = Notes([('n', p) for p in f('Chordophones/Composite Chordophones/Folk Harp/*_v2_*.wav')], .16)
    g = lambda pat: f(pat)
    B['kit'] = Kit({
        'c1': g(I + 'Cajon/Cajon_hit1_f_*.wav') + g(I + 'Cajon/Cajon_hit1_mp_*.wav'),
        'c2': g(I + 'Cajon/Cajon_hit2_f_*.wav') + g(I + 'Cajon/Cajon_hit2_mp_*.wav'),
        'c3': g(I + 'Cajon/Cajon_hit3_f_*.wav') + g(I + 'Cajon/Cajon_hit3_mp_*.wav'),
        'shd': g(I + 'Shaker, Small/Mid_ShakerHighFaster_Down*.wav') + g(I + 'Shaker, Small/Mid_ShakerLowFaster_Down*.wav'),
        'shu': g(I + 'Shaker, Small/Mid_ShakerHighFaster_Up*.wav') + g(I + 'Shaker, Small/Mid_ShakerLowFaster_Up*.wav'),
        'clap': g(I + 'Claps/Clap_rr*.wav'),
        'snap': g(I + 'Claps/SoloClap_vl1.wav') + g(I + 'Claps/SoloClap_vl2.wav'),
        'tamb': g(I + 'Tambourine 1/Tamb1_Hit*.wav'),
        'tsh': g(I + 'Tambourine 1/Tamb1_Shake*.wav'),
        'wood': g(I + 'Woodblock/wood_click_mp.wav') + g(I + 'Woodblock/wood_click2_mp.wav'),
        'bhi': g('Membranophones/Struck Membranophones/Bongos/BongoH_Hit1_v2*.wav'),
        'bhm': g('Membranophones/Struck Membranophones/Bongos/BongoH_HitMuted1_v2*.wav'),
        'blo': g('Membranophones/Struck Membranophones/Bongos/BongoL_Hit1_v2*.wav'),
        'fd': g('Membranophones/Struck Membranophones/Frame Drum/*.wav')[:4],
    })
    return B


def room(seconds, bright=.5, pre=.012, seed=3):
    """Stereo impulse response of a small room: a few early echoes, then a diffuse tail that dulls as it fades."""
    r = np.random.default_rng(seed)
    n = int(seconds * 1.25 * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2), 'float32')
    for lo, hi, k in ((60, 400, 1.1), (400, 1600, 1.), (1600, 5000, .55 + .4 * bright), (5000, 12000, .25 + .4 * bright)):
        w = r.standard_normal((n, 2))
        so = signal.butter(2, [lo, hi], 'band', fs=SR, output='sos')
        out += (signal.sosfilt(so, w, axis=0) * np.exp(-6.9 * t / (seconds * k))[:, None]).astype('float32')
    out *= np.clip((t - pre) / .02, 0, 1)[:, None]
    out /= np.sqrt((out ** 2).sum(0)).mean()
    out *= .8
    for i in range(9):
        k = int((.006 + .045 * r.random()) * SR)
        a = .32 * (1 - i / 12) * r.choice([-1, 1])
        p = r.random()
        out[k, 0] += a * np.sqrt(p); out[k, 1] += a * np.sqrt(1 - p)
    return out


class Mix:
    def __init__(self, seconds):
        self.n = int(seconds * SR)
        self.bus = {}

    def add(self, name, t, x, gain=1., pan=0., send=.2, cut=None, fade=.02):
        """cut: seconds after t where the note is damped."""
        k = int(t * SR)
        if cut is not None:
            m = int(cut * SR); f = int(fade * SR)
            if m + f < len(x):
                x = x[:m + f].copy()
                x[m:] *= (.5 + .5 * np.cos(np.linspace(0, np.pi, f)))[:, None]
        if k < 0:
            x = x[-k:]; k = 0
        x = x[:max(0, self.n - k)]
        if not len(x):
            return
        b = self.bus.setdefault(name, [np.zeros((self.n, 2), 'float32'), pan, send])
        b[0][k:k + len(x)] += x * gain

    def out(self, ir, levels, eq, wet=.2, target=-19., air=0.):
        dry = np.zeros((self.n, 2), 'float32')
        snd = np.zeros((self.n, 2), 'float32')
        rep = {}
        for name, (x, pan, send) in self.bus.items():
            for e in eq.get(name, []):
                x = shape(x, *e)
            l = lufs(x)
            g = db(levels[name] - l)
            rep[name] = round(l, 1)
            a = (pan + 1) * np.pi / 4
            y = np.stack([x[:, 0] * np.cos(a) * 1.414, x[:, 1] * np.sin(a) * 1.414], 1) * g
            dry += y
            snd += y * send
        rev = np.stack([signal.fftconvolve(snd[:, c], ir[:, c])[:self.n] for c in (0, 1)], 1)
        x = dry + shape(rev, 'hp', 180) * wet * 5
        x = shape(x, 'hp', 38)
        if air:
            x = shape(x, 'hs', 3400, .7, air)
        x = squeeze(x)
        x *= db(target - lufs(x))
        pk = np.abs(signal.resample_poly(x, 4, 1, axis=0)).max()
        lim = db(-1.6)
        if pk > lim:
            x = limit(x, lim)
        return x, rep, 20 * np.log10(pk)


def lufs(x):
    """Integrated loudness, ITU-R BS.1770-4 gating."""
    y = signal.lfilter([1.5308412300503478, -2.6509799951547297, 1.169079079921587], [1, -1.6636551132560204, .7125954280732254], x, axis=0)
    y = signal.lfilter([1, -2, 1], [1, -1.9891696736297957, .9891990357870394], y, axis=0)
    w = int(.4 * SR); h = w // 4
    c = np.concatenate([[0], np.cumsum((y ** 2).sum(1))])
    p = (c[w::h][:max(1, (len(y) - w) // h)] - c[:-w:h][:max(1, (len(y) - w) // h)]) / w
    p = p[p > 10 ** ((-70 + .691) / 10)]
    if not len(p):
        return -70.
    q = p[p > p.mean() * .1]
    return -.691 + 10 * np.log10(q.mean())


def squeeze(x, thr=-20, ratio=1.8, att=.02, rel=.22):
    """Gentle bus compressor on the summed level."""
    e = signal.sosfilt(signal.butter(1, 60, 'low', fs=SR, output='sos'), (x ** 2).sum(1))
    lv = 10 * np.log10(np.maximum(e, 1e-9))[::64]
    g = np.minimum(0, (thr - lv) * (1 - 1 / ratio))
    a, r = np.exp(-64 / SR / att), np.exp(-64 / SR / rel)
    o = np.empty_like(g); s = 0.
    for i, v in enumerate(g):
        k = a if v < s else r
        s = k * s + (1 - k) * v
        o[i] = s
    return (x * db(np.interp(np.arange(len(x)), np.arange(len(o)) * 64, o))[:, None]).astype('float32')


def limit(x, lim):
    a = np.abs(x).max(1)
    w = int(.004 * SR)
    pk = signal.windows.boxcar(2 * w + 1)
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    m = maximum_filter1d(a, 2 * w + 1)
    g = np.minimum(1, lim * .97 / np.maximum(m, 1e-9))
    return (x * uniform_filter1d(g, 2 * w + 1)[:, None]).astype('float32')


def save(x, path, rate='112k', title='', fade=2.2):
    n = int(fade * SR)
    x = x.copy()
    x[-n:] *= (np.cos(np.linspace(0, np.pi / 2, n)) ** 2)[:, None]
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', rate,
                        '-metadata', f'title={title}', path], input=np.clip(x, -1, 1).astype('<f4').tobytes())
    assert p.returncode == 0


def seed(*a):
    return np.random.default_rng(zlib.crc32(repr(a).encode()))
