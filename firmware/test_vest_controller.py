"""Unit tests for the survival vest MCU state machine, 406 MHz BCH encoder, and covert AEAD burst."""

import os
import unittest

from cryptography.exceptions import InvalidTag

from vest_controller import (
    SensorSnapshot,
    TriageCode,
    VestState,
    VestStateMachine,
    classify_vitals,
    decode_covert_burst,
    encode_cospas_144,
    encode_covert_burst,
    generate_406_baseband_iq,
    verify_cospas_bch,
)


class TestVestController(unittest.TestCase):
    def test_cospas_144_bch_roundtrip_and_error_detection(self) -> None:
        frame = encode_cospas_144(
            country_code=419,  # India MID
            protocol_code=0b010,
            beacon_id_44bits=0x123456789AB,
            lat_deg=12.9716,
            lon_deg=77.5946,
        )
        self.assertEqual(len(frame), 144)
        self.assertEqual(frame[15:24], [0, 0, 0, 1, 0, 1, 1, 1, 1])
        self.assertEqual(verify_cospas_bch(frame), (True, True))

        # Flip 1 bit in PDF-1 and 1 bit in PDF-2 -> syndromes must detect both
        corrupted = list(frame)
        corrupted[40] ^= 1
        corrupted[115] ^= 1
        self.assertEqual(verify_cospas_bch(corrupted), (False, False))

    def test_406_baseband_iq_timing_and_phase(self) -> None:
        frame = encode_cospas_144(419, 0b010, 0xABCD, None, None)
        iq = generate_406_baseband_iq(frame, sample_rate_hz=8000)
        # 160 ms CW = 1280 samples; 144 bits @ 400 bps = 360 ms = 2880 samples -> 4160 total
        self.assertEqual(len(iq), 4160)
        self.assertEqual(iq[0], complex(1.0, 0.0))
        self.assertAlmostEqual(abs(iq[-1]), 1.0, places=6)

    def test_covert_aead_burst_authentication(self) -> None:
        key = os.urandom(32)
        challenge = os.urandom(16)
        nonce, ct = encode_covert_burst(
            key_256bit=key,
            survivor_id=4207,
            challenge_nonce=challenge,
            triage=TriageCode.HYPOTHERMIC_OR_MOTIONLESS,
            lat_deg=15.3991,
            lon_deg=73.8120,
            gnss_jammed=True,
        )
        sid, lat, lon, triage, jammed = decode_covert_burst(key, nonce, ct, challenge)
        self.assertEqual(sid, 4207)
        self.assertAlmostEqual(lat, 15.3991, places=3)
        self.assertAlmostEqual(lon, 73.8120, places=3)
        self.assertEqual(triage, TriageCode.HYPOTHERMIC_OR_MOTIONLESS)
        self.assertTrue(jammed)

        with self.assertRaises(InvalidTag):
            decode_covert_burst(key, nonce, ct, b"wrong-challenge!")

    def test_zero_training_fsm_and_vitals_triage(self) -> None:
        fsm = VestStateMachine()
        dry = SensorSnapshot(
            saltwater_conductance_us=10.0,
            immersion_duration_ms=0,
            heart_rate_bpm=78,
            arrhythmia_detected=False,
            spo2_pct=98,
            skin_temp_c=36.5,
            motion_rms_g=0.25,
        )
        state, triage, actions = fsm.step(dry)
        self.assertEqual(state, VestState.STANDBY_ONBOARD)
        self.assertEqual(triage, TriageCode.STABLE_CONSCIOUS)
        self.assertEqual(actions, [])

        wet = SensorSnapshot(
            saltwater_conductance_us=1200.0,
            immersion_duration_ms=2000,
            heart_rate_bpm=30,
            arrhythmia_detected=True,
            spo2_pct=79,
            skin_temp_c=32.5,
            motion_rms_g=0.01,
            covert_mode_enabled=False,
        )
        state, triage, actions = fsm.step(wet)
        self.assertEqual(state, VestState.ACTIVE_OVERT_SAR)
        self.assertEqual(triage, TriageCode.CRITICAL_CARDIAC_ARREST)
        self.assertIn("INFLATE_SELF_RIGHTING_COLLAR", actions)
        self.assertIn("RELEASE_AUTOMATIC_FO_SYRUP_SEAL", actions)


if __name__ == "__main__":
    unittest.main()
