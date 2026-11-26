"""Unit tests for AIS Class M (ITU-R M.1371) and VHF DSC Ch 70 (ITU-R M.493)."""

import unittest

from ais_dsc_encoder import (
    ais_crc16,
    build_ais_hdlc_frame,
    build_vhf_dsc_distress_sequence,
    encode_ais_msg1,
    encode_ais_msg14,
    encode_dsc_symbol,
    generate_ais_gmsk_iq,
    generate_vhf_dsc_afsk,
    hdlc_bit_destuff,
    hdlc_bit_stuff,
    verify_dsc_symbol,
)


class TestAisAndVhfDsc(unittest.TestCase):
    def test_ais_msg1_and_msg14_lengths_and_mmsi_prefix(self) -> None:
        mmsi = 972123456
        msg1 = encode_ais_msg1(mmsi=mmsi, lat_deg=12.9716, lon_deg=77.5946)
        self.assertEqual(len(msg1), 168)

        msg14 = encode_ais_msg14(mmsi=mmsi, safety_text="MOB ACTIVE")
        # 6 + 2 + 30 + 2 + 10*6 = 100 bits
        self.assertEqual(len(msg14), 100)

        with self.assertRaises(ValueError):
            encode_ais_msg1(mmsi=419000001, lat_deg=None, lon_deg=None)

    def test_ais_crc16_stuffing_and_gmsk_envelope(self) -> None:
        msg1 = encode_ais_msg1(mmsi=972555111, lat_deg=None, lon_deg=None)
        frame = build_ais_hdlc_frame(msg1)
        # Training (24) + Start Flag (8) + End Flag (8)
        self.assertEqual(frame[24:32], [0, 1, 1, 1, 1, 1, 1, 0])
        self.assertEqual(frame[-8:], [0, 1, 1, 1, 1, 1, 1, 0])

        # Verify bit-stuffing round-trip and CRC-16 check
        stuffed_body = frame[32:-8]
        destuffed = hdlc_bit_destuff(stuffed_body)
        payload, rx_fcs = destuffed[:-16], destuffed[-16:]
        self.assertEqual(ais_crc16(payload), rx_fcs)

        # Verify GMSK constant envelope
        iq = generate_ais_gmsk_iq(frame, sample_rate_hz=38400)
        self.assertEqual(len(iq), len(frame) * 4)
        self.assertAlmostEqual(abs(iq[0]), 1.0, places=6)
        self.assertAlmostEqual(abs(iq[-1]), 1.0, places=6)

        # Confirm bit-stuffing inserts 0 after five 1s
        self.assertEqual(hdlc_bit_stuff([1, 1, 1, 1, 1, 1]), [1, 1, 1, 1, 1, 0, 1])

    def test_vhf_dsc_10bit_check_and_afsk_synthesis(self) -> None:
        for sym in (0, 88, 99, 107, 112, 125, 127):
            enc = encode_dsc_symbol(sym)
            self.assertEqual(len(enc), 10)
            ok, dec = verify_dsc_symbol(enc)
            self.assertTrue(ok)
            self.assertEqual(dec, sym)

        # Single bit flip must fail 10-bit symbol verification
        corrupted = encode_dsc_symbol(112)
        corrupted[3] ^= 1
        ok, _ = verify_dsc_symbol(corrupted)
        self.assertFalse(ok)

        bits = build_vhf_dsc_distress_sequence(mmsi=972123456, lat_deg=15.3991, lon_deg=73.8120)
        self.assertGreater(len(bits), 400)
        afsk = generate_vhf_dsc_afsk(bits, sample_rate_hz=48000)
        # 48000 / 1200 = 40 samples per bit
        self.assertEqual(len(afsk), len(bits) * 40)
        self.assertLessEqual(max(abs(x) for x in afsk), 1.000001)


if __name__ == "__main__":
    unittest.main()
