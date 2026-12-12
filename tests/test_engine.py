"""python -m unittest discover tests"""
import math, unittest
from datetime import date

from engine.model import p_at_least, market_lambdas, match_probs, devig
from engine.select import required_odds
from engine import config as C


class TestMath(unittest.TestCase):
    def test_poisson_tails(self):
        lam = 1.7
        self.assertAlmostEqual(p_at_least(lam, 1), 1 - math.exp(-lam), places=9)
        self.assertAlmostEqual(p_at_least(lam, 2), 1 - math.exp(-lam) * (1 + lam), places=9)

    def test_market_inversion_recovers_lambdas(self):
        H, D, A, O = match_probs(1.9, 1.1)
        odds = dict(h=1 / H, d=1 / D, a=1 / A, o25=1 / O, u25=1 / (1 - O))
        lh, la = market_lambdas(odds)
        self.assertAlmostEqual(lh, 1.9, delta=0.03)
        self.assertAlmostEqual(la, 1.1, delta=0.03)

    def test_devig_sums_to_one(self):
        self.assertAlmostEqual(sum(devig(1.9, 3.6, 4.2)), 1.0)

    def test_required_odds_floor(self):
        self.assertEqual(required_odds(0.9), C.MIN_ODDS)          # visoka p -> spodnja meja
        self.assertAlmostEqual(required_odds(0.5), round((1 + C.MIN_EDGE) / 0.5, 2), places=2)


class TestBankrollFormula(unittest.TestCase):
    def test_monthly_compound(self):
        # 100R, 60 stav/mesec, 58 %, kvota 1.85, 12 mesecev
        ev = 0.58 * 0.85 - 0.42
        final = 100 * (1 + 0.01 * 60 * ev) ** 12
        self.assertAlmostEqual(ev, 0.073, places=3)
        self.assertGreater(final, 100 * (1 + 12 * 0.01 * 60 * ev))   # obrestno > linearno pri EV > 0


if __name__ == "__main__":
    unittest.main()
