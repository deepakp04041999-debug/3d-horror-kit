# Color Grade & Finishing Targets (DaVinci Resolve / Premiere / After Effects)

Use these settings to unify AI video clips, Blender renders, and screen-recorded WebGL2 footage into one consistent *Ghost-Series* look.

| Control | Target Value |
| :--- | :--- |
| **Lift (Shadows)** | Slightly cooled toward teal-slate (`R -0.02, G +0.01, B +0.02`), floor kept at `2–4%` IRE (never crushed black) |
| **Gamma (Midtones)** | Slightly desaturated (`78%` saturation) with subtle olive-slate bias |
| **Gain (Highlights)** | Warmed softly toward sodium amber (`R +0.04, G +0.01, B -0.03`) |
| **Halation / Glow** | Subtle warm glow on practical bulbs & Door 404 crack (radius `24px`, opacity `16%`) |
| **Film Grain** | Fine monochrome 35mm grain (`4–6%` intensity, midtone-weighted) |
| **Vignette** | Wide elliptical feather from `52%` radius down to `30%` corner exposure |
| **Chromatic Aberration** | Edge-only subtle fringing (`1.0–1.5px`) during flicker/ghost encounters |
| **Export Profile** | `1920×1080` (`16:9`) or `1080×1920` (`9:16`), `24 fps`, Rec.709, `-14 LUFS` stereo master |
