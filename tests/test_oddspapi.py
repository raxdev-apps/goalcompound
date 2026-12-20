import unittest
from engine import oddspapi as OP

MK = {101: dict(team=1, line=0.5, period="result", over=1),
      102: dict(team=2, line=0.5, period="result", over=1),
      103: dict(team=2, line=1.5, period="result", over=1)}
JS = {"bookmakerOdds": {
    "20bet": {"bookmakerIsActive": True, "markets": {
        "102": {"marketActive": True, "outcomes": {"1": {"players": {"0": {"active": True, "price": 1.52, "changedAt": "x"}}}}},
        "103": {"marketActive": True, "outcomes": {"1": {"players": {"0": {"active": True, "price": 2.9}}}}}}},
    "pinnacle+30": {"bookmakerIsActive": True, "markets": {
        "102": {"marketActive": True, "outcomes": {"1": {"players": {"0": {"active": True, "price": 1.47}}}}}}},
    "betfair-ex": {"bookmakerIsActive": True, "markets": {
        "102": {"marketActive": True, "outcomes": {"1": {"players": {"0": {"active": True, "price": 1.70}}}}}}},
    "bet365": {"bookmakerIsActive": True, "suspended": True, "markets": {
        "102": {"marketActive": True, "outcomes": {"1": {"players": {"0": {"active": True, "price": 1.60}}}}}}},
}}


class TestOddsPapi(unittest.TestCase):
    def test_parse_team2_over05(self):
        b = OP.parse_odds(JS, MK, 2, 0.5)
        self.assertEqual([(x["b"], x["o"]) for x in b], [("20Bet", 1.52), ("Pinnacle", 1.47)])  # brez borz in zaprtih

    def test_whitelist_and_regional_merge(self):
        js = {"bookmakerOdds": {
            "crypto.com": {"markets": {"102": {"outcomes": {"1": {"players": {"0": {"price": 1.9}}}}}}},
            "888sport.es": {"markets": {"102": {"outcomes": {"1": {"players": {"0": {"price": 1.55}}}}}}},
            "888sport": {"markets": {"102": {"outcomes": {"1": {"players": {"0": {"price": 1.50}}}}}}},
            "williamhill-nj": {"markets": {"102": {"outcomes": {"1": {"players": {"0": {"price": 1.49}}}}}}}}}
        b = OP.parse_odds(js, MK, 2, 0.5)
        self.assertEqual([(x["b"], x["o"]) for x in b], [("888Sport", 1.55), ("William Hill", 1.49)])

    def test_parse_line_and_team(self):
        self.assertEqual(OP.parse_odds(JS, MK, 2, 1.5)[0]["o"], 2.9)
        self.assertEqual(OP.parse_odds(JS, MK, 1, 0.5), [])

    def test_match_fixture(self):
        fx = [{"fixtureId": "id1", "participant1Name": "Besiktas JK", "participant2Name": "Caykur Rizespor",
               "startTime": "2026-12-20T16:00:00.000Z"}]
        f, sw = OP.match_fixture(fx, "Besiktas", "Rizespor", "2026-12-20T17:00:00+01:00")
        self.assertEqual(f["fixtureId"], "id1"); self.assertFalse(sw)
        f, sw = OP.match_fixture(fx, "Rizespor", "Besiktas", "2026-12-20T17:00:00+01:00")
        self.assertTrue(sw)
        f, _ = OP.match_fixture(fx, "Besiktas", "Rizespor", "2026-12-21T17:00:00+01:00")
        self.assertIsNone(f)

    def test_skip_simulated_and_fallback(self):
        fx = [{"fixtureId": "srl", "participant1Name": "SC Freiburg SRL", "participant2Name": "VfB Stuttgart Srl",
               "tournamentName": "Bundesliga SRL", "startTime": "2026-12-20T14:30:00.000Z"},
              {"fixtureId": "real", "participant1Name": "SC Freiburg", "participant2Name": "VfB Stuttgart",
               "tournamentName": "Bundesliga", "startTime": "2026-12-20T14:30:00.000Z"},
              {"fixtureId": "dep", "participant1Name": "RC Deportivo", "participant2Name": "Real Madrid",
               "tournamentName": "LaLiga", "startTime": "2026-12-20T20:00:00.000Z"}]
        self.assertEqual(OP.match_fixture(fx, "Freiburg", "Stuttgart", "2026-12-20T15:30:00+01:00")[0]["fixtureId"], "real")
        self.assertEqual(OP.match_fixture(fx, "La Coruna", "Real Madrid", "2026-12-20T21:00:00+01:00")[0]["fixtureId"], "dep")

    def test_no_key_does_nothing(self):
        import os
        os.environ.pop("ODDSPAPI_KEY", None)
        c = [dict(id="a", odds_state="none")]
        self.assertEqual(OP.fill(c, {}, None, "data", None), 0)


if __name__ == "__main__":
    unittest.main()
