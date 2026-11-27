import * as THREE from "three";

/**
 * Generates seamless 512x512 procedural Ripstop / Cordura nylon PBR textures
 * (albedo tint variation, normal map, and roughness map) for photorealistic garment cloth.
 */
export function createRipstopTextures({
  baseHex = "#3a4538",
  gridHex = "#293127",
  repeat = [6, 6],
  quilted = false,
} = {}) {
  const size = 512;

  // 1. Albedo Canvas
  const albedoCanvas = document.createElement("canvas");
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const actx = albedoCanvas.getContext("2d");

  actx.fillStyle = baseHex;
  actx.fillRect(0, 0, size, size);

  // Micro twill / weave noise
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = ((Math.sin(x * 0.7 + y * 0.35) + Math.cos(x * 0.35 - y * 0.7)) * 0.5 + 1) * 0.5;
      actx.fillStyle = n > 0.52 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.045)";
      actx.fillRect(x, y, 2, 2);
    }
  }

  // Ripstop grid reinforcement threads
  actx.strokeStyle = gridHex;
  actx.lineWidth = 1.5;
  actx.globalAlpha = 0.28;
  const step = 32;
  for (let i = 0; i <= size; i += step) {
    actx.beginPath();
    actx.moveTo(i, 0);
    actx.lineTo(i, size);
    actx.stroke();

    actx.beginPath();
    actx.moveTo(0, i);
    actx.lineTo(size, i);
    actx.stroke();
  }
  actx.globalAlpha = 1;

  if (quilted) {
    actx.strokeStyle = "rgba(0,0,0,0.18)";
    actx.lineWidth = 3;
    for (let y = 64; y < size; y += 128) {
      actx.beginPath();
      actx.moveTo(0, y);
      actx.lineTo(size, y);
      actx.stroke();
    }
  }

  // 2. Normal Canvas (R=128, G=128, B=255 neutral)
  const normalCanvas = document.createElement("canvas");
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nctx = normalCanvas.getContext("2d");
  const imgData = nctx.createImageData(size, size);
  const data = imgData.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      // Twill weave micro slopes
      const wx = Math.cos(x * 1.15 + y * 0.55) * 18;
      const wy = Math.sin(y * 1.15 - x * 0.55) * 18;
      // Ripstop thicker thread ridge
      const rx = x % step < 2 ? -28 : x % step === 2 ? 28 : 0;
      const ry = y % step < 2 ? -28 : y % step === 2 ? 28 : 0;
      // Optional quilted horizontal baffle tuck
      const qy = quilted ? Math.cos((y / 128) * Math.PI * 2) * 26 : 0;

      data[idx] = Math.max(0, Math.min(255, 128 + wx + rx));
      data[idx + 1] = Math.max(0, Math.min(255, 128 + wy + ry + qy));
      data[idx + 2] = 242;
      data[idx + 3] = 255;
    }
  }
  nctx.putImageData(imgData, 0, 0);

  // 3. Roughness Canvas
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext("2d");
  rctx.fillStyle = quilted ? "#8a8a8a" : "#c8c8c8";
  rctx.fillRect(0, 0, size, size);
  rctx.strokeStyle = quilted ? "#5a5a5a" : "#9c9c9c";
  rctx.lineWidth = 2;
  for (let i = 0; i <= size; i += step) {
    rctx.beginPath();
    rctx.moveTo(i, 0);
    rctx.lineTo(i, size);
    rctx.stroke();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = new THREE.CanvasTexture(normalCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);

  [map, normalMap, roughnessMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.anisotropy = 8;
  });

  return { map, normalMap, roughnessMap };
}

/**
 * Generates diamond-quilted aluminized Mylar/aerogel thermal lining textures.
 */
export function createQuiltedFoilTextures() {
  const size = 256;
  const albedo = document.createElement("canvas");
  albedo.width = size;
  albedo.height = size;
  const actx = albedo.getContext("2d");

  const grad = actx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, "#d8dee9");
  grad.addColorStop(0.5, "#f1f5f9");
  grad.addColorStop(1, "#cbd5e1");
  actx.fillStyle = grad;
  actx.fillRect(0, 0, size, size);

  actx.strokeStyle = "rgba(71, 85, 105, 0.45)";
  actx.lineWidth = 2;
  const step = 32;
  for (let i = -size; i < size * 2; i += step) {
    actx.beginPath();
    actx.moveTo(i, 0);
    actx.lineTo(i + size, size);
    actx.stroke();
    actx.beginPath();
    actx.moveTo(i + size, 0);
    actx.lineTo(i, size);
    actx.stroke();
  }

  const normal = document.createElement("canvas");
  normal.width = size;
  normal.height = size;
  const nctx = normal.getContext("2d");
  const img = nctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const u = ((x + y) % step) / step;
      const v = (((x - y) % step) + step) % step / step;
      const dx = Math.sin(u * Math.PI * 2) * 38 + Math.sin(v * Math.PI * 2) * 26;
      const dy = Math.sin(u * Math.PI * 2) * 38 - Math.sin(v * Math.PI * 2) * 26;
      d[idx] = Math.max(0, Math.min(255, 128 + dx));
      d[idx + 1] = Math.max(0, Math.min(255, 128 + dy));
      d[idx + 2] = 235;
      d[idx + 3] = 255;
    }
  }
  nctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = new THREE.CanvasTexture(normal);
  [map, normalMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2.5, 2.5);
  });
  return { map, normalMap };
}

/**
 * Generates 3M SOLAS prismatic honeycomb retro-reflective tape textures.
 */
export function createSolasTapeTextures() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.5;
  const s = 24;
  for (let y = 0; y < size; y += s) {
    for (let x = 0; x < size; x += s) {
      const ox = (Math.floor(y / s) % 2) * (s * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + ox, y);
      ctx.lineTo(x + ox + s * 0.5, y + s * 0.45);
      ctx.lineTo(x + ox, y + s * 0.9);
      ctx.lineTo(x + ox - s * 0.5, y + s * 0.45);
      ctx.closePath();
      ctx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 1.5);
  return map;
}

/**
 * Generates 3D air-mesh and perforated armor textures with alpha holes.
 */
export function createMeshPocketTexture() {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#181c22";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#05070a";
  const step = 16;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const ox = (Math.floor(y / step) % 2) * (step / 2);
      ctx.beginPath();
      ctx.arc((x + ox) % size, y + step / 2, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const alphaC = document.createElement("canvas");
  alphaC.width = size;
  alphaC.height = size;
  const actx = alphaC.getContext("2d");
  actx.fillStyle = "#ffffff";
  actx.fillRect(0, 0, size, size);
  actx.fillStyle = "#222222";
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const ox = (Math.floor(y / step) % 2) * (step / 2);
      actx.beginPath();
      actx.arc((x + ox) % size, y + step / 2, 4.4, 0, Math.PI * 2);
      actx.fill();
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const alphaMap = new THREE.CanvasTexture(alphaC);
  [map, alphaMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3.5, 4.5);
  });
  return { map, alphaMap };
}

/**
 * Generates a soft studio radial floor shadow texture for pure white cyclorama grounding.
 */
export function createStudioShadowTexture() {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(size / 2, size / 2, 16, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(15, 23, 42, 0.24)");
  grad.addColorStop(0.45, "rgba(15, 23, 42, 0.10)");
  grad.addColorStop(1, "rgba(15, 23, 42, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a rounded chamfered rectangle ExtrudeGeometry centered at (0,0,0).
 */
export function createRoundedPlateGeometry(w, h, depth, radius = 0.04, bevel = 0.015) {
  const shape = new THREE.Shape();
  const hw = w / 2 - radius;
  const hh = h / 2 - radius;
  shape.moveTo(-hw, -h / 2);
  shape.lineTo(hw, -h / 2);
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -hh);
  shape.lineTo(w / 2, hh);
  shape.quadraticCurveTo(w / 2, h / 2, hw, h / 2);
  shape.lineTo(-hw, h / 2);
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, hh);
  shape.lineTo(-w / 2, -hh);
  shape.quadraticCurveTo(-w / 2, -h / 2, -hw, -h / 2);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 12,
  });
  geo.center();
  return geo;
}

/**
 * Evaluates anatomical torso surface coordinates so mannequin, orange SOLAS bladder,
 * and outer tactical Cordura shell share exact organic body curvature.
 */
export function evalTorsoPoint(uAngle, vHeight, radialOffset = 0, { quilted = false } = {}) {
  // vHeight in [0, 1] maps from bottom pelvis (-0.82) to neck top (+0.96)
  const y = -0.82 + vHeight * 1.78;

  // Base anatomical lateral (rx) and anteroposterior (rz) profiles
  let rx = 0.45;
  let rz = 0.27;
  let zShift = 0.0;

  if (vHeight < 0.15) {
    // Hip/hem flare
    const t = vHeight / 0.15;
    rx = THREE.MathUtils.lerp(0.47, 0.43, t);
    rz = THREE.MathUtils.lerp(0.28, 0.26, t);
  } else if (vHeight < 0.45) {
    // Waist taper -> lower ribs
    const t = (vHeight - 0.15) / 0.30;
    rx = THREE.MathUtils.lerp(0.43, 0.50, Math.pow(t, 0.85));
    rz = THREE.MathUtils.lerp(0.26, 0.31, t);
  } else if (vHeight < 0.76) {
    // Pectoral chest & upper back broadening
    const t = (vHeight - 0.45) / 0.31;
    rx = THREE.MathUtils.lerp(0.50, 0.58, Math.sin(t * Math.PI * 0.55));
    rz = THREE.MathUtils.lerp(0.31, 0.33, Math.sin(t * Math.PI * 0.65));
    zShift = 0.025 * Math.sin(t * Math.PI);
  } else if (vHeight < 0.88) {
    // Shoulder slope into collarbone & trapezius
    const t = (vHeight - 0.76) / 0.12;
    rx = THREE.MathUtils.lerp(0.57, 0.21, Math.pow(t, 0.72));
    rz = THREE.MathUtils.lerp(0.31, 0.19, t);
    zShift = -0.02 * t;
  } else {
    // Cleanly trimmed studio mannequin neck column
    const t = (vHeight - 0.88) / 0.12;
    rx = THREE.MathUtils.lerp(0.21, 0.185, t);
    rz = THREE.MathUtils.lerp(0.19, 0.175, t);
    zShift = -0.025;
  }

  const cosA = Math.cos(uAngle);
  const sinA = Math.sin(uAngle);

  // Subtle pectoral lift on front (+sinA), spine contour on back (-sinA)
  let anatomicalBoost = 0;
  if (vHeight > 0.42 && vHeight < 0.74 && sinA > 0) {
    const chestBell = Math.sin(((vHeight - 0.42) / 0.32) * Math.PI);
    const pecSplit = Math.pow(Math.abs(cosA), 0.75) * (1 - 0.25 * Math.exp(-Math.pow(cosA * 4, 2)));
    anatomicalBoost += chestBell * sinA * 0.042 * (0.65 + 0.35 * pecSplit);
  }
  // Dorsal spine groove on back
  if (vHeight > 0.2 && vHeight < 0.78 && sinA < -0.5) {
    anatomicalBoost -= 0.018 * Math.exp(-Math.pow(cosA * 4.5, 2));
  }

  // Optional quilted puffer rib undulation for flotation chambers
  let quiltBump = 0;
  if (quilted && vHeight > 0.12 && vHeight < 0.78) {
    quiltBump = Math.abs(Math.sin(vHeight * 24)) * 0.016;
  }

  const finalRx = rx + radialOffset + anatomicalBoost + quiltBump;
  const finalRz = rz + radialOffset + anatomicalBoost + quiltBump;

  return new THREE.Vector3(finalRx * cosA, y, finalRz * sinA + zShift);
}

/**
 * Builds a custom parametric anatomical surface BufferGeometry (full 360 or partial jacket wrap).
 */
export function createAnatomicalShellGeometry({
  uStart = 0,
  uEnd = Math.PI * 2,
  vStart = 0.02,
  vEnd = 0.99,
  uSegs = 64,
  vSegs = 48,
  radialOffset = 0,
  quilted = false,
  shoulderDrop = false,
} = {}) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const vFrac = iv / vSegs;
    const v = THREE.MathUtils.lerp(vStart, vEnd, vFrac);
    for (let iu = 0; iu <= uSegs; iu++) {
      const uFrac = iu / uSegs;
      const u = THREE.MathUtils.lerp(uStart, uEnd, uFrac);

      // Subtle cutaway scoop around armholes when modeling sleeveless vest shells
      let localOffset = radialOffset;
      if (shoulderDrop) {
        const sideFactor = Math.pow(Math.abs(Math.cos(u)), 4);
        if (v > 0.56 && sideFactor > 0.65) {
          localOffset -= (sideFactor - 0.65) * 0.045;
        }
      }

      const pt = evalTorsoPoint(u, v, localOffset, { quilted });
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(uFrac, vFrac);
    }
  }

  const row = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, d, b);
      indices.push(a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
