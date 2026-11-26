import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Eye, Layers, Maximize2, Radio, RotateCcw, Shield } from "lucide-react";

const CAMERA_PRESETS = {
  overview: { label: "Full Vest", pos: [0.35, 0.35, 3.6], target: [0, 0.05, 0] },
  collar: { label: "Collar / Strobe / Flare", pos: [0.65, 1.15, 2.05], target: [0.08, 0.65, 0.05] },
  chest: { label: "Chest ECG & Beacon", pos: [-0.25, 0.4, 2.05], target: [0, 0.28, 0.25] },
  ribs: { label: "Lateral FO Hydration", pos: [2.1, 0.0, 1.5], target: [0.55, -0.1, 0.05] },
  medical: { label: "Thermal Med Pocket", pos: [-0.8, -0.45, 2.05], target: [-0.25, -0.45, 0.28] },
};

export default function SurvivalVest3D({
  hotspots = [],
  mode = "overt",
  onModeChange,
  selectedZone,
  onSelectZone,
}) {
  const mountRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activePreset, setActivePreset] = useState("overview");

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
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060d18);

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 520;
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0.35, 0.35, 3.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.minDistance = 1.45;
    controls.maxDistance = 6.5;
    controls.target.set(0, 0.05, 0);

    // Lighting
    scene.add(new THREE.AmbientLight(0xdbeafe, 0.9));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
    keyLight.position.set(3.2, 4.5, 4.2);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(-3.5, 2.0, -3.0);
    scene.add(rimLight);

    const warmFill = new THREE.PointLight(0xf97316, 0.65, 8);
    warmFill.position.set(-2.0, -1.2, 2.5);
    scene.add(warmFill);

    // Subtle studio floor ring
    const gridHelper = new THREE.GridHelper(6, 20, 0x1e3a5f, 0x0f1f36);
    gridHelper.position.y = -1.25;
    scene.add(gridHelper);

    // Materials
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xe85d04, roughness: 0.42, metalness: 0.06 });
    const tacticalMat = new THREE.MeshStandardMaterial({ color: 0x384336, roughness: 0.7, metalness: 0.08 });
    const charcoalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.18 });
    const tapeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.65 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.88 });
    const copperMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.85 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.48,
      roughness: 0.12,
      transmission: 0.35,
    });
    const foilMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.92 });
    const pcmMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35, metalness: 0.1 });
    const strobeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 1.5,
      roughness: 0.15,
    });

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

    // 1. Core SOLAS International Orange Self-Righting Bladder + Torso Chassis
    const chassisGroup = new THREE.Group();
    const torsoCore = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.50, 1.38, 28), orangeMat);
    torsoCore.scale.set(1.18, 1.0, 0.64);
    chassisGroup.add(torsoCore);

    // Self-righting horseshoe collar
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 18, 36, Math.PI * 1.48), orangeMat);
    collar.rotation.set(Math.PI * 0.42, 0, -Math.PI * 0.24);
    collar.position.set(0, 0.72, -0.02);
    chassisGroup.add(collar);

    // Retroreflective IMO strips
    const stripGeo = new THREE.BoxGeometry(0.24, 0.08, 0.03);
    [
      [-0.36, 0.66, 0.25, 0.25],
      [0.36, 0.66, 0.25, -0.25],
      [-0.42, 0.15, 0.36, 0],
      [0.42, 0.15, 0.36, 0],
    ].forEach(([x, y, z, rz]) => {
      const s = new THREE.Mesh(stripGeo, tapeMat);
      s.position.set(x, y, z);
      s.rotation.z = rz;
      chassisGroup.add(s);
    });

    // Center buckles
    const buckleGeo = new THREE.BoxGeometry(0.14, 0.09, 0.06);
    [-0.12, -0.46].forEach((y) => {
      const b = new THREE.Mesh(buckleGeo, metalMat);
      b.position.set(0, y, 0.37);
      chassisGroup.add(b);
    });
    registerZone(chassisGroup, "shell_buoyancy");
    vestRoot.add(chassisGroup);

    // 2. Stowable Matte Tactical Cover Flaps (peel open when double-clicked!)
    const leftCoverPivot = new THREE.Group();
    leftCoverPivot.position.set(-0.62, 0.02, 0.08);
    const leftCover = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.24, 0.30), tacticalMat);
    leftCover.position.set(0.30, 0, 0.18);
    leftCoverPivot.add(leftCover);

    const rightCoverPivot = new THREE.Group();
    rightCoverPivot.position.set(0.62, 0.02, 0.08);
    const rightCover = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.24, 0.30), tacticalMat);
    rightCover.position.set(-0.30, 0, 0.18);
    rightCoverPivot.add(rightCover);

    registerZone(leftCoverPivot, "shell_buoyancy");
    registerZone(rightCoverPivot, "shell_buoyancy");
    vestRoot.add(leftCoverPivot, rightCoverPivot);

    // 3. Upper Chest Biometric ECG Pod (hinges forward on open to expose metallic ECG pads)
    const chestEcgGroup = new THREE.Group();
    chestEcgGroup.position.set(0, 0.36, 0.39);
    const ecgHousing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.08), charcoalMat);
    chestEcgGroup.add(ecgHousing);

    // Inner metallic dry-contact ECG pads + PPG window
    const ecgPadsGroup = new THREE.Group();
    const padGeo = new THREE.BoxGeometry(0.13, 0.08, 0.02);
    [
      [-0.12, 0.06, -0.045],
      [0.12, 0.06, -0.045],
      [-0.12, -0.06, -0.045],
      [0.12, -0.06, -0.045],
    ].forEach(([px, py, pz]) => {
      const pad = new THREE.Mesh(padGeo, metalMat);
      pad.position.set(px, py, pz);
      ecgPadsGroup.add(pad);
    });
    const ppgWin = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.025, 16), copperMat);
    ppgWin.rotation.x = Math.PI / 2;
    ppgWin.position.set(0, 0, -0.045);
    ecgPadsGroup.add(ppgWin);
    chestEcgGroup.add(ecgPadsGroup);
    registerZone(chestEcgGroup, "chest_ecg");
    vestRoot.add(chestEcgGroup);

    // 4. Shoulder Dual-Mode Beacon & Whip Antenna
    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(0.38, 0.68, 0.16);
    const beaconBody = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.24, 0.09), orangeMat);
    const beaconTrim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.10), charcoalMat);
    beaconTrim.position.y = 0.08;
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.62, 12), charcoalMat);
    antenna.position.set(0.03, 0.41, 0);
    antenna.rotation.z = -0.18;
    const beaconLed = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.4 }));
    beaconLed.position.set(0, 0.02, 0.052);
    beaconGroup.add(beaconBody, beaconTrim, antenna, beaconLed);
    registerZone(beaconGroup, "collar_beacon");
    vestRoot.add(beaconGroup);

    // 5. Collar Rescue Trio: Dual-Spectrum Strobe + Mk 79 Pen Flare + Piezo Siren
    const collarRescueGroup = new THREE.Group();
    collarRescueGroup.position.set(-0.34, 0.72, 0.18);

    const strobeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.05, 18), charcoalMat);
    const strobeDome = new THREE.Mesh(new THREE.SphereGeometry(0.058, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2), strobeMat);
    strobeDome.position.y = 0.025;
    collarRescueGroup.add(strobeBase, strobeDome);

    const flareTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.26, 14), metalMat);
    flareTube.position.set(-0.12, -0.08, 0.04);
    flareTube.rotation.z = 0.25;
    const flareCap = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.06, 14), orangeMat);
    flareCap.position.set(-0.15, 0.04, 0.04);
    flareCap.rotation.z = 0.25;
    collarRescueGroup.add(flareTube, flareCap);

    const piezoHorn = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.06), charcoalMat);
    piezoHorn.position.set(0.11, -0.07, 0.05);
    const sirenGrille = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.015, 16), copperMat);
    sirenGrille.rotation.x = Math.PI / 2;
    sirenGrille.position.set(0.11, -0.07, 0.085);
    collarRescueGroup.add(piezoHorn, sirenGrille);
    registerZone(collarRescueGroup, "flare_siren_strobe");
    vestRoot.add(collarRescueGroup);

    // 6. Lateral Ribs: Dual Forward-Osmosis Pouches + Perforated Guard + Shoulder Tube
    const foRightGroup = new THREE.Group();
    foRightGroup.position.set(0.69, -0.14, 0.04);
    const pouchR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.28), glassMat);
    const guardR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.38, 0.25), charcoalMat);
    guardR.position.x = 0.085;
    const capGreen = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 12), new THREE.MeshStandardMaterial({ color: 0x16a34a }));
    capGreen.position.set(0, 0.23, -0.06);
    const capRed = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 12), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
    capRed.position.set(0, 0.23, 0.06);
    foRightGroup.add(pouchR, guardR, capGreen, capRed);

    const foLeftGroup = new THREE.Group();
    foLeftGroup.position.set(-0.69, -0.14, 0.04);
    const pouchL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.28), glassMat);
    const guardL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.38, 0.25), charcoalMat);
    guardL.position.x = -0.085;
    foLeftGroup.add(pouchL, guardL);

    // Hydration bite-valve tube routed to right shoulder
    const tubeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.68, 0.08, 0.08),
      new THREE.Vector3(0.65, 0.45, 0.16),
      new THREE.Vector3(0.45, 0.65, 0.24),
      new THREE.Vector3(0.24, 0.46, 0.34),
    ]);
    const biteTube = new THREE.Mesh(new THREE.TubeGeometry(tubeCurve, 24, 0.016, 10, false), glassMat);
    const biteValve = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.06, 12), charcoalMat);
    biteValve.position.set(0.24, 0.43, 0.34);

    registerZone(foRightGroup, "fo_hydration");
    registerZone(foLeftGroup, "fo_hydration");
    registerZone(biteTube, "fo_hydration");
    registerZone(biteValve, "fo_hydration");
    vestRoot.add(foRightGroup, foLeftGroup, biteTube, biteValve);

    // 7. Lower Torso Thermal Medical Pocket (Foil + Aerogel + 18-22 C PCM + neffy Spray)
    const medGroup = new THREE.Group();
    medGroup.position.set(-0.26, -0.44, 0.36);

    const medBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.34, 0.06), foilMat);
    const pcmPack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.03), pcmMat);
    pcmPack.position.z = 0.035;

    const neffyBody = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.14, 16), foilMat);
    neffyBody.position.set(-0.06, -0.01, 0.075);
    const neffyNozzle = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.06, 16), new THREE.MeshStandardMaterial({ color: 0x0284c7 }));
    neffyNozzle.position.set(-0.06, 0.09, 0.075);

    const medFlapPivot = new THREE.Group();
    medFlapPivot.position.set(0, -0.17, 0.09);
    const medFlap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.34, 0.03), tacticalMat);
    medFlap.position.set(0, 0.17, 0);
    medFlapPivot.add(medFlap);

    medGroup.add(medBack, pcmPack, neffyBody, neffyNozzle, medFlapPivot);
    registerZone(medGroup, "thermal_med");
    vestRoot.add(medGroup);

    // Raycasting for single-click inspect & double-click open/explode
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
      if (zoneId && onSelectZoneRef.current) {
        onSelectZoneRef.current(zoneId);
      }
    };

    const handleDblClick = (e) => {
      const zoneId = hitZone(e);
      setIsOpen((prev) => !prev);
      if (zoneId && onSelectZoneRef.current) {
        onSelectZoneRef.current(zoneId);
      }
    };

    renderer.domElement.addEventListener("click", handleClick);
    renderer.domElement.addEventListener("dblclick", handleDblClick);

    // Resize observer
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    // Animation Loop
    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const openFactor = isOpenRef.current ? 1 : 0;
      const isCovert = modeRef.current === "covert";

      // Smoothly animate vest open/exploded state
      const targetCoverAngle = isOpenRef.current ? 1.15 : isCovert ? 0.0 : 0.65;
      leftCoverPivot.rotation.y += (-targetCoverAngle - leftCoverPivot.rotation.y) * 0.1;
      rightCoverPivot.rotation.y += (targetCoverAngle - rightCoverPivot.rotation.y) * 0.1;

      // Hinge ECG chest housing forward to show inner metallic dry-contact pads
      const targetEcgRot = openFactor * -1.15;
      chestEcgGroup.rotation.x += (targetEcgRot - chestEcgGroup.rotation.x) * 0.1;
      chestEcgGroup.position.z += (0.39 + openFactor * 0.18 - chestEcgGroup.position.z) * 0.1;

      // Slide lateral Forward Osmosis pouches outward
      foRightGroup.position.x += (0.69 + openFactor * 0.34 - foRightGroup.position.x) * 0.1;
      foLeftGroup.position.x += (-0.69 - openFactor * 0.34 - foLeftGroup.position.x) * 0.1;

      // Hinge thermal medical pocket flap open
      medFlapPivot.rotation.x += (openFactor * 1.65 - medFlapPivot.rotation.x) * 0.1;

      // Gentle idle float
      vestRoot.position.y = Math.sin(t * 1.4) * 0.025;

      // Strobe pulse: bright 60/min white in overt mode, subtle deep-IR crimson in covert mode
      if (isCovert) {
        strobeMat.color.setHex(0x991b1b);
        strobeMat.emissive.setHex(0xef4444);
        strobeMat.emissiveIntensity = 0.4 + 0.5 * Math.max(0, Math.sin(t * 3.0));
        beaconLed.material.emissive.setHex(0x3b82f6);
      } else {
        const flash = Math.sin(t * Math.PI * 2) > 0.7 ? 3.2 : 0.2;
        strobeMat.color.setHex(0xffffff);
        strobeMat.emissive.setHex(0xffffff);
        strobeMat.emissiveIntensity = flash;
        beaconLed.material.emissive.setHex(0x22c55e);
      }

      // Smooth camera preset tween
      if (presetTargetRef.current) {
        const { pos, target } = presetTargetRef.current;
        camera.position.lerp(pos, 0.1);
        controls.target.lerp(target, 0.1);
        if (camera.position.distanceTo(pos) < 0.03) {
          presetTargetRef.current = null;
        }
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
      renderer.dispose();
    };
  }, []);

  const applyPreset = (key) => {
    setActivePreset(key);
    const p = CAMERA_PRESETS[key];
    presetTargetRef.current = {
      pos: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
    };
  };

  const activeSpot = hotspots.find((h) => h.id === selectedZone) || hotspots[0];

  return (
    <div className="grid lg:grid-cols-12 gap-5 items-stretch">
      <div className="lg:col-span-8 relative rounded-2xl border border-slate-800 bg-slate-900/70 overflow-hidden shadow-2xl">
        {/* Top Overlay Controls */}
        <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-slate-950/85 backdrop-blur px-3 py-1.5 border border-slate-700/80 text-xs">
            <span className="inline-block w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
            <span className="font-medium text-slate-200">Interactive 3D Vest</span>
            <span className="text-slate-400 hidden sm:inline">• Drag to Rotate • Scroll to Zoom • Double-Click to Open</span>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              onClick={() => onModeChange(mode === "overt" ? "covert" : "overt")}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border transition ${
                mode === "covert"
                  ? "bg-emerald-950/90 border-emerald-500/60 text-emerald-300"
                  : "bg-orange-600/90 border-orange-400/60 text-white"
              }`}
            >
              {mode === "covert" ? <Shield className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5" />}
              {mode === "covert" ? "Military Covert CSAR" : "Civil Overt SOLAS"}
            </button>

            <button
              onClick={() => setIsOpen((v) => !v)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border transition ${
                isOpen
                  ? "bg-sky-500 border-sky-300 text-slate-950"
                  : "bg-slate-900/90 border-slate-700 text-slate-200 hover:border-sky-400"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              {isOpen ? "Close / Assemble" : "Double-Click / Open Layers"}
            </button>
          </div>
        </div>

        {/* 3D Canvas */}
        <div ref={mountRef} className="w-full h-[460px] sm:h-[540px] cursor-grab active:cursor-grabbing" />

        {/* Bottom Camera Presets */}
        <div className="border-t border-slate-800 bg-slate-950/90 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(CAMERA_PRESETS).map(([key, val]) => (
              <button
                key={key}
                onClick={() => applyPreset(key)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                  activePreset === key
                    ? "bg-sky-500/20 text-sky-300 border border-sky-500/50"
                    : "bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200"
                }`}
              >
                {val.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => {
              setIsOpen(false);
              applyPreset("overview");
            }}
            className="text-xs text-slate-400 hover:text-white flex items-center gap-1 px-2 py-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset View
          </button>
        </div>
      </div>

      {/* Right Zone Inspector */}
      <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
              <Eye className="w-4 h-4" /> Subsystem Inspector
            </span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
              {isOpen ? "OPEN / EXPLODED" : "STOWED"}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-4">
            {hotspots.map((spot) => (
              <button
                key={spot.id}
                onClick={() => onSelectZone(spot.id)}
                className={`px-2.5 py-1 rounded-md text-xs transition ${
                  activeSpot?.id === spot.id
                    ? "bg-orange-500 text-white font-semibold"
                    : "bg-slate-800/90 text-slate-300 hover:bg-slate-800"
                }`}
              >
                {spot.zone.split(" ")[0]} {spot.zone.split(" ")[1] || ""}
              </button>
            ))}
          </div>

          {activeSpot && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-3">
              <div>
                <div className="text-xs font-mono text-orange-400">{activeSpot.zone}</div>
                <h3 className="text-lg font-bold text-white mt-0.5">{activeSpot.title}</h3>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">{activeSpot.summary}</p>
              <ul className="space-y-2 pt-2 border-t border-slate-800/80">
                {activeSpot.specs.map((spec, idx) => (
                  <li key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                    <span className="text-sky-400 mt-0.5">▸</span>
                    <span>{spec}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-slate-800 text-xs text-slate-400 flex items-center justify-between">
          <span>Click any 3D vest module to inspect</span>
          <span className="flex items-center gap-1 text-sky-400">
            <Maximize2 className="w-3.5 h-3.5" /> WebGL Three.js
          </span>
        </div>
      </div>
    </div>
  );
}
