"""LoRa shipboard mesh, ToA/energy model, over-water Fresnel check, and Alt-PNT bridge relay.

Models STM32WL / SX1262 (sub-GHz) and SX1280 (2.4 GHz ToF) trade-offs for
steel-hulled ships, implementing authenticated hop-limited MOB forwarding.
"""

from __future__ import annotations

import math
import os
import struct
from dataclasses import dataclass, field

from cryptography.hazmat.primitives.ciphers.aead import ChaCha20Poly1305

from vest_controller import TriageCode


@dataclass(frozen=True)
class LoRaLinkMetrics:
    sf: int
    bw_hz: int
    payload_bytes: int
    ldro: bool
    t_symbol_ms: float
    t_preamble_ms: float
    n_payload_symbols: int
    toa_ms: float
    energy_mas: float


def calculate_lora_toa(
    payload_bytes: int,
    sf: int = 7,
    bw_hz: int = 125_000,
    cr_index: int = 1,
    n_preamble: int = 8,
    explicit_header: bool = True,
    crc_enabled: bool = True,
    tx_current_ma: float = 118.0,
) -> LoRaLinkMetrics:
    """Compute Semtech SX1262 Time-on-Air (ms) and pulse charge drain (mAs)."""
    if not (7 <= sf <= 12):
        raise ValueError("Spreading factor must be 7..12")
    if not (1 <= cr_index <= 4):
        raise ValueError("cr_index must be 1..4 (CR 4/5..4/8)")

    t_sym_ms = (2**sf / bw_hz) * 1000.0
    t_pre_ms = (n_preamble + 4.25) * t_sym_ms
    de = 1 if (bw_hz == 125_000 and sf >= 11) else 0
    h = 0 if explicit_header else 1
    crc = 1 if crc_enabled else 0

    num = 8 * payload_bytes - 4 * sf + 28 + 16 * crc - 20 * h
    den = 4 * (sf - 2 * de)
    n_pay = 8 + max(math.ceil(num / den) * (cr_index + 4), 0)
    toa_ms = t_pre_ms + n_pay * t_sym_ms
    energy_mas = tx_current_ma * (toa_ms / 1000.0)
    return LoRaLinkMetrics(
        sf=sf,
        bw_hz=bw_hz,
        payload_bytes=payload_bytes,
        ldro=bool(de),
        t_symbol_ms=round(t_sym_ms, 3),
        t_preamble_ms=round(t_pre_ms, 3),
        n_payload_symbols=n_pay,
        toa_ms=round(toa_ms, 2),
        energy_mas=round(energy_mas, 2),
    )


def fresnel_first_radius_m(distance_m: float, freq_hz: float) -> float:
    """Compute midpoint 1st Fresnel zone radius (m) over sea surface."""
    c = 299_792_458.0
    wavelength = c / freq_hz
    return 0.5 * math.sqrt(wavelength * distance_m)


def has_wave_fresnel_clearance(
    distance_m: float,
    freq_hz: float,
    vest_antenna_m: float,
    ship_repeater_m: float,
    wave_crest_m: float,
    min_clearance_ratio: float = 0.60,
) -> bool:
    """Check if midpoint line-of-sight clears wave crests by >=60% of 1st Fresnel radius."""
    r_earth = 6_371_000.0
    earth_bulge_m = (distance_m**2) / (8.0 * r_earth * (4.0 / 3.0))
    midpoint_los_m = 0.5 * (vest_antenna_m + ship_repeater_m) - earth_bulge_m
    r1 = fresnel_first_radius_m(distance_m, freq_hz)
    return (midpoint_los_m - wave_crest_m) >= (min_clearance_ratio * r1)


@dataclass(frozen=True)
class LoRaMeshPacket:
    packet_id: int
    src_crew_id: int
    msg_type: int  # 1 = CREW_HEARTBEAT, 2 = MOB_ALERT
    ttl: int
    hop_count: int
    nonce: bytes
    ciphertext: bytes

    def next_hop(self) -> LoRaMeshPacket:
        return LoRaMeshPacket(
            packet_id=self.packet_id,
            src_crew_id=self.src_crew_id,
            msg_type=self.msg_type,
            ttl=self.ttl - 1,
            hop_count=self.hop_count + 1,
            nonce=self.nonce,
            ciphertext=self.ciphertext,
        )


def encrypt_lora_mesh_payload(
    mesh_key: bytes,
    packet_id: int,
    src_crew_id: int,
    msg_type: int,
    triage: TriageCode,
    heart_rate_bpm: int,
    spo2_pct: int,
    ttl: int = 3,
) -> LoRaMeshPacket:
    """Encrypt compact crew vitals / MOB alert for hop-limited steel-hull relay."""
    if len(mesh_key) != 32:
        raise ValueError("mesh_key must be 32 bytes")
    aead = ChaCha20Poly1305(mesh_key)
    nonce = os.urandom(12)
    aad = struct.pack("!IIB", packet_id, src_crew_id, msg_type)
    plaintext = struct.pack("!BBB", triage.value, heart_rate_bpm & 0xFF, spo2_pct & 0xFF)
    ct = aead.encrypt(nonce, plaintext, associated_data=aad)
    return LoRaMeshPacket(
        packet_id=packet_id,
        src_crew_id=src_crew_id,
        msg_type=msg_type,
        ttl=ttl,
        hop_count=0,
        nonce=nonce,
        ciphertext=ct,
    )


def decrypt_lora_mesh_payload(
    mesh_key: bytes,
    pkt: LoRaMeshPacket,
) -> tuple[TriageCode, int, int]:
    """Authenticate and decrypt a received LoRa mesh packet."""
    aead = ChaCha20Poly1305(mesh_key)
    aad = struct.pack("!IIB", pkt.packet_id, pkt.src_crew_id, pkt.msg_type)
    pt = aead.decrypt(pkt.nonce, pkt.ciphertext, associated_data=aad)
    triage_val, hr, spo2 = struct.unpack("!BBB", pt)
    return TriageCode(triage_val), hr, spo2


@dataclass
class LoRaMeshNode:
    """Deck repeater or wearable relay node with deduplication and TTL control."""

    node_id: str
    seen_packets: set[tuple[int, int]] = field(default_factory=set)

    def receive_and_forward(self, pkt: LoRaMeshPacket) -> LoRaMeshPacket | None:
        key = (pkt.src_crew_id, pkt.packet_id)
        if key in self.seen_packets:
            return None
        self.seen_packets.add(key)
        if pkt.ttl <= 0:
            return None
        return pkt.next_hop()


@dataclass
class BridgeRelayGateway:
    """Bridge node binding LoRa MOB alerts to ship Alt-PNT coordinates."""

    mesh_key: bytes
    ship_alt_pnt_lat: float
    ship_alt_pnt_lon: float
    logged_incidents: list[dict] = field(default_factory=list)
    seen_packets: set[tuple[int, int]] = field(default_factory=set)

    def ingest(self, pkt: LoRaMeshPacket) -> dict | None:
        key = (pkt.src_crew_id, pkt.packet_id)
        if key in self.seen_packets:
            return None
        self.seen_packets.add(key)
        triage, hr, spo2 = decrypt_lora_mesh_payload(self.mesh_key, pkt)
        record = {
            "crew_id": pkt.src_crew_id,
            "packet_id": pkt.packet_id,
            "msg_type": "MOB_ALERT" if pkt.msg_type == 2 else "HEARTBEAT",
            "hops": pkt.hop_count,
            "triage": triage.name,
            "heart_rate_bpm": hr,
            "spo2_pct": spo2,
            "drop_lat": self.ship_alt_pnt_lat,
            "drop_lon": self.ship_alt_pnt_lon,
        }
        if pkt.msg_type == 2:
            self.logged_incidents.append(record)
        return record
