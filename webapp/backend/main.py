"""FastAPI backend for the All-Domain Naval & Merchant Survival Vest research portal."""

from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

REPO_ROOT = Path(__file__).resolve().parents[2]
FIRMWARE_DIR = REPO_ROOT / "firmware"
DESIGNS_DIR = REPO_ROOT / "designs"
DOCS_DIR = REPO_ROOT / "docs"
COLAB_DIR = REPO_ROOT / "colab"
PPT_PATH = REPO_ROOT / "presentation" / "All_Domain_Maritime_Survival_Vest_Presentation.pptx"
FRONTEND_DIST = REPO_ROOT / "webapp" / "frontend" / "dist"

if str(FIRMWARE_DIR) not in sys.path:
    sys.path.insert(0, str(FIRMWARE_DIR))

from ais_dsc_encoder import (  # noqa: E402
    build_ais_hdlc_frame,
    build_vhf_dsc_distress_sequence,
    encode_ais_msg1,
    encode_ais_msg14,
)
from lora_ship_relay import (  # noqa: E402
    BridgeRelayGateway,
    LoRaMeshNode,
    calculate_lora_toa,
    encrypt_lora_mesh_payload,
    has_wave_fresnel_clearance,
)
from vest_controller import (  # noqa: E402
    SensorSnapshot,
    VestStateMachine,
    classify_vitals,
    decode_covert_burst,
    encode_cospas_144,
    encode_covert_burst,
    verify_cospas_bch,
)

app = FastAPI(
    title="All-Domain Maritime Survival Vest API",
    version="8.0.0",
    description="Python & FastAPI backend powering live Cospas-Sarsat 406 MHz, AIS Class M, VHF DSC, Covert CSAR, and LoRa Mesh simulations.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def no_cache_html_middleware(request, call_next):
    response = await call_next(request)
    content_type = response.headers.get("content-type", "")
    if request.url.path == "/" or "text/html" in content_type or request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        response.headers["Pragma"] = "no-cache"
    return response


class SimulationRequest(BaseModel):
    mode: Literal["overt", "covert"] = "overt"
    country_code: int = Field(default=419, ge=0, le=1023)
    mmsi: int = Field(default=972123456, ge=972000000, le=972999999)
    lat_deg: float | None = Field(default=15.3991, ge=-90.0, le=90.0)
    lon_deg: float | None = Field(default=73.8120, ge=-180.0, le=180.0)
    saltwater_conductance_us: float = Field(default=1200.0, ge=0.0, le=100000.0)
    immersion_duration_ms: int = Field(default=2000, ge=0, le=600000)
    heart_rate_bpm: int = Field(default=62, ge=0, le=240)
    arrhythmia_detected: bool = False
    spo2_pct: int = Field(default=94, ge=40, le=100)
    skin_temp_c: float = Field(default=34.2, ge=20.0, le=43.0)
    motion_rms_g: float = Field(default=0.12, ge=0.0, le=10.0)
    gnss_jammed: bool = False


class LoRaSimRequest(BaseModel):
    sf: int = Field(default=7, ge=7, le=12)
    bw_hz: int = Field(default=125000)
    payload_bytes: int = Field(default=10, ge=1, le=222)
    distance_m: float = Field(default=1500.0, ge=50.0, le=20000.0)
    freq_mhz: float = Field(default=868.0)
    vest_antenna_m: float = Field(default=0.3, ge=0.1, le=5.0)
    ship_repeater_m: float = Field(default=18.0, ge=1.0, le=60.0)
    wave_crest_m: float = Field(default=2.0, ge=0.0, le=15.0)


@app.get("/api/health")
def health() -> dict:
    return {
        "status": "ok",
        "service": "All-Domain Maritime Survival Vest Backend",
        "modules": ["vest_controller", "ais_dsc_encoder", "lora_ship_relay"],
    }


@app.get("/api/overview")
def overview() -> dict:
    return {
        "project": "All-Domain Naval & Merchant Survival Vest",
        "version": app.version,
        "repository": "https://github.com/Rohan-Ktksu/maritime-commercial-repository",
        "vest_hotspots": [
            {
                "id": "collar_beacon",
                "zone": "Upper Collar & Shoulder",
                "title": "Dual-Mode Beacon & Elevated Antenna",
                "summary": "High-mounted whip antenna stays above wave troughs, toggling between Covert CSAR and Civil Overt SAR.",
                "specs": [
                    "Military Covert: LPI/LPD 455 ms MSK bursts (1,200 bps) + ChaCha20-Poly1305 IFF challenge-response",
                    "Civil Overt: 406 MHz Cospas-Sarsat MEOSAR (160 ms CW + 144-bit BCH) + Galileo RLS + 121.5/243 MHz",
                    "Local AIS Class M (972 MMSI, 9,600 bps GMSK) + VHF DSC Ch 70 (1,200 bps 1300/2100 Hz FSK)",
                ],
            },
            {
                "id": "chest_ecg",
                "zone": "Inner Chest Liner",
                "title": "IP68 Biometric Telemetry & Zero-Training FSM",
                "summary": "Dry-contact chest ECG + optical PPG + IMU classify cardiac arrest or hypothermia automatically on immersion.",
                "specs": [
                    "Dry-contact ECG bypasses cold-water PPG vasoconstriction drop-outs",
                    "1.5 s saltwater debounce triggers auto-inflation, strobe, FO seal & triage packet",
                    "Target MCU: STM32WL / nRF5340 (<5 uA standby) + MAX30001 / PPG option",
                ],
            },
            {
                "id": "fo_hydration",
                "zone": "Lateral Ribs (2x Alternating)",
                "title": "Passive Forward-Osmosis Seawater Hydration",
                "summary": "Solves the 27-bar osmotic barrier where mouth suction fails using zero-pump HTI SeaPack pouches.",
                "specs": [
                    "Output: 500 mL (230-480 kcal) electrolyte drink in ~5 hr (20 C) or ~8 hr (5 C)",
                    "8 reuse cycles over 10 days; ~3-year syrup draw-pack inspection schedule",
                    "Protected by perforated semi-rigid guard + hands-free shoulder bite valve",
                ],
            },
            {
                "id": "flare_siren_strobe",
                "zone": "Collar & Upper Chest",
                "title": "Waterproof Sky Flare, Piezo Siren & Dual Strobe",
                "summary": "Backwards-compatible visual & audible signaling detectable even by low-tech vessels without AIS or NVG.",
                "specs": [
                    "Dual-Spectrum Strobe: SOLAS 0.75 cd white (50-70/min, >=8 hr) + covert IR (2-5 km NVG)",
                    "Mk 79-style waterproof pen flare (~250 ft altitude, ~4.5 s burn) + eVDSD option",
                    "High-dB waterproof electronic piezo siren + zero-battery SOLAS lanyard whistle",
                ],
            },
            {
                "id": "thermal_med",
                "zone": "Lower Torso Pocket",
                "title": "Aerogel + 18-22 C PCM Thermal Medical Slot",
                "summary": "Shields emergency allergy medication against +65 C tropical deck temperatures without freezing.",
                "specs": [
                    "UV-reflective foil shell + silica-aerogel blanket + organic 18-22 C PCM buffer",
                    "Stocks heat-stable neffy epinephrine nasal spray (tolerates up to 50 C, 2-2.5 yr shelf life)",
                    "Cold-chain antivenoms (2-8 C) remain in AC ship hospital lockers for grab-bag evacuation",
                ],
            },
            {
                "id": "shell_buoyancy",
                "zone": "Certified SOLAS Chassis",
                "title": "International Orange Bladder & Stowable Tactical Skin",
                "summary": "External MOLLE/webbing sleeves preserve SOLAS type-approval while supporting covert-to-overt ops.",
                "specs": [
                    "Asymmetric self-righting collar floats unconscious wearers face-up",
                    "IMO retroreflective shoulder tape + removable matte tactical outer cover",
                    "Reinforced lifting beckets for horizontal Swift conveyor / AHC extraction",
                ],
            },
        ],
        "research_pillars": [
            {
                "id": "navies",
                "title": "Indian Navy & Merchant Navy AI Ecosystems",
                "points": [
                    "Indian Navy: NIIO, CAIML (INS Valsura), IMAC & IFC-IOR Sangraha dark-vessel SAR/optical tracking, Project Jalkapi XLUUV, DRDO-NSTL MP-AUVs, Matangi USVs (GENISYS AI), INS Nistar & INS Nipun DSVs.",
                    "Merchant Navy: IMO MASS Code (effective Jul 1, 2026) across 4 autonomy degrees, COLREGs 360-degree sensor fusion (NAVISS 2.0, Orca AI), IIT Madras NTCPWC (SEANAV digital twin & VTMS/iVTS).",
                ],
            },
            {
                "id": "failures",
                "title": "Operational Failures & 2025-2026 Solutions",
                "points": [
                    "GNSS Spoofing: 2026 Georgia Tech study of 367k+ ships linked spoofing to groundings; solved via kinematic checks, YOLOv8-masked VIO, Galileo OSNMA, atom-interferometer INS, and QPV.",
                    "Rough Seas & Subsea: 3-DOF MMG physics-informed DRL + MATD3 for COLREGs; opto-acoustic SLAM & blue-green laser/acoustic hybrids; Active Heave Compensation (90-95% heave reduction).",
                ],
            },
            {
                "id": "desalination",
                "title": "Desalination & Thermal Medical Limits",
                "points": [
                    "Physics: Seawater osmotic pressure (~27 bar) exceeds human lung suction (0.2-0.3 bar; 1 bar max vacuum), ruling out passive graphene suction straws.",
                    "Breakthroughs: ECUST sub-1 kg graphene-oxide desalinator, IIT Bombay anti-scaling DSLIG solar evaporator, and heat-stable neffy nasal spray (<=50 C) + sublingual films.",
                ],
            },
            {
                "id": "lora_mesh",
                "title": "LoRa Shipboard Mesh & Low-Cost BOM",
                "points": [
                    "Limitations: Two-ray sea bounce & 60-80% Fresnel clipping limit 1-2 m boat links (~10-15 km sub-GHz, ~1-3 km at 2.4 GHz); 868/915 MHz regional conflicts; SF12 consumes ~24x more energy than SF7.",
                    "BOM Tiers: $15-$25 STM32WL fleet MOB tag (software GMSK bypassing $25-$35 CMX7032) up to certified Class M & full naval CSAR/406 MHz.",
                ],
            },
        ],
        "bom_tiers": [
            {
                "tier": "Tier 1: Fleet MOB Tag",
                "cost": "$15 - $25 at scale",
                "stack": "STM32WL + 3-axis accel (<$0.50) + wet pins + LiMnO2",
                "notes": "Relies on ship LoRa repeaters & Bridge Alt-PNT; lowest cost.",
            },
            {
                "tier": "Tier 2: Certified Class M",
                "cost": "Mid-tier commercial",
                "stack": "EFM32/CC26xx (BLE/NFC) + CML CMX7032 + SX1262 + 1-2 W PA",
                "notes": "Jan 2025 AIS Class M + DSC Ch 70 RX ACK; 5+ yr shelf life.",
            },
            {
                "tier": "Tier 3: Full Naval CSAR",
                "cost": "High-tier defense/SAR",
                "stack": "Tier 2 + 406 MHz (5 W ERP) + LPI/LPD SDR + MAX30001 + SX1280 ToF",
                "notes": "Global MEOSAR + covert interrogation + clinical ECG triage.",
            },
        ],
        "designs": [
            {"file": "01_all_domain_hybrid_vest.jpg", "title": "All-Domain Modular Hybrid Vest"},
            {"file": "02_merchant_navy_solas_vest.jpg", "title": "Merchant Navy SOLAS Smart Vest"},
            {"file": "03_military_naval_csar_vest.jpg", "title": "Military Covert CSAR Vest"},
            {"file": "04_subsystems_cutaway_diagram.jpg", "title": "2x2 Internal Subsystems Cutaway"},
            {"file": "05_shipboard_lora_mob_topology.jpg", "title": "Shipboard LoRa Mesh & Relay Topology"},
            {"file": "06_wearable_electronics_module_cutaway.jpg", "title": "IP68 Dual-Band Electronics Cutaway"},
            {"file": "07_hybrid_vest_rear_studio.jpg", "title": "180° Rear Dorsal Harness & SOLAS Cutaway"},
            {"file": "08_hybrid_vest_side_profile.jpg", "title": "90° Lateral Forward-Osmosis & Silicone Tube"},
            {"file": "09_hybrid_vest_front_studio.jpg", "title": "0° Front Zipped Stealth Mode"},
        ],
    }


@app.post("/api/simulate/beacon")
def simulate_beacon(req: SimulationRequest) -> dict:
    fsm = VestStateMachine()
    snap = SensorSnapshot(
        saltwater_conductance_us=req.saltwater_conductance_us,
        immersion_duration_ms=req.immersion_duration_ms,
        heart_rate_bpm=req.heart_rate_bpm,
        arrhythmia_detected=req.arrhythmia_detected,
        spo2_pct=req.spo2_pct,
        skin_temp_c=req.skin_temp_c,
        motion_rms_g=req.motion_rms_g,
        lat_deg=req.lat_deg,
        lon_deg=req.lon_deg,
        covert_mode_enabled=(req.mode == "covert"),
    )
    state, triage, actions = fsm.step(snap)

    if req.mode == "covert":
        key = os.urandom(32)
        challenge = os.urandom(16)
        nonce, ct = encode_covert_burst(
            key_256bit=key,
            survivor_id=4207,
            challenge_nonce=challenge,
            triage=triage,
            lat_deg=0.0 if req.lat_deg is None else req.lat_deg,
            lon_deg=0.0 if req.lon_deg is None else req.lon_deg,
            gnss_jammed=req.gnss_jammed,
        )
        sid, dec_lat, dec_lon, dec_triage, jammed = decode_covert_burst(key, nonce, ct, challenge)
        return {
            "fsm_state": state.name,
            "triage": triage.name,
            "actions_triggered": actions,
            "mode": "COVERT_CSAR",
            "cipher": "ChaCha20-Poly1305 (256-bit AEAD)",
            "challenge_hex": challenge.hex()[:24] + "...",
            "ciphertext_bytes": len(ct),
            "ciphertext_hex": ct.hex(),
            "verified_decode": {
                "survivor_id": sid,
                "lat_deg": round(dec_lat, 4),
                "lon_deg": round(dec_lon, 4),
                "triage": dec_triage.name,
                "gnss_jammed": jammed,
            },
        }

    cospas_bits = encode_cospas_144(
        country_code=req.country_code,
        protocol_code=0b010,
        beacon_id_44bits=0x123456789AB,
        lat_deg=None if req.gnss_jammed else req.lat_deg,
        lon_deg=None if req.gnss_jammed else req.lon_deg,
    )
    bch1_ok, bch2_ok = verify_cospas_bch(cospas_bits)
    ais_msg1 = encode_ais_msg1(
        mmsi=req.mmsi,
        lat_deg=None if req.gnss_jammed else req.lat_deg,
        lon_deg=None if req.gnss_jammed else req.lon_deg,
    )
    ais_msg14 = encode_ais_msg14(mmsi=req.mmsi, safety_text="MOB ACTIVE")
    ais_hdlc = build_ais_hdlc_frame(ais_msg1)
    dsc_bits = build_vhf_dsc_distress_sequence(
        mmsi=req.mmsi,
        lat_deg=None if req.gnss_jammed else req.lat_deg,
        lon_deg=None if req.gnss_jammed else req.lon_deg,
    )
    cospas_hex = hex(int("".join(str(b) for b in cospas_bits), 2))
    return {
        "fsm_state": state.name,
        "triage": triage.name,
        "actions_triggered": actions,
        "mode": "OVERT_SAR",
        "cospas_406": {
            "bits": len(cospas_bits),
            "bch1_valid": bch1_ok,
            "bch2_valid": bch2_ok,
            "frame_hex": cospas_hex,
            "location_mode": "MEOSAR TDOA/FDOA (No GNSS)" if req.gnss_jammed else "GNSS + MEOSAR",
        },
        "ais_class_m": {
            "mmsi": req.mmsi,
            "msg1_bits": len(ais_msg1),
            "msg14_bits": len(ais_msg14),
            "hdlc_stuffed_bits": len(ais_hdlc),
        },
        "vhf_dsc_ch70": {
            "total_bits": len(dsc_bits),
            "tones_hz": [1300, 2100],
            "baud": 1200,
        },
    }


@app.post("/api/simulate/lora")
def simulate_lora(req: LoRaSimRequest) -> dict:
    metrics = calculate_lora_toa(
        payload_bytes=req.payload_bytes,
        sf=req.sf,
        bw_hz=req.bw_hz,
    )
    baseline_sf7 = calculate_lora_toa(payload_bytes=req.payload_bytes, sf=7, bw_hz=req.bw_hz)
    fresnel_ok = has_wave_fresnel_clearance(
        distance_m=req.distance_m,
        freq_hz=req.freq_mhz * 1e6,
        vest_antenna_m=req.vest_antenna_m,
        ship_repeater_m=req.ship_repeater_m,
        wave_crest_m=req.wave_crest_m,
    )

    key = os.urandom(32)
    pkt = encrypt_lora_mesh_payload(
        mesh_key=key,
        packet_id=204,
        src_crew_id=19,
        msg_type=2,
        triage=classify_vitals(
            SensorSnapshot(1200.0, 2000, 52, False, 89, 32.8, 0.02, 15.3991, 73.8120)
        ),
        heart_rate_bpm=52,
        spo2_pct=89,
    )
    port_rep = LoRaMeshNode("PORT_DECK")
    mast_rep = LoRaMeshNode("MAST_TOP")
    bridge = BridgeRelayGateway(mesh_key=key, ship_alt_pnt_lat=15.3991, ship_alt_pnt_lon=73.8120)
    hop1 = port_rep.receive_and_forward(pkt)
    hop2 = mast_rep.receive_and_forward(hop1) if hop1 else None
    bridge_log = bridge.ingest(hop2) if hop2 else None

    return {
        "toa_ms": metrics.toa_ms,
        "energy_mas": metrics.energy_mas,
        "ldro_enabled": metrics.ldro,
        "vs_sf7_energy_ratio": round(metrics.energy_mas / max(baseline_sf7.energy_mas, 0.01), 2),
        "fresnel_clearance_ok": fresnel_ok,
        "bridge_relay_log": bridge_log,
    }


@app.get("/api/presentation")
def download_presentation() -> FileResponse:
    if not PPT_PATH.exists():
        raise HTTPException(status_code=404, detail="Presentation not found")
    return FileResponse(
        PPT_PATH,
        media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
        filename=PPT_PATH.name,
    )


if DESIGNS_DIR.exists():
    app.mount("/designs", StaticFiles(directory=str(DESIGNS_DIR)), name="designs")

if DOCS_DIR.exists():
    app.mount("/docs-files", StaticFiles(directory=str(DOCS_DIR)), name="docs-files")

if COLAB_DIR.exists():
    app.mount("/colab-files", StaticFiles(directory=str(COLAB_DIR)), name="colab-files")

if FRONTEND_DIST.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="frontend")
