"""Ustvari sintetične podatke v obliki football-data.co.uk za test brez omrežja.

python tests/make_sample.py 2026-12-10   -> tests/sample/{E0,N1}.csv + fixtures.csv + team_totals.json
"""
import csv, json, math, os, random, sys
from datetime import date, timedelta

OUT = os.path.join(os.path.dirname(__file__), "sample")
rnd = random.Random(7)


def pois(l):
    L, k, p = math.exp(-l), 0, 1.0
    while True:
        p *= rnd.random()
        if p < L:
            return k
        k += 1


def probs(lh, la):
    ph = [math.exp(-lh) * lh ** i / math.factorial(i) for i in range(11)]
    pa = [math.exp(-la) * la ** i / math.factorial(i) for i in range(11)]
    H = D = A = O = 0
    for i in range(11):
        for j in range(11):
            q = ph[i] * pa[j]
            H += q * (i > j); D += q * (i == j); A += q * (i < j); O += q * (i + j >= 3)
    return H, D, A, O


def odds(p, margin=1.06):
    return round(1 / (p * margin), 2)


def make(div, home_avg, away_avg, start, end, rows, fx_rows):
    teams = [f"{div} Team {c}" for c in "ABCDEFGHIJKLMNOPQR"]
    att = {t: math.exp(rnd.gauss(0, 0.28)) for t in teams}
    dfn = {t: math.exp(rnd.gauss(0, 0.22)) for t in teams}
    d = start
    while d <= end:
        if d.weekday() in (5, 6, 2):          # sobota, nedelja, sreda
            sh = teams[:]
            rnd.shuffle(sh)
            for i in range(0, 8 if d.weekday() == 2 else 18, 2):
                h, a = sh[i], sh[i + 1]
                lh, la = home_avg * att[h] * dfn[a], away_avg * att[a] * dfn[h]
                H, D, A, O = probs(lh, la)
                r = dict(Div=div, Date=d.strftime("%d/%m/%Y"), Time="18:30", HomeTeam=h, AwayTeam=a,
                         AvgH=odds(H), AvgD=odds(D), AvgA=odds(A), **{"Avg>2.5": odds(O), "Avg<2.5": odds(1 - O)})
                fx_rows.append(dict(r))
                rows.append(dict(r, FTHG=pois(lh), FTAG=pois(la)))
        d += timedelta(days=1)


def main():
    today = date.fromisoformat(sys.argv[1]) if len(sys.argv) > 1 else date.today()
    os.makedirs(OUT, exist_ok=True)
    fx_all = []
    for div, ha, aa in (("E0", 1.55, 1.25), ("N1", 1.75, 1.40)):
        rows = []
        make(div, ha, aa, today - timedelta(days=150), today + timedelta(days=10), rows, fx_all)
        with open(os.path.join(OUT, f"{div}.csv"), "w", newline="") as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
            w.writeheader(); w.writerows(rows)
    fx = [r for r in fx_all if r["Date"] >= ""]
    with open(os.path.join(OUT, "fixtures.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(fx[0].keys()))
        w.writeheader(); w.writerows(fx)
    # evropska tekma: ekipe iz E0 proti ekipam iz N1, kvote izračunane iz "pravih" λ
    evs = []
    for i, (h, a_) in enumerate((("E0 Team A", "N1 Team B"), ("N1 Team C", "E0 Team D"), ("E0 Team E", "N1 Team F"))):
        lh, la = 1.5 + 0.2 * i, 1.1 + 0.15 * i
        H, D, A, O = probs(lh, la)
        oc = lambda n, p_, pt=None: dict(name=n, price=odds(p_), **({"point": pt} if pt is not None else {}))
        evs.append(dict(id=f"uel{i}", commence_time=f"{today}T{17 + 2 * i}:45:00Z", home_team=h, away_team=a_,
                        bookmakers=[dict(key="demo", title="Demo", markets=[
                            dict(key="h2h", outcomes=[oc(h, H), oc(a_, A), oc("Draw", D)]),
                            dict(key="totals", outcomes=[oc("Over", O, 2.5), oc("Under", 1 - O, 2.5)])])]))
    with open(os.path.join(OUT, "oddsapi_UEL.json"), "w") as f:
        json.dump(evs, f)
    with open(os.path.join(OUT, "team_totals.json"), "w") as f:
        json.dump({"simulate_seed": 11}, f)
    print(f"vzorec pripravljen v {OUT} ({len(fx)} tekem)")


if __name__ == "__main__":
    main()
