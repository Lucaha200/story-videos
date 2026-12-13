"""Voice, timeline and mix for a shortcast-style short.

usage: python3 -I scripts/make_sc.py story.json MODEL.onnx VOICES.bin
writes: public/mix.wav, src/timeline.json, src/audio.json
Every part is spoken by Kokoro (narrator = story.voice, "voice": "b" parts = story.voice_b).
Word times: each part is split into clauses at punctuation; the clause breaks are matched to the
longest pauses in the audio, and the words inside a clause share its time by their letters.
"""
import json, os, re, sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

story_path, model, voices = sys.argv[1], sys.argv[2], sys.argv[3]
root = os.path.dirname(os.path.abspath(story_path))
story = json.load(open(story_path))
k = Kokoro(model, voices)
SR = 24000
PACE = story.get("pace", 1.1)
INTRO, GAP, TAIL = 0.25, story.get("gap", 0.18), 1.2


def trim(a, thr=0.01):
    idx = np.where(np.abs(a) > thr)[0]
    if len(idx) == 0:
        return a
    return a[max(0, idx[0] - int(0.02 * SR)): idx[-1] + int(0.05 * SR)]


def pauses(a):
    """silent stretches inside a clip: list of (start, end) seconds, longest first"""
    win = int(0.01 * SR)
    n = len(a) // win
    rms = np.sqrt(np.mean(a[: n * win].reshape(n, win) ** 2, axis=1))
    thr = max(0.004, np.percentile(rms, 90) * 0.06)
    quiet = rms < thr
    out, i = [], 0
    while i < n:
        if quiet[i]:
            j = i
            while j < n and quiet[j]:
                j += 1
            if j - i >= 6 and i > 5 and j < n - 5:
                out.append((i * 0.01, j * 0.01))
            i = j
        else:
            i += 1
    return sorted(out, key=lambda p: p[0] - p[1])


def weights(ws):
    return [max(0.18, len(re.sub(r"\W", "", w)) * 0.06) + 0.05 for w in ws]


parts, clips, t = [], [], INTRO
for p in story["parts"]:
    v = story.get("voice_b", "bm_george") if p.get("voice") == "b" else story.get("voice", "am_liam")
    a, _ = k.create(p["text"], voice=v, speed=min(1.5, PACE * p.get("speed", 1.0)), lang="en-us")
    a = trim(np.asarray(a, dtype=np.float64))
    if parts:
        t += p.get("gap", GAP)
    dur = len(a) / SR
    ws = p["text"].split()
    # clauses
    groups, cur = [], []
    for w in ws:
        cur.append(w)
        if w[-1] in ",.!?;:":
            groups.append(cur); cur = []
    if cur:
        groups.append(cur)
    need = len(groups) - 1
    ps_ = sorted(pauses(a)[:need]) if need else []
    if len(ps_) == need:
        bounds = [0.0] + [x for pr in ps_ for x in pr] + [dur]
        spans = [(bounds[2 * i], bounds[2 * i + 1]) for i in range(len(groups))]
    else:
        tot = [sum(weights(g)) for g in groups]
        acc, spans = 0.0, []
        for g in tot:
            spans.append((acc / sum(tot) * dur, (acc + g) / sum(tot) * dur)); acc += g
    words = []
    for g, (s0, s1) in zip(groups, spans):
        wt = weights(g); tw = sum(wt); s = s0
        for w, d in zip(g, wt):
            d2 = d / tw * (s1 - s0)
            words.append({"w": re.sub(r"[^a-z0-9']", "", w.lower()), "t": w.strip('"'), "s": round(t + s, 3), "e": round(t + s + d2 * 0.92, 3)})
            s += d2
    parts.append({"n": p["n"], "start": round(t, 3), "dur": round(dur, 3), "words": words, "voice": p.get("voice", "a")})
    clips.append((t, a))
    t += dur

end = round(t + TAIL, 3)
n = int(end * SR)
tt = np.arange(n) / SR
voice = np.zeros(n)
for st, a in clips:
    i0 = int(st * SR); voice[i0:i0 + len(a)] += a[: n - i0]

# ---- music: soft plucked loop, minor until the twist part, then major ----
music = np.zeros(n)
def note(f, start, length, amp):
    a0 = int(start * SR); b0 = min(n, a0 + int(length * SR))
    if b0 <= a0: return
    x = np.arange(b0 - a0) / SR
    env = np.exp(-x * 2.2) * np.minimum(1, x * 60)
    music[a0:b0] += amp * env * (np.sin(2 * np.pi * f * x) + 0.35 * np.sin(4 * np.pi * f * x) + 0.1 * np.sin(6 * np.pi * f * x))
m = lambda kk: 440 * 2 ** ((kk - 69) / 12)
light = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]]
dark = [[57, 60, 64, 69], [53, 57, 60, 65], [50, 53, 57, 62], [52, 56, 59, 64]]
tp = story.get("twist_part")
turn = next((q["start"] for q in parts if q["n"] == tp), 1e9) - 0.15
last = parts[-1]["start"] - 0.1
beat, x, i = 0.21, 0.0, 0
while x < end - 1.0:
    ch = (light if x >= last else dark if x >= turn else light)[(i // 16) % 4]
    pat = [0, 2, 1, 3, 2, 1, 3, 2]
    note(m(ch[pat[i % 8]] + 12), x, 0.6, 0.07)
    if i % 8 == 0: note(m(ch[0] - 12), x, 1.8, 0.13)
    if i % 4 == 2: # tiny hat
        L = int(0.04 * SR); s_ = np.random.default_rng(i).normal(0, 1, L) * np.exp(-np.arange(L) / SR * 90)
        a0 = int(x * SR); music[a0:a0 + L] += s_[: max(0, min(L, n - a0))] * 0.03
    i += 1; x += beat

rng = np.random.default_rng(3)
def put(st, sig):
    a0 = int(st * SR); b0 = min(n, a0 + len(sig))
    if 0 <= a0 < n: music[a0:b0] += sig[: b0 - a0]
def cue(pn, w):
    q = next(q for q in parts if q["n"] == pn)
    return next(x["s"] for x in q["words"] if x["w"] == w)
for q in parts[1:]:   # whoosh on each new part = new shot
    L = int(0.3 * SR); s_ = np.convolve(rng.normal(0, 1, L), np.ones(40) / 40, "same")
    put(q["start"] - 0.12, s_ * np.sin(np.linspace(0, np.pi, L)) * 0.2)
for e in story.get("sfx", []):
    st = cue(e["part"], e["word"]); ty = e["type"]
    if ty == "boom":
        L = int(1.2 * SR); x2 = np.arange(L) / SR; f = 55 + 60 * np.exp(-x2 * 9)
        sig = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x2 * 3.2) + rng.normal(0, 1, L) * np.exp(-x2 * 30) * 0.3
        put(st, np.tanh(sig * 2.2) * 0.5)
    elif ty == "scratch":
        L = int(0.45 * SR); x2 = np.arange(L) / SR
        n_ = np.convolve(rng.normal(0, 1, L), np.ones(6) / 6, "same")
        put(st, n_ * (0.5 + 0.5 * np.sin(2 * np.pi * (6 + 20 * x2) * x2)) * np.exp(-x2 * 2) * 0.4)
    elif ty == "splash":
        L = int(0.9 * SR); s_ = rng.normal(0, 1, L) * np.exp(-np.arange(L) / SR * 4)
        put(st, np.convolve(s_, np.ones(8) / 8, "same") * 0.55)
    elif ty == "ding":
        L = int(1.0 * SR); x2 = np.arange(L) / SR
        put(st, (np.sin(2 * np.pi * 1318 * x2) + 0.4 * np.sin(2 * np.pi * 2637 * x2)) * np.exp(-x2 * 5) * 0.18)
    elif ty == "pop":
        L = int(0.12 * SR); x2 = np.arange(L) / SR
        put(st, np.sin(2 * np.pi * (900 - 4000 * x2) * x2) * np.exp(-x2 * 40) * 0.35)
    elif ty == "boing":
        L = int(0.6 * SR); x2 = np.arange(L) / SR
        f = 180 + 220 * np.sin(2 * np.pi * 9 * x2) * np.exp(-x2 * 4) + 120 * x2
        put(st, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x2 * 4) * 0.28)
    elif ty == "whoosh":
        L = int(0.6 * SR); s_ = np.convolve(rng.normal(0, 1, L), np.ones(30) / 30, "same")
        put(st - 0.2, s_ * np.sin(np.linspace(0, np.pi, L)) * 0.45)
    elif ty == "sting":
        L = int(1.6 * SR); x2 = np.arange(L) / SR
        sig = sum(np.sin(2 * np.pi * m(q_) * x2) for q_ in (48, 55, 60, 64, 67)) / 5
        put(st, np.tanh(sig * 3) * np.exp(-x2 * 2.2) * 0.4)

mix = voice + music * 0.6
mix *= np.clip((end - tt) / 0.8, 0, 1)
mix /= np.max(np.abs(mix)) * 1.08
os.makedirs(os.path.join(root, "public"), exist_ok=True)
sf.write(os.path.join(root, "public", "mix.wav"), mix.astype(np.float32), SR, subtype="PCM_16")
json.dump({"fps": 30, "end": end, "estimated": False, "parts": parts}, open(os.path.join(root, "src", "timeline.json"), "w"))
json.dump({"voice": False, "mix": True}, open(os.path.join(root, "src", "audio.json"), "w"))
print("end", end)
for q in parts:
    print(q["n"], q["start"], q["dur"], " ".join(f"{w['w']}@{w['s']}" for w in q["words"]))
