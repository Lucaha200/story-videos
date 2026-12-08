"""Build narration + music + sfx for a story.

usage: python3 -I scripts/make_audio.py story.json models/kokoro.onnx models/voices.bin
writes: public/audio.wav and src/timing.json
sfx types: splash, ticks (count), sparkle, whoosh, thud, bell, rain (dur, level)
"""
import json, sys, os
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

story_path, model, voices = sys.argv[1], sys.argv[2], sys.argv[3]
root = os.path.dirname(os.path.abspath(story_path))
story = json.load(open(story_path))
k = Kokoro(model, voices)
voice = story.get("voice", "am_michael")

clips, timing, t = [], [], 0.0
sr = 24000
for i, line in enumerate(story["lines"]):
    s, sr = k.create(line["text"], voice=voice, speed=line.get("speed", 1.0), lang="en-us")
    t += line.get("gap", 0.4)
    timing.append({"text": line["text"], "start": round(t, 3), "dur": round(len(s) / sr, 3)})
    clips.append(s * line.get("volume", 1.0))
    t += len(s) / sr
total = round(t + 2.0, 2)

n = int(total * sr)
tt = np.arange(n) / sr
voice_track = np.zeros(n)
for c, l in zip(clips, timing):
    a = int(l["start"] * sr)
    voice_track[a:a + len(c)] += c[: n - a]

music = np.zeros(n)
def note(f, start, length, amp):
    a = int(start * sr); b = min(n, a + int(length * sr))
    if b <= a: return
    x = np.arange(b - a) / sr
    env = np.exp(-x * 2.0) * np.minimum(1, x * 50)
    music[a:b] += amp * env * (np.sin(2 * np.pi * f * x) + 0.3 * np.sin(4 * np.pi * f * x))

m = lambda kk: 440 * 2 ** ((kk - 69) / 12)
minor = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 52, 55, 60], [55, 59, 62, 67]]
major = [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]]
tw = story.get("twist_line")
twist = timing[tw]["start"] - 0.2 if tw is not None else 1e9
hush = [(timing[i]["start"] - 0.3, timing[i]["start"] + timing[i]["dur"] + 0.2) for i, l in enumerate(story["lines"]) if l.get("hush_music")]
beat, x, i = 0.42, 0.0, 0
while x < total - 1.2:
    ch = (major if x >= twist else minor)[(i // 8) % 4]
    p = [0, 2, 1, 3, 2, 1, 2, 1][i % 8]
    h = 0.35 if any(a < x < b for a, b in hush) else 1
    note(m(ch[p] + 12), x, 1.4, 0.10 * h)
    if i % 8 == 0: note(m(ch[0] - 12), x, 3.4, 0.14 * h)
    i += 1; x += beat
note(m(72), total - 1.6, 1.6, 0.12); note(m(60), total - 1.6, 1.6, 0.12)

rng = np.random.default_rng(3)
def put(start, sig):
    a = int(start * sr); b = min(n, a + len(sig))
    if 0 <= a < n: music[a:b] += sig[: b - a]
def ev_time(e):
    l = timing[e["line"]]
    return l["start"] + e.get("offset", l["dur"] * e.get("frac", 0))
for e in story.get("sfx", []):
    st = ev_time(e)
    if e["type"] == "splash":
        L = int(0.9 * sr); s = rng.normal(0, 1, L) * np.exp(-np.arange(L) / sr * 4)
        put(st, np.convolve(s, np.ones(8) / 8, "same") * 0.6)
    elif e["type"] == "thud":
        L = int(0.35 * sr); x2 = np.arange(L) / sr
        put(st, np.sin(2 * np.pi * 70 * x2) * np.exp(-x2 * 14) * 0.7)
    elif e["type"] == "whoosh":
        L = int(0.6 * sr); s = rng.normal(0, 1, L); s = np.convolve(s, np.ones(30) / 30, "same")
        put(st, s * np.sin(np.linspace(0, np.pi, L)) * 0.5)
    elif e["type"] == "bell":
        L = int(1.5 * sr); x2 = np.arange(L) / sr
        put(st, (np.sin(2 * np.pi * 880 * x2) + 0.5 * np.sin(2 * np.pi * 1320 * x2)) * np.exp(-x2 * 3) * 0.15)
    elif e["type"] == "ticks":
        l = timing[e["line"]]
        for kk in range(e.get("count", 4)):
            L = int(0.05 * sr); x2 = np.arange(L) / sr
            put(l["start"] + l["dur"] * (kk + 0.8) / e.get("count", 4), np.sin(2 * np.pi * 1800 * x2) * np.exp(-x2 * 60) * 0.22)
    elif e["type"] == "rain":
        L = int(e.get("dur", 4) * sr); s = rng.normal(0, 1, L); s = np.convolve(s, np.ones(4) / 4, "same")
        env = np.minimum(1, np.arange(L) / (0.6 * sr)) * np.minimum(1, (L - np.arange(L)) / (0.8 * sr))
        put(st, s * env * e.get("level", 0.12))
    elif e["type"] == "sparkle":
        for kk, f in enumerate([1568, 2093, 2637, 3136]):
            L = int(0.6 * sr); x2 = np.arange(L) / sr
            put(st + kk * 0.07, np.sin(2 * np.pi * f * x2) * np.exp(-x2 * 6) * 0.08)

mix = voice_track + music * 0.55
mix *= np.clip((total - tt) / 1.0, 0, 1)
mix /= np.max(np.abs(mix)) * 1.08
os.makedirs(os.path.join(root, "public"), exist_ok=True)
sf.write(os.path.join(root, "public", "audio.wav"), mix.astype(np.float32), sr, subtype="PCM_16")
events = {f"sfx{j}": round(ev_time(e), 3) for j, e in enumerate(story.get("sfx", [])) if "line" in e}
json.dump({"lines": timing, "total": total, "events": events, "emphasis": story.get("emphasis", [])},
          open(os.path.join(root, "src", "timing.json"), "w"), indent=1)
print("total", total)
for j, l in enumerate(timing): print(j, l["start"], l["dur"], l["text"])
