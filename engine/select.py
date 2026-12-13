"""Trga (Team Over 1.5, Underdog Team Over 0.5), varnostni filter in dnevni izbor 0–6."""
import math
from . import config as C
from .model import p_at_least, market_lambdas, blend

MARKETS = {
    "TO15": dict(label="Team Over 1.5", line=1.5, goals=2),
    "UD05": dict(label="Team Over 0.5", line=0.5, goals=1),
}


def required_odds(p):
    """Najnižja kvota, pri kateri stava še izpolni pogoj odstopanja in ≥ MIN_ODDS."""
    return math.floor(max(C.MIN_ODDS, (1 + C.MIN_EDGE) / p) * 100 + 1e-9) / 100   # navzdol na 2 decimalki (toleranca največ 0,01 kvote)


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


def attach_odds(c, quote):
    """Doda kvoto stavnice; potrdi ali izloči kandidata."""
    if not quote:
        return c
    c["odds"], c["book"], c["odds_median"] = quote["best"], quote["book"], quote["median"]
    # edge računamo na mediano (robustno), igramo pa najboljšo kvoto
    c["edge"] = round(c["p"] * quote["median"] - 1, 4)
    c["edge_best"] = round(c["p"] * quote["best"] - 1, 4)
    if quote["best"] < C.MIN_ODDS or c["edge_best"] < C.MIN_EDGE:
        c["status"] = "rejected"
    elif c["edge_best"] > C.MAX_EDGE:
        c["status"] = "rejected"            # sumljivo visoko – napačna linija ali zastarela kvota
        c["reject_reason"] = "edge > MAX_EDGE"
    else:
        c["status"] = "confirmed"
    return c


def rank_and_pick(cands):
    """En predlog na tekmo, potrjeni najprej (po edge), nato 'preveri kvoto' (po zahtevani kvoti)."""
    best_per_match = {}
    for c in cands:
        if c["status"] == "rejected":
            continue
        key = (c["league"], c["home"], c["away"])
        score = _score(c)
        if key not in best_per_match or score > _score(best_per_match[key]):
            best_per_match[key] = c
    pool = sorted(best_per_match.values(), key=_score, reverse=True)
    return pool[:C.MAX_PICKS_PER_DAY]


def _score(c):
    if c["status"] == "confirmed":
        return 10 + c["edge_best"] + c["focus_bonus"]
    # brez kvote: nižja zahtevana kvota = večja možnost, da jo stavnica ponudi
    return 1 + (1 / c["min_odds"]) + c["focus_bonus"]
