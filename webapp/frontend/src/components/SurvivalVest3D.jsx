import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  ArrowDown,
  Box,
  Camera,
  CheckCircle2,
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
  Sun,
  Upload,
  Waves,
  X,
  Zap,
} from "lucide-react";

const GLB_VARIANTS = [
  {
    id: "hybrid",
    label: "Hybrid Cutaway",
    modeVal: "overt",
    glbFile: "/designs/hybrid_vest_real.glb",
    dimsCm: "62.0 × 39.5 × 31.2 cm",
  },
  {
    id: "merchant",
    label: "Merchant SOLAS",
    modeVal: "overt",
    glbFile: "/designs/merchant_solas_real.glb",
    dimsCm: "62.0 × 38.2 × 31.2 cm",
  },
  {
    id: "csar",
    label: "Military Covert CSAR",
    modeVal: "covert",
    glbFile: "/designs/military_csar_real.glb",
    dimsCm: "62.0 × 39.2 × 32.2 cm",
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

// Normalized 3D viewpoints & floating hotspot pin coordinates (vest fitted to ~1.34 units tall)
const ZONE_FOCUS_MAP = {
  collar_beacon: {
    pinNum: 1,
    pinPos: [0.16, 0.46, 0.15],
    shortLabel: "Collar Beacon",
    camPos: [0.46, 0.58, 1.38],
    target: [0.06, 0.37, 0.02],
    telemetry: "406 MHz (5W) + AIS 972 + ChaCha20",
  },
  flare_siren_strobe: {
    pinNum: 2,
    pinPos: [0.04, 0.44, 0.19],
    shortLabel: "Flare & Strobe",
    camPos: [-0.36, 0.54, 1.34],
    target: [0.02, 0.35, 0.04],
    telemetry: "Dual White/IR Strobe + 110dB Siren + Mk79",
  },
  chest_ecg: {
    pinNum: 3,
    pinPos: [0.0, 0.23, 0.17],
    shortLabel: "Chest ECG",
    camPos: [-0.1, 0.25, 1.38],
    target: [0.0, 0.18, 0.05],
    telemetry: "Dry-Contact Titanium ECG + Sapphire PPG",
  },
  shell_buoyancy: {
    pinNum: 4,
    pinPos: [0.08, 0.03, 0.19],
    shortLabel: "SOLAS 275N",
    camPos: [0.38, 0.16, 2.48],
    target: [0.0, 0.03, 0.0],
    telemetry: "500D Cordura Cover / 275N TPU Bladder",
  },
  fo_hydration: {
    pinNum: 5,
    pinPos: [-0.18, -0.16, 0.17],
    shortLabel: "FO Hydration",
    camPos: [-1.08, -0.05, 1.32],
    target: [-0.14, -0.14, 0.04],
    telemetry: "2.0L Passive Forward-Osmosis + Silicone Tube",
  },
  thermal_med: {
    pinNum: 6,
    pinPos: [0.2, -0.27, 0.17],
    shortLabel: "Thermal Med",
    camPos: [0.56, -0.26, 1.44],
    target: [0.12, -0.26, 0.06],
    telemetry: "Aluminized Aerogel + 18-22°C PCM + neffy",
  },
};

const STORY_CHAPTERS = [
  {
    id: "hero",
    navLabel: "Overview",
    kicker: "VERSION 7.0 • SEAMLESS 360° PBR 3D • 95K-TRIANGLE NORMAL/AO",
    zoneId: "shell_buoyancy",
    variantId: "hybrid",
    camPos: [0.46, 0.13, 2.56],
    target: [0, 0.02, 0],
    simInflated: false,
    seaState: false,
    nightOps: false,
    showDims: false,
  },
  {
    id: "chapter-rf",
    navLabel: "Collar RF",
    kicker: "01 / UPPER COLLAR & ELEVATED ANTENNA",
    zoneId: "collar_beacon",
    altZoneId: "flare_siren_strobe",
    variantId: "hybrid",
    camPos: [0.46, 0.58, 1.38],
    target: [0.06, 0.37, 0.02],
    simInflated: false,
    seaState: false,
    nightOps: false,
    showDims: false,
  },
  {
    id: "chapter-ecg",
    navLabel: "Chest ECG",
    kicker: "02 / INNER CHEST BIOMETRIC TRIAGE",
    zoneId: "chest_ecg",
    variantId: "hybrid",
    camPos: [-0.1, 0.25, 1.38],
    target: [0.0, 0.18, 0.05],
    simInflated: false,
    seaState: false,
    nightOps: false,
    showDims: false,
  },
  {
    id: "chapter-solas",
    navLabel: "SOLAS 275N",
    kicker: "03 / MERCHANT SOLAS & SEA-STATE 1.2M",
    zoneId: "shell_buoyancy",
    variantId: "merchant",
    camPos: [0.36, 0.18, 2.48],
    target: [0.0, 0.02, 0.0],
    simInflated: true,
    seaState: true,
    nightOps: false,
    showDims: false,
  },
  {
    id: "chapter-hydration",
    navLabel: "FO + Med",
    kicker: "04 / FORWARD-OSMOSIS & AEROGEL THERMAL",
    zoneId: "fo_hydration",
    altZoneId: "thermal_med",
    variantId: "hybrid",
    camPos: [-0.94, -0.06, 1.72],
    target: [-0.04, -0.14, 0.04],
    simInflated: false,
    seaState: false,
    nightOps: false,
    showDims: true,
  },
  {
    id: "chapter-csar",
    navLabel: "Night CSAR",
    kicker: "05 / MILITARY COVERT CSAR & NIGHT OPS",
    zoneId: "collar_beacon",
    variantId: "csar",
    camPos: [-0.36, 0.14, 2.48],
    target: [0.0, 0.02, 0.0],
    simInflated: true,
    seaState: false,
    nightOps: true,
    showDims: false,
  },
];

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
  g.addColorStop(0, "rgba(15, 23, 42, 0.22)");
  g.addColorStop(0.5, "rgba(15, 23, 42, 0.08)");
  g.addColorStop(1, "rgba(15, 23, 42, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Smooth circular radial alpha falloff so Sea-State ocean plane blends seamlessly into the page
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

// Pre-process each loaded GLB once so scrolling between all 3 vests is instantaneous (<2ms)
function prepareGlbModel(sourceRoot) {
  const model = sourceRoot.clone(true);
  model.userData.isVestModel = true;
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
        child.material.needsUpdate = true;
      }
    }
  });

  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const fitScale = 1.34 / maxDim;
  model.scale.setScalar(fitScale);
  model.position.sub(center.multiplyScalar(fitScale));
  model.position.y -= 0.02;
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
  const mountRef = useRef(null);
  const fileInputRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const controlsRef = useRef(null);
  const modelHolderRef = useRef(null);
  const boxHelperRef = useRef(null);
  const glbCacheRef = useRef(new Map());
  const camTweenRef = useRef(null);
  const pinRefs = useRef({});
  const chapterRefs = useRef({});
  const pointerTiltRef = useRef({ x: 0, y: 0 });
  const isDraggingRef = useRef(false);

  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [studioMode, setStudioMode] = useState("glb"); // "glb" | "photos" | "exploded"
  const [variantId, setVariantId] = useState("hybrid");
  const [photoAngleIdx, setPhotoAngleIdx] = useState(1);
  const [explodedIdx, setExplodedIdx] = useState(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [simInflated, setSimInflated] = useState(false);
  const [seaState, setSeaState] = useState(false);
  const [showPins, setShowPins] = useState(true);
  const [showDims, setShowDims] = useState(false);
  const [zoomHud, setZoomHud] = useState(1.0);
  const [glbLoading, setGlbLoading] = useState(true);
  const [customGlbUrl, setCustomGlbUrl] = useState(null);
  const [customGlbName, setCustomGlbName] = useState("");
  const [webglFailed, setWebglFailed] = useState(false);

  const activeVariant = GLB_VARIANTS.find((v) => v.id === variantId) || GLB_VARIANTS[0];
  const activeGlbSrc = customGlbUrl || activeVariant.glbFile;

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

  // Apply external variant request (e.g. clicking "Inspect in 3D" from the Renders Gallery)
  useEffect(() => {
    if (!externalVariantRequest?.id) return;
    const found = GLB_VARIANTS.find((v) => v.id === externalVariantRequest.id);
    if (!found) return;
    setCustomGlbUrl(null);
    setCustomGlbName("");
    setStudioMode("glb");
    setVariantId(found.id);
    if (onModeChange) onModeChange(found.modeVal);
    if (onNightChange) onNightChange(found.id === "csar");
    if (modelHolderRef.current) modelHolderRef.current.rotation.y = 0;
    camTweenRef.current = {
      pos: new THREE.Vector3(0.4, 0.13, 2.52),
      target: new THREE.Vector3(0, 0.02, 0),
    };
  }, [externalVariantRequest]);

  // Apply scroll-driven chapter choreography cleanly
  const applyChapterChoreography = (idx) => {
    const ch = STORY_CHAPTERS[idx];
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
    setAutoRotate(false);
    if (modelHolderRef.current) {
      // Smoothly return any manual spin back toward natural orientation via tween target
      modelHolderRef.current.rotation.y = 0;
    }
    camTweenRef.current = {
      pos: new THREE.Vector3(...ch.camPos),
      target: new THREE.Vector3(...ch.target),
    };
  };

  // Observe scrollytelling chapters as user scrolls vertically
  useEffect(() => {
    let lastActive = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length === 0) return;
        const idx = Number(visible[0].target.getAttribute("data-chapter-idx"));
        if (!Number.isNaN(idx) && idx !== lastActive) {
          lastActive = idx;
          applyChapterChoreography(idx);
        }
      },
      {
        rootMargin: "-32% 0px -32% 0px",
        threshold: [0.15, 0.45, 0.7],
      }
    );

    Object.values(chapterRefs.current).forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  // 1. Initialize Borderless Transparent Three.js PBR Stage (alpha: true, blends directly into page!)
  useEffect(() => {
    if (webglFailed) return;
    const container = mountRef.current;
    if (!container) return;

    const getSize = () => ({
      w: container.clientWidth || window.innerWidth,
      h: container.clientHeight || Math.max(560, window.innerHeight - 64),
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
    scene.background = null; // True seamless page blending!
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
    camera.position.set(0.46, 0.13, 2.56);
    cameraRef.current = camera;

    const applyResponsiveViewOffset = (w, h) => {
      camera.aspect = w / h;
      if (w >= 1024) {
        // Offset frustum left so vest renders smoothly centered in the right 58% showcase zone
        camera.setViewOffset(w, h, -w * 0.185, 0, w, h);
      } else {
        camera.clearViewOffset();
      }
      camera.updateProjectionMatrix();
    };
    applyResponsiveViewOffset(initW, initH);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.enableZoom = false; // Keep mouse-wheel free for silky scrollytelling! Use +/- dock buttons for zoom.
    controls.minDistance = 0.85;
    controls.maxDistance = 4.6;
    controls.target.set(0, 0.02, 0);
    controlsRef.current = controls;

    // 3-point photographic lighting + dynamic Night Ops rig
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xdbe4ef, 0.92);
    scene.add(hemiLight);
    const keyLight = new THREE.DirectionalLight(0xfffcf5, 1.45);
    keyLight.position.set(2.5, 4.2, 3.8);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xeef6ff, 0.95);
    rimLight.position.set(-2.8, 2.4, -3.2);
    scene.add(rimLight);

    const shadowTex = createShadowTexture();
    const shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.9),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = -0.73;
    scene.add(shadowMesh);

    // Seamless circular radial-feathered translucent Atlantic ocean wave disk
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
    seaMesh.position.y = -0.15;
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
    strobeOrb.position.set(0.15, 0.46, 0.17);
    strobeOrb.visible = false;
    holder.add(strobeOrb);

    const strobeLight = new THREE.PointLight(0xffffff, 0, 2.4);
    strobeLight.position.set(0.15, 0.48, 0.23);
    holder.add(strobeLight);

    // Silently pre-warm & pre-process all 3 GLBs so scroll transitions never stutter
    const loader = new GLTFLoader();
    GLB_VARIANTS.forEach((v) => {
      if (!glbCacheRef.current.has(v.glbFile)) {
        loader.load(
          v.glbFile,
          (gltf) => {
            glbCacheRef.current.set(v.glbFile, prepareGlbModel(gltf.scene));
          },
          undefined,
          () => {}
        );
      }
    });

    const handleResize = () => {
      if (!container) return;
      const { w, h } = getSize();
      applyResponsiveViewOffset(w, h);
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    const handlePointerMove = (e) => {
      if (isDraggingRef.current) return;
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      pointerTiltRef.current.x = nx * 0.085;
      pointerTiltRef.current.y = ny * 0.04;
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    const onDragStart = () => {
      isDraggingRef.current = true;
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
    let spinBaseYaw = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      if (autoRotateRef.current && !camTweenRef.current) {
        spinBaseYaw += 0.007;
        holder.rotation.y = spinBaseYaw;
      } else if (!isDraggingRef.current) {
        // Gentle lifelike cursor-parallax sway around the current orientation
        if (camTweenRef.current) spinBaseYaw = 0;
        const targetYaw = spinBaseYaw + pointerTiltRef.current.x;
        holder.rotation.y += (targetYaw - holder.rotation.y) * 0.04;
      }

      // Live 275N CO2 Inflation Volume Expansion + Self-Righting Sea-State Physics
      const targetScaleX = simInflatedRef.current ? 1.07 : 1.0;
      const targetScaleY = simInflatedRef.current ? 1.03 : 1.0;
      const targetScaleZ = simInflatedRef.current ? 1.14 : 1.0;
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
        holder.rotation.x += (targetPitch + Math.sin(t * 1.5) * 0.035 - holder.rotation.x) * 0.06;
        holder.rotation.z += (Math.cos(t * 1.2) * 0.042 - holder.rotation.z) * 0.06;
        holder.position.y += (Math.sin(t * 1.9) * 0.03 - holder.position.y) * 0.08;
      } else {
        seaMesh.visible = false;
        const targetPitchIdle = !isDraggingRef.current ? pointerTiltRef.current.y : 0;
        holder.rotation.x += (targetPitchIdle - holder.rotation.x) * 0.06;
        holder.rotation.z += (0 - holder.rotation.z) * 0.08;
        holder.position.y += (Math.sin(t * 1.15) * 0.012 - holder.position.y) * 0.08;
      }

      // Dynamic Night Ops vs Daylight Clinical Studio lighting
      const isNightNow = nightOpsRef.current;
      scene.environmentIntensity += ((isNightNow ? 0.34 : 0.88) - scene.environmentIntensity) * 0.08;
      hemiLight.intensity += ((isNightNow ? 0.3 : 0.92) - hemiLight.intensity) * 0.08;
      keyLight.intensity += ((isNightNow ? 0.5 : 1.45) - keyLight.intensity) * 0.08;
      rimLight.color.setHex(isNightNow ? 0x38bdf8 : 0xeef6ff);
      rimLight.intensity += ((isNightNow ? 1.55 : 0.95) - rimLight.intensity) * 0.08;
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
        strobeLight.intensity = pulse * (isNightNow ? 1.35 : 0.7);
      } else {
        strobeOrb.visible = false;
        strobeLight.intensity = 0;
      }

      if (camTweenRef.current) {
        camera.position.lerp(camTweenRef.current.pos, 0.085);
        controls.target.lerp(camTweenRef.current.target, 0.085);
        if (camera.position.distanceTo(camTweenRef.current.pos) < 0.015) {
          camTweenRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      // Update live 3D-projected hardware hotspot pins (includes responsive setViewOffset automatically!)
      if (showPinsRef.current) {
        holder.updateMatrixWorld();
        holderCenterVec.set(0, 0.02, 0).applyMatrix4(holder.matrixWorld);
        const centerDist = camera.position.distanceTo(holderCenterVec);
        const cw = container.clientWidth || window.innerWidth;
        const ch = container.clientHeight || Math.max(560, window.innerHeight - 64);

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
      const z = Math.max(0.6, Math.min(3.2, Number((2.56 / Math.max(dist, 0.4)).toFixed(1))));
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
        const prepared = prepareGlbModel(gltf.scene);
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

  const focusOnZone = (zoneId) => {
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
    setAutoRotate(false);
    setSimInflated(false);
    setSeaState(false);
    if (onNightChange) onNightChange(false);
    setShowPins(true);
    setShowDims(false);
    setCustomGlbUrl(null);
    setCustomGlbName("");
    setStudioMode("glb");
    setVariantId("hybrid");
    if (onModeChange) onModeChange("overt");
    if (modelHolderRef.current) modelHolderRef.current.rotation.y = 0;
    camTweenRef.current = {
      pos: new THREE.Vector3(0.46, 0.13, 2.56),
      target: new THREE.Vector3(0, 0.02, 0),
    };
  };

  const handleVariantSelect = (v) => {
    setCustomGlbUrl(null);
    setCustomGlbName("");
    setStudioMode("glb");
    setVariantId(v.id);
    if (onModeChange) onModeChange(v.modeVal);
    if (onNightChange) onNightChange(v.id === "csar");
    if (modelHolderRef.current) modelHolderRef.current.rotation.y = 0;
    camTweenRef.current = {
      pos: new THREE.Vector3(0.4, 0.13, 2.52),
      target: new THREE.Vector3(0, 0.02, 0),
    };
  };

  const handleGlbUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customGlbUrl) URL.revokeObjectURL(customGlbUrl);
    setCustomGlbUrl(URL.createObjectURL(file));
    setCustomGlbName(file.name);
    setStudioMode("glb");
  };

  const scrollToChapter = (idx) => {
    const ch = STORY_CHAPTERS[idx];
    const el = ch && chapterRefs.current[ch.id];
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    applyChapterChoreography(idx);
  };

  const getSpot = (id) => hotspots.find((h) => h.id === id) || null;
  const activeSpot = getSpot(selectedZone) || hotspots[0];
  const activeTelemetry = ZONE_FOCUS_MAP[activeSpot?.id]?.telemetry;

  const glassCard = isNight
    ? "bg-slate-950/65 border-slate-700/60 text-slate-100 shadow-[0_20px_60px_rgba(0,0,0,0.45)]"
    : "bg-white/75 border-white/80 text-[#1D1D1F] shadow-[0_20px_50px_rgba(15,23,42,0.08)]";

  const dockSurface = isNight
    ? "bg-slate-950/75 border-slate-700/70 text-slate-100 shadow-[0_16px_44px_rgba(0,0,0,0.5)]"
    : "bg-white/80 border-slate-200/80 text-slate-800 shadow-[0_14px_40px_rgba(15,23,42,0.09)]";

  return (
    <section id="vest-3d" className="relative w-full">
      {/* ================================================================= */}
      {/* LAYER A: STICKY BORDERLESS TRANSPARENT 3D STAGE                   */}
      {/* ================================================================= */}
      <div className="sticky top-16 h-[56vh] lg:h-[calc(100vh-4rem)] w-full z-10 overflow-hidden">
        {/* Ambient Focal Glow blended softly behind the 3D vest */}
        <div
          className={`pointer-events-none absolute top-1/2 left-1/2 lg:left-[68%] -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full blur-3xl transition-colors duration-700 ${
            isNight ? "bg-sky-500/15" : "bg-sky-200/35"
          }`}
        />

        {/* Borderless Full-Viewport Transparent Three.js WebGL Stage */}
        {!webglFailed && (
          <div
            key="webgl-seamless-stage"
            ref={mountRef}
            className="w-full h-full cursor-grab active:cursor-grabbing"
          />
        )}

        {/* Live 3D-Projected Hardware Hotspot Pins */}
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
                className={`absolute top-0 left-0 z-20 w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center border shadow-md transition-colors ${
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
          <div className="pointer-events-none absolute inset-0 lg:left-[42%] flex items-center justify-center z-20">
            <div
              className={`flex items-center gap-2.5 rounded-full backdrop-blur-md px-4 py-2 border shadow-md text-xs font-medium ${dockSurface}`}
            >
              <Loader2 className="w-4 h-4 animate-spin text-[#0066CC]" />
              Loading Ultra-HD PBR Mesh ({activeVariant.label})...
            </div>
          </div>
        )}

        {/* Top-Right Metric Dimensions HUD & Active Telemetry */}
        <div className="pointer-events-none absolute top-4 right-4 lg:right-14 z-30 flex flex-col items-end gap-2">
          {showDims && (
            <div
              className={`pointer-events-auto rounded-2xl backdrop-blur-xl px-4 py-2.5 border text-[11px] font-mono space-y-0.5 transition-colors duration-500 ${dockSurface}`}
            >
              <div className={isNight ? "text-sky-400 font-semibold" : "text-[#0066CC] font-semibold"}>
                PHYSICAL DIMENSIONS (1:1 METRIC)
              </div>
              <div>{customGlbName ? customGlbName : activeVariant.dimsCm}</div>
              <div className={isNight ? "text-slate-400" : "text-slate-500"}>
                Buoyancy: 275 N • FO Reserve: 2.0 L • 95k Tris
              </div>
            </div>
          )}

          {zoomHud > 1.35 && activeTelemetry && (
            <div className="pointer-events-auto hidden sm:flex items-center gap-2 rounded-full bg-[#1D1D1F]/90 backdrop-blur-md px-3.5 py-1.5 text-white text-[11px] font-mono border border-slate-700/60 shadow-lg">
              <Cpu className="w-3.5 h-3.5 text-sky-400" />
              <span>{activeTelemetry}</span>
            </div>
          )}
        </div>

        {/* Optional Studio Photos / 2×2 Internals Overlay (Right Showcase Zone) */}
        {studioMode !== "glb" && (
          <div className="absolute inset-4 lg:left-[44%] lg:right-14 lg:top-6 lg:bottom-24 z-30 flex flex-col rounded-3xl backdrop-blur-2xl border p-4 shadow-2xl bg-white/90 border-slate-200">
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

        {/* Right-Edge Minimal Vertical Chapter Progress Rail */}
        <div className="hidden lg:flex fixed lg:absolute right-4 top-1/2 -translate-y-1/2 z-30 flex-col items-end gap-2.5">
          {STORY_CHAPTERS.map((ch, idx) => {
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
                        ? "w-2.5 h-6 bg-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.7)]"
                        : "w-2.5 h-6 bg-[#0066CC]"
                      : isNight
                      ? "w-2 h-2 bg-slate-600 group-hover:bg-slate-400"
                      : "w-2 h-2 bg-slate-300 group-hover:bg-slate-500"
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Floating Frosted-Glass 3D Studio Dock (Bottom-Right below 3D Vest) */}
        <div className="pointer-events-none absolute bottom-3.5 left-3 right-3 lg:left-[42%] lg:right-12 z-30 flex flex-col items-center lg:items-end gap-2">
          <div
            className={`pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl backdrop-blur-xl px-2.5 py-2 border transition-colors duration-500 ${dockSurface}`}
          >
            {/* Variant Pills */}
            <div className="flex items-center gap-1 pr-1.5 border-r border-slate-300/40">
              {GLB_VARIANTS.map((v) => {
                const selected = !customGlbUrl && variantId === v.id && studioMode === "glb";
                return (
                  <button
                    key={v.id}
                    onClick={() => handleVariantSelect(v)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                      selected
                        ? v.id === "csar"
                          ? "bg-emerald-700 text-white shadow-sm"
                          : "bg-[#0066CC] text-white shadow-sm"
                        : isNight
                        ? "text-slate-300 hover:bg-slate-800"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>

            {/* Live Physics & View Controls */}
            <button
              onClick={() => setSimInflated((v) => !v)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition ${
                simInflated
                  ? "bg-orange-600 text-white"
                  : isNight
                  ? "bg-slate-800/80 text-slate-200 hover:bg-slate-700"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Zap className="w-3 h-3" /> {simInflated ? "275N Active" : "CO2"}
            </button>

            <button
              onClick={() => setSeaState((v) => !v)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition ${
                seaState
                  ? "bg-sky-600 text-white"
                  : isNight
                  ? "bg-slate-800/80 text-slate-200 hover:bg-slate-700"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Waves className="w-3 h-3" /> Sea-State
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
              {isNight ? "Day" : "Night"}
            </button>

            <button
              onClick={() => setShowPins((v) => !v)}
              className={`px-2 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition ${
                showPins
                  ? isNight
                    ? "bg-slate-100 text-slate-900"
                    : "bg-[#1D1D1F] text-white"
                  : isNight
                  ? "bg-slate-800/80 text-slate-300"
                  : "bg-slate-100 text-slate-600"
              }`}
              title="Toggle 3D Hardware Pins"
            >
              <MapPin className="w-3 h-3" /> Pins
            </button>

            <button
              onClick={() => setShowDims((v) => !v)}
              className={`px-2 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition ${
                showDims
                  ? "bg-[#0066CC] text-white"
                  : isNight
                  ? "bg-slate-800/80 text-slate-300"
                  : "bg-slate-100 text-slate-600"
              }`}
              title="Toggle 1:1 Metric Dimensions"
            >
              <Ruler className="w-3 h-3" /> 1:1
            </button>

            <button
              onClick={() => setAutoRotate((v) => !v)}
              className={`px-2 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition ${
                autoRotate
                  ? "bg-[#0066CC] text-white"
                  : isNight
                  ? "bg-slate-800/80 text-slate-300"
                  : "bg-slate-100 text-slate-700"
              }`}
              title="360° Spin"
            >
              {autoRotate ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />} 360°
            </button>

            {/* Camera Angle Presets + Zoom + Reference Views */}
            <div className="hidden sm:flex items-center gap-1 pl-1.5 border-l border-slate-300/40">
              {[
                { label: "0°", pos: [0, 0.12, 2.56] },
                { label: "90°", pos: [2.56, 0.12, 0] },
                { label: "180°", pos: [0, 0.12, -2.56] },
                { label: "270°", pos: [-2.56, 0.12, 0] },
              ].map((ang) => (
                <button
                  key={ang.label}
                  onClick={() => {
                    setStudioMode("glb");
                    setAutoRotate(false);
                    camTweenRef.current = {
                      pos: new THREE.Vector3(...ang.pos),
                      target: new THREE.Vector3(0, 0.02, 0),
                    };
                  }}
                  className={`px-2 py-1 rounded-full text-[10px] font-mono font-semibold transition ${
                    isNight ? "hover:bg-slate-800 text-slate-300" : "hover:bg-slate-100 text-slate-600"
                  }`}
                >
                  {ang.label}
                </button>
              ))}
              <button
                onClick={() => adjustZoom(0.82)}
                className={`p-1 rounded-full ${isNight ? "hover:bg-slate-800 text-slate-300" : "hover:bg-slate-100 text-slate-600"}`}
                title="Zoom In"
              >
                <Plus className="w-3 h-3" />
              </button>
              <button
                onClick={() => adjustZoom(1.22)}
                className={`p-1 rounded-full ${isNight ? "hover:bg-slate-800 text-slate-300" : "hover:bg-slate-100 text-slate-600"}`}
                title="Zoom Out"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="font-mono text-[10px] opacity-70 px-1">{zoomHud.toFixed(1)}x</span>
              <button
                onClick={() => setStudioMode((m) => (m === "photos" ? "glb" : "photos"))}
                className={`p-1.5 rounded-full ${
                  studioMode === "photos"
                    ? "bg-[#0066CC] text-white"
                    : isNight
                    ? "hover:bg-slate-800 text-slate-300"
                    : "hover:bg-slate-100 text-slate-600"
                }`}
                title="Studio Photos"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setStudioMode((m) => (m === "exploded" ? "glb" : "exploded"))}
                className={`p-1.5 rounded-full ${
                  studioMode === "exploded"
                    ? "bg-[#0066CC] text-white"
                    : isNight
                    ? "hover:bg-slate-800 text-slate-300"
                    : "hover:bg-slate-100 text-slate-600"
                }`}
                title="2×2 Internals"
              >
                <Layers className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className={`p-1.5 rounded-full ${isNight ? "hover:bg-slate-800 text-slate-300" : "hover:bg-slate-100 text-slate-600"}`}
                title="Upload Custom .GLB"
              >
                <Upload className="w-3.5 h-3.5" />
              </button>
              <input ref={fileInputRef} type="file" accept=".glb,.gltf" onChange={handleGlbUpload} className="hidden" />
              <button
                onClick={resetView}
                className={`p-1.5 rounded-full ${isNight ? "hover:bg-slate-800 text-slate-300" : "hover:bg-slate-100 text-slate-600"}`}
                title="Reset 3D View"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* LAYER B: APPLE-STYLE EDITORIAL SCROLLYTELLING CHAPTERS (LEFT)     */}
      {/* ================================================================= */}
      <div className="relative z-20 pointer-events-none lg:-mt-[calc(100vh-4rem)] max-w-7xl mx-auto px-4 sm:px-6 pb-16">
        {/* CHAPTER 0: FULL-BLEED SEAMLESS HERO */}
        <article
          ref={(el) => {
            chapterRefs.current["hero"] = el;
          }}
          data-chapter-idx="0"
          className="min-h-[48vh] lg:min-h-[calc(100vh-4rem)] flex items-center py-10 lg:py-16"
        >
          <div className="pointer-events-auto max-w-xl space-y-6">
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-[11px] font-mono font-semibold backdrop-blur-md transition-colors duration-500 ${
                isNight
                  ? "bg-slate-900/70 border-sky-500/30 text-sky-300"
                  : "bg-white/80 border-slate-200/90 text-slate-700 shadow-sm"
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-[#0066CC] animate-pulse" />
              {STORY_CHAPTERS[0].kicker}
            </div>

            <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.05]">
              All-Domain Maritime{" "}
              <span className={isNight ? "text-sky-400" : "text-[#0066CC]"}>Survival Jacket</span>
            </h1>

            <p className={`text-base sm:text-lg leading-relaxed ${isNight ? "text-slate-300" : "text-slate-600"}`}>
              True 95,000-triangle PBR 3D garments (0.62 m metric scale, woven 500D Cordura normal maps & ambient
              occlusion) blended directly into the page. Drag the jacket 360° anytime, or scroll to explore every
              clinical & tactical subsystem.
            </p>

            <div className="flex flex-wrap gap-2 text-[11px] font-mono">
              {["COSPAS-SARSAT T.001", "AIS CLASS M", "DRY-CONTACT ECG", "275N SELF-RIGHTING"].map((tag) => (
                <span
                  key={tag}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border backdrop-blur-md ${
                    isNight
                      ? "bg-slate-900/60 border-slate-700/70 text-slate-200"
                      : "bg-white/75 border-slate-200/80 text-slate-700 shadow-sm"
                  }`}
                >
                  <CheckCircle2 className={`w-3.5 h-3.5 ${isNight ? "text-sky-400" : "text-[#0066CC]"}`} /> {tag}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => scrollToChapter(1)}
                className={`px-5 py-2.5 rounded-full text-xs font-semibold flex items-center gap-2 shadow-md transition ${
                  isNight ? "bg-sky-500 hover:bg-sky-400 text-slate-950" : "bg-[#1D1D1F] hover:bg-black text-white"
                }`}
              >
                Explore 3D Subsystems <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => scrollToChapter(3)}
                className={`px-4 py-2.5 rounded-full text-xs font-semibold border backdrop-blur-md flex items-center gap-1.5 transition ${
                  isNight
                    ? "bg-slate-900/70 border-slate-700 text-slate-200 hover:border-sky-400"
                    : "bg-white/80 border-slate-200 text-slate-800 hover:border-[#0066CC]"
                }`}
              >
                <Waves className="w-3.5 h-3.5 text-[#0066CC]" /> Sea-State 1.2m
              </button>
              <button
                onClick={() => scrollToChapter(5)}
                className={`px-4 py-2.5 rounded-full text-xs font-semibold border backdrop-blur-md flex items-center gap-1.5 transition ${
                  isNight
                    ? "bg-slate-900/70 border-emerald-500/40 text-emerald-300"
                    : "bg-white/80 border-slate-200 text-slate-800 hover:border-emerald-600"
                }`}
              >
                <Moon className="w-3.5 h-3.5 text-emerald-600" /> Night Ops CSAR
              </button>
            </div>

            <div className={`text-xs font-mono flex items-center gap-2 pt-2 ${isNight ? "text-slate-400" : "text-slate-500"}`}>
              <Box className="w-3.5 h-3.5 text-[#0066CC]" />
              <span>Drag model anywhere to orbit 360° • Click numbered 3D pins to inspect</span>
            </div>
          </div>
        </article>

        {/* CHAPTERS 1..5: SCROLL-CHOREOGRAPHED HARDWARE WALKTHROUGH */}
        {STORY_CHAPTERS.slice(1).map((ch, i) => {
          const chapterIdx = i + 1;
          const primarySpot = getSpot(ch.zoneId);
          const altSpot = ch.altZoneId ? getSpot(ch.altZoneId) : null;
          const isCurrent = activeChapterIdx === chapterIdx;
          const isCsarChapter = ch.id === "chapter-csar";

          return (
            <article
              key={ch.id}
              ref={(el) => {
                chapterRefs.current[ch.id] = el;
              }}
              data-chapter-idx={chapterIdx}
              className="min-h-[62vh] lg:min-h-[78vh] flex items-center py-8"
            >
              <div
                className={`pointer-events-auto max-w-lg w-full rounded-3xl border backdrop-blur-xl p-6 sm:p-7 space-y-4 transition-all duration-500 ${glassCard} ${
                  isCurrent ? "opacity-100 translate-y-0 scale-100" : "opacity-80 translate-y-1 scale-[0.985]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[11px] font-mono font-semibold uppercase tracking-wider ${
                      isCsarChapter
                        ? "text-emerald-400"
                        : isNight
                        ? "text-sky-400"
                        : "text-[#0066CC]"
                    }`}
                  >
                    {ch.kicker}
                  </span>
                  <span
                    className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full border ${
                      isNight
                        ? "bg-slate-900 border-slate-700 text-slate-300"
                        : "bg-slate-100/90 border-slate-200 text-slate-600"
                    }`}
                  >
                    {GLB_VARIANTS.find((v) => v.id === ch.variantId)?.label}
                  </span>
                </div>

                {isCsarChapter ? (
                  <>
                    <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                      Military Covert CSAR & Night-Ops Signature Control
                    </h2>
                    <p className={`text-sm leading-relaxed ${isNight ? "text-slate-300" : "text-slate-600"}`}>
                      Matte olive-drab 500D Cordura conceals the internal 275N high-visibility orange bladder until
                      deployment. Entering covert mode transitions to low-probability-of-intercept 455 ms MSK bursts,
                      ChaCha20-Poly1305 IFF challenge-response, and 850 nm IR strobe signaling visible only through NVGs.
                    </p>
                    <ul className={`space-y-2 pt-3 border-t text-xs ${isNight ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-700"}`}>
                      <li className="flex items-start gap-2">
                        <span className="text-emerald-400 font-bold mt-0.5">•</span>
                        <span>Dual-mode covert/overt radio switch prevents hostile DF homing prior to friendly interrogation</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-emerald-400 font-bold mt-0.5">•</span>
                        <span>Internal zip-cutaway SOLAS bladder + quilted aluminized thermal med kit (62.0 × 39.2 × 32.2 cm)</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-emerald-400 font-bold mt-0.5">•</span>
                        <span>Dynamic Night-Ops lighting transforms the full portal to preserve nocturnal contrast</span>
                      </li>
                    </ul>
                  </>
                ) : (
                  primarySpot && (
                    <>
                      <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                        {primarySpot.title}
                      </h2>
                      <p className={`text-sm leading-relaxed ${isNight ? "text-slate-300" : "text-slate-600"}`}>
                        {primarySpot.summary}
                      </p>
                      <ul
                        className={`space-y-2 pt-3 border-t text-xs ${
                          isNight ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-700"
                        }`}
                      >
                        {primarySpot.specs.map((spec, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className={isNight ? "text-sky-400 font-bold mt-0.5" : "text-[#0066CC] font-bold mt-0.5"}>
                              •
                            </span>
                            <span>{spec}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )
                )}

                {/* Quick Interactive Subsystem Focus Pills inside each Chapter Card */}
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <button
                    onClick={() => focusOnZone(ch.zoneId)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                      isNight ? "bg-sky-500/20 text-sky-300 border border-sky-400/40" : "bg-[#1D1D1F] text-white"
                    }`}
                  >
                    Focus {ZONE_FOCUS_MAP[ch.zoneId]?.shortLabel}
                  </button>
                  {altSpot && (
                    <button
                      onClick={() => focusOnZone(ch.altZoneId)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                        isNight
                          ? "bg-slate-900/70 border-slate-700 text-slate-200 hover:border-sky-400"
                          : "bg-white/90 border-slate-200 text-slate-700 hover:border-[#0066CC]"
                      }`}
                    >
                      Inspect {ZONE_FOCUS_MAP[ch.altZoneId]?.shortLabel}
                    </button>
                  )}
                  {ch.id === "chapter-solas" && (
                    <button
                      onClick={() => setSeaState((v) => !v)}
                      className="px-3 py-1.5 rounded-full text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white transition"
                    >
                      {seaState ? "Hide Sea-State Waves" : "Activate Sea-State 1.2m"}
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
