import React, { useState } from "react";
import { Activity, Cpu, Radio, ShieldAlert, Waves } from "lucide-react";

export default function SignalSimulator({ mode }) {
  const [gnssJammed, setGnssJammed] = useState(false);
  const [heartRate, setHeartRate] = useState(58);
  const [spo2, setSpo2] = useState(93);
  const [skinTemp, setSkinTemp] = useState(33.4);
  const [beaconRes, setBeaconRes] = useState(null);
  const [loadingBeacon, setLoadingBeacon] = useState(false);

  const [sf, setSf] = useState(7);
  const [waveCrest, setWaveCrest] = useState(2.0);
  const [distanceM, setDistanceM] = useState(1500);
  const [loraRes, setLoraRes] = useState(null);
  const [loadingLora, setLoadingLora] = useState(false);

  const runBeaconSim = async () => {
    setLoadingBeacon(true);
    try {
      const resp = await fetch("/api/simulate/beacon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          heart_rate_bpm: Number(heartRate),
          spo2_pct: Number(spo2),
          skin_temp_c: Number(skinTemp),
          gnss_jammed: gnssJammed,
        }),
      });
      setBeaconRes(await resp.json());
    } finally {
      setLoadingBeacon(false);
    }
  };

  const runLoraSim = async () => {
    setLoadingLora(true);
    try {
      const resp = await fetch("/api/simulate/lora", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sf: Number(sf),
          wave_crest_m: Number(waveCrest),
          distance_m: Number(distanceM),
        }),
      });
      setLoraRes(await resp.json());
    } finally {
      setLoadingLora(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      {/* FastAPI Dual-Mode Beacon & Vitals Simulator */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-mono text-orange-400">FASTAPI + PYTHON FIRMWARE</span>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Radio className="w-5 h-5 text-orange-500" />
              Dual-Mode Signal & ECG Triage Simulator
            </h3>
          </div>
          <span className="text-xs px-2.5 py-1 rounded-full bg-slate-800 text-slate-200 font-mono">
            {mode.toUpperCase()}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400">ECG HR (bpm)</span>
            <input
              type="number"
              value={heartRate}
              onChange={(e) => setHeartRate(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">SpO2 (%)</span>
            <input
              type="number"
              value={spo2}
              onChange={(e) => setSpo2(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Skin Temp (°C)</span>
            <input
              type="number"
              step="0.1"
              value={skinTemp}
              onChange={(e) => setSkinTemp(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-white font-mono"
            />
          </label>
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={gnssJammed}
              onChange={(e) => setGnssJammed(e.target.checked)}
              className="accent-orange-500"
            />
            Simulate GNSS Jamming / Spoofing (MEOSAR & Alt-PNT fallback)
          </label>
          <button
            onClick={runBeaconSim}
            disabled={loadingBeacon}
            className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <Activity className="w-4 h-4" />
            {loadingBeacon ? "Running..." : "Simulate Immersion TX"}
          </button>
        </div>

        {beaconRes && (
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 text-xs font-mono space-y-2 overflow-x-auto">
            <div className="flex flex-wrap gap-3 text-emerald-400">
              <span>FSM: {beaconRes.fsm_state}</span>
              <span>•</span>
              <span>TRIAGE: {beaconRes.triage}</span>
            </div>
            {beaconRes.mode === "COVERT_CSAR" ? (
              <div className="text-slate-300 space-y-1">
                <div>Cipher: {beaconRes.cipher}</div>
                <div className="break-all text-sky-300">Ciphertext: {beaconRes.ciphertext_hex}</div>
                <div>
                  Verified Decode: ID={beaconRes.verified_decode.survivor_id} | Jammed={String(beaconRes.verified_decode.gnss_jammed)}
                </div>
              </div>
            ) : (
              <div className="text-slate-300 space-y-1">
                <div>
                  406 MHz C/S T.001: {beaconRes.cospas_406.bits} bits | BCH-1 OK={String(beaconRes.cospas_406.bch1_valid)} | BCH-2 OK={String(beaconRes.cospas_406.bch2_valid)}
                </div>
                <div>Position Mode: {beaconRes.cospas_406.location_mode}</div>
                <div className="break-all text-sky-300">406 Hex: {beaconRes.cospas_406.frame_hex}</div>
                <div>
                  AIS Class M ({beaconRes.ais_class_m.mmsi}): Msg1={beaconRes.ais_class_m.msg1_bits}b | Msg14={beaconRes.ais_class_m.msg14_bits}b | HDLC={beaconRes.ais_class_m.hdlc_stuffed_bits}b
                </div>
                <div>
                  VHF DSC Ch 70: {beaconRes.vhf_dsc_ch70.total_bits} bits @ {beaconRes.vhf_dsc_ch70.baud} bps ({beaconRes.vhf_dsc_ch70.tones_hz.join("/")} Hz)
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* LoRa Shipboard Mesh & Fresnel Simulator */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
        <div>
          <span className="text-xs font-mono text-sky-400">SX1262 / STM32WL + ALT-PNT GATEWAY</span>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Waves className="w-5 h-5 text-sky-400" />
            LoRa Sea-Surface Fresnel & Energy Simulator
          </h3>
        </div>

        <div className="grid grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400">Spreading Factor</span>
            <select
              value={sf}
              onChange={(e) => setSf(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-white font-mono"
            >
              {[7, 8, 9, 10, 11, 12].map((v) => (
                <option key={v} value={v}>
                  SF{v}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Wave Crest (m)</span>
            <input
              type="number"
              step="0.5"
              value={waveCrest}
              onChange={(e) => setWaveCrest(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Range (m)</span>
            <input
              type="number"
              step="250"
              value={distanceM}
              onChange={(e) => setDistanceM(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-white font-mono"
            />
          </label>
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-xs text-slate-400 flex items-center gap-1.5">
            <Cpu className="w-4 h-4 text-sky-400" /> Tests 2-hop steel-hull relay + 60% Fresnel clearance
          </span>
          <button
            onClick={runLoraSim}
            disabled={loadingLora}
            className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <ShieldAlert className="w-4 h-4" />
            {loadingLora ? "Computing..." : "Run LoRa Link Check"}
          </button>
        </div>

        {loraRes && (
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 text-xs font-mono space-y-1.5">
            <div className="flex flex-wrap gap-3">
              <span className="text-sky-300">ToA: {loraRes.toa_ms} ms</span>
              <span className="text-amber-300">Pulse Energy: {loraRes.energy_mas} mAs ({loraRes.vs_sf7_energy_ratio}x SF7)</span>
            </div>
            <div className={loraRes.fresnel_clearance_ok ? "text-emerald-400" : "text-rose-400"}>
              60% Fresnel Wave Clearance: {loraRes.fresnel_clearance_ok ? "PASS" : "BLOCKED BY SWELLS"}
            </div>
            {loraRes.bridge_relay_log && (
              <div className="text-slate-300">
                Bridge Alt-PNT Drop Fix: ({loraRes.bridge_relay_log.drop_lat}, {loraRes.bridge_relay_log.drop_lon}) via {loraRes.bridge_relay_log.hops} hops • Triage={loraRes.bridge_relay_log.triage}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
