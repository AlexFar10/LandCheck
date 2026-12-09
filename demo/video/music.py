"""Soundtrack for the Land Check brag video: 96 BPM, D major, 60 s, with effects on the beat grid."""

import sys
import wave

import numpy as np

SR = 48_000
BPM = 96
BEAT = 60 / BPM  # 0.625 s
BAR = 4 * BEAT  # 2.5 s
DUR = 60.0
N = int(SR * DUR)
rng = np.random.default_rng(7)


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def env(n, a, d, s, r, hold):
    """ADSR envelope in samples. hold is the time at sustain level, in seconds."""
    a, d, r = int(a * SR), int(d * SR), int(r * SR)
    h = max(int(hold * SR) - a - d, 0)
    return np.concatenate([
        np.linspace(0, 1, a, endpoint=False),
        np.linspace(1, s, d, endpoint=False),
        np.full(h, s),
        np.linspace(s, 0, r),
    ])[:n] if n else None


def add(buf, start, sig, pan=0.0, gain=1.0):
    i = int(start * SR)
    if i >= len(buf):
        return
    sig = sig[: len(buf) - i] * gain
    left, right = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[i : i + len(sig), 0] += sig * left
    buf[i : i + len(sig), 1] += sig * right


def lowpass(x, cutoff):
    # One-pole low-pass, run twice for a gentler slope.
    a = np.exp(-2 * np.pi * cutoff / SR)
    for _ in range(2):
        y = np.empty_like(x)
        acc = 0.0
        for k in range(len(x)):
            acc = (1 - a) * x[k] + a * acc
            y[k] = acc
        x = y
    return x


def lowpass_fast(x, cutoff):
    # FFT brick-wall with a soft edge: fast enough for long buffers.
    f = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(len(x), 1 / SR)
    f *= 1 / (1 + (freqs / cutoff) ** 4)
    return np.fft.irfft(f, len(x))


def bandpass_fast(x, lo, hi):
    f = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(len(x), 1 / SR)
    f *= (1 / (1 + (lo / np.maximum(freqs, 1)) ** 4)) * (1 / (1 + (freqs / hi) ** 4))
    return np.fft.irfft(f, len(x))


# Chords: D, Bm, G, A (one per bar), voiced around D4.
CHORDS = [
    (50, [62, 66, 69, 73]),  # D: D4 F#4 A4 C#5 (Dmaj7 colour)
    (47, [62, 66, 69, 71]),  # Bm7: D4 F#4 A4 B4
    (43, [62, 67, 71, 74]),  # Gmaj: D4 G4 B4 D5
    (45, [61, 64, 69, 73]),  # A: C#4 E4 A4 C#5
]

music = np.zeros((N, 2))
bars = int(DUR / BAR)


def pad_note(freq, length):
    t = np.arange(int(length * SR)) / SR
    sig = np.zeros_like(t)
    for detune, g in ((-0.12, 0.5), (0.0, 1.0), (0.12, 0.5)):
        f = freq * 2 ** (detune / 12)
        for h, hg in ((1, 1.0), (2, 0.35), (3, 0.15), (4, 0.06)):
            sig += g * hg * np.sin(2 * np.pi * f * h * t + rng.uniform(0, 6.28))
    e = env(len(t), 0.6, 0.4, 0.8, 0.9, length - 0.9)
    return sig * e[: len(t)] / 3


def pluck(freq, length=0.6):
    t = np.arange(int(length * SR)) / SR
    sig = np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(4 * np.pi * freq * t) + 0.1 * np.sin(6 * np.pi * freq * t)
    return sig * np.exp(-t * 7) * np.minimum(t / 0.004, 1)


def ep(freq, length=1.0):
    # Soft electric-piano stab.
    t = np.arange(int(length * SR)) / SR
    mod = 0.8 * np.exp(-t * 6) * np.sin(2 * np.pi * freq * 2 * t)
    sig = np.sin(2 * np.pi * freq * t + mod)
    return sig * np.exp(-t * 3.2) * np.minimum(t / 0.005, 1)


def kick():
    t = np.arange(int(0.45 * SR)) / SR
    f = 48 + 70 * np.exp(-t * 28)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 7.5)


def hat():
    n = int(0.06 * SR)
    noise = bandpass_fast(rng.standard_normal(n * 4), 7000, 14000)[:n]
    return noise / np.max(np.abs(noise)) * np.exp(-np.arange(n) / SR * 70)


def snare():
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    noise = bandpass_fast(rng.standard_normal(n * 2), 1500, 7000)[:n]
    noise /= np.max(np.abs(noise))
    tone = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30)
    return (0.7 * noise * np.exp(-t * 18) + 0.4 * tone)


def bass(freq, length):
    t = np.arange(int(length * SR)) / SR
    sig = np.sin(2 * np.pi * freq * t) + 0.25 * np.sin(4 * np.pi * freq * t)
    return sig * env(len(t), 0.01, 0.1, 0.7, 0.08, length - 0.08)[: len(t)]


K, H, S = kick(), hat(), snare()
for b in range(bars):
    t0 = b * BAR
    root, notes = CHORDS[b % 4]
    last = b >= bars - 2
    # Pad, all the way through; the last bar rings out.
    length = BAR + (1.5 if b == bars - 1 else 0.25)
    for n in notes:
        add(music, t0, pad_note(midi(n), length), pan=rng.uniform(-0.4, 0.4), gain=0.10)
    # Arpeggio on eighths, softer in the intro.
    arp = notes + [notes[1] + 12, notes[2] + 12, notes[1] + 12, notes[0] + 12]
    for i in range(8):
        add(music, t0 + i * BEAT / 2, pluck(midi(arp[i % len(arp)] + 12)), pan=0.35 if i % 2 else -0.35, gain=0.06 if b < 2 else 0.075)
    if b >= 2 and not last:
        # Electric piano on beat 1 and the "and" of 3.
        for when in (0, 2.5 * BEAT):
            for n in notes:
                add(music, t0 + when, ep(midi(n)), gain=0.045)
        # Bass on eighths with a gentle pattern.
        for i, (step, ln) in enumerate(((0, 0.75), (1.5, 0.5), (2, 0.75), (3.5, 0.45))):
            add(music, t0 + step * BEAT, bass(midi(root), ln * BEAT * 2), gain=0.20)
        add(music, t0, K, gain=0.55)
        add(music, t0 + 2 * BEAT, K, gain=0.5)
    if b >= 4 and not last:
        for i in range(8):
            add(music, t0 + i * BEAT / 2, H, pan=0.25, gain=0.035 if i % 2 else 0.05)
        add(music, t0 + BEAT, S, gain=0.16)
        add(music, t0 + 3 * BEAT, S, gain=0.16)

# Effects, on the beat grid and in key.
sfx = np.zeros((N, 2))


def blip():
    t = np.arange(int(0.18 * SR)) / SR
    sig = np.sin(2 * np.pi * midi(86) * t) * np.exp(-t * 35) + 0.5 * np.sin(2 * np.pi * midi(81) * t) * np.exp(-t * 25)
    tick = bandpass_fast(rng.standard_normal(len(t) * 2), 2000, 9000)[: len(t)] * np.exp(-t * 120)
    return sig + 0.4 * tick / np.max(np.abs(tick))


def whoosh(length=0.9):
    n = int(length * SR)
    noise = bandpass_fast(rng.standard_normal(n), 400, 5000)
    noise /= np.max(np.abs(noise))
    shape = np.sin(np.linspace(0, np.pi, n)) ** 2
    return noise * shape


def tick():
    n = int(0.03 * SR)
    noise = bandpass_fast(rng.standard_normal(n * 4), 3000, 10000)[:n]
    return noise / np.max(np.abs(noise)) * np.exp(-np.arange(n) / SR * 150)


CLICKS = [11.25, 18.75, 23.75, 28.75, 33.125, 45.0, 48.125]
for c in CLICKS:
    add(sfx, c, blip(), gain=0.16)
for cut in (5.0, 10.0, 17.5, 27.5, 32.5, 37.5, 42.5, 55.0):
    add(sfx, cut - 0.75, whoosh(0.9), pan=0.0, gain=0.05)
typing = np.arange(42.8, 44.6, BEAT / 4)[:16]
for i, t in enumerate(typing):
    add(sfx, t, tick(), pan=-0.2 if i % 2 else 0.2, gain=0.05)
add(sfx, 48.75, whoosh(1.0), gain=0.06)

mix = music + sfx
# Fade in the first 40 ms and out over the last 1.6 s.
fade = np.ones(N)
fade[: int(0.04 * SR)] = np.linspace(0, 1, int(0.04 * SR))
fade[-int(1.6 * SR):] = np.linspace(1, 0, int(1.6 * SR)) ** 1.5
mix *= fade[:, None]
# Gentle bus compression, then peak to -1 dBFS.
mix = np.tanh(mix * 1.4) / 1.4
mix /= np.max(np.abs(mix)) / 10 ** (-1 / 20)

out = sys.argv[1]
with wave.open(out, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
print("wrote", out, f"{len(mix) / SR:.2f} s")
