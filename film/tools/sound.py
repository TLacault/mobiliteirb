"""Musique et bruitages du film, calculés avec numpy (aucun échantillon). sound.py <sortie.wav>
uv run --no-project --python 3.13 --with numpy,scipy python film/tools/sound.py film/audio/bed.wav"""
import sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve

SR, D = 48000, 32.4
N = int(SR * D)
rng = np.random.default_rng(7)
music, fx = np.zeros((N, 2)), np.zeros((N, 2))
hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def put(bus, at, sig, gain=1.0, pan=0.0):
    i = max(0, int(at * SR))
    sig = sig[: N - i]
    bus[i : i + len(sig), 0] += sig * gain * np.cos((pan + 1) * np.pi / 4)
    bus[i : i + len(sig), 1] += sig * gain * np.sin((pan + 1) * np.pi / 4)


def filt(x, f, kind):
    return sosfilt(butter(2, f, kind, fs=SR, output="sos"), x)


def tt(d):
    return np.arange(int(d * SR)) / SR


def ramp(points):  # enveloppe linéaire sur toute la durée
    return np.interp(np.arange(N) / SR, [p[0] for p in points], [p[1] for p in points])


def pad(notes, a, b, gain, bright=1.0):
    t = tt(b - a + 1.6)
    env = np.minimum(1, t / 1.1) * np.clip((b - a + 1.6 - t) / 1.6, 0, 1)
    for i, m in enumerate(notes):
        for ch, det in ((-0.6, 0.997), (0.6, 1.003), (0, 1)):
            f = hz(m) * det
            s = sum(np.sin(2 * np.pi * f * k * t + i * 1.7 + k + ch) * bright ** k / k**2 for k in range(1, 6))
            put(music, a, s * env * (1 + 0.12 * np.sin(2 * np.pi * 0.23 * t + i)), gain / len(notes), ch)


def pluck(bus, at, m, gain, pan=0.0, d=1.6, hard=1.0):
    t = tt(d)
    s = np.sin(2 * np.pi * hz(m) * t) * np.exp(-t * 4.2) + 0.32 * hard * np.sin(2 * np.pi * hz(m) * 3.01 * t) * np.exp(-t * 13)
    s += 0.12 * hard * np.sin(2 * np.pi * hz(m) * 6.2 * t) * np.exp(-t * 30)
    put(bus, at, s * np.minimum(1, t / 0.003), gain, pan)


def thump(bus, at, f0, f1, d, gain):
    t = tt(d)
    f = f1 + (f0 - f1) * np.exp(-t * 14)
    put(bus, at, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4.5 / d) * np.minimum(1, t / 0.004), gain)


def swish(bus, a, b, lo, hi, gain, peak=0.6, p0=-0.6, p1=0.6):
    t = tt(b - a)
    k = t / (b - a)
    x = rng.standard_normal(len(t))
    env = np.where(k < peak, (k / peak) ** 2, ((1 - k) / (1 - peak)) ** 1.6)
    s = filt(filt(x, lo, "high"), hi, "low") * env
    i = int(a * SR)
    pan = p0 + (p1 - p0) * k
    n = min(len(s), N - i)
    bus[i : i + n, 0] += (s * gain * np.cos((pan + 1) * np.pi / 4))[:n]
    bus[i : i + n, 1] += (s * gain * np.sin((pan + 1) * np.pi / 4))[:n]


# --- l'eau : son niveau suit la hauteur des vagues à l'image
CITIES = [(3.05, 4.72), (5.75, 7.5), (8.45, 10.33)]          # le globe tourne, puis le nombre tombe
wave = ramp([(0, .5), (1.5, .55), (3.0, .45), (3.5, .1), (4.2, .3), (4.9, .8), (5.7, .65), (6.2, .1), (7.0, .35), (7.6, .9), (8.4, .75), (8.9, .1),
             (9.8, .4), (10.4, 1), (11.4, .85), (11.9, .1), (12.6, .2), (13.6, .6), (14.4, .65), (15.0, .4), (15.02, 0), (16.6, .02), (18.4, .05),
             (19.2, .1), (20.1, .12), (20.8, .5), (22.2, .65), (22.62, .5), (23.3, .05), (24.2, .2), (26.2, .16), (27.0, .2), (27.6, .04), (28.4, .12), (32.4, 0)])
for ch in (0, 1):
    n = rng.standard_normal(N)
    low = filt(filt(n, 70, "high"), 420, "low")
    high = filt(filt(n, 1400, "high"), 6000, "low")
    lap = 0.65 + 0.35 * np.sin(2 * np.pi * 0.9 * np.arange(N) / SR + ch * 1.3) * np.sin(2 * np.pi * 0.37 * np.arange(N) / SR)
    fx[:, ch] += (low * 0.55 + high * 0.055 * wave) * wave * lap * 0.42

# --- musique : ré majeur, lente ; elle ne tombe sur la tonique qu'avec le logo
pad([50, 57, 62, 66], 0.0, 3.3, .16, .8)
pad([47, 54, 62, 66, 69], 3.4, 6.0, .17, .85)
pad([43, 50, 59, 66, 69], 6.1, 8.7, .19, .9)
pad([45, 52, 61, 64, 71], 8.8, 11.6, .22, 1.0)
pad([47, 54, 62, 66], 11.9, 15.0, .16, .8)
pad([62, 69, 74], 17.3, 19.2, .07, .5)
pad([47, 54, 62, 69], 19.0, 21.0, .14, .8)
pad([43, 50, 59, 66], 21.0, 22.7, .16, .9)
pad([45, 57, 61, 64], 22.7, 24.6, .15, .8)
pad([47, 54, 62, 66], 24.4, 26.2, .15, .8)
pad([43, 55, 59, 62, 69], 26.0, 27.6, .18, 1.0)
pad([38, 50, 57, 62, 66, 69], 27.7, 31.0, .22, .9)
BEAT = 0.30
arp = lambda a, b, notes, g, step=BEAT: [pluck(music, a + i * step, notes[(i * 3) % len(notes)] + (12 if i % 8 == 5 else 0), g * (1 if i % 4 == 0 else .62), np.sin(i * 1.9) * .6)
                                       for i in range(int((b - a) / step))]
arp(0.30, 3.1, [62, 66, 69, 74, 78], .050)
arp(3.60, 5.9, [59, 62, 66, 69, 74], .050, BEAT / 2)
arp(6.30, 8.6, [59, 62, 67, 69, 74], .056, BEAT / 2)
arp(9.00, 11.4, [61, 64, 69, 71, 76], .062, BEAT / 2)
arp(12.3, 14.9, [59, 62, 66, 69, 74], .046)
arp(19.2, 20.9, [59, 62, 66, 69, 74], .050)
arp(20.9, 22.6, [55, 62, 66, 71, 74], .058, BEAT / 2)
arp(22.8, 24.4, [61, 64, 69, 73, 76], .050)
arp(24.4, 27.4, [62, 66, 71, 74, 78], .050)

# --- moments
for i, (a, b) in enumerate(CITIES):                          # chaque ville pèse plus lourd que la précédente
    swish(fx, a, a + 1.0, 260, 3200, .11, .5, .6, -.6)
    swish(fx, a + .75, b + .5, 220, 2400, .10 + .02 * i, .75, .8, .1)
    thump(fx, b, 120, 40 - 4 * i, 1.5 + .3 * i, .34 + .13 * i)
    for m in ((47, 54), (43, 50), (45, 52))[i]:
        pluck(fx, b, m, .09 + .02 * i, d=2.0, hard=1.6)
swish(fx, 11.45, 12.45, 260, 3200, .11, .5, .6, -.6)
swish(fx, 12.45, 14.2, 220, 2400, .12, .72, -.6, .6)         # l'avion pour Rome
thump(fx, 13.55, 110, 40, 1.4, .34)                          # 203 kg
for m in (47, 54):
    pluck(fx, 13.55, m, .10, d=2.2, hard=1.6)
# le temps recule : ce qu'on vient d'entendre, à l'envers, puis plus rien
a, b, c = int(13.55 * SR), int(14.9 * SR), int(15.0 * SR)
rev = (music[a:b] + fx[a:b])[::-1] * np.linspace(.25, 1.0, b - a)[:, None] ** 1.5
music[c:int(17.2 * SR)] = 0
fx[c : c + b - a] = rev * .9
for i in range(13):                                          # le train : à peine des rails
    pluck(fx, 16.6 + i * .13, 86 if i % 2 else 81, .012 + .004 * (i % 2), -.3 + i * .06, .25)
pluck(fx, 17.4, 74, .13, -.2, 2.6, .5); pluck(fx, 17.4, 81, .06, .2, 2.6, .5)  # 4,4 kg
swish(fx, 18.6, 19.35, 300, 3800, .14, .45, -.8, 0)          # le panneau arrive
for i in range(7):
    pluck(fx, 19.12 + i * .055, [62, 64, 66, 69, 71, 74, 78][i], .035, -.5 + i * .1, .5)


def click(at):
    t = tt(.05)
    put(fx, at, filt(rng.standard_normal(len(t)), 1800, "high") * np.exp(-t * 160), .16, -.2)
    thump(fx, at, 420, 190, .09, .16)


click(20.1); swish(fx, 20.15, 22.4, 220, 2400, .13, .7, .3, .8); thump(fx, 20.2, 90, 44, .9, .24)
click(22.6)
for i, m in enumerate((69, 74, 78, 81)):
    pluck(fx, 22.64 + i * .07, m, .075, .1 * i, 2.0, .6)      # la mer se calme
swish(fx, 23.4, 24.3, 500, 5200, .13, .5, .7, -.4)            # la page
swish(fx, 26.1, 27.75, 180, 3400, .17, .8, 0, 0)             # on monte
thump(fx, 27.72, 100, 36.7, 1.8, .42)
for i, m in enumerate((62, 69, 74, 78, 86)):
    pluck(fx, 27.72 + i * .085, m, .10, -.4 + i * .2, 2.8, .7)
pluck(fx, 28.4, 90, .035, .3, 1.8, .4)                        # le point touche l'eau
for at, m in ((29.1, 74), (30.08, 78), (31.0, 81)):          # les trois gestes, de plus en plus légers
    pluck(fx, at, m, .06, 0, 2.0, .4); pluck(fx, at, m - 12, .05, 0, 2.0, .3)

# --- une seule pièce pour tout le monde
n = int(2.4 * SR)
ir = rng.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * 2.6)[:, None]
ir = np.stack([filt(filt(ir[:, c], 250, "high"), 5200, "low") for c in (0, 1)], 1)
ir /= np.sqrt((ir**2).sum(0))
dry = music + fx
wet = np.stack([fftconvolve(music[:, c] + .5 * fx[:, c], ir[:, c])[:N] for c in (0, 1)], 1)
wet *= ramp([(0, 1), (16.3, 1), (16.42, .12), (17.35, .12), (17.45, 1), (32.4, 1)])[:, None]  # vrai silence avant le train
out = (dry + .42 * wet) * ramp([(0, 0), (.08, 1), (31.3, 1), (32.35, 0), (32.4, 0)])[:, None]
out /= np.abs(out).max() / .8
assert np.isfinite(out).all()
wavfile.write(sys.argv[1], SR, (out * 32767).astype(np.int16))
print("pic par seconde", [round(float(np.abs(out[i * SR : (i + 1) * SR]).max()), 2) for i in range(32)])
