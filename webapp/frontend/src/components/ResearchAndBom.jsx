import React from "react";
import { ArrowUpRight, BookOpen, Box, Cpu, FileDown, Image as ImageIcon } from "lucide-react";

const FILE_TO_VARIANT = {
  "01_all_domain_hybrid_vest.jpg": "hybrid",
  "02_merchant_navy_solas_vest.jpg": "merchant",
  "03_military_naval_csar_vest.jpg": "csar",
};

export default function ResearchAndBom({
  research = [],
  bomTiers = [],
  designs = [],
  isNight = false,
  onInspectIn3D,
}) {
  const cardCls = isNight
    ? "rounded-3xl border border-slate-800/90 bg-slate-900/75 backdrop-blur-xl p-6 shadow-[0_12px_36px_rgba(0,0,0,0.35)] transition-colors"
    : "rounded-3xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)] transition-colors";

  return (
    <div className="space-y-20">
      {/* Clinical Research & Engineering Limitations */}
      <section id="research" className="space-y-5 scroll-mt-24">
        <div className="flex items-end justify-between flex-wrap gap-3">
          <div>
            <span
              className={`text-xs font-mono font-semibold uppercase tracking-wider ${
                isNight ? "text-sky-400" : "text-[#0066CC]"
              }`}
            >
              Maritime Intelligence & R&D
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2.5 mt-0.5">
              <BookOpen className={`w-6 h-6 ${isNight ? "text-sky-400" : "text-[#0066CC]"}`} /> Research Findings,
              Limits & Breakthroughs
            </h2>
          </div>
          <a
            href="/api/presentation"
            className={`px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-2 shadow-sm transition ${
              isNight
                ? "bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-100"
                : "bg-white hover:bg-slate-50 border-slate-200 text-[#1D1D1F]"
            }`}
          >
            <FileDown className="w-4 h-4 text-orange-500" /> Download 18-Slide PPTX
          </a>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          {research.map((pillar) => (
            <div key={pillar.id} className={`${cardCls} space-y-3`}>
              <h3
                className={`text-base font-bold border-b pb-2.5 ${
                  isNight ? "border-slate-800 text-slate-100" : "border-slate-100 text-[#1D1D1F]"
                }`}
              >
                {pillar.title}
              </h3>
              <ul className={`space-y-2.5 text-xs leading-relaxed ${isNight ? "text-slate-300" : "text-slate-600"}`}>
                {pillar.points.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-orange-500 font-bold mt-0.5">•</span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Hardware Architecture & BOM Tiers */}
      <section id="bom" className="space-y-5 scroll-mt-24">
        <div>
          <span
            className={`text-xs font-mono font-semibold uppercase tracking-wider ${
              isNight ? "text-emerald-400" : "text-emerald-700"
            }`}
          >
            Cost-Engineered Production Matrix
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2.5 mt-0.5">
            <Cpu className={`w-6 h-6 ${isNight ? "text-emerald-400" : "text-emerald-700"}`} /> Hardware Architecture &
            BOM Tiers
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {bomTiers.map((t, idx) => (
            <div key={idx} className={`${cardCls} flex flex-col justify-between space-y-4`}>
              <div>
                <div
                  className={`inline-block text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full border ${
                    isNight
                      ? "bg-orange-500/15 text-orange-300 border-orange-500/30"
                      : "bg-orange-50 text-orange-700 border-orange-200"
                  }`}
                >
                  {t.cost}
                </div>
                <h3 className="text-lg font-bold mt-2">{t.tier}</h3>
                <p
                  className={`text-xs font-mono mt-3 p-3 rounded-2xl border leading-relaxed ${
                    isNight
                      ? "bg-slate-950/80 border-slate-800 text-sky-400"
                      : "bg-slate-50 border-slate-200 text-[#0066CC]"
                  }`}
                >
                  {t.stack}
                </p>
              </div>
              <p className={`text-xs leading-relaxed ${isNight ? "text-slate-300" : "text-slate-600"}`}>{t.notes}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Studio Concept Renders Gallery (Linked directly back into the 3D Stage!) */}
      <section id="gallery" className="space-y-5 scroll-mt-24">
        <div>
          <span className="text-xs font-mono font-semibold text-orange-500 uppercase tracking-wider">
            Studio Product Renders
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2.5 mt-0.5">
            <ImageIcon className="w-6 h-6 text-orange-500" /> Survival Vest & Electronics Concept Lineup
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {designs.map((d) => {
            const linkedVariant = FILE_TO_VARIANT[d.file];
            return (
              <div
                key={d.file}
                className={`rounded-3xl border overflow-hidden group transition ${
                  isNight
                    ? "border-slate-800 bg-slate-900/75 shadow-[0_12px_36px_rgba(0,0,0,0.35)] hover:border-sky-500/40"
                    : "border-slate-200/90 bg-white/85 shadow-[0_8px_30px_rgba(15,23,42,0.04)] hover:shadow-[0_14px_40px_rgba(15,23,42,0.09)]"
                }`}
              >
                <div className={`relative aspect-[4/3] overflow-hidden ${isNight ? "bg-slate-950" : "bg-[#F4F6F9]"}`}>
                  <img
                    src={`/designs/${d.file}`}
                    alt={d.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  />
                  {linkedVariant && onInspectIn3D && (
                    <button
                      onClick={() => onInspectIn3D(linkedVariant)}
                      className="absolute bottom-3 right-3 px-3 py-1.5 rounded-full bg-[#1D1D1F]/90 hover:bg-[#0066CC] text-white text-[11px] font-semibold backdrop-blur-md flex items-center gap-1 shadow-lg transition"
                    >
                      <Box className="w-3 h-3" /> Open in 360° 3D <ArrowUpRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <div className={`p-4 border-t ${isNight ? "border-slate-800" : "border-slate-100"}`}>
                  <div className="text-sm font-bold">{d.title}</div>
                  <div className={`text-[11px] font-mono mt-0.5 ${isNight ? "text-slate-400" : "text-slate-500"}`}>
                    {d.file}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
