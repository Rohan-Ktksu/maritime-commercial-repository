import React, { useEffect, useState } from "react";
import { Anchor, ExternalLink } from "lucide-react";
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
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-orange-600 flex items-center justify-center">
              <Anchor className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="text-sm font-bold text-white leading-none">MARITIME SURVIVAL LAB</div>
              <div className="text-[11px] text-slate-400 font-mono">React 3D + FastAPI Research Portal</div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-300">
            <a href="#vest-3d" className="hover:text-white">3D Vest</a>
            <a href="#simulator" className="hover:text-white">Signal Simulator</a>
            <a href="#research" className="hover:text-white">Research</a>
            <a href="#bom" className="hover:text-white">Hardware BOM</a>
            <a href="#gallery" className="hover:text-white">Renders</a>
          </nav>

          <a
            href={overview?.repository || "https://github.com/Rohan-Ktksu/maritime-commercial-repository"}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center gap-1.5"
          >
            GitHub <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-14">
        {/* Hero + Interactive 3D Survival Vest */}
        <section id="vest-3d" className="space-y-6">
          <div className="max-w-3xl space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 border border-orange-500/30 text-orange-300 text-xs font-medium">
              Indian Navy & Merchant Navy AI • SAR • Dual-Mode Survival Architecture
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              All-Domain Maritime Survival Vest
            </h1>
            <p className="text-sm sm:text-base text-slate-300">
              Drag to orbit 360°, scroll to zoom into subsystems, click any module to inspect specs, and{" "}
              <span className="text-sky-400 font-semibold">double-click the 3D vest</span> to open the tactical cover,
              chest ECG housing, lateral Forward-Osmosis hydration pouches, and thermal medical pocket.
            </p>
          </div>

          <SurvivalVest3D
            hotspots={overview?.vest_hotspots || []}
            mode={mode}
            onModeChange={setMode}
            selectedZone={selectedZone}
            onSelectZone={setSelectedZone}
          />
        </section>

        {/* Live FastAPI Python Backend Simulators */}
        <section id="simulator" className="space-y-4">
          <div>
            <span className="text-xs font-mono text-orange-400 uppercase tracking-wider">Live Python Engine</span>
            <h2 className="text-2xl font-bold text-white mt-0.5">Real-Time Protocol & LoRa Mesh Testing</h2>
          </div>
          <SignalSimulator mode={mode} />
        </section>

        {/* Research, BOM & Concept Gallery */}
        <ResearchAndBom
          research={overview?.research_pillars || []}
          bomTiers={overview?.bom_tiers || []}
          designs={overview?.designs || []}
        />
      </main>
    </div>
  );
}
