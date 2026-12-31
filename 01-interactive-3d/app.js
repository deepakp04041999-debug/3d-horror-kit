import { HorrorAudio } from "./audio.js";
import {
  createCeilingTexture,
  createDoorTexture,
  createFloorTexture,
  createMetalTexture,
  createWallTexture,
  createWatcherTexture,
} from "./textures.js";

/* ---------------- Matrix & Vector Helpers ---------------- */
const Mat4 = {
  identity() {
    return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  },
  perspective(fovRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovRad / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0,
    ]);
  },
  lookAt(eye, target, up) {
    let zx = eye[0] - target[0];
    let zy = eye[1] - target[1];
    let zz = eye[2] - target[2];
    let zlen = Math.hypot(zx, zy, zz) || 1;
    zx /= zlen; zy /= zlen; zz /= zlen;

    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    let xlen = Math.hypot(xx, xy, xz) || 1;
    xx /= xlen; xy /= xlen; xz /= xlen;

    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;

    return new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1,
    ]);
  },
  translateRotateY(x, y, z, rotY = 0) {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    return new Float32Array([
      c, 0, -s, 0,
      0, 1, 0, 0,
      s, 0, c, 0,
      x, y, z, 1,
    ]);
  },
};

/* ---------------- WebGL2 Shaders ---------------- */
const LIT_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 2) in vec2 aUv;

uniform mat4 uProj;
uniform mat4 uView;
uniform mat4 uModel;

out vec3 vWorldPos;
out vec3 vNormal;
out vec2 vUv;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vNormal = mat3(uModel) * aNorm;
  vUv = aUv;
  gl_Position = uProj * uView * wp;
}
`;

const LIT_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;
in vec2 vUv;

uniform sampler2D uTex;
uniform vec3 uTint;
uniform float uGloss;
uniform float uEmissive;
uniform vec3 uEmissiveColor;
uniform int uUseAlphaWetness;

uniform vec3 uCamPos;
uniform vec3 uFlashPos;
uniform vec3 uFlashDir;
uniform float uFlashOn;

uniform vec3 uLightPos[6];
uniform vec3 uLightColor[6];
uniform float uLightInt[6];

uniform vec3 uFogColor;
uniform float uFogDensity;

out vec4 outColor;

vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec4 tex = texture(uTex, vUv);
  vec3 albedo = tex.rgb * uTint;
  float wetness = (uUseAlphaWetness == 1) ? tex.a : 0.0;
  float specPower = mix(18.0, 82.0, wetness);
  float specStrength = uGloss + wetness * 0.88;

  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorldPos);

  // Faint cold institutional ambient so shadows stay legible and moody
  vec3 lit = albedo * vec3(0.075, 0.105, 0.108);

  // 6 corridor practical point lights (overhead flickering tubes + Room 404 spill)
  for (int i = 0; i < 6; i++) {
    vec3 Lvec = uLightPos[i] - vWorldPos;
    float dist = length(Lvec);
    vec3 L = Lvec / max(dist, 0.001);
    float att = uLightInt[i] / (1.0 + 0.18 * dist + 0.095 * dist * dist);
    float ndl = max(dot(N, L), 0.0);
    lit += albedo * uLightColor[i] * ndl * att;

    if (ndl > 0.0 && specStrength > 0.01) {
      vec3 H = normalize(L + V);
      float spec = pow(max(dot(N, H), 0.0), specPower) * specStrength;
      lit += uLightColor[i] * spec * att * 0.9;
    }
  }

  // Player handheld flashlight cone
  if (uFlashOn > 0.001) {
    vec3 fVec = uFlashPos - vWorldPos;
    float fDist = length(fVec);
    vec3 fDir = fVec / max(fDist, 0.001);
    float theta = dot(-fDir, normalize(uFlashDir));
    float cone = smoothstep(0.76, 0.96, theta);
    float core = smoothstep(0.91, 0.995, theta);
    float fAtt = (uFlashOn * (cone * 2.1 + core * 2.6)) / (1.0 + 0.07 * fDist + 0.032 * fDist * fDist);
    float ndl = max(dot(N, fDir), 0.0);
    vec3 beamCol = vec3(1.0, 0.88, 0.68);
    lit += albedo * beamCol * ndl * fAtt;

    if (ndl > 0.0 && specStrength > 0.01) {
      vec3 H = normalize(fDir + V);
      float spec = pow(max(dot(N, H), 0.0), specPower) * specStrength;
      lit += beamCol * spec * fAtt * 0.72;
    }
  }

  // Self-illumination for bulbs, tape beacons, and Door 404 crack
  lit += uEmissiveColor * uEmissive;

  // Exponential distance fog
  float camDist = length(uCamPos - vWorldPos);
  float fog = 1.0 - exp(-pow(camDist * uFogDensity, 1.55));
  vec3 color = mix(lit, uFogColor, clamp(fog, 0.0, 1.0));

  // Subtle ACES tone map & gamma lift
  color = acesToneMap(color * 1.18);
  color = pow(color, vec3(1.0 / 1.12));
  outColor = vec4(color, 1.0);
}
`;

const UNLIT_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUv;

uniform mat4 uProj;
uniform mat4 uView;
uniform mat4 uModel;

out vec2 vUv;
out float vCamDist;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vec4 vp = uView * wp;
  vCamDist = -vp.z;
  vUv = aUv;
  gl_Position = uProj * vp;
}
`;

const UNLIT_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in float vCamDist;

uniform sampler2D uTex;
uniform vec4 uColor;
uniform float uUseTex;
uniform float uFogDensity;

out vec4 outColor;

void main() {
  vec4 c = (uUseTex > 0.5) ? texture(uTex, vUv) * uColor : uColor;
  float fog = exp(-pow(max(vCamDist, 0.0) * uFogDensity, 1.3));
  c.a *= mix(0.28, 1.0, fog);
  if (c.a < 0.01) discard;
  outColor = c;
}
`;

const DUST_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
uniform mat4 uProj;
uniform mat4 uView;
uniform float uTime;
out float vAlpha;

void main() {
  vec3 p = aPos;
  p.y += sin(uTime * 0.45 + p.x * 2.1 + p.z * 0.7) * 0.14;
  p.x += cos(uTime * 0.32 + p.z * 1.4) * 0.09;
  vec4 vp = uView * vec4(p, 1.0);
  float dist = max(-vp.z, 0.4);
  gl_PointSize = clamp(24.0 / dist, 1.5, 5.5);
  vAlpha = clamp(1.0 - dist * 0.032, 0.06, 0.42);
  gl_Position = uProj * vp;
}
`;

const DUST_FS = `#version 300 es
precision highp float;
in float vAlpha;
out vec4 outColor;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.08, d) * vAlpha;
  outColor = vec4(0.76, 0.84, 0.80, a);
}
`;

/* ---------------- Geometry Builder ---------------- */
class MeshBuilder {
  constructor() {
    this.pos = [];
    this.norm = [];
    this.uv = [];
  }

  quad(p0, p1, p2, p3, n, uMax = 1, vMax = 1, uMin = 0, vMin = 0) {
    const push = (p, u, v) => {
      this.pos.push(p[0], p[1], p[2]);
      this.norm.push(n[0], n[1], n[2]);
      this.uv.push(u, v);
    };
    push(p0, uMin, vMin);
    push(p1, uMax, vMin);
    push(p2, uMax, vMax);
    push(p0, uMin, vMin);
    push(p2, uMax, vMax);
    push(p3, uMin, vMax);
  }

  box(cx, cy, cz, sx, sy, sz, uScale = 1, vScale = 1) {
    const hx = sx * 0.5;
    const hy = sy * 0.5;
    const hz = sz * 0.5;
    // Front (+Z)
    this.quad([cx - hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz + hz], [0, 0, 1], uScale, vScale);
    // Back (-Z)
    this.quad([cx + hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz - hz], [cx - hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz - hz], [0, 0, -1], uScale, vScale);
    // Right (+X)
    this.quad([cx + hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz + hz], [1, 0, 0], uScale, vScale);
    // Left (-X)
    this.quad([cx - hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz + hz], [cx - hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz - hz], [-1, 0, 0], uScale, vScale);
    // Top (+Y)
    this.quad([cx - hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz - hz], [cx - hx, cy + hy, cz - hz], [0, 1, 0], uScale, vScale);
    // Bottom (-Y)
    this.quad([cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz + hz], [cx - hx, cy - hy, cz + hz], [0, -1, 0], uScale, vScale);
  }

  upload(gl) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const makeBuf = (loc, data, size) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    makeBuf(0, this.pos, 3);
    makeBuf(1, this.norm, 3);
    makeBuf(2, this.uv, 2);

    gl.bindVertexArray(null);
    return { vao, count: this.pos.length / 3 };
  }
}

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || "Shader compile failed");
  }
  return s;
}

function createProgram(gl, vsSrc, fsSrc) {
  const prog = gl.createProgram();
  gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || "Program link failed");
  }
  return prog;
}

function uploadTexture(gl, canvas, wrap = gl.REPEAT, mipmap = true) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (mipmap) gl.generateMipmap(gl.TEXTURE_2D);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return tex;
}

function createWhiteTexture(gl) {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 4;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 4, 4);
  return uploadTexture(gl, c, gl.REPEAT, false);
}

/* ---------------- Scene State & Story Data ---------------- */
const HALF_W = 2.25;
const CEIL_H = 3.35;
const Z_START = 3.5;
const Z_END = -42.5;

const TAPES = [
  {
    id: 0,
    label: "TAPE 01 — 03:17 AM",
    text: "“Don’t trust the fourth-floor chime. Every time the fluorescent ballast dies, it moves three tiles closer.”",
    x: -1.68,
    y: 0.72,
    z: -7.5,
    collected: false,
  },
  {
    id: 1,
    label: "TAPE 02 — 03:24 AM",
    text: "“We boarded over Room 404 in 1989. Whoever is scratching behind the brass plate knows our names.”",
    x: 1.62,
    y: 0.72,
    z: -19.2,
    collected: false,
  },
  {
    id: 2,
    label: "TAPE 03 — 03:31 AM",
    text: "“Shine the beam straight into its hollows until it flinches. Then unlock 404. Do not look back once it opens.”",
    x: -1.62,
    y: 0.72,
    z: -31.8,
    collected: false,
  },
];

const DOOR_404_POS = { x: 2.15, z: -26.5 };

const LIGHT_FIXTURES = [
  { z: -2.0, color: [0.98, 0.72, 0.44], baseInt: 2.2, flickerSeed: 1.1 }, // Warm sodium entry
  { z: -10.5, color: [0.64, 0.88, 0.86], baseInt: 2.4, flickerSeed: 3.7 }, // Cold fluorescent
  { z: -19.0, color: [0.60, 0.86, 0.84], baseInt: 2.1, flickerSeed: 6.4 }, // Heavy flicker zone
  { z: -27.5, color: [0.96, 0.64, 0.34], baseInt: 2.6, flickerSeed: 9.2 }, // Near Door 404
  { z: -36.5, color: [0.58, 0.82, 0.84], baseInt: 1.9, flickerSeed: 12.8 }, // Far fog end
];

/* ---------------- Main Controller ---------------- */
const canvas = document.getElementById("scene");
const titleOverlay = document.getElementById("title-overlay");
const hud = document.getElementById("hud");
const crosshair = document.getElementById("crosshair");
const interactPrompt = document.getElementById("interact-prompt");
const statusToast = document.getElementById("status-toast");
const toastLabel = document.getElementById("toast-label");
const toastText = document.getElementById("toast-text");
const fearPulse = document.getElementById("fear-pulse");
const staticFlash = document.getElementById("static-flash");
const hudClock = document.getElementById("hud-clock");
const hudObjective = document.getElementById("hud-objective");
const hudZone = document.getElementById("hud-zone");
const batteryFill = document.getElementById("battery-fill");
const btnMode = document.getElementById("btn-mode");
const btnMute = document.getElementById("btn-mute");
const galleryModal = document.getElementById("gallery-modal");
const endingModal = document.getElementById("ending-modal");
const errorScreen = document.getElementById("error-screen");

const audio = new HorrorAudio();

const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
if (!gl) {
  errorScreen.classList.add("visible");
  throw new Error("WebGL2 unavailable");
}

// Compile programs
const litProg = createProgram(gl, LIT_VS, LIT_FS);
const unlitProg = createProgram(gl, UNLIT_VS, UNLIT_FS);
const dustProg = createProgram(gl, DUST_VS, DUST_FS);

// Textures
const texWall = uploadTexture(gl, createWallTexture());
const texFloor = uploadTexture(gl, createFloorTexture());
const texCeil = uploadTexture(gl, createCeilingTexture());
const texMetal = uploadTexture(gl, createMetalTexture());
const texWhite = createWhiteTexture(gl);
const texWatcher = uploadTexture(gl, createWatcherTexture(), gl.CLAMP_TO_EDGE, false);

const doorLabels = ["401", "402", "403", "404", "405", "406"];
const doorTextures = {};
for (const lbl of doorLabels) {
  doorTextures[lbl] = uploadTexture(gl, createDoorTexture(lbl), gl.CLAMP_TO_EDGE, false);
}

/* ---------------- Build Static & Dynamic Meshes ---------------- */
const wallBuilder = new MeshBuilder();
const floorBuilder = new MeshBuilder();
const ceilBuilder = new MeshBuilder();
const metalBuilder = new MeshBuilder();
const propBuilder = new MeshBuilder();

// Floor & ceiling
floorBuilder.quad([-HALF_W, 0, Z_START], [HALF_W, 0, Z_START], [HALF_W, 0, Z_END], [-HALF_W, 0, Z_END], [0, 1, 0], 3, 28);
ceilBuilder.quad([-HALF_W, CEIL_H, Z_END], [HALF_W, CEIL_H, Z_END], [HALF_W, CEIL_H, Z_START], [-HALF_W, CEIL_H, Z_START], [0, -1, 0], 2, 16);

// Corridor side walls & end cap
wallBuilder.quad([-HALF_W, 0, Z_START], [-HALF_W, 0, Z_END], [-HALF_W, CEIL_H, Z_END], [-HALF_W, CEIL_H, Z_START], [1, 0, 0], 11, 1);
wallBuilder.quad([HALF_W, 0, Z_END], [HALF_W, 0, Z_START], [HALF_W, CEIL_H, Z_START], [HALF_W, CEIL_H, Z_END], [-1, 0, 0], 11, 1);
wallBuilder.quad([-HALF_W, 0, Z_END], [HALF_W, 0, Z_END], [HALF_W, CEIL_H, Z_END], [-HALF_W, CEIL_H, Z_END], [0, 0, 1], 1.5, 1);
wallBuilder.quad([HALF_W, 0, Z_START], [-HALF_W, 0, Z_START], [-HALF_W, CEIL_H, Z_START], [HALF_W, CEIL_H, Z_START], [0, 0, -1], 1.5, 1);

// Repeating structural pilasters & ceiling ribs
for (let z = -1.5; z >= -39.5; z -= 6.5) {
  wallBuilder.box(-HALF_W + 0.12, CEIL_H * 0.5, z, 0.24, CEIL_H, 0.34, 0.15, 1);
  wallBuilder.box(HALF_W - 0.12, CEIL_H * 0.5, z, 0.24, CEIL_H, 0.34, 0.15, 1);
  metalBuilder.box(0, CEIL_H - 0.12, z, HALF_W * 2 - 0.08, 0.22, 0.28, 2, 0.2);
}

// Continuous ceiling pipes & wall handrails
metalBuilder.box(-HALF_W + 0.36, CEIL_H - 0.26, (Z_START + Z_END) * 0.5, 0.1, 0.1, Z_START - Z_END, 0.2, 8);
metalBuilder.box(-HALF_W + 0.56, CEIL_H - 0.34, (Z_START + Z_END) * 0.5, 0.07, 0.07, Z_START - Z_END, 0.2, 8);
metalBuilder.box(HALF_W - 0.38, CEIL_H - 0.24, (Z_START + Z_END) * 0.5, 0.09, 0.09, Z_START - Z_END, 0.2, 8);
metalBuilder.box(-HALF_W + 0.06, 1.05, (Z_START + Z_END) * 0.5, 0.08, 0.08, Z_START - Z_END, 0.2, 12);
metalBuilder.box(HALF_W - 0.06, 1.05, (Z_START + Z_END) * 0.5, 0.08, 0.08, Z_START - Z_END, 0.2, 12);

// Two corridor benches + small stools for the 3 micro-cassette tapes
propBuilder.box(-1.72, 0.42, -13.5, 0.62, 0.08, 1.85);
propBuilder.box(-1.9, 0.21, -12.75, 0.12, 0.42, 0.12);
propBuilder.box(-1.54, 0.21, -12.75, 0.12, 0.42, 0.12);
propBuilder.box(-1.9, 0.21, -14.25, 0.12, 0.42, 0.12);
propBuilder.box(-1.54, 0.21, -14.25, 0.12, 0.42, 0.12);

propBuilder.box(1.74, 0.42, -33.2, 0.6, 0.08, 1.7);
propBuilder.box(1.56, 0.21, -32.5, 0.12, 0.42, 0.12);
propBuilder.box(1.92, 0.21, -32.5, 0.12, 0.42, 0.12);
propBuilder.box(1.56, 0.21, -33.9, 0.12, 0.42, 0.12);
propBuilder.box(1.92, 0.21, -33.9, 0.12, 0.42, 0.12);

for (const tape of TAPES) {
  propBuilder.box(tape.x, 0.34, tape.z, 0.44, 0.68, 0.44);
}

// Fallen ceiling tiles & debris on the floor
const debris = [
  [-0.9, -6.2, 0.52, 0.04, 0.44],
  [0.7, -14.8, 0.6, 0.035, 0.48],
  [-0.35, -22.5, 0.48, 0.04, 0.38],
  [0.95, -29.0, 0.55, 0.04, 0.5],
  [-0.8, -35.2, 0.46, 0.04, 0.42],
];
for (const [dx, dz, sx, sy, sz] of debris) {
  propBuilder.box(dx, sy * 0.5, dz, sx, sy, sz);
}

// Hanging light fixture housings
for (const f of LIGHT_FIXTURES) {
  metalBuilder.box(0, CEIL_H - 0.16, f.z, 0.05, 0.32, 0.05);
  metalBuilder.box(0, CEIL_H - 0.34, f.z, 1.38, 0.07, 0.22);
}

const meshWall = wallBuilder.upload(gl);
const meshFloor = floorBuilder.upload(gl);
const meshCeil = ceilBuilder.upload(gl);
const meshMetal = metalBuilder.upload(gl);
const meshProps = propBuilder.upload(gl);

// Single unit door slab (hinged at origin for Door 404 ajar angle!)
const doorSlabBuilder = new MeshBuilder();
doorSlabBuilder.quad([0, 0, 0], [1.14, 0, 0], [1.14, 2.38, 0], [0, 2.38, 0], [0, 0, 1], 1, 1);
doorSlabBuilder.quad([1.14, 0, -0.06], [0, 0, -0.06], [0, 2.38, -0.06], [1.14, 2.38, -0.06], [0, 0, -1], 1, 1);
const meshDoor = doorSlabBuilder.upload(gl);

// Simple box for light tubes, tapes, Room 404 warm crack
const bulbBuilder = new MeshBuilder();
bulbBuilder.box(0, 0, 0, 1.24, 0.055, 0.09);
const meshBulb = bulbBuilder.upload(gl);

const tapeBuilder = new MeshBuilder();
tapeBuilder.box(0, 0, 0, 0.2, 0.06, 0.13);
const meshTape = tapeBuilder.upload(gl);

const crackBuilder = new MeshBuilder();
crackBuilder.quad([0, 0, -0.6], [0, 0, 0.6], [0, 2.42, 0.6], [0, 2.42, -0.6], [-1, 0, 0], 1, 1);
const meshCrack = crackBuilder.upload(gl);

// Entity quad (centered bottom at y = 0)
const watcherPos = new Float32Array([
  -0.68, 0.0, 0.0,
   0.68, 0.0, 0.0,
   0.68, 2.42, 0.0,
  -0.68, 0.0, 0.0,
   0.68, 2.42, 0.0,
  -0.68, 2.42, 0.0,
]);
const watcherUv = new Float32Array([
  0, 0, 1, 0, 1, 1,
  0, 0, 1, 1, 0, 1,
]);
const watcherVao = gl.createVertexArray();
gl.bindVertexArray(watcherVao);
let buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, watcherPos, gl.STATIC_DRAW);
gl.enableVertexAttribArray(0);
gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, watcherUv, gl.STATIC_DRAW);
gl.enableVertexAttribArray(1);
gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
gl.bindVertexArray(null);

// Volumetric overhead light cone (soft translucent pyramid)
const conePos = new Float32Array([
  -0.6, 3.0, -0.1,  0.6, 3.0, -0.1,  1.8, 0.05, 1.3,
  -0.6, 3.0, -0.1,  1.8, 0.05, 1.3, -1.8, 0.05, 1.3,
  -0.6, 3.0,  0.1,  1.8, 0.05, -1.3, 0.6, 3.0,  0.1,
  -0.6, 3.0,  0.1, -1.8, 0.05, -1.3, 1.8, 0.05, -1.3,
]);
const coneUv = new Float32Array(conePos.length / 3 * 2);
const coneVao = gl.createVertexArray();
gl.bindVertexArray(coneVao);
buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, conePos, gl.STATIC_DRAW);
gl.enableVertexAttribArray(0);
gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, coneUv, gl.STATIC_DRAW);
gl.enableVertexAttribArray(1);
gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
gl.bindVertexArray(null);

// Dust motes
const dustCount = 260;
const dustData = new Float32Array(dustCount * 3);
for (let i = 0; i < dustCount; i++) {
  dustData[i * 3] = (Math.random() - 0.5) * (HALF_W * 2 - 0.4);
  dustData[i * 3 + 1] = 0.25 + Math.random() * (CEIL_H - 0.5);
  dustData[i * 3 + 2] = Z_END + Math.random() * (Z_START - Z_END);
}
const dustVao = gl.createVertexArray();
gl.bindVertexArray(dustVao);
buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, dustData, gl.STATIC_DRAW);
gl.enableVertexAttribArray(0);
gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
gl.bindVertexArray(null);

// Door placements along corridor
const DOORS = [
  { label: "401", x: -HALF_W + 0.04, z: -5.2, rotY: Math.PI * 0.5 },
  { label: "402", x: HALF_W - 0.04, z: -11.8, rotY: -Math.PI * 0.5 },
  { label: "403", x: -HALF_W + 0.04, z: -17.4, rotY: Math.PI * 0.5 },
  { label: "404", x: HALF_W - 0.04, z: -26.5, rotY: -Math.PI * 0.5 - 0.34, ajar: true },
  { label: "405", x: -HALF_W + 0.04, z: -30.0, rotY: Math.PI * 0.5 },
  { label: "406", x: HALF_W - 0.04, z: -36.0, rotY: -Math.PI * 0.5 },
];

/* ---------------- Player / Camera / Game State ---------------- */
const state = {
  started: false,
  ended: false,
  mode: "walk", // "walk" | "orbit"
  camPos: [0, 1.58, 0.8],
  yaw: 0, // 0 faces -Z down corridor
  pitch: -0.02,
  bobPhase: 0,
  stepSide: 0,
  flashlightOn: true,
  battery: 1.0,
  tapesFound: 0,
  elapsedSec: 0,
  watcherZ: -29.5,
  watcherAlpha: 0.0,
  watcherCooldown: 0,
  shiningTimer: 0,
  tension: 0.1,
  staticBurst: 0,
  toastTimer: 0,
  keys: new Set(),
  dragging: false,
  lastMouseX: 0,
  lastMouseY: 0,
};

function resetExperience(mode = "walk") {
  state.ended = false;
  state.mode = mode;
  state.camPos = [0, 1.58, 0.8];
  state.yaw = 0;
  state.pitch = -0.02;
  state.flashlightOn = true;
  state.battery = 1.0;
  state.tapesFound = 0;
  state.elapsedSec = 0;
  state.watcherZ = -29.5;
  state.watcherCooldown = 0;
  state.shiningTimer = 0;
  state.tension = 0.08;
  state.staticBurst = 0;
  for (const t of TAPES) t.collected = false;
  hudObjective.textContent = "TAPES RECOVERED: 0 / 3";
  btnMode.textContent = mode === "walk" ? "Mode: Walk" : "Mode: Orbit";
  endingModal.classList.remove("open");
}

function showToast(label, text, duration = 6.2) {
  toastLabel.textContent = label;
  toastText.textContent = text;
  statusToast.classList.add("visible");
  state.toastTimer = duration;
}

/* ---------------- Uniform Helpers ---------------- */
const litLoc = {};
[
  "uProj", "uView", "uModel", "uTex", "uTint", "uGloss", "uEmissive",
  "uEmissiveColor", "uUseAlphaWetness", "uCamPos", "uFlashPos", "uFlashDir",
  "uFlashOn", "uFogColor", "uFogDensity",
].forEach((n) => (litLoc[n] = gl.getUniformLocation(litProg, n)));
litLoc.uLightPos = gl.getUniformLocation(litProg, "uLightPos[0]");
litLoc.uLightColor = gl.getUniformLocation(litProg, "uLightColor[0]");
litLoc.uLightInt = gl.getUniformLocation(litProg, "uLightInt[0]");

const unlitLoc = {
  uProj: gl.getUniformLocation(unlitProg, "uProj"),
  uView: gl.getUniformLocation(unlitProg, "uView"),
  uModel: gl.getUniformLocation(unlitProg, "uModel"),
  uTex: gl.getUniformLocation(unlitProg, "uTex"),
  uColor: gl.getUniformLocation(unlitProg, "uColor"),
  uUseTex: gl.getUniformLocation(unlitProg, "uUseTex"),
  uFogDensity: gl.getUniformLocation(unlitProg, "uFogDensity"),
};

const dustLoc = {
  uProj: gl.getUniformLocation(dustProg, "uProj"),
  uView: gl.getUniformLocation(dustProg, "uView"),
  uTime: gl.getUniformLocation(dustProg, "uTime"),
};

/* ---------------- Input Binding ---------------- */
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.floor(window.innerWidth * dpr);
  const h = Math.floor(window.innerHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    gl.viewport(0, 0, w, h);
  }
}
window.addEventListener("resize", resize);
resize();

window.addEventListener("keydown", (e) => {
  const code = e.code;
  state.keys.add(code);
  if (!state.started || galleryModal.classList.contains("open") || endingModal.classList.contains("open")) return;

  if (code === "KeyF") {
    state.flashlightOn = !state.flashlightOn && state.battery > 0.04;
    audio.playClick();
  } else if (code === "KeyE") {
    tryInteract();
  }
});

window.addEventListener("keyup", (e) => state.keys.delete(e.code));

canvas.addEventListener("mousedown", (e) => {
  if (!state.started || state.mode !== "walk") return;
  audio.init();
  state.dragging = true;
  state.lastMouseX = e.clientX;
  state.lastMouseY = e.clientY;
});

window.addEventListener("mouseup", () => {
  state.dragging = false;
});

window.addEventListener("mousemove", (e) => {
  if (!state.started || state.mode !== "walk") return;
  if (document.pointerLockElement === canvas) {
    state.yaw -= e.movementX * 0.0024;
    state.pitch = Math.max(-0.55, Math.min(0.55, state.pitch - e.movementY * 0.0022));
  } else if (state.dragging) {
    const dx = e.clientX - state.lastMouseX;
    const dy = e.clientY - state.lastMouseY;
    state.lastMouseX = e.clientX;
    state.lastMouseY = e.clientY;
    state.yaw -= dx * 0.0042;
    state.pitch = Math.max(-0.55, Math.min(0.55, state.pitch - dy * 0.0036));
  }
});

// Touch look support
canvas.addEventListener("touchstart", (e) => {
  if (!state.started || state.mode !== "walk" || !e.touches.length) return;
  audio.init();
  state.dragging = true;
  state.lastMouseX = e.touches[0].clientX;
  state.lastMouseY = e.touches[0].clientY;
}, { passive: true });

canvas.addEventListener("touchmove", (e) => {
  if (!state.dragging || !e.touches.length) return;
  const dx = e.touches[0].clientX - state.lastMouseX;
  const dy = e.touches[0].clientY - state.lastMouseY;
  state.lastMouseX = e.touches[0].clientX;
  state.lastMouseY = e.touches[0].clientY;
  state.yaw -= dx * 0.005;
  state.pitch = Math.max(-0.55, Math.min(0.55, state.pitch - dy * 0.004));
}, { passive: true });

canvas.addEventListener("touchend", () => {
  state.dragging = false;
});

function enterExperience(mode) {
  audio.init();
  audio.playClick();
  resetExperience(mode);
  state.started = true;
  titleOverlay.classList.add("hidden");
  hud.classList.add("visible");
  crosshair.classList.toggle("visible", mode === "walk");
  if (mode === "walk") {
    showToast("03:17 AM — FLOOR 4", "Follow the buzzing lamps. Recover all 3 cassette tapes and unlatch Room 404.", 5.2);
  } else {
    showToast("CINEMA ORBIT", "Autonomous camera dolly active. Switch to Walk anytime to explore manually.", 4.2);
  }
}

document.getElementById("btn-enter").addEventListener("click", () => enterExperience("walk"));
document.getElementById("btn-orbit-start").addEventListener("click", () => enterExperience("orbit"));
document.getElementById("btn-open-gallery").addEventListener("click", () => galleryModal.classList.add("open"));
document.getElementById("btn-gallery-hud").addEventListener("click", () => galleryModal.classList.add("open"));
document.getElementById("btn-close-gallery").addEventListener("click", () => galleryModal.classList.remove("open"));
document.getElementById("btn-ending-gallery").addEventListener("click", () => {
  endingModal.classList.remove("open");
  galleryModal.classList.add("open");
});
document.getElementById("btn-replay").addEventListener("click", () => enterExperience("walk"));
document.getElementById("btn-menu").addEventListener("click", () => {
  state.started = false;
  titleOverlay.classList.remove("hidden");
  hud.classList.remove("visible");
  crosshair.classList.remove("visible");
  interactPrompt.classList.remove("visible");
});
btnMode.addEventListener("click", () => {
  state.mode = state.mode === "walk" ? "orbit" : "walk";
  btnMode.textContent = state.mode === "walk" ? "Mode: Walk" : "Mode: Orbit";
  crosshair.classList.toggle("visible", state.mode === "walk");
  audio.playClick();
});
btnMute.addEventListener("click", () => {
  audio.init();
  const muted = audio.toggleMute();
  btnMute.textContent = muted ? "Audio: Off" : "Audio: On";
});

function getNearbyInteractable() {
  for (const t of TAPES) {
    if (t.collected) continue;
    const d = Math.hypot(state.camPos[0] - t.x, state.camPos[2] - t.z);
    if (d < 2.2) return { type: "tape", item: t };
  }
  const dDoor = Math.hypot(state.camPos[0] - DOOR_404_POS.x, state.camPos[2] - DOOR_404_POS.z);
  if (dDoor < 2.8) return { type: "door404" };
  return null;
}

function tryInteract() {
  const target = getNearbyInteractable();
  if (!target) return;
  if (target.type === "tape") {
    target.item.collected = true;
    state.tapesFound++;
    hudObjective.textContent = `TAPES RECOVERED: ${state.tapesFound} / 3`;
    audio.playTapePickup();
    showToast(target.item.label, target.item.text, 7.0);
    // Picking up a tape raises dread and moves The Pale Watcher closer briefly
    state.watcherZ = Math.min(state.camPos[2] - 12.0, -34.0 + state.tapesFound * 4.5);
    state.watcherCooldown = 0;
    state.staticBurst = 0.72;
  } else if (target.type === "door404") {
    if (state.tapesFound < 3) {
      audio.playClick();
      showToast("DOOR 404 — LOCKED", `Recover ${3 - state.tapesFound} more cassette tape${3 - state.tapesFound === 1 ? "" : "s"} to release the deadbolt.`, 4.2);
    } else {
      audio.playStinger();
      state.ended = true;
      state.staticBurst = 1.0;
      endingModal.classList.add("open");
    }
  }
}

/* ---------------- Render Loop ---------------- */
let lastTime = performance.now();

function computeLightFlicker(t, seed) {
  const slow = Math.sin(t * 2.1 + seed) * 0.5 + 0.5;
  const stutter = Math.sin(t * 17.3 + seed * 3.1) * Math.sin(t * 7.9 + seed);
  let f = 0.92 - (slow > 0.86 ? 0.32 : 0.0);
  if (stutter > 0.72) f *= 0.22;
  if (Math.sin(t * 0.43 + seed) > 0.94) f *= 0.14;
  return f;
}

function drawLit(mesh, tex, model, opts = {}) {
  gl.bindVertexArray(mesh.vao);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform1i(litLoc.uTex, 0);
  gl.uniformMatrix4fv(litLoc.uModel, false, model);
  gl.uniform3fv(litLoc.uTint, opts.tint || [1, 1, 1]);
  gl.uniform1f(litLoc.uGloss, opts.gloss ?? 0.08);
  gl.uniform1f(litLoc.uEmissive, opts.emissive ?? 0.0);
  gl.uniform3fv(litLoc.uEmissiveColor, opts.emissiveColor || [0, 0, 0]);
  gl.uniform1i(litLoc.uUseAlphaWetness, opts.wetness ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) * 0.001);
  lastTime = now;
  const t = now * 0.001;

  // Update movement & story
  let moving = false;
  let sprinting = false;
  if (state.started && !state.ended && !galleryModal.classList.contains("open")) {
    state.elapsedSec += dt;
    // Update subtle horror clock starting at 03:17:00
    const totalSec = Math.floor(state.elapsedSec);
    const min = 17 + Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    hudClock.textContent = `03:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")} AM`;

    if (state.mode === "walk") {
      const fwd = (state.keys.has("KeyW") || state.keys.has("ArrowUp") ? 1 : 0) - (state.keys.has("KeyS") || state.keys.has("ArrowDown") ? 1 : 0);
      const strafe = (state.keys.has("KeyD") || state.keys.has("ArrowRight") ? 1 : 0) - (state.keys.has("KeyA") || state.keys.has("ArrowLeft") ? 1 : 0);
      sprinting = state.keys.has("ShiftLeft") || state.keys.has("ShiftRight");
      const speed = sprinting ? 4.4 : 2.55;

      if (fwd !== 0 || strafe !== 0) {
        moving = true;
        const len = Math.hypot(fwd, strafe);
        const nf = fwd / len;
        const ns = strafe / len;
        const sinY = Math.sin(state.yaw);
        const cosY = Math.cos(state.yaw);
        const vx = (-sinY * nf + cosY * ns) * speed;
        const vz = (-cosY * nf - sinY * ns) * speed;
        state.camPos[0] = Math.max(-HALF_W + 0.58, Math.min(HALF_W - 0.58, state.camPos[0] + vx * dt));
        state.camPos[2] = Math.max(Z_END + 2.4, Math.min(Z_START - 1.1, state.camPos[2] + vz * dt));
      }

      // Camera bob & footstep trigger
      if (moving) {
        state.bobPhase += dt * (sprinting ? 12.2 : 7.8);
        const stepCheck = Math.sin(state.bobPhase);
        if (stepCheck < -0.9 && state.stepSide === 0) {
          state.stepSide = 1;
          audio.playFootstep(sprinting);
        } else if (stepCheck > 0.2) {
          state.stepSide = 0;
        }
      } else {
        state.bobPhase += dt * 1.4;
      }

      // Zone label update
      if (state.camPos[2] > -12) hudZone.textContent = "WING B — ENTRY THRESHOLD";
      else if (state.camPos[2] > -23) hudZone.textContent = "WING B — OBSERVATION HALL";
      else if (state.camPos[2] > -31) hudZone.textContent = "WING B — ROOM 404 SECTOR";
      else hudZone.textContent = "WING B — DEAD END";

      // Interact prompt
      const target = getNearbyInteractable();
      if (target) {
        crosshair.classList.add("active");
        interactPrompt.classList.add("visible");
        interactPrompt.textContent = target.type === "tape"
          ? `[E] Inspect ${target.item.label}`
          : state.tapesFound >= 3
            ? "[E] Unlatch Door 404"
            : "[E] Door 404 (Locked)";
      } else {
        crosshair.classList.remove("active");
        interactPrompt.classList.remove("visible");
      }
    } else {
      // Smooth cinema orbit / dolly showcase
      state.camPos[0] = Math.sin(t * 0.22) * 0.72;
      state.camPos[1] = 1.52 + Math.sin(t * 0.45) * 0.08;
      state.camPos[2] = -14.0 + Math.cos(t * 0.14) * 14.2;
      state.yaw = Math.sin(t * 0.18) * 0.24;
      state.pitch = -0.02 + Math.sin(t * 0.31) * 0.03;
      interactPrompt.classList.remove("visible");
    }

    // Flashlight battery dynamics
    if (state.flashlightOn) {
      state.battery = Math.max(0.0, state.battery - dt * 0.008);
      if (state.battery <= 0.01) state.flashlightOn = false;
    } else {
      state.battery = Math.min(1.0, state.battery + dt * 0.028);
    }
    batteryFill.style.width = `${Math.round(state.battery * 100)}%`;
    batteryFill.style.backgroundColor = state.battery < 0.25 ? "#8f3128" : "#d48c46";

    if (state.toastTimer > 0) {
      state.toastTimer -= dt;
      if (state.toastTimer <= 0) statusToast.classList.remove("visible");
    }
  } else if (!state.started) {
    // Gentle background corridor drift behind landing overlay
    state.camPos = [Math.sin(t * 0.18) * 0.35, 1.56, -2.5 + Math.cos(t * 0.12) * 3.0];
    state.yaw = Math.sin(t * 0.15) * 0.09;
    state.pitch = -0.01;
  }

  // Forward look vector
  const cp = Math.cos(state.pitch);
  const lookDir = [-Math.sin(state.yaw) * cp, Math.sin(state.pitch), -Math.cos(state.yaw) * cp];
  const bobY = moving ? Math.sin(state.bobPhase) * (sprinting ? 0.06 : 0.032) : Math.sin(t * 1.1) * 0.012;
  const eye = [state.camPos[0], state.camPos[1] + bobY, state.camPos[2]];
  const center = [eye[0] + lookDir[0] * 4, eye[1] + lookDir[1] * 4, eye[2] + lookDir[2] * 4];

  // Update The Pale Watcher haunting behavior
  let distToWatcher = Math.abs(eye[2] - state.watcherZ);
  if (state.started && !state.ended) {
    if (state.watcherCooldown > 0) {
      state.watcherCooldown -= dt;
      state.watcherAlpha = Math.max(0, state.watcherAlpha - dt * 1.8);
    } else {
      state.watcherAlpha = Math.min(0.88, state.watcherAlpha + dt * 0.35);
      // Creeps closer slowly when deeper down corridor
      const targetApproach = Math.min(0.75, 0.25 + state.tapesFound * 0.18);
      if (distToWatcher > 6.2) state.watcherZ += dt * targetApproach;

      // If player shines flashlight directly at it, it flickers and retreats
      const toW = [0 - eye[0], 1.4 - eye[1], state.watcherZ - eye[2]];
      const toWLen = Math.hypot(toW[0], toW[1], toW[2]) || 1;
      const aimDot = (toW[0] * lookDir[0] + toW[1] * lookDir[1] + toW[2] * lookDir[2]) / toWLen;
      if (state.flashlightOn && aimDot > 0.91 && toWLen < 19.0) {
        state.shiningTimer += dt;
        state.staticBurst = Math.max(state.staticBurst, 0.18);
        if (state.shiningTimer > 1.35) {
          audio.playStinger();
          state.watcherZ = Math.max(Z_END + 4.0, eye[2] - 20.0);
          state.watcherCooldown = 6.5;
          state.shiningTimer = 0;
          state.staticBurst = 0.85;
        }
      } else {
        state.shiningTimer = Math.max(0, state.shiningTimer - dt * 0.8);
      }
    }
    distToWatcher = Math.abs(eye[2] - state.watcherZ);
    state.tension = Math.max(0.08, Math.min(1.0, (1.0 - distToWatcher / 26.0) * 0.9 + state.tapesFound * 0.12));
  } else {
    state.watcherZ = -26.5;
    state.watcherAlpha = 0.62 + Math.sin(t * 1.4) * 0.1;
  }

  state.staticBurst = Math.max(0, state.staticBurst - dt * 2.2);
  fearPulse.style.opacity = String(state.started ? Math.max(0, (state.tension - 0.25) * 0.72) : 0);
  staticFlash.style.opacity = String(state.staticBurst * 0.65);

  // Light array setup (5 corridor fixtures + Room 404 warm doorway spill)
  const lPos = new Float32Array(18);
  const lCol = new Float32Array(18);
  const lInt = new Float32Array(6);
  let avgFlicker = 0;
  for (let i = 0; i < 5; i++) {
    const f = LIGHT_FIXTURES[i];
    const flick = computeLightFlicker(t, f.flickerSeed);
    avgFlicker += flick;
    lPos[i * 3] = 0;
    lPos[i * 3 + 1] = CEIL_H - 0.45;
    lPos[i * 3 + 2] = f.z;
    lCol[i * 3] = f.color[0];
    lCol[i * 3 + 1] = f.color[1];
    lCol[i * 3 + 2] = f.color[2];
    lInt[i] = f.baseInt * flick;
  }
  avgFlicker /= 5;
  // Light #6: warm eerie glow spilling from ajar Room 404
  lPos[15] = DOOR_404_POS.x - 0.2;
  lPos[16] = 1.4;
  lPos[17] = DOOR_404_POS.z;
  lCol[15] = 1.0;
  lCol[16] = 0.58;
  lCol[17] = 0.24;
  lInt[5] = 1.8 + Math.sin(t * 3.1) * 0.35;

  audio.update(state.tension, avgFlicker);

  // Camera matrices
  const aspect = canvas.width / Math.max(1, canvas.height);
  const proj = Mat4.perspective((62 * Math.PI) / 180, aspect, 0.12, 65.0);
  const view = Mat4.lookAt(eye, center, [0, 1, 0]);
  const identity = Mat4.identity();

  const flashStrength = state.flashlightOn
    ? (state.battery < 0.2 ? (Math.sin(t * 28.0) > 0.2 ? 0.8 : 0.2) : 1.0)
    : 0.0;

  // Render pass
  const fogColor = [0.04, 0.068, 0.072];
  const fogDensity = 0.056;

  gl.enable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  gl.clearColor(fogColor[0], fogColor[1], fogColor[2], 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  gl.useProgram(litProg);
  gl.uniformMatrix4fv(litLoc.uProj, false, proj);
  gl.uniformMatrix4fv(litLoc.uView, false, view);
  gl.uniform3fv(litLoc.uCamPos, eye);
  gl.uniform3fv(litLoc.uFlashPos, [eye[0] + 0.16, eye[1] - 0.14, eye[2]]);
  gl.uniform3fv(litLoc.uFlashDir, lookDir);
  gl.uniform1f(litLoc.uFlashOn, flashStrength);
  gl.uniform3fv(litLoc.uLightPos, lPos);
  gl.uniform3fv(litLoc.uLightColor, lCol);
  gl.uniform1fv(litLoc.uLightInt, lInt);
  gl.uniform3fv(litLoc.uFogColor, fogColor);
  gl.uniform1f(litLoc.uFogDensity, fogDensity);

  // Static architecture
  drawLit(meshWall, texWall, identity, { gloss: 0.05 });
  drawLit(meshFloor, texFloor, identity, { gloss: 0.16, wetness: true });
  drawLit(meshCeil, texCeil, identity, { gloss: 0.02 });
  drawLit(meshMetal, texMetal, identity, { gloss: 0.28 });
  drawLit(meshProps, texMetal, identity, { tint: [0.68, 0.62, 0.56], gloss: 0.06 });

  // Doors (Door 404 slightly ajar with amber spillover!)
  for (const d of DOORS) {
    const hingeZ = d.rotY > 0 ? d.z + 0.57 : d.z - 0.57;
    const m = Mat4.translateRotateY(d.x, 0, hingeZ, d.rotY);
    drawLit(meshDoor, doorTextures[d.label], m, { gloss: 0.09 });
  }
  drawLit(meshCrack, texWhite, Mat4.translateRotateY(HALF_W - 0.02, 0, DOOR_404_POS.z, 0), {
    emissive: 1.5 + Math.sin(t * 2.8) * 0.28,
    emissiveColor: [0.95, 0.52, 0.18],
  });

  // Emissive fluorescent bulbs
  for (let i = 0; i < 5; i++) {
    const f = LIGHT_FIXTURES[i];
    const flick = lInt[i] / f.baseInt;
    const m = Mat4.translateRotateY(0, CEIL_H - 0.39, f.z, 0);
    drawLit(meshBulb, texWhite, m, {
      emissive: 2.2 * Math.max(0.08, flick),
      emissiveColor: f.color,
    });
  }

  // Collectible micro-cassette tapes
  for (const tape of TAPES) {
    if (tape.collected) continue;
    const bob = Math.sin(t * 3.0 + tape.id) * 0.03;
    const m = Mat4.translateRotateY(tape.x, tape.y + bob, tape.z, t * 0.7 + tape.id);
    drawLit(meshTape, texWhite, m, {
      tint: [0.9, 0.68, 0.4],
      emissive: 0.95 + Math.sin(t * 4.5 + tape.id) * 0.25,
      emissiveColor: [0.92, 0.56, 0.22],
      gloss: 0.35,
    });
  }

  // Transparent pass: volumetric light cones, The Pale Watcher, and floating dust
  gl.enable(gl.BLEND);
  gl.depthMask(false);
  gl.useProgram(unlitProg);
  gl.uniformMatrix4fv(unlitLoc.uProj, false, proj);
  gl.uniformMatrix4fv(unlitLoc.uView, false, view);
  gl.uniform1f(unlitLoc.uFogDensity, fogDensity);

  // Additive soft light cones
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  gl.bindVertexArray(coneVao);
  gl.uniform1f(unlitLoc.uUseTex, 0.0);
  for (let i = 0; i < 5; i++) {
    const f = LIGHT_FIXTURES[i];
    const flick = lInt[i] / f.baseInt;
    gl.uniformMatrix4fv(unlitLoc.uModel, false, Mat4.translateRotateY(0, 0, f.z, 0));
    gl.uniform4f(unlitLoc.uColor, f.color[0], f.color[1], f.color[2], 0.032 * flick);
    gl.drawArrays(gl.TRIANGLES, 0, 12);
  }

  // Alpha-blended Pale Watcher silhouette
  if (state.watcherAlpha > 0.02) {
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(watcherVao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texWatcher);
    gl.uniform1i(unlitLoc.uTex, 0);
    gl.uniform1f(unlitLoc.uUseTex, 1.0);
    const swayX = Math.sin(t * 0.9) * 0.14;
    const wYaw = Math.atan2(eye[0] - swayX, eye[2] - state.watcherZ);
    gl.uniformMatrix4fv(unlitLoc.uModel, false, Mat4.translateRotateY(swayX, 0.02, state.watcherZ, wYaw));
    gl.uniform4f(unlitLoc.uColor, 0.85, 0.92, 0.88, state.watcherAlpha);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  // Drifting dust motes
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  gl.useProgram(dustProg);
  gl.uniformMatrix4fv(dustLoc.uProj, false, proj);
  gl.uniformMatrix4fv(dustLoc.uView, false, view);
  gl.uniform1f(dustLoc.uTime, t);
  gl.bindVertexArray(dustVao);
  gl.drawArrays(gl.POINTS, 0, dustCount);

  gl.depthMask(true);
  gl.disable(gl.BLEND);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
