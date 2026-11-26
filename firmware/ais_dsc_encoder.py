"""AIS Class M (ITU-R M.1371) and VHF DSC Ch 70 (ITU-R M.493) baseband encoders.

Offline baseband simulation and verification module for the All-Domain
Survival Vest civil rescue stack. Never transmit uncertified signals over
the air on live AIS (161.975/162.025 MHz) or VHF Ch 70 (156.525 MHz) bands.
"""

from __future__ import annotations

import math
from typing import Iterable

AIS_SIXBIT_ALPHABET = "@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_ !\"#$%&'()*+,-./0123456789:;<=>?"


def _int_to_bits_msb(value: int, width: int) -> list[int]:
    return [(value >> shift) & 1 for shift in range(width - 1, -1, -1)]


def _signed_int_to_bits_msb(value: int, width: int) -> list[int]:
    return _int_to_bits_msb(value & ((1 << width) - 1), width)


def _bits_to_int_msb(bits: Iterable[int]) -> int:
    val = 0
    for b in bits:
        val = (val << 1) | (b & 1)
    return val


def validate_mob_mmsi(mmsi: int) -> None:
    """Validate 9-digit AIS-MOB MMSI format (972xxxxxx)."""
    if not (972000000 <= mmsi <= 972999999):
        raise ValueError(f"AIS Class M MOB MMSI must start with 972 (got {mmsi})")


def encode_ais_sixbit_text(text: str) -> list[int]:
    """Encode ASCII text into ITU-R M.1371 6-bit characters."""
    bits: list[int] = []
    for ch in text.upper():
        idx = AIS_SIXBIT_ALPHABET.find(ch)
        if idx < 0:
            raise ValueError(f"Unsupported AIS 6-bit character: {ch!r}")
        bits.extend(_int_to_bits_msb(idx, 6))
    return bits


def encode_ais_msg1(
    mmsi: int,
    lat_deg: float | None,
    lon_deg: float | None,
    sog_knots: float | None = 0.0,
    cog_deg: float | None = None,
    utc_second: int = 60,
    nav_status: int = 14,
    raim: bool = False,
) -> list[int]:
    """Build a 168-bit ITU-R M.1371 Message 1 Position Report for an AIS-MOB beacon."""
    validate_mob_mmsi(mmsi)
    sog_raw = 1023 if sog_knots is None else min(1022, max(0, int(round(sog_knots * 10.0))))
    cog_raw = 3600 if cog_deg is None else int(round((cog_deg % 360.0) * 10.0)) % 3600

    if lat_deg is None or lon_deg is None:
        lon_raw = 0x6791AC0  # 181 deg -> N/A
        lat_raw = 0x3412140  # 91 deg -> N/A
        pos_acc = 0
    else:
        lon_raw = int(round(lon_deg * 600000.0))
        lat_raw = int(round(lat_deg * 600000.0))
        pos_acc = 1

    bits: list[int] = []
    bits.extend(_int_to_bits_msb(1, 6))               # Message ID = 1
    bits.extend(_int_to_bits_msb(0, 2))               # Repeat indicator
    bits.extend(_int_to_bits_msb(mmsi, 30))           # User ID (972xxxxxx)
    bits.extend(_int_to_bits_msb(nav_status, 4))      # 14 = AIS-SART/MOB active
    bits.extend(_signed_int_to_bits_msb(-128, 8))     # ROT not available
    bits.extend(_int_to_bits_msb(sog_raw, 10))        # SOG
    bits.extend(_int_to_bits_msb(pos_acc, 1))         # Position accuracy
    bits.extend(_signed_int_to_bits_msb(lon_raw, 28)) # Longitude (1/10000 min)
    bits.extend(_signed_int_to_bits_msb(lat_raw, 27)) # Latitude (1/10000 min)
    bits.extend(_int_to_bits_msb(cog_raw, 12))        # COG
    bits.extend(_int_to_bits_msb(511, 9))             # True heading N/A
    bits.extend(_int_to_bits_msb(utc_second & 0x3F, 6))
    bits.extend(_int_to_bits_msb(0, 2))               # Special manoeuvre N/A
    bits.extend(_int_to_bits_msb(0, 3))               # Spare
    bits.extend(_int_to_bits_msb(1 if raim else 0, 1))
    bits.extend(_int_to_bits_msb(0, 19))              # Comm state placeholder
    assert len(bits) == 168
    return bits


def encode_ais_msg14(mmsi: int, safety_text: str = "MOB ACTIVE") -> list[int]:
    """Build an ITU-R M.1371 Message 14 Safety-Related Broadcast Message."""
    validate_mob_mmsi(mmsi)
    text_bits = encode_ais_sixbit_text(safety_text)
    if len(text_bits) > 156:
        raise ValueError("Single-slot safety text exceeds 156 bits")
    bits: list[int] = []
    bits.extend(_int_to_bits_msb(14, 6))      # Message ID = 14
    bits.extend(_int_to_bits_msb(0, 2))       # Repeat indicator
    bits.extend(_int_to_bits_msb(mmsi, 30))   # User ID
    bits.extend(_int_to_bits_msb(0, 2))       # Spare
    bits.extend(text_bits)
    return bits


def ais_crc16(payload_bits: list[int]) -> list[int]:
    """Compute ITU-R M.1371 HDLC CRC-16-CCITT (x^16 + x^12 + x^5 + 1)."""
    crc = 0xFFFF
    for bit in payload_bits:
        xor_in = bit ^ (crc & 1)
        crc >>= 1
        if xor_in:
            crc ^= 0x8408  # Reflected polynomial 0x1021
    crc ^= 0xFFFF
    # Return 16 bits LSB-first per HDLC transmission order
    return [(crc >> i) & 1 for i in range(16)]


def hdlc_bit_stuff(bits: list[int]) -> list[int]:
    """Insert a 0 after five consecutive 1 bits to prevent false 0x7E HDLC flags."""
    stuffed: list[int] = []
    ones = 0
    for b in bits:
        stuffed.append(b)
        if b == 1:
            ones += 1
            if ones == 5:
                stuffed.append(0)
                ones = 0
        else:
            ones = 0
    return stuffed


def hdlc_bit_destuff(bits: list[int]) -> list[int]:
    """Remove stuffed 0 bits inserted after five consecutive 1 bits."""
    out: list[int] = []
    ones = 0
    skip_next = False
    for b in bits:
        if skip_next:
            skip_next = False
            ones = 0
            continue
        out.append(b)
        if b == 1:
            ones += 1
            if ones == 5:
                skip_next = True
        else:
            ones = 0
    return out


def build_ais_hdlc_frame(payload_bits: list[int]) -> list[int]:
    """Assemble training ramp + HDLC start flag + stuffed (payload+CRC16) + end flag."""
    if len(payload_bits) % 8 != 0:
        pad = 8 - (len(payload_bits) % 8)
        payload_bits = payload_bits + [0] * pad
    # Byte-wise LSB-first bit reversal for HDLC serial order
    serial_payload: list[int] = []
    for i in range(0, len(payload_bits), 8):
        serial_payload.extend(reversed(payload_bits[i : i + 8]))

    fcs = ais_crc16(serial_payload)
    stuffed_body = hdlc_bit_stuff(serial_payload + fcs)
    training = [0, 1] * 12  # 24-bit preamble
    flag = [0, 1, 1, 1, 1, 1, 1, 0]
    return training + flag + stuffed_body + flag


def nrzi_encode(bits: list[int], initial_level: int = 1) -> list[int]:
    """Encode bits with NRZI: 0 toggles level (+/-1), 1 holds level."""
    level = 1 if initial_level >= 0 else -1
    out: list[int] = []
    for b in bits:
        if b == 0:
            level = -level
        out.append(level)
    return out


def generate_ais_gmsk_iq(
    frame_bits: list[int],
    sample_rate_hz: int = 38400,
    bt: float = 0.4,
) -> list[complex]:
    """Synthesize 9,600 bps BT=0.4 GMSK baseband I/Q samples from an AIS HDLC frame."""
    sps = sample_rate_hz // 9600
    nrz = nrzi_encode(frame_bits)

    # Gaussian pulse shaping kernel over 3 bit periods
    sigma = math.sqrt(math.log(2.0)) / (2.0 * math.pi * bt)
    half_len = int(1.5 * sps)
    kernel = [
        math.exp(-((k / sps) ** 2) / (2.0 * sigma * sigma))
        for k in range(-half_len, half_len + 1)
    ]
    ksum = sum(kernel)
    kernel = [k / ksum for k in kernel]

    # Upsample NRZ symbols and convolve with Gaussian kernel
    up = [0.0] * (len(nrz) * sps)
    for idx, sym in enumerate(nrz):
        for j in range(sps):
            up[idx * sps + j] = float(sym)

    # Pad and filter
    padded = [up[0]] * half_len + up + [up[-1]] * half_len
    shaped = [
        sum(padded[i + k] * kernel[k] for k in range(len(kernel)))
        for i in range(len(up))
    ]

    # Integrate instantaneous frequency (modulation index h = 0.5 -> pi/2 per bit)
    phase = 0.0
    phase_scale = (math.pi / 2.0) / sps
    iq: list[complex] = []
    for val in shaped:
        phase += val * phase_scale
        iq.append(complex(math.cos(phase), math.sin(phase)))
    return iq


# --- VHF DSC Channel 70 (ITU-R M.493) ---

def encode_dsc_symbol(info_7bit: int) -> list[int]:
    """Encode a 0..127 symbol into a 10-bit ITU-R M.493 code (7 info + 3 check bits)."""
    if not (0 <= info_7bit <= 127):
        raise ValueError("DSC symbol must be in range 0..127")
    info = [(info_7bit >> i) & 1 for i in range(7)]  # LSB-first per M.493
    ones_count = sum(info)
    check = [(ones_count >> i) & 1 for i in range(2, -1, -1)]
    return info + check


def verify_dsc_symbol(bits_10: list[int]) -> tuple[bool, int]:
    """Validate a 10-bit DSC symbol and return (is_valid, info_7bit)."""
    if len(bits_10) != 10:
        return False, 0
    info = bits_10[:7]
    expected_count = sum(info)
    rx_count = (bits_10[7] << 2) | (bits_10[8] << 1) | bits_10[9]
    val = sum((b << i) for i, b in enumerate(info))
    return (expected_count == rx_count), val


def _mmsi_to_dsc_digits(mmsi: int) -> list[int]:
    s = f"{mmsi:09d}0"  # 9-digit MMSI padded with trailing 0 to 10 digits (5 pairs)
    return [int(s[i : i + 2]) for i in range(0, 10, 2)]


def build_vhf_dsc_distress_sequence(
    mmsi: int,
    nature_of_distress: int = 107,  # Undesignated / MOB
    lat_deg: float | None = None,
    lon_deg: float | None = None,
    utc_hhmm: tuple[int, int] | None = None,
) -> list[int]:
    """Build an ITU-R M.493 VHF Ch 70 Distress Alert bit sequence with DX/RX time diversity."""
    validate_mob_mmsi(mmsi)

    # Phasing symbols (DX=125, RX=111..104)
    dx_phasing = [125] * 6
    rx_phasing = [111, 110, 109, 108, 107, 106]

    # Coordinate encoding: 5 two-digit symbols (99 99 99 99 99 when N/A)
    if lat_deg is None or lon_deg is None:
        pos_syms = [99, 99, 99, 99, 99]
    else:
        quad = (0 if lat_deg >= 0 else 2) + (0 if lon_deg >= 0 else 1)
        lat_d = int(abs(lat_deg))
        lat_m = int(round((abs(lat_deg) - lat_d) * 60.0)) % 60
        lon_d = int(abs(lon_deg))
        lon_m = int(round((abs(lon_deg) - lon_d) * 60.0)) % 60
        pos_str = f"{quad}{lat_d:02d}{lat_m:02d}{lon_d:03d}{lon_m:02d}"
        pos_syms = [int(pos_str[i : i + 2]) for i in range(0, 10, 2)]

    time_syms = [88, 88] if utc_hhmm is None else [utc_hhmm[0] % 24, utc_hhmm[1] % 60]

    info_syms = (
        [112, 112]                      # Format specifier: Distress (sent twice)
        + _mmsi_to_dsc_digits(mmsi)     # 5 MMSI digit-pair symbols
        + [nature_of_distress]          # Nature of distress
        + pos_syms                      # 5 coordinate symbols
        + time_syms                     # 2 UTC time symbols
        + [100]                         # Subsequent comms: F3E/G3E simplex VHF voice
        + [127]                         # EOS
    )

    # Modulo-2 sum Error-Check Character (ECC) over info symbols excluding format repeat/EOS
    ecc = 0
    for sym in info_syms[1:]:
        ecc ^= sym & 0x7F
    full_info = info_syms + [ecc]

    # Interleave DX and RX streams (RX delayed by 4 symbol periods / 33.33 ms)
    tx_symbols: list[int] = []
    for i in range(len(dx_phasing)):
        tx_symbols.append(dx_phasing[i])
        tx_symbols.append(rx_phasing[i])

    padded_dx = full_info + [127, 127, 127, 127]
    padded_rx = [125, 125, 125, 125] + full_info
    for dx_s, rx_s in zip(padded_dx, padded_rx):
        tx_symbols.append(dx_s)
        tx_symbols.append(rx_s)

    dot_pattern = [1, 0] * 10  # 20-bit synchronization dot pattern
    bits = list(dot_pattern)
    for sym in tx_symbols:
        bits.extend(encode_dsc_symbol(sym))
    return bits


def generate_vhf_dsc_afsk(bits: list[int], sample_rate_hz: int = 48000) -> list[float]:
    """Synthesize continuous-phase 1200 bps AFSK audio (1300 Hz = 0, 2100 Hz = 1)."""
    samples_per_bit = sample_rate_hz // 1200
    phase = 0.0
    audio: list[float] = []
    for b in bits:
        freq = 2100.0 if b == 1 else 1300.0
        dphi = 2.0 * math.pi * freq / sample_rate_hz
        for _ in range(samples_per_bit):
            phase += dphi
            audio.append(math.sin(phase))
    return audio
