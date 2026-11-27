import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  Cpu,
  Eye,
  Layers,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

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
];

const EXPLODED_SHEETS = [
  {
    id: "subsystems_2x2",
    label: "2×2 Subsystems Cutaway",
    file: "04_subsystems_cutaway_diagram.jpg",
    hotspots: [
      { id: "chest_ecg", x: 26, y: 27, label: "Comms & Biometric Core" },
      { id: "fo_hydration", x: 74, y: 27, label: "Passive Desalination Module" },
      { id: "flare_siren_strobe", x: 26, y: 75, label: "Visual & Acoustic Rescue Kit" },
      { id: "thermal_med", x: 74, y: 75, label: "Thermal Medical & Shielding" },
    ],
  },
  {
    id: "electronics_pcb",
    label: "IP68 Dual-Band PCB",
    file: "06_wearable_electronics_module_cutaway.jpg",
    hotspots: [
      { id: "collar_beacon", x: 55, y: 45, label: "STM32WL + SX1262 + 406MHz PCB" },
    ],
  },
];

// Maps EVERY zone ID directly to its best angle, zoom, origin, and human label
const ZONE_FOCUS_MAP = {
  collar_beacon: {
    shortLabel: "Collar Beacon",
    angleIdx: 1,
    zoom: 1.95,
    origin: "67% 23%",
    telemetry: "406 MHz (5W) + AIS 972 + ChaCha20",
  },
  flare_siren_strobe: {
    shortLabel: "Flare & Strobe",
    angleIdx: 1,
    zoom: 2.15,
    origin: "58% 19%",
    telemetry: "Dual White/IR Strobe + 110dB Siren + Mk79",
  },
  chest_ecg: {
    shortLabel: "Chest ECG",
    angleIdx: 1,
    zoom: 2.0,
    origin: "44% 35%",
    telemetry: "Dry-Contact Titanium ECG + Sapphire PPG",
  },
  fo_hydration: {
    shortLabel: "FO Hydration",
    angleIdx: 2,
    zoom: 1.85,
    origin: "72% 58%",
    telemetry: "2.0L Passive Forward-Osmosis + Silicone Tube",
  },
  thermal_med: {
    shortLabel: "Thermal Med",
    angleIdx: 1,
    zoom: 2.15,
    origin: "65% 74%",
    telemetry: "Aluminized Aerogel + 18-22°C PCM + neffy",
  },
  shell_buoyancy: {
    shortLabel: "SOLAS 275N",
    angleIdx: 1,
    zoom: 1.55,
    origin: "50% 50%",
    telemetry: "500D Cordura Cover / 275N TPU Bladder",
  },
};

export default function SurvivalVest3D({
  hotspots = [],
  mode = "overt",
  onModeChange,
  selectedZone = "shell_buoyancy",
  onSelectZone,
}) {
  const [studioMode, setStudioMode] = useState("garment"); // "garment" | "exploded"
  const [variantId, setVariantId] = useState("hybrid");
  const [angleIdx, setAngleIdx] = useState(1); // Default: 45° Cutaway Open
  const [explodedIdx, setExplodedIdx] = useState(0);
  const [zoom, setZoom] = useState(1.0);
  const [origin, setOrigin] = useState("50% 50%");
  const [autoRotate, setAutoRotate] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const dragStartRef = useRef(null);

  useEffect(() => {
    if (!autoRotate || studioMode !== "garment" || variantId !== "hybrid") return;
    const id = setInterval(() => {
      setZoom(1.0);
      setOrigin("50% 50%");
      setAngleIdx((prev) => (prev + 1) % STUDIO_ANGLES.length);
    }, 1800);
    return () => clearInterval(id);
  }, [autoRotate, studioMode, variantId]);

  const activeVariant = VARIANT_MODES.find((v) => v.id === variantId) || VARIANT_MODES[0];
  const currentAngle = STUDIO_ANGLES[angleIdx];
  const currentExploded = EXPLODED_SHEETS[explodedIdx];

  const displayedPhotoFile =
    studioMode === "exploded" ? currentExploded.file : activeVariant.file || currentAngle.file;

  const activePins =
    studioMode === "exploded"
      ? currentExploded.hotspots
      : activeVariant.id === "hybrid"
      ? currentAngle.hotspots
      : [];

  // Unified focus handler used by Hotspot Pins, Right Inspector Tabs, and Bottom Focus Buttons!
  const focusOnZone = (zoneId, { shouldZoom = true } = {}) => {
    if (onSelectZone) onSelectZone(zoneId);
    setAutoRotate(false);
    const cfg = ZONE_FOCUS_MAP[zoneId];
    if (!cfg) return;

    if (studioMode === "exploded") {
      setExplodedIdx(0);
      const pin = EXPLODED_SHEETS[0].hotspots.find((h) => h.id === zoneId);
      if (pin && shouldZoom) {
        setOrigin(`${pin.x}% ${pin.y}%`);
        setZoom(1.85);
      } else {
        setOrigin("50% 50%");
        setZoom(1.0);
      }
      return;
    }

    setVariantId("hybrid");
    if (onModeChange) onModeChange("overt");
    setAngleIdx(cfg.angleIdx);
    if (shouldZoom) {
      setOrigin(cfg.origin);
      setZoom(cfg.zoom);
    } else {
      setOrigin("50% 50%");
      setZoom(1.0);
    }
  };

  const resetStudioView = () => {
    setAutoRotate(false);
    setZoom(1.0);
    setOrigin("50% 50%");
    if (studioMode === "garment") {
      setVariantId("hybrid");
      setAngleIdx(1);
    }
  };

  const handleVariantSelect = (v) => {
    setAutoRotate(false);
    setStudioMode("garment");
    setVariantId(v.id);
    setZoom(1.0);
    setOrigin("50% 50%");
    if (onModeChange) onModeChange(v.modeVal);
  };

  const handlePointerDown = (e) => {
    setAutoRotate(false);
    dragStartRef.current = { x: e.clientX, angleIdx };
  };

  const handlePointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({ rx: -ny * 2.2, ry: nx * 3.0 });

    if (dragStartRef.current && studioMode === "garment" && variantId === "hybrid" && zoom <= 1.05) {
      const dx = e.clientX - dragStartRef.current.x;
      const step = Math.round(dx / 85);
      const nextIdx =
        ((dragStartRef.current.angleIdx + step) % STUDIO_ANGLES.length + STUDIO_ANGLES.length) %
        STUDIO_ANGLES.length;
      if (nextIdx !== angleIdx) setAngleIdx(nextIdx);
    }
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const activeSpot = hotspots.find((h) => h.id === selectedZone) || hotspots[0];
  const activeTelemetry = ZONE_FOCUS_MAP[activeSpot?.id]?.telemetry;

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-8 relative rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-[0_14px_45px_rgba(15,23,42,0.07)]">
        {/* Top Studio Mode & Variant Switcher */}
        <div className="absolute top-3.5 left-3.5 right-3.5 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-white/95 backdrop-blur-md p-1 border border-slate-200/90 shadow-sm text-xs">
            <button
              onClick={() => {
                setStudioMode("garment");
                setZoom(1.0);
                setOrigin("50% 50%");
              }}
              className={`px-3.5 py-1.5 rounded-full font-semibold flex items-center gap-1.5 transition ${
                studioMode === "garment" ? "bg-[#1D1D1F] text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Camera className="w-3.5 h-3.5" /> 360° Studio Garment
            </button>
            <button
              onClick={() => {
                setAutoRotate(false);
                setStudioMode("exploded");
                setZoom(1.0);
                setOrigin("50% 50%");
              }}
              className={`px-3.5 py-1.5 rounded-full font-semibold flex items-center gap-1.5 transition ${
                studioMode === "exploded" ? "bg-[#1D1D1F] text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> 2×2 Internals Cutaway
            </button>
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            {studioMode === "garment" ? (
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
              EXPLODED_SHEETS.map((sheet, idx) => (
                <button
                  key={sheet.id}
                  onClick={() => {
                    setExplodedIdx(idx);
                    setZoom(1.0);
                    setOrigin("50% 50%");
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border shadow-sm transition ${
                    explodedIdx === idx
                      ? "bg-[#0066CC] border-[#0066CC] text-white"
                      : "bg-white/95 border-slate-200 text-slate-700 hover:bg-white"
                  }`}
                >
                  {sheet.label}
                </button>
              ))
            )}
          </div>
        </div>

        {/* Photorealistic Studio Stage */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            handlePointerUp();
            setTilt({ rx: 0, ry: 0 });
          }}
          onDoubleClick={() => {
            if (studioMode === "garment" && variantId === "hybrid") {
              setZoom(1.0);
              setOrigin("50% 50%");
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
              alt={studioMode === "exploded" ? currentExploded.label : activeVariant.label}
              draggable={false}
              className="h-full w-auto max-w-full object-contain pt-14 pb-3"
            />

            {/* Interactive Subsystem Pins Directly Over the Photorealistic Hardware */}
            {zoom <= 1.25 &&
              activePins.map((pin, i) => {
                const isSelected = selectedZone === pin.id;
                return (
                  <button
                    key={`${pin.id}-${i}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      focusOnZone(pin.id, { shouldZoom: true });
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

          {/* Live Zoom HUD Pill */}
          {zoom > 1.05 && activeTelemetry && (
            <div className="absolute top-20 left-4 z-20 hidden sm:flex items-center gap-2 rounded-full bg-[#1D1D1F]/90 backdrop-blur px-3.5 py-1.5 text-white text-[11px] font-mono shadow-lg">
              <Cpu className="w-3.5 h-3.5 text-sky-400" />
              <span>{activeTelemetry}</span>
            </div>
          )}

          {/* Bottom-right Optical Zoom + 360 Auto-Orbit */}
          <div className="absolute bottom-3.5 right-3.5 z-20 flex items-center gap-1.5 rounded-full bg-white/95 backdrop-blur px-2.5 py-1 border border-slate-200/90 shadow-sm text-xs">
            {studioMode === "garment" && variantId === "hybrid" && (
              <button
                onClick={() => setAutoRotate((v) => !v)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition ${
                  autoRotate ? "bg-[#0066CC] text-white" : "text-slate-700 hover:bg-slate-100"
                }`}
                title="Auto-Orbit 360°"
              >
                {autoRotate ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                360°
              </button>
            )}
            <button
              onClick={() => {
                const next = Math.max(1.0, Number((zoom - 0.35).toFixed(2)));
                setZoom(next);
                if (next <= 1.0) setOrigin("50% 50%");
              }}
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

          <div className="absolute bottom-3.5 left-3.5 z-20 hidden sm:flex items-center gap-2 rounded-full bg-white/95 backdrop-blur px-3 py-1.5 border border-slate-200/90 shadow-sm text-[11px] text-slate-600">
            <span className="w-2 h-2 rounded-full bg-orange-500" />
            Click any pin or inspector pill to focus • Drag horizontally for 360° • Double-click to zip/cutaway
          </div>
        </div>

        {/* Bottom Angle + Subsystem Macro Controls */}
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
                    setZoom(1.0);
                    setOrigin("50% 50%");
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                    variantId === "hybrid" && angleIdx === idx && zoom <= 1.05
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

      {/* Right Clinical Specification Inspector — Bi-directionally wired to Hero Stage */}
      <div className="lg:col-span-4 rounded-3xl border border-slate-200 bg-white p-6 flex flex-col justify-between shadow-[0_12px_40px_rgba(15,23,42,0.05)]">
        <div>
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#0066CC] flex items-center gap-1.5">
              <Eye className="w-4 h-4" /> Clinical Module Inspector
            </span>
            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700">
              {studioMode === "exploded"
                ? currentExploded.label.toUpperCase()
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
                  onClick={() => focusOnZone(spot.id, { shouldZoom: true })}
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
          <span>All buttons sync live to jacket</span>
          <span className="flex items-center gap-1 text-[#0066CC] font-medium">
            <Maximize2 className="w-3.5 h-3.5" /> Studio V3.1
          </span>
        </div>
      </div>
    </div>
  );
}
