# Style-Locked 3D Horror Image Prompt Pack

Use these prompt blocks to keep every new episode frame visually locked to the 6 bundled concept renders in `02-concept-art/`.

## Master Style Anchor (Append to Every Prompt)
> `Photorealistic 3D horror render, Unreal Engine 5 path-traced Lumen lighting, weathered PBR roughness textures, damp peeling sea-green and bone-grey plaster, wet cracked surfaces reflecting practical lights, cold teal-slate volumetric mist contrasted against warm sodium-amber highlights, 35mm anamorphic cinema grain, restrained psychological horror, no gore, no text, no letters, no watermark.`

## Ready-to-Use Variations

1. **Elevator Landing (`16:9`):**
   `An abandoned 1960s brass-gate hospital elevator opening onto a dark unlisted fourth floor. The floor indicator dial glows dim warm amber between 3 and 5. Cold fog curls across the wet threshold. [Master Style Anchor]`

2. **Wall Intercom Close-Up (`1:1`):**
   `Extreme macro 3D render of a rusted vintage institutional steel wall intercom speaker screwed into peeling sea-green plaster. One tiny faded red standby LED glows softly through dust and cobwebs. Shallow depth of field. [Master Style Anchor]`

3. **Stairwell Climbing Upward (`2:3` Vertical):**
   `Low-angle vertical horror shot looking up an endless decaying concrete stairwell fading into thick pale cyan fog. Heavy iron handrails coated in rust, wet footsteps leading upward and abruptly stopping halfway. [Master Style Anchor]`

4. **The Watcher Behind Glass (`3:4`):**
   `Through a rain-streaked grime-coated hospital door observation window, the faint elongated silhouette of The Pale Watcher in damp tattered ash-grey burial linen stands just outside the corridor edge, barely illuminated by a dying overhead tube. [Master Style Anchor]`

---

# Audio Cue Sheet (For Editing or DAW Mix)

| Layer | Target Frequency / Spec | Placement | In-Kit Reference |
| :--- | :--- | :--- | :--- |
| **Sub-Bass Drone** | `41–43 Hz` detuned beating low-pass (`115 Hz` cutoff, slow LFO) | Continuous bed underneath dialogue | Built live inside `01-interactive-3d/audio.js` |
| **Fluorescent Ballast Hum** | `60 Hz` fundamental + `240 Hz` bandpass (`Q = 4.2`) | Drop sharply during blackouts | `buzzGain` tracks live flicker intensity |
| **Water Drip** | Sine chirp `980 → 1750 Hz`, short decay, panned L/R | Random every `2.6–7.8s` | `playDrip()` in `audio.js` |
| **Distant Metal Creak** | Bandpass noise `420 → 190 Hz`, high resonance (`Q = 18`) | Every `9–23s` to keep edge tension | `playCreak()` in `audio.js` |
| **Heartbeat** | Dual low sine pulse (`62 Hz` / `52 Hz`) | Scales from `48 BPM` idle to `120+ BPM` threat | `playHeartbeat()` in `audio.js` |
| **Tape Click & Stinger** | Crisp `1850 Hz` click + minor-second brass/string swell + `110→24 Hz` sub-drop | Evidence pickup & Room 404 reveal | `playTapePickup()` & `playStinger()` |
