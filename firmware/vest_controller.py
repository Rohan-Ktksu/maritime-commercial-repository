"""Software and dual-core MCU reference architecture for the All-Domain Survival Vest.

Note: RF baseband waveforms generated here are for offline simulation,
verification, and shielded-loopback testing only. Never transmit on
protected 406 MHz / AIS / DSC SAR bands without type-approved hardware.
"""

from __future__ import annotations

import math
import os
import struct
from dataclasses import dataclass
from enum import Enum, auto
from typing import Iterable

from cryptography.hazmat.primitives.ciphers.aead import ChaCha20Poly1305

# Cospas-Sarsat C/S T.001 Annex B BCH generator polynomials
# BCH-1 (82,61): g1(X) = X^21 + X^18 + X^17 + X^15 + X^14 + X^12 + X^11 + X^8 + X^7 + X^6 + X^5 + X + 1
BCH1_POLY = 0b1001101101100111100011
BCH1_DEG = 21

# BCH-2 (38,26): g2(X) = X^12 + X^11 + X^8 + X^7 + X^6 + X^5 + X + 1
BCH2_POLY = 0b1100111100011
BCH2_DEG = 12


class VestState(Enum):
    STANDBY_ONBOARD = auto()
    IMMERSION_DEBOUNCE = auto()
    ACTIVE_OVERT_SAR = auto()
    ACTIVE_COVERT_CSAR = auto()


class TriageCode(Enum):
    STABLE_CONSCIOUS = 0
    INJURED_OR_EXHAUSTED = 1
    HYPOTHERMIC_OR_MOTIONLESS = 2
    CRITICAL_CARDIAC_ARREST = 3


@dataclass(frozen=True)
class SensorSnapshot:
    saltwater_conductance_us: float  # > 500 uS indicates seawater immersion
    immersion_duration_ms: int
    heart_rate_bpm: int
    arrhythmia_detected: bool
    spo2_pct: int
    skin_temp_c: float
    motion_rms_g: float
    lat_deg: float | None = None
    lon_deg: float | None = None
    covert_mode_enabled: bool = False


def classify_vitals(snap: SensorSnapshot) -> TriageCode:
    """Classify survivor physiological state from dry-contact ECG, PPG, and IMU."""
    if snap.arrhythmia_detected or snap.heart_rate_bpm <= 30 or snap.heart_rate_bpm >= 180 or snap.spo2_pct < 82:
        return TriageCode.CRITICAL_CARDIAC_ARREST
    if snap.skin_temp_c < 33.0 or snap.motion_rms_g < 0.03:
        return TriageCode.HYPOTHERMIC_OR_MOTIONLESS
    if snap.spo2_pct < 92 or snap.heart_rate_bpm > 130:
        return TriageCode.INJURED_OR_EXHAUSTED
    return TriageCode.STABLE_CONSCIOUS


def bch_remainder(data_int: int, data_bits: int, poly: int, deg: int) -> int:
    """Compute systematic BCH parity bits over GF(2) using MSB-first bit ordering."""
    dividend = data_int << deg
    for bit_pos in range(data_bits + deg - 1, deg - 1, -1):
        if (dividend >> bit_pos) & 1:
            dividend ^= poly << (bit_pos - deg)
    return dividend & ((1 << deg) - 1)


def encode_cospas_144(
    country_code: int,
    protocol_code: int,
    beacon_id_44bits: int,
    lat_deg: float | None,
    lon_deg: float | None,
    homing_121_5: bool = True,
    internal_gnss: bool = True,
) -> list[int]:
    """Build a C/S T.001 144-bit long message frame with BCH-1 and BCH-2 parity."""
    if not (0 <= country_code <= 0x3FF):
        raise ValueError("country_code must fit in 10 bits")
    if not (0 <= protocol_code <= 0x7):
        raise ValueError("protocol_code must fit in 3 bits")

    # Bits 1-15: bit sync (all 1s); Bits 16-24: normal frame sync 000101111
    sync_bits = [1] * 15 + [0, 0, 0, 1, 0, 1, 1, 1, 1]

    # PDF-1 (61 bits: bit 25 format=1 + bit 26 protocol=0 + 59 payload bits)
    aux_2bit = 0b01 if homing_121_5 else 0b00
    pdf1_int = (
        (1 << 60)
        | (0 << 59)
        | ((country_code & 0x3FF) << 49)
        | ((protocol_code & 0x7) << 46)
        | ((beacon_id_44bits & ((1 << 44) - 1)) << 2)
        | aux_2bit
    )
    bch1 = bch_remainder(pdf1_int, 61, BCH1_POLY, BCH1_DEG)

    # PDF-2 (26 bits: GNSS source + 121.5 flag + coarse/encoded lat & lon or default)
    if lat_deg is not None and lon_deg is not None:
        lat_sign = 1 if lat_deg < 0 else 0
        lon_sign = 1 if lon_deg < 0 else 0
        lat_q = min(1023, int(round(abs(lat_deg) / 90.0 * 1023.0)))
        lon_q = min(2047, int(round(abs(lon_deg) / 180.0 * 2047.0)))
        pos_valid = 1
    else:
        lat_sign = lon_sign = lat_q = lon_q = 0
        pos_valid = 0

    pdf2_int = (
        ((1 if internal_gnss and pos_valid else 0) << 25)
        | ((1 if homing_121_5 else 0) << 24)
        | (pos_valid << 23)
        | (lat_sign << 22)
        | ((lat_q & 0x3FF) << 12)
        | (lon_sign << 11)
        | (lon_q & 0x7FF)
    )
    bch2 = bch_remainder(pdf2_int, 26, BCH2_POLY, BCH2_DEG)

    def to_bits(val: int, width: int) -> list[int]:
        return [(val >> i) & 1 for i in range(width - 1, -1, -1)]

    frame = sync_bits + to_bits(pdf1_int, 61) + to_bits(bch1, 21) + to_bits(pdf2_int, 26) + to_bits(bch2, 12)
    assert len(frame) == 144
    return frame


def verify_cospas_bch(frame: Iterable[int]) -> tuple[bool, bool]:
    """Verify BCH-1 (bits 25..106) and BCH-2 (bits 107..144) syndromes equal zero."""
    bits = list(frame)
    if len(bits) != 144:
        raise ValueError("Expected 144 bits")

    def bits_to_int(sl: list[int]) -> int:
        v = 0
        for b in sl:
            v = (v << 1) | (b & 1)
        return v

    block1 = bits_to_int(bits[24:106])  # 82 bits
    block2 = bits_to_int(bits[106:144])  # 38 bits
    syn1 = bch_remainder(block1 >> BCH1_DEG, 61, BCH1_POLY, BCH1_DEG) ^ (block1 & ((1 << BCH1_DEG) - 1))
    syn2 = bch_remainder(block2 >> BCH2_DEG, 26, BCH2_POLY, BCH2_DEG) ^ (block2 & ((1 << BCH2_DEG) - 1))
    return (syn1 == 0, syn2 == 0)


def generate_406_baseband_iq(frame: list[int], sample_rate_hz: int = 8000) -> list[complex]:
    """Synthesize baseband I/Q for 160 ms CW preamble + 400 bps Biphase-L (+/-1.1 rad)."""
    cw_samples = int(round(0.160 * sample_rate_hz))
    iq: list[complex] = [complex(1.0, 0.0)] * cw_samples
    samples_per_bit = sample_rate_hz // 400
    half_bit = samples_per_bit // 2
    dev = 1.1  # radians (+/- 1.1 rad per C/S T.001)

    for bit in frame:
        # Biphase-L: bit 1 -> +dev then -dev; bit 0 -> -dev then +dev
        p1, p2 = (dev, -dev) if bit == 1 else (-dev, dev)
        s1 = complex(math.cos(p1), math.sin(p1))
        s2 = complex(math.cos(p2), math.sin(p2))
        iq.extend([s1] * half_bit)
        iq.extend([s2] * (samples_per_bit - half_bit))
    return iq


def encode_covert_burst(
    key_256bit: bytes,
    survivor_id: int,
    challenge_nonce: bytes,
    triage: TriageCode,
    lat_deg: float,
    lon_deg: float,
    gnss_jammed: bool,
) -> tuple[bytes, bytes]:
    """Encrypt an LPI/LPD CSAR interrogation reply using ChaCha20-Poly1305 AEAD."""
    if len(key_256bit) != 32:
        raise ValueError("Requires 256-bit symmetric key")
    aead = ChaCha20Poly1305(key_256bit)
    nonce = os.urandom(12)
    flags = (triage.value & 0x03) | ((1 if gnss_jammed else 0) << 2)
    plaintext = struct.pack("!IffB", survivor_id, lat_deg, lon_deg, flags)
    ciphertext = aead.encrypt(nonce, plaintext, associated_data=challenge_nonce)
    return nonce, ciphertext


def decode_covert_burst(
    key_256bit: bytes,
    nonce: bytes,
    ciphertext: bytes,
    challenge_nonce: bytes,
) -> tuple[int, float, float, TriageCode, bool]:
    """Authenticate and decrypt a covert CSAR burst on the rescue receiver."""
    aead = ChaCha20Poly1305(key_256bit)
    plaintext = aead.decrypt(nonce, ciphertext, associated_data=challenge_nonce)
    survivor_id, lat_deg, lon_deg, flags = struct.unpack("!IffB", plaintext)
    triage = TriageCode(flags & 0x03)
    gnss_jammed = bool((flags >> 2) & 0x01)
    return survivor_id, lat_deg, lon_deg, triage, gnss_jammed


class VestStateMachine:
    """Zero-training autonomous rescue FSM running on the dual-core MCU."""

    def __init__(self) -> None:
        self.state = VestState.STANDBY_ONBOARD
        self.actions_triggered: list[str] = []

    def step(self, snap: SensorSnapshot) -> tuple[VestState, TriageCode, list[str]]:
        triage = classify_vitals(snap)
        immersed = snap.saltwater_conductance_us >= 500.0

        if self.state == VestState.STANDBY_ONBOARD and immersed:
            self.state = VestState.IMMERSION_DEBOUNCE
        if self.state == VestState.IMMERSION_DEBOUNCE and immersed and snap.immersion_duration_ms >= 1500:
            self.state = VestState.ACTIVE_COVERT_CSAR if snap.covert_mode_enabled else VestState.ACTIVE_OVERT_SAR
            self.actions_triggered = [
                "INFLATE_SELF_RIGHTING_COLLAR",
                "RELEASE_AUTOMATIC_FO_SYRUP_SEAL",
                "ENABLE_AUDIO_VOICE_GUIDE",
                "ARM_DUAL_SPECTRUM_STROBE",
                "START_VITALS_TRIAGE_TELEMETRY",
            ]
        elif self.state in (VestState.ACTIVE_OVERT_SAR, VestState.ACTIVE_COVERT_CSAR):
            desired = VestState.ACTIVE_COVERT_CSAR if snap.covert_mode_enabled else VestState.ACTIVE_OVERT_SAR
            self.state = desired

        return self.state, triage, list(self.actions_triggered)
