# In This Town – daily Roblox-style story shorts

Kit for making vertical (1080×1920, ~40–48 s) "In this town…" story shorts in a Roblox-like 3D look
(Remotion + three.js), with Kokoro TTS narration, generated music/SFX and outlined captions.
**Keep the established style exactly** (the owner approved it): bright green ground, blue sky, ball trees,
colourful box houses with green roofs, R6-style blocky characters (jeans, sneakers, hoodies/printed shirts,
chunky hair, simple faces that blink and talk), a new camera angle per narration line, white captions with
black outline showing 2–3 words at a time with key words in CAPS.

## 0. Set up the workspace (fresh session)

```bash
mkdir -p /home/claude/kit && cd /home/claude/kit
# write every file of this artifact into /home/claude/kit, keeping paths (src/..., scripts/..., etc.)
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

Story rules:
- Opens with "In this town, …" (or "In this world, …") + ONE strange rule that changes everyday life.
- First person ("I"), a best friend with a name, a problem caused by the rule, and an emotional twist at the end.
- 11–15 narration lines, short sentences, total audio 38–48 s. One line ≈ one shot.
- Family friendly (the audience is young): no gore, no on-screen death, no romance, nothing scary beyond mild suspense.
- `emphasis`: the words that should appear in CAPS in captions.
- `twist_line`: index of the line where the music turns from minor to major (the happy turn).
- `hush_music: true` on a shouted line; `volume` up to 1.3 for shouting.
- `sfx`: `splash | thud | whoosh | bell | ticks(count) | sparkle`, each with `line` and `offset` (s) or `frac` (0–1 of the line).
- `voice`: `am_michael` (default narrator). Others: `am_adam`, `am_puck`, `af_heart`, `af_bella`.
- `title` (≤ 90 chars, include #roblox #story), `description` (with hashtags incl. #shorts), `tags`.

Then:
```bash
python3 -I scripts/make_audio.py story.json models/kokoro.onnx models/voices.bin
```
This writes `public/audio.wav` and `src/timing.json` and prints every line's start/duration.

## 2. Write the scenes → `src/Story.tsx`

`src/Story.tsx` currently holds the first approved story ("words left") as the reference example – study it,
then rewrite it for the new story. Keep the overall structure:
- `Scene` picks shot `k` from the time `t` with `shotStart(i)` (one shot per narration line), sets
  `Background` (sky colours), `Lights` (`<Lights />`, `<Lights dim />`, `<Lights warm />`, `<NightLights />`),
  a world, a `CameraRig` and the actors.
- `Story` renders `<Audio src={staticFile("audio.wav")} />`, the `ThreeCanvas` (`shadows flat`), optional DOM
  overlays (red vignette for panic, fade to black at the end) and `<Captions t={t} />`.
- Everything must be driven by `t` (= frame / fps). Never use `useFrame`.

Library (`src/lib/three-parts.tsx`):
- Worlds: `Town` (road along x at z=0, houses at z≈-14, characters usually stand at z≈5–8), `Lake` (water for x>4,
  dock at x≈6.5 z≈-0.5; a character "in water" sits at y≈-4.15), `Room` (indoor, open to +z) + `Desk`, `Bed`,
  plus `Bench`, `StreetLamp`, `Car`, `Fence`, `Tree`, `House`, `Rain`, `Splash`.
- `Character` props: `look` (skin, shirt, shirtStyle plain|stripe|plaid|star|hoodie, accent, jeans [dark, light],
  hair, hairStyle messy|short|long|bald, seed), `pos`, `rotY` (0 = facing camera at +z), `t`, `walk`, `wave`,
  `armsUp`, `flail`, `armsForward`, `jump`, `talk` (mouth flaps + gestures), `mood` happy|sad|neutral|shout|shock,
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

See the "Upload" section in `stories.md` header for the current, tested upload procedure.

## 6. Log

Append one line per video to `stories.md` (date, id, rule, title, status) and republish that file to this
artifact so the next run sees it.
