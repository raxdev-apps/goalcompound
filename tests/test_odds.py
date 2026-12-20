"""Kvote stavnic: umetni odgovori, brez omrežja in brez porabe kreditov."""
import unittest
from datetime import date

from engine import config as C
from engine import sources as S
from engine import run as R
from engine.select import attach_odds, rank_and_pick

# odgovor iz preizkusa 14. 12. (Juventus – Monza, eu+uk): Pinnacle samo glavna linija, Betway vse linije
PRIMARY = {"bookmakers": [{"key": "betway", "title": "Betway", "markets": [{"key": "alternate_team_totals", "last_update": "2026-12-14T09:59:00Z", "outcomes": [
    {"name": "Over", "description": "Juventus", "point": 1.5, "price": 1.5},
    {"name": "Over", "description": "Juventus", "point": 2.5, "price": 2.5},
    {"name": "Over", "description": "Monza", "point": 0.5, "price": 1.80}]}]}]}
SECONDARY = {"bookmakers": [
    {"key": "pinnacle", "title": "Pinnacle", "markets": [{"key": "team_totals", "outcomes": [
        {"name": "Over", "description": "Juventus", "point": 2.5, "price": 2.63},
        {"name": "Over", "description": "Monza", "point": 0.5, "price": 1.83},
        {"name": "Under", "description": "Monza", "point": 0.5, "price": 2.03}]}]},
    {"key": "betway", "title": "Betway", "markets": [{"key": "team_totals", "outcomes": [
        {"name": "Over", "description": "Monza", "point": 0.5, "price": 1.78}]}]}]}
EVENTS = [{"id": "ev-juv", "home_team": "Juventus", "away_team": "Monza", "commence_time": "2026-12-14T19:45:00Z"},
          {"id": "ev-gaz", "home_team": "Gazişehir Gaziantep", "away_team": "Besiktas JK", "commence_time": "2026-12-14T17:00:00Z"}]


def cand(cid, home, away, team, side, line, p, league="I1", ko="2026-12-14T20:45:00+01:00"):
    from engine.select import required_odds
    return dict(id=cid, date=ko[:10], kickoff=ko, league=league, home=home, away=away, market="TO15" if line == 1.5 else "UD05",
                line=line, side=side, team=team, p=p, fair_odds=round(1 / p, 2), min_odds=required_odds(p),
                odds=None, edge=None, status="check", focus_bonus=0.0, odds_api_id=None)


class FakeCredits(S.Credits):
    def __init__(self, rem=423):
        super().__init__({"odds_api_remaining": rem, "cb": {"d": "2026-12-14", "b": 20, "p": 0, "s": 0}})
        self.calls = []


class TestMatching(unittest.TestCase):
    def test_names(self):
        self.assertTrue(S.team_close("Besiktas", "Besiktas JK"))
        self.assertTrue(S.team_close("Gaziantep", "Gazişehir Gaziantep"))
        self.assertFalse(S.team_close("Inter", "Internacional Porto"[:3]))   # prekratko za vsebovanje
        self.assertFalse(S.team_close("Roma", "Lazio"))

    def test_event_and_kickoff(self):
        ev = S.match_event(EVENTS, "Gaziantep", "Besiktas", "2026-12-14T18:00:00+01:00")
        self.assertEqual(ev["id"], "ev-gaz")
        self.assertIsNone(S.match_event(EVENTS, "Gaziantep", "Besiktas", "2026-12-16T18:00:00+01:00"))


class TestBooks(unittest.TestCase):
    def test_parse_and_merge_keeps_higher(self):
        a = S.parse_books(SECONDARY, "Monza", 0.5, "team_totals")
        b = S.parse_books(PRIMARY, "Monza", 0.5, "alternate_team_totals")
        m = S.merge_books(a, b)
        self.assertEqual([(x["b"], x["o"]) for x in m], [("Pinnacle", 1.83), ("Betway", 1.80)])   # Betway: 1.80 > 1.78
        self.assertEqual(S.parse_books(SECONDARY, "Juventus", 1.5, "team_totals"), [])           # glavna linija je 2.5

    def test_limit_ten(self):
        rows = [dict(b=f"B{i}", o=1.3 + i / 100, m="x", t=None) for i in range(14)]
        self.assertEqual(len(S.merge_books(rows, limit=10)), 10)


class TestStates(unittest.TestCase):
    def test_confirmed_rejected_suspicious(self):
        c = attach_odds(cand("a", "Juventus", "Monza", "Juventus", "H", 1.5, 0.6983), [dict(b="Betway", o=1.5, m="x", t=None)])
        self.assertEqual(c["status"], "confirmed")                     # 0.6983 × 1.50 − 1 = +4.7 %
        self.assertAlmostEqual(c["books"][0]["e"], 0.0475, places=3)
        c = attach_odds(cand("b", "Juventus", "Monza", "Juventus", "H", 1.5, 0.6983), [dict(b="X", o=1.45, m="x", t=None)])
        self.assertEqual(c["status"], "rejected")                      # samo kandidat
        c = attach_odds(cand("c", "A", "B", "A", "H", 1.5, 0.60),
                        [dict(b="Sus", o=2.40, m="x", t=None), dict(b="Ok", o=1.75, m="x", t=None)])
        self.assertTrue(c["books"][0].get("sus"))
        self.assertEqual((c["book"], c["status"]), ("Ok", "confirmed"))   # sumljiva kvota ne šteje za najboljšo
        c = attach_odds(cand("d", "A", "B", "A", "H", 1.5, 0.60), [])
        self.assertEqual((c["status"], c["odds_state"]), ("check", "none"))

    def test_rejected_stays_visible(self):
        c1 = attach_odds(cand("x1", "A", "B", "A", "H", 1.5, 0.70), [dict(b="X", o=1.40, m="x", t=None)])
        c2 = attach_odds(cand("x2", "C", "D", "C", "H", 1.5, 0.70), [dict(b="X", o=1.55, m="x", t=None)])
        picks = rank_and_pick([c1, c2])
        self.assertEqual([p["id"] for p in picks], ["x2", "x1"])


class TestLookup(unittest.TestCase):
    def setUp(self):
        self.key, C.ODDS_API_KEY = C.ODDS_API_KEY, "test"
        self.calls = []
        self.orig = (R.fetch_event_market, R.odds_api_events, R.sport_key)

        def fake_fetch(sk, ev_id, market, credits, regions=None):
            self.calls.append((ev_id, market))
            credits.state["odds_api_remaining"] -= 2
            credits.note(f"odds:{market}", 2)
            if ev_id == "ev-gaz":
                return {"bookmakers": []}
            return PRIMARY if market == C.TT_PRIMARY else SECONDARY
        R.fetch_event_market = fake_fetch
        R.odds_api_events = lambda sk, cr: EVENTS
        R.sport_key = lambda lg: "soccer_x"

    def tearDown(self):
        C.ODDS_API_KEY = self.key
        R.fetch_event_market, R.odds_api_events, R.sport_key = self.orig

    def test_one_call_per_event_and_secondary(self):
        cr = FakeCredits()
        meta = cr.state
        cs = [cand("juv", "Juventus", "Monza", "Juventus", "H", 1.5, 0.6983),
              cand("mon", "Juventus", "Monza", "Monza", "A", 0.5, 0.58),
              cand("bes", "Gaziantep", "Besiktas", "Besiktas", "A", 1.5, 0.6563, league="T1", ko="2026-12-14T18:00:00+01:00")]
        R.lookup_odds(cs, meta, cr, date(2026, 12, 14), prev_picks=[])
        by = {c["id"]: c for c in cs}
        self.assertEqual(by["juv"]["status"], "confirmed")
        self.assertEqual([b["b"] for b in by["mon"]["books"]], ["Pinnacle", "Betway"])
        self.assertEqual(by["bes"]["odds_state"], "none")            # tekma najdena, a ni ponudbe
        self.assertEqual(self.calls.count(("ev-juv", C.TT_PRIMARY)), 1)   # en klic za obe ekipi tekme
        self.assertEqual(self.calls.count(("ev-juv", C.TT_SECONDARY)), 1)
        self.assertEqual(meta["usage"]["2026-12-14"]["odds"], 2 * len(self.calls))

    def test_rerun_same_day_costs_nothing(self):
        cr = FakeCredits()
        cs = [cand("juv", "Juventus", "Monza", "Juventus", "H", 1.5, 0.6983)]
        R.lookup_odds(cs, cr.state, cr, date(2026, 12, 14), prev_picks=[])
        n = len(self.calls)
        again = [cand("juv", "Juventus", "Monza", "Juventus", "H", 1.5, 0.6983)]
        R.lookup_odds(again, cr.state, cr, date(2026, 12, 14), prev_picks=cs)
        self.assertEqual(len(self.calls), n)
        self.assertEqual(again[0]["status"], "confirmed")

    def test_budget_and_reserve(self):
        cr = FakeCredits(rem=C.CREDIT_RESERVE + 1)                  # pod rezervo ni klicev
        cs = [cand("juv", "Juventus", "Monza", "Juventus", "H", 1.5, 0.6983)]
        R.lookup_odds(cs, cr.state, cr, date(2026, 12, 14), prev_picks=[])
        self.assertEqual(self.calls, [])
        self.assertEqual(cs[0]["odds_state"], "not_checked")

    def test_daily_budget_shape(self):
        cr = FakeCredits(rem=460)
        cr.state["cb"]["d"] = "2027-01-01"                           # petek: utežen delež delovnega dne
        wd = cr.odds_budget_left()
        cr.state["cb"]["d"] = "2027-01-02"                           # sobota: ~3 × več
        we = cr.odds_budget_left()
        self.assertTrue(5 <= wd <= C.ODDS_LOOKUP_CREDITS_MAX)
        self.assertTrue(we >= 2.5 * wd and we <= C.ODDS_LOOKUP_CREDITS_MAX_WEEKEND)

    def test_lookup_priority_covered_leagues_first(self):
        cov = {"D1": 0.9, "T1": 0.25}
        a = cand("a", "Besiktas", "Rizespor", "Rizespor", "A", 0.5, 0.68, league="T1")
        b = cand("b", "Freiburg", "Stuttgart", "Freiburg", "H", 1.5, 0.60, league="D1")
        c = cand("c", "X", "Y", "Y", "A", 0.5, 0.70, league="N1")    # neznana liga = 0,5
        order = sorted([a, b, c], key=lambda k: R.lookup_priority(k, cov))
        self.assertEqual([k["id"] for k in order], ["b", "c", "a"])


if __name__ == "__main__":
    unittest.main()
