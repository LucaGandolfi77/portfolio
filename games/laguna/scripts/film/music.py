"""Music and sounds of the introduction, all computed here: python3 scripts/film/music.py out.wav
The same lagoon mode as the game (D dorian), plucked strings, a small accordion, glass, water."""
import sys, wave
import numpy as np
SR, T = 44100, 39.0
N = int(SR * T); L, R, SEND = np.zeros(N), np.zeros(N), np.zeros(N); rng = np.random.default_rng(7)
f = lambda m: 440 * 2 ** ((m - 69) / 12)

def put(x, t, vol=1, pan=0.0, send=0.35):
    i = int(t * SR); x = x[:max(0, N - i)] * vol; a = (pan + 1) * np.pi / 4
    L[i:i + len(x)] += x * np.cos(a); R[i:i + len(x)] += x * np.sin(a); SEND[i:i + len(x)] += x * send

def lowpass(x, fc):
    X = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / (1 + (q / fc) ** 4), len(x))
def band(x, lo, hi):
    X = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR) + 1e-6; return np.fft.irfft(X / (1 + (q / hi) ** 4) / (1 + (lo / q) ** 4), len(x))

def pluck(m, dur=2.4, bright=0.5):
    """A soft nylon string: partials that die sooner the higher they are."""
    t = np.arange(int(dur * SR)) / SR; y = np.zeros_like(t); p = f(m)
    for k in range(1, 9): y += np.sin(2 * np.pi * p * k * (1 + 0.00012 * k * k) * t + k) * (bright ** (k - 1)) / k ** 0.6 * np.exp(-t * (1.5 + 1.1 * k))
    y *= np.minimum(1, t / 0.004); th = np.arange(int(0.012 * SR)); y[:len(th)] += rng.normal(0, 0.06, len(th)) * np.exp(-th / 120); return y * np.minimum(1, (dur - t) / 0.2)
def reed(m, dur, att=0.25):
    t = np.arange(int(dur * SR)) / SR; p = f(m); y = np.zeros_like(t)
    for d in (-3.5, 3.5):
        q = p * 2 ** (d / 1200)
        for k in range(1, 8): y += np.sin(2 * np.pi * q * k * t + k * d) / k ** 1.5
    return y * 0.4 * np.minimum(1, t / att) * np.minimum(1, (dur - t) / 0.5) * (1 + 0.04 * np.sin(2 * np.pi * 5 * t))
def glass(m, dur=3):
    t = np.arange(int(dur * SR)) / SR; p = f(m); return (np.sin(2 * np.pi * p * t) * np.exp(-t * 1.6) + 0.3 * np.sin(2 * np.pi * p * 2.76 * t) * np.exp(-t * 4) + 0.1 * np.sin(2 * np.pi * p * 5.4 * t) * np.exp(-t * 9)) * np.minimum(1, t / 0.003)
def bell(m, dur=5.5):
    t = np.arange(int(dur * SR)) / SR; p = f(m); y = 0
    for r, a, d in ((0.5, .5, .7), (1, 1, .8), (1.19, .35, 1.2), (2.01, .5, 1.6), (2.42, .3, 2.2), (3.02, .2, 3)): y = y + a * np.sin(2 * np.pi * p * r * t) * np.exp(-t * d)
    return y * np.minimum(1, t / 0.004)

# --- water, wind, gulls, wood
base = rng.normal(0, 1, N); tt = np.arange(N) / SR
wash = band(base, 180, 900) ; wash /= wash.std(); swell = 0.6 + 0.4 * np.sin(2 * np.pi * tt / 5.2 - 1)
gain = np.interp(tt, [0, 1.2, 5.2, 6, 9, 14, 15, 18, 23.4, 25.6, 27.4, 30.4, 32, 37, 39], [0, .055, .055, .014, .014, .02, .045, .05, .035, .045, .085, .06, .03, .03, 0])
L += wash * swell * gain; R += np.roll(wash, 900) * swell * gain
rush = band(np.roll(base, 5000), 500, 2600); rush /= rush.std(); g2 = np.interp(tt, [0, 25.6, 27, 29.4, 31.4, 39], [0, 0, .034, .028, 0, 0]); L += rush * g2; R += np.roll(rush, 1500) * g2
for t0, pan in ((1.5, -.5), (2.1, -.4), (4.0, .5), (18.6, .6), (19.3, .5), (28.6, -.6)):
    n = int(.42 * SR); u = np.arange(n) / n; ph = 2 * np.pi * np.cumsum(1500 - 620 * u + 160 * np.sin(u * 9)) / SR; put((np.sin(ph) + .3 * np.sin(2 * ph)) * np.sin(np.pi * u) ** 1.5, t0, .012, pan, 1.2)
def creak(t0, dur, lo, hi, vol):
    n = int(dur * SR); u = np.arange(n) / n; rate = np.cumsum(14 + 26 * np.sin(np.pi * u) + rng.normal(0, 2, n)) / SR; y = np.exp(-(rate % 1) * 9) * rng.normal(0, 1, n); put(band(y, lo, hi) * np.sin(np.pi * u) ** .5, t0, vol, .1, .4)
creak(6.6, 1.1, 260, 900, .10); creak(23.9, 1.9, 240, 1100, .20)
for i in range(6): put(lowpass(rng.normal(0, 1, 2600), 900) * np.exp(-np.arange(2600) / 380), 24.0 + i * .29 - i * i * .006, .30, .1, .5)
for t0 in (18.3, 20.0, 21.7): # the oar
    n = int(.8 * SR); u = np.arange(n) / n; put(band(rng.normal(0, 1, n), 300, 1500) * np.sin(np.pi * u) ** 2, t0, .075, -.3, .4)

# --- the tune: 3/4, one beat = .62 s, starts with the boat
B = .62
put(bell(62), .7, .05, 0, .9); put(bell(62), 3.2, .035, 0, .9)
for m, t0 in ((50, 1.0), (57, 1.8), (62, 2.6), (64, 3.4), (65, 4.2)): put(pluck(m, 3.4), t0, .11, -.2 + (m - 57) * .02)
put(reed(50, 3.6, 1.2), 5.6, .028, 0, .8); put(reed(57, 3.4, 1.4), 5.8, .02, .2, .8)
for m, k in ((69, 0), (67, 1), (65, 2), (64, 3), (62, 4.5), (60, 6), (62, 7)): put(pluck(m, 2.6), 9.5 + k * .62, .10, .15); put(pluck(m - 12, 2.2), 9.5 + k * .62, .035, -.2)
for m, t0 in ((74, 14.7), (77, 15.4), (76, 16.1), (69, 16.9)): put(glass(m), t0, .055, .3, .9)
put(reed(53, 3.4, 1), 14.4, .018, -.2, .8); put(reed(60, 3.2, 1.2), 14.6, .014, .2, .8)
CH = [(50, 57, 65), (48, 55, 64), (46, 53, 62), (45, 52, 61)]
def bars(t0, seq, tune, v=1, accordion=0.0, glassy=False, beat=B):
    for i, c in enumerate(seq):
        for b, m in enumerate((c[0], c[1], c[2])): put(pluck(m, 2.2), t0 + (i * 3 + b) * beat + rng.uniform(-.008, .008), .105 * v * (1.15 if b == 0 else .8), -.25 + .2 * b)
        if accordion:
            for m in c: put(reed(m + 12, 3 * beat + .35, .2), t0 + i * 3 * beat, accordion, .25, .6)
    for m, b in tune:
        put(pluck(m, 2.6, .55), t0 + b * beat, .15 * v, .12); 
        if glassy: put(glass(m + 12, 2.4), t0 + b * beat, .028, .35, .9)
bars(17.7, CH[:3], [(69, 0), (74, 1), (72, 2), (71, 3), (67, 4), (69, 5), (65, 6), (67, 7), (69, 8)])
for m, t0 in ((45, 23.5), (52, 23.5), (57, 23.8)): put(reed(m, 2.5, .9), t0, .026, 0, .7)
# the water moves
for i, m in enumerate((50, 57, 62, 65, 69, 74, 77, 81)): put(pluck(m, 3, .55), 25.75 + i * .14, .12, -.4 + i * .1); put(glass(m + 12), 25.8 + i * .14, .018, .4 - i * .1, 1)
bars(26.9, [(46, 58, 65), (48, 60, 67)], [(74, 0), (77, 1.5), (76, 2), (74, 3), (72, 4), (76, 5)], 1.05, .013, True, .66)
# evening: the same tune, everybody playing, ending in the major
bars(31.1, [(50, 62, 65), (55, 62, 67), (57, 61, 67)], [(69, 0), (74, 1), (76, 2), (77, 3), (76, 4), (74, 5), (73, 6), (76, 7), (73, 8)], 1, .015, True, .55)
for i, m in enumerate((38, 50, 57, 62, 66, 69, 74, 78)): put(pluck(m, 4, .5), 36.05 + i * .07, .13, -.35 + i * .1)
for m in (62, 66, 69): put(reed(m, 2.9, .3), 36.05, .015, .1, .8)
put(bell(62), 36.1, .075, 0, .9); put(glass(86), 36.7, .03, .3, 1)

# --- a small wooden room, then level
ir = rng.normal(0, 1, int(1.9 * SR)) * np.exp(-np.arange(int(1.9 * SR)) / SR * 3.6); ir = lowpass(ir, 3600); ir[:300] = 0; ir /= np.sqrt((ir ** 2).sum()); ir2 = np.roll(ir, 700); n2 = N + len(ir); S = np.fft.rfft(SEND, n2)
L += np.fft.irfft(S * np.fft.rfft(ir, n2), n2)[:N] * .55; R += np.fft.irfft(S * np.fft.rfft(ir2, n2), n2)[:N] * .55
out = np.stack([L, R], 1); out *= np.interp(tt, [0, .4, 37.4, 39], [0, 1, 1, 0])[:, None]; out = np.tanh(out / np.abs(out).max() * 1.35) * .80
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
