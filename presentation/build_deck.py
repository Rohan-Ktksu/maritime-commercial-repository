"""Generate a 15-slide widescreen PPTX presentation for the All-Domain Naval & Merchant Survival Vest."""

from __future__ import annotations

import os
import zipfile
from xml.sax.saxutils import escape
import xml.etree.ElementTree as ET

OUT_DIR = os.path.dirname(os.path.abspath(__file__))
PPTX_PATH = os.path.join(OUT_DIR, "All_Domain_Maritime_Survival_Vest_Presentation.pptx")

# Colors (hex RGB without #)
NAVY = "0B1F3A"
DEEP_BLUE = "14365D"
ORANGE = "E85D04"
TEAL = "0F766E"
SLATE_BG = "F4F7FA"
CARD_BG = "FFFFFF"
CARD_BORDER = "D5DFEA"
TEXT_DARK = "1E293B"
TEXT_MUTED = "475569"
LIGHT_TINT = "EBF2F7"
ORANGE_TINT = "FFF3EB"
TEAL_TINT = "E6F4F1"

SLIDE_W = 12192000  # 13.333 in
SLIDE_H = 6858000   # 7.5 in


def emu(inches: float) -> int:
    return int(round(inches * 914400))


def rect_xml(
    shape_id: int,
    name: str,
    x: float,
    y: float,
    w: float,
    h: float,
    fill_hex: str | None = None,
    border_hex: str | None = None,
    rounded: bool = False,
) -> str:
    prst = "roundRect" if rounded else "rect"
    av = '<a:avLst><a:gd name="adj" fmla="val 4000"/></a:avLst>' if rounded else "<a:avLst/>"
    fill = (
        f'<a:solidFill><a:srgbClr val="{fill_hex}"/></a:solidFill>'
        if fill_hex
        else "<a:noFill/>"
    )
    ln = (
        f'<a:ln w="12700"><a:solidFill><a:srgbClr val="{border_hex}"/></a:solidFill></a:ln>'
        if border_hex
        else '<a:ln><a:noFill/></a:ln>'
    )
    return f"""
    <p:sp>
      <p:nvSpPr>
        <p:cNvPr id="{shape_id}" name="{escape(name)}"/>
        <p:cNvSpPr/>
        <p:nvPr/>
      </p:nvSpPr>
      <p:spPr>
        <a:xfrm><a:off x="{emu(x)}" y="{emu(y)}"/><a:ext cx="{emu(w)}" cy="{emu(h)}"/></a:xfrm>
        <a:prstGeom prst="{prst}">{av}</a:prstGeom>
        {fill}
        {ln}
      </p:spPr>
      <p:txBody>
        <a:bodyPr/>
        <a:lstStyle/>
        <a:p><a:endParaRPr lang="en-US"/></a:p>
      </p:txBody>
    </p:sp>"""


def text_box_xml(
    shape_id: int,
    name: str,
    x: float,
    y: float,
    w: float,
    h: float,
    paragraphs: list[dict],
    anchor: str = "t",
) -> str:
    p_xml_parts = []
    for p in paragraphs:
        align = p.get("align", "l")
        space_after = p.get("space_after", 6)
        bullet = p.get("bullet", False)
        p_pr_attrs = f'algn="{align}"'
        if bullet:
            p_pr_attrs += ' marL="228600" indent="-228600"'
        bullet_xml = '<a:buFont typeface="Arial"/><a:buChar char="&#x2022;"/>' if bullet else "<a:buNone/>"
        runs_xml = []
        for run in p["runs"]:
            txt = escape(run["text"])
            sz = int(round(run.get("size", 14) * 100))
            bold = ' b="1"' if run.get("bold") else ""
            italic = ' i="1"' if run.get("italic") else ""
            color = run.get("color", TEXT_DARK)
            font = run.get("font", "Segoe UI")
            runs_xml.append(
                f'<a:r><a:rPr lang="en-US" sz="{sz}"{bold}{italic}>'
                f'<a:solidFill><a:srgbClr val="{color}"/></a:solidFill>'
                f'<a:latin typeface="{font}"/></a:rPr><a:t>{txt}</a:t></a:r>'
            )
        p_xml_parts.append(
            f'<a:p><a:pPr {p_pr_attrs}><a:spcAft><a:spcPts val="{space_after * 100}"/></a:spcAft>'
            f'{bullet_xml}</a:pPr>{"".join(runs_xml)}<a:endParaRPr lang="en-US" sz="1250"/></a:p>'
        )

    return f"""
    <p:sp>
      <p:nvSpPr>
        <p:cNvPr id="{shape_id}" name="{escape(name)}"/>
        <p:cNvSpPr txBox="1"/>
        <p:nvPr/>
      </p:nvSpPr>
      <p:spPr>
        <a:xfrm><a:off x="{emu(x)}" y="{emu(y)}"/><a:ext cx="{emu(w)}" cy="{emu(h)}"/></a:xfrm>
        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
        <a:noFill/>
        <a:ln><a:noFill/></a:ln>
      </p:spPr>
      <p:txBody>
        <a:bodyPr wrap="square" anchor="{anchor}" lIns="68580" rIns="68580" tIns="45720" bIns="45720"/>
        <a:lstStyle/>
        {''.join(p_xml_parts)}
      </p:txBody>
    </p:sp>"""


def make_title_slide(slide_data: dict) -> str:
    shapes = [
        rect_xml(2, "BG", 0, 0, 13.333, 7.5, fill_hex=NAVY),
        rect_xml(3, "AccentLeft", 0, 0, 0.28, 7.5, fill_hex=ORANGE),
        rect_xml(4, "TopTag", 0.9, 1.35, 3.8, 0.42, fill_hex=ORANGE, rounded=True),
        text_box_xml(
            5,
            "TagText",
            0.95,
            1.37,
            3.7,
            0.38,
            [{"runs": [{"text": slide_data["tag"], "size": 12, "bold": True, "color": "FFFFFF"}], "align": "ctr", "space_after": 0}],
            anchor="ctr",
        ),
        text_box_xml(
            6,
            "Title",
            0.9,
            2.05,
            11.4,
            1.8,
            [{"runs": [{"text": slide_data["title"], "size": 38, "bold": True, "color": "FFFFFF"}], "space_after": 8}],
        ),
        text_box_xml(
            7,
            "Subtitle",
            0.9,
            3.75,
            10.8,
            1.1,
            [{"runs": [{"text": slide_data["subtitle"], "size": 18, "color": "CBD5E1"}], "space_after": 6}],
        ),
        rect_xml(8, "Divider", 0.9, 5.15, 11.4, 0.03, fill_hex=DEEP_BLUE),
    ]
    # KPI / Pillar strip at bottom
    pillars = slide_data["pillars"]
    card_w = 2.65
    gap = 0.26
    for idx, (label, val) in enumerate(pillars):
        cx = 0.9 + idx * (card_w + gap)
        sid = 20 + idx * 3
        shapes.append(rect_xml(sid, f"PillarCard{idx}", cx, 5.45, card_w, 1.25, fill_hex=DEEP_BLUE, border_hex="295282", rounded=True))
        shapes.append(
            text_box_xml(
                sid + 1,
                f"PillarText{idx}",
                cx + 0.12,
                5.55,
                card_w - 0.24,
                1.05,
                [
                    {"runs": [{"text": label, "size": 11, "bold": True, "color": "FDBA74"}], "space_after": 4},
                    {"runs": [{"text": val, "size": 13, "color": "FFFFFF"}], "space_after": 0},
                ],
            )
        )
    return wrap_slide(shapes)


def make_content_slide(slide_num: int, total: int, data: dict) -> str:
    shapes = [
        rect_xml(2, "BG", 0, 0, 13.333, 7.5, fill_hex=SLATE_BG),
        rect_xml(3, "HeaderBar", 0, 0, 13.333, 1.15, fill_hex=NAVY),
        rect_xml(4, "HeaderStripe", 0, 1.15, 13.333, 0.06, fill_hex=ORANGE),
        text_box_xml(
            5,
            "SectionKicker",
            0.6,
            0.14,
            9.0,
            0.3,
            [{"runs": [{"text": data["kicker"].upper(), "size": 10, "bold": True, "color": "FDBA74"}], "space_after": 0}],
        ),
        text_box_xml(
            6,
            "SlideTitle",
            0.6,
            0.40,
            11.8,
            0.65,
            [{"runs": [{"text": data["title"], "size": 24, "bold": True, "color": "FFFFFF"}], "space_after": 0}],
        ),
    ]

    cards = data["cards"]
    n_cards = len(cards)
    top_y = 1.45
    footer_y = 7.08
    usable_h = 5.38 if data.get("banner") is None else 4.45

    if n_cards == 2:
        w = 5.92
        xs = [0.6, 6.81]
        for idx, card in enumerate(cards):
            shapes.extend(render_card(20 + idx * 10, xs[idx], top_y, w, usable_h, card))
    elif n_cards == 3:
        w = 3.88
        xs = [0.6, 4.725, 8.85]
        for idx, card in enumerate(cards):
            shapes.extend(render_card(20 + idx * 10, xs[idx], top_y, w, usable_h, card))
    elif n_cards == 4:
        w = 5.92
        h_each = (usable_h - 0.25) / 2
        positions = [
            (0.6, top_y),
            (6.81, top_y),
            (0.6, top_y + h_each + 0.25),
            (6.81, top_y + h_each + 0.25),
        ]
        for idx, card in enumerate(cards):
            shapes.extend(render_card(20 + idx * 10, positions[idx][0], positions[idx][1], w, h_each, card))

    if data.get("banner"):
        by = top_y + usable_h + 0.20
        shapes.append(rect_xml(80, "BannerBG", 0.6, by, 12.13, 0.72, fill_hex=ORANGE_TINT, border_hex=ORANGE, rounded=True))
        shapes.append(
            text_box_xml(
                81,
                "BannerTxt",
                0.78,
                by + 0.08,
                11.8,
                0.56,
                [
                    {
                        "runs": [
                            {"text": data["banner_label"] + ": ", "size": 12, "bold": True, "color": ORANGE},
                            {"text": data["banner"], "size": 12, "color": TEXT_DARK},
                        ],
                        "space_after": 0,
                    }
                ],
                anchor="ctr",
            )
        )

    # Footer
    shapes.append(rect_xml(90, "FooterLine", 0.6, 7.03, 12.13, 0.015, fill_hex=CARD_BORDER))
    shapes.append(
        text_box_xml(
            91,
            "FooterLeft",
            0.6,
            footer_y,
            9.5,
            0.32,
            [{"runs": [{"text": "All-Domain Naval & Merchant Survival Vest  |  Maritime AI & SAR Architecture", "size": 10, "color": TEXT_MUTED}], "space_after": 0}],
        )
    )
    shapes.append(
        text_box_xml(
            92,
            "FooterNum",
            11.4,
            footer_y,
            1.33,
            0.32,
            [{"runs": [{"text": f"Slide {slide_num} / {total}", "size": 10, "bold": True, "color": NAVY}], "align": "r", "space_after": 0}],
        )
    )
    return wrap_slide(shapes)


def render_card(base_id: int, x: float, y: float, w: float, h: float, card: dict) -> list[str]:
    accent = card.get("accent", DEEP_BLUE)
    bg = card.get("bg", CARD_BG)
    out = [
        rect_xml(base_id, f"Card_{base_id}", x, y, w, h, fill_hex=bg, border_hex=CARD_BORDER, rounded=True),
        rect_xml(base_id + 1, f"CardTop_{base_id}", x, y, w, 0.44, fill_hex=accent),
        text_box_xml(
            base_id + 2,
            f"CardHdr_{base_id}",
            x + 0.14,
            y + 0.04,
            w - 0.28,
            0.36,
            [{"runs": [{"text": card["header"], "size": 14, "bold": True, "color": "FFFFFF"}], "space_after": 0}],
            anchor="ctr",
        ),
    ]
    paragraphs = []
    for item in card["items"]:
        if isinstance(item, tuple):
            lead, body = item
            paragraphs.append(
                {
                    "bullet": True,
                    "space_after": 7,
                    "runs": [
                        {"text": lead + ": ", "size": 12.5, "bold": True, "color": NAVY},
                        {"text": body, "size": 12.5, "color": TEXT_DARK},
                    ],
                }
            )
        else:
            paragraphs.append(
                {
                    "bullet": True,
                    "space_after": 7,
                    "runs": [{"text": item, "size": 12.5, "color": TEXT_DARK}],
                }
            )
    out.append(text_box_xml(base_id + 3, f"CardBody_{base_id}", x + 0.14, y + 0.54, w - 0.28, h - 0.62, paragraphs))
    return out


def wrap_slide(shapes: list[str]) -> str:
    return f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
       xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
       xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name=""/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr>
        <a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm>
      </p:grpSpPr>
      {''.join(shapes)}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>"""


SLIDES = [
    {
        "type": "title",
        "tag": "MARITIME AI & SURVIVAL ENGINEERING",
        "title": "All-Domain Naval & Merchant Survival Vest",
        "subtitle": "Unified architecture combining Maritime AI/SAR ecosystems, dual-mode covert/overt signaling, biometric telemetry, passive seawater desalination, and thermal medical shielding.",
        "pillars": [
            ("DUAL-MODE SIGNALS", "Encrypted Military CSAR + Open AIS Class M / DSC / MEOSAR"),
            ("VITALS TELEMETRY", "IP68 Dry-Contact ECG, PPG SpO2 & Automated SAR Triage"),
            ("PASSIVE HYDRATION", "Alternating Forward-Osmosis Pouches (500 mL / 5-8 hrs)"),
            ("RESCUE & MEDICAL", "Mk 79 Sky Flare, Electronic Siren, Aerogel/PCM Med Slot"),
        ],
    },
    {
        "kicker": "01 / Strategic Context",
        "title": "Indian Navy & Merchant Navy AI Transformation",
        "cards": [
            {
                "header": "Indian Navy & DRDO Drivers",
                "accent": NAVY,
                "items": [
                    ("NIIO & CAIML (INS Valsura)", "Formal multi-domain AI across air, sea, and cyber warfare with domestic startups via iDEX and Swavlamban."),
                    ("Maritime Domain Awareness", "IMAC & IFC-IOR run Sangraha anomaly detection and satellite SAR/optical vessel fingerprinting for dark vessels."),
                    ("Unmanned Fleet", "Project Jalkapi (20-t XLUUV), DRDO-NSTL MP-AUV mine swarms, EyeROV TROUT, and Matangi USVs with GENISYS AI."),
                    ("Submarine Rescue", "INS Nistar (Jul 2025) & INS Nipun (Aug 2026) DSVs operating DSRV Tiger X alongside Sagar Maitri-5."),
                ],
            },
            {
                "header": "Merchant Navy & Global SAR Shifts",
                "accent": TEAL,
                "items": [
                    ("IMO MASS Code (Jul 1, 2026)", "Goal-based safety framework across 4 degrees of ship autonomy and shore Remote Operations Centres (ROCs)."),
                    ("COLREGs & Green Routing", "360-degree sensor fusion (NAVISS 2.0, Orca AI) and dynamic routing for FuelEU Maritime & IMO emissions goals."),
                    ("Indian Commercial R&D", "IIT Madras NTCPWC built SEANAV AI digital twin and indigenous VTMS/iVTS under Sagarmala."),
                    ("Connected Crew Safety", "AIS Class M (Jan 2025) & MEOSAR/Galileo RLS turn individual life jackets into active SAR nodes."),
                ],
            },
        ],
        "banner_label": "Design Imperative",
        "banner": "Modern naval and commercial survival vests must bridge high-tech AI/SAR networks with zero-tech SOLAS visibility and individual crew endurance.",
    },
    {
        "kicker": "02 / Operational Challenges & Research",
        "title": "Real-World Failures & 2025-2026 Research Breakthroughs",
        "cards": [
            {
                "header": "Navigation & Sensor Obstacles",
                "accent": ORANGE,
                "items": [
                    ("GNSS Spoofing Surge", "2026 Georgia Tech study of 367k+ ships linked persistent spoofing zones to groundings and 60-knot chart jumps."),
                    ("Rough-Sea Clutter", "Spray, fog, and Sea State 5+ swells blind cameras and trigger false radar echoes around small survivors."),
                    ("Underwater Physics", "RF/GPS fail underwater; acoustic links run ~1,500 m/s with low bandwidth and stealth exposure."),
                    ("MOB Wave Attenuation", "Head-height antennas sit in wave troughs, cutting VHF/AIS range below 1 mile alongside cold-water shock."),
                ],
            },
            {
                "header": "Active Research Solving Them",
                "accent": TEAL,
                "items": [
                    ("Anti-Spoofing & Quantum", "Kinematic threshold checks, YOLOv8-masked VIO, Galileo OSNMA, atom-interferometer INS, and QPV."),
                    ("Physics-Informed AI", "3-DOF MMG hull-rudder Deep RL, MATD3 multi-agent COLREGs, and synthetic weather digital twins."),
                    ("Subsea Hybrids", "Opti-acoustic SLAM (DVL + sonar), blue-green laser/acoustic switching, and hybrid AUV-gliders."),
                    ("SAR Recovery & Beacons", "Active Heave Compensation (90-95% heave cut), Zelim Swift conveyor, MEOSAR (<10 min), and RLS."),
                ],
            },
        ],
    },
    {
        "kicker": "03 / System Blueprint",
        "title": "All-Domain Survival Vest: Modular Zone Architecture",
        "cards": [
            {
                "header": "Upper Chest & Collar (Signals & Alerts)",
                "accent": NAVY,
                "items": [
                    ("High-Mounted Beacon Pod", "Elevated shoulder/collar antenna minimizes wave-trough RF blockage."),
                    ("Dual-Spectrum Strobe", "Water-activated 0.75 cd white strobe + switchable IR NVG strobe."),
                    ("Aerial & Acoustic Gear", "Quick-release waterproof Mk 79 pen flare + electronic piezo horn + lanyard whistle."),
                ],
            },
            {
                "header": "Chest Liner & Lateral Ribs (Vitals & Water)",
                "accent": TEAL,
                "items": [
                    ("IP68 Biopotential Array", "Dry-contact chest ECG electrodes + PPG/temp/motion processor inside inner liner."),
                    ("2x Lateral FO Pockets", "Alternating HTI SeaPack pouches with perforated polymer guards & shoulder bite valve."),
                    ("Dry Syrup Slots", "Lanyard-tethered 4 oz osmotic draw packets sealed until water emergency."),
                ],
            },
            {
                "header": "Lower Torso & Certification Rule",
                "accent": ORANGE,
                "items": [
                    ("Aerogel + PCM Med Slot", "UV-reflective thermal pocket for heat-stable epinephrine spray & antihistamines."),
                    ("Physical Shielding", "Abrasion-resistant lower suit/liner, splash hood, and sea-dye packet."),
                    ("Modular SOLAS Rule", "Bolt-on MOLLE/webbing sleeves keep certified flotation bladders unmodified."),
                ],
            },
        ],
        "banner_label": "Key Engineering Principle",
        "banner": "Never stitch into or modify a certified SOLAS flotation cell—attach hydration, med, and flare modules externally via webbing sleeves.",
    },
    {
        "kicker": "04 / Zone 1: Buoyancy & Low-Tech Detection",
        "title": "High-Visibility Color, Covert Shell & Backward Compatibility",
        "cards": [
            {
                "header": "Zero-Tech Detection Mandate (SOLAS LSA)",
                "accent": ORANGE,
                "items": [
                    ("International Orange", "Mandatory high-contrast flotation fabric maximizes daylight detection by ships without AIS or optics."),
                    ("IMO Retroreflective Tape", "Shoulder and upper-torso strips bounce ordinary flashlights and searchlights straight back at lookouts."),
                    ("Face-Up Self-Righting", "Asymmetric collar buoyancy turns unconscious or hypothermic wearers upright within seconds."),
                    ("Aquatic Protection", "Closed abrasion-resistant liner and zero exposed food/blood avoid attracting scavengers; includes sea-dye marker."),
                ],
            },
            {
                "header": "Military Stealth & MASS Transparency",
                "accent": NAVY,
                "items": [
                    ("Stowable Tactical Outer Skin", "Matte olive/tactical outer shell conceals high-vis orange during covert ops; peels open upon overt rescue."),
                    ("Rescue Boat Compatibility", "Supports passive horizontal extraction (e.g., Zelim Swift) via reinforced lifting beckets to prevent circumrescue collapse."),
                    ("Autonomous Vessel Links", "Designed to pair with unmanned SAR craft marked under COLREGs + UNMANNED/MASS hull signage."),
                ],
            },
        ],
    },
    {
        "kicker": "05 / Zone 2: Biometric Telemetry",
        "title": "Heart Rate, ECG & Vital-Sign SAR Telemetry",
        "cards": [
            {
                "header": "Multi-Modal Wearable Sensor Suite",
                "accent": TEAL,
                "items": [
                    ("Dry-Contact Chest ECG", "Captures real electrical heart rhythm, arrhythmias, and cardiac arrest—vital when cold water causes vasoconstriction that breaks PPG."),
                    ("Optical PPG & SpO2", "Tracks pulse rate, heart rate variability, and blood oxygen saturation to flag drowning hypoxia early."),
                    ("Motion & Thermal Sensors", "3-axis accelerometer + skin thermistor distinguish active swimming from motionless unconsciousness or hypothermia."),
                ],
            },
            {
                "header": "SAR Triage Workflow & Power",
                "accent": NAVY,
                "items": [
                    ("Onboard to Overboard", "Streams low-power BLE/LoRa onboard; salt-water immersion flips unit into high-priority SAR telemetry mode."),
                    ("Actionable Triage Flags", "Transmits compact status codes (Conscious vs. Unconscious, Cardiac Distress, Hypothermia) alongside GPS."),
                    ("Rescue Prioritization", "Lets MH-60R/SAR teams prioritize unresponsive casualties and pre-stage AEDs and oxygen before recovery."),
                    ("IP68/IP69K Ruggedization", "Digital signal processing filters saltwater bridging and wave-motion artifacts; sleeps until immersion."),
                ],
            },
        ],
    },
    {
        "kicker": "06 / Zone 3: Dual-Mode Signaling",
        "title": "Friendly-Only Covert Mode vs. Open Public Rescue",
        "cards": [
            {
                "header": "Military Covert (CSAR) Mode",
                "accent": NAVY,
                "items": [
                    ("Interrogation-Response Only", "Stays radio-silent until pinged by friendly aircraft interrogators (e.g., Quickdraw2 / AN/ARS-6 style) to defeat enemy DF."),
                    ("LPI/LPD Short Bursts", "Transmits sub-second encrypted packets (e.g., AN/PRC-112G 455 ms MSK at 1,200 bps with FEC; SARBE Evo covert mode)."),
                    ("Anti-Spoof Authentication", "Includes rolling challenge-response tokens and encrypted Survivor ID so adversaries cannot impersonate personnel."),
                    ("Tactical Payload", "Packages Lat/Lon/UTM/MGRS, GPS-jamming flags, canned SITREPs, and vital-sign triage status."),
                ],
            },
            {
                "header": "Overt / Open Public Rescue Mode",
                "accent": ORANGE,
                "items": [
                    ("One-Switch Mode Toggle", "When friendly stealth is no longer needed or any passing ship must help, survivor switches to open civil bands."),
                    ("AIS Class M (Jan 2025)", "Broadcasts 972xxxxxx MMSI on VHF 161.975/162.025 MHz (Messages 1 & 14 'MOB ACTIVE') onto nearby ECDIS/plotters."),
                    ("VHF DSC Channel 70", "Triggers an immediate audible alarm on standard marine VHF radios (no AIS screen required) and logs vessel ACK."),
                    ("406 MHz MEOSAR + RLS", "Global Cospas-Sarsat detection (<10 min, ~5 km) with Galileo Return Link Service confirmation LED + 121.5/243 MHz homing."),
                ],
            },
        ],
    },
    {
        "kicker": "07 / Signal & Rescuer Matrix",
        "title": "How Every Rescuer Tier Detects the Vest",
        "cards": [
            {
                "header": "Low-Tech Vessel (Eyes + Basic VHF/Radar)",
                "accent": TEAL,
                "items": [
                    ("Daylight Acquisition", "International orange vest, sea-dye trail, orange smoke/red star aerial flare, and lanyard whistle."),
                    ("Night Acquisition", "0.75 cd visible white strobe (50-70/min) + retroreflective tape reflecting deck searchlights."),
                    ("Basic Bridge Radio/Radar", "VHF Ch 70 DSC audible alert on standard marine radio; SART 12-dot line if paired with lifeboat/raft."),
                ],
            },
            {
                "header": "Modern Ship or Naval CSAR Asset",
                "accent": NAVY,
                "items": [
                    ("Commercial ECDIS & SAR", "AIS 972 MOB icon + vitals triage alert; MEOSAR 406 MHz HEX ID lookup; 121.5 MHz DF homing."),
                    ("Naval CSAR Helicopter", "Interrogates covert encrypted transponder for MGRS fix, Survivor ID, and cardiac/hypothermia triage."),
                    ("Covert Night Ops", "NVG detection of IR strobe at 2-5 km without emitting visible light or open radio chatter."),
                ],
            },
        ],
        "banner_label": "India Defense Status",
        "banner": "DRDO DEBEL's FRASJ houses a PRB; BEL supplies crypto/IRSA SDRs; MoD Positive Indigenisation Lists & iDEX/Swavlamban are driving domestic LPI/LPD PLBs.",
    },
    {
        "kicker": "08 / Zone 4: Desalination Physics",
        "title": "Why Suction Straws Fail & How Forward Osmosis Works",
        "cards": [
            {
                "header": "The 27-Bar Osmotic Barrier",
                "accent": ORANGE,
                "items": [
                    ("Thermodynamic Limit", "Seawater (~3.5% salinity) exerts ~27 bar (~390 psi) of osmotic pressure across any salt-blocking membrane."),
                    ("Human Lung Limit", "Mouth suction pulls only 0.2-0.3 bar (even absolute vacuum is capped at 1 bar), making passive suction straws impossible."),
                    ("Graphene Reality Check", "Cross-linked graphene-oxide (GO) membranes achieve 95-97%+ salt rejection, and ECUST's <1 kg GO thermos uses ion-pi interactions—but still need pressure."),
                    ("Photothermal Alternatives", "IIT Bombay DSLIG solar-graphene evaporators prevent salt scaling, yet suit slow raft collection rather than instant vest sips."),
                ],
            },
            {
                "header": "Selected Vest Solution: Forward Osmosis",
                "accent": TEAL,
                "items": [
                    ("Zero-Pump Osmotic Pull", "HTI SeaPack uses a concentrated sugar-electrolyte draw syrup inside the inner chamber to pull fresh water naturally."),
                    ("Pathogen & Salt Rejection", "Asymmetric semi-permeable membrane blocks ~97% of salt plus bacteria, viruses, and cysts passively."),
                    ("High-Calorie Output", "Produces 500 mL (17 fl oz) of grape-flavored electrolyte drink delivering 230-480 kcal per cycle."),
                    ("Crucial Timing Caveat", "Takes ~5 hours at 20 C and ~8 hours at 5 C—requiring two alternating vest pouches for continuous hydration."),
                ],
            },
        ],
    },
    {
        "kicker": "09 / Zone 4: Vest Mechanical Integration",
        "title": "Mounting Forward Osmosis Pouches Inside the Life Jacket",
        "cards": [
            {
                "header": "Pocket & Flow Engineering",
                "accent": NAVY,
                "items": [
                    ("Lateral Rib Placement", "Zippered mesh-backed pockets on left and right lower ribs avoid the inflatable collar and preserve self-righting geometry."),
                    ("Perforated Polymer Guard", "Semi-rigid perforated shield prevents membrane creasing or wave-impact tears while allowing seawater circulation so brine doesn't stagnate."),
                    ("Dry Syrup Isolation", "Separate 4 oz draw syrup packets stay clipped on waterproof lanyards (or behind burst seals) until emergency activation."),
                ],
            },
            {
                "header": "Activation, Reuse & Maintenance",
                "accent": TEAL,
                "items": [
                    ("3-Step In-Water Use", "Inject syrup into green port -> open outer mesh flap/red feed port to ocean water -> sip hands-free via shoulder-clipped bite valve."),
                    ("Multi-Cycle Endurance", "Each SeaPack membrane is rated for up to 8 reuse cycles over 10 days (4 L total per pouch; 8 L across two pouches)."),
                    ("3-Year Inspection Cycle", "Dry FO membranes last indefinitely, but syrup packets last ~3 years (caramelize in heat) and swap alongside CO2/battery checks."),
                ],
            },
        ],
    },
    {
        "kicker": "10 / Zones 5 & 6: Aerial Flares & Acoustics",
        "title": "Waterproof Sky Flares & Identifiable Distress Noise",
        "cards": [
            {
                "header": "Compact Waterproof Aerial Sky Flare",
                "accent": ORANGE,
                "items": [
                    ("Mk 79 Mod 0/2 Pen-Flare Kit", "Proven military aircrew kit: pen-sized spring-loaded launcher (Mk 31 style) with waterproof screw-on cartridges (Mk 80)."),
                    ("High-Altitude Visibility", "Fires a bright red star ~250 feet into the air (~4.5 s burn time) so distant ships and aircraft spot survivors over swell crests."),
                    ("Quick-Release Chest Slot", "Stored in an indexed, waterproof pocket accessible with cold or gloved hands without tangling lines."),
                ],
            },
            {
                "header": "Military & SOLAS Acoustic Generation",
                "accent": NAVY,
                "items": [
                    ("Electronic Acoustic Siren", "Waterproof high-dB piezo distress horn emits a distinctive pulsed frequency audible through wind, surf, and boat engines."),
                    ("Low-Strength Backup", "Unlike mouth whistles, electronic horns work via one-button or automatic trigger even when survivors suffer cold exhaustion."),
                    ("Zero-Battery SOLAS Whistle", "Permanent lanyard-tethered shrill marine whistle guarantees an unpowered close-range audio fallback."),
                ],
            },
        ],
    },
    {
        "kicker": "11 / Zone 7: Optical & Night Visibility",
        "title": "Dual-Spectrum Strobe: Visible SOLAS + Covert IR",
        "cards": [
            {
                "header": "Civil SOLAS Compliance (LSA 2.2.3)",
                "accent": ORANGE,
                "items": [
                    ("Luminous Intensity", "Emits white light >= 0.75 candelas across the upper hemisphere for all-around surface and air spotters."),
                    ("Strobe Rhythm & Runtime", "Flashes 50-70 times per minute continuously for at least 8 hours to conserve battery while maximizing attention."),
                    ("Auto + Manual Trigger", "Saltwater immersion switch activates automatically on entry, with a gloved-hand manual override."),
                ],
            },
            {
                "header": "Military Night-Vision Integration",
                "accent": NAVY,
                "items": [
                    ("Infrared (IR) Emitter Mode", "Dual-spectrum LEDs (e.g., modern Daniamant SMM/military variants) switch to IR invisible to the naked eye."),
                    ("Extended NVG Range", "Detectable at 2 to 5 km by naval SAR helicopters and patrol craft wearing Night Vision Goggles in total darkness."),
                    ("Zero Covert Compromise", "Prevents hostile surface observers without NVGs from spotting the survivor during contested extractions."),
                ],
            },
        ],
    },
    {
        "kicker": "12 / Zone 8: Thermal Medical Protection",
        "title": "Storing Epinephrine & Allergy Meds in Maritime Heat",
        "cards": [
            {
                "header": "Why Standard Liquids & Antivenoms Fail",
                "accent": ORANGE,
                "items": [
                    ("EpiPen Temperature Window", "Requires 15-25 C (up to 30 C brief); >30-40 C oxidizes epinephrine into inactive adrenochrome, while freezing breaks springs."),
                    ("Antivenom Cold-Chain", "True serum antivenoms require 2-8 C refrigeration and denature rapidly inside +65 C SOLAS deck/lifeboat lockers."),
                    ("No Oral Liquids", "Broad-spectrum oral antidotes do not exist; liquids risk choking in shock/unconscious casualties."),
                ],
            },
            {
                "header": "Vest & Ship-to-Raft Solution",
                "accent": TEAL,
                "items": [
                    ("Multi-Layer Thermal Micro-Pouch", "UV-reflective foil outer + silica-aerogel insulation + 18-22 C Phase Change Material (PCM) buffers transient deck heat spikes."),
                    ("Heat-Stable neffy Nasal Spray", "FDA-approved (2024) needle-free epinephrine tolerates up to 50 C (122 F), survives freeze-thaw, and lasts 2-2.5 years."),
                    ("Sublingual Films & Grab-Bags", "Emerging low-moisture films (Anaphylm) + solid antihistamines; antivenoms stay in AC ship lockers for grab-bag evacuation & TMAS."),
                ],
            },
        ],
    },
    {
        "kicker": "13 / Low-Cost Reference Silicon & AIS/DSC",
        "title": "MAIANA Open Prototype vs. Certified Class M Hardware",
        "cards": [
            {
                "header": "Low-Cost Prototype Path (MAIANA Reference)",
                "accent": TEAL,
                "items": [
                    ("STM32L4 + Si4463 / CC1120", "Open-source MAIANA runs HDLC, bit-stuffing, CRC-16, and NRZI on an STM32L4 Cortex-M4 + Silicon Labs Si4463 (~30 mA RX, ~2 W TX)."),
                    ("STM32WL + SX1262 / SX1280", "Sub-GHz LoRa (0.6 uA warm sleep, 118 mA @ +22 dBm) handles routine mesh so high-power VHF PA stays asleep until immersion."),
                    ("Firmware Verified (Python)", "ais_dsc_encoder.py implements 168-bit AIS Msg 1, Msg 14 ('MOB ACTIVE'), 9,600 bps BT=0.4 GMSK, and 1,200 bps 1300/2100 Hz DSC."),
                ],
            },
            {
                "header": "Certified Class M Production Path (CML Micro)",
                "accent": NAVY,
                "items": [
                    ("CMX7032 / CMX7042 Baseband", "CML FirmASIC accelerates 9,600 bps AIS GMSK and mandatory Class M 1,200 bps DSC Ch 70 RX acknowledgments."),
                    ("EFM32 / CC26xx + Class-E/F PA", "Cortex-M33 MCU adds BLE/NFC closed-case smartphone self-tests and drives 1-2 W Class-E/F PA from LiMnO2 cells (5+ yr shelf, 48 hr active)."),
                    ("Regulatory Compliance Rule", "Open MAIANA units ship TX-disabled and lack FCC/CE-MED approval; live marine VHF bands require type-approved RF hardware."),
                ],
            },
        ],
    },
    {
        "kicker": "14 / LoRa Mesh & Steel-Hull Relay",
        "title": "Dual-Band Shipboard Mesh & Alt-PNT Bridge Gateway",
        "cards": [
            {
                "header": "Defeating the Steel Hull Faraday Cage",
                "accent": NAVY,
                "items": [
                    ("Elevated IP67 Repeaters", "Mount weatherproof LoRa nodes high on bow, stern, and mast on non-conductive standoffs clear of steel superstructures."),
                    ("Hop-Limited Flooding", "LoRaMeshNode forwards encrypted MOB_ALERT packets with TTL=3 and packet deduplication to prevent broadcast storms."),
                    ("Bridge Alt-PNT Binding", "BridgeRelayGateway logs exact drop-zone Lat/Lon from ship INS/Celestial/eLoran even when the vest has zero GPS."),
                ],
            },
            {
                "header": "Sub-GHz vs. 2.4 GHz Dual-Band Strategy",
                "accent": TEAL,
                "items": [
                    ("Sub-GHz (SX1262 / STM32WL)", "Primary over-water alert link (433/868/915 MHz) punching through sea spray and diffraction over wave swells."),
                    ("2.4 GHz (SX1280 ToF Ranging)", "Globally harmonized ISM band without EU hourly duty-cycle caps; Round-Trip ToF adds +/- 1 to 3 m distance vector to survivor."),
                    ("Energy-Gated Escalation", "Routine onboard vitals run at SF7; saltwater immersion triggers adaptive SF10/SF12 fallback plus AIS/DSC/406 MHz."),
                ],
            },
        ],
    },
    {
        "kicker": "15 / Limitations, Feasibility & Novelty",
        "title": "Maritime LoRa Sea-Trial Constraints & System Novelty",
        "cards": [
            {
                "header": "Verified Physical & Regulatory Limits",
                "accent": ORANGE,
                "items": [
                    ("Two-Ray Bounce & Fresnel Zone", "Waves puncture 60-80% Fresnel clearance on 1-2 m antennas, capping reliable small-boat range at ~10-15 km sub-GHz and ~1-3 km (<500 m in swells) at 2.4 GHz."),
                    ("Regional ISM Conflicts", "868 MHz (EU 0.1-1% duty cycle) and 915 MHz (Americas) are mutually exclusive across oceans; 2.4 GHz solves global port legality."),
                    ("SF12 Energy Penalty", "At +22 dBm (118 mA), a 10-byte SF7 packet takes ~41.2 ms (~4.86 mAs), while SF12 with LDRO takes ~991.2 ms (~117 mAs) — ~24x more energy."),
                ],
            },
            {
                "header": "Feasibility & Architectural Novelty",
                "accent": TEAL,
                "items": [
                    ("High Practical Feasibility", "Offloading routine crew telemetry onto LoRa keeps 1-2 W VHF/406 MHz PAs dormant, preserving multi-year LiMnO2 standby."),
                    ("Dual-Band + Alt-PNT Novelty", "Combines 2.4 GHz ToF ranging, sub-GHz steel-hull repeaters, and bridge INS/Celestial drop-zone translation into AIS Msg 14/DSC."),
                    ("Encrypted Biometric Mesh", "Wraps ECG/SpO2 triage flags in ChaCha20-Poly1305 AEAD packets before hopping across deck repeaters."),
                ],
            },
        ],
    },
    {
        "kicker": "16 / Complete Signal & Data Flow",
        "title": "End-to-End Rescue Data Pipeline (Vest to Command)",
        "cards": [
            {
                "header": "1. Onboard Mesh & Water Trigger",
                "accent": NAVY,
                "items": [
                    ("Routine LoRa Heartbeat", "SF7/2.4 GHz BLE-LoRa tracks onboard ECG/SpO2 at sub-uA sleep intervals; NFC/BLE supports closed-case self-tests."),
                    ("Water Immersion Escalation", "1.5 s saltwater debounce inflates collar, deploys antenna, unseals FO syrup, and fires encrypted MOB_ALERT via mast repeaters."),
                ],
            },
            {
                "header": "2. Mode-Selected Dispatch",
                "accent": ORANGE,
                "items": [
                    ("Covert Branch (Military)", "Waits silently for friendly CSAR interrogation -> 455 ms ChaCha20-Poly1305 burst with ID, MGRS, jamming flag, and vitals."),
                    ("Overt Branch (Public SAR)", "Bridge logs Alt-PNT drop fix -> vest broadcasts DSC Ch 70 + AIS Class M (972) + 406 MHz MEOSAR; RLS confirms receipt."),
                ],
            },
            {
                "header": "3. Homing & Extraction",
                "accent": TEAL,
                "items": [
                    ("Terminal Homing", "SAR craft combine SX1280 ToF (+/-1-3 m), 121.5 MHz/TAG DF, Mk 79 flare, IR/white strobe, and electronic siren."),
                    ("Smart Recovery", "AHC winch or horizontal Swift conveyor lifts casualty safely while medics pre-stage AED/oxygen from vitals telemetry."),
                ],
            },
        ],
    },
    {
        "kicker": "17 / Deployment Roadmap",
        "title": "Immediate Implementation & Future R&D Path",
        "cards": [
            {
                "header": "What Can Be Fielded Today",
                "accent": TEAL,
                "items": [
                    ("Certified Chassis + Modular Kit", "Pair a SOLAS/MIL-spec inflatable collar vest with external webbing pockets for 2x SeaPack pouches, Mk 79 flare, and piezo horn."),
                    ("Commercial vs. Military Stack", "Civil ships deploy CML Class M + DSC + 406 MHz RLS + ship LoRa repeaters; naval crews deploy covert/overt CSAR PLBs."),
                    ("Heat-Resilient Med Loadout", "Stock neffy nasal spray + solid antihistamines in an aerogel/18-22 C PCM vest sleeve; keep antivenoms in ship AC medical lockers."),
                ],
            },
            {
                "header": "2026+ R&D & Indian Indigenization",
                "accent": NAVY,
                "items": [
                    ("iDEX & Swavlamban PLBs", "Indigenize LPI/LPD FHSS SDR survival beacons (BEL/DRDO IRSA + PIL mandates) with low-RCS FSS wearable antennas."),
                    ("VDES & Ultra-Compact Water", "Adopt VDE-SAT S-100 messaging alongside sub-1 kg graphene-oxide and anti-scaling DSLIG desalination tech."),
                    ("Autonomous SAR Teaming", "Link vest MOB/vitals beacons directly to twin-drone YOLO thermal searchers and remote USVs for rapid autonomous pickup."),
                ],
            },
        ],
    },
]

CONTENT_TYPES = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  <Override PartName="/ppt/presProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presProps+xml"/>
  <Override PartName="/ppt/viewProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.viewProps+xml"/>
  <Override PartName="/ppt/tableStyles.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.tableStyles+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
  {slide_overrides}
</Types>"""

ROOT_RELS = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>"""

CORE_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"
                   xmlns:dc="http://purl.org/dc/elements/1.1/"
                   xmlns:dcterms="http://purl.org/dc/terms/"
                   xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>All-Domain Naval and Merchant Survival Vest</dc:title>
  <dc:creator>Antigravity</dc:creator>
</cp:coreProperties>"""

APP_XML = f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"
            xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <Application>Microsoft Office PowerPoint</Application>
  <Slides>{len(SLIDES)}</Slides>
</Properties>"""

PRES_PROPS = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentationPr xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
                  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
                  xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>"""

VIEW_PROPS = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:viewPr xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
          xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
          xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:normalViewPr><p:restoredLeft sz="15620"/><p:restoredTop sz="94660"/></p:normalViewPr>
</p:viewPr>"""

TABLE_STYLES = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>"""

THEME_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="MaritimeTheme">
  <a:themeElements>
    <a:clrScheme name="Maritime">
      <a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1>
      <a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="0B1F3A"/></a:dk2>
      <a:lt2><a:srgbClr val="F4F7FA"/></a:lt2>
      <a:accent1><a:srgbClr val="14365D"/></a:accent1>
      <a:accent2><a:srgbClr val="E85D04"/></a:accent2>
      <a:accent3><a:srgbClr val="0F766E"/></a:accent3>
      <a:accent4><a:srgbClr val="475569"/></a:accent4>
      <a:accent5><a:srgbClr val="0284C7"/></a:accent5>
      <a:accent6><a:srgbClr val="D97706"/></a:accent6>
      <a:hlink><a:srgbClr val="0284C7"/></a:hlink>
      <a:folHlink><a:srgbClr val="64748B"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="Segoe">
      <a:majorFont><a:latin typeface="Segoe UI"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>
      <a:minorFont><a:latin typeface="Segoe UI"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="Office">
      <a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>
      <a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>
      <a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
      <a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>"""

SLIDE_MASTER = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
             xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
             xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg>
      <p:bgPr>
        <a:solidFill><a:schemeClr val="lt1"/></a:solidFill>
        <a:effectLst/>
      </p:bgPr>
    </p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6"/>
  <p:sldLayoutIdLst>
    <p:sldLayoutId id="2147483649" r:id="rId1"/>
  </p:sldLayoutIdLst>
  <p:txStyles>
    <p:titleStyle>
      <a:lvl1pPr algn="l"><a:defRPr sz="3600"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill></a:defRPr></a:lvl1pPr>
    </p:titleStyle>
    <p:bodyStyle>
      <a:lvl1pPr marL="342900" indent="-342900" algn="l"><a:defRPr sz="1800"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill></a:defRPr></a:lvl1pPr>
    </p:bodyStyle>
    <p:otherStyle>
      <a:defPPr><a:defRPr lang="en-US"/></a:defPPr>
    </p:otherStyle>
  </p:txStyles>
</p:sldMaster>"""

SLIDE_MASTER_RELS = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>"""

SLIDE_LAYOUT = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
             xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
             xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
             type="blank" preserve="1">
  <p:cSld name="Blank">
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>"""

SLIDE_LAYOUT_RELS = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>"""

SLIDE_RELS = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>"""


def build() -> None:
    slide_overrides = "\n  ".join(
        f'<Override PartName="/ppt/slides/slide{i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>'
        for i in range(1, len(SLIDES) + 1)
    )
    pres_rels_items = [
        f'<Relationship Id="rId{i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide{i}.xml"/>'
        for i in range(1, len(SLIDES) + 1)
    ]
    n = len(SLIDES)
    pres_rels_items.extend([
        f'<Relationship Id="rId{n+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>',
        f'<Relationship Id="rId{n+2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/presProps" Target="presProps.xml"/>',
        f'<Relationship Id="rId{n+3}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/viewProps" Target="viewProps.xml"/>',
        f'<Relationship Id="rId{n+4}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/tableStyles" Target="tableStyles.xml"/>',
    ])
    pres_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n  '
        + "\n  ".join(pres_rels_items)
        + "\n</Relationships>"
    )
    sld_id_list = "\n    ".join(
        f'<p:sldId id="{256 + i}" r:id="rId{i}"/>' for i in range(1, len(SLIDES) + 1)
    )
    pres_xml = f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
                xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
                xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
                saveSubsetFonts="1">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId{n+1}"/></p:sldMasterIdLst>
  <p:sldIdLst>
    {sld_id_list}
  </p:sldIdLst>
  <p:sldSz cx="{SLIDE_W}" cy="{SLIDE_H}"/>
  <p:notesSz cx="{SLIDE_H}" cy="{SLIDE_W}"/>
  <p:defaultTextStyle>
    <a:defPPr><a:defRPr lang="en-US"/></a:defPPr>
  </p:defaultTextStyle>
</p:presentation>"""

    files: dict[str, str] = {
        "[Content_Types].xml": CONTENT_TYPES.format(slide_overrides=slide_overrides),
        "_rels/.rels": ROOT_RELS,
        "docProps/core.xml": CORE_XML,
        "docProps/app.xml": APP_XML,
        "ppt/_rels/presentation.xml.rels": pres_rels,
        "ppt/presentation.xml": pres_xml,
        "ppt/presProps.xml": PRES_PROPS,
        "ppt/viewProps.xml": VIEW_PROPS,
        "ppt/tableStyles.xml": TABLE_STYLES,
        "ppt/theme/theme1.xml": THEME_XML,
        "ppt/slideMasters/slideMaster1.xml": SLIDE_MASTER,
        "ppt/slideMasters/_rels/slideMaster1.xml.rels": SLIDE_MASTER_RELS,
        "ppt/slideLayouts/slideLayout1.xml": SLIDE_LAYOUT,
        "ppt/slideLayouts/_rels/slideLayout1.xml.rels": SLIDE_LAYOUT_RELS,
    }

    total = len(SLIDES)
    for idx, slide_data in enumerate(SLIDES, start=1):
        xml = make_title_slide(slide_data) if slide_data.get("type") == "title" else make_content_slide(idx, total, slide_data)
        files[f"ppt/slides/slide{idx}.xml"] = xml
        files[f"ppt/slides/_rels/slide{idx}.xml.rels"] = SLIDE_RELS

    # Validate every XML document before writing archive
    for name, content in files.items():
        ET.fromstring(content.encode("utf-8"))

    with zipfile.ZipFile(PPTX_PATH, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for name, content in files.items():
            zf.writestr(name, content.encode("utf-8"))

    print(f"Created {PPTX_PATH} with {total} validated slides ({os.path.getsize(PPTX_PATH)} bytes)")


if __name__ == "__main__":
    build()
