import React from "react";
import { BookOpen, Cpu, FileDown, Image as ImageIcon } from "lucide-react";

export default function ResearchAndBom({ research = [], bomTiers = [], designs = [] }) {
  return (
    <div className="space-y-16">
      {/* Clinical Research & Engineering Limitations */}
      <section id="research" className="space-y-5">
        <div className="flex items-end justify-between flex-wrap gap-3">
          <div>
            <span className="text-xs font-mono font-semibold text-[#0066CC] uppercase tracking-wider">
              Maritime Intelligence & R&D
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1D1D1F] flex items-center gap-2.5 mt-0.5">
              <BookOpen className="w-6 h-6 text-[#0066CC]" /> Research Findings, Limits & Breakthroughs
            </h2>
          </div>
          <a
            href="/api/presentation"
            className="px-4 py-2 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-[#1D1D1F] flex items-center gap-2 shadow-sm transition"
          >
            <FileDown className="w-4 h-4 text-orange-600" /> Download 18-Slide PPTX
          </a>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          {research.map((pillar) => (
            <div
              key={pillar.id}
              className="rounded-3xl border border-slate-200 bg-white p-6 space-y-3 shadow-[0_8px_30px_rgba(15,23,42,0.04)]"
            >
              <h3 className="text-base font-bold text-[#1D1D1F] border-b border-slate-100 pb-2.5">{pillar.title}</h3>
              <ul className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
                {pillar.points.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-orange-600 font-bold mt-0.5">•</span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Hardware Architecture & BOM Tiers */}
      <section id="bom" className="space-y-5">
        <div>
          <span className="text-xs font-mono font-semibold text-emerald-700 uppercase tracking-wider">
            Cost-Engineered Production Matrix
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1D1D1F] flex items-center gap-2.5 mt-0.5">
            <Cpu className="w-6 h-6 text-emerald-700" /> Hardware Architecture & BOM Tiers
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {bomTiers.map((t, idx) => (
            <div
              key={idx}
              className="rounded-3xl border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-4 shadow-[0_8px_30px_rgba(15,23,42,0.04)]"
            >
              <div>
                <div className="inline-block text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                  {t.cost}
                </div>
                <h3 className="text-lg font-bold text-[#1D1D1F] mt-2">{t.tier}</h3>
                <p className="text-xs font-mono text-[#0066CC] mt-3 bg-slate-50 p-3 rounded-2xl border border-slate-200 leading-relaxed">
                  {t.stack}
                </p>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{t.notes}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Studio Concept Renders Gallery */}
      <section id="gallery" className="space-y-5">
        <div>
          <span className="text-xs font-mono font-semibold text-orange-600 uppercase tracking-wider">
            Studio Product Renders
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1D1D1F] flex items-center gap-2.5 mt-0.5">
            <ImageIcon className="w-6 h-6 text-orange-600" /> Survival Vest & Electronics Concept Lineup
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {designs.map((d) => (
            <div
              key={d.file}
              className="rounded-3xl border border-slate-200 bg-white overflow-hidden group shadow-[0_8px_30px_rgba(15,23,42,0.04)] hover:shadow-[0_14px_40px_rgba(15,23,42,0.09)] transition"
            >
              <div className="aspect-[4/3] bg-[#F4F6F9] overflow-hidden">
                <img
                  src={`/designs/${d.file}`}
                  alt={d.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                />
              </div>
              <div className="p-4 border-t border-slate-100">
                <div className="text-sm font-bold text-[#1D1D1F]">{d.title}</div>
                <div className="text-[11px] font-mono text-slate-500 mt-0.5">{d.file}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
