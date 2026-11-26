# Maritime Commercial Repository

Research notes, technical architecture, presentation deck, and concept renders covering **Maritime AI & Search-and-Rescue (SAR) Systems**, **Autonomous Vessels (MASS)**, and the **All-Domain Naval & Merchant Survival Vest**.

## Repository Structure

```text
maritime-commercial-repository/
├── README.md
├── .gitignore
├── designs/
│   ├── 01_all_domain_hybrid_vest.jpg
│   ├── 02_merchant_navy_solas_vest.jpg
│   ├── 03_military_naval_csar_vest.jpg
│   └── 04_subsystems_cutaway_diagram.jpg
└── presentation/
    ├── All_Domain_Maritime_Survival_Vest_Presentation.pptx
    └── build_deck.py
```

## Key Covered Topics

1. **Maritime AI & Autonomous Systems:**
   - **Indian Navy & DRDO:** NIIO, CAIML (INS Valsura), IMAC/IFC-IOR (*Sangraha* anomaly detection & dark-vessel satellite tracking), Project *Jalkapi* XLUUV, DRDO-NSTL MP-AUVs, *Matangi* USVs (*GENISYS* AI), *INS Nistar* & *INS Nipun* DSVs, and *Sagar Maitri-5*.
   - **Merchant Navy & Commercial Shipping:** IMO MASS Code (July 2026), COLREGs 360° sensor fusion, IIT Madras NTCPWC (*SEANAV* digital twin & indigenous VTMS/iVTS), fuel/voyage optimization, and predictive maintenance.
2. **Operational Failures & 2025–2026 Solutions:**
   - GNSS spoofing mitigation (kinematic filtering, YOLOv8-masked VIO, Galileo OSNMA, atom-interferometer quantum INS, QPV).
   - Rough-sea clutter & COLREGs edge cases (3-DOF MMG physics-informed DRL, MATD3 multi-agent navigation, synthetic weather twins).
   - Subsea bottlenecks (opti-acoustic SLAM, blue-green laser/acoustic switching, hybrid AUV-gliders).
   - High-sea SAR recovery & MOB beacons (Active Heave Compensation, horizontal *Swift* pickup, AIS Class M, MEOSAR + Galileo RLS).
3. **All-Domain Survival Vest Architecture:**
   - **Buoyancy & Stealth:** Certified International Orange SOLAS bladder with IMO retroreflective tape + stowable matte tactical outer cover.
   - **Vital Signs Telemetry:** IP68/IP69K dry-contact chest ECG, optical PPG ($SpO_2$), and accelerometer/thermistor triage flags.
   - **Dual-Mode Distress Beacons:** Toggleable Military Covert CSAR (LPI/LPD encrypted interrogation bursts) and Civil Overt (AIS Class M `972`, VHF DSC Ch 70, 406 MHz MEOSAR/RLS, 121.5/243 MHz homing).
   - **Passive Seawater Desalination:** Dual alternating lateral **Forward Osmosis** (*HTI SeaPack*) pouches behind perforated polymer guards with dry 4 oz syrup packets and shoulder bite-valve routing (solving the 27-bar osmotic suction wall).
   - **Visual, Aerial & Acoustic Alerts:** Dual-spectrum white (0.75 cd, 50–70/min) + IR NVG strobe, waterproof Mk 79-style aerial pen flare (~250 ft), electronic piezo distress siren, and SOLAS lanyard whistle.
   - **Thermal Medical Protection:** UV-reflective + silica-aerogel + 18–22°C PCM sleeve holding heat-stable epinephrine nasal spray (*neffy*, up to 50°C) and oral antihistamines.
