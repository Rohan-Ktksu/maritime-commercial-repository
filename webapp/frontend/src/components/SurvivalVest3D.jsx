import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  Box,
  Camera,
  Eye,
  Layers,
  Maximize2,
  Radio,
  RotateCcw,
  Shield,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  createAnatomicalShellGeometry,
  createMeshPocketTexture,
  createQuiltedFoilTextures,
  createRipstopTextures,
  createRoundedPlateGeometry,
  createSolasTapeTextures,
  createStudioShadowTexture,
  evalTorsoPoint,
} from "./vestPbrAssets.js";

const STUDIO_ANGLES = [
  {
    id: "front",
    label: "0° Front Stealth",
    file: "09_hybrid_vest_front_studio.jpg",
    hotspots: [
      { id: "collar_beacon", x: 74, y: 24, label: "Dual Whip Antenna" },
      { id: "flare_siren_strobe", x: 64, y: 21, label: "Strobe, Siren & Flare" },
      { id: "chest_ecg", x: 49, y: 36, label: "Chest ECG Plate" },
      { id: "fo_hydration", x: 32, y: 63, label: "FO Hydration Pouch" },
      { id: "thermal_med", x: 69, y: 66, label: "Thermal Med Pocket" },
    ],
  },
  {
    id: "cutaway",
    label: "45° Cutaway Open",
    file: "01_all_domain_hybrid_vest.jpg",
    hotspots: [
      { id: "collar_beacon", x: 67, y: 26, label: "Beacon & Dual Antennas" },
      { id: "flare_siren_strobe", x: 58, y: 19, label: "Dome Strobe & Flare" },
      { id: "chest_ecg", x: 44, y: 35, label: "Chest ECG Armor" },
      { id: "shell_buoyancy", x: 52, y: 51, label: "SOLAS 275N Bladder" },
      { id: "fo_hydration", x: 25, y: 60, label: "FO Hydration Pouch" },
      { id: "thermal_med", x: 65, y: 74, label: "Thermal Med Pocket" },
    ],
  },
  {
    id: "side",
    label: "90° Side Hydration",
    file: "08_hybrid_vest_side_profile.jpg",
    hotspots: [
      { id: "collar_beacon", x: 56, y: 15, label: "Elevated Antenna" },
      { id: "shell_buoyancy", x: 48, y: 76, label: "SOLAS Buoyancy Core" },
      { id: "fo_hydration", x: 73, y: 61, label: "FO Hydration + Tube" },
    ],
  },
  {
    id: "rear",
    label: "180° Rear Dorsal",
    file: "07_hybrid_vest_rear_studio.jpg",
    hotspots: [
      { id: "collar_beacon", x: 25, y: 19, label: "Dorsal Antennas" },
      { id: "flare_siren_strobe", x: 35, y: 19, label: "Collar Dome Strobe" },
      { id: "shell_buoyancy", x: 50, y: 67, label: "Dorsal SOLAS + MOLLE" },
    ],
  },
];

const VARIANT_MODES = [
  { id: "hybrid", label: "Hybrid Cutaway", modeVal: "overt" },
  { id: "merchant", label: "Merchant SOLAS", modeVal: "overt", file: "02_merchant_navy_solas_vest.jpg" },
  { id: "csar", label: "Military Covert CSAR", modeVal: "covert", file: "03_military_naval_csar_vest.jpg" },
  { id: "diagram", label: "Electronics Cutaway", modeVal: "overt", file: "06_wearable_electronics_module_cutaway.jpg" },
];

const PHOTO_PRESETS = {
  overview: { label: "Full Jacket", zoom: 1.0, origin: "50% 50%", angleIdx: 1, zone: "shell_buoyancy" },
  collar: { label: "Collar & Strobe", zoom: 2.15, origin: "59% 21%", angleIdx: 1, zone: "flare_siren_strobe" },
  chest: { label: "Chest ECG Plate", zoom: 2.0, origin: "44% 35%", angleIdx: 1, zone: "chest_ecg" },
  ribs: { label: "FO Hydration Pouch", zoom: 2.05, origin: "26% 59%", angleIdx: 1, zone: "fo_hydration" },
  medical: { label: "Thermal Med Pocket", zoom: 2.15, origin: "65% 74%", angleIdx: 1, zone: "thermal_med" },
};

const CAMERA_PRESETS = {
  overview: { label: "Full Jacket", pos: [0.42, 0.28, 3.35], target: [0, 0.04, 0] },
  collar: { label: "Collar & Strobe", pos: [0.58, 1.05, 1.85], target: [0.06, 0.68, 0.06] },
  chest: { label: "Chest ECG Plate", pos: [-0.18, 0.42, 1.9], target: [0, 0.34, 0.25] },
  ribs: { label: "FO Hydration Pouch", pos: [-1.85, 0.05, 1.55], target: [-0.42, -0.18, 0.15] },
  medical: { label: "Thermal Med Pocket", pos: [1.35, -0.35, 1.9], target: [0.28, -0.45, 0.22] },
};

export default function SurvivalVest3D({
  hotspots = [],
  mode = "overt",
  onModeChange,
  selectedZone,
  onSelectZone,
}) {
  const mountRef = useRef(null);
  const [viewerTab, setViewerTab] = useState("photo"); // Default V3: "photo" (Photorealistic Studio) | "3d"
  const [variantId, setVariantId] = useState("hybrid");
  const [angleIdx, setAngleIdx] = useState(1); // Default: 01_all_domain_hybrid_vest.jpg
  const [zoom, setZoom] = useState(1.0);
  const [origin, setOrigin] = useState("50% 50%");
  const [activePreset, setActivePreset] = useState("overview");
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const dragStartRef = useRef(null);

  // 3D CAD fallback state
  const [isOpen, setIsOpen] = useState(true);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const isOpenRef = useRef(isOpen);
  const modeRef = useRef(mode);
  const presetTargetRef = useRef(null);
  const onSelectZoneRef = useRef(onSelectZone);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    onSelectZoneRef.current = onSelectZone;
  }, [onSelectZone]);

  // Three.js Secondary 3D CAD Viewer (only runs when user switches to 3D CAD Twin tab)
  useEffect(() => {
    if (viewerTab !== "3d") return;
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f6f9);

    const width = container.clientWidth || 760;
    const height = container.clientHeight || 560;
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0.42, 0.28, 3.35);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      setWebglUnavailable(true);
      setViewerTab("photo");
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

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(renderer), 0.04).texture;
    scene.environment = envTexture;
    scene.environmentIntensity = 0.85;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.35;
    controls.maxDistance = 6.0;
    controls.target.set(0, 0.04, 0);

    scene.add(new THREE.HemisphereLight(0xffffff, 0xdce4ee, 0.85));
    const keyLight = new THREE.DirectionalLight(0xfffcf8, 1.85);
    keyLight.position.set(3.2, 4.6, 4.4);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const shadowTex = createStudioShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.96;
    scene.add(shadowPlane);

    const oliveTex = createRipstopTextures({ baseHex: "#3e483c", gridHex: "#232a22", repeat: [6, 6] });
    const orangeTex = createRipstopTextures({ baseHex: "#eb550f", gridHex: "#b83a05", repeat: [5, 5], quilted: true });
    const foilTex = createQuiltedFoilTextures();
    const solasTapeMap = createSolasTapeTextures();
    const meshPocketTex = createMeshPocketTexture();

    const mannequinMat = new THREE.MeshPhysicalMaterial({ color: 0xeaebee, roughness: 0.62 });
    const orangeBladderMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: orangeTex.map,
      normalMap: orangeTex.normalMap,
      roughnessMap: orangeTex.roughnessMap,
      roughness: 0.44,
      sheen: 0.65,
      side: THREE.DoubleSide,
    });
    const tacticalCorduraMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: oliveTex.map,
      normalMap: oliveTex.normalMap,
      roughnessMap: oliveTex.roughnessMap,
      roughness: 0.84,
      sheen: 0.95,
      side: THREE.DoubleSide,
    });
    const matteArmorMat = new THREE.MeshPhysicalMaterial({ color: 0x26292e, roughness: 0.46, metalness: 0.14 });
    const webbingMat = new THREE.MeshPhysicalMaterial({ color: 0x1b1e23, roughness: 0.86 });
    const tapeMat = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, map: solasTapeMap, roughness: 0.2, metalness: 0.72, side: THREE.DoubleSide });
    const titaniumMat = new THREE.MeshStandardMaterial({ color: 0xd4dae2, roughness: 0.24, metalness: 0.9 });
    const clearPolyMat = new THREE.MeshPhysicalMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.56, transmission: 0.72, ior: 1.49 });
    const meshPouchMat = new THREE.MeshStandardMaterial({ map: meshPocketTex.map, alphaMap: meshPocketTex.alphaMap, transparent: true, side: THREE.DoubleSide });
    const foilMat = new THREE.MeshStandardMaterial({ map: foilTex.map, normalMap: foilTex.normalMap, roughness: 0.22, metalness: 0.88, side: THREE.DoubleSide });
    const pcmMat = new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.28 });

    const vestRoot = new THREE.Group();
    scene.add(vestRoot);

    const clickableGroups = [];
    const registerZone = (obj, zoneId) => {
      obj.traverse((child) => {
        if (child.isMesh) {
          child.userData.zoneId = zoneId;
          clickableGroups.push(child);
        }
      });
    };

    const torsoMesh = new THREE.Mesh(createAnatomicalShellGeometry({ uStart: 0, uEnd: Math.PI * 2, vStart: 0.02, vEnd: 0.99 }), mannequinMat);
    vestRoot.add(torsoMesh);

    const chassisGroup = new THREE.Group();
    chassisGroup.add(new THREE.Mesh(createAnatomicalShellGeometry({ uStart: -Math.PI * 0.44, uEnd: Math.PI * 1.44, vStart: 0.11, vEnd: 0.77, radialOffset: 0.024, quilted: true, shoulderDrop: true }), orangeBladderMat));
    chassisGroup.add(new THREE.Mesh(createAnatomicalShellGeometry({ uStart: -Math.PI * 0.38, uEnd: Math.PI * 1.38, vStart: 0.76, vEnd: 0.94, radialOffset: 0.056 }), tacticalCorduraMat));
    chassisGroup.add(new THREE.Mesh(createAnatomicalShellGeometry({ uStart: Math.PI * 0.22, uEnd: Math.PI * 0.27, vStart: 0.42, vEnd: 0.74, radialOffset: 0.044 }), tapeMat));
    chassisGroup.add(new THREE.Mesh(createAnatomicalShellGeometry({ uStart: Math.PI * 0.73, uEnd: Math.PI * 0.78, vStart: 0.42, vEnd: 0.74, radialOffset: 0.044 }), tapeMat));
    registerZone(chassisGroup, "shell_buoyancy");
    vestRoot.add(chassisGroup);

    const createHingedFlap = (sideSign, uStart, uEnd) => {
      const pivotX = sideSign * 0.51;
      const g = new THREE.Group();
      g.position.set(pivotX, 0, -0.02);
      const geo = createAnatomicalShellGeometry({ uStart, uEnd, vStart: 0.12, vEnd: 0.75, uSegs: 24, vSegs: 28, radialOffset: 0.05, shoulderDrop: true });
      geo.translate(-pivotX, 0, 0.02);
      g.add(new THREE.Mesh(geo, tacticalCorduraMat));
      return g;
    };
    const leftFlap = createHingedFlap(-1, Math.PI * 0.51, Math.PI * 1.06);
    const rightFlap = createHingedFlap(1, -Math.PI * 0.06, Math.PI * 0.49);
    registerZone(leftFlap, "shell_buoyancy");
    registerZone(rightFlap, "shell_buoyancy");
    vestRoot.add(leftFlap, rightFlap);

    const chestGroup = new THREE.Group();
    const chestPt = evalTorsoPoint(Math.PI * 0.5, 0.64, 0.072);
    chestGroup.position.copy(chestPt);
    chestGroup.add(new THREE.Mesh(createRoundedPlateGeometry(0.46, 0.25, 0.052, 0.06, 0.018), matteArmorMat));
    registerZone(chestGroup, "chest_ecg");
    vestRoot.add(chestGroup);

    const foGroup = new THREE.Group();
    const foPt = evalTorsoPoint(Math.PI * 0.78, 0.32, 0.078);
    foGroup.position.copy(foPt);
    foGroup.rotation.y = -0.78;
    foGroup.add(new THREE.Mesh(createRoundedPlateGeometry(0.24, 0.36, 0.085, 0.035, 0.015), clearPolyMat));
    foGroup.add(new THREE.Mesh(createRoundedPlateGeometry(0.26, 0.28, 0.098, 0.03, 0.01), meshPouchMat));
    registerZone(foGroup, "fo_hydration");
    vestRoot.add(foGroup);

    const medGroup = new THREE.Group();
    const medPt = evalTorsoPoint(Math.PI * 0.3, 0.24, 0.076);
    medGroup.position.copy(medPt);
    medGroup.rotation.y = 0.56;
    medGroup.add(new THREE.Mesh(createRoundedPlateGeometry(0.32, 0.28, 0.036, 0.045, 0.012), foilMat));
    const pcm = new THREE.Mesh(createRoundedPlateGeometry(0.24, 0.19, 0.022, 0.025, 0.008), pcmMat);
    pcm.position.z = 0.024;
    medGroup.add(pcm);
    registerZone(medGroup, "thermal_med");
    vestRoot.add(medGroup);

    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.015, 0.58, 12), webbingMat);
    ant.position.set(0.44, 0.96, 0.05);
    ant.rotation.z = -0.26;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.055, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), clearPolyMat);
    dome.position.set(0.26, 0.9, 0.18);
    const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 14), titaniumMat);
    flare.position.set(0.16, 0.8, 0.2);
    registerZone(ant, "collar_beacon");
    registerZone(dome, "flare_siren_strobe");
    registerZone(flare, "flare_siren_strobe");
    vestRoot.add(ant, dome, flare);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onClick = (e) => {
      const r = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableGroups, false);
      if (hits.length > 0 && onSelectZoneRef.current) onSelectZoneRef.current(hits[0].object.userData.zoneId);
    };
    const onDblClick = () => setIsOpen((v) => !v);
    renderer.domElement.addEventListener("click", onClick);
    renderer.domElement.addEventListener("dblclick", onDblClick);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 760;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const isCovert = modeRef.current === "covert";
      const targetAngle = isOpenRef.current ? 0.92 : isCovert ? 0.0 : 0.42;
      leftFlap.rotation.y += (-targetAngle - leftFlap.rotation.y) * 0.1;
      rightFlap.rotation.y += (targetAngle - rightFlap.rotation.y) * 0.1;
      if (presetTargetRef.current) {
        camera.position.lerp(presetTargetRef.current.pos, 0.1);
        controls.target.lerp(presetTargetRef.current.target, 0.1);
        if (camera.position.distanceTo(presetTargetRef.current.pos) < 0.03) presetTargetRef.current = null;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("click", onClick);
      renderer.domElement.removeEventListener("dblclick", onDblClick);
      controls.dispose();
      pmremGenerator.dispose();
      envTexture.dispose();
      renderer.dispose();
      container.innerHTML = "";
    };
  }, [viewerTab]);

  const activeVariant = VARIANT_MODES.find((v) => v.id === variantId) || VARIANT_MODES[0];
  const currentAngle = STUDIO_ANGLES[angleIdx];
  const displayedPhotoFile = activeVariant.file || currentAngle.file;
  const activePins = activeVariant.id === "hybrid" ? currentAngle.hotspots : [];

  const handleVariantSelect = (v) => {
    setVariantId(v.id);
    setZoom(1.0);
    setOrigin("50% 50%");
    setActivePreset("overview");
    if (onModeChange) onModeChange(v.modeVal);
  };

  const handlePhotoPreset = (key) => {
    const p = PHOTO_PRESETS[key];
    setVariantId("hybrid");
    setAngleIdx(p.angleIdx);
    setZoom(p.zoom);
    setOrigin(p.origin);
    setActivePreset(key);
    if (onSelectZone) onSelectZone(p.zone);
  };

  const applyCadPreset = (key) => {
    setViewerTab("3d");
    setActivePreset(key);
    const p = CAMERA_PRESETS[key];
    presetTargetRef.current = {
      pos: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
    };
  };

  const handlePointerDown = (e) => {
    dragStartRef.current = { x: e.clientX, angleIdx };
  };

  const handlePointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({ rx: -ny * 2.5, ry: nx * 3.5 });

    if (dragStartRef.current && variantId === "hybrid" && zoom <= 1.05) {
      const dx = e.clientX - dragStartRef.current.x;
      const step = Math.round(dx / 90);
      const nextIdx = ((dragStartRef.current.angleIdx + step) % STUDIO_ANGLES.length + STUDIO_ANGLES.length) % STUDIO_ANGLES.length;
      if (nextIdx !== angleIdx) setAngleIdx(nextIdx);
    }
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const activeSpot = hotspots.find((h) => h.id === selectedZone) || hotspots[0];

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-8 relative rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-[0_14px_45px_rgba(15,23,42,0.07)]">
        {/* Top Floating Studio Bar */}
        <div className="absolute top-3.5 left-3.5 right-3.5 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-white/95 backdrop-blur-md p-1 border border-slate-200/90 shadow-sm text-xs">
            <button
              onClick={() => setViewerTab("photo")}
              className={`px-3.5 py-1.5 rounded-full font-semibold flex items-center gap-1.5 transition ${
                viewerTab === "photo" ? "bg-[#1D1D1F] text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Camera className="w-3.5 h-3.5" /> Photorealistic Studio
            </button>
            <button
              onClick={() => !webglUnavailable && setViewerTab("3d")}
              disabled={webglUnavailable}
              className={`px-3.5 py-1.5 rounded-full font-semibold flex items-center gap-1.5 transition ${
                viewerTab === "3d"
                  ? "bg-[#1D1D1F] text-white"
                  : webglUnavailable
                  ? "text-slate-300 cursor-not-allowed"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Box className="w-3.5 h-3.5" /> 3D CAD Twin
            </button>
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            {viewerTab === "photo" ? (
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
              ))
            ) : (
              <>
                <button
                  onClick={() => onModeChange(mode === "overt" ? "covert" : "overt")}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border shadow-sm transition ${
                    mode === "covert"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-orange-50 border-orange-200 text-orange-700"
                  }`}
                >
                  {mode === "covert" ? <Shield className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5" />}
                  {mode === "covert" ? "Military Covert CSAR" : "Civil Overt SOLAS"}
                </button>
                <button
                  onClick={() => setIsOpen((v) => !v)}
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border bg-[#0066CC] border-[#0066CC] text-white shadow-sm"
                >
                  <Layers className="w-3.5 h-3.5" /> {isOpen ? "Close Jacket" : "Open Cutaway"}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Main Hero Stage */}
        {viewerTab === "photo" ? (
          <div
            key="photorealistic-studio-stage"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => {
              handlePointerUp();
              setTilt({ rx: 0, ry: 0 });
            }}
            onDoubleClick={() => {
              if (variantId === "hybrid") {
                setAngleIdx((prev) => (prev === 1 ? 0 : 1));
              }
            }}
            className="relative w-full h-[500px] sm:h-[600px] bg-[#DFE1E5] overflow-hidden flex items-center justify-center select-none cursor-grab active:cursor-grabbing"
          >
            <div
              className="relative h-full flex items-center justify-center transition-transform duration-500 ease-out"
              style={{
                transformOrigin: origin,
                transform: `perspective(1200px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${zoom})`,
              }}
            >
              <img
                src={`/designs/${displayedPhotoFile}`}
                alt={activeVariant.label}
                draggable={false}
                className="h-full w-auto max-w-full object-contain pt-12 pb-3"
              />

              {/* Interactive Subsystem Hotspot Pins over the Photorealistic Jacket */}
              {zoom <= 1.25 &&
                activePins.map((pin, i) => {
                  const isSelected = selectedZone === pin.id;
                  return (
                    <button
                      key={`${pin.id}-${i}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onSelectZone) onSelectZone(pin.id);
                      }}
                      title={pin.label}
                      style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 group z-10"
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
            </div>

            {/* Bottom-right Zoom & Orbit Hint */}
            <div className="absolute bottom-3.5 right-3.5 z-20 flex items-center gap-1.5 rounded-full bg-white/95 backdrop-blur px-2.5 py-1 border border-slate-200/90 shadow-sm text-xs">
              <button
                onClick={() => setZoom((z) => Math.max(1.0, Number((z - 0.35).toFixed(2))))}
                className="p-1 text-slate-600 hover:text-[#1D1D1F]"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-[11px] text-slate-700 w-10 text-center">{zoom.toFixed(1)}x</span>
              <button
                onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.35).toFixed(2))))}
                className="p-1 text-slate-600 hover:text-[#1D1D1F]"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {variantId === "hybrid" && (
              <div className="absolute bottom-3.5 left-3.5 z-20 hidden sm:flex items-center gap-2 rounded-full bg-white/95 backdrop-blur px-3 py-1.5 border border-slate-200/90 shadow-sm text-[11px] text-slate-600">
                <span className="w-2 h-2 rounded-full bg-orange-500" />
                Drag horizontally to orbit 360° • Click numbered pins to inspect • Double-click to zip/cutaway
              </div>
            )}
          </div>
        ) : (
          <div
            key="three-studio-stage"
            ref={mountRef}
            className="w-full h-[500px] sm:h-[600px] bg-[#f4f6f9] cursor-grab active:cursor-grabbing"
          />
        )}

        {/* Bottom Angle / Macro Focus Bar */}
        <div className="border-t border-slate-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          {viewerTab === "photo" ? (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                {variantId === "hybrid" &&
                  STUDIO_ANGLES.map((ang, idx) => (
                    <button
                      key={ang.id}
                      onClick={() => {
                        setAngleIdx(idx);
                        setZoom(1.0);
                        setOrigin("50% 50%");
                        setActivePreset("overview");
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                        angleIdx === idx && zoom <= 1.05
                          ? "bg-[#1D1D1F] text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                      }`}
                    >
                      {ang.label}
                    </button>
                  ))}
                <span className="hidden md:inline-block w-px h-4 bg-slate-200 mx-1" />
                {Object.entries(PHOTO_PRESETS)
                  .filter(([k]) => k !== "overview")
                  .map(([key, val]) => (
                    <button
                      key={key}
                      onClick={() => handlePhotoPreset(key)}
                      className={`px-2.5 py-1.5 rounded-full text-xs font-medium transition ${
                        activePreset === key && zoom > 1.05
                          ? "bg-[#0066CC] text-white"
                          : "bg-sky-50 text-[#0066CC] hover:bg-sky-100"
                      }`}
                    >
                      {val.label}
                    </button>
                  ))}
              </div>
              <button
                onClick={() => handlePhotoPreset("overview")}
                className="text-xs font-medium text-slate-500 hover:text-[#1D1D1F] flex items-center gap-1 px-2 py-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset View
              </button>
            </>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(CAMERA_PRESETS).map(([key, val]) => (
                  <button
                    key={key}
                    onClick={() => applyCadPreset(key)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                      activePreset === key
                        ? "bg-[#1D1D1F] text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                    }`}
                  >
                    {val.label}
                  </button>
                ))}
              </div>
              <button
                onClick={() => {
                  setIsOpen(true);
                  applyCadPreset("overview");
                }}
                className="text-xs font-medium text-slate-500 hover:text-[#1D1D1F] flex items-center gap-1 px-2.5 py-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset CAD
              </button>
            </>
          )}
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
              {viewerTab === "photo"
                ? variantId === "hybrid"
                  ? currentAngle.label.toUpperCase()
                  : activeVariant.label.toUpperCase()
                : isOpen
                ? "CAD CUTAWAY"
                : "CAD STOWED"}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-5">
            {hotspots.map((spot) => (
              <button
                key={spot.id}
                onClick={() => onSelectZone(spot.id)}
                className={`px-3 py-1.5 rounded-full text-xs transition ${
                  activeSpot?.id === spot.id
                    ? "bg-[#1D1D1F] text-white font-semibold"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                }`}
              >
                {spot.zone.split(" ")[0]} {spot.zone.split(" ")[1] || ""}
              </button>
            ))}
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
          <span>Click any numbered jacket pin</span>
          <span className="flex items-center gap-1 text-[#0066CC] font-medium">
            <Maximize2 className="w-3.5 h-3.5" /> Studio V3.0
          </span>
        </div>
      </div>
    </div>
  );
}
