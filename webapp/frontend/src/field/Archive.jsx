import React, { useRef, useState } from "react";

const plates = {
  "01": ["Hybrid vest", "Three-quarter view", "hero"],
  "02": ["Merchant vest", "Exterior concept", "merchant"],
  "03": ["CSAR vest", "Exterior concept", "csar"],
  "04": ["Subsystems", "Technical illustration", "cutaway", "cutaway"],
  "05": ["Relay topology", "Shipboard network", null, "cutaway"],
  "06": ["Electronics module", "Housing cutaway", "electronics", "cutaway"],
  "07": ["Rear harness", "Hybrid rear view", "rear"],
  "08": ["Hydration system", "Hybrid side view", "side"],
  "09": ["Shell and closure", "Hybrid front view"],
};

export default function Archive({ designs, status }) {
  const [filter, setFilter] = useState("all");
  const [active, setActive] = useState(null);
  const dialog = useRef(null);
  const trigger = useRef(null);
  function open(design, event) {
    trigger.current = event.currentTarget;
    setActive(design);
    dialog.current.showModal();
  }
  return <section id="renders" className="section render-section" aria-labelledby="renders-heading"><div className="wrap">
    <div className="section-head" id="gallery"><div><h2 id="renders-heading">Image archive</h2><p className="muted">Exterior views and subsystem illustrations.</p></div>
      <div className="switcher" role="group" aria-label="Filter renders">{[["all","All"],["exterior","Exterior"],["cutaway","Cutaways"]].map(([key,label]) =>
        <button type="button" key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>)}</div></div>
    {status}
    <div className="gallery-layout" data-filter={filter}>{designs.map(design => {
      const [title, subtitle, thumb, group = "exterior"] = plates[design.file.slice(0, 2)] ?? [design.title, "Project render"];
      if (filter !== "all" && filter !== group) return null;
      return <button className="render-card" type="button" key={design.file} data-group={group} onClick={e => open(design,e)}>
        <img src={thumb ? "/field/" + thumb + ".jpg" : "/designs/" + design.file} alt={design.title} loading="lazy"/>
        <span className="render-text"><span><strong>{title}</strong><small>{subtitle}</small></span><span aria-hidden="true">↗</span></span>
      </button>;
    })}</div>
    <dialog className="dark" ref={dialog} aria-labelledby="render-title" onClose={() => { setActive(null); trigger.current?.focus({ preventScroll:true }); }}
      onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className="dialog-head"><h3 id="render-title">{active?.title}</h3><button className="button button-secondary" onClick={() => dialog.current.close()}>Close</button></div>
      {active && <img src={"/designs/" + active.file} alt={active.title}/>}
    </dialog>
  </div></section>;
}
