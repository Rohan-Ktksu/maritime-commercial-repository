import React, { useRef, useState } from "react";

const scenarios = {
  immersion: {
    title: "Immersion", endpoint: "beacon", action: "Run immersion scenario",
    fields: [
      ["heart_rate_bpm", "Heart rate", "bpm", 0, 240, 1, 58],
      ["spo2_pct", "Blood oxygen", "%", 40, 100, 1, 93],
      ["skin_temp_c", "Skin temperature", "°C", 20, 43, 0.1, 33.4],
    ],
  },
  relay: {
    title: "Shipboard relay", endpoint: "lora", action: "Run link check",
    fields: [
      ["sf", "Spreading factor", "SF", 7, 12, 1, 7],
      ["wave_crest_m", "Wave crest", "m", 0, 15, 0.1, 2],
      ["distance_m", "Link distance", "m", 50, 20000, 50, 1500],
    ],
  },
};

function traceFor(result, immersion) {
  if (!immersion) return [
    ["Radio airtime", result.toa_ms + " ms"],
    ["Wave clearance", result.fresnel_clearance_ok ? "Clear path in model" : "Wave obstruction in model"],
    ["Bridge gateway", result.bridge_relay_log ? "Relay logged" : "No relay logged"],
  ];
  return [
    ["Controller state", result.fsm_state],
    ["Simulated triage", result.triage],
    ["Position source", result.cospas_406?.location_mode ?? "Challenge response decoded"],
  ];
}

function Scenario({ name }) {
  const config = scenarios[name];
  const immersion = name === "immersion";
  const [values, setValues] = useState(() => Object.fromEntries(config.fields.map(field => [field[0], field[6]])));
  const [mode, setMode] = useState("overt");
  const [jammed, setJammed] = useState(false);
  const [status, setStatus] = useState("idle");
  const [result, setResult] = useState(null);
  const requestId = useRef(0);
  const invalidate = () => { requestId.current++; setResult(null); setStatus("idle"); };
  async function run(event) {
    event.preventDefault();
    const id = ++requestId.current;
    setResult(null);
    setStatus("loading");
    try {
      const response = await fetch("/api/simulate/" + config.endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(immersion ? { ...values, mode, gnss_jammed: jammed } : values),
      });
      if (!response.ok) throw new Error("Simulation failed");
      const data = await response.json();
      if (id === requestId.current) { setResult(data); setStatus("done"); }
    } catch {
      if (id === requestId.current) setStatus("error");
    }
  }
  return <div className="console-grid">
    <form className="scenario-form" onSubmit={run} onChange={invalidate}>
      <h3>{immersion ? "Scenario inputs" : "Link parameters"}</h3>
      {config.fields.map(([key, label, unit, min, max, step]) => <div className="control" key={key}>
        <div className="control-title"><label htmlFor={key}>{label}</label>
          <output htmlFor={key}>{unit === "SF" ? "SF" + values[key] : values[key].toLocaleString() + (unit === "%" ? "%" : " " + unit)}</output></div>
        <input type="range" id={key} min={min} max={max} step={step} value={values[key]}
          onChange={e => setValues({ ...values, [key]: e.target.valueAsNumber })}/>
      </div>)}
      {immersion && <>
        <label className="control">Beacon mode<select value={mode} onChange={e => setMode(e.target.value)}>
          <option value="overt">Civil rescue</option><option value="covert">CSAR</option></select></label>
        <label className="check-label"><input type="checkbox" checked={jammed} onChange={e => setJammed(e.target.checked)}/>Simulate unavailable satellite position</label>
      </>}
      <button type="submit" className="button" disabled={status === "loading"}>{status === "loading" ? "Running…" : config.action}</button>
    </form>
    <section className="results-pane" aria-label="Simulation results" aria-live="polite" aria-busy={status === "loading"}>
      <div className="results-top"><h3>{immersion ? "Rescue sequence" : "Relay sequence"}</h3></div>
      {result ? <>
        <ol className="trace">{traceFor(result, immersion).map(([title, value]) => <li key={title}>{title}<span>{value}</span></li>)}</ol>
        <details className="result-data"><summary>Full simulation response</summary><pre>{JSON.stringify(result, null, 2)}</pre></details>
      </> : <p className="results-summary">{status === "error" ? "The simulation could not finish. Run it again to retry." :
        status === "loading" ? "Waiting for the simulation engine…" : "Choose inputs and run the scenario to see the sequence."}</p>}
    </section>
  </div>;
}

export default function Simulator() {
  const [name, setName] = useState("immersion");
  return <section id="simulator" className="section lab dark" aria-labelledby="sim-heading"><div className="wrap">
    <div className="lab-banner"><div className="lab-intro"><h2 id="sim-heading">Rescue simulator</h2>
      <p className="muted">Set conditions for an immersion or shipboard relay, then follow the simulated response.</p></div>
      <img className="scenario-image" src="/field/scenario.jpg" loading="lazy" alt="Illustration of a civilian rescue vessel at sea"/></div>
    <div className="console"><div className="console-bar"><div className="switcher" role="group" aria-label="Simulator scenario">
      {Object.entries(scenarios).map(([key, item]) => <button type="button" key={key} aria-pressed={name === key} onClick={() => setName(key)}>{item.title}</button>)}
    </div><span className="label">Firmware simulation</span></div>
    {Object.keys(scenarios).map(key => <div key={key} hidden={key !== name}><Scenario name={key}/></div>)}</div>
  </div></section>;
}
