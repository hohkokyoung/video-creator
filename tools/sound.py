"""Makes our own music and sound effects from scratch, so they're free and nobody can claim them.

Writes to engine/public/sound/: beat.wav (a ~69-second background loop of 32 bars), whoosh.wav, thump.wav, pop.wav,
and for disasters: rumble.wav (deep ground shake), crash.wav (impact and debris), wind.wav (a roaring gale),
glass.wav (windows shattering).
Only makes the files that are missing. Usage: tools/.venv/bin/python tools/sound.py [--force]
"""

import sys
from pathlib import Path

import numpy as np
import soundfile as sf

SR = 44100
OUT = Path(__file__).resolve().parent.parent / "engine" / "public" / "sound"
rng = np.random.default_rng(7)


def env(n, attack, release):
    """A volume shape: rises over `attack` samples, then fades to zero by the end."""
    e = np.ones(n)
    a = min(attack, n)
    e[:a] = np.linspace(0, 1, a)
    r = min(release, n - a)
    if r > 0:
        e[-r:] *= np.linspace(1, 0, r)
    return e


def lowpass(x, cutoff):
    """Simple one-pole filter. cutoff can be a number or an array (a moving filter)."""
    cutoff = np.broadcast_to(np.asarray(cutoff, dtype=float), x.shape)
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.zeros_like(x)
    prev = 0.0
    for i in range(len(x)):
        prev = (1 - a[i]) * x[i] + a[i] * prev
        y[i] = prev
    return y


def note_hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


# ---------- drum and synth sounds ----------

def kick():
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    freq = 45 + 85 * np.exp(-t * 28)
    phase = 2 * np.pi * np.cumsum(freq) / SR
    return np.sin(phase) * np.exp(-t * 9)


def snare():
    n = int(0.2 * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n) * np.exp(-t * 22)
    tone = np.sin(2 * np.pi * 185 * t) * np.exp(-t * 30)
    return 0.45 * (noise - lowpass(noise, 1200)) + 0.35 * tone


def hat():
    n = int(0.05 * SR)
    noise = rng.standard_normal(n)
    return 0.25 * (noise - lowpass(noise, 6000)) * np.exp(-np.arange(n) / SR * 90)


def bass_note(midi, length):
    n = int(length * SR)
    t = np.arange(n) / SR
    f = note_hz(midi)
    wave = sum(np.sin(2 * np.pi * f * k * t) / k for k in range(1, 6))
    return 0.35 * wave * env(n, 200, int(0.05 * SR)) * np.exp(-t * 2.5)


def pad_chord(midis, length):
    n = int(length * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for m in midis:
        f = note_hz(m)
        out += np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 1.003 * t)
    return 0.06 * out * env(n, int(0.3 * SR), int(0.4 * SR))


def pluck(midi, length):
    n = int(length * SR)
    t = np.arange(n) / SR
    f = note_hz(midi)
    return 0.12 * (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 9)


def place(track, sound, at):
    i = int(at * SR)
    end = min(len(track), i + len(sound))
    track[i:end] += sound[: end - i]


# ---------- the files ----------

def make_beat(bars=32, bpm=112):
    # Length is a whole number of bars, so the loop has no silent gap when it repeats.
    beat = 60 / bpm
    seconds = bars * 4 * beat
    track = np.zeros(int(seconds * SR) + SR)
    # A minor, four chords, one bar each: Am  F  C  G
    chords = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [55, 60, 64]), (55, [55, 59, 62])]
    arp_steps = [0, 2, 1, 2]
    for bar in range(bars):
        root, chord = chords[bar % 4]
        t0 = bar * 4 * beat
        place(track, pad_chord([m + 12 for m in chord], 4 * beat), t0)
        for b in range(4):
            tb = t0 + b * beat
            if b in (0, 2):
                place(track, 0.9 * kick(), tb)
            if b in (1, 3):
                place(track, snare(), tb)
            for half in (0, 0.5):
                place(track, hat(), tb + half * beat)
                place(track, bass_note(root - 12, beat * 0.45), tb + half * beat)
            if bar >= 2:  # the plucked melody joins after the intro
                for q in range(2):
                    step = arp_steps[(b * 2 + q) % 4]
                    place(track, pluck(chord[step] + 24, beat * 0.5), tb + q * beat / 2)
    track = track[: int(seconds * SR)]
    # Fade the very ends so the loop doesn't click.
    fade = int(0.02 * SR)
    track[:fade] *= np.linspace(0, 1, fade)
    track[-fade:] *= np.linspace(1, 0, fade)
    return track


def make_whoosh(seconds=0.7):
    n = int(seconds * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    sweep = 300 + 5000 * np.sin(np.pi * t / seconds) ** 2
    shape = np.sin(np.pi * t / seconds) ** 2
    return lowpass(noise, sweep) * shape * 1.4


def make_thump(seconds=0.6):
    n = int(seconds * SR)
    t = np.arange(n) / SR
    low = np.sin(2 * np.pi * (40 + 60 * np.exp(-t * 20)) * t) * np.exp(-t * 7)
    noise = lowpass(rng.standard_normal(n), 900) * np.exp(-t * 25)
    return 0.9 * low + 0.6 * noise


def make_pop(seconds=0.12):
    n = int(seconds * SR)
    t = np.arange(n) / SR
    f = 700 + 900 * (t / seconds)
    return 0.5 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 35)


def highpass(x, cutoff):
    return x - lowpass(x, cutoff)


def make_rumble(seconds=2.6):
    """A deep shake of the ground: low noise swelling in, a slow wobble, a long fade."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    body = lowpass(lowpass(rng.standard_normal(n), 140), 140)
    sub = np.sin(2 * np.pi * (34 + 4 * np.sin(2 * np.pi * 1.3 * t)) * t)
    shape = np.minimum(1, t / 0.25) * np.exp(-np.maximum(0, t - 0.5) * 1.6)
    return (body * 6 + 0.5 * sub) * shape * (1 + 0.3 * np.sin(2 * np.pi * 7 * t))


def make_crash(seconds=1.6):
    """One big impact, then debris clattering down."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    hit = np.sin(2 * np.pi * (45 + 80 * np.exp(-t * 18)) * t) * np.exp(-t * 6)
    burst = lowpass(rng.standard_normal(n), 2500) * np.exp(-t * 9)
    out = 1.0 * hit + 0.9 * burst
    for k in range(26):
        at = int((0.08 + rng.random() ** 1.6 * (seconds - 0.25)) * SR)
        m = int(0.05 * SR)
        click = highpass(rng.standard_normal(m), 800 + rng.random() * 2000) * np.exp(-np.arange(m) / SR * (60 + rng.random() * 60))
        out[at:at + m] += click[: n - at] * (0.5 * np.exp(-at / SR * 1.5))
    return out


def make_wind(seconds=4.0):
    """A roaring gale: noise through a filter that opens and closes in gusts, with a low howl."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    gust = 0.6 + 0.4 * np.sin(2 * np.pi * 0.45 * t + 1) * np.sin(2 * np.pi * 0.21 * t + 0.3)
    noise = rng.standard_normal(n)
    roar = lowpass(noise, 300 + 2200 * gust)
    howl = lowpass(highpass(noise, 350 + 250 * gust), 600 + 300 * gust)
    shape = np.minimum(1, t / 0.6) * np.minimum(1, (seconds - t) / 0.8)
    return (roar * 1.2 + howl * 2.5) * gust * shape


def make_glass(seconds=1.3):
    """Windows shattering: a sharp crack, then many high tinkles falling away."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    out = highpass(rng.standard_normal(n), 3000) * np.exp(-t * 22) * 1.2
    for k in range(70):
        at = int(rng.random() ** 1.8 * (seconds - 0.15) * SR)
        m = int(0.12 * SR)
        tt = np.arange(m) / SR
        f = 2200 + rng.random() * 5500
        ping = np.sin(2 * np.pi * f * tt) * np.exp(-tt * (35 + rng.random() * 40))
        out[at:at + m] += ping[: n - at] * 0.35 * np.exp(-at / SR * 1.8)
    return out


def save(name, audio):
    peak = np.max(np.abs(audio)) or 1
    sf.write(OUT / name, (audio / peak * 0.7).astype(np.float32), SR)
    print(f"  sound: {name}")


def main():
    force = "--force" in sys.argv
    OUT.mkdir(parents=True, exist_ok=True)
    makers = {
        "beat.wav": make_beat, "whoosh.wav": make_whoosh, "thump.wav": make_thump, "pop.wav": make_pop,
        "rumble.wav": make_rumble, "crash.wav": make_crash, "wind.wav": make_wind, "glass.wav": make_glass,
    }
    for name, make in makers.items():
        if force or not (OUT / name).exists():
            save(name, make())


if __name__ == "__main__":
    main()
