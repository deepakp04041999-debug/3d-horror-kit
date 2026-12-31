# Ghost-Series — `3d-horror.zip` Starter & Production Kit

A complete, offline-ready **3D horror creative + interactive starter kit** built around the original series ***Ghost-Series: The Unlit Floor***.

---

## What's Inside

```text
Ghost-Series-3d-horror/
├── README.md                              ← You are here
├── 01-interactive-3d/                     ← Zero-dependency WebGL2 + Web Audio horror corridor
│   ├── index.html                         ← Landing screen, diegetic HUD, gallery & ending modals
│   ├── styles.css                         ← Horror editorial styling + film grain/vignette
│   ├── app.js                             ← Pure WebGL2 3D engine (lights, puddles, dust, entity)
│   ├── textures.js                        ← Procedural canvas PBR-style textures
│   ├── audio.js                           ← Procedural Web Audio drone, hum, steps, heartbeat, stingers
│   ├── launch.sh                          ← One-command local server (macOS / Linux)
│   └── launch.bat                         ← One-command local server (Windows)
├── 02-concept-art/                        ← 6 high-resolution 3D horror renders (JPEG)
│   ├── 01_series_poster.jpg               ← 2:3 official poster key art
│   ├── 02_corridor_keyframe.jpg           ← 16:9 establishing corridor frame (Kling first frame)
│   ├── 03_entity_concept.jpg              ← 3:4 The Pale Watcher look-dev portrait
│   ├── 04_room_404_interior.jpg           ← 16:9 Room 404 hero interior
│   ├── 05_hero_prop_kit.jpg               ← 1:1 brass flashlight, cassette recorder, skeleton key
│   └── 06_title_card_bg.jpg               ← 16:9 clean stairwell backdrop for titles/thumbnails
├── 03-series-production/                  ← Story bible, scripts & beat sheets
│   ├── SERIES_BIBLE.md                    ← Lore, characters, color tokens, 6-episode arc
│   ├── EP01_THE_BUZZING_LIGHT_SCRIPT.md   ← Complete shot-by-shot Episode 01 script
│   └── EP02_AND_EP03_OUTLINES.md          ← Beat sheets for Episode 02 & Episode 03
├── 04-ai-prompts/                         ← Ready-to-paste AI video, image & audio prompts
│   ├── KLING_VIDEO_PROMPTS.md             ← Shot-by-shot 5s/10s Kling AI prompts
│   └── IMAGE_AND_AUDIO_PACK.md            ← Style-locked image prompts + sound design cue sheet
└── 05-blender-and-3d-specs/               ← Production pipeline specs
    ├── SCENE_SPECS.json                   ← Machine-readable layout, lights, cameras, doors, tapes
    ├── generate_corridor_blender.py       ← Procedural Blender (bpy) 3D corridor generator
    └── LUT_COLOR_GRADE.md                 ← Color grading & export mastering sheet
```

---

## Quick Start

### 1. Play the Interactive 3D Horror Corridor
Run a tiny local server (required by browsers for ES module imports):

- **macOS / Linux:**
  ```bash
  chmod +x 01-interactive-3d/launch.sh
  ./01-interactive-3d/launch.sh
  ```
- **Windows:** Double-click `01-interactive-3d\launch.bat`
- Then open **`http://localhost:8080/01-interactive-3d/`** (headphones recommended!).

**Controls:** `WASD` / Arrows to move · `Click & Drag` to look · `Shift` to run · `F` to toggle flashlight · `E` to collect tapes & unlatch Door 404. Switch between **Walk** and **Cinema Orbit** modes anytime from the top-right bar.

### 2. Generate Video Episodes with AI (Kling AI / etc.)
Open `04-ai-prompts/KLING_VIDEO_PROMPTS.md` and pair each prompt with the matching keyframe from `02-concept-art/` as the first frame.

### 3. Open in Blender
```bash
blender --background --python 05-blender-and-3d-specs/generate_corridor_blender.py -- --out unlit_floor.blend
```
Creates the full corridor geometry, doors (with Room 404 ajar), flickering overhead area lights, volumetric scatter fog, and a `24mm` establishing camera.
