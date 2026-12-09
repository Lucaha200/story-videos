# In This Town – daily Roblox-style story shorts

Kit for making vertical (1080×1920, ~85–100 s – owner's choice 2026-12-09) "In this town…" story shorts in a Roblox-like 3D look
(Remotion + three.js), with Kokoro TTS narration, generated music/SFX and outlined captions.

**Keep the approved style exactly – the "HQ" look of `examples/streetlights-part1.Story.tsx` (owner's choice,
2026-12-09):** `TownHQ` (gable-roof houses with window frames, flower boxes and doors, fluffy trees, grass tufts,
curbed street, distant clouds + sun), `HQLights` / `DuskLights` / `DarkNight` from `src/lib/hq.tsx`, soft shadows
(`shadows="soft"`), the colour grade (`gradeStyle` on the canvas wrapper) and `Vignette2D`; R6-style characters with
round heads, glossy hair, fabric texture, belt, sneakers and accessories (`acc`: cap, headphones, backpack, glasses);
smooth animation (blend poses in with `interpolate` over ~0.25 s, `run`, `startle`, `talk`, `jump`), a punch-in zoom
and light handheld drift on every shot, a new camera angle per narration line, white captions with black outline
(2–3 words at a time, key words in CAPS). Night/dusk scenes use `StreetLamp` with `on` 0..1 (flicker on switch-on).
Owner feedback: soft "feelings" topics (like the sad-rain cloud) did not work for him – prefer rules with real
stakes, mystery, danger, strange powers or funny twists.

## Faces & lip sync (owner's wish 2026-12-09: "not always the same face, more animation, lip sync must match")
- Every `Look` can set `face`: `classic | dot | cute | chill | smirk | freckles` (default picks one from `seed`).
  Give the main characters of a story DIFFERENT face styles.
- Moods: `happy | laugh | sad | cry | angry | smug | shock | scared | shout | sleepy | neutral`. Change the mood
  shot by shot with the story beat (laugh at a joke, smug before a plan, scared at the danger, cry when sad,
  angry at the rival) – never one mood for a whole video.
- Eyes wander, blink unevenly and the brows lift on loud syllables by themselves; pass `gaze` (-1/0/1) to make
  a character look at someone.
- Lip sync is automatic: make_audio.py stores the mouth openness of the narration per frame in timing.json, and
  every character with `talk` moves its mouth exactly with the voice (closed in pauses, round on O/U sounds).
  So set `talk` only on the character whose line is being spoken.

## PC render (owner's PC "lucapc", RX 7800 XT) – preferred when reachable
If the Desktop Commander tools (mcp__remote-devices__Desktop_Commander__*) answer, render there: ~1 min instead of ~20.
Push your commit, then on the PC: `C:\claud\sync.cmd <sha>` (copies src/scripts/story.json/package*.json and
`render/audio.wav` → public/audio.wav; commit the audio to `render/audio.wav` first), `npm.cmd ci` if package.json
changed, then in C:\claud\story-videos:
`npx.cmd remotion render Story out\<id>.mp4 --gl=angle --concurrency=8 --props=hq.json --crf=18 --log=error`.
`hq.json` = `{"hq": true}` turns on `src/lib/post.tsx` (AO, bloom, SMAA, image-based light) – GPU only, never in the
cloud (renders black under SwiftShader). Fetch the result with device_stage_files. Fonts are bundled (src/fonts).

## 0. Set up the workspace (fresh session)

```bash
# run inside the cloned repo (Lucaha200/story-videos)
npm install
pip install --break-system-packages -q kokoro-onnx soundfile
mkdir -p models
curl -sL -o models/kokoro.onnx https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl -sL -o models/voices.bin  https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
```
Remotion cannot download its own browser here (remotion.media is blocked). Always render with the
preinstalled headless shell and SwiftShader GL:
```bash
B=$(ls /opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell | head -1)
```
The machine has 2 cores: never pass `--concurrency` above 2.

## 1. Write a new story → `story.json`

Read `stories.md` first and pick a rule that has **not** been used. Each story must feel different
(new rule, new names, new places) – YouTube demonetises repetitive mass-produced content.

Story rules (retention-first – these decide how many people watch to the end):
- **Hook in the first second.** Line 0 starts after ~0.1 s and states the strange rule: "In this town, …"
  (or "In this world, …"). ONE simple rule that changes everyday life and makes people ask "and then?".
- **Stakes by ~5 seconds.** Line 1 (at the latest line 2) says what the rule means for *me* personally –
  the problem, the danger or the unfairness. No slow world-building before the conflict.
- **Tight pacing.** Short sentences, no filler. Audio is read at 1.1× and gaps are capped at 0.3 s by
  make_audio.py; only use `"pause": true` (with a `gap`) for one real dramatic beat. Every line is a new shot.
- **Loop.** The last line must lead straight back into the first one, so the video plays again seamlessly
  (e.g. last line "…and that's why, in this town," → first line "In this town, everyone …"; or the last
  image matches the first). Mention the loop idea in `stories.md`.
- **Ask for comments.** End on a question to the viewer or a cliffhanger. Make it part of the last line or
  add one extra short line (e.g. "Would you trade your words for a friend?", "Should I open the door? Part 2?").
  The `description` ends with the same question.
- **Series.** Stories happen in the same town and can reuse recurring characters. A cliffhanger story gets
  "Part 1" in its title and status `part2_pending` in `stories.md`; a later run makes "Part 2" (same rule,
  same characters and looks, title "… Part 2") before starting new rules when one is pending
  (at most one Part 2 per day, the other video is a new rule).
- **Variety (also required by YouTube's monetisation rules against repetitive/template content).** Everything is
  comedy now, so rotate the KIND of comedy – absurd rule chaos, school chaos, family chaos, rivalry, superpower gone
  wrong, "forbidden thing" – and the ending – funny punchline, wholesome twist, chaotic consequence. Never the same
  kind + ending as the previous two videos in `stories.md`, never repeat a rule, and give the characters new names
  and looks. Open Part 2s (series) are only made if the owner asks for them.
- **Visual hook.** Shot 0 must show the most striking image of the rule right away (a close-up of the
  number above a head, the cloud appearing, the strange object) – never a calm establishing shot.
  Fast first cuts: lines 0–2 each get their own punchy camera move.
- **Fun & excitement (owner's wish, 2026-12-09).** Every video needs at least TWO funny beats (an exaggerated
  reaction, an ironic or self-aware narrator line, an absurd detail, slapstick, a "…anyway" understatement) and ONE big
  shock/hype moment. At least one of the two daily videos is a comedy (funny rule, funny ending); the other can be
  mystery/danger but still gets its two funny beats. Keep the narration punchy and witty – short sentences,
  exaggeration, a joke line, characters' funny reactions. Use the tools in `src/lib/fx.tsx` on those beats
  (2–4 per video, never more than one at a time):
  - `ImpactText` – meme text slam ("NOPE", "BRUH", "WAIT WHAT?!", "RUN!!", "…oops", "PLOT TWIST") paired with a
    `boom`, `pop` or `scratch` sfx at the same moment; size adapts to the text, keep it under ~12 characters.
  - `FreezeLabel` + `freezeStyle(true)` on the canvas wrapper – freeze-frame gag ("Me:", "Max, 2 seconds later:"),
    usually with a `scratch` sfx.
  - `SpeedLines` for chases, sprints and big reveals (fade strength in/out), `shake(t, at)` added to the camera for
    impacts, `ColorFlash` for a reveal/click (white), danger (red) or a joke beat (yellow).
  - Sound: `boom` (shock/punchline), `pop`/`boing` (comedy), `scratch` (freeze-frame/"wait what"), `riser` (tension
    build before a reveal, with `dur`), `sting` (dramatic twist), `ding` (idea/realisation).
  Narrator voice: **Liam** (`am_liam`, the default in make_audio.py – owner's choice). One voice only.
- **Format (owner's choice 2026-12-09, "the length is perfect"): long-form like `examples/laugh-balloons.Story.tsx`
  + `stories/laugh-balloons.json`.** First person ("I"), 34–40 narration lines, total audio 85–100 s, a new shot on
  every line, 3–4 locations (town, school/home, one special place for the climax), a best friend / sibling and a crowd.
  Structure: rule + 3 quick funny examples of the rule (0–12 s) → me and my friend, the friend's weakness (12–30 s)
  → disaster that raises the stakes (30–50 s) → my plan, failing attempts with jokes (50–75 s) → the rule saves the
  day in the most absurd way (75–88 s) → funny consequence + comment question (88–100 s).
- **Genre (owner's wish 2026-12-09): FUNNY first.** Rules like "In this town, X is forbidden / X is illegal / every
  time you X, Y happens" with an absurd, everyday twist (e.g. walking backwards is illegal, sneezing teleports you,
  you can only say 100 words a day…). Every video is a comedy with real stakes in the middle; no sad or scary
  endings. Pick the rule yourself, never repeat one from `stories.md`.
- Family friendly (the audience is young): no gore, no on-screen death, no romance, nothing scary beyond mild suspense.
- `emphasis`: the words that should appear in CAPS in captions.
- `twist_line`: index of the line where the music turns from minor to major (the happy turn); leave it out for a sad, spooky or cliffhanger ending so the music stays tense.
- `hush_music: true` on a shouted line; `volume` up to 1.3 for shouting.
- `sfx`: `splash | thud | whoosh | bell | ticks(count) | sparkle | rain(dur, level) | boom | pop | boing | scratch | ding | riser(dur) | sting`, each with `line` and `offset` (s) or `frac` (0–1 of the line). A soft whoosh is added on every cut automatically (`"cut_whoosh": false` turns it off).
- `voice`: leave it out – the default is `am_liam` (owner's choice, one narrator voice for every video).
- `title` (≤ 90 chars, include #roblox #story), `description` (with hashtags incl. #shorts), `tags`.

Then:
```bash
python3 -I scripts/make_audio.py story.json models/kokoro.onnx models/voices.bin
```
This writes `public/audio.wav` and `src/timing.json` and prints every line's start/duration.

## 2. Write the scenes → `src/Story.tsx`

`src/Story.tsx` holds the latest approved story ("laugh-balloons", also in `examples/laugh-balloons.Story.tsx` – the reference for length, structure, Balloon/MouthBalloon/Snow/Lake/Classroom/Crowd set pieces; older: `examples/streetlights-part1.Story.tsx` – the
reference for the look, the lights, the camera punch-in and the animation blends). Study it, then rewrite `src/Story.tsx`
for the new story. (`examples/words-left.Story.tsx` and `examples/sad-rain-hq.Story.tsx` are older examples.) Keep the overall structure:
- `Scene` picks shot `k` from the time `t` with `shotStart(i)` (one shot per narration line), sets
  `Background` (sky colours), `Lights` (`<Lights />`, `<Lights dim />`, `<Lights warm />`, `<NightLights />`),
  a world, a `CameraRig` and the actors.
- `Story` renders `<Audio src={staticFile("audio.wav")} />`, the `ThreeCanvas` (`shadows flat`), optional DOM
  overlays (red vignette for panic, fade to black at the end) and `<Captions t={t} />`.
- Everything must be driven by `t` (= frame / fps). Never use `useFrame`.

Library (`src/lib/three-parts.tsx`):
- Worlds (use the HQ ones from `src/lib/hq.tsx`: `TownHQ` with `sky={false}` at dusk/night, `HouseHQ`, `TreeHQ`, `GrassTufts`,
  `ContactShadow`; lights `HQLights` (day, `warm`, `dim`), `DuskLights k`, `DarkNight`): `Town` (road along x at z=0, houses at z≈-14, characters usually stand at z≈5–8), `Lake` (water for x>4,
  dock at x≈6.5 z≈-0.5; a character "in water" sits at y≈-4.15), `Room` (indoor, open to +z) + `Desk`, `Bed`,
  plus `Bench`, `StreetLamp`, `Car`, `Fence`, `Tree`, `House`, `Rain`, `Splash`.
- `Character` props: `look` (skin, shirt, shirtStyle plain|stripe|plaid|star|hoodie, accent, jeans [dark, light],
  hair, hairStyle messy|short|long|bald, seed), `pos`, `rotY` (0 = facing camera at +z), `t`, `walk`, `wave`,
  `run`, `armsUp`, `flail`, `armsForward` (these three and `wave` take a number 0..1 to blend smoothly), `startle` (0..1 hop),
  `jump` (with squash & stretch), `sit`, `talk` (mouth flaps, nods, gestures), `mood` happy|sad|neutral|shout|shock,
  `headYaw`, `headTilt`, `pitch`, `tilt`, `counter` + `counterColor` + `counterScale` (a pill above the head –
  use it for any on-head number/label the rule needs), `bubble` (speech bubble).
- Give characters distinct looks per story (new shirt colours/styles, hair).

Camera / framing rules that made the approved version look right:
- fov 58–64. Characters are ~5.3 units tall; a full-body two-shot needs the camera ~13–16 units away,
  a head close-up ~4–5 units in front of the face (camera y ≈ 5.2–6.2, look at y ≈ 5.6–6.5).
- Captions sit at the top (y≈380 px): aim the camera so labels/bubbles land below ~y 600 px
  (raise the look target to push subjects down in frame).
- Slow push-ins/pull-outs within a shot (`mix3(p, from, to)`), hard cut between shots, a little shake for panic.
- Vertical frame is narrow: never try to fit more than ~3 characters side by side.

## 3. Check before rendering

```bash
npx tsc --noEmit
# one still per line, e.g. at 60% of each line:
python3 -c "import json;L=json.load(open('src/timing.json'))['lines'];print(' '.join(str(int((l['start']+l['dur']*0.6)*30)) for l in L))"
npx remotion still Story out/check/fNNN.jpg --frame=NNN --browser-executable=$B --gl=swangle
```
Combine the stills into one contact sheet (PIL), look at it, and fix: characters cut off, labels overlapping
captions, camera inside objects, empty frames, hair covering eyes. Repeat until every shot reads clearly.

## 4. Render

```bash
npx remotion render Story out/<id>.mp4 --browser-executable=$B --gl=swangle --concurrency=2
```
~10–12 min per video. Run it in the background and poll the log; verify with ffprobe (1080×1920, audio present).
Then copy `story.json` to `stories/<id>.json` before starting the next story.

## 5. Publish (Metricool → YouTube)

Follow the "Upload procedure" section at the top of `stories.md` (tested, includes the privacy setting).

## 6. Log

Append one line per video to `stories.md` (date, id, rule, title, status, genre, ending, series – e.g. `Part 1 (part2_pending)`), commit and push to `main`
so the next run sees it.
