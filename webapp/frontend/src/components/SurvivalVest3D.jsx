import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  ArrowDown,
  ArrowRight,
  Camera,
  ChevronDown,
  ChevronUp,
  Cpu,
  Layers,
  Loader2,
  MapPin,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Ruler,
  SlidersHorizontal,
  Sun,
  Upload,
  Waves,
  X,
  Zap,
} from "lucide-react";

const GLB_VARIANTS = [
  {
    id: "hybrid",
    shortLabel: "Hybrid",
    label: "Hybrid Cutaway",
    modeVal: "overt",
    glbFile: "/designs/hybrid_vest_real.glb",
    dimsCm: "62.0 × 39.5 × 31.2 cm",
    clipBottomY: -0.45, // Cleanly trims lower chopped plastic mannequin stump while keeping thermal pouch intact
  },
  {
    id: "merchant",
    shortLabel: "SOLAS",
    label: "Merchant SOLAS",
    modeVal: "overt",
    glbFile: "/designs/merchant_solas_real.glb",
    dimsCm: "62.0 × 38.2 × 31.2 cm",
    clipBottomY: -0.39, // Cleanly trims lower black stand pole below orange vest hem
  },
  {
    id: "csar",
    shortLabel: "CSAR",
    label: "Military Covert CSAR",
    modeVal: "covert",
    glbFile: "/designs/military_csar_real.glb",
    dimsCm: "62.0 × 39.2 × 32.2 cm",
    clipBottomY: null,
  },
];

const STUDIO_ANGLES = [
  { id: "front", label: "0° Front Stealth", file: "09_hybrid_vest_front_studio.jpg" },
  { id: "cutaway", label: "45° Cutaway Open", file: "01_all_domain_hybrid_vest.jpg" },
  { id: "side", label: "90° Side Hydration", file: "08_hybrid_vest_side_profile.jpg" },
  { id: "rear", label: "180° Rear Dorsal", file: "07_hybrid_vest_rear_studio.jpg" },
];

const EXPLODED_SHEETS = [
  { id: "subsystems_2x2", label: "2×2 Subsystems Cutaway", file: "04_subsystems_cutaway_diagram.jpg" },
  { id: "electronics_pcb", label: "IP68 Dual-Band PCB", file: "06_wearable_electronics_module_cutaway.jpg" },
];

// Normalized 3D viewpoints & optional hotspot pin coordinates (vest fitted to 1.32 units, lifted +0.06 above dock)
const ZONE_FOCUS_MAP = {
  collar_beacon: {
    pinNum: 1,
    pinPos: [0.16, 0.53, 0.15],
    shortLabel: "Collar Beacon",
    camPos: [0.42, 0.62, 1.44],
    target: [0.05, 0.42, 0.02],
    telemetry: "406 MHz (5W) + AIS 972 + ChaCha20",
  },
  flare_siren_strobe: {
    pinNum: 2,
    pinPos: [0.04, 0.51, 0.19],
    shortLabel: "Flare & Strobe",
    camPos: [-0.34, 0.58, 1.38],
    target: [0.02, 0.41, 0.04],
    telemetry: "Dual White/IR Strobe + 110dB Siren + Mk79",
  },
  chest_ecg: {
    pinNum: 3,
    pinPos: [0.0, 0.3, 0.17],
    shortLabel: "Chest ECG",
    camPos: [-0.08, 0.3, 1.42],
    target: [0.0, 0.24, 0.05],
    telemetry: "Dry-Contact Titanium ECG + Sapphire PPG",
  },
  shell_buoyancy: {
    pinNum: 4,
    pinPos: [0.08, 0.11, 0.19],
    shortLabel: "SOLAS 275N",
    camPos: [0.34, 0.18, 2.52],
    target: [0.0, 0.08, 0.0],
    telemetry: "500D Cordura Cover / 275N TPU Bladder",
  },
  fo_hydration: {
    pinNum: 5,
    pinPos: [-0.18, -0.08, 0.17],
    shortLabel: "FO Hydration",
    camPos: [-1.02, 0.02, 1.38],
    target: [-0.12, -0.06, 0.04],
    telemetry: "2.0L Passive Forward-Osmosis + Silicone Tube",
  },
  thermal_med: {
    pinNum: 6,
    pinPos: [0.2, -0.19, 0.17],
    shortLabel: "Thermal Med",
    camPos: [0.54, -0.18, 1.48],
    target: [0.12, -0.18, 0.06],
    telemetry: "Aluminized Aerogel + 18-22°C PCM + neffy",
  },
};

// Continuous scroll-scrubbed keyframe stops (0.0 -> 1.0): vest weaves Center -> Right -> Left -> Right -> Left -> Right
const SCROLL_KEYFRAMES = [
  {
    id: "hero",
    p: 0.0,
    navLabel: "Hero",
    align: "center",
    bgWordTop: "ALL-DOMAIN",
    bgWordBottom: "SURVIVAL",
    kicker: "MARITIME SURVIVAL LAB • V8.0",
    zoneId: "shell_buoyancy",
    variantId: "hybrid",
    viewOffset: 0.0, // Centered monumentally right in front of giant display typography!
    camPos: [0.16, 0.14, 2.58],
    target: [0.0, 0.09, 0.0],
    yaw: -0.06,
    simInflated: false,
    seaState: false,
    nightOps: false,
    showDims: false,
  },
  {
    id: "chapter-rf",
    p: 0.2,
    navLabel: "Collar RF",
    align: "left",
    bgWordTop: "406 MHz",
    bgWordBottom: "MEOSAR",
    kicker: "01 / UPPER COLLAR & ELEVATED ANTENNA",
    zoneId: "collar_beacon",
    altZoneId: "flare_siren_strobe",
    variantId: "hybrid",
    viewOffset: -0.2, // Vest glides right (~70% X), borderless copy on left
    camPos: [0.42, 0.56, 1.54],
    target: [0.05, 0.36, 0.02],
    yaw: 0.34,
    simInflated: false,
    seaState: false,
    nightOps: false,
    showDims: false,
  },
  {
    id: "chapter-ecg",
    p: 0.4,
    navLabel: "Chest ECG",
    align: "right",
    bgWordTop: "BIOMETRIC",
    bgWordBottom: "ECG TRIAGE",
    kicker: "02 / INNER CHEST DRY-CONTACT TELEMETRY",
    zoneId: "chest_ecg",
    variantId: "hybrid",
    viewOffset: 0.2, // Vest weaves smoothly to left (~30% X), borderless copy on right!
    camPos: [-0.08, 0.28, 1.5],
    target: [0.0, 0.22, 0.04],
    yaw: -0.18,
    simInflated: false,
    seaState: false,
    nightOps: false,
    showDims: false,
  },
  {
    id: "chapter-solas",
    p: 0.6,
    navLabel: "SOLAS 275N",
    align: "left",
    bgWordTop: "275N",
    bgWordBottom: "SOLAS",
    kicker: "03 / MERCHANT SOLAS & SEA-STATE 1.2M",
    zoneId: "shell_buoyancy",
    variantId: "merchant",
    viewOffset: -0.2, // Vest glides right (~70% X), borderless copy on left
    camPos: [0.34, 0.2, 2.5],
    target: [0.0, 0.06, 0.0],
    yaw: 0.24,
    simInflated: true,
    seaState: true,
    nightOps: false,
    showDims: false,
  },
  {
    id: "chapter-hydration",
    p: 0.8,
    navLabel: "FO + Med",
    align: "right",
    bgWordTop: "2.0L",
    bgWordBottom: "OSMOSIS",
    kicker: "04 / PASSIVE HYDRATION & PCM THERMAL",
    zoneId: "fo_hydration",
    altZoneId: "thermal_med",
    variantId: "hybrid",
    viewOffset: 0.2, // Vest weaves left (~30% X) at side-3/4 angle showing FO pouch & thermal slot
    camPos: [-0.9, 0.02, 1.82],
    target: [-0.04, -0.04, 0.04],
    yaw: -0.58,
    simInflated: false,
    seaState: false,
    nightOps: false,
    showDims: true,
  },
  {
    id: "chapter-csar",
    p: 1.0,
    navLabel: "Night CSAR",
    align: "left",
    bgWordTop: "COVERT",
    bgWordBottom: "CSAR",
    kicker: "05 / MILITARY COVERT CSAR & NIGHT OPS",
    zoneId: "collar_beacon",
    variantId: "csar",
    viewOffset: -0.19, // Vest glides right (~69% X) as entire portal transforms into nocturnal slate
    camPos: [-0.28, 0.14, 2.48],
    target: [0.0, 0.06, 0.0],
    yaw: -0.2,
    simInflated: true,
    seaState: false,
    nightOps: true,
    showDims: false,
  },
];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function buildStudioEnvironmentScene() {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xdce3ec);

  const addPanel = (color, w, h, pos, lookAt) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
    );
    mesh.position.set(...pos);
    mesh.lookAt(...lookAt);
    envScene.add(mesh);
  };

  addPanel(0xffffff, 9, 9, [0, 5.5, 0], [0, 0, 0]);
  addPanel(0xfffbeb, 5, 6, [4.8, 2.2, 3.6], [0, 0, 0]);
  addPanel(0xe0f2fe, 5.5, 6, [-5.0, 1.4, 2.4], [0, 0, 0]);
  addPanel(0xdbeafe, 6, 3.5, [0, 2.8, -5.2], [0, 0, 0]);
  addPanel(0xe2e8f0, 10, 10, [0, -4.5, 0], [0, 0, 0]);
  return envScene;
}

function createShadowTexture() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(15, 23, 42, 0.24)");
  g.addColorStop(0.5, "rgba(15, 23, 42, 0.08)");
  g.addColorStop(1, "rgba(15, 23, 42, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWaterAlphaTexture() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.14, size / 2, size / 2, size * 0.49);
  g.addColorStop(0, "rgba(255, 255, 255, 0.92)");
  g.addColorStop(0.6, "rgba(255, 255, 255, 0.55)");
  g.addColorStop(1, "rgba(0, 0, 0, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

// Pre-process each loaded GLB once so continuous scroll transitions stay locked at 60fps
function prepareGlbModel(sourceRoot, clipBottomY) {
  const model = sourceRoot.clone(true);
  model.userData.isVestModel = true;
  model.userData.clipBottomY = clipBottomY;
  const clipPlane = typeof clipBottomY === "number" ? new THREE.Plane(new THREE.Vector3(0, 1, 0), -clipBottomY) : null;
  model.userData.clipPlane = clipPlane;

  model.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      if (child.geometry) {
        try {
          const geom = child.geometry.clone();
          geom.deleteAttribute("normal");
          const welded = mergeVertices(geom, 1e-4);
          welded.computeVertexNormals();
          geom.dispose();
          child.geometry = welded;
        } catch {
          child.geometry.computeVertexNormals();
        }
      }
      if (child.material) {
        child.material = child.material.clone();
        child.material.flatShading = false;
        if (child.material.normalMap && child.material.normalScale) {
          child.material.normalScale.set(1.18, 1.18);
        }
        if (child.material.aoMap) {
          child.material.aoMapIntensity = 0.85;
        }
        if (typeof child.material.roughness === "number") {
          child.material.roughness = Math.max(child.material.roughness, 0.34);
        }
        if (clipPlane) {
          child.material.clippingPlanes = [clipPlane];
          child.material.clipShadows = true;
        }
        child.material.needsUpdate = true;
      }
    }
  });

  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const fitScale = 1.32 / maxDim;
  model.scale.setScalar(fitScale);
  model.position.sub(center.multiplyScalar(fitScale));
  model.position.y += 0.06; // Lifted cleanly above the slim floating pill dock
  return model;
}

export default function SurvivalVest3D({
  hotspots = [],
  mode = "overt",
  onModeChange,
  selectedZone = "shell_buoyancy",
  onSelectZone,
  isNight = false,
  onNightChange,
  externalVariantRequest = null,
}) {
  const sectionRef = useRef(null);
  const mountRef = useRef(null);
  const fileInputRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const controlsRef = useRef(null);
  const modelHolderRef = useRef(null);
  const activeClipPlaneRef = useRef({ plane: null, baseY: null });
  const boxHelperRef = useRef(null);
  const glbCacheRef = useRef(new Map());
  const camTweenRef = useRef(null);
  const pinRefs = useRef({});
  const chapterRefs = useRef({});
  const pointerTiltRef = useRef({ x: 0, y: 0 });
  const isDraggingRef = useRef(false);

  // Continuous scroll-scrubbing refs (updated at 60fps with zero React rerender overhead)
  const targetScrollPRef = useRef(0);
  const smoothScrollPRef = useRef(0);
  const manualOverrideRef = useRef(false);
  const manualAnchorPRef = useRef(0);
  const activeStageIdxRef = useRef(0);
  const bgWordContainerRef = useRef(null);

  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [studioMode, setStudioMode] = useState("glb"); // "glb" | "photos" | "exploded"
  const [variantId, setVariantId] = useState("hybrid");
  const [photoAngleIdx, setPhotoAngleIdx] = useState(1);
  const [explodedIdx, setExplodedIdx] = useState(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [simInflated, setSimInflated] = useState(false);
  const [seaState, setSeaState] = useState(false);
  const [showPins, setShowPins] = useState(false); // OFF by default for pure unobstructed luxury product presentation
  const [showDims, setShowDims] = useState(false);
  const [zoomHud, setZoomHud] = useState(1.0);
  const [glbLoading, setGlbLoading] = useState(true);
  const [customGlbUrl, setCustomGlbUrl] = useState(null);
  const [customGlbName, setCustomGlbName] = useState("");
  const [webglFailed, setWebglFailed] = useState(false);

  const activeVariant = GLB_VARIANTS.find((v) => v.id === variantId) || GLB_VARIANTS[0];
  const activeGlbSrc = customGlbUrl || activeVariant.glbFile;
  const activeChapter = SCROLL_KEYFRAMES[activeChapterIdx] || SCROLL_KEYFRAMES[0];

  const autoRotateRef = useRef(autoRotate);
  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  const simInflatedRef = useRef(simInflated);
  useEffect(() => {
    simInflatedRef.current = simInflated;
  }, [simInflated]);

  const seaStateRef = useRef(seaState);
  useEffect(() => {
    seaStateRef.current = seaState;
  }, [seaState]);

  const nightOpsRef = useRef(isNight);
  useEffect(() => {
    nightOpsRef.current = isNight;
  }, [isNight]);

  const showPinsRef = useRef(showPins);
  useEffect(() => {
    showPinsRef.current = showPins;
  }, [showPins]);

  const modeRef = useRef(mode);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const customGlbRef = useRef(customGlbUrl);
  useEffect(() => {
    customGlbRef.current = customGlbUrl;
  }, [customGlbUrl]);

  // Apply external variant request (e.g. clicking "Open in 360° 3D" from the Renders Gallery)
  useEffect(() => {
    if (!externalVariantRequest?.id) return;
    const found = GLB_VARIANTS.find((v) => v.id === externalVariantRequest.id);
    if (!found) return;
    manualOverrideRef.current = true;
    manualAnchorPRef.current = targetScrollPRef.current;
    setCustomGlbUrl(null);
    setCustomGlbName("");
    setStudioMode("glb");
    setVariantId(found.id);
    if (onModeChange) onModeChange(found.modeVal);
    if (onNightChange) onNightChange(found.id === "csar");
    camTweenRef.current = {
      pos: new THREE.Vector3(0.24, 0.12, 2.52),
      target: new THREE.Vector3(0, 0.04, 0),
    };
  }, [externalVariantRequest]);

  // Trigger discrete chapter state switches cleanly as continuous scroll crosses chapter midpoints
  const syncChapterDiscreteState = (idx) => {
    const ch = SCROLL_KEYFRAMES[idx];
    if (!ch) return;
    setActiveChapterIdx(idx);
    if (!customGlbRef.current) {
      setVariantId(ch.variantId);
      const vObj = GLB_VARIANTS.find((v) => v.id === ch.variantId);
      if (vObj && onModeChange) onModeChange(vObj.modeVal);
    }
    if (onSelectZone) onSelectZone(ch.zoneId);
    setSimInflated(ch.simInflated);
    setSeaState(ch.seaState);
    setShowDims(ch.showDims);
    if (onNightChange) onNightChange(ch.nightOps);
  };

  // Continuous normalized scroll tracking (`0.0 -> 1.0` across the 6-chapter scrollytelling track)
  useEffect(() => {
    const handleScroll = () => {
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const maxScroll = Math.max(1, el.offsetHeight - window.innerHeight);
      const rawP = Math.min(1, Math.max(0, -rect.top / maxScroll));
      targetScrollPRef.current = rawP;

      // Release manual drag/inspect override once user scrolls meaningfully into the story
      if (manualOverrideRef.current && Math.abs(rawP - manualAnchorPRef.current) > 0.03) {
        manualOverrideRef.current = false;
        camTweenRef.current = null;
        setAutoRotate(false);
      }

      if (!manualOverrideRef.current) {
        const nearestIdx = Math.min(
          SCROLL_KEYFRAMES.length - 1,
          Math.max(0, Math.round(rawP * (SCROLL_KEYFRAMES.length - 1)))
        );
        if (nearestIdx !== activeStageIdxRef.current) {
          activeStageIdxRef.current = nearestIdx;
          syncChapterDiscreteState(nearestIdx);
        }
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // 1. Initialize Borderless Transparent Three.js PBR Stage (alpha: true, localClippingEnabled: true)
  useEffect(() => {
    if (webglFailed) return;
    const container = mountRef.current;
    if (!container) return;

    const getSize = () => ({
      w: container.clientWidth || window.innerWidth,
      h: container.clientHeight || window.innerHeight,
    });
    const { w: initW, h: initH } = getSize();

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      setWebglFailed(true);
      setStudioMode("photos");
      return;
    }

    renderer.setClearColor(0x000000, 0);
    renderer.localClippingEnabled = true;
    renderer.setSize(initW, initH);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = null;
    sceneRef.current = scene;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const studioEnvScene = buildStudioEnvironmentScene();
    const envTex = pmremGenerator.fromScene(studioEnvScene, 0.035).texture;
    studioEnvScene.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    scene.environment = envTex;
    scene.environmentIntensity = 0.88;

    const camera = new THREE.PerspectiveCamera(35, initW / initH, 0.05, 60);
    camera.position.set(...SCROLL_KEYFRAMES[0].camPos);
    cameraRef.current = camera;

    let currentViewOffsetFactor = 0.0;
    const applyCameraOffset = (factor) => {
      const { w, h } = getSize();
      camera.aspect = w / h;
      if (w >= 1024 && Math.abs(factor) > 0.001) {
        camera.setViewOffset(w, h, factor * w, 0, w, h);
      } else {
        camera.clearViewOffset();
      }
      camera.updateProjectionMatrix();
    };
    applyCameraOffset(0.0);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.enableZoom = false; // Keep mouse-wheel 100% silky for continuous scrollytelling
    controls.minDistance = 0.85;
    controls.maxDistance = 4.6;
    controls.target.set(...SCROLL_KEYFRAMES[0].target);
    controlsRef.current = controls;

    // 3-point photographic lighting + dynamic Night Ops moonlight rig
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xdbe4ef, 0.92);
    scene.add(hemiLight);
    const keyLight = new THREE.DirectionalLight(0xfffcf5, 1.48);
    keyLight.position.set(2.5, 4.2, 3.8);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xeef6ff, 0.96);
    rimLight.position.set(-2.8, 2.4, -3.2);
    scene.add(rimLight);

    const shadowTex = createShadowTexture();
    const shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 1.75),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = -0.58;
    scene.add(shadowMesh);

    // Circular radial-feathered translucent Atlantic ocean wave disk
    const seaAlphaTex = createWaterAlphaTexture();
    const seaGeo = new THREE.PlaneGeometry(3.6, 3.6, 28, 28);
    const seaMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.2,
      roughness: 0.14,
      metalness: 0.18,
      transparent: true,
      opacity: 0.56,
      alphaMap: seaAlphaTex,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const seaMesh = new THREE.Mesh(seaGeo, seaMat);
    seaMesh.rotation.x = -Math.PI / 2;
    seaMesh.position.y = -0.09;
    seaMesh.visible = false;
    scene.add(seaMesh);
    const seaBaseZ = seaGeo.attributes.position.array.slice();

    const holder = new THREE.Group();
    scene.add(holder);
    modelHolderRef.current = holder;

    // Live Collar Strobe Simulation Light + Indicator Orb
    const strobeOrbMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    const strobeOrb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 16), strobeOrbMat);
    strobeOrb.position.set(0.15, 0.54, 0.17);
    strobeOrb.visible = false;
    holder.add(strobeOrb);

    const strobeLight = new THREE.PointLight(0xffffff, 0, 2.6);
    strobeLight.position.set(0.15, 0.56, 0.24);
    holder.add(strobeLight);

    // Silently pre-warm & pre-process all 3 GLBs with bottom clipping planes ready
    const loader = new GLTFLoader();
    GLB_VARIANTS.forEach((v) => {
      if (!glbCacheRef.current.has(v.glbFile)) {
        loader.load(
          v.glbFile,
          (gltf) => {
            glbCacheRef.current.set(v.glbFile, prepareGlbModel(gltf.scene, v.clipBottomY));
          },
          undefined,
          () => {}
        );
      }
    });

    const handleResize = () => {
      if (!container) return;
      const { w, h } = getSize();
      applyCameraOffset(currentViewOffsetFactor);
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    const handlePointerMove = (e) => {
      if (isDraggingRef.current) return;
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      pointerTiltRef.current.x = nx * 0.085;
      pointerTiltRef.current.y = ny * 0.035;
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    const onDragStart = () => {
      isDraggingRef.current = true;
      manualOverrideRef.current = true;
      manualAnchorPRef.current = targetScrollPRef.current;
      camTweenRef.current = null;
      setAutoRotate(false);
    };
    const onDragEnd = () => {
      isDraggingRef.current = false;
    };
    renderer.domElement.addEventListener("pointerdown", onDragStart);
    window.addEventListener("pointerup", onDragEnd);

    let frameId = 0;
    const clock = new THREE.Clock();
    const tempPinVec = new THREE.Vector3();
    const holderCenterVec = new THREE.Vector3();
    const targetCamVec = new THREE.Vector3();
    const targetLookVec = new THREE.Vector3();
    let spinYaw = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Inertial smooth scroll scrubbing (Apple-grade damping!)
      smoothScrollPRef.current += (targetScrollPRef.current - smoothScrollPRef.current) * 0.095;
      const sp = smoothScrollPRef.current;

      // Subtle vertical parallax on the giant background display typography behind the vest
      if (bgWordContainerRef.current) {
        const segFloat = sp * (SCROLL_KEYFRAMES.length - 1);
        const frac = segFloat - Math.round(segFloat);
        bgWordContainerRef.current.style.transform = `translate3d(0, ${(frac * -42).toFixed(1)}px, 0)`;
      }

      if (!manualOverrideRef.current && !isDraggingRef.current && !camTweenRef.current) {
        // Sample continuous keyframe segment `[k0, k1]`
        const maxIdx = SCROLL_KEYFRAMES.length - 1;
        const scaled = sp * maxIdx;
        const i0 = Math.min(maxIdx, Math.max(0, Math.floor(scaled)));
        const i1 = Math.min(maxIdx, i0 + 1);
        const u = smoothstep(scaled - i0);
        const k0 = SCROLL_KEYFRAMES[i0];
        const k1 = SCROLL_KEYFRAMES[i1];

        const desiredOffset = lerp(k0.viewOffset, k1.viewOffset, u);
        if (Math.abs(desiredOffset - currentViewOffsetFactor) > 0.0006) {
          currentViewOffsetFactor = desiredOffset;
          applyCameraOffset(currentViewOffsetFactor);
        }

        targetCamVec.set(
          lerp(k0.camPos[0], k1.camPos[0], u),
          lerp(k0.camPos[1], k1.camPos[1], u),
          lerp(k0.camPos[2], k1.camPos[2], u)
        );
        targetLookVec.set(
          lerp(k0.target[0], k1.target[0], u),
          lerp(k0.target[1], k1.target[1], u),
          lerp(k0.target[2], k1.target[2], u)
        );

        camera.position.lerp(targetCamVec, 0.14);
        controls.target.lerp(targetLookVec, 0.14);

        const desiredYaw = lerp(k0.yaw, k1.yaw, u) + pointerTiltRef.current.x;
        holder.rotation.y += (desiredYaw - holder.rotation.y) * 0.08;
        spinYaw = holder.rotation.y;
      } else {
        if (autoRotateRef.current && !camTweenRef.current) {
          spinYaw += 0.007;
          holder.rotation.y = spinYaw;
        } else if (!isDraggingRef.current && !camTweenRef.current) {
          holder.rotation.y += (spinYaw + pointerTiltRef.current.x * 0.5 - holder.rotation.y) * 0.05;
        }

        if (camTweenRef.current) {
          camera.position.lerp(camTweenRef.current.pos, 0.1);
          controls.target.lerp(camTweenRef.current.target, 0.1);
          if (camera.position.distanceTo(camTweenRef.current.pos) < 0.015) {
            camTweenRef.current = null;
          }
        }
      }

      // Live 275N CO2 Inflation Volume Expansion + Self-Righting Sea-State Physics
      const targetScaleX = simInflatedRef.current ? 1.065 : 1.0;
      const targetScaleY = simInflatedRef.current ? 1.025 : 1.0;
      const targetScaleZ = simInflatedRef.current ? 1.13 : 1.0;
      holder.scale.x += (targetScaleX - holder.scale.x) * 0.08;
      holder.scale.y += (targetScaleY - holder.scale.y) * 0.08;
      holder.scale.z += (targetScaleZ - holder.scale.z) * 0.08;

      if (seaStateRef.current) {
        seaMesh.visible = true;
        const posAttr = seaGeo.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
          const x = posAttr.getX(i);
          const y = posAttr.getY(i);
          const z0 = seaBaseZ[i * 3 + 2];
          posAttr.setZ(i, z0 + Math.sin(x * 2.5 + t * 2.0) * 0.03 + Math.cos(y * 2.0 + t * 1.5) * 0.024);
        }
        posAttr.needsUpdate = true;
        seaGeo.computeVertexNormals();

        const targetPitch = simInflatedRef.current ? -0.14 : 0.04;
        holder.rotation.x += (targetPitch + Math.sin(t * 1.5) * 0.032 - holder.rotation.x) * 0.06;
        holder.rotation.z += (Math.cos(t * 1.2) * 0.04 - holder.rotation.z) * 0.06;
        holder.position.y += (Math.sin(t * 1.9) * 0.026 - holder.position.y) * 0.08;
      } else {
        seaMesh.visible = false;
        const targetPitchIdle = !isDraggingRef.current ? pointerTiltRef.current.y : 0;
        holder.rotation.x += (targetPitchIdle - holder.rotation.x) * 0.06;
        holder.rotation.z += (0 - holder.rotation.z) * 0.08;
        holder.position.y += (Math.sin(t * 1.15) * 0.012 - holder.position.y) * 0.08;
      }

      // Keep local bottom clipping plane locked smoothly to bobbing holder height
      if (activeClipPlaneRef.current.plane && typeof activeClipPlaneRef.current.baseY === "number") {
        activeClipPlaneRef.current.plane.constant = -(activeClipPlaneRef.current.baseY + holder.position.y);
      }

      // Dynamic Night Ops vs Daylight Clinical Studio lighting
      const isNightNow = nightOpsRef.current;
      scene.environmentIntensity += ((isNightNow ? 0.34 : 0.88) - scene.environmentIntensity) * 0.08;
      hemiLight.intensity += ((isNightNow ? 0.3 : 0.92) - hemiLight.intensity) * 0.08;
      keyLight.intensity += ((isNightNow ? 0.52 : 1.48) - keyLight.intensity) * 0.08;
      rimLight.color.setHex(isNightNow ? 0x38bdf8 : 0xeef6ff);
      rimLight.intensity += ((isNightNow ? 1.6 : 0.96) - rimLight.intensity) * 0.08;
      shadowMesh.visible = !isNightNow && !seaStateRef.current;

      if (simInflatedRef.current) {
        strobeOrb.visible = true;
        const isCovert = modeRef.current === "covert" || isNightNow;
        const pulse = isCovert
          ? 0.9 + 1.5 * Math.max(0, Math.sin(t * 3.4))
          : Math.sin(t * Math.PI * 2) > 0.72
          ? 4.2
          : 0.2;
        const strobeHex = modeRef.current === "covert" ? 0xef4444 : isNightNow ? 0x38bdf8 : 0xffffff;
        strobeOrbMat.color.setHex(strobeHex);
        strobeOrbMat.emissive.setHex(strobeHex);
        strobeOrbMat.emissiveIntensity = pulse;
        strobeLight.color.setHex(strobeHex);
        strobeLight.intensity = pulse * (isNightNow ? 1.4 : 0.72);
      } else {
        strobeOrb.visible = false;
        strobeLight.intensity = 0;
      }

      controls.update();
      renderer.render(scene, camera);

      // Update live 3D-projected hardware pins when user toggles Pins ON
      if (showPinsRef.current) {
        holder.updateMatrixWorld();
        holderCenterVec.set(0, 0.06, 0).applyMatrix4(holder.matrixWorld);
        const centerDist = camera.position.distanceTo(holderCenterVec);
        const cw = container.clientWidth || window.innerWidth;
        const ch = container.clientHeight || window.innerHeight;

        Object.entries(ZONE_FOCUS_MAP).forEach(([zoneId, cfg]) => {
          const el = pinRefs.current[zoneId];
          if (!el || !cfg.pinPos) return;
          tempPinVec.set(...cfg.pinPos).applyMatrix4(holder.matrixWorld);
          const pinDist = camera.position.distanceTo(tempPinVec);
          tempPinVec.project(camera);
          if (tempPinVec.z > 1) {
            el.style.opacity = "0";
            el.style.pointerEvents = "none";
            return;
          }
          const px = (tempPinVec.x * 0.5 + 0.5) * cw;
          const py = (-tempPinVec.y * 0.5 + 0.5) * ch;
          el.style.transform = `translate(-50%, -50%) translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
          el.style.opacity = pinDist > centerDist + 0.08 ? "0.32" : "1";
          el.style.pointerEvents = "auto";
        });
      }

      const dist = camera.position.distanceTo(controls.target);
      const z = Math.max(0.6, Math.min(3.2, Number((2.52 / Math.max(dist, 0.4)).toFixed(1))));
      setZoomHud((prev) => (prev === z ? prev : z));
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", onDragEnd);
      renderer.domElement.removeEventListener("pointerdown", onDragStart);
      shadowTex.dispose();
      seaAlphaTex.dispose();
      seaGeo.dispose();
      seaMat.dispose();
      controls.dispose();
      pmremGenerator.dispose();
      envTex.dispose();
      renderer.dispose();
      container.innerHTML = "";
    };
  }, [webglFailed]);

  // 2. Mount or swap pre-processed 3D GLB Mesh cleanly inside modelHolderRef
  useEffect(() => {
    if (!modelHolderRef.current || !sceneRef.current) return;
    let cancelled = false;
    const holder = modelHolderRef.current;

    const attachPreparedModel = (preparedModel) => {
      holder.children
        .filter((c) => c.userData.isVestModel)
        .forEach((old) => holder.remove(old));

      if (boxHelperRef.current) {
        holder.remove(boxHelperRef.current);
        boxHelperRef.current.dispose();
        boxHelperRef.current = null;
      }

      holder.add(preparedModel);
      activeClipPlaneRef.current = {
        plane: preparedModel.userData.clipPlane || null,
        baseY: preparedModel.userData.clipBottomY ?? null,
      };

      const boxHelper = new THREE.BoxHelper(preparedModel, nightOpsRef.current ? 0x38bdf8 : 0x0066cc);
      boxHelper.visible = showDims;
      holder.add(boxHelper);
      boxHelperRef.current = boxHelper;
      setGlbLoading(false);
    };

    if (glbCacheRef.current.has(activeGlbSrc)) {
      attachPreparedModel(glbCacheRef.current.get(activeGlbSrc));
      return;
    }

    setGlbLoading(true);
    const loader = new GLTFLoader();
    loader.load(
      activeGlbSrc,
      (gltf) => {
        if (cancelled) return;
        const prepared = prepareGlbModel(gltf.scene, customGlbUrl ? null : activeVariant.clipBottomY);
        glbCacheRef.current.set(activeGlbSrc, prepared);
        attachPreparedModel(prepared);
      },
      undefined,
      () => {
        if (!cancelled) setGlbLoading(false);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [activeGlbSrc]);

  // Toggle 3D metric wireframe dimensions helper
  useEffect(() => {
    if (boxHelperRef.current) {
      boxHelperRef.current.visible = showDims;
    }
  }, [showDims]);

  const enterManualMode = () => {
    manualOverrideRef.current = true;
    manualAnchorPRef.current = targetScrollPRef.current;
  };

  const focusOnZone = (zoneId) => {
    enterManualMode();
    if (onSelectZone) onSelectZone(zoneId);
    setAutoRotate(false);
    if (studioMode !== "glb") setStudioMode("glb");
    const cfg = ZONE_FOCUS_MAP[zoneId];
    if (!cfg) return;
    camTweenRef.current = {
      pos: new THREE.Vector3(...cfg.camPos),
      target: new THREE.Vector3(...cfg.target),
    };
  };

  const adjustZoom = (factor) => {
    if (!cameraRef.current || !controlsRef.current) return;
    enterManualMode();
    const cam = cameraRef.current;
    const tgt = controlsRef.current.target;
    const dir = cam.position.clone().sub(tgt);
    const nextLen = Math.max(1.0, Math.min(3.9, dir.length() * factor));
    dir.setLength(nextLen);
    camTweenRef.current = {
      pos: tgt.clone().add(dir),
      target: tgt.clone(),
    };
  };

  const resetView = () => {
    manualOverrideRef.current = false;
    setAutoRotate(false);
    setSimInflated(false);
    setSeaState(false);
    if (onNightChange) onNightChange(false);
    setShowPins(false);
    setShowDims(false);
    setCustomGlbUrl(null);
    setCustomGlbName("");
    setStudioMode("glb");
    setVariantId("hybrid");
    if (onModeChange) onModeChange("overt");
    camTweenRef.current = null;
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleVariantSelect = (v) => {
    enterManualMode();
    setCustomGlbUrl(null);
    setCustomGlbName("");
    setStudioMode("glb");
    setVariantId(v.id);
    if (onModeChange) onModeChange(v.modeVal);
    if (onNightChange) onNightChange(v.id === "csar");
    camTweenRef.current = {
      pos: new THREE.Vector3(0.26, 0.12, 2.52),
      target: new THREE.Vector3(0, 0.04, 0),
    };
  };

  const handleGlbUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    enterManualMode();
    if (customGlbUrl) URL.revokeObjectURL(customGlbUrl);
    setCustomGlbUrl(URL.createObjectURL(file));
    setCustomGlbName(file.name);
    setStudioMode("glb");
  };

  const scrollToChapter = (idx) => {
    manualOverrideRef.current = false;
    const el = sectionRef.current;
    if (!el) return;
    const maxScroll = Math.max(1, el.offsetHeight - window.innerHeight);
    const targetTop = el.offsetTop + (idx / (SCROLL_KEYFRAMES.length - 1)) * maxScroll;
    window.scrollTo({ top: targetTop, behavior: "smooth" });
  };

  const getSpot = (id) => hotspots.find((h) => h.id === id) || null;
  const activeSpot = getSpot(selectedZone) || hotspots[0];
  const activeTelemetry = ZONE_FOCUS_MAP[activeSpot?.id]?.telemetry;
  const isHero = activeChapterIdx === 0;

  const dockSurface = isNight
    ? "bg-slate-950/70 border-slate-700/60 text-slate-100 shadow-[0_18px_48px_rgba(0,0,0,0.55)]"
    : "bg-white/75 border-slate-200/80 text-slate-800 shadow-[0_14px_40px_rgba(15,23,42,0.08)]";

  return (
    <section ref={sectionRef} id="vest-3d" className="relative w-full">
      {/* ================================================================= */}
      {/* STICKY FULL-VIEWPORT CINEMATIC 3D STAGE (LAYER 0 -> 1 -> 2 -> 4)  */}
      {/* ================================================================= */}
      <div className="sticky top-0 h-screen w-full z-10 overflow-hidden">
        {/* LAYER 0: Subtle Ambient Studio Radiance behind the 3D Vest */}
        <div
          className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[620px] h-[620px] rounded-full blur-3xl transition-colors duration-700 ${
            isNight ? "bg-sky-500/15" : "bg-sky-200/35"
          }`}
        />

        {/* LAYER 1 (z-10): GIANT EDITORIAL DISPLAY TYPOGRAPHY *BEHIND* THE 3D VEST!! */}
        <div
          ref={bgWordContainerRef}
          className="pointer-events-none select-none absolute inset-0 z-10 flex flex-col items-center justify-center px-4 text-center will-change-transform"
        >
          <div
            className={`font-black uppercase tracking-[-0.048em] leading-[0.86] transition-all duration-700 ${
              isHero
                ? isNight
                  ? "text-[12vw] xl:text-[160px] text-white/[0.85]"
                  : "text-[12vw] xl:text-[160px] text-[#0f172a]/[0.86]"
                : isNight
                ? "text-[13vw] xl:text-[178px] display-watermark-night"
                : "text-[13vw] xl:text-[178px] display-watermark-day"
            }`}
          >
            <div>{activeChapter.bgWordTop}</div>
            <div>{activeChapter.bgWordBottom}</div>
          </div>
        </div>

        {/* LAYER 2 (z-20): BORDERLESS TRANSPARENT 3D WEBGL VEST *OVERLAPPING* THE TYPOGRAPHY! */}
        {!webglFailed && (
          <div
            key="webgl-cinematic-stage"
            ref={mountRef}
            className="relative z-20 w-full h-full cursor-grab active:cursor-grabbing"
          />
        )}

        {/* Soft bottom atmospheric fade blending the stage smoothly into lower sections */}
        <div
          className={`pointer-events-none absolute bottom-0 inset-x-0 h-28 z-20 transition-colors duration-700 ${
            isNight
              ? "bg-gradient-to-t from-[#040812] via-[#040812]/50 to-transparent"
              : "bg-gradient-to-t from-[#e6edf5] via-[#e6edf5]/45 to-transparent"
          }`}
        />

        {/* Optional 3D-Projected Hardware Hotspot Pins (OFF by default for pure unobstructed presentation) */}
        {studioMode === "glb" &&
          showPins &&
          !glbLoading &&
          !webglFailed &&
          Object.entries(ZONE_FOCUS_MAP).map(([zoneId, cfg]) => {
            const isSelected = activeSpot?.id === zoneId;
            return (
              <button
                key={zoneId}
                ref={(el) => {
                  pinRefs.current[zoneId] = el;
                }}
                onClick={() => focusOnZone(zoneId)}
                title={cfg.shortLabel}
                className={`absolute top-0 left-0 z-30 w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center border shadow-md transition-colors ${
                  isSelected
                    ? "bg-[#0066CC] border-white text-white ring-2 ring-[#0066CC]/40"
                    : isNight
                    ? "bg-slate-900/90 border-sky-400/70 text-sky-200 hover:bg-[#0066CC] hover:text-white"
                    : "bg-white/95 border-slate-300 text-[#1D1D1F] hover:bg-[#1D1D1F] hover:text-white"
                }`}
              >
                {cfg.pinNum}
              </button>
            );
          })}

        {glbLoading && studioMode === "glb" && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-30">
            <div
              className={`flex items-center gap-2.5 rounded-full backdrop-blur-xl px-4 py-2 border text-xs font-medium ${dockSurface}`}
            >
              <Loader2 className="w-4 h-4 animate-spin text-[#0066CC]" />
              Loading 95k-Triangle PBR Mesh ({activeVariant.label})...
            </div>
          </div>
        )}

        {/* Top-Right Minimal Metric Dimensions & Zoom Telemetry HUD */}
        <div className="pointer-events-none absolute top-20 right-6 lg:right-12 z-30 flex flex-col items-end gap-2">
          {showDims && (
            <div
              className={`pointer-events-auto rounded-2xl backdrop-blur-xl px-4 py-2.5 border text-[11px] font-mono space-y-0.5 transition-colors duration-500 ${dockSurface}`}
            >
              <div className={isNight ? "text-sky-400 font-semibold" : "text-[#0066CC] font-semibold"}>
                1:1 PHYSICAL DIMENSIONS
              </div>
              <div>{customGlbName ? customGlbName : activeVariant.dimsCm}</div>
              <div className={isNight ? "text-slate-400" : "text-slate-500"}>275 N Buoyancy • 2.0 L FO • 95k Tris</div>
            </div>
          )}

          {zoomHud > 1.35 && activeTelemetry && (
            <div className="pointer-events-auto hidden sm:flex items-center gap-2 rounded-full bg-[#1D1D1F]/85 backdrop-blur-md px-3.5 py-1.5 text-white text-[11px] font-mono border border-slate-700/60 shadow-lg">
              <Cpu className="w-3.5 h-3.5 text-sky-400" />
              <span>{activeTelemetry}</span>
            </div>
          )}
        </div>

        {/* Optional Studio Photos / 2×2 Internals Lightbox Overlay */}
        {studioMode !== "glb" && (
          <div className="absolute inset-x-4 top-20 bottom-20 lg:inset-x-24 z-40 flex flex-col rounded-3xl backdrop-blur-2xl border p-4 shadow-2xl bg-white/92 border-slate-200">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
              <div className="flex flex-wrap items-center gap-1.5">
                {studioMode === "photos"
                  ? STUDIO_ANGLES.map((a, idx) => (
                      <button
                        key={a.id}
                        onClick={() => setPhotoAngleIdx(idx)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                          photoAngleIdx === idx ? "bg-[#1D1D1F] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {a.label}
                      </button>
                    ))
                  : EXPLODED_SHEETS.map((s, idx) => (
                      <button
                        key={s.id}
                        onClick={() => setExplodedIdx(idx)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                          explodedIdx === idx ? "bg-[#1D1D1F] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
              </div>
              <button
                onClick={() => setStudioMode("glb")}
                className="px-3 py-1 rounded-full bg-[#0066CC] text-white text-xs font-semibold flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" /> Back to 3D
              </button>
            </div>
            <div className="flex-1 flex items-center justify-center overflow-hidden pt-3">
              <img
                src={`/designs/${
                  studioMode === "exploded" ? EXPLODED_SHEETS[explodedIdx].file : STUDIO_ANGLES[photoAngleIdx].file
                }`}
                alt="Studio Reference"
                className="max-h-full max-w-full object-contain rounded-2xl shadow-md"
              />
            </div>
          </div>
        )}

        {/* Right-Edge Minimal Vertical Progress Rail */}
        <div className="hidden lg:flex absolute right-5 top-1/2 -translate-y-1/2 z-30 flex-col items-end gap-2.5">
          {SCROLL_KEYFRAMES.map((ch, idx) => {
            const active = activeChapterIdx === idx;
            return (
              <button
                key={ch.id}
                onClick={() => scrollToChapter(idx)}
                className="group flex items-center gap-2 py-0.5"
                title={ch.navLabel}
              >
                <span
                  className={`text-[10px] font-mono uppercase tracking-wider transition-opacity ${
                    active
                      ? isNight
                        ? "text-sky-400 opacity-100 font-semibold"
                        : "text-[#0066CC] opacity-100 font-semibold"
                      : isNight
                      ? "text-slate-400 opacity-0 group-hover:opacity-100"
                      : "text-slate-500 opacity-0 group-hover:opacity-100"
                  }`}
                >
                  {ch.navLabel}
                </span>
                <span
                  className={`block rounded-full transition-all duration-300 ${
                    active
                      ? isNight
                        ? "w-2 h-6 bg-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.7)]"
                        : "w-2 h-6 bg-[#0066CC]"
                      : isNight
                      ? "w-1.5 h-1.5 bg-slate-600 group-hover:bg-slate-400"
                      : "w-1.5 h-1.5 bg-slate-400/70 group-hover:bg-slate-600"
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* ULTRA-SLIM BOTTOM-CENTER FLOATING CAPSULE DOCK (CLEAR OF THE VEST!) */}
        <div className="pointer-events-none absolute bottom-4 inset-x-4 z-40 flex flex-col items-center gap-2">
          {/* Expandable Studio Controls Popover */}
          {controlsOpen && (
            <div
              className={`pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 max-w-2xl rounded-2xl backdrop-blur-2xl px-3 py-2 border transition-all ${dockSurface}`}
            >
              <button
                onClick={() => {
                  enterManualMode();
                  setSimInflated((v) => !v);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition ${
                  simInflated
                    ? "bg-orange-600 text-white"
                    : isNight
                    ? "bg-slate-800/80 text-slate-200 hover:bg-slate-700"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Zap className="w-3 h-3" /> {simInflated ? "275N CO2 On" : "CO2 + Strobe"}
              </button>

              <button
                onClick={() => {
                  enterManualMode();
                  setSeaState((v) => !v);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition ${
                  seaState
                    ? "bg-sky-600 text-white"
                    : isNight
                    ? "bg-slate-800/80 text-slate-200 hover:bg-slate-700"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Waves className="w-3 h-3" /> Sea-State 1.2m
              </button>

              <button
                onClick={() => onNightChange && onNightChange(!isNight)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition ${
                  isNight
                    ? "bg-sky-500/20 text-sky-300 border border-sky-400/40"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {isNight ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
                {isNight ? "Day Studio" : "Night Ops"}
              </button>

              <button
                onClick={() => setShowPins((v) => !v)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition ${
                  showPins
                    ? isNight
                      ? "bg-slate-100 text-slate-900"
                      : "bg-[#1D1D1F] text-white"
                    : isNight
                    ? "bg-slate-800/80 text-slate-300"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                <MapPin className="w-3 h-3" /> 3D Pins
              </button>

              <button
                onClick={() => setShowDims((v) => !v)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition ${
                  showDims
                    ? "bg-[#0066CC] text-white"
                    : isNight
                    ? "bg-slate-800/80 text-slate-300"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                <Ruler className="w-3 h-3" /> 1:1 Scale
              </button>

              <button
                onClick={() => {
                  enterManualMode();
                  setAutoRotate((v) => !v);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition ${
                  autoRotate
                    ? "bg-[#0066CC] text-white"
                    : isNight
                    ? "bg-slate-800/80 text-slate-300"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {autoRotate ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />} 360° Spin
              </button>

              <div className="flex items-center gap-1 pl-1 border-l border-slate-400/30">
                {[
                  { label: "0°", pos: [0, 0.12, 2.52] },
                  { label: "90°", pos: [2.52, 0.12, 0] },
                  { label: "180°", pos: [0, 0.12, -2.52] },
                  { label: "270°", pos: [-2.52, 0.12, 0] },
                ].map((ang) => (
                  <button
                    key={ang.label}
                    onClick={() => {
                      enterManualMode();
                      setStudioMode("glb");
                      setAutoRotate(false);
                      camTweenRef.current = {
                        pos: new THREE.Vector3(...ang.pos),
                        target: new THREE.Vector3(0, 0.04, 0),
                      };
                    }}
                    className={`px-2 py-1 rounded-full text-[10px] font-mono font-semibold ${
                      isNight ? "hover:bg-slate-800 text-slate-300" : "hover:bg-slate-100 text-slate-600"
                    }`}
                  >
                    {ang.label}
                  </button>
                ))}
                <button
                  onClick={() => adjustZoom(0.82)}
                  className={`p-1 rounded-full ${isNight ? "hover:bg-slate-800" : "hover:bg-slate-100"}`}
                  title="Zoom In"
                >
                  <Plus className="w-3 h-3" />
                </button>
                <button
                  onClick={() => adjustZoom(1.22)}
                  className={`p-1 rounded-full ${isNight ? "hover:bg-slate-800" : "hover:bg-slate-100"}`}
                  title="Zoom Out"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <button
                  onClick={() => setStudioMode((m) => (m === "photos" ? "glb" : "photos"))}
                  className={`p-1.5 rounded-full ${
                    studioMode === "photos" ? "bg-[#0066CC] text-white" : isNight ? "hover:bg-slate-800" : "hover:bg-slate-100"
                  }`}
                  title="Studio Photos"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setStudioMode((m) => (m === "exploded" ? "glb" : "exploded"))}
                  className={`p-1.5 rounded-full ${
                    studioMode === "exploded" ? "bg-[#0066CC] text-white" : isNight ? "hover:bg-slate-800" : "hover:bg-slate-100"
                  }`}
                  title="2×2 Internals"
                >
                  <Layers className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className={`p-1.5 rounded-full ${isNight ? "hover:bg-slate-800" : "hover:bg-slate-100"}`}
                  title="Upload Custom .GLB"
                >
                  <Upload className="w-3.5 h-3.5" />
                </button>
                <input ref={fileInputRef} type="file" accept=".glb,.gltf" onChange={handleGlbUpload} className="hidden" />
                <button
                  onClick={resetView}
                  className={`p-1.5 rounded-full ${isNight ? "hover:bg-slate-800" : "hover:bg-slate-100"}`}
                  title="Reset"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Primary Single-Line Minimal Capsule Pill */}
          <div
            className={`pointer-events-auto flex items-center gap-1 rounded-full backdrop-blur-2xl px-2 py-1.5 border transition-colors duration-500 ${dockSurface}`}
          >
            {GLB_VARIANTS.map((v) => {
              const selected = !customGlbUrl && variantId === v.id && studioMode === "glb";
              return (
                <button
                  key={v.id}
                  onClick={() => handleVariantSelect(v)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold transition ${
                    selected
                      ? v.id === "csar"
                        ? "bg-emerald-700 text-white shadow-sm"
                        : "bg-[#1D1D1F] text-white shadow-sm"
                      : isNight
                      ? "text-slate-300 hover:bg-slate-800"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {v.shortLabel}
                </button>
              );
            })}

            <span className="h-4 w-px bg-slate-400/30 mx-1" />

            <button
              onClick={() => setControlsOpen((o) => !o)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1.5 transition ${
                controlsOpen
                  ? "bg-[#0066CC] text-white"
                  : isNight
                  ? "text-slate-200 hover:bg-slate-800"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" />
              Controls
              {controlsOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
            </button>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* FOREGROUND BORDERLESS EDITORIAL SCROLL TRACK (Z-30, ZERO BOXES!)  */}
      {/* ================================================================= */}
      <div className="relative z-30 pointer-events-none -mt-[100vh] max-w-7xl mx-auto px-6 sm:px-10 pb-20">
        {/* CHAPTER 0: MONUMENTAL BORDERLESS HERO OVERLAY (CORNER MICRO-COPY ONLY) */}
        <article
          ref={(el) => {
            chapterRefs.current["hero"] = el;
          }}
          className="h-screen flex flex-col justify-between pt-20 pb-20"
        >
          <div className="text-center">
            <span
              className={`inline-block text-[11px] font-mono uppercase tracking-[0.22em] font-semibold ${
                isNight ? "text-sky-400" : "text-[#0066CC]"
              }`}
            >
              All-Domain Maritime Survival Jacket • Version 8.0
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6">
            <div className="pointer-events-auto max-w-xs space-y-2">
              <div className={`text-[11px] font-mono uppercase tracking-wider ${isNight ? "text-slate-400" : "text-slate-500"}`}>
                0.62 m Metric • 95K PBR Normal/AO
              </div>
              <p className={`text-xs sm:text-sm leading-relaxed ${isNight ? "text-slate-300" : "text-slate-600"}`}>
                275N self-righting buoyancy, 406 MHz MEOSAR, dry-contact ECG, and 2.0L forward-osmosis hydration — drag
                360° or scroll through every system.
              </p>
            </div>

            <button
              onClick={() => scrollToChapter(1)}
              className={`pointer-events-auto group flex items-center gap-2 text-xs font-mono uppercase tracking-wider font-semibold transition ${
                isNight ? "text-sky-300 hover:text-white" : "text-[#1D1D1F] hover:text-[#0066CC]"
              }`}
            >
              Scroll to explore
              <ArrowDown className="w-3.5 h-3.5 group-hover:translate-y-0.5 transition-transform" />
            </button>
          </div>
        </article>

        {/* CHAPTERS 1..5: PURE BORDERLESS EDITORIAL TYPOGRAPHY WEAVING LEFT / RIGHT */}
        {SCROLL_KEYFRAMES.slice(1).map((ch, i) => {
          const chapterIdx = i + 1;
          const primarySpot = getSpot(ch.zoneId);
          const altSpot = ch.altZoneId ? getSpot(ch.altZoneId) : null;
          const isCurrent = activeChapterIdx === chapterIdx;
          const isCsarChapter = ch.id === "chapter-csar";
          const isRightAligned = ch.align === "right";

          return (
            <article
              key={ch.id}
              ref={(el) => {
                chapterRefs.current[ch.id] = el;
              }}
              className={`min-h-[86vh] flex items-center py-12 ${
                isRightAligned ? "justify-end lg:pr-24" : "justify-start"
              }`}
            >
              <div
                className={`pointer-events-auto max-w-md w-full space-y-5 transition-all duration-700 ${
                  isCurrent ? "opacity-100 translate-y-0" : "opacity-35 translate-y-3"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`text-[11px] font-mono font-semibold uppercase tracking-[0.16em] ${
                      isCsarChapter
                        ? "text-emerald-400"
                        : isNight
                        ? "text-sky-400"
                        : "text-[#0066CC]"
                    }`}
                  >
                    {ch.kicker}
                  </span>
                </div>

                {isCsarChapter ? (
                  <>
                    <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.08]">
                      Military Covert CSAR & Night-Ops Control
                    </h2>
                    <p className={`text-sm sm:text-base leading-relaxed ${isNight ? "text-slate-300" : "text-slate-600"}`}>
                      Matte olive-drab 500D Cordura conceals the internal 275N high-visibility orange bladder until
                      deployment. Covert mode activates LPI/LPD 455 ms MSK bursts, ChaCha20-Poly1305 IFF, and 850 nm
                      NVG-only infrared strobing.
                    </p>
                    <div className={`h-px w-16 ${isNight ? "bg-emerald-400/50" : "bg-slate-300"}`} />
                    <ul className={`space-y-2.5 text-xs sm:text-[13px] ${isNight ? "text-slate-300" : "text-slate-600"}`}>
                      <li>— Covert/overt radio switch prevents hostile DF homing prior to friendly IFF</li>
                      <li>— Internal zip-cutaway SOLAS bladder + quilted aluminized thermal med kit</li>
                      <li>— Seamless full-portal Night Ops lighting preserves nocturnal contrast</li>
                    </ul>
                  </>
                ) : (
                  primarySpot && (
                    <>
                      <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.08]">
                        {primarySpot.title}
                      </h2>
                      <p className={`text-sm sm:text-base leading-relaxed ${isNight ? "text-slate-300" : "text-slate-600"}`}>
                        {primarySpot.summary}
                      </p>
                      <div className={`h-px w-16 ${isNight ? "bg-sky-400/50" : "bg-slate-300"}`} />
                      <ul className={`space-y-2.5 text-xs sm:text-[13px] ${isNight ? "text-slate-300" : "text-slate-600"}`}>
                        {primarySpot.specs.map((spec, idx) => (
                          <li key={idx} className="leading-relaxed">
                            — {spec}
                          </li>
                        ))}
                      </ul>
                    </>
                  )
                )}

                {/* Minimal Inline Text Actions (Zero Cluttered Boxes) */}
                <div className="flex flex-wrap items-center gap-5 pt-2">
                  <button
                    onClick={() => focusOnZone(ch.zoneId)}
                    className={`group inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider font-semibold transition ${
                      isNight ? "text-sky-300 hover:text-white" : "text-[#0066CC] hover:text-black"
                    }`}
                  >
                    Inspect {ZONE_FOCUS_MAP[ch.zoneId]?.shortLabel}
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                  {altSpot && (
                    <button
                      onClick={() => focusOnZone(ch.altZoneId)}
                      className={`group inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider font-semibold transition ${
                        isNight ? "text-slate-300 hover:text-sky-300" : "text-slate-600 hover:text-[#0066CC]"
                      }`}
                    >
                      {ZONE_FOCUS_MAP[ch.altZoneId]?.shortLabel}
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
