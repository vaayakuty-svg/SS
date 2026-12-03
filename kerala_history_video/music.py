# -*- coding: utf-8 -*-
"""Generate an original 10-minute ambient soundtrack (no samples, all synthesized).

Tanpura-style drone + warm pads + pentatonic (Mohanam-like) plucks + soft percussion,
with a convolution reverb. Writes out/music.wav (44.1 kHz stereo, 16-bit).
"""
import os

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, oaconvolve, sosfilt

from script import CHAPTER_SEC, CHAPTERS, INTRO_SEC, OUTRO_SEC

SR = 44100
DUR = INTRO_SEC + OUTRO_SEC + CHAPTER_SEC * len(CHAPTERS)
N = DUR * SR
BPM = 96
BEAT = 60 / BPM
BAR = BEAT * 4
rng = np.random.default_rng(7)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def add(buf, sig, t0, gain=1.0):
    i = int(t0 * SR)
    if i < 0:
        sig = sig[-i:]
        i = 0
    if i >= len(buf):
        return
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[: j - i] * gain


def intensity(t):
    """0..1 arrangement curve over the whole piece."""
    if t < INTRO_SEC:
        return 0.15 + 0.25 * t / INTRO_SEC
    if t > DUR - OUTRO_SEC:
        return 0.45 * (DUR - t) / OUTRO_SEC + 0.1
    ch = min(len(CHAPTERS) - 1, max(0, int((t - INTRO_SEC) // CHAPTER_SEC)))
    base = [0.45, 0.5, 0.65, 0.7, 0.55, 0.65, 0.5, 0.8, 0.85, 0.7, 0.6, 0.9, 0.75, 0.6][ch]
    return base


# --------------------------------------------------------------- voices
def pluck(f, dur=1.6, bright=1.0, decay=2.2):
    t = np.arange(int(dur * SR)) / SR
    s = np.zeros_like(t)
    for n in range(1, 9):
        s += (bright ** (n - 1)) / n * np.sin(2 * np.pi * f * n * t + rng.uniform(0, 6)) * np.exp(-t * decay * (0.6 + 0.35 * n))
    att = np.minimum(1, t / 0.004)
    return s * att


def tanpura(f, dur=4.0):
    t = np.arange(int(dur * SR)) / SR
    s = np.zeros_like(t)
    for n in range(1, 16):
        # jawari: upper partials swell slightly then decay slowly
        amp = (1 / n ** 0.9) * (1 + 0.6 * np.sin(np.pi * np.minimum(t / 1.5, 1)) * (n > 3))
        s += amp * np.sin(2 * np.pi * f * n * (1 + 0.0004 * n) * t)
    return s * np.exp(-t * 0.9) * np.minimum(1, t / 0.01)


def pad_chord(notes, dur):
    t = np.arange(int(dur * SR)) / SR
    s = np.zeros_like(t)
    for m in notes:
        for det in (-0.12, 0.0, 0.11):
            f = hz(m + det)
            ph = rng.uniform(0, 1)
            s += 2 * ((f * t + ph) % 1.0) - 1  # saw
    sos = butter(2, 900, "low", fs=SR, output="sos")
    s = sosfilt(sos, s)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.8
    return s * env / (len(notes) * 3)


def kick(dur=0.5):
    t = np.arange(int(dur * SR)) / SR
    f = 55 + 90 * np.exp(-t * 18)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 7)


def shaker(dur=0.12):
    n = rng.normal(0, 1, int(dur * SR))
    sos = butter(2, [5000, 11000], "band", fs=SR, output="sos")
    t = np.arange(len(n)) / SR
    return sosfilt(sos, n) * np.exp(-t * 40)


def tabla_na(f=330, dur=0.5):
    t = np.arange(int(dur * SR)) / SR
    s = np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 25)
    return s * np.exp(-t * 9)


# --------------------------------------------------------------- arrange
def main():
    L = np.zeros(N)
    R = np.zeros(N)
    dry_pl = np.zeros(N)

    # drone: tanpura cycle Pa Sa Sa Sa (C tonic)
    pattern = [hz(43), hz(48), hz(48), hz(36)]
    t, k = 0.0, 0
    while t < DUR:
        sig = tanpura(pattern[k % 4], 4.0)
        g = 0.10
        add(L, sig, t, g * (0.9 if k % 2 else 0.6))
        add(R, sig, t, g * (0.6 if k % 2 else 0.9))
        t += 1.2
        k += 1

    # pads: C - Am - F - G, two bars each
    prog = [[48, 55, 60, 64], [45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [43, 50, 55, 59, 62]]
    t, k = 0.0, 0
    while t < DUR:
        dur = BAR * 2 + 1.5
        sig = pad_chord(prog[k % 4], dur)
        g = 0.22 * (0.6 + 0.6 * intensity(t))
        add(L, sig, t - 0.75, g)
        add(R, np.roll(sig, 300), t - 0.75, g)
        t += BAR * 2
        k += 1

    # pentatonic plucks (C D E G A), random walk
    scale = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81]
    pos = 4
    step = BEAT / 2
    t = 6.0
    i = 0
    while t < DUR - 4:
        dens = intensity(t)
        if rng.random() < 0.15 + 0.45 * dens and not (i % 16 in (14, 15)):
            pos = int(np.clip(pos + rng.choice([-2, -1, -1, 1, 1, 2, 0]), 0, len(scale) - 1))
            sig = pluck(hz(scale[pos]), 1.8, bright=0.55, decay=2.0)
            vel = 0.10 + 0.05 * rng.random()
            add(dry_pl, sig, t + rng.normal(0, 0.006), vel)
        t += step
        i += 1

    # bass on chord roots + soft percussion
    perc_L = np.zeros(N)
    perc_R = np.zeros(N)
    t = INTRO_SEC - BAR
    b = 0
    while t < DUR - OUTRO_SEC + BAR * 2:
        dens = intensity(t)
        if dens >= 0.5:
            add(perc_L, kick(), t, 0.28 * dens)
            add(perc_R, kick(), t, 0.28 * dens)
            if dens >= 0.6:
                add(perc_L, kick(), t + BEAT * 2.5, 0.18 * dens)
                add(perc_R, kick(), t + BEAT * 2.5, 0.18 * dens)
            for e in range(8):
                g = (0.05 if e % 2 else 0.025) * dens
                add(perc_L if e % 4 < 2 else perc_R, shaker(), t + e * BEAT / 2, g)
            if dens >= 0.7:
                add(perc_L, tabla_na(330), t + BEAT * 1.5, 0.06)
                add(perc_R, tabla_na(392), t + BEAT * 3.5, 0.06)
        root = prog[(b // 2) % 4][0] - 12
        bass = pluck(hz(root), BAR, bright=0.25, decay=1.0)
        add(L, bass, t, 0.16 * (0.4 + dens))
        add(R, bass, t, 0.16 * (0.4 + dens))
        t += BAR
        b += 1

    # pluck echo (dotted 8th) panned
    d = int(BEAT * 0.75 * SR)
    echoL = np.zeros(N)
    echoR = np.zeros(N)
    echoL[d:] += dry_pl[:-d] * 0.35
    echoR[2 * d:] += dry_pl[:-2 * d] * 0.22
    L += dry_pl * 0.8 + echoL
    R += dry_pl * 0.8 + echoR

    # reverb
    ir_len = int(2.8 * SR)
    tt = np.arange(ir_len) / SR
    irL = rng.normal(0, 1, ir_len) * np.exp(-tt * 2.3)
    irR = rng.normal(0, 1, ir_len) * np.exp(-tt * 2.3)
    sos = butter(1, 5000, "low", fs=SR, output="sos")
    irL, irR = sosfilt(sos, irL), sosfilt(sos, irR)
    irL /= np.sqrt(np.sum(irL ** 2))
    irR /= np.sqrt(np.sum(irR ** 2))
    wetL = oaconvolve(L, irL)[:N]
    wetR = oaconvolve(R, irR)[:N]
    L = L * 0.75 + wetL * 0.45 + perc_L
    R = R * 0.75 + wetR * 0.45 + perc_R

    # master: highpass rumble, fades, soft clip, normalize
    hp = butter(2, 30, "high", fs=SR, output="sos")
    L, R = sosfilt(hp, L), sosfilt(hp, R)
    t = np.arange(N) / SR
    fade = np.minimum(1, t / 3.0) * np.minimum(1, (DUR - t) / 6.0)
    mix = np.stack([L, R], 1) * fade[:, None]
    mix = np.tanh(mix / np.max(np.abs(mix)) * 1.3)
    mix = mix / np.max(np.abs(mix)) * 0.89
    os.makedirs(OUT, exist_ok=True)
    wavfile.write(os.path.join(OUT, "music.wav"), SR, (mix * 32767).astype(np.int16))
    print("music written", DUR, "s")


if __name__ == "__main__":
    main()
