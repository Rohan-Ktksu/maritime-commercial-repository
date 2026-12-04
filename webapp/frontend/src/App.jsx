import React, { useEffect, useState } from "react";
import { Anchor, ArrowUpRight, Layers, Moon, Sun } from "lucide-react";
import SurvivalVest3D from "./components/SurvivalVest3D.jsx";
import SignalSimulator from "./components/SignalSimulator.jsx";
import ResearchAndBom from "./components/ResearchAndBom.jsx";

export default function App() {
  const [overview, setOverview] = useState(null);
  const [mode, setMode] = useState("overt");
  const [selectedZone, setSelectedZone] = useState("shell_buoyancy");
  const [isNight, setIsNight] = useState(false);
  const [externalVariantRequest, setExternalVariantRequest] = useState(null);

  useEffect(() => {
    fetch("/api/overview")
      .then((r) => r.json())
      .then((data) => setOverview(data))
      .catch(() => setOverview(null));
  }, []);

  const handleInspectIn3D = (variantId) => {
    setExternalVariantRequest({ id: variantId, ts: Date.now() });
    const stageEl = document.getElementById("vest-3d");
    if (stageEl) {
      stageEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div
      className={`min-h-screen transition-colors duration-700 ${
        isNight ? "studio-bg-night text-slate-100" : "studio-bg-day text-[#1D1D1F]"
      }`}
    >
      {/* Ultra-Minimal Translucent Floating Top Navbar */}
      <header
        className={`fixed top-0 inset-x-0 z-50 border-b backdrop-blur-md transition-colors duration-700 ${
          isNight ? "border-slate-800/40 bg-[#050a14]/45" : "border-slate-200/40 bg-white/45"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <a href="#vest-3d" className="flex items-center gap-3 shrink-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-sm shrink-0 transition-colors ${
                isNight ? "bg-sky-500 text-slate-950" : "bg-[#1D1D1F] text-white"
              }`}
            >
              <Anchor className="w-4 h-4" />
            </div>
            <div className="whitespace-nowrap">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight">MARITIME SURVIVAL LAB</span>
                <span
                  className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border ${
                    isNight
                      ? "bg-sky-500/15 text-sky-300 border-sky-400/30"
                      : "bg-sky-50 text-[#0066CC] border-sky-200"
                  }`}
                >
                  V8.0
                </span>
              </div>
              <div className={`text-[11px] font-mono ${isNight ? "text-slate-400" : "text-slate-500"}`}>
                Cinematic 360° 3D Studio & Telemetry
              </div>
            </div>
          </a>

          <nav
            className={`hidden lg:flex items-center gap-1 rounded-full p-1 border text-xs font-medium whitespace-nowrap transition-colors ${
              isNight
                ? "bg-slate-900/80 border-slate-800 text-slate-300"
                : "bg-slate-100/80 border-slate-200/70 text-slate-600"
            }`}
          >
            {[
              { href: "#vest-3d", label: "3D Story" },
              { href: "#simulator", label: "Signal Engine" },
              { href: "#research", label: "Clinical Research" },
              { href: "#bom", label: "Hardware BOM" },
              { href: "#gallery", label: "Renders" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`px-3.5 py-1.5 rounded-full transition ${
                  isNight ? "hover:bg-slate-800 hover:text-white" : "hover:bg-white hover:text-[#1D1D1F]"
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setIsNight((v) => !v)}
              className={`text-xs font-semibold px-3 py-2 rounded-full border flex items-center gap-1.5 transition ${
                isNight
                  ? "bg-slate-900/90 border-sky-500/40 text-sky-300 hover:bg-slate-800"
                  : "bg-white/90 border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
              title="Toggle Day Studio / Night Ops Theme"
            >
              {isNight ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isNight ? "Day Studio" : "Night Ops"}</span>
            </button>

            <a
              href={overview?.repository || "https://github.com/Rohan-Ktksu/maritime-commercial-repository"}
              target="_blank"
              rel="noreferrer"
              className={`text-xs font-semibold px-4 py-2 rounded-full flex items-center gap-1.5 shadow-sm transition ${
                isNight ? "bg-white text-[#1D1D1F] hover:bg-slate-100" : "bg-[#1D1D1F] hover:bg-black text-white"
              }`}
            >
              GitHub Repo <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </header>

      {/* Full-Bleed Borderless 3D Scrollytelling Showcase */}
      <main>
        <SurvivalVest3D
          hotspots={overview?.vest_hotspots || []}
          mode={mode}
          onModeChange={setMode}
          selectedZone={selectedZone}
          onSelectZone={setSelectedZone}
          isNight={isNight}
          onNightChange={setIsNight}
          externalVariantRequest={externalVariantRequest}
        />

        {/* Engineering & Clinical Sections seamlessly themed Day <-> Night */}
        <div
          className={`relative z-30 border-t transition-colors duration-700 ${
            isNight ? "border-slate-800/80 bg-[#060b15]/60" : "border-slate-200/70 bg-white/45"
          } backdrop-blur-sm`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 space-y-20">
            {/* Live Python Telemetry & Protocol Engine */}
            <section id="simulator" className="space-y-5 scroll-mt-24">
              <div className="flex items-end justify-between flex-wrap gap-2">
                <div>
                  <span
                    className={`text-xs font-mono font-semibold uppercase tracking-wider ${
                      isNight ? "text-sky-400" : "text-[#0066CC]"
                    }`}
                  >
                    Live FastAPI Python Engine
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
                    Real-Time Clinical Triage & Maritime Protocol Simulator
                  </h2>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-mono px-3 py-1 rounded-full border ${
                    isNight
                      ? "bg-slate-900/80 border-slate-700 text-slate-300"
                      : "bg-white/90 border-slate-200 text-slate-500"
                  }`}
                >
                  <Layers className={`w-3.5 h-3.5 ${isNight ? "text-sky-400" : "text-[#0066CC]"}`} /> Synced to Firmware
                  Modules
                </span>
              </div>
              <SignalSimulator mode={mode} isNight={isNight} />
            </section>

            {/* Clinical Research, BOM Tiers & Concept Gallery */}
            <ResearchAndBom
              research={overview?.research_pillars || []}
              bomTiers={overview?.bom_tiers || []}
              designs={overview?.designs || []}
              isNight={isNight}
              onInspectIn3D={handleInspectIn3D}
            />
          </div>
        </div>
      </main>

      <footer
        className={`border-t py-8 transition-colors duration-700 ${
          isNight ? "border-slate-800/80 bg-[#04070e] text-slate-400" : "border-slate-200 bg-white/80 text-slate-500"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <span className={`font-semibold ${isNight ? "text-slate-100" : "text-[#1D1D1F]"}`}>
            All-Domain Maritime Survival Jacket — Version 8.0 Cinematic 360° 3D Experience
          </span>
          <span className="font-mono">Archived: v1.0–v7.0 • FastAPI + React + Scroll-Scrubbed Three.js PBR</span>
        </div>
      </footer>
    </div>
  );
}
