import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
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
  Ruler,
  Upload,
  Zap,
} from "lucide-react";

const GLB_VARIANTS = [
  {
    id: "hybrid",
    label: "Hybrid Cutaway",
    modeVal: "overt",
    glbFile: "/designs/hybrid_vest_real.glb",
    dimsCm: "62.0 × 40.2 × 30.0 cm",
  },
  {
    id: "merchant",
    label: "Merchant SOLAS",
    modeVal: "overt",
    glbFile: "/designs/merchant_solas_real.glb",
    dimsCm: "62.0 × 37.8 × 34.0 cm",
  },
  {
    id: "csar",
    label: "Military Covert CSAR",
    modeVal: "covert",
    glbFile: "/designs/military_csar_real.glb",
    dimsCm: "62.0 × 40.1 × 30.4 cm",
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

// Camera viewpoints in normalized Three.js 3D space (vest height scaled to ~1.24 units centered comfortably below toolbar)
const ZONE_FOCUS_MAP = {
  collar_beacon: {
    shortLabel: "Collar Beacon",
    camPos: [0.48, 0.56, 1.38],
    target: [0.06, 0.34, 0.02],
    telemetry: "406 MHz (5W) + AIS 972 + ChaCha20",
  },
  flare_siren_strobe: {
    shortLabel: "Flare & Strobe",
    camPos: [-0.36, 0.52, 1.32],
    target: [0.02, 0.32, 0.04],
    telemetry: "Dual White/IR Strobe + 110dB Siren + Mk79",
  },
  chest_ecg: {
    shortLabel: "Chest ECG",
    camPos: [-0.12, 0.24, 1.42],
    target: [0.0, 0.16, 0.05],
    telemetry: "Dry-Contact Titanium ECG + Sapphire PPG",
  },
  fo_hydration: {
    shortLabel: "FO Hydration",
    camPos: [-1.15, -0.05, 1.05],
    target: [-0.16, -0.14, 0.04],
    telemetry: "2.0L Passive Forward-Osmosis + Silicone Tube",
  },
  thermal_med: {
    shortLabel: "Thermal Med",
    camPos: [0.52, -0.26, 1.38],
    target: [0.12, -0.26, 0.06],
    telemetry: "Aluminized Aerogel + 18-22°C PCM + neffy",
  },
  shell_buoyancy: {
    shortLabel: "SOLAS 275N",
    camPos: [0.42, 0.14, 2.68],
    target: [0.0, 0.04, 0.0],
    telemetry: "500D Cordura Cover / 275N TPU Bladder",
  },
};

function createShadowTexture() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(15, 23, 42, 0.22)");
  g.addColorStop(0.55, "rgba(15, 23, 42, 0.08)");
  g.addColorStop(1, "rgba(15, 23, 42, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function SurvivalVest3D({
  hotspots = [],
  mode = "overt",
  onModeChange,
  selectedZone = "shell_buoyancy",
  onSelectZone,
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

  const [studioMode, setStudioMode] = useState("glb"); // Default V5: "glb" | "photos" | "exploded"
  const [variantId, setVariantId] = useState("hybrid");
  const [photoAngleIdx, setPhotoAngleIdx] = useState(1);
  const [explodedIdx, setExplodedIdx] = useState(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [simInflated, setSimInflated] = useState(false);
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

  const modeRef = useRef(mode);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  // 1. Initialize Full-360 Three.js PBR Studio Stage
  useEffect(() => {
    if (studioMode !== "glb" || webglFailed) return;
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 780;
    const height = container.clientHeight || 580;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      setWebglFailed(true);
      setStudioMode("photos");
      return;
    }

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f6f9);
    sceneRef.current = scene;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(renderer), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.72;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 60);
    camera.position.set(0.42, 0.14, 2.68);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = true;
    controls.minDistance = 0.75;
    controls.maxDistance = 4.8;
    controls.target.set(0, 0.04, 0);
    controlsRef.current = controls;

    // Soft studio lighting + contact shadow floor
    scene.add(new THREE.HemisphereLight(0xffffff, 0xe2e8f0, 0.95));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(2.5, 4.2, 3.8);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xeef6ff, 0.85);
    rimLight.position.set(-2.8, 2.4, -3.2);
    scene.add(rimLight);

    const shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 1.75),
      new THREE.MeshBasicMaterial({ map: createShadowTexture(), transparent: true, depthWrite: false })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = -0.68;
    scene.add(shadowMesh);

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
    const strobeOrb = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 16), strobeOrbMat);
    strobeOrb.position.set(0.14, 0.43, 0.16);
    strobeOrb.visible = false;
    holder.add(strobeOrb);

    const strobeLight = new THREE.PointLight(0xffffff, 0, 2.2);
    strobeLight.position.set(0.14, 0.45, 0.22);
    holder.add(strobeLight);

    // Pre-warm all 3 variant GLBs silently in background
    const loader = new GLTFLoader();
    GLB_VARIANTS.forEach((v) => {
      if (!glbCacheRef.current.has(v.glbFile)) {
        loader.load(
          v.glbFile,
          (gltf) => {
            glbCacheRef.current.set(v.glbFile, gltf.scene);
          },
          undefined,
          () => {}
        );
      }
    });

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 780;
      const h = container.clientHeight || 580;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    const stopTween = () => {
      camTweenRef.current = null;
      setAutoRotate(false);
    };
    renderer.domElement.addEventListener("pointerdown", stopTween);

    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      if (autoRotateRef.current && !camTweenRef.current) {
        holder.rotation.y += 0.0075;
      }

      // Live 275N CO2 Inflation Volume Expansion + Saltwater Strobe Simulation
      const targetScaleX = simInflatedRef.current ? 1.07 : 1.0;
      const targetScaleY = simInflatedRef.current ? 1.03 : 1.0;
      const targetScaleZ = simInflatedRef.current ? 1.14 : 1.0;
      holder.scale.x += (targetScaleX - holder.scale.x) * 0.08;
      holder.scale.y += (targetScaleY - holder.scale.y) * 0.08;
      holder.scale.z += (targetScaleZ - holder.scale.z) * 0.08;

      if (simInflatedRef.current) {
        strobeOrb.visible = true;
        const isCovert = modeRef.current === "covert";
        const pulse = isCovert
          ? 0.6 + 0.6 * Math.max(0, Math.sin(t * 3.2))
          : Math.sin(t * Math.PI * 2) > 0.72
          ? 4.0
          : 0.15;
        strobeOrbMat.color.setHex(isCovert ? 0xef4444 : 0xffffff);
        strobeOrbMat.emissive.setHex(isCovert ? 0xef4444 : 0xffffff);
        strobeOrbMat.emissiveIntensity = pulse;
        strobeLight.color.setHex(isCovert ? 0xef4444 : 0xffffff);
        strobeLight.intensity = pulse * 0.65;
      } else {
        strobeOrb.visible = false;
        strobeLight.intensity = 0;
      }

      if (camTweenRef.current) {
        camera.position.lerp(camTweenRef.current.pos, 0.1);
        controls.target.lerp(camTweenRef.current.target, 0.1);
        if (camera.position.distanceTo(camTweenRef.current.pos) < 0.02) {
          camTweenRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      const dist = camera.position.distanceTo(controls.target);
      const z = Math.max(0.6, Math.min(3.5, Number((2.68 / Math.max(dist, 0.4)).toFixed(1))));
      setZoomHud((prev) => (prev === z ? prev : z));
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", handleResize);
      renderer.domElement.removeEventListener("pointerdown", stopTween);
      controls.dispose();
      pmremGenerator.dispose();
      envTex.dispose();
      renderer.dispose();
      container.innerHTML = "";
    };
  }, [studioMode, webglFailed]);

  // 2. Load & swap 3D GLB Mesh cleanly inside modelHolderRef
  useEffect(() => {
    if (studioMode !== "glb" || !modelHolderRef.current || !sceneRef.current) return;
    let cancelled = false;
    const holder = modelHolderRef.current;

    const mountGlbScene = (sourceRoot) => {
      // Remove previous loaded GLB children (preserving strobe orb/light at indices 0,1)
      holder.children
        .filter((c) => c.userData.isVestModel)
        .forEach((old) => holder.remove(old));

      if (boxHelperRef.current) {
        holder.remove(boxHelperRef.current);
        boxHelperRef.current = null;
      }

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
            if (typeof child.material.roughness === "number") {
              child.material.roughness = Math.max(child.material.roughness, 0.45);
            }
            child.material.needsUpdate = true;
          }
        }
      });

      const box = new THREE.Box3().setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const fitScale = 1.24 / maxDim;
      model.scale.setScalar(fitScale);
      model.position.sub(center.multiplyScalar(fitScale));
      model.position.y -= 0.03;
      holder.add(model);

      const boxHelper = new THREE.BoxHelper(model, 0x0066cc);
      boxHelper.visible = showDims;
      holder.add(boxHelper);
      boxHelperRef.current = boxHelper;
      setGlbLoading(false);
    };

    if (glbCacheRef.current.has(activeGlbSrc)) {
      mountGlbScene(glbCacheRef.current.get(activeGlbSrc));
      return;
    }

    setGlbLoading(true);
    const loader = new GLTFLoader();
    loader.load(
      activeGlbSrc,
      (gltf) => {
        if (cancelled) return;
        glbCacheRef.current.set(activeGlbSrc, gltf.scene);
        mountGlbScene(gltf.scene);
      },
      undefined,
      () => {
        if (!cancelled) setGlbLoading(false);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [activeGlbSrc, studioMode]);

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

  const resetView = () => {
    setAutoRotate(false);
    setSimInflated(false);
    setCustomGlbUrl(null);
    setCustomGlbName("");
    setStudioMode("glb");
    setVariantId("hybrid");
    if (modelHolderRef.current) modelHolderRef.current.rotation.y = 0;
    camTweenRef.current = {
      pos: new THREE.Vector3(0.42, 0.14, 2.68),
      target: new THREE.Vector3(0, 0.04, 0),
    };
  };

  const handleVariantSelect = (v) => {
    setCustomGlbUrl(null);
    setCustomGlbName("");
    setStudioMode("glb");
    setVariantId(v.id);
    if (onModeChange) onModeChange(v.modeVal);
    if (modelHolderRef.current) modelHolderRef.current.rotation.y = 0;
    camTweenRef.current = {
      pos: new THREE.Vector3(0.38, 0.12, 2.68),
      target: new THREE.Vector3(0, 0.04, 0),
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

  const activeSpot = hotspots.find((h) => h.id === selectedZone) || hotspots[0];
  const activeTelemetry = ZONE_FOCUS_MAP[activeSpot?.id]?.telemetry;

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-8 relative rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-[0_14px_45px_rgba(15,23,42,0.07)]">
        {/* Top Mode & Variant Bar */}
        <div className="absolute top-3.5 left-3.5 right-3.5 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-white/95 backdrop-blur-md p-1 border border-slate-200/90 shadow-sm text-xs">
            <button
              onClick={() => !webglFailed && setStudioMode("glb")}
              disabled={webglFailed}
              className={`px-3 py-1.5 rounded-full font-semibold flex items-center gap-1.5 transition ${
                studioMode === "glb" ? "bg-[#1D1D1F] text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Box className="w-3.5 h-3.5" /> 360° 3D Mesh (.GLB)
            </button>
            <button
              onClick={() => setStudioMode("photos")}
              className={`px-3 py-1.5 rounded-full font-semibold flex items-center gap-1.5 transition ${
                studioMode === "photos" ? "bg-[#1D1D1F] text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Camera className="w-3.5 h-3.5" /> Studio Photos
            </button>
            <button
              onClick={() => setStudioMode("exploded")}
              className={`px-3 py-1.5 rounded-full font-semibold flex items-center gap-1.5 transition ${
                studioMode === "exploded" ? "bg-[#1D1D1F] text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> 2×2 Internals
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-full font-medium text-slate-600 hover:text-[#0066CC] flex items-center gap-1"
              title="Upload custom .glb mesh"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
            <input ref={fileInputRef} type="file" accept=".glb,.gltf" onChange={handleGlbUpload} className="hidden" />
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            {studioMode === "glb" &&
              GLB_VARIANTS.map((v) => (
                <button
                  key={v.id}
                  onClick={() => handleVariantSelect(v)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border shadow-sm transition ${
                    !customGlbUrl && variantId === v.id
                      ? v.id === "csar"
                        ? "bg-emerald-900 border-emerald-900 text-white"
                        : "bg-[#0066CC] border-[#0066CC] text-white"
                      : "bg-white/95 border-slate-200 text-slate-700 hover:bg-white"
                  }`}
                >
                  {v.label}
                </button>
              ))}
          </div>
        </div>

        {/* Viewport Stage */}
        {studioMode === "glb" && !webglFailed ? (
          <div className="relative w-full h-[500px] sm:h-[600px] bg-[#f4f6f9] overflow-hidden">
            <div key="webgl-glb-stage" ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

            {glbLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#f4f6f9]/80 backdrop-blur-sm z-10">
                <div className="flex items-center gap-2.5 rounded-full bg-white px-4 py-2 border border-slate-200 shadow-md text-xs font-medium text-slate-700">
                  <Loader2 className="w-4 h-4 animate-spin text-[#0066CC]" />
                  Loading 3D PBR Mesh ({activeVariant.label})...
                </div>
              </div>
            )}

            {showDims && (
              <div className="absolute top-28 left-4 z-20 rounded-2xl bg-white/95 backdrop-blur px-3.5 py-2 border border-slate-200 shadow-sm text-[11px] font-mono text-slate-700 space-y-0.5">
                <div className="text-[#0066CC] font-semibold">PHYSICAL DIMENSIONS (1:1 METRIC)</div>
                <div>{customGlbName ? customGlbName : activeVariant.dimsCm}</div>
                <div>Buoyancy: 275 N • FO Reserve: 2.0 L</div>
              </div>
            )}

            {zoomHud > 1.35 && activeTelemetry && !showDims && (
              <div className="absolute top-28 left-4 z-20 hidden sm:flex items-center gap-2 rounded-full bg-[#1D1D1F]/90 backdrop-blur px-3.5 py-1.5 text-white text-[11px] font-mono shadow-lg">
                <Cpu className="w-3.5 h-3.5 text-sky-400" />
                <span>{activeTelemetry}</span>
              </div>
            )}

            {/* Bottom Controls */}
            <div className="absolute bottom-3.5 left-3.5 right-3.5 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
              <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => setSimInflated((v) => !v)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border shadow-sm transition ${
                    simInflated
                      ? "bg-orange-600 border-orange-600 text-white"
                      : "bg-white/95 border-slate-200 text-slate-800 hover:border-orange-400"
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  {simInflated ? "CO2 Inflated (275N + Strobe)" : "Simulate CO2 + Strobe"}
                </button>
                <button
                  onClick={() => setShowDims((v) => !v)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border shadow-sm transition ${
                    showDims
                      ? "bg-[#0066CC] border-[#0066CC] text-white"
                      : "bg-white/95 border-slate-200 text-slate-700 hover:bg-white"
                  }`}
                >
                  <Ruler className="w-3.5 h-3.5" /> Dimensions
                </button>
              </div>

              <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-white/95 backdrop-blur px-3 py-1 border border-slate-200/90 shadow-sm text-xs">
                <button
                  onClick={() => setAutoRotate((v) => !v)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition ${
                    autoRotate ? "bg-[#0066CC] text-white" : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {autoRotate ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />} 360° Spin
                </button>
                <span className="font-mono text-[11px] text-slate-700">{zoomHud.toFixed(1)}x 3D</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative w-full h-[500px] sm:h-[600px] bg-[#DFE1E5] flex items-center justify-center p-6 pt-16">
            <img
              src={`/designs/${
                studioMode === "exploded" ? EXPLODED_SHEETS[explodedIdx].file : STUDIO_ANGLES[photoAngleIdx].file
              }`}
              alt="Studio Reference"
              className="max-h-full max-w-full object-contain rounded-2xl shadow-lg"
            />
          </div>
        )}

        {/* Bottom Camera & Sub-Mode Strip */}
        <div className="border-t border-slate-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {studioMode === "glb" && (
              <>
                <button
                  onClick={() =>
                    (camTweenRef.current = { pos: new THREE.Vector3(0, 0.12, 2.68), target: new THREE.Vector3(0, 0.04, 0) })
                  }
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800"
                >
                  Front 0°
                </button>
                <button
                  onClick={() =>
                    (camTweenRef.current = { pos: new THREE.Vector3(2.68, 0.12, 0), target: new THREE.Vector3(0, 0.04, 0) })
                  }
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800"
                >
                  Side 90°
                </button>
                <button
                  onClick={() =>
                    (camTweenRef.current = { pos: new THREE.Vector3(0, 0.12, -2.68), target: new THREE.Vector3(0, 0.04, 0) })
                  }
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800"
                >
                  Rear 180°
                </button>
                <button
                  onClick={() =>
                    (camTweenRef.current = { pos: new THREE.Vector3(-2.68, 0.12, 0), target: new THREE.Vector3(0, 0.04, 0) })
                  }
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800"
                >
                  Left 270°
                </button>
              </>
            )}

            {studioMode === "photos" &&
              STUDIO_ANGLES.map((a, idx) => (
                <button
                  key={a.id}
                  onClick={() => setPhotoAngleIdx(idx)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                    photoAngleIdx === idx ? "bg-[#1D1D1F] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {a.label}
                </button>
              ))}

            {studioMode === "exploded" &&
              EXPLODED_SHEETS.map((s, idx) => (
                <button
                  key={s.id}
                  onClick={() => setExplodedIdx(idx)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                    explodedIdx === idx ? "bg-[#1D1D1F] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {s.label}
                </button>
              ))}
          </div>

          <button
            onClick={resetView}
            className="text-xs font-medium text-slate-500 hover:text-[#1D1D1F] flex items-center gap-1 px-2.5 py-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset 3D Model
          </button>
        </div>
      </div>

      {/* Right Clinical Module Inspector */}
      <div className="lg:col-span-4 rounded-3xl border border-slate-200 bg-white p-6 flex flex-col justify-between shadow-[0_12px_40px_rgba(15,23,42,0.05)]">
        <div>
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#0066CC] flex items-center gap-1.5">
              <Eye className="w-4 h-4" /> Clinical Module Inspector
            </span>
            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700">
              {studioMode === "glb"
                ? (customGlbName ? "CUSTOM GLB" : activeVariant.label.toUpperCase())
                : studioMode === "photos"
                ? STUDIO_ANGLES[photoAngleIdx].label.toUpperCase()
                : EXPLODED_SHEETS[explodedIdx].label.toUpperCase()}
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
          <span>Full 360° Hunyuan3D-2.1 PBR .GLB</span>
          <span className="flex items-center gap-1 text-[#0066CC] font-medium">
            <Maximize2 className="w-3.5 h-3.5" /> Studio V5.0
          </span>
        </div>
      </div>
    </div>
  );
}
