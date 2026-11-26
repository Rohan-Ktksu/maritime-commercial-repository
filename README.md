# Maritime Commercial Repository

Research notes, finalized hardware BOM, technical architecture, firmware simulation modules, 18-slide presentation deck, and concept renders covering **Maritime AI & Search-and-Rescue (SAR) Systems**, **Autonomous Vessels (MASS)**, and the **All-Domain Naval & Merchant Survival Vest**.

## Repository Structure

```text
maritime-commercial-repository/
├── README.md
├── .gitignore
├── docs/
│   ├── HARDWARE_BOM.md
│   └── LORA_MESH_AND_HARDWARE_RESEARCH.md
├── firmware/
│   ├── vest_controller.py
│   ├── test_vest_controller.py
│   ├── ais_dsc_encoder.py
│   ├── test_ais_dsc_encoder.py
│   ├── lora_ship_relay.py
│   └── test_lora_ship_relay.py
├── designs/
│   ├── 01_all_domain_hybrid_vest.jpg
│   ├── 02_merchant_navy_solas_vest.jpg
│   ├── 03_military_naval_csar_vest.jpg
│   ├── 04_subsystems_cutaway_diagram.jpg
│   ├── 05_shipboard_lora_mob_topology.jpg
│   └── 06_wearable_electronics_module_cutaway.jpg
└── presentation/
    ├── All_Domain_Maritime_Survival_Vest_Presentation.pptx
    └── build_deck.py
```

## Firmware Verification

Run all unit tests and bytecode compilation checks locally:

```bash
python -m compileall -f firmware presentation
python -m unittest discover -s firmware -t firmware -v
```

## Key Covered Topics

1. **Maritime AI & Autonomous Systems:** Indian Navy (NIIO, CAIML, IMAC/IFC-IOR *Sangraha*, Project *Jalkapi*, DRDO-NSTL MP-AUVs, *Matangi* USVs, *INS Nistar* & *INS Nipun*, *Sagar Maitri-5*) and Merchant Navy (IMO MASS Code, COLREGs sensor fusion, IIT Madras NTCPWC *SEANAV* & VTMS/iVTS, fuel/predictive maintenance).
2. **Operational Failures & 2025–2026 Solutions:** GNSS spoofing mitigation (kinematic checks, VIO, Galileo OSNMA, quantum INS/QPV), 3-DOF MMG DRL & MATD3 rough-sea COLREGs, opto-acoustic subsea SLAM, Active Heave Compensation, AIS Class M, and MEOSAR/Galileo RLS.
3. **All-Domain Survival Vest & Firmware Stack:**
   - Zero-training saltwater immersion FSM (`vest_controller.py`) with dry-contact ECG/PPG vitals triage, **406 MHz `C/S T.001`** 144-bit `BCH(82,61)+BCH(38,26)` / `160 ms CW + Biphase-L ±1.1 rad` IQ encoder, and `ChaCha20-Poly1305` covert CSAR burst encryption.
   - **AIS Class M (`ITU-R M.1371`)** Messages 1 & 14 (`972` MMSI, CRC-16, HDLC bit-stuffing, NRZI, `9,600 bps` GMSK) + **VHF DSC Ch 70 (`ITU-R M.493`)** 10-bit self-checking symbols, DX/RX interleaving, and `1300/2100 Hz` `1,200 bps` AFSK (`ais_dsc_encoder.py`).
   - **LoRa Shipboard Mesh & Bridge Alt-PNT Relay** (`lora_ship_relay.py`): SX1262/SX1280 Time-on-Air & energy model, over-water Fresnel clearance checks, and encrypted hop-limited steel-hull MOB forwarding.
   - **Finalized Hardware BOM** (`docs/HARDWARE_BOM.md`): Three deployment cost tiers (`~$15–$25` fleet MOB tag up to full CSAR/406 MHz) with NRE certification, PA VSWR, `LiMnO₂` cold-sag, and HazMat Class 1 flare trade-offs.
