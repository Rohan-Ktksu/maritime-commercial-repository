import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  Box,
  Camera,
  Cpu,
  Eye,
  Layers,
  Loader2,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Upload,
} from "lucide-react";

const STUDIO_ANGLES = [
  {
    id: "front",
    label: "0° Front Stealth",
    file: "09_hybrid_vest_front_studio.jpg",
    depthFile: "depth/09_hybrid_vest_front_studio_depth.png",
    hotspots: [
      { id: "collar_beacon", uv: [0.74, 0.24], label: "Dual Whip Antenna" },
      { id: "flare_siren_strobe", uv: [0.64, 0.21], label: "Strobe, Siren & Flare" },
      { id: "chest_ecg", uv: [0.49, 0.36], label: "Chest ECG Plate" },
      { id: "fo_hydration", uv: [0.32, 0.63], label: "FO Hydration Pouch" },
      { id: "thermal_med", uv: [0.69, 0.66], label: "Thermal Med Pocket" },
    ],
  },
  {
    id: "cutaway",
    label: "45° Cutaway Open",
    file: "01_all_domain_hybrid_vest.jpg",
    depthFile: "depth/01_all_domain_hybrid_vest_depth.png",
    hotspots: [
      { id: "collar_beacon", uv: [0.67, 0.26], label: "Beacon & Dual Antennas" },
      { id: "flare_siren_strobe", uv: [0.58, 0.19], label: "Dome Strobe & Flare" },
      { id: "chest_ecg", uv: [0.44, 0.35], label: "Chest ECG Armor" },
      { id: "shell_buoyancy", uv: [0.52, 0.51], label: "SOLAS 275N Bladder" },
      { id: "fo_hydration", uv: [0.25, 0.60], label: "FO Hydration Pouch" },
      { id: "thermal_med", uv: [0.65, 0.74], label: "Thermal Med Pocket" },
    ],
  },
  {
    id: "side",
    label: "90° Side Hydration",
    file: "08_hybrid_vest_side_profile.jpg",
    depthFile: "depth/08_hybrid_vest_side_profile_depth.png",
    hotspots: [
      { id: "collar_beacon", uv: [0.56, 0.15], label: "Elevated Antenna" },
      { id: "shell_buoyancy", uv: [0.48, 0.76], label: "SOLAS Buoyancy Core" },
      { id: "fo_hydration", uv: [0.73, 0.61], label: "FO Hydration + Tube" },
    ],
  },
  {
    id: "rear",
    label: "180° Rear Dorsal",
    file: "07_hybrid_vest_rear_studio.jpg",
    depthFile: "depth/07_hybrid_vest_rear_studio_depth.png",
    hotspots: [
      { id: "collar_beacon", uv: [0.25, 0.19], label: "Dorsal Antennas" },
      { id: "flare_siren_strobe", uv: [0.35, 0.19], label: "Collar Dome Strobe" },
      { id: "shell_buoyancy", uv: [0.50, 0.67], label: "Dorsal SOLAS + MOLLE" },
    ],
  },
];

const VARIANT_MODES = [
  { id: "hybrid", label: "Hybrid Cutaway", modeVal: "overt" },
  {
    id: "merchant",
    label: "Merchant SOLAS",
    modeVal: "overt",
    file: "02_merchant_navy_solas_vest.jpg",
    depthFile: "depth/02_merchant_navy_solas_vest_depth.png",
  },
  {
    id: "csar",
    label: "Military Covert CSAR",
    modeVal: "covert",
    file: "03_military_naval_csar_vest.jpg",
    depthFile: "depth/03_military_naval_csar_vest_depth.png",
  },
];

const EXPLODED_SHEETS = [
  {
    id: "subsystems_2x2",
    label: "2×2 Subsystems Cutaway",
    file: "04_subsystems_cutaway_diagram.jpg",
    hotspots: [
      { id: "chest_ecg", uv: [0.26, 0.27], label: "Comms & Biometric Core" },
      { id: "fo_hydration", uv: [0.74, 0.27], label: "Passive Desalination Module" },
      { id: "flare_siren_strobe", uv: [0.26, 0.75], label: "Visual & Acoustic Rescue Kit" },
      { id: "thermal_med", uv: [0.74, 0.75], label: "Thermal Medical & Shielding" },
    ],
  },
  {
    id: "electronics_pcb",
    label: "IP68 Dual-Band PCB",
    file: "06_wearable_electronics_module_cutaway.jpg",
    hotspots: [{ id: "collar_beacon", uv: [0.55, 0.45], label: "STM32WL + SX1262 + 406MHz PCB" }],
  },
];

const ZONE_FOCUS_MAP = {
  collar_beacon: {
    shortLabel: "Collar Beacon",
    angleIdx: 1,
    uv: [0.67, 0.24],
    camDist: 1.45,
    camOffset: [0.16, 0.08],
    telemetry: "406 MHz (5W) + AIS 972 + ChaCha20",
  },
  flare_siren_strobe: {
    shortLabel: "Flare & Strobe",
    angleIdx: 1,
    uv: [0.58, 0.19],
    camDist: 1.38,
    camOffset: [0.12, 0.08],
    telemetry: "Dual White/IR Strobe + 110dB Siren + Mk79",
  },
  chest_ecg: {
    shortLabel: "Chest ECG",
    angleIdx: 1,
    uv: [0.44, 0.35],
    camDist: 1.42,
    camOffset: [-0.10, 0.06],
    telemetry: "Dry-Contact Titanium ECG + Sapphire PPG",
  },
  fo_hydration: {
    shortLabel: "FO Hydration",
    angleIdx: 2,
    uv: [0.72, 0.58],
    camDist: 1.48,
    camOffset: [0.18, -0.04],
    telemetry: "2.0L Passive Forward-Osmosis + Silicone Tube",
  },
  thermal_med: {
    shortLabel: "Thermal Med",
    angleIdx: 1,
    uv: [0.65, 0.74],
    camDist: 1.38,
    camOffset: [0.14, -0.06],
    telemetry: "Aluminized Aerogel + 18-22°C PCM + neffy",
  },
  shell_buoyancy: {
    shortLabel: "SOLAS 275N",
    angleIdx: 1,
    uv: [0.50, 0.50],
    camDist: 1.9,
    camOffset: [0.18, 0.02],
    telemetry: "500D Cordura Cover / 275N TPU Bladder",
  },
};

const PLANE_W = 1.5;
const PLANE_H = 2.0;

function uvToWorld(u, v, z = 0.08) {
  const x = (u - 0.5) * PLANE_W;
  const y = (0.5 - v) * PLANE_H;
  const curveZ = Math.cos((u - 0.5) * 1.35) * 0.12 - 0.08 + z;
  return new THREE.Vector3(x, y, curveZ);
}

function createShadowTexture() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(15, 23, 42, 0.20)");
  g.addColorStop(0.55, "rgba(15, 23, 42, 0.07)");
  g.addColorStop(1, "rgba(15, 23, 42, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Smooth cylindrical torso bow ONLY (no cliff vertex spikes along antennas or pouch borders!)
const VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec3 vObjViewDir;

  void main() {
    vUv = uv;
    // Gentle ergonomic garment curvature (zero silhouette tearing)
    vec3 curved = position;
    curved.z += cos((uv.x - 0.5) * 1.35) * 0.12 - 0.08;

    // Camera position in object space for pixel-accurate relief parallax raymarching
    vec4 camLocal = inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0);
    vObjViewDir = normalize(camLocal.xyz - curved);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(curved, 1.0);
  }
`;

// Multi-step Parallax Occlusion Relief Shader -> Zero sawtooth polygons & razor-sharp fabric detail
const FRAGMENT_SHADER = `
  uniform sampler2D uColorMap;
  uniform sampler2D uDepthMap;
  uniform float uParallaxStrength;
  varying vec2 vUv;
  varying vec3 vObjViewDir;

  void main() {
    // 10-step relief parallax raymarch across the normalized depth map
    const int STEPS = 10;
    float layerStep = 1.0 / float(STEPS);
    vec2 P = (vObjViewDir.xy / max(abs(vObjViewDir.z), 0.45)) * uParallaxStrength;
    vec2 deltaUv = P * layerStep;

    vec2 curUv = vUv + P * 0.35;
    float curLayer = 1.0;
    float d = texture2D(uDepthMap, clamp(curUv, 0.002, 0.998)).r;

    for (int i = 0; i < STEPS; i++) {
      if (d >= curLayer) break;
      curUv -= deltaUv;
      curLayer -= layerStep;
      d = texture2D(uDepthMap, clamp(curUv, 0.002, 0.998)).r;
    }

    // Sub-step linear interpolation for smooth micro-parallax
    vec2 prevUv = curUv + deltaUv;
    float afterD = d - curLayer;
    float beforeD = texture2D(uDepthMap, clamp(prevUv, 0.002, 0.998)).r - (curLayer + layerStep);
    float denom = max(afterD - beforeD, 0.0001);
    float w = clamp(afterD / denom, 0.0, 1.0);
    vec2 finalUv = mix(curUv, prevUv, w);

    if (finalUv.x < 0.004 || finalUv.x > 0.996 || finalUv.y < 0.004 || finalUv.y > 0.996) discard;

    float finalDepth = texture2D(uDepthMap, finalUv).r;
    float alpha = smoothstep(0.20, 0.28, finalDepth);
    if (alpha < 0.05) discard;

    vec4 col = texture2D(uColorMap, finalUv);
    gl_FragColor = vec4(col.rgb, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export default function SurvivalVest3D({
  hotspots = [],
  mode = "overt",
  onModeChange,
  selectedZone = "shell_buoyancy",
  onSelectZone,
}) {
  const mountRef = useRef(null);
  const fileInputRef = useRef(null);
  const shaderMatRef = useRef(null);
  const textureCacheRef = useRef(new Map());
  const cameraRef = useRef(null);
  const controlsRef = useRef(null);
  const camTweenRef = useRef(null);
  const pinElsRef = useRef([]);

  const [studioMode, setStudioMode] = useState("garment"); // "garment" | "exploded" | "glb"
  const [variantId, setVariantId] = useState("hybrid");
  const [angleIdx, setAngleIdx] = useState(1); // Default: 01_all_domain_hybrid_vest.jpg
  const [explodedIdx, setExplodedIdx] = useState(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [zoomHud, setZoomHud] = useState(1.0);
  const [texLoading, setTexLoading] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [customGlbUrl, setCustomGlbUrl] = useState(null);
  const [customGlbName, setCustomGlbName] = useState("");
  const [simInflated, setSimInflated] = useState(false);

  // Auto-detect neural .GLB asset if exported from Colab into public/models/ or designs/
  useEffect(() => {
    fetch("/designs/hybrid_vest_real.glb", { method: "HEAD" })
      .then((r) => {
        if (r.ok && r.headers.get("content-type")?.includes("gltf")) {
          setCustomGlbUrl("/designs/hybrid_vest_real.glb");
          setCustomGlbName("hybrid_vest_real.glb");
          setStudioMode("glb");
        }
      })
      .catch(() => {});
  }, []);

  // Fallback 2D zoom state if WebGL fails
  const [fallbackZoom, setFallbackZoom] = useState(1.0);
  const [fallbackOrigin, setFallbackOrigin] = useState("50% 50%");

  const activeVariant = VARIANT_MODES.find((v) => v.id === variantId) || VARIANT_MODES[0];
  const currentAngle = STUDIO_ANGLES[angleIdx];
  const currentExploded = EXPLODED_SHEETS[explodedIdx];

  const displayedPhotoFile =
    studioMode === "exploded" ? currentExploded.file : activeVariant.file || currentAngle.file;
  const displayedDepthFile =
    studioMode === "garment" ? activeVariant.depthFile || currentAngle.depthFile : null;

  const activePins =
    studioMode === "exploded"
      ? currentExploded.hotspots
      : studioMode === "garment" && activeVariant.id === "hybrid"
      ? currentAngle.hotspots
      : [];

  const activePinsRef = useRef(activePins);
  useEffect(() => {
    activePinsRef.current = activePins;
  }, [activePins]);

  const autoRotateRef = useRef(autoRotate);
  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  // Preload helper so texture pairs swap atomically ONLY once both JPG & depth PNG finish downloading
  const loadTexturePairAsync = (colorPath, depthPath) => {
    const loader = new THREE.TextureLoader();
    const cache = textureCacheRef.current;
    const key = `${colorPath}|${depthPath}`;
    if (cache.has(key)) return Promise.resolve(cache.get(key));

    const loadOne = (url, isSrgb) =>
      new Promise((resolve, reject) => {
        loader.load(
          url,
          (tex) => {
            if (isSrgb) {
              tex.colorSpace = THREE.SRGBColorSpace;
              tex.anisotropy = 8;
            } else {
              tex.minFilter = THREE.LinearFilter;
            }
            resolve(tex);
          },
          undefined,
          reject
        );
      });

    return Promise.all([loadOne(colorPath, true), loadOne(depthPath, false)]).then(([cTex, dTex]) => {
      const pair = { cTex, dTex };
      cache.set(key, pair);
      return pair;
    });
  };

  // 1. Mount Three.js Relief & GLB Canvas
  useEffect(() => {
    if (studioMode !== "garment" && studioMode !== "glb") return;
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 780;
    const height = container.clientHeight || 580;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f6f9);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(renderer), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 50);
    camera.position.set(0.18, 0.04, 3.05);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = true;
    controls.minDistance = 0.95;
    controls.maxDistance = 3.8;
    if (studioMode === "garment") {
      controls.minAzimuthAngle = -0.34;
      controls.maxAzimuthAngle = 0.34;
      controls.minPolarAngle = 1.24;
      controls.maxPolarAngle = 1.84;
    }
    controls.target.set(0, 0.04, 0.04);
    controlsRef.current = controls;

    const shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 1.75),
      new THREE.MeshBasicMaterial({ map: createShadowTexture(), transparent: true, depthWrite: false })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -1.03, 0.06);
    scene.add(shadowMesh);

    let customGroup = null;
    let glbBaseScale = 1;
    let glbStrobeLight = null;
    if (studioMode === "garment") {
      const geo = new THREE.PlaneGeometry(PLANE_W, PLANE_H, 64, 64);
      const blankTex = new THREE.DataTexture(new Uint8Array([244, 246, 249, 255]), 1, 1);
      blankTex.needsUpdate = true;

      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uColorMap: { value: blankTex },
          uDepthMap: { value: blankTex },
          uParallaxStrength: { value: 0.065 },
        },
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        side: THREE.DoubleSide,
        toneMapped: true,
      });
      shaderMatRef.current = mat;
      scene.add(new THREE.Mesh(geo, mat));

      // Background pre-warm all 6 textures so switching Merchant / CSAR / Side / Rear is instantaneous!
      [...STUDIO_ANGLES, ...VARIANT_MODES.filter((v) => v.file)].forEach((item) => {
        loadTexturePairAsync(`/designs/${item.file}`, `/designs/${item.depthFile}`).catch(() => {});
      });
    } else if (studioMode === "glb" && customGlbUrl) {
      scene.add(new THREE.HemisphereLight(0xffffff, 0xdce4ee, 1.0));
      const key = new THREE.DirectionalLight(0xffffff, 1.8);
      key.position.set(3, 4, 4);
      scene.add(key);

      const gltfLoader = new GLTFLoader();
      gltfLoader.load(customGlbUrl, (gltf) => {
        customGroup = gltf.scene;
        const box = new THREE.Box3().setFromObject(customGroup);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        glbBaseScale = 1.75 / maxDim;
        customGroup.scale.setScalar(glbBaseScale);
        customGroup.position.sub(center.multiplyScalar(glbBaseScale));
        customGroup.position.y += 0.02;
        scene.add(customGroup);
        controls.target.set(0, 0, 0);
        camera.position.set(0.35, 0.22, 2.75);
      });

      glbStrobeLight = new THREE.PointLight(0xffffff, 0, 4);
      glbStrobeLight.position.set(0.25, 0.72, 0.35);
      scene.add(glbStrobeLight);
    }

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 780;
      const h = container.clientHeight || 580;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    const stopUserTween = () => {
      camTweenRef.current = null;
      setAutoRotate(false);
    };
    renderer.domElement.addEventListener("pointerdown", stopUserTween);

    let frameId = 0;
    const clock = new THREE.Clock();
    const projVec = new THREE.Vector3();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      if (autoRotateRef.current && studioMode === "garment" && !camTweenRef.current) {
        const orbitAngle = Math.sin(t * 0.9) * 0.28;
        camera.position.x = Math.sin(orbitAngle) * 2.95;
        camera.position.z = Math.cos(orbitAngle) * 2.95 + 0.04;
        camera.position.y = 0.05 + Math.cos(t * 0.55) * 0.05;
      }

      if (autoRotateRef.current && studioMode === "glb" && customGroup) {
        customGroup.rotation.y += 0.008;
      }

      if (studioMode === "glb" && customGroup) {
        const targetMult = simInflated ? 1.07 : 1.0;
        const targetX = glbBaseScale * (simInflated ? 1.1 : 1.0);
        const targetZ = glbBaseScale * (simInflated ? 1.18 : 1.0);
        customGroup.scale.x += (targetX - customGroup.scale.x) * 0.08;
        customGroup.scale.y += (glbBaseScale * targetMult - customGroup.scale.y) * 0.08;
        customGroup.scale.z += (targetZ - customGroup.scale.z) * 0.08;
        if (glbStrobeLight) {
          glbStrobeLight.intensity = simInflated && Math.sin(t * Math.PI * 2) > 0.7 ? 3.5 : 0;
        }
      }

      if (camTweenRef.current) {
        camera.position.lerp(camTweenRef.current.pos, 0.11);
        controls.target.lerp(camTweenRef.current.target, 0.11);
        if (camera.position.distanceTo(camTweenRef.current.pos) < 0.02) {
          camTweenRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      const dist = camera.position.distanceTo(controls.target);
      const nextZoom = Math.max(0.8, Math.min(3.0, Number((2.9 / Math.max(dist, 0.5)).toFixed(1))));
      setZoomHud((prev) => (prev === nextZoom ? prev : nextZoom));

      if (studioMode === "garment") {
        const w = container.clientWidth || width;
        const h = container.clientHeight || height;
        activePinsRef.current.forEach((pin, idx) => {
          const el = pinElsRef.current[idx];
          if (!el) return;
          projVec.copy(uvToWorld(pin.uv[0], pin.uv[1], 0.06));
          projVec.project(camera);
          const sx = (projVec.x * 0.5 + 0.5) * w;
          const sy = (-projVec.y * 0.5 + 0.5) * h;
          const visible = projVec.z < 1 && sx > 10 && sx < w - 10 && sy > 10 && sy < h - 10;
          el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
          el.style.opacity = visible ? "1" : "0";
        });
      }
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", handleResize);
      renderer.domElement.removeEventListener("pointerdown", stopUserTween);
      if (customGroup) scene.remove(customGroup);
      shaderMatRef.current = null;
      controls.dispose();
      pmremGenerator.dispose();
      envTex.dispose();
      renderer.dispose();
      container.innerHTML = "";
    };
  }, [studioMode, customGlbUrl, webglFailed]);

  // 2. Atomic texture swap — keeps current vest rendered cleanly until BOTH color + depth PNG are decoded
  useEffect(() => {
    if (studioMode !== "garment" || !shaderMatRef.current || !displayedDepthFile) return;
    let cancelled = false;
    setTexLoading(true);
    loadTexturePairAsync(`/designs/${displayedPhotoFile}`, `/designs/${displayedDepthFile}`)
      .then(({ cTex, dTex }) => {
        if (cancelled || !shaderMatRef.current) return;
        shaderMatRef.current.uniforms.uColorMap.value = cTex;
        shaderMatRef.current.uniforms.uDepthMap.value = dTex;
        setTexLoading(false);
      })
      .catch(() => {
        if (!cancelled) setTexLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [displayedPhotoFile, displayedDepthFile, studioMode]);

  useEffect(() => {
    if (!autoRotate || studioMode !== "garment" || variantId !== "hybrid") return;
    const id = setInterval(() => {
      setAngleIdx((prev) => (prev + 1) % STUDIO_ANGLES.length);
    }, 3400);
    return () => clearInterval(id);
  }, [autoRotate, studioMode, variantId]);

  const focusOnZone = (zoneId) => {
    if (onSelectZone) onSelectZone(zoneId);
    setAutoRotate(false);
    const cfg = ZONE_FOCUS_MAP[zoneId];
    if (!cfg) return;

    if (studioMode === "exploded") {
      setExplodedIdx(0);
      const pin = EXPLODED_SHEETS[0].hotspots.find((h) => h.id === zoneId);
      if (pin) {
        setFallbackOrigin(`${pin.uv[0] * 100}% ${pin.uv[1] * 100}%`);
        setFallbackZoom(1.85);
      }
      return;
    }

    setStudioMode("garment");
    setVariantId("hybrid");
    if (onModeChange) onModeChange("overt");
    setAngleIdx(cfg.angleIdx);

    if (webglFailed) {
      setFallbackOrigin(`${cfg.uv[0] * 100}% ${cfg.uv[1] * 100}%`);
      setFallbackZoom(1.9);
      return;
    }

    const target = uvToWorld(cfg.uv[0], cfg.uv[1], 0.05);
    const pos = new THREE.Vector3(
      target.x + cfg.camOffset[0],
      target.y + cfg.camOffset[1],
      target.z + cfg.camDist
    );
    camTweenRef.current = { pos, target };
  };

  const resetStudioView = () => {
    setAutoRotate(false);
    if (studioMode === "exploded") {
      setFallbackZoom(1.0);
      setFallbackOrigin("50% 50%");
      return;
    }
    setStudioMode("garment");
    setVariantId("hybrid");
    setAngleIdx(1);
    setFallbackZoom(1.0);
    setFallbackOrigin("50% 50%");
    camTweenRef.current = {
      pos: new THREE.Vector3(0.18, 0.04, 3.05),
      target: new THREE.Vector3(0, 0.04, 0.04),
    };
  };

  const handleVariantSelect = (v) => {
    setAutoRotate(false);
    setStudioMode("garment");
    setVariantId(v.id);
    if (onModeChange) onModeChange(v.modeVal);
    camTweenRef.current = {
      pos: new THREE.Vector3(0.14, 0.04, 3.05),
      target: new THREE.Vector3(0, 0.04, 0.04),
    };
  };

  const handleGlbUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customGlbUrl) URL.revokeObjectURL(customGlbUrl);
    const url = URL.createObjectURL(file);
    setCustomGlbUrl(url);
    setCustomGlbName(file.name);
    setStudioMode("glb");
    setAutoRotate(false);
  };

  const activeSpot = hotspots.find((h) => h.id === selectedZone) || hotspots[0];
  const activeTelemetry = ZONE_FOCUS_MAP[activeSpot?.id]?.telemetry;

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-8 relative rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-[0_14px_45px_rgba(15,23,42,0.07)]">
        {/* Top Floating Studio Mode Bar */}
        <div className="absolute top-3.5 left-3.5 right-3.5 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-white/95 backdrop-blur-md p-1 border border-slate-200/90 shadow-sm text-xs">
            <button
              onClick={() => setStudioMode("garment")}
              className={`px-3 py-1.5 rounded-full font-semibold flex items-center gap-1.5 transition ${
                studioMode === "garment" ? "bg-[#1D1D1F] text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Camera className="w-3.5 h-3.5" /> 3D Studio Garment
            </button>
            <button
              onClick={() => {
                setAutoRotate(false);
                setStudioMode("exploded");
                setFallbackZoom(1.0);
                setFallbackOrigin("50% 50%");
              }}
              className={`px-3 py-1.5 rounded-full font-semibold flex items-center gap-1.5 transition ${
                studioMode === "exploded" ? "bg-[#1D1D1F] text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> 2×2 Internals
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className={`px-3 py-1.5 rounded-full font-semibold flex items-center gap-1.5 transition ${
                studioMode === "glb" ? "bg-[#0066CC] text-white" : "text-slate-600 hover:text-slate-900"
              }`}
              title="Load custom baked .glb file exported from TRELLIS.2 / Meshy / CLO3D"
            >
              <Upload className="w-3.5 h-3.5" /> {customGlbName ? "GLB Loaded" : "Load .GLB"}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".glb,.gltf"
              onChange={handleGlbUpload}
              className="hidden"
            />
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            {studioMode === "garment" &&
              VARIANT_MODES.map((v) => (
                <button
                  key={v.id}
                  onClick={() => handleVariantSelect(v)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border shadow-sm transition ${
                    variantId === v.id
                      ? v.id === "csar"
                        ? "bg-emerald-900 border-emerald-900 text-white"
                        : "bg-[#0066CC] border-[#0066CC] text-white"
                      : "bg-white/95 border-slate-200 text-slate-700 hover:bg-white"
                  }`}
                >
                  {v.label}
                </button>
              ))}
            {studioMode === "exploded" &&
              EXPLODED_SHEETS.map((sheet, idx) => (
                <button
                  key={sheet.id}
                  onClick={() => {
                    setExplodedIdx(idx);
                    setFallbackZoom(1.0);
                    setFallbackOrigin("50% 50%");
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border shadow-sm transition ${
                    explodedIdx === idx
                      ? "bg-[#0066CC] border-[#0066CC] text-white"
                      : "bg-white/95 border-slate-200 text-slate-700 hover:bg-white"
                  }`}
                >
                  {sheet.label}
                </button>
              ))}
          </div>
        </div>

        {/* Stage Viewport: WebGL Parallax Relief OR 2×2 Cutaway */}
        {(studioMode === "garment" || studioMode === "glb") && !webglFailed ? (
          <div className="relative w-full h-[500px] sm:h-[600px] bg-[#f4f6f9] overflow-hidden">
            <div
              key={studioMode === "glb" ? `glb-${customGlbUrl}` : "webgl-depth-stage"}
              ref={mountRef}
              onDoubleClick={() => {
                if (studioMode === "garment" && variantId === "hybrid") {
                  setAngleIdx((prev) => (prev === 1 ? 0 : 1));
                }
              }}
              className="w-full h-full cursor-grab active:cursor-grabbing"
            />

            {texLoading && (
              <div className="absolute top-16 right-4 z-20 flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-mono text-slate-600 border border-slate-200 shadow-sm">
                <Loader2 className="w-3 h-3 animate-spin text-[#0066CC]" /> Updating...
              </div>
            )}

            {/* 3D Projected Numbered Subsystem Pins */}
            {studioMode === "garment" &&
              activePins.map((pin, i) => {
                const isSelected = selectedZone === pin.id;
                return (
                  <button
                    key={`${pin.id}-${i}`}
                    ref={(el) => {
                      pinElsRef.current[i] = el;
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      focusOnZone(pin.id);
                    }}
                    title={pin.label}
                    className="absolute top-0 left-0 z-10 group transition-opacity duration-200"
                  >
                    <span
                      className={`flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-bold shadow-md border-2 transition ${
                        isSelected
                          ? "bg-[#0066CC] border-white text-white scale-110"
                          : "bg-white/95 border-[#1D1D1F] text-[#1D1D1F] hover:scale-110"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition whitespace-nowrap absolute left-1/2 -translate-x-1/2 bottom-8 px-2.5 py-1 rounded-full bg-[#1D1D1F] text-white text-[11px] font-medium shadow-lg">
                      {pin.label}
                    </span>
                  </button>
                );
              })}

            {zoomHud > 1.25 && activeTelemetry && (
              <div className="absolute top-20 left-4 z-20 hidden sm:flex items-center gap-2 rounded-full bg-[#1D1D1F]/90 backdrop-blur px-3.5 py-1.5 text-white text-[11px] font-mono shadow-lg">
                <Cpu className="w-3.5 h-3.5 text-sky-400" />
                <span>{activeTelemetry}</span>
              </div>
            )}

            <div className="absolute bottom-3.5 right-3.5 z-20 flex items-center gap-2 rounded-full bg-white/95 backdrop-blur px-3 py-1 border border-slate-200/90 shadow-sm text-xs">
              {studioMode === "glb" && (
                <button
                  onClick={() => setSimInflated((v) => !v)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                    simInflated ? "bg-orange-600 text-white" : "bg-orange-50 text-orange-700 hover:bg-orange-100"
                  }`}
                >
                  {simInflated ? "CO2 Inflated (275N)" : "Simulate CO2 + Strobe"}
                </button>
              )}
              {(studioMode === "glb" || (studioMode === "garment" && variantId === "hybrid")) && (
                <button
                  onClick={() => setAutoRotate((v) => !v)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition ${
                    autoRotate ? "bg-[#0066CC] text-white" : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {autoRotate ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />} 3D Orbit
                </button>
              )}
              <span className="font-mono text-[11px] text-slate-700">{zoomHud.toFixed(1)}x 3D</span>
            </div>

            <div className="absolute bottom-3.5 left-3.5 z-20 hidden sm:flex items-center gap-2 rounded-full bg-white/95 backdrop-blur px-3 py-1.5 border border-slate-200/90 shadow-sm text-[11px] text-slate-600">
              <Box className="w-3.5 h-3.5 text-[#0066CC]" />
              Drag to orbit 3D depth relief • Scroll to zoom • Click numbered pins or Inspector pills
            </div>
          </div>
        ) : (
          <div
            key="photo-cutaway-stage"
            className="relative w-full h-[500px] sm:h-[600px] bg-[#DFE1E5] overflow-hidden flex items-center justify-center"
          >
            <div
              className="relative h-full flex items-center justify-center transition-transform duration-500 ease-out"
              style={{ transformOrigin: fallbackOrigin, transform: `scale(${fallbackZoom})` }}
            >
              <img
                src={`/designs/${displayedPhotoFile}`}
                alt={studioMode === "exploded" ? currentExploded.label : activeVariant.label}
                className="h-full w-auto max-w-full object-contain pt-14 pb-3"
              />
              {fallbackZoom <= 1.2 &&
                activePins.map((pin, i) => (
                  <button
                    key={`${pin.id}-${i}`}
                    onClick={() => focusOnZone(pin.id)}
                    style={{ left: `${pin.uv[0] * 100}%`, top: `${pin.uv[1] * 100}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-10 w-6 h-6 rounded-full bg-white border-2 border-[#1D1D1F] text-[10px] font-bold shadow-md"
                  >
                    {i + 1}
                  </button>
                ))}
            </div>
          </div>
        )}

        {/* Bottom Angle Switcher */}
        <div className="border-t border-slate-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {studioMode === "garment" &&
              STUDIO_ANGLES.map((ang, idx) => (
                <button
                  key={ang.id}
                  onClick={() => {
                    setAutoRotate(false);
                    setVariantId("hybrid");
                    setAngleIdx(idx);
                    camTweenRef.current = {
                      pos: new THREE.Vector3(0.18, 0.04, 3.05),
                      target: new THREE.Vector3(0, 0.04, 0.04),
                    };
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                    variantId === "hybrid" && angleIdx === idx
                      ? "bg-[#1D1D1F] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                  }`}
                >
                  {ang.label}
                </button>
              ))}
          </div>

          <button
            onClick={resetStudioView}
            className="text-xs font-medium text-slate-500 hover:text-[#1D1D1F] flex items-center gap-1 px-2.5 py-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Full Jacket
          </button>
        </div>
      </div>

      {/* Right Clinical Specification Inspector */}
      <div className="lg:col-span-4 rounded-3xl border border-slate-200 bg-white p-6 flex flex-col justify-between shadow-[0_12px_40px_rgba(15,23,42,0.05)]">
        <div>
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#0066CC] flex items-center gap-1.5">
              <Eye className="w-4 h-4" /> Clinical Module Inspector
            </span>
            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700">
              {studioMode === "exploded"
                ? currentExploded.label.toUpperCase()
                : studioMode === "glb"
                ? "CUSTOM GLB"
                : variantId === "hybrid"
                ? currentAngle.label.toUpperCase()
                : activeVariant.label.toUpperCase()}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-5">
            {hotspots.map((spot) => {
              const label = ZONE_FOCUS_MAP[spot.id]?.shortLabel || spot.zone;
              return (
                <button
                  key={spot.id}
                  onClick={() => focusOnZone(spot.id)}
                  className={`px-3 py-1.5 rounded-full text-xs transition ${
                    activeSpot?.id === spot.id
                      ? "bg-[#1D1D1F] text-white font-semibold"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {activeSpot && (
            <div className="rounded-2xl border border-slate-200/90 bg-[#F8FAFC] p-4 space-y-3">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-orange-600 font-semibold">
                  {activeSpot.zone}
                </div>
                <h3 className="text-lg font-bold text-[#1D1D1F] mt-0.5">{activeSpot.title}</h3>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">{activeSpot.summary}</p>
              <ul className="space-y-2 pt-3 border-t border-slate-200">
                {activeSpot.specs.map((spec, idx) => (
                  <li key={idx} className="text-xs text-slate-700 flex items-start gap-2">
                    <span className="text-[#0066CC] font-bold mt-0.5">•</span>
                    <span>{spec}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-5 pt-3 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
          <span>Parallax Relief WebGL + Custom .GLB</span>
          <span className="flex items-center gap-1 text-[#0066CC] font-medium">
            <Maximize2 className="w-3.5 h-3.5" /> Studio V4.1
          </span>
        </div>
      </div>
    </div>
  );
}
