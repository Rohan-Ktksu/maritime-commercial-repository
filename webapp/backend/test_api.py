"""FastAPI backend unit & route-handler tests (zero extra test dependencies)."""

import sys
import unittest
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from main import (  # noqa: E402
    LoRaSimRequest,
    SimulationRequest,
    download_presentation,
    health,
    overview,
    simulate_beacon,
    simulate_lora,
)


class TestFastApiBackend(unittest.TestCase):
    def test_health_and_overview(self) -> None:
        h = health()
        self.assertEqual(h["status"], "ok")

        data = overview()
        self.assertEqual(len(data["vest_hotspots"]), 6)
        self.assertEqual(len(data["designs"]), 9)
        self.assertEqual(len(data["bom_tiers"]), 3)

    def test_simulate_overt_covert_and_lora(self) -> None:
        r_overt = simulate_beacon(SimulationRequest(mode="overt", gnss_jammed=True))
        self.assertTrue(r_overt["cospas_406"]["bch1_valid"])
        self.assertTrue(r_overt["cospas_406"]["bch2_valid"])
        self.assertIn("No GNSS", r_overt["cospas_406"]["location_mode"])

        r_covert = simulate_beacon(SimulationRequest(mode="covert", heart_rate_bpm=28))
        self.assertEqual(r_covert["triage"], "CRITICAL_CARDIAC_ARREST")
        self.assertEqual(r_covert["verified_decode"]["survivor_id"], 4207)

        r_lora = simulate_lora(LoRaSimRequest(sf=12, wave_crest_m=2.0))
        self.assertGreater(r_lora["vs_sf7_energy_ratio"], 20.0)
        self.assertIsNotNone(r_lora["bridge_relay_log"])

    def test_presentation_endpoint(self) -> None:
        resp = download_presentation()
        self.assertTrue(Path(resp.path).exists())


if __name__ == "__main__":
    unittest.main()
