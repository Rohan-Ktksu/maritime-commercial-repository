# Finalized Hardware Bill of Materials (BOM) & Cost-Optimization Guide

This BOM synthesizes distributor reference pricing (Mouser, DigiKey, LCSC; high-volume 1k–10k+ reels typically scale 30–50% lower), real-world regulatory constraints, and low-cost engineering trade-offs for the **All-Domain Naval & Merchant Survival Vest**.

---

## 1. Core Silicon & Component Pricing Matrix

| Component | Role in Architecture | Unit Cost (1–10 pcs) | High-Volume Est. (1k+ /pc) | Cost-Reduction Notes |
| :--- | :--- | :---: | :---: | :--- |
| **STM32WL** (`STM32WLE5` / `WL3`) | Dual-core Arm Cortex-M4/M0+ + integrated Sub-GHz LoRa/GFSK radio | $3.50 – $7.00 (~₹300 – ₹600) | $2.00 – $3.50 | Best single-chip core; can generate software-defined GMSK to bypass dedicated AIS DSPs in prototype/low-cost builds. |
| **Semtech SX1262** | Standalone Sub-GHz LoRa/GFSK transceiver (`0.6 µA` warm sleep, `+22 dBm` @ `118 mA`) | $2.00 – $4.00 (~₹200 – ₹350) | $1.20 – $2.00 | Pair with `STM32L4` / `EFM32` when separating MCU and RF PA layout. |
| **Semtech SX1280** | `2.4 GHz` global ISM transceiver + hardware Round-Trip ToF ranging (`±1–3 m`) | $3.50 – $5.00 (~₹300 – ₹450) | $2.20 – $3.00 | Omit in ultra-low-cost builds; include when global port ISM compliance and close-range ToF vectors are needed. |
| **Maxim MAX30001** | Clinical-grade dry-contact ECG / BioZ analog front-end | $9.50 – $13.00 (~₹800 – ₹1,200) | $7.00 – $9.50 | Premium triage add-on; can cut sensor cost ~60% with optical PPG or use a `<$0.50` 3-axis accelerometer + wet pins for basic MOB. |
| **CML Micro CMX7032** | Purpose-built AIS/DSC (`9,600 bps` GMSK + `1,200 bps` FSK) FirmASIC® baseband | $25.00 – $35.00 (~₹2,000 – ₹3,000) | $15.00 – $22.00 | Heavy BOM cost driver, but sharply reduces Class M DSC RX + AIS compliance NRE. |
| **GNSS Module** (e.g., u-blox M10) | Multi-constellation GNSS receiver | — | Low-cost COTS | Omit on zero-GPS ship-relay fleet tags (relying on bridge Alt-PNT + 406 MHz MEOSAR TDOA/FDOA). |

---

## 2. Three Deployment BOM Tiers

| Tier | Target Hardware Stack | Estimated Electronics BOM (at scale) | Key Trade-Offs |
| :--- | :--- | :---: | :--- |
| **Tier 1: Ultra-Low-Cost Fleet MOB Tag** *(Ship-Relay + Basic AIS/LoRa)* | `STM32WL` SoC + `<$0.50` 3-axis accelerometer + wet pins + `LiMnO₂` cell (optional GNSS) | **~$15 – $25** (with GNSS; lower without) | Lowest cost and smallest size; relies on ship LoRa repeaters and bridge Alt-PNT rather than full 406 MHz satellite TX or ECG. |
| **Tier 2: Certified Commercial SOLAS Class M Vest** | `EFM32 / CC26xx` (with BLE/NFC) + `CML CMX7032` + `SX1262` + optical PPG / `MAX30001` + `1–2 W` Class-E/F PA + `LiMnO₂` | Mid-tier commercial | Meets Jan 2025 AIS Class M (TX + DSC Ch 70 RX ACK) with `5+ yr` shelf life and `48 hr` active runtime. |
| **Tier 3: Full All-Domain Naval CSAR / 406 MHz Vest** | Tier 2 + `406 MHz` (`~5 W ERP`) + `121.5/243 MHz` homing + encrypted LPI/LPD UHF SDR + `MAX30001` ECG + `SX1280` ToF | High-tier defense/SAR | Full global MEOSAR + covert tactical interrogation + clinical cardiac triage. |

---

## 3. Non-Electronics Vest Survival Modules & Bulk Procurement Limits

| Module | Recommended Low-Cost Strategy | Operational / Procurement Caveat |
| :--- | :--- | :--- |
| **Buoyancy & Chassis** | Standard certified SOLAS inflatable collar + external MOLLE/webbing sleeves | Never stitch into certified bladders; external pouches preserve SOLAS type-approval. |
| **Desalination** | 2x lateral **HTI SeaPack** Forward Osmosis pouches (`4 oz` dry syrup packets) | Syrup packs last **~3 years** (caramelize in heat); avoid bulk over-stocking past inspection cycles. |
| **Aerial Signaling** | **Electronic Visual Distress Signal Device (eVDSD)** / dual-spectrum LED for commercial fleets; **Mk 79 Mod 2/3** pen flare optional for military kits | Mk 79 kits are **HazMat Class 1 explosives** (heavy freight surcharges, special storage, and expiration waste); USCG has shifted toward electronic distress beacons. |
| **Medical Heat Shield** | UV foil + thin silica-aerogel + `18–22°C` PCM sleeve holding **neffy** (`≤50°C`) + solid antihistamines | True `2–8°C` antivenoms stay in ship AC hospital lockers for grab-bag evacuation. |

---

## 4. Major Cost-Reduction Bottlenecks to Watch
1. **Certification NRE (`C/S T.001 / T.018` + RED/FCC):** Type approval across `406.0–406.1 MHz` (`Cospas-Sarsat`), `161.975/162.025 MHz` (`AIS`), and `156.525 MHz` (`DSC`) is far costlier than silicon—swapping filters or enclosure geometry mid-production invalidates compliance and triggers expensive re-testing.
2. **Discrete vs. Integrated RF PAs:** Cheap COTS integrated MMICs often fail under high **VSWR mismatch** (wet/submerged vest antennas) or bleed spectral splatter into protected `406 MHz` satellite bands.
3. **Cold-Temperature `LiMnO₂` Voltage Sag:** Simultaneous `406 MHz` + `AIS` + `GNSS` bursts at `-20°C` to `-40°C` increase cell internal resistance, forcing larger `LiMnO₂` packs than raw energy math alone predicts.
