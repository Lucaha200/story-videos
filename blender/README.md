# Blender version (saved for later)

Prototype of the "In This Town" look rendered with Blender Cycles (ray tracing): same town, houses,
trees and R6-style characters as the Remotion version, with soft shadows, ambient occlusion and depth of field.
`Blender-Probe.jpg` is the approved sample (2026-12-08).

Run (Blender 5.0 as Python module, or inside Blender):
```bash
python3.11 -m pip install --break-system-packages bpy   # cloud workspace
python3.11 blender/scene.py out.png 70 64               # output, resolution %, samples
```
Cloud CPU: ~3 min per frame → far too slow for video. Plan: render on the owner's PC
(AMD RX 7800 XT, HIP / EEVEE), PC is on from ~16:40 daily → render the next day's two videos in the evening.
Not wired into the daily pipeline yet.
