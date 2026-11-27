import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Camera, Eye, Layers, Maximize2, Radio, RotateCcw, Shield, Sparkles } from "lucide-react";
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

const CAMERA_PRESETS = {
  overview: { label: "Full Jacket", pos: [0.42, 0.28, 3.35], target: [0, 0.04, 0] },
  collar: { label: "Collar & Strobe", pos: [0.58, 1.05, 1.85], target: [0.06, 0.68, 0.06] },
  chest: { label: "Chest ECG Plate", pos: [-0.18, 0.42, 1.9], target: [0, 0.34, 0.25] },
  ribs: { label: "FO Hydration Pouch", pos: [-1.85, 0.05, 1.55], target: [-0.42, -0.18, 0.15] },
  medical: { label: "Thermal Med Pocket", pos: [1.35, -0.35, 1.9], target: [0.28, -0.45, 0.22] },
};

const STUDIO_PHOTOS = [
  { file: "01_all_domain_hybrid_vest.jpg", label: "Hybrid Cutaway Studio" },
  { file: "02_merchant_navy_solas_vest.jpg", label: "Merchant SOLAS Vest" },
  { file: "03_military_naval_csar_vest.jpg", label: "Military CSAR Covert" },
  { file: "04_subsystems_cutaway_diagram.jpg", label: "Subsystems Cutaway" },
];

export default function SurvivalVest3D({
  hotspots = [],
  mode = "overt",
  onModeChange,
  selectedZone,
  onSelectZone,
}) {
  const mountRef = useRef(null);
  const [isOpen, setIsOpen] = useState(true);
  const [activePreset, setActivePreset] = useState("overview");
  const [viewerTab, setViewerTab] = useState("3d"); // "3d" | "photo"
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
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

    // Studio IBL via RoomEnvironment for realistic metallic, polycarbonate & cloth sheen highlights
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(renderer), 0.04).texture;
    scene.environment = envTexture;
    scene.environmentIntensity = 0.85;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.minDistance = 1.35;
    controls.maxDistance = 6.0;
    controls.target.set(0, 0.04, 0);

    // Crisp Clean Clinical Studio Three-Point Lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0xdce4ee, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffcf8, 1.85);
    keyLight.position.set(3.2, 4.6, 4.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xeef6ff, 0.9);
    fillLight.position.set(-3.5, 2.2, 2.6);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 1.0);
    rimLight.position.set(-1.5, 3.0, -3.5);
    scene.add(rimLight);

    // Soft studio cyclorama contact shadow on white floor
    const shadowTex = createStudioShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.96;
    scene.add(shadowPlane);

    // Procedural PBR Textile & Material Maps
    const oliveTex = createRipstopTextures({ baseHex: "#3e483c", gridHex: "#232a22", repeat: [6, 6] });
    const orangeTex = createRipstopTextures({
      baseHex: "#eb550f",
      gridHex: "#b83a05",
      repeat: [5, 5],
      quilted: true,
    });
    const foilTex = createQuiltedFoilTextures();
    const solasTapeMap = createSolasTapeTextures();
    const meshPocketTex = createMeshPocketTexture();

    const mannequinMat = new THREE.MeshPhysicalMaterial({
      color: 0xeaebee,
      roughness: 0.62,
      metalness: 0.02,
      clearcoat: 0.06,
      clearcoatRoughness: 0.65,
    });

    const orangeBladderMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: orangeTex.map,
      normalMap: orangeTex.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: orangeTex.roughnessMap,
      roughness: 0.44,
      metalness: 0.03,
      sheen: 0.65,
      sheenRoughness: 0.38,
      sheenColor: new THREE.Color(0xff9a66),
      clearcoat: 0.16,
      clearcoatRoughness: 0.45,
      side: THREE.DoubleSide,
    });

    const tacticalCorduraMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: oliveTex.map,
      normalMap: oliveTex.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: oliveTex.roughnessMap,
      roughness: 0.84,
      metalness: 0.02,
      sheen: 0.95,
      sheenRoughness: 0.36,
      sheenColor: new THREE.Color(0x9fb09c),
      side: THREE.DoubleSide,
    });

    const matteArmorMat = new THREE.MeshPhysicalMaterial({
      color: 0x26292e,
      roughness: 0.46,
      metalness: 0.14,
      clearcoat: 0.12,
      clearcoatRoughness: 0.5,
    });

    const webbingMat = new THREE.MeshPhysicalMaterial({
      color: 0x1b1e23,
      normalMap: oliveTex.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.86,
      sheen: 0.6,
      sheenRoughness: 0.4,
    });

    const tapeMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      map: solasTapeMap,
      roughness: 0.2,
      metalness: 0.72,
      clearcoat: 0.45,
      side: THREE.DoubleSide,
    });

    const titaniumMat = new THREE.MeshStandardMaterial({
      color: 0xd4dae2,
      roughness: 0.24,
      metalness: 0.9,
    });

    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.28,
      metalness: 0.88,
    });

    const clearPolyMat = new THREE.MeshPhysicalMaterial({
      color: 0xf0f9ff,
      transparent: true,
      opacity: 0.56,
      roughness: 0.08,
      metalness: 0.0,
      transmission: 0.72,
      ior: 1.49,
      thickness: 0.06,
    });

    const meshPouchMat = new THREE.MeshStandardMaterial({
      map: meshPocketTex.map,
      alphaMap: meshPocketTex.alphaMap,
      transparent: true,
      roughness: 0.8,
      side: THREE.DoubleSide,
    });

    const foilMat = new THREE.MeshStandardMaterial({
      map: foilTex.map,
      normalMap: foilTex.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.22,
      metalness: 0.88,
      side: THREE.DoubleSide,
    });

    const pcmMat = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      roughness: 0.28,
      metalness: 0.05,
      clearcoat: 0.4,
    });

    const strobeLedMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 1.8,
      roughness: 0.15,
    });

    const vestRoot = new THREE.Group();
    scene.add(vestRoot);

    const clickableGroups = [];
    const registerZone = (obj, zoneId) => {
      obj.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          child.userData.zoneId = zoneId;
          clickableGroups.push(child);
        }
      });
    };

    // =========================================================================
    // 1. SCULPTED ALABASTER TAILORING MANNEQUIN BUST (Like Studio Render 01)
    // =========================================================================
    const mannequinGroup = new THREE.Group();
    const torsoGeo = createAnatomicalShellGeometry({
      uStart: 0,
      uEnd: Math.PI * 2,
      vStart: 0.02,
      vEnd: 0.99,
      uSegs: 64,
      vSegs: 48,
      radialOffset: 0,
    });
    const torsoMesh = new THREE.Mesh(torsoGeo, mannequinMat);
    mannequinGroup.add(torsoMesh);

    // Sculpted deltoid shoulder caps (clean studio mannequin arms)
    [-1, 1].forEach((side) => {
      const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.19, 28, 20), mannequinMat);
      shoulderCap.scale.set(0.75, 1.05, 0.92);
      shoulderCap.position.set(side * 0.54, 0.41, -0.01);
      shoulderCap.rotation.z = side * -0.26;
      mannequinGroup.add(shoulderCap);
    });

    // Neck top & waist plinth closures
    const neckCap = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.184, 0.02, 32), mannequinMat);
    neckCap.position.set(0, 0.94, -0.025);
    const waistCap = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.46, 0.03, 36), mannequinMat);
    waistCap.scale.set(1.02, 1, 0.6);
    waistCap.position.set(0, -0.78, 0);
    mannequinGroup.add(neckCap, waistCap);
    vestRoot.add(mannequinGroup);

    // =========================================================================
    // 2. INNER QUILTED SOLAS INTERNATIONAL ORANGE TPU BUOYANCY JACKET
    // =========================================================================
    const chassisGroup = new THREE.Group();
    const orangeShellGeo = createAnatomicalShellGeometry({
      uStart: -Math.PI * 0.44,
      uEnd: Math.PI * 1.44,
      vStart: 0.11,
      vEnd: 0.77,
      uSegs: 60,
      vSegs: 36,
      radialOffset: 0.024,
      quilted: true,
      shoulderDrop: true,
    });
    const orangeShell = new THREE.Mesh(orangeShellGeo, orangeBladderMat);
    chassisGroup.add(orangeShell);

    // Contoured 3M SOLAS Retro-Reflective Tape Panels hugging torso curvature
    const tapeConfigs = [
      { uStart: Math.PI * 0.22, uEnd: Math.PI * 0.27, vStart: 0.42, vEnd: 0.74 },
      { uStart: Math.PI * 0.73, uEnd: Math.PI * 0.78, vStart: 0.42, vEnd: 0.74 },
      { uStart: Math.PI * 0.16, uEnd: Math.PI * 0.44, vStart: 0.29, vEnd: 0.34 },
      { uStart: Math.PI * 0.56, uEnd: Math.PI * 0.84, vStart: 0.29, vEnd: 0.34 },
    ];
    tapeConfigs.forEach((cfg) => {
      const stripGeo = createAnatomicalShellGeometry({
        ...cfg,
        uSegs: 16,
        vSegs: 12,
        radialOffset: 0.044,
      });
      chassisGroup.add(new THREE.Mesh(stripGeo, tapeMat));
    });

    // Molded Waterproof Center Zipper Placket & Fidlock Waist Buckles
    const zipperTrackCurve = [];
    for (let i = 0; i <= 18; i++) {
      const v = THREE.MathUtils.lerp(0.12, 0.74, i / 18);
      zipperTrackCurve.push(evalTorsoPoint(Math.PI * 0.5, v, 0.043));
    }
    const zipperTube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(zipperTrackCurve), 32, 0.014, 10, false),
      webbingMat
    );
    chassisGroup.add(zipperTube);

    [0.24, 0.38].forEach((vPos) => {
      const bPt = evalTorsoPoint(Math.PI * 0.5, vPos, 0.056);
      const buckle = new THREE.Mesh(createRoundedPlateGeometry(0.11, 0.065, 0.025, 0.015, 0.008), matteArmorMat);
      buckle.position.copy(bPt);
      chassisGroup.add(buckle);
    });

    // High Sculpted Tactical Standing Collar + Inner Titanium Collar Electrodes
    const collarGeo = createAnatomicalShellGeometry({
      uStart: -Math.PI * 0.38,
      uEnd: Math.PI * 1.38,
      vStart: 0.76,
      vEnd: 0.94,
      uSegs: 48,
      vSegs: 16,
      radialOffset: 0.056,
    });
    const collarShell = new THREE.Mesh(collarGeo, tacticalCorduraMat);
    chassisGroup.add(collarShell);

    // Rolled stitched piping along collar top edge
    const collarRimPts = [];
    for (let i = 0; i <= 40; i++) {
      const u = THREE.MathUtils.lerp(-Math.PI * 0.38, Math.PI * 1.38, i / 40);
      collarRimPts.push(evalTorsoPoint(u, 0.94, 0.056));
    }
    const collarPiping = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(collarRimPts), 48, 0.015, 10, false),
      tacticalCorduraMat
    );
    chassisGroup.add(collarPiping);

    // Recessed brushed titanium collar electrodes (on inner front-left/right neck curve)
    [Math.PI * 0.28, Math.PI * 0.72].forEach((uAng) => {
      const ePt = evalTorsoPoint(uAng, 0.87, 0.044);
      const ePlate = new THREE.Mesh(createRoundedPlateGeometry(0.085, 0.052, 0.008, 0.014, 0.004), titaniumMat);
      ePlate.position.copy(ePt);
      ePlate.lookAt(0, ePt.y, 0);
      chassisGroup.add(ePlate);
    });

    registerZone(chassisGroup, "shell_buoyancy");
    vestRoot.add(chassisGroup);

    // =========================================================================
    // 3. OUTER MATTE TACTICAL CORDURA CUTAWAY SHELL (Peels open smoothly)
    // =========================================================================
    // Dorsal Back Cordura Yoke
    const backShellGeo = createAnatomicalShellGeometry({
      uStart: Math.PI * 1.08,
      uEnd: Math.PI * 1.92,
      vStart: 0.12,
      vEnd: 0.77,
      uSegs: 32,
      vSegs: 28,
      radialOffset: 0.046,
      shoulderDrop: true,
    });
    const backShell = new THREE.Mesh(backShellGeo, tacticalCorduraMat);
    registerZone(backShell, "shell_buoyancy");
    vestRoot.add(backShell);

    // Right & Left Tailored Front Tactical Flap Panels with anatomical wrap
    const createHingedFlap = (sideSign, uStart, uEnd) => {
      const pivotX = sideSign * 0.51;
      const pivotGroup = new THREE.Group();
      pivotGroup.position.set(pivotX, 0, -0.02);

      const flapGeo = createAnatomicalShellGeometry({
        uStart,
        uEnd,
        vStart: 0.12,
        vEnd: 0.75,
        uSegs: 24,
        vSegs: 28,
        radialOffset: 0.05,
        shoulderDrop: true,
      });
      flapGeo.translate(-pivotX, 0, 0.02);
      const flapMesh = new THREE.Mesh(flapGeo, tacticalCorduraMat);
      pivotGroup.add(flapMesh);
      return pivotGroup;
    };

    const viewerLeftCoverPivot = createHingedFlap(-1, Math.PI * 0.51, Math.PI * 1.06);
    const viewerRightCoverPivot = createHingedFlap(1, -Math.PI * 0.06, Math.PI * 0.49);
    registerZone(viewerLeftCoverPivot, "shell_buoyancy");
    registerZone(viewerRightCoverPivot, "shell_buoyancy");
    vestRoot.add(viewerLeftCoverPivot, viewerRightCoverPivot);

    // =========================================================================
    // 4. UPPER STERNUM ARMORED BIOMETRIC ECG & PPG MODULE + SHOULDER STRAPS
    // =========================================================================
    // Woven Nylon Shoulder Harness Straps draping seamlessly over shoulders
    [-1, 1].forEach((side) => {
      const strapPts = [];
      const uTarget = side === -1 ? Math.PI * 0.67 : Math.PI * 0.33;
      const uBack = side === -1 ? Math.PI * 1.33 : Math.PI * 1.67;
      for (let i = 0; i <= 10; i++) {
        strapPts.push(evalTorsoPoint(uTarget, THREE.MathUtils.lerp(0.62, 0.81, i / 10), 0.058));
      }
      for (let i = 1; i <= 8; i++) {
        strapPts.push(evalTorsoPoint(uBack, THREE.MathUtils.lerp(0.81, 0.58, i / 8), 0.058));
      }
      const strapGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strapPts), 32, 0.036, 8, false);
      strapGeo.scale(1, 1, 0.85);
      const strapMesh = new THREE.Mesh(strapGeo, webbingMat);
      registerZone(strapMesh, "chest_ecg");
      vestRoot.add(strapMesh);
    });

    const chestEcgGroup = new THREE.Group();
    const chestAnchor = evalTorsoPoint(Math.PI * 0.5, 0.64, 0.072);
    chestEcgGroup.position.copy(chestAnchor);

    // Chamfered armored chest housing (styled after Render 01's contoured tactical sternum plate)
    const armorPlate = new THREE.Mesh(createRoundedPlateGeometry(0.46, 0.25, 0.052, 0.06, 0.018), matteArmorMat);
    armorPlate.rotation.x = -0.14;
    chestEcgGroup.add(armorPlate);

    const accentTrim = new THREE.Mesh(createRoundedPlateGeometry(0.24, 0.035, 0.058, 0.01, 0.004), titaniumMat);
    accentTrim.position.set(0, 0.06, 0.01);
    accentTrim.rotation.x = -0.14;
    chestEcgGroup.add(accentTrim);

    // Inner recessed 4x dry-contact titanium ECG electrodes + sapphire optical PPG window
    const ecgPadsGroup = new THREE.Group();
    [
      [-0.12, 0.05, -0.034],
      [0.12, 0.05, -0.034],
      [-0.12, -0.05, -0.034],
      [0.12, -0.05, -0.034],
    ].forEach(([px, py, pz]) => {
      const pad = new THREE.Mesh(createRoundedPlateGeometry(0.11, 0.068, 0.012, 0.018, 0.004), titaniumMat);
      pad.position.set(px, py, pz);
      ecgPadsGroup.add(pad);
    });
    const ppgWin = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.016, 20), copperMat);
    ppgWin.rotation.x = Math.PI / 2;
    ppgWin.position.set(0, 0, -0.034);
    ecgPadsGroup.add(ppgWin);
    chestEcgGroup.add(ecgPadsGroup);
    registerZone(chestEcgGroup, "chest_ecg");
    vestRoot.add(chestEcgGroup);

    // =========================================================================
    // 5. SHOULDER DUAL-BAND BEACON + TWIN CONFORMAL WHIP ANTENNAS (Viewer Right)
    // =========================================================================
    const beaconGroup = new THREE.Group();
    const beaconAnchor = evalTorsoPoint(Math.PI * 0.25, 0.72, 0.085);
    beaconGroup.position.copy(beaconAnchor);
    beaconGroup.rotation.set(-0.22, 0.35, -0.15);

    const beaconBody = new THREE.Mesh(createRoundedPlateGeometry(0.13, 0.22, 0.065, 0.024, 0.01), matteArmorMat);
    const beaconOrangeTrim = new THREE.Mesh(createRoundedPlateGeometry(0.136, 0.042, 0.07, 0.012, 0.004), orangeBladderMat);
    beaconOrangeTrim.position.y = 0.065;

    // Dual angled flexible fiberglass antennas (VHF/AIS + 406/GNSS)
    const mainAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.015, 0.62, 12), webbingMat);
    mainAntenna.position.set(0.03, 0.38, -0.02);
    mainAntenna.rotation.z = -0.26;
    const tipBall = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 12), matteArmorMat);
    tipBall.position.set(0.11, 0.67, -0.02);

    const secAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.011, 0.42, 12), webbingMat);
    secAntenna.position.set(0.06, 0.25, 0.01);
    secAntenna.rotation.z = -0.32;

    const beaconLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.016, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.5 })
    );
    beaconLed.position.set(-0.02, 0.01, 0.042);

    beaconGroup.add(beaconBody, beaconOrangeTrim, mainAntenna, tipBall, secAntenna, beaconLed);
    registerZone(beaconGroup, "collar_beacon");
    vestRoot.add(beaconGroup);

    // =========================================================================
    // 6. COLLAR RESCUE TRIO (Clear Dome Strobe + Piezo Siren + Mk 79 Flare)
    // =========================================================================
    const collarRescueGroup = new THREE.Group();
    const strobeAnchor = evalTorsoPoint(Math.PI * 0.34, 0.87, 0.092);
    collarRescueGroup.position.copy(strobeAnchor);
    collarRescueGroup.rotation.set(-0.15, 0.25, -0.18);

    // Polycarbonate Clear Strobe Dome over internal reflector PCB + glowing LED ring
    const strobeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.038, 24), matteArmorMat);
    const strobeCore = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.028, 18), strobeLedMat);
    strobeCore.position.y = 0.02;
    const strobeDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.058, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      clearPolyMat
    );
    strobeDome.position.y = 0.018;
    collarRescueGroup.add(strobeBase, strobeCore, strobeDome);

    // Compact Piezo Distress Siren + Acoustic Copper Grille
    const piezoHorn = new THREE.Mesh(createRoundedPlateGeometry(0.105, 0.095, 0.048, 0.018, 0.008), matteArmorMat);
    piezoHorn.position.set(-0.13, -0.07, 0.02);
    const sirenGrille = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.012, 18), copperMat);
    sirenGrille.rotation.x = Math.PI / 2;
    sirenGrille.position.set(-0.13, -0.07, 0.05);
    collarRescueGroup.add(piezoHorn, sirenGrille);

    // Machined Brushed Aluminum Mk 79 Pen-Flare Launcher + Copper Band
    const flareTube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 16), titaniumMat);
    flareTube.position.set(-0.24, -0.13, 0.035);
    flareTube.rotation.z = -0.35;
    const flareBand = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 16), copperMat);
    flareBand.position.set(-0.21, -0.06, 0.035);
    flareBand.rotation.z = -0.35;
    collarRescueGroup.add(flareTube, flareBand);

    registerZone(collarRescueGroup, "flare_siren_strobe");
    vestRoot.add(collarRescueGroup);

    // =========================================================================
    // 7. RIGHT RIBCAGE FORWARD-OSMOSIS HYDRATION MODULE + PERFORATED GUARD + TUBE
    // =========================================================================
    const foGroup = new THREE.Group();
    const foAnchor = evalTorsoPoint(Math.PI * 0.78, 0.32, 0.078);
    foGroup.position.copy(foAnchor);
    foGroup.rotation.y = -0.78;

    const foPouch = new THREE.Mesh(createRoundedPlateGeometry(0.24, 0.36, 0.085, 0.035, 0.015), clearPolyMat);
    const foMeshPocket = new THREE.Mesh(createRoundedPlateGeometry(0.26, 0.28, 0.098, 0.03, 0.01), meshPouchMat);
    foMeshPocket.position.set(0, -0.04, 0.008);

    const foPerforatedGuard = new THREE.Mesh(createRoundedPlateGeometry(0.11, 0.32, 0.025, 0.024, 0.008), matteArmorMat);
    foPerforatedGuard.position.set(0.15, -0.02, 0.035);

    const capGreen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.042, 14),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.35 })
    );
    capGreen.position.set(-0.055, 0.20, 0);
    const capRed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.042, 14),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 })
    );
    capRed.position.set(0.055, 0.20, 0);
    foGroup.add(foPouch, foMeshPocket, foPerforatedGuard, capGreen, capRed);

    // Routed Clear Silicone Hydration Drink Tube over shoulder to bite valve
    const tubePts = [
      evalTorsoPoint(Math.PI * 0.78, 0.44, 0.088),
      evalTorsoPoint(Math.PI * 0.76, 0.58, 0.095),
      evalTorsoPoint(Math.PI * 0.70, 0.75, 0.088),
      evalTorsoPoint(Math.PI * 0.65, 0.84, 0.084),
      evalTorsoPoint(Math.PI * 0.62, 0.68, 0.092),
    ];
    const biteTube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tubePts), 32, 0.015, 12, false), clearPolyMat);
    const biteValve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.055, 14),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 })
    );
    const valvePt = tubePts[tubePts.length - 1];
    biteValve.position.set(valvePt.x, valvePt.y - 0.03, valvePt.z);

    registerZone(foGroup, "fo_hydration");
    registerZone(biteTube, "fo_hydration");
    registerZone(biteValve, "fo_hydration");
    vestRoot.add(foGroup, biteTube, biteValve);

    // =========================================================================
    // 8. LOWER THERMAL MEDICAL POCKET (Quilted Mylar Foil + PCM + Nasal Spray)
    // =========================================================================
    const medGroup = new THREE.Group();
    const medAnchor = evalTorsoPoint(Math.PI * 0.30, 0.24, 0.076);
    medGroup.position.copy(medAnchor);
    medGroup.rotation.y = 0.56;

    // Quilted aluminized foil back pocket interior
    const medBackFoil = new THREE.Mesh(createRoundedPlateGeometry(0.32, 0.28, 0.036, 0.045, 0.012), foilMat);
    const pcmPack = new THREE.Mesh(createRoundedPlateGeometry(0.24, 0.19, 0.022, 0.025, 0.008), pcmMat);
    pcmPack.position.z = 0.024;

    // Single-dose intranasal epinephrine (neffy) applicator held by webbing band
    const neffyBody = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.12, 16), titaniumMat);
    neffyBody.position.set(0.04, -0.01, 0.052);
    neffyBody.rotation.z = 0.22;
    const neffyNozzle = new THREE.Mesh(
      new THREE.ConeGeometry(0.018, 0.048, 16),
      new THREE.MeshStandardMaterial({ color: 0x0066cc, roughness: 0.3 })
    );
    neffyNozzle.position.set(0.022, 0.072, 0.052);
    neffyNozzle.rotation.z = 0.22;

    // Hinged Cordura zippered outer pocket flap lined inside with quilted metallic foil
    const medFlapPivot = new THREE.Group();
    medFlapPivot.position.set(0, -0.135, 0.068);
    const medFlapOuter = new THREE.Mesh(createRoundedPlateGeometry(0.33, 0.28, 0.018, 0.045, 0.008), tacticalCorduraMat);
    medFlapOuter.position.set(0, 0.135, 0.006);
    const medFlapInnerFoil = new THREE.Mesh(createRoundedPlateGeometry(0.29, 0.24, 0.01, 0.035, 0.004), foilMat);
    medFlapInnerFoil.position.set(0, 0.135, -0.005);
    medFlapPivot.add(medFlapOuter, medFlapInnerFoil);

    medGroup.add(medBackFoil, pcmPack, neffyBody, neffyNozzle, medFlapPivot);
    registerZone(medGroup, "thermal_med");
    vestRoot.add(medGroup);

    // =========================================================================
    // RAYCASTING + STUDIO INTERACTION
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const hitZone = (event) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableGroups, false);
      return hits.length > 0 ? hits[0].object.userData.zoneId : null;
    };

    const handleClick = (e) => {
      const zoneId = hitZone(e);
      if (zoneId && onSelectZoneRef.current) onSelectZoneRef.current(zoneId);
    };

    const handleDblClick = (e) => {
      const zoneId = hitZone(e);
      setIsOpen((prev) => !prev);
      if (zoneId && onSelectZoneRef.current) onSelectZoneRef.current(zoneId);
    };

    renderer.domElement.addEventListener("click", handleClick);
    renderer.domElement.addEventListener("dblclick", handleDblClick);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 760;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const openFactor = isOpenRef.current ? 1 : 0;
      const isCovert = modeRef.current === "covert";

      // Covert zips front panels closed; Overt / Open peels tactical jacket shell outward to reveal SOLAS orange
      const targetAngle = isOpenRef.current ? 0.92 : isCovert ? 0.0 : 0.42;
      viewerLeftCoverPivot.rotation.y += (-targetAngle - viewerLeftCoverPivot.rotation.y) * 0.1;
      viewerRightCoverPivot.rotation.y += (targetAngle - viewerRightCoverPivot.rotation.y) * 0.1;

      // Hinge upper sternum ECG plate forward on open to expose titanium dry-contact ECG electrodes
      const targetEcgRot = openFactor * -0.95;
      chestEcgGroup.rotation.x += (targetEcgRot - chestEcgGroup.rotation.x) * 0.1;
      chestEcgGroup.position.z += (chestAnchor.z + openFactor * 0.14 - chestEcgGroup.position.z) * 0.1;

      // Slide lateral FO hydration module cleanly outward on open
      foGroup.position.x += (foAnchor.x - openFactor * 0.18 - foGroup.position.x) * 0.1;

      // Hinge lower zippered medical pocket flap down to showcase quilted Mylar lining + PCM + neffy spray
      medFlapPivot.rotation.x += (openFactor * 1.85 - medFlapPivot.rotation.x) * 0.1;

      // Subtle floating studio pedestal breath
      vestRoot.position.y = Math.sin(t * 1.2) * 0.015;

      // Strobe behavior
      if (isCovert) {
        strobeLedMat.color.setHex(0x991b1b);
        strobeLedMat.emissive.setHex(0xef4444);
        strobeLedMat.emissiveIntensity = 0.35 + 0.45 * Math.max(0, Math.sin(t * 3.0));
        beaconLed.material.emissive.setHex(0x3b82f6);
      } else {
        const flash = Math.sin(t * Math.PI * 2) > 0.72 ? 3.5 : 0.25;
        strobeLedMat.color.setHex(0xffffff);
        strobeLedMat.emissive.setHex(0xffffff);
        strobeLedMat.emissiveIntensity = flash;
        beaconLed.material.emissive.setHex(0x22c55e);
      }

      if (presetTargetRef.current) {
        const { pos, target } = presetTargetRef.current;
        camera.position.lerp(pos, 0.1);
        controls.target.lerp(target, 0.1);
        if (camera.position.distanceTo(pos) < 0.03) presetTargetRef.current = null;
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", handleResize);
      renderer.domElement.removeEventListener("click", handleClick);
      renderer.domElement.removeEventListener("dblclick", handleDblClick);
      controls.dispose();
      pmremGenerator.dispose();
      envTexture.dispose();
      renderer.dispose();
      container.innerHTML = "";
    };
  }, [viewerTab]);

  const applyPreset = (key) => {
    setViewerTab("3d");
    setActivePreset(key);
    const p = CAMERA_PRESETS[key];
    presetTargetRef.current = {
      pos: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
    };
  };

  const activeSpot = hotspots.find((h) => h.id === selectedZone) || hotspots[0];

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-8 relative rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
        {/* Top Floating Studio Controls */}
        <div className="absolute top-3.5 left-3.5 right-3.5 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-white/90 backdrop-blur-md p-1 border border-slate-200/90 shadow-sm text-xs">
            <button
              onClick={() => !webglUnavailable && setViewerTab("3d")}
              disabled={webglUnavailable}
              className={`px-3 py-1 rounded-full font-semibold flex items-center gap-1.5 transition ${
                viewerTab === "3d"
                  ? "bg-[#1D1D1F] text-white"
                  : webglUnavailable
                  ? "text-slate-300 cursor-not-allowed"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> 3D Sculpted Studio
            </button>
            <button
              onClick={() => setViewerTab("photo")}
              className={`px-3 py-1 rounded-full font-semibold flex items-center gap-1.5 transition ${
                viewerTab === "photo" ? "bg-[#1D1D1F] text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Camera className="w-3.5 h-3.5" /> Studio Renders
            </button>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              onClick={() => onModeChange(mode === "overt" ? "covert" : "overt")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border shadow-sm transition ${
                mode === "covert"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                  : "bg-orange-50 border-orange-200 text-orange-700 hover:bg-orange-100"
              }`}
            >
              {mode === "covert" ? <Shield className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5" />}
              {mode === "covert" ? "Military Covert CSAR" : "Civil Overt SOLAS"}
            </button>

            {viewerTab === "3d" && (
              <button
                onClick={() => setIsOpen((v) => !v)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border shadow-sm transition ${
                  isOpen
                    ? "bg-[#0066CC] border-[#0066CC] text-white"
                    : "bg-white/95 border-slate-200 text-slate-800 hover:border-slate-300"
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                {isOpen ? "Close Jacket" : "Open Cutaway"}
              </button>
            )}
          </div>
        </div>

        {/* Main Viewport: PBR 3D Canvas OR Studio Photo Reference */}
        {viewerTab === "3d" ? (
          <div
            key="three-studio-stage"
            ref={mountRef}
            className="w-full h-[480px] sm:h-[580px] bg-[#f4f6f9] cursor-grab active:cursor-grabbing"
          />
        ) : (
          <div
            key="photo-studio-stage"
            className="w-full h-[480px] sm:h-[580px] bg-[#f4f6f9] flex flex-col items-center justify-center p-6 pt-16"
          >
            <img
              src={`/designs/${STUDIO_PHOTOS[activePhotoIdx].file}`}
              alt={STUDIO_PHOTOS[activePhotoIdx].label}
              className="max-h-full max-w-full object-contain rounded-2xl shadow-[0_10px_30px_rgba(15,23,42,0.08)]"
            />
          </div>
        )}

        {/* Bottom Studio Controls Bar */}
        <div className="border-t border-slate-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          {viewerTab === "3d" ? (
            <>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(CAMERA_PRESETS).map(([key, val]) => (
                  <button
                    key={key}
                    onClick={() => applyPreset(key)}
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
                  applyPreset("overview");
                }}
                className="text-xs font-medium text-slate-500 hover:text-[#1D1D1F] flex items-center gap-1 px-2.5 py-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Studio
              </button>
            </>
          ) : (
            <div className="flex flex-wrap gap-1.5 w-full justify-between items-center">
              <div className="flex flex-wrap gap-1.5">
                {STUDIO_PHOTOS.map((p, idx) => (
                  <button
                    key={p.file}
                    onClick={() => setActivePhotoIdx(idx)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                      activePhotoIdx === idx
                        ? "bg-[#1D1D1F] text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] font-mono text-slate-500">{STUDIO_PHOTOS[activePhotoIdx].file}</span>
            </div>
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
              {isOpen ? "CUTAWAY OPEN" : "ZIPPED STOWED"}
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
          <span>Click any 3D jacket panel to inspect</span>
          <span className="flex items-center gap-1 text-[#0066CC] font-medium">
            <Maximize2 className="w-3.5 h-3.5" /> Three.js PBR V2
          </span>
        </div>
      </div>
    </div>
  );
}
