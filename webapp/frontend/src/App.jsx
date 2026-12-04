import React, { useEffect, useState } from "react";
import { Anchor, ArrowUpRight, CheckCircle2, Layers } from "lucide-react";
import SurvivalVest3D from "./components/SurvivalVest3D.jsx";
import SignalSimulator from "./components/SignalSimulator.jsx";
import ResearchAndBom from "./components/ResearchAndBom.jsx";

export default function App() {
  const [overview, setOverview] = useState(null);
  const [mode, setMode] = useState("overt");
  const [selectedZone, setSelectedZone] = useState("collar_beacon");

  useEffect(() => {
    fetch("/api/overview")
      .then((r) => r.json())
      .then((data) => setOverview(data))
      .catch(() => setOverview(null));
  }, []);

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F]">
      {/* Clinical Glassmorphic Sticky Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-[#1D1D1F] flex items-center justify-center shadow-sm shrink-0">
              <Anchor className="w-4 h-4 text-white" />
            </div>
            <div className="whitespace-nowrap">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-[#1D1D1F]">MARITIME SURVIVAL LAB</span>
                <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-[#0066CC] border border-sky-200">
                  V6.0
                </span>
              </div>
              <div className="text-[11px] text-slate-500 font-mono">Ultra-HD 360° 3D .GLB & Clinical Telemetry</div>
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-1 rounded-full bg-slate-100/90 p-1 border border-slate-200/70 text-xs font-medium text-slate-600 whitespace-nowrap">
            <a href="#vest-3d" className="px-3.5 py-1.5 rounded-full hover:bg-white hover:text-[#1D1D1F] transition">
              3D Studio
            </a>
            <a href="#simulator" className="px-3.5 py-1.5 rounded-full hover:bg-white hover:text-[#1D1D1F] transition">
              Signal Engine
            </a>
            <a href="#research" className="px-3.5 py-1.5 rounded-full hover:bg-white hover:text-[#1D1D1F] transition">
              Clinical Research
            </a>
            <a href="#bom" className="px-3.5 py-1.5 rounded-full hover:bg-white hover:text-[#1D1D1F] transition">
              Hardware BOM
            </a>
            <a href="#gallery" className="px-3.5 py-1.5 rounded-full hover:bg-white hover:text-[#1D1D1F] transition">
              Renders
            </a>
          </nav>

          <a
            href={overview?.repository || "https://github.com/Rohan-Ktksu/maritime-commercial-repository"}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-semibold px-4 py-2 rounded-full bg-[#1D1D1F] hover:bg-black text-white flex items-center gap-1.5 shadow-sm transition"
          >
            GitHub Repo <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-16">
        {/* Hero + Photorealistic 3D Studio Stage */}
        <section id="vest-3d" className="space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-slate-200 text-slate-700 text-xs font-medium shadow-sm">
                <span className="w-2 h-2 rounded-full bg-[#0066CC]" />
                VERSION 6.0 • ULTRA-HD 95K-TRIANGLE PBR + NORMAL/AO .GLB • SEA-STATE 1.2M
              </div>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#1D1D1F] leading-[1.1]">
                All-Domain Maritime Survival Jacket
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Ultra-HD full-360° PBR-textured 3D meshes (0.62 m metric scale, woven Cordura normal maps & ambient
                occlusion) reconstructed via Hunyuan3D-2.1 on High-RAM GPU. Orbit around every angle, inspect floating 3D
                subsystem pins, test <span className="font-semibold text-[#1D1D1F]">275N CO2 Inflation + Strobe</span>,
                enable <span className="font-semibold text-[#0066CC]">Sea-State 1.2m Immersion</span> or{" "}
                <span className="font-semibold text-[#1D1D1F]">Night Ops IR</span>, and switch between Hybrid Cutaway,
                Merchant SOLAS, and Military Covert CSAR.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-[11px] font-mono text-slate-600">
              {["COSPAS-SARSAT T.001", "AIS CLASS M", "DRY-CONTACT ECG", "275N SELF-RIGHTING"].map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 shadow-sm"
                >
                  <CheckCircle2 className="w-3 h-3 text-[#0066CC]" /> {tag}
                </span>
              ))}
            </div>
          </div>

          <SurvivalVest3D
            hotspots={overview?.vest_hotspots || []}
            mode={mode}
            onModeChange={setMode}
            selectedZone={selectedZone}
            onSelectZone={setSelectedZone}
          />
        </section>

        {/* Live Python Telemetry & Protocol Engine */}
        <section id="simulator" className="space-y-5">
          <div className="flex items-end justify-between flex-wrap gap-2">
            <div>
              <span className="text-xs font-mono font-semibold text-[#0066CC] uppercase tracking-wider">
                Live FastAPI Python Engine
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1D1D1F] mt-0.5">
                Real-Time Clinical Triage & Maritime Protocol Simulator
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-500 bg-white px-3 py-1 rounded-full border border-slate-200">
              <Layers className="w-3.5 h-3.5 text-[#0066CC]" /> Synced to Firmware Modules
            </span>
          </div>
          <SignalSimulator mode={mode} />
        </section>

        {/* Clinical Research, BOM Tiers & Concept Gallery */}
        <ResearchAndBom
          research={overview?.research_pillars || []}
          bomTiers={overview?.bom_tiers || []}
          designs={overview?.designs || []}
        />
      </main>

      <footer className="border-t border-slate-200 bg-white mt-16 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span className="font-semibold text-[#1D1D1F]">
            All-Domain Maritime Survival Jacket — Version 6.0 Ultra-HD Full-360° PBR .GLB Studio
          </span>
          <span className="font-mono">Archived: v1.0–v5.0 • FastAPI + React + Three.js GLTFLoader</span>
        </div>
      </footer>
    </div>
  );
}
