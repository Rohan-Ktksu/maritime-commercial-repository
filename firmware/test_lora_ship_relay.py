"""Unit tests for LoRa Time-on-Air, Fresnel clearance, and multi-hop MOB relay."""

import os
import unittest

from cryptography.exceptions import InvalidTag

from lora_ship_relay import (
    BridgeRelayGateway,
    LoRaMeshNode,
    calculate_lora_toa,
    decrypt_lora_mesh_payload,
    encrypt_lora_mesh_payload,
    has_wave_fresnel_clearance,
)
from vest_controller import TriageCode


class TestLoRaShipRelay(unittest.TestCase):
    def test_lora_toa_and_sf12_energy_penalty(self) -> None:
        sf7 = calculate_lora_toa(payload_bytes=10, sf=7, bw_hz=125_000, cr_index=1)
        sf12 = calculate_lora_toa(payload_bytes=10, sf=12, bw_hz=125_000, cr_index=1)
        self.assertFalse(sf7.ldro)
        self.assertTrue(sf12.ldro)
        self.assertAlmostEqual(sf7.toa_ms, 41.22, delta=0.1)
        self.assertAlmostEqual(sf12.toa_ms, 991.23, delta=0.1)
        self.assertGreater(sf12.energy_mas / sf7.energy_mas, 24.0)

    def test_over_water_wave_fresnel_clearance(self) -> None:
        # Elevated ship repeater (18 m) vs. vest (0.3 m) at 1.5 km in 2 m waves clears 60% Fresnel
        self.assertTrue(
            has_wave_fresnel_clearance(
                distance_m=1500.0,
                freq_hz=868e6,
                vest_antenna_m=0.3,
                ship_repeater_m=18.0,
                wave_crest_m=2.0,
            )
        )
        # Low small-boat antenna (1.5 m) at 5 km in 3 m swells loses Fresnel clearance
        self.assertFalse(
            has_wave_fresnel_clearance(
                distance_m=5000.0,
                freq_hz=868e6,
                vest_antenna_m=0.3,
                ship_repeater_m=1.5,
                wave_crest_m=3.0,
            )
        )

    def test_multi_hop_steel_hull_relay_and_bridge_alt_pnt(self) -> None:
        key = os.urandom(32)
        pkt = encrypt_lora_mesh_payload(
            mesh_key=key,
            packet_id=101,
            src_crew_id=77,
            msg_type=2,  # MOB_ALERT
            triage=TriageCode.HYPOTHERMIC_OR_MOTIONLESS,
            heart_rate_bpm=46,
            spo2_pct=88,
            ttl=3,
        )

        # Port repeater -> Mast repeater -> Bridge gateway (loop prevented on duplicate)
        port_rep = LoRaMeshNode("PORT_DECK_1")
        mast_rep = LoRaMeshNode("MAST_TOP")
        bridge = BridgeRelayGateway(mesh_key=key, ship_alt_pnt_lat=15.3991, ship_alt_pnt_lon=73.8120)

        hop1 = port_rep.receive_and_forward(pkt)
        self.assertIsNotNone(hop1)
        self.assertIsNone(port_rep.receive_and_forward(pkt))  # duplicate suppressed

        hop2 = mast_rep.receive_and_forward(hop1)
        self.assertIsNotNone(hop2)
        self.assertEqual(hop2.hop_count, 2)

        record = bridge.ingest(hop2)
        self.assertIsNotNone(record)
        self.assertEqual(record["msg_type"], "MOB_ALERT")
        self.assertEqual(record["hops"], 2)
        self.assertEqual(record["drop_lat"], 15.3991)
        self.assertEqual(len(bridge.logged_incidents), 1)

        with self.assertRaises(InvalidTag):
            decrypt_lora_mesh_payload(os.urandom(32), hop2)


if __name__ == "__main__":
    unittest.main()
