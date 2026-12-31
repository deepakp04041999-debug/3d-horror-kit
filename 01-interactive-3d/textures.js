/* Procedural canvas textures for zero-dependency WebGL2 3D horror rendering. */

function hash2D(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function makeCanvas(w = 512, h = 512) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

export function createWallTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");

  // Upper peeling plaster (aged bone/grey-olive)
  const upperGrad = ctx.createLinearGradient(0, 0, 0, 310);
  upperGrad.addColorStop(0, "#3a403d");
  upperGrad.addColorStop(0.55, "#4e534d");
  upperGrad.addColorStop(1, "#3d423e");
  ctx.fillStyle = upperGrad;
  ctx.fillRect(0, 0, 512, 310);

  // Lower institutional wainscoting (muted sea-green)
  const lowerGrad = ctx.createLinearGradient(0, 310, 0, 512);
  lowerGrad.addColorStop(0, "#2c4640");
  lowerGrad.addColorStop(0.6, "#233934");
  lowerGrad.addColorStop(1, "#14211f");
  ctx.fillStyle = lowerGrad;
  ctx.fillRect(0, 310, 512, 202);

  // Chair rail line
  ctx.fillStyle = "#192220";
  ctx.fillRect(0, 304, 512, 12);
  ctx.fillStyle = "#525852";
  ctx.fillRect(0, 304, 512, 2);

  // Baseboard grime
  ctx.fillStyle = "#111514";
  ctx.fillRect(0, 484, 512, 28);

  // Plaster mottling and damp stains
  for (let i = 0; i < 420; i++) {
    const x = hash2D(i, 1.3) * 512;
    const y = hash2D(i, 2.9) * 512;
    const r = 10 + hash2D(i, 4.1) * 44;
    const dark = hash2D(i, 7.2) > 0.45;
    ctx.fillStyle = dark ? "rgba(12, 16, 15, 0.14)" : "rgba(130, 134, 122, 0.08)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Water drip streaks from top
  for (let i = 0; i < 38; i++) {
    const x = hash2D(i, 11.7) * 512;
    const len = 80 + hash2D(i, 19.3) * 290;
    const w = 2 + hash2D(i, 23.1) * 8;
    const g = ctx.createLinearGradient(x, 0, x, len);
    g.addColorStop(0, "rgba(18, 16, 13, 0.55)");
    g.addColorStop(1, "rgba(18, 16, 13, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, len);
  }

  // Peeling paint patches revealing darker raw concrete
  for (let i = 0; i < 26; i++) {
    const x = hash2D(i, 31.1) * 480;
    const y = 30 + hash2D(i, 37.9) * 420;
    const rw = 16 + hash2D(i, 41.2) * 54;
    const rh = 12 + hash2D(i, 47.7) * 38;
    ctx.save();
    ctx.fillStyle = "rgba(22, 23, 21, 0.78)";
    ctx.strokeStyle = "rgba(138, 140, 128, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let k = 0; k < 7; k++) {
      const ang = (k / 7) * Math.PI * 2;
      const rad = 0.65 + hash2D(i * 10 + k, 53.3) * 0.45;
      const px = x + Math.cos(ang) * rw * rad;
      const py = y + Math.sin(ang) * rh * rad;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Fine surface grain
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const a = Math.random() * 0.08;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,245,${a})` : `rgba(0,0,0,${a * 1.4})`;
    ctx.fillRect(x, y, 2, 2);
  }
  return c;
}

export function createFloorTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");

  const tile = 64;
  for (let ty = 0; ty < 8; ty++) {
    for (let tx = 0; tx < 8; tx++) {
      const even = (tx + ty) % 2 === 0;
      const jitter = Math.floor((hash2D(tx, ty) - 0.5) * 18);
      const r = (even ? 52 : 34) + jitter;
      const g = (even ? 56 : 39) + jitter;
      const b = (even ? 54 : 38) + jitter;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(tx * tile, ty * tile, tile, tile);

      // Subtle bevel/grout
      ctx.strokeStyle = "rgba(8, 10, 10, 0.85)";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(tx * tile + 1, ty * tile + 1, tile - 2, tile - 2);
    }
  }

  // Cracks and grime
  ctx.strokeStyle = "rgba(6, 7, 8, 0.65)";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 18; i++) {
    let x = hash2D(i, 91) * 512;
    let y = hash2D(i, 97) * 512;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (hash2D(i * 7 + s, 101) - 0.5) * 44;
      y += (hash2D(i * 7 + s, 107) - 0.5) * 44;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Dirt patches
  for (let i = 0; i < 240; i++) {
    const x = hash2D(i, 121) * 512;
    const y = hash2D(i, 131) * 512;
    const r = 8 + hash2D(i, 137) * 32;
    ctx.fillStyle = "rgba(15, 16, 14, 0.2)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Encode wet puddle sheen in alpha channel (high alpha = wet/glossy, low = dry)
  const img = ctx.getImageData(0, 0, 512, 512);
  const d = img.data;
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const idx = (y * 512 + x) * 4;
      const n1 = Math.sin(x * 0.019 + Math.cos(y * 0.016) * 2.1);
      const n2 = Math.cos(y * 0.025 - Math.sin(x * 0.013) * 1.8);
      const puddle = Math.max(0, Math.min(1, (n1 * n2 + 0.35) * 1.1));
      // Slight darkening inside puddles
      const darken = 1.0 - puddle * 0.28;
      d[idx] = Math.floor(d[idx] * darken);
      d[idx + 1] = Math.floor(d[idx + 1] * darken);
      d[idx + 2] = Math.floor(d[idx + 2] * darken);
      d[idx + 3] = Math.floor(90 + puddle * 165);
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export function createCeilingTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#242725";
  ctx.fillRect(0, 0, 512, 512);

  const step = 128;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const missing = hash2D(x + 3, y + 7) > 0.87;
      if (missing) {
        ctx.fillStyle = "#08090a";
        ctx.fillRect(x * step + 4, y * step + 4, step - 8, step - 8);
      } else {
        const tone = 36 + Math.floor(hash2D(x, y) * 18);
        ctx.fillStyle = `rgb(${tone}, ${tone + 3}, ${tone})`;
        ctx.fillRect(x * step + 4, y * step + 4, step - 8, step - 8);

        // Acoustic speckles
        for (let s = 0; s < 55; s++) {
          ctx.fillStyle = "rgba(8, 9, 8, 0.45)";
          ctx.fillRect(
            x * step + 6 + Math.random() * (step - 12),
            y * step + 6 + Math.random() * (step - 12),
            2,
            2
          );
        }
      }
      ctx.strokeStyle = "#151716";
      ctx.lineWidth = 6;
      ctx.strokeRect(x * step, y * step, step, step);
    }
  }

  // Water stains
  for (let i = 0; i < 18; i++) {
    const x = hash2D(i, 201) * 512;
    const y = hash2D(i, 211) * 512;
    const r = 20 + hash2D(i, 223) * 58;
    ctx.strokeStyle = "rgba(42, 32, 22, 0.35)";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  return c;
}

export function createDoorTexture(roomLabel = "404") {
  const c = makeCanvas(256, 512);
  const ctx = c.getContext("2d");

  // Dark weathered timber base
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, "#241914");
  g.addColorStop(0.5, "#36251c");
  g.addColorStop(1, "#211611");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);

  // Vertical wood grain
  for (let i = 0; i < 200; i++) {
    const x = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? "rgba(10, 6, 4, 0.28)" : "rgba(92, 66, 46, 0.14)";
    ctx.fillRect(x, 0, 1 + Math.random() * 2.5, 512);
  }

  // Recessed panels
  ctx.strokeStyle = "#160e0a";
  ctx.lineWidth = 8;
  ctx.strokeRect(32, 42, 192, 180);
  ctx.strokeRect(32, 258, 192, 210);
  ctx.strokeStyle = "rgba(110, 82, 58, 0.22)";
  ctx.lineWidth = 2;
  ctx.strokeRect(38, 48, 180, 168);
  ctx.strokeRect(38, 264, 180, 198);

  // Observation slit window
  ctx.fillStyle = "#0a0e10";
  ctx.fillRect(68, 78, 120, 74);
  ctx.strokeStyle = "#1d140f";
  ctx.lineWidth = 6;
  ctx.strokeRect(68, 78, 120, 74);
  // Subtle grime on glass
  ctx.fillStyle = "rgba(74, 96, 94, 0.18)";
  ctx.fillRect(72, 82, 112, 66);

  // Tarnished room plaque
  ctx.fillStyle = "#1c1813";
  ctx.fillRect(88, 174, 80, 32);
  ctx.strokeStyle = "#7a5b3c";
  ctx.lineWidth = 2;
  ctx.strokeRect(88, 174, 80, 32);
  ctx.fillStyle = roomLabel === "404" ? "#d48c46" : "#a89d8a";
  ctx.font = "bold 20px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(roomLabel, 128, 191);

  // Brass handle plate
  ctx.fillStyle = "#7c5e3a";
  ctx.fillRect(204, 240, 18, 52);
  ctx.fillStyle = "#a38050";
  ctx.beginPath();
  ctx.arc(213, 256, 8, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

export function createMetalTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#2b2f30";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 180; i++) {
    const x = hash2D(i, 301) * 256;
    const y = hash2D(i, 307) * 256;
    const r = 6 + hash2D(i, 311) * 26;
    const rust = hash2D(i, 317) > 0.42;
    ctx.fillStyle = rust ? "rgba(96, 44, 28, 0.25)" : "rgba(18, 22, 24, 0.25)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

export function createWatcherTexture() {
  const c = makeCanvas(512, 768);
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 512, 768);

  // Soft outer spectral aura
  const aura = ctx.createRadialGradient(256, 300, 30, 256, 380, 240);
  aura.addColorStop(0, "rgba(162, 186, 182, 0.32)");
  aura.addColorStop(0.55, "rgba(68, 88, 88, 0.14)");
  aura.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, 512, 768);

  // Tattered elongated burial shroud silhouette
  const shroudGrad = ctx.createLinearGradient(0, 120, 0, 745);
  shroudGrad.addColorStop(0, "rgba(186, 194, 188, 0.92)");
  shroudGrad.addColorStop(0.38, "rgba(124, 134, 130, 0.88)");
  shroudGrad.addColorStop(0.76, "rgba(74, 84, 82, 0.72)");
  shroudGrad.addColorStop(1, "rgba(38, 44, 44, 0.0)");

  ctx.fillStyle = shroudGrad;
  ctx.beginPath();
  ctx.moveTo(256, 78);
  ctx.bezierCurveTo(306, 86, 316, 160, 336, 215);
  ctx.bezierCurveTo(366, 300, 356, 470, 382, 710);
  ctx.lineTo(334, 675);
  ctx.lineTo(318, 738);
  ctx.lineTo(278, 690);
  ctx.lineTo(252, 748);
  ctx.lineTo(222, 686);
  ctx.lineTo(188, 740);
  ctx.lineTo(166, 680);
  ctx.lineTo(132, 718);
  ctx.bezierCurveTo(156, 470, 146, 290, 178, 212);
  ctx.bezierCurveTo(196, 164, 206, 86, 256, 78);
  ctx.closePath();
  ctx.fill();

  // Fabric fold shadows
  for (let i = 0; i < 11; i++) {
    const x = 186 + i * 14;
    ctx.strokeStyle = i % 2 === 0 ? "rgba(14, 18, 19, 0.55)" : "rgba(218, 224, 216, 0.16)";
    ctx.lineWidth = 4 + (i % 3) * 2;
    ctx.beginPath();
    ctx.moveTo(256 + (x - 256) * 0.45, 190);
    ctx.quadraticCurveTo(x + (i % 2 ? 12 : -10), 420, x + (x - 256) * 0.35, 695);
    ctx.stroke();
  }

  // Elongated gaunt hands peeking from sleeves
  ctx.fillStyle = "rgba(155, 162, 154, 0.72)";
  const drawHand = (cx, cy, dir) => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 12, 22, dir * 0.25, 0, Math.PI * 2);
    ctx.fill();
    for (let f = 0; f < 4; f++) {
      ctx.strokeStyle = "rgba(140, 146, 138, 0.72)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + (f - 1.5) * 5, cy + 12);
      ctx.lineTo(cx + (f - 1.5) * 6 + dir * 4, cy + 48 + (f % 2) * 8);
      ctx.stroke();
    }
  };
  drawHand(172, 438, -1);
  drawHand(342, 446, 1);

  // Hood void + pale face
  ctx.fillStyle = "rgba(5, 7, 8, 0.96)";
  ctx.beginPath();
  ctx.ellipse(256, 156, 36, 48, 0, 0, Math.PI * 2);
  ctx.fill();

  const faceGrad = ctx.createRadialGradient(256, 154, 4, 256, 156, 34);
  faceGrad.addColorStop(0, "rgba(182, 188, 180, 0.78)");
  faceGrad.addColorStop(0.65, "rgba(92, 98, 94, 0.48)");
  faceGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.ellipse(256, 156, 25, 36, 0, 0, Math.PI * 2);
  ctx.fill();

  // Deeply recessed hollow eye sockets
  ctx.fillStyle = "rgba(3, 4, 5, 0.98)";
  ctx.beginPath();
  ctx.ellipse(244, 150, 7, 9, -0.1, 0, Math.PI * 2);
  ctx.ellipse(268, 150, 7, 9, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Tiny eerie pinpoint eye glints
  ctx.fillStyle = "rgba(235, 224, 196, 0.95)";
  ctx.beginPath();
  ctx.arc(244, 151, 1.9, 0, Math.PI * 2);
  ctx.arc(268, 151, 1.9, 0, Math.PI * 2);
  ctx.fill();

  return c;
}
