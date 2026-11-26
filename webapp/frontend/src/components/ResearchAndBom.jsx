import React from "react";
import { BookOpen, Cpu, FileDown, Image as ImageIcon } from "lucide-react";

export default function ResearchAndBom({ research = [], bomTiers = [], designs = [] }) {
  return (
    <div className="space-y-12">
      {/* Research Pillars */}
      <section id="research" className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <span className="text-xs font-mono text-sky-400 uppercase tracking-wider">Maritime Intelligence & R&D</span>
            <h2 className="text-2xl font-bold text-white flex items-center gap-2 mt-0.5">
              <BookOpen className="w-6 h-6 text-sky-400" /> Research Findings, Limits & Breakthroughs
            </h2>
          </div>
          <a
            href="/api/presentation"
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white flex items-center gap-2 transition"
          >
            <FileDown className="w-4 h-4 text-orange-400" /> Download 18-Slide PPTX
          </a>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {research.map((pillar) => (
            <div key={pillar.id} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
              <h3 className="text-base font-bold text-white border-b border-slate-800 pb-2">{pillar.title}</h3>
              <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                {pillar.points.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-orange-400 mt-0.5">•</span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Hardware BOM */}
      <section id="bom" className="space-y-4">
        <div>
          <span className="text-xs font-mono text-emerald-400 uppercase tracking-wider">Low-Cost Optimization</span>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2 mt-0.5">
            <Cpu className="w-6 h-6 text-emerald-400" /> Hardware Architecture & BOM Tiers
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {bomTiers.map((t, idx) => (
            <div key={idx} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col justify-between space-y-3">
              <div>
                <div className="text-xs font-mono text-orange-400">{t.cost}</div>
                <h3 className="text-lg font-bold text-white mt-0.5">{t.tier}</h3>
                <p className="text-xs font-mono text-sky-300 mt-2 bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                  {t.stack}
                </p>
              </div>
              <p className="text-xs text-slate-400">{t.notes}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Concept Renders Gallery */}
      <section id="gallery" className="space-y-4">
        <div>
          <span className="text-xs font-mono text-orange-400 uppercase tracking-wider">Conceptual Renders</span>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2 mt-0.5">
            <ImageIcon className="w-6 h-6 text-orange-400" /> Survival Vest & Electronics Concept Lineup
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {designs.map((d) => (
            <div key={d.file} className="rounded-2xl border border-slate-800 bg-slate-900/70 overflow-hidden group">
              <div className="aspect-[4/3] bg-slate-950 overflow-hidden">
                <img
                  src={`/designs/${d.file}`}
                  alt={d.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                />
              </div>
              <div className="p-3.5">
                <div className="text-sm font-semibold text-white">{d.title}</div>
                <div className="text-[11px] font-mono text-slate-400 mt-0.5">{d.file}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
