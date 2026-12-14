"""Trga (Team Over 1.5, Underdog Team Over 0.5), varnostni filter in dnevni izbor 0–6."""
from . import config as C
from .model import p_at_least, market_lambdas, blend

MARKETS = {
    "TO15": dict(label="Team Over 1.5", line=1.5, goals=2),
    "UD05": dict(label="Team Over 0.5", line=0.5, goals=1),
}


def required_odds(p):
    """Najnižja kvota, pri kateri stava še izpolni pogoj odstopanja in ≥ MIN_ODDS."""
    return round(max(C.MIN_ODDS, (1 + C.MIN_EDGE) / p), 2)


def build_candidates(fx, table):
    """Za eno tekmo vrne seznam kandidatov (lahko 0) in razloge za izločitev."""
    lg = fx["league"]
    uefa = lg in C.UEFA
    xg = table.expected_goals_cross(fx["home"], fx["away"]) if uefa else table.expected_goals(lg, fx["home"], fx["away"])
    if not xg:
        return [], ["ekipa ni v podatkih o formi (ime ali liga)" if uefa else "ni ligaških podatkov"]
    mk = market_lambdas(fx.get("odds"))
    if uefa and not mk:
        return [], ["ni kvot trga za evropsko tekmo"]
    w = C.MODEL_WEIGHT_UEFA if uefa else None
    gap_max = C.MAX_MODEL_MARKET_GAP_UEFA if uefa else C.MAX_MODEL_MARKET_GAP
    lam = dict(H=blend(xg["lh"], mk[0] if mk else None, w), A=blend(xg["la"], mk[1] if mk else None, w))
    lam_model = dict(H=xg["lh"], A=xg["la"])
    lam_mkt = dict(H=mk[0], A=mk[1]) if mk else None
    st = dict(H=xg["home"], A=xg["away"])
    team = dict(H=fx["home"], A=fx["away"])
    opp = dict(H="A", A="H")

    # ---- varnostni filter (Sanity Check) na ravni tekme
    reasons = []
    for s in "HA":
        if st[s]["n"] < C.MIN_MATCHES or st[s]["n_venue"] < 3:
            reasons.append(f"premalo tekem: {team[s]}")
        if st[s]["days_since_last"] > C.MAX_DAYS_SINCE_LAST:
            reasons.append(f"dolg premor / manjkajoči podatki: {team[s]}")
        if not (C.LAMBDA_MIN <= lam[s] <= C.LAMBDA_MAX):
            reasons.append(f"λ izven razpona: {team[s]}")
        if lam_mkt and abs(lam_model[s] - lam_mkt[s]) / lam_mkt[s] > gap_max:
            reasons.append(f"model ≠ trg (morda izostanki): {team[s]}")
    if reasons:
        return [], reasons

    out = []
    # ---- 1) Team Over 1.5
    cfg = C.TO15
    for s in "HA":
        o = opp[s]
        if (st[s]["share_2plus"] >= cfg["min_share_2plus"] and st[s]["avg_scored"] >= cfg["min_avg_scored"]
                and st[o]["dfn"] >= cfg["min_opp_def"]):
            out.append(_cand(fx, "TO15", s, team[s], lam[s], lam_model[s], lam_mkt[s] if lam_mkt else None, st))

    # ---- 2) Underdog Team Over 0.5
    cfg = C.UD05
    od = fx.get("odds") or {}
    if od.get("h") and od.get("a"):
        dog = "H" if od["h"] > od["a"] else "A"
        dog_ok = od[dog.lower()] >= cfg["min_dog_win_odds"]
    else:
        dog = "H" if lam["H"] < lam["A"] else "A"
        dog_ok = abs(lam["H"] - lam["A"]) > 0.5
    fav = opp[dog]
    if dog_ok and st[dog]["share_scored"] >= cfg["min_share_scored"] \
            and st[fav]["share_conceded"] >= cfg["min_fav_conceded_share"]:
        out.append(_cand(fx, "UD05", dog, team[dog], lam[dog], lam_model[dog], lam_mkt[dog] if lam_mkt else None, st))

    out = [c for c in out if c["p"] <= C.MAX_P]
    return out, []


def _cand(fx, market, side, team, lam, lam_model, lam_mkt, st):
    m = MARKETS[market]
    p = p_at_least(lam, m["goals"])
    focus = 0.01 if fx["league"] in C.FOCUS_LEAGUES else 0.0
    return dict(
        id=f"{fx['kickoff'][:10]}_{fx['league']}_{fx['home']}_{fx['away']}_{market}_{side}".replace(" ", ""),
        date=fx["kickoff"][:10], kickoff=fx["kickoff"], league=fx["league"],
        home=fx["home"], away=fx["away"], market=market, market_label=m["label"], line=m["line"],
        side=side, team=team, lam=round(lam, 3), lam_model=round(lam_model, 3),
        lam_market=round(lam_mkt, 3) if lam_mkt else None,
        p=round(p, 4), fair_odds=round(1 / p, 2), min_odds=required_odds(p),
        form=dict(team=st[side]["last5"], share_2plus=round(st[side]["share_2plus"], 2),
                  share_scored=round(st[side]["share_scored"], 2), avg_scored=round(st[side]["avg_scored"], 2)),
        odds=None, edge=None, status="check", focus_bonus=focus,
        odds_api_id=fx.get("odds_api_id"),
    )


def attach_odds(c, books, state=None):
    """Doda kvote stavnic (seznam dict(b, o, m, t), urejen padajoče) in določi stanje kandidata.

    confirmed = najboljša veljavna kvota >= MIN_ODDS in prednost >= MIN_EDGE  -> za igro (zelena)
    rejected  = kvote so znane, a nobena ne doseže pogoja                     -> samo kandidat (viden, spremljanje)
    check     = kvote niso znane (stavnica ne ponuja trga ali ni bilo poizvedbe)
    Kvota s prednostjo > MAX_EDGE je sumljiva (napačna linija, zastarela kvota): ostane vidna z opozorilom,
    a ne šteje za najboljšo."""
    if books is None:
        c["odds_state"] = state or "not_checked"
        return c
    rows = []
    for x in sorted(books, key=lambda x: -x["o"])[:C.MAX_BOOKS]:
        e = round(c["p"] * x["o"] - 1, 4)
        rows.append({**x, "e": e, **({"sus": True} if e > C.MAX_EDGE else {})})
    c["books"] = rows
    c["odds_state"] = "ok" if rows else (state or "none")
    if not rows:
        return c
    ok = [x for x in rows if not x.get("sus")]
    if not ok:                                   # vse kvote sumljive
        c["status"], c["reject_reason"] = "rejected", "edge > MAX_EDGE"
        c["odds"], c["book"] = rows[0]["o"], rows[0]["b"]
        c["edge"] = c["edge_best"] = rows[0]["e"]
        c["odds_median"] = rows[len(rows) // 2]["o"]
        return c
    best = ok[0]
    c["odds"], c["book"] = best["o"], best["b"]
    c["odds_median"] = sorted(x["o"] for x in ok)[len(ok) // 2]
    c["edge_best"] = best["e"]
    c["edge"] = round(c["p"] * c["odds_median"] - 1, 4)
    c["n_books"] = len(rows)
    c["status"] = "confirmed" if (best["o"] >= C.MIN_ODDS and best["e"] >= C.MIN_EDGE) else "rejected"
    c.pop("reject_reason", None)
    return c


def rank_and_pick(cands):
    """En kandidat na tekmo: potrjeni najprej (po prednosti), nato 'preveri kvoto' (po zahtevani kvoti),
    nato 'samo kandidat' (kvota pod zahtevano – ostane viden za spremljanje)."""
    best_per_match = {}
    for c in cands:
        key = (c["league"], c["home"], c["away"])
        score = _score(c)
        if key not in best_per_match or score > _score(best_per_match[key]):
            best_per_match[key] = c
    pool = sorted(best_per_match.values(), key=_score, reverse=True)
    return pool[:C.MAX_PICKS_PER_DAY]


def _score(c):
    if c["status"] == "confirmed":
        return 10 + c["edge_best"] + c["focus_bonus"]
    if c["status"] == "rejected":                # znana kvota pod zahtevano: bližje zahtevani = višje
        return 0.5 + max(-0.49, (c.get("edge_best") or -0.49)) + c["focus_bonus"]
    # brez kvote: nižja zahtevana kvota = večja možnost, da jo stavnica ponudi
    return 1 + (1 / c["min_odds"]) + c["focus_bonus"]
