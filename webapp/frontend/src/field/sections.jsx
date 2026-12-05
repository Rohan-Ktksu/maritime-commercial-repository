import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import Simulator from "./Simulator.jsx";
import Archive from "./Archive.jsx";

function ProjectSections() {
  const [overview, setOverview] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const request = new AbortController();
    setFailed(false);
    fetch("/api/overview", { signal: request.signal }).then(response => {
      if (!response.ok) throw new Error("Overview unavailable");
      return response.json();
    }).then(setOverview).catch(() => { if (!request.signal.aborted) setFailed(true); });
    return () => request.abort();
  }, [attempt]);
  const status = overview ? null : <p role="status">{failed ? <>Project data could not load. <button className="text-link" onClick={() => setAttempt(n => n + 1)}>Retry</button></> : "Loading project data…"}</p>;
  return <>
    <Simulator/>
    <section id="research" className="section" aria-labelledby="research-heading"><div className="wrap">
      <div className="section-head"><h2 id="research-heading">Research &amp; hardware</h2><p className="muted measure">Project research notes and proposed hardware configurations for the vest concept.</p></div>
      {status}<div className="research-grid"><div className="research-list">
        {overview?.research_pillars.map((entry, index) => <details className="study" name="research-topics" key={entry.id} open={index === 0}>
          <summary>{entry.title}</summary>{entry.points.map(point => <p key={point}>{point}</p>)}</details>)}
      </div><aside className="engineering" id="bom"><h3>Hardware BOM</h3><p className="small">Configuration estimates from the project bill of materials.</p>
        <dl>{overview?.bom_tiers.map(tier => <React.Fragment key={tier.tier}><dt>{tier.tier}</dt><dd>{tier.cost} · {tier.stack}</dd></React.Fragment>)}</dl>
        <div className="links"><a className="button button-secondary" href="/docs-files/HARDWARE_BOM.md">View hardware BOM ↗</a>
          <a className="small" href="/api/presentation">Download project deck</a></div>
      </aside></div>
    </div></section>
    <Archive designs={overview?.designs ?? []} status={status}/>
  </>;
}

createRoot(document.getElementById("project-sections")).render(<ProjectSections/>);
