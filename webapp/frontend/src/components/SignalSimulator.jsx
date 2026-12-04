import React, { useState } from "react";
import { Activity, Cpu, Radio, ShieldAlert, Waves } from "lucide-react";

export default function SignalSimulator({ mode, isNight = false }) {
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

  const cardCls = isNight
    ? "rounded-3xl border border-slate-800/90 bg-slate-900/75 backdrop-blur-xl p-6 space-y-5 shadow-[0_12px_36px_rgba(0,0,0,0.35)]"
    : "rounded-3xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 space-y-5 shadow-[0_8px_30px_rgba(15,23,42,0.05)]";

  const inputCls = isNight
    ? "w-full rounded-xl bg-slate-950/90 border border-slate-700 px-3 py-2 text-slate-100 font-mono focus:outline-none focus:border-sky-400"
    : "w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-[#1D1D1F] font-mono focus:outline-none focus:border-[#0066CC]";

  const outputCls = isNight
    ? "rounded-2xl bg-slate-950/80 border border-slate-800 p-4 text-xs font-mono space-y-2 overflow-x-auto text-slate-300"
    : "rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs font-mono space-y-2 overflow-x-auto text-slate-700";

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      {/* Dual-Mode Signal & ECG Triage Card */}
      <div className={cardCls}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-mono font-semibold text-orange-500 uppercase tracking-wider">
              FastAPI + Python Firmware
            </span>
            <h3 className="text-lg font-bold flex items-center gap-2 mt-0.5">
              <Radio className="w-5 h-5 text-orange-500" />
              Dual-Mode Signal & ECG Triage Simulator
            </h3>
          </div>
          <span
            className={`text-[11px] px-3 py-1 rounded-full border font-mono font-semibold ${
              isNight
                ? "bg-slate-800 border-slate-700 text-sky-300"
                : "bg-slate-100 border-slate-200 text-slate-700"
            }`}
          >
            {mode.toUpperCase()}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3 text-xs">
          <label className="space-y-1.5">
            <span className={isNight ? "text-slate-400 font-medium" : "text-slate-500 font-medium"}>ECG HR (bpm)</span>
            <input type="number" value={heartRate} onChange={(e) => setHeartRate(e.target.value)} className={inputCls} />
          </label>
          <label className="space-y-1.5">
            <span className={isNight ? "text-slate-400 font-medium" : "text-slate-500 font-medium"}>SpO2 (%)</span>
            <input type="number" value={spo2} onChange={(e) => setSpo2(e.target.value)} className={inputCls} />
          </label>
          <label className="space-y-1.5">
            <span className={isNight ? "text-slate-400 font-medium" : "text-slate-500 font-medium"}>Skin Temp (°C)</span>
            <input
              type="number"
              step="0.1"
              value={skinTemp}
              onChange={(e) => setSkinTemp(e.target.value)}
              className={inputCls}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label
            className={`flex items-center gap-2 text-xs cursor-pointer select-none ${
              isNight ? "text-slate-300" : "text-slate-600"
            }`}
          >
            <input
              type="checkbox"
              checked={gnssJammed}
              onChange={(e) => setGnssJammed(e.target.checked)}
              className="w-4 h-4 accent-[#0066CC] rounded"
            />
            Simulate GNSS Jamming / Spoofing (MEOSAR & Alt-PNT)
          </label>
          <button
            onClick={runBeaconSim}
            disabled={loadingBeacon}
            className={`px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 shadow-sm transition ${
              isNight ? "bg-white text-[#1D1D1F] hover:bg-slate-200" : "bg-[#1D1D1F] hover:bg-black text-white"
            }`}
          >
            <Activity className="w-4 h-4 text-orange-500" />
            {loadingBeacon ? "Running..." : "Simulate Immersion TX"}
          </button>
        </div>

        {beaconRes && (
          <div className={outputCls}>
            <div className="flex flex-wrap items-center gap-2 font-semibold">
              <span
                className={`px-2 py-0.5 rounded ${
                  isNight ? "bg-emerald-500/20 text-emerald-300" : "bg-emerald-100 text-emerald-800"
                }`}
              >
                FSM: {beaconRes.fsm_state}
              </span>
              <span
                className={`px-2 py-0.5 rounded ${
                  isNight ? "bg-sky-500/20 text-sky-300" : "bg-sky-100 text-[#0066CC]"
                }`}
              >
                TRIAGE: {beaconRes.triage}
              </span>
            </div>
            {beaconRes.mode === "COVERT_CSAR" ? (
              <div className="space-y-1">
                <div>Cipher: {beaconRes.cipher}</div>
                <div className={`break-all ${isNight ? "text-sky-400" : "text-[#0066CC]"}`}>
                  Ciphertext: {beaconRes.ciphertext_hex}
                </div>
                <div>
                  Verified Decode: ID={beaconRes.verified_decode.survivor_id} | Jammed=
                  {String(beaconRes.verified_decode.gnss_jammed)}
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                <div>
                  406 MHz C/S T.001: {beaconRes.cospas_406.bits} bits | BCH-1 OK=
                  {String(beaconRes.cospas_406.bch1_valid)} | BCH-2 OK={String(beaconRes.cospas_406.bch2_valid)}
                </div>
                <div>Position Mode: {beaconRes.cospas_406.location_mode}</div>
                <div className={`break-all ${isNight ? "text-sky-400" : "text-[#0066CC]"}`}>
                  406 Hex: {beaconRes.cospas_406.frame_hex}
                </div>
                <div>
                  AIS Class M ({beaconRes.ais_class_m.mmsi}): Msg1={beaconRes.ais_class_m.msg1_bits}b | Msg14=
                  {beaconRes.ais_class_m.msg14_bits}b | HDLC={beaconRes.ais_class_m.hdlc_stuffed_bits}b
                </div>
                <div>
                  VHF DSC Ch 70: {beaconRes.vhf_dsc_ch70.total_bits} bits @ {beaconRes.vhf_dsc_ch70.baud} bps (
                  {beaconRes.vhf_dsc_ch70.tones_hz.join("/")} Hz)
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* LoRa Shipboard Mesh & Fresnel Simulator Card */}
      <div className={cardCls}>
        <div>
          <span
            className={`text-[11px] font-mono font-semibold uppercase tracking-wider ${
              isNight ? "text-sky-400" : "text-[#0066CC]"
            }`}
          >
            SX1262 / STM32WL + Alt-PNT Gateway
          </span>
          <h3 className="text-lg font-bold flex items-center gap-2 mt-0.5">
            <Waves className={`w-5 h-5 ${isNight ? "text-sky-400" : "text-[#0066CC]"}`} />
            LoRa Sea-Surface Fresnel & Energy Simulator
          </h3>
        </div>

        <div className="grid grid-cols-3 gap-3 text-xs">
          <label className="space-y-1.5">
            <span className={isNight ? "text-slate-400 font-medium" : "text-slate-500 font-medium"}>
              Spreading Factor
            </span>
            <select value={sf} onChange={(e) => setSf(e.target.value)} className={inputCls}>
              {[7, 8, 9, 10, 11, 12].map((v) => (
                <option key={v} value={v}>
                  SF{v}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className={isNight ? "text-slate-400 font-medium" : "text-slate-500 font-medium"}>Wave Crest (m)</span>
            <input
              type="number"
              step="0.5"
              value={waveCrest}
              onChange={(e) => setWaveCrest(e.target.value)}
              className={inputCls}
            />
          </label>
          <label className="space-y-1.5">
            <span className={isNight ? "text-slate-400 font-medium" : "text-slate-500 font-medium"}>Range (m)</span>
            <input
              type="number"
              step="250"
              value={distanceM}
              onChange={(e) => setDistanceM(e.target.value)}
              className={inputCls}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className={`text-xs flex items-center gap-1.5 ${isNight ? "text-slate-400" : "text-slate-500"}`}>
            <Cpu className={`w-4 h-4 ${isNight ? "text-sky-400" : "text-[#0066CC]"}`} /> Tests 2-hop steel-hull relay +
            60% Fresnel zone
          </span>
          <button
            onClick={runLoraSim}
            disabled={loadingLora}
            className="px-4 py-2 rounded-full bg-[#0066CC] hover:bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
          >
            <ShieldAlert className="w-4 h-4" />
            {loadingLora ? "Computing..." : "Run LoRa Link Check"}
          </button>
        </div>

        {loraRes && (
          <div className={outputCls}>
            <div className="flex flex-wrap gap-2">
              <span
                className={`px-2 py-0.5 rounded font-semibold ${
                  isNight ? "bg-sky-500/20 text-sky-300" : "bg-sky-100 text-[#0066CC]"
                }`}
              >
                ToA: {loraRes.toa_ms} ms
              </span>
              <span
                className={`px-2 py-0.5 rounded font-semibold ${
                  isNight ? "bg-amber-500/20 text-amber-300" : "bg-amber-100 text-amber-800"
                }`}
              >
                Pulse Energy: {loraRes.energy_mas} mAs ({loraRes.vs_sf7_energy_ratio}x SF7)
              </span>
            </div>
            <div
              className={`font-semibold pt-1 ${
                loraRes.fresnel_clearance_ok
                  ? isNight
                    ? "text-emerald-400"
                    : "text-emerald-700"
                  : "text-rose-500"
              }`}
            >
              60% Fresnel Wave Clearance: {loraRes.fresnel_clearance_ok ? "PASS" : "BLOCKED BY SWELLS"}
            </div>
            {loraRes.bridge_relay_log && (
              <div>
                Bridge Alt-PNT Drop Fix: ({loraRes.bridge_relay_log.drop_lat}, {loraRes.bridge_relay_log.drop_lon}) via{" "}
                {loraRes.bridge_relay_log.hops} hops • Triage={loraRes.bridge_relay_log.triage}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
