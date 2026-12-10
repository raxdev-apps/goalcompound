"""Value Engine – izračun pričakovanih golov (λ) in verjetnosti.

λ_dom   = povprečje_lige_doma   × napad_dom(H) × obramba_gost(A)
λ_gost  = povprečje_lige_gostje × napad_gost(A) × obramba_dom(H)

napad/obramba sta razmerji (1.00 = ligaško povprečje), izračunani iz zadnjih tekem z
eksponentnim upadanjem uteži in Bayesovim krčenjem proti 1.00 (majhni vzorci ne podivjajo).
Končni λ je mešanica modela in λ, ki ga implicira trg (1X2 + O/U 2.5).
"""
import math
from collections import defaultdict

from . import config as C
from .sources import norm_team


# ------------------------------------------------------------------ Poisson
def pois_pmf(lam, kmax=10):
    p = [math.exp(-lam)]
    for k in range(1, kmax + 1):
        p.append(p[-1] * lam / k)
    return p


def p_at_least(lam, n):
    """P(X >= n) za X ~ Poisson(λ)."""
    return 1.0 - sum(pois_pmf(lam, n - 1)[:n]) if n > 0 else 1.0


def match_probs(lh, la, kmax=10):
    ph, pa = pois_pmf(lh, kmax), pois_pmf(la, kmax)
    H = D = A = O25 = 0.0
    for i, x in enumerate(ph):
        for j, y in enumerate(pa):
            q = x * y
            if i > j: H += q
            elif i == j: D += q
            else: A += q
            if i + j >= 3: O25 += q
    return H, D, A, O25


# ------------------------------------------------------------------ trg -> λ
def devig(*odds):
    inv = [1 / o for o in odds]
    s = sum(inv)
    return [x / s for x in inv]


def market_lambdas(odds):
    """Iz 1X2 in O/U 2.5 (brez marže) poišče (λ_dom, λ_gost), ki ju trg implicira.
    Grobo-fina mrežna optimizacija; vrne None, če kvot ni."""
    if not odds or not all(odds.get(k) for k in ("h", "d", "a")):
        return None
    tH, tD, tA = devig(odds["h"], odds["d"], odds["a"])
    tO = devig(odds["o25"], odds["u25"])[0] if odds.get("o25") and odds.get("u25") else None

    def err(lh, la):
        H, D, A, O = match_probs(lh, la, 8)
        e = (H - tH) ** 2 + (D - tD) ** 2 + (A - tA) ** 2
        if tO is not None:
            e += 2 * (O - tO) ** 2
        return e

    best = min(((err(lh / 10, la / 10), lh / 10, la / 10) for lh in range(2, 41) for la in range(2, 41)))
    _, bh, ba = best
    best = min(((err(bh + dh / 100, ba + da / 100), bh + dh / 100, ba + da / 100)
                for dh in range(-10, 11) for da in range(-10, 11)
                if bh + dh / 100 > 0.05 and ba + da / 100 > 0.05))
    return best[1], best[2]


# ------------------------------------------------------------------ moč ekip
class TeamTable:
    def __init__(self, results, today):
        self.today = today
        self.by_team = defaultdict(list)       # (league, team) -> seznam tekem (najnovejše zadnje)
        self.league_avg = {}
        per_league = defaultdict(list)
        for m in results:
            if m["date"] >= today:
                continue
            per_league[m["league"]].append(m)
            self.by_team[(m["league"], norm_team(m["home"]))].append(("H", m))
            self.by_team[(m["league"], norm_team(m["away"]))].append(("A", m))
        # zadnja liga, v kateri je ekipa igrala (za evropske pokale)
        self.where = {}
        for m in sorted((m for m in results if m["date"] < today), key=lambda x: x["date"]):
            self.where[norm_team(m["home"])] = m["league"]
            self.where[norm_team(m["away"])] = m["league"]
        for lg, ms in per_league.items():
            recent = [m for m in ms if (today - m["date"]).days <= 365] or ms
            n = len(recent)
            self.league_avg[lg] = dict(home=sum(m["hg"] for m in recent) / n,
                                       away=sum(m["ag"] for m in recent) / n, n=n)

    def history(self, league, team):
        return self.by_team.get((league, norm_team(team)), [])

    # ---- uteži in krčenje
    def _w(self, d):
        return 0.5 ** ((self.today - d).days / C.DECAY_DAYS)

    def _ratio(self, items, avg_key_for, scored):
        """Uteženo razmerje golov proti ligaškemu povprečju, skrčeno proti 1.0."""
        la = self.league_avg
        num = den = 0.0
        for side, m in items:
            w = self._w(m["date"])
            avg = la[m["league"]]
            g = (m["hg"] if side == "H" else m["ag"]) if scored else (m["ag"] if side == "H" else m["hg"])
            exp = avg[avg_key_for(side)]
            num += w * g
            den += w * exp
        k = C.SHRINK_K * (den / max(len(items), 1)) if items else 1.0
        return (num + k) / (den + k) if den + k > 0 else 1.0

    def strength(self, league, team, venue):
        """Vrne dict z napadom, obrambo in opisno statistiko za ekipo na danem prizorišču ('H'/'A')."""
        hist = self.history(league, team)
        venue_items = [x for x in hist if x[0] == venue][-C.VENUE_N:]
        all_items = hist[-C.FORM_N:]
        own = lambda s: "home" if s == "H" else "away"
        opp = lambda s: "away" if s == "H" else "home"
        att = C.VENUE_WEIGHT * self._ratio(venue_items, own, True) + (1 - C.VENUE_WEIGHT) * self._ratio(all_items, own, True)
        dfn = C.VENUE_WEIGHT * self._ratio(venue_items, opp, False) + (1 - C.VENUE_WEIGHT) * self._ratio(all_items, opp, False)
        gf = [(m["hg"] if s == "H" else m["ag"]) for s, m in all_items]
        ga = [(m["ag"] if s == "H" else m["hg"]) for s, m in all_items]
        gf_v = [(m["hg"] if s == "H" else m["ag"]) for s, m in venue_items]
        last = hist[-1][1]["date"] if hist else None
        return dict(att=att, dfn=dfn, n=len(all_items), n_venue=len(venue_items),
                    avg_scored=(sum(gf) / len(gf)) if gf else 0.0,
                    share_2plus=(sum(g >= 2 for g in gf_v) / len(gf_v)) if gf_v else 0.0,
                    share_scored=(sum(g >= 1 for g in gf) / len(gf)) if gf else 0.0,
                    share_conceded=(sum(g >= 1 for g in ga) / len(ga)) if ga else 0.0,
                    days_since_last=(self.today - last).days if last else 999,
                    last5=[f"{(m['hg'] if s=='H' else m['ag'])}-{(m['ag'] if s=='H' else m['hg'])}" for s, m in all_items[-5:]])

    def expected_goals(self, league, home, away):
        avg = self.league_avg.get(league)
        if not avg:
            return None
        h, a = self.strength(league, home, "H"), self.strength(league, away, "A")
        lh = avg["home"] * h["att"] * a["dfn"]
        la = avg["away"] * a["att"] * h["dfn"]
        return dict(lh=lh, la=la, home=h, away=a, league_avg=avg)


    def expected_goals_cross(self, home, away):
        """Evropski pokal: vsaka ekipa se oceni v svoji domači ligi, izhodišče je povprečje obeh lig."""
        lh_, la_ = self.where.get(norm_team(home)), self.where.get(norm_team(away))
        if not lh_ or not la_ or lh_ not in self.league_avg or la_ not in self.league_avg:
            return None
        h, a = self.strength(lh_, home, "H"), self.strength(la_, away, "A")
        A1, A2 = self.league_avg[lh_], self.league_avg[la_]
        base_h, base_a = (A1["home"] + A2["home"]) / 2, (A1["away"] + A2["away"]) / 2
        return dict(lh=base_h * h["att"] * a["dfn"], la=base_a * a["att"] * h["dfn"], home=h, away=a,
                    league_avg=dict(home=base_h, away=base_a), leagues=(lh_, la_))


def blend(model_l, market_l, w=None):
    if market_l is None:
        return model_l
    w = C.MODEL_WEIGHT if w is None else w
    return w * model_l + (1 - w) * market_l
