# Maritime LoRa Mesh, Hardware References, Limitations, Feasibility & Novelty

This document captures the pre-design research, silicon references, physical/regulatory limitations, feasibility analysis, and architectural novelty behind the **LoRa Shipboard Mesh + Dual-Mode Rescue Hybrid** integrated into `maritime-commercial-repository`.

---

## 1. Reference Hardware Architectures

### A. Low-Cost Open-Source Prototype Path (*MAIANA* / STM32 + Sub-GHz)
* **Reference:** *MAIANA* (`peterantypas/ais_transponder`) — open-source AIS Class B transponder putting PCB + GNSS inside a compact mast housing.
* **Silicon:**
  * **MCU:** **STM32L4** (Cortex-M4 @ 80 MHz) handling HDLC, bit-stuffing, CRC-16, NRZI, and NMEA0183 framing in software.
  * **Sub-GHz Transceiver:** **Silicon Labs Si4463** (or **TI CC1120** for tighter narrowband selectivity and low phase noise).
  * **Wearable Mesh Addition:** **STM32WL** (dual-core Cortex-M4 + M0+ with built-in sub-GHz LoRa radio) or **Semtech SX1262** (`600 nA` warm-start sleep, `160–200 nA` cold-start sleep, `+22 dBm` at `~118 mA` TX), optionally paired with **Semtech SX1280** (`2.4 GHz` global ISM + hardware Round-Trip Time-of-Flight ranging).
* **Regulatory Note:** Open-source AIS transceivers lack FCC / CE-MED marine type approval and ship TX-disabled by default; live marine VHF transmissions require type-approved RF hardware.

### B. Certified Commercial Class M Production Path (*CML Micro* + Ultra-Low-Power MCU)
* **Silicon:**
  * **Baseband IC:** **CML Micro CMX7032 / CMX7042** (FirmASIC®) hardware-accelerating **9,600 bps GMSK** (AIS) and **1,200 bps FSK** (VHF DSC Ch 70 TX + mandatory Class M RX ACK).
  * **Host MCU:** **Silicon Labs EFM32** (Cortex-M33) or **TI CC26xx/CC13xx** running BLE/NFC closed-case smartphone diagnostics, GNSS/IMU fusion, and sub-µA sleep sequencing.
  * **RF PA & Power:** High-efficiency Class-E/F PA (`1–2 W`, `50–60%` drain efficiency) powered by **LiMnO₂** primary cells (`5+ yr` shelf life, `48-hr` active window).

---

## 2. Verified Limitations from Maritime Sea Trials & Spectrum Rules

1. **Steel Hull Faraday Cage:** Thick steel bulkheads and decks block direct port-to-starboard or cabin-to-bridge RF paths. Requires elevated **IP67 deck repeaters** (mast, bow, stern) mounted on non-conductive standoffs clear of steel structures.
2. **Two-Ray Sea Reflection & Fresnel Zone Blockage:**
   * Reflections off seawater cause destructive multipath notches (two-ray sea reflection model).
   * The 1st Fresnel zone requires **60–80% clearance**, yet wave crests and Earth curvature clip low `1–2 m` wearable antennas—capping practical small-vessel sub-GHz links around **10–15 km**, and **2.4 GHz SX1280** links around **1–3 km** open LoS (dropping **<500 m** inside wave troughs).
3. **International Shipping Band & Duty-Cycle Conflict:**
   * **868 MHz** (EU ETSI, `0.1–1%` duty cycle / LBT) and **915 MHz** (Americas FCC, hopping) are mutually exclusive across oceans; **433 MHz** has fragmented national limits.
   * **2.4 GHz (SX1280)** is globally harmonized across ports without EU hourly duty-cycle caps (`+12.5 dBm` max), trading range for worldwide legality and **±1 to ±3 m ToF ranging**.
4. **Spreading Factor Energy Penalty (SF12 vs. SF7):**
   * On an SX1262 at `+22 dBm` (`~118 mA`), a 10-byte payload at **SF7** takes **~56.58 ms** (`~6.67 mAs`), whereas **SF12** (with mandatory Low Data Rate Optimization) takes **~1,482 ms** (`~174.87 mAs`)—**~26× more energy per packet**.
   * Continuous ToF polling also drains compact vest batteries unless gated by saltwater/IMU wake triggers.

---

## 3. Feasibility & Architectural Novelty

* **Feasibility:** High for **onboard crew monitoring, deck-to-bridge relay, and short-range MOB tracking**. Keeping routine heartbeats on **SF7** sub-GHz / **2.4 GHz** BLE-LoRa preserves multi-year standby while reserving `1–2 W` **AIS Class M / DSC / 406 MHz** transmissions for confirmed immersion.
* **Novelty Over Existing Systems:**
  1. **Dual-Band Maritime Adaptation:** Pairs globally legal **2.4 GHz SX1280** (`±1–3 m` ToF ranging + onboard tracking) with **Sub-GHz SX1262/STM32WL** steel-hull multi-hop flooding and adaptive SF escalation (`SF7` onboard → `SF10/12` in water).
  2. **Ship Alt-PNT Drop-Zone Binding:** Even when the vest has no GPS (or GNSS is jammed), the bridge gateway binds the incoming LoRa MOB packet to the ship’s unjammable **INS / Automated Celestial / eLoran** position and translates it into NMEA / **AIS Message 14** & **VHF DSC** alerts.
  3. **Encrypted Biometric Triage Relay:** Wraps heart-rate, ECG arrhythmia, and $SpO_2$ triage flags inside **ChaCha20-Poly1305** AEAD packets before hopping across deck repeaters.
