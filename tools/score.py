# A small original score for the film, made from nothing: python3 tools/score.py out.wav seconds [bpm]. Needs numpy.
import sys, wave, numpy as np
out, secs, bpm = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]) if len(sys.argv) > 3 else 100
SR, rng = 48000, np.random.default_rng(4); n = int(secs * SR); L, R, wet = np.zeros(n + SR * 4), np.zeros(n + SR * 4), np.zeros(n + SR * 4); beat = 60 / bpm; bars = int(np.ceil(secs / beat / 4))
def put(t, x, g=1, pan=0, send=0):
    i = int(t * SR); m = min(len(x), len(L) - i)
    if m <= 0 or i < 0: return
    L[i:i+m] += x[:m] * g * np.cos((pan + 1) * np.pi / 4) * 1.41; R[i:i+m] += x[:m] * g * np.sin((pan + 1) * np.pi / 4) * 1.41; wet[i:i+m] += x[:m] * g * send
T = lambda d: np.arange(int(d * SR)) / SR
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def kick(): t = T(.42); return np.sin(2*np.pi*(46*t + 14*(1-np.exp(-t*34)))) * np.exp(-t*8.5) * np.minimum(1, t*900)
def lowpass(x, c):  # one-pole twice, c may move
    c = np.broadcast_to(c, x.shape); a = 1 - np.exp(-2*np.pi*c/SR); y = np.empty_like(x); s = s2 = 0.0
    for i in range(len(x)): s += a[i]*(x[i]-s); s2 += a[i]*(s-s2); y[i] = s2
    return y
def noise(d): return rng.standard_normal(int(d * SR))
def hat(o=False): t = T(.22 if o else .06); x = noise(.22 if o else .06); return np.diff(np.diff(x, prepend=0), prepend=0) * np.exp(-t * (16 if o else 75)) * .16
def clap(): t = T(.25); x = np.diff(noise(.25), prepend=0); e = sum(np.where(t > d, np.exp(-(t-d)*k), 0) for d, k in ((0, 160), (.011, 160), (.023, 24))); return x * e * .3
def bass(m, d):
    t = T(d); f = hz(m); x = sum(np.sin(2*np.pi*f*k*t) / k for k in range(1, 9)); return lowpass(x, 130 + 700*np.exp(-t*9)) * np.minimum(1, t*300) * np.minimum(1, (d-t)*60)
def pad(ns, d):
    t = T(d); x = sum(np.sin(2*np.pi*hz(m)*(1+q)*t + rng.random()*6) + .35*np.sin(4*np.pi*hz(m)*(1-q)*t) for m in ns for q in (-.0024, 0, .0027)); return x / len(ns) / 4 * np.minimum(1, t/.5) * np.minimum(1, (d-t)/.5)
def pluck(m): t = T(1.1); f = hz(m); return (np.sin(2*np.pi*f*t + 1.6*np.exp(-t*9)*np.sin(2*np.pi*f*2.005*t)) + .3*np.sin(4*np.pi*f*t)*np.exp(-t*7)) * np.exp(-t*4.6) * np.minimum(1, t*500)
CH = [([57, 60, 64, 71], 33), ([53, 60, 64, 69], 29), ([48, 55, 64, 67], 36), ([55, 59, 62, 69], 31)]; ARP = [0, 2, 1, 3, 2, 3, 1, 2]
K, H, HO, C, BS, PL = kick(), hat(), hat(True), clap(), {}, {}; sc = np.ones(n + SR * 4); padL = np.zeros(n + SR * 4)
for b in range(bars):
    t0 = b * 4 * beat; ch, root = CH[(b // 2) % 4]; last = b >= bars - 1; build = b < 2; brk = bars > 12 and b in (bars // 2 - 1,)
    x = pad([m + 12 for m in ch[1:]] + [ch[0]], 4 * beat + .5); i = int(t0 * SR); m = min(len(x), len(padL) - i); padL[i:i+m] += x[:m] * .5
    for q in range(4):
        t = t0 + q * beat
        if not last and not brk and (b >= 1 or q == 0): put(t, K, .95); j = int(t * SR); k = int(beat * SR); sc[j:j+k] = np.minimum(sc[j:j+k], .35 + .65 * np.linspace(0, 1, min(k, len(sc) - j)) ** .7)
        if q % 2 and b >= 2 and not last: put(t, C, .5, 0, .25)
        if b >= 2 and not last: put(t + beat / 2, HO if q == 3 else H, .55, .25); put(t + beat * .25, H, .22, -.3); put(t + beat * .75, H, .3, -.2)
    if b >= 1 and not last:
        for s in (0, .75, 1.5, 2.5, 3.25): d = .32; key = (root, d); BS[key] = BS[key] if key in BS else bass(root, d); put(t0 + s * beat, BS[key], .34)
    if b >= 3 or brk:
        for s in range(8):
            if last and s > 2: break
            m = ch[ARP[(s + b) % 8] % 4] + 12 + (12 if s % 5 == 4 else 0); PL[m] = PL[m] if m in PL else pluck(m); put(t0 + s * beat / 2, PL[m], .16, .5 * np.sin(s + b), .5)
L += padL * sc * .55; R += np.roll(padL, 420) * sc * .55
ir = np.exp(-T(2.2) * 2.9); ir1, ir2 = ir * rng.standard_normal(len(ir)), ir * rng.standard_normal(len(ir)); N = len(L) + len(ir); F = np.fft.rfft(wet, N)
for ch, r in ((L, ir1), (R, ir2)): ch += np.fft.irfft(F * np.fft.rfft(r, N), N)[:len(ch)] * .012
x = np.stack([L, R], 1)[:n]; fade = np.minimum(1, (n - np.arange(n)) / (SR * 1.6))[:, None]; x = np.tanh(x * fade * .9 / np.percentile(np.abs(x), 99.7)) * .84
w = wave.open(out, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes()); w.close()
