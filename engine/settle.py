"""Obračun končanih tekem v history.json (R po referenčni kvoti)."""
from datetime import date, datetime, timedelta
from . import config as C
from .sources import norm_team

VOID_AFTER_DAYS = 7   # football-data.co.uk nižje lige včasih osveži šele po nekaj dneh


def settle(history, results, today):
    idx = {}
    for m in results:
        idx[(m["league"], norm_team(m["home"]), norm_team(m["away"]), m["date"])] = m
    changed = 0
    for h in history:
        if h.get("result") != "pending":
            continue
        d = date.fromisoformat(h["date"])
        if d > today:
            continue
        m = None
        for off in (0, -1, 1):                       # časovni pasovi med viri
            m = idx.get((h["league"], norm_team(h["home"]), norm_team(h["away"]), d + timedelta(days=off)))
            if m:
                break
        if not m:
            if (today - d).days > VOID_AFTER_DAYS:
                h["result"], h["r"] = "void", 0.0
                changed += 1
            continue
        goals = m["hg"] if h["side"] == "H" else m["ag"]
        need = 2 if h["market"] == "TO15" else 1
        won = goals >= need
        h["score"] = f"{m['hg']}-{m['ag']}"
        h["result"] = "won" if won else "lost"
        h["r"] = round(h["ref_odds"] - 1, 3) if won else -1.0
        changed += 1
    return changed


def score_index_key(h):
    return (h["league"], norm_team(h["home"]), norm_team(h["away"]))


def results_from_scores(history, results, today, fetch_scores, sport_of, now, max_age_days=3):
    """Za predloge, ki jih football-data ne pokrije (evropski pokali) ali še ni osvežen,
    pridobi rezultate iz The Odds API /scores. Vrne dodatne vrstice za settle()."""
    have = {(m["league"], norm_team(m["home"]), norm_team(m["away"])) for m in results
            if (today - m["date"]).days <= max_age_days + 1}
    todo = {}
    for h in history:
        if h.get("result") != "pending":
            continue
        d = date.fromisoformat(h["date"])
        if d > today or (today - d).days > max_age_days or score_index_key(h) in have:
            continue
        if now - datetime.fromisoformat(h["kickoff"]) < timedelta(hours=2):   # tekma verjetno še traja
            continue
        try:
            todo.setdefault(sport_of(h["league"]), []).append(h)
        except Exception:
            continue
    extra = []
    free = lambda lg: lg in C.MAIN_DIVS      # football-data jih osveži sam (brezplačno)
    for sport, picks in sorted(todo.items(), key=lambda kv: all(free(h["league"]) for h in kv[1])):
        evs = fetch_scores(sport) or []
        for h in picks:
            for ev in evs:
                same_id = h.get("odds_api_id") and ev.get("id") == h["odds_api_id"]
                same_names = norm_team(ev["home"]) == norm_team(h["home"]) and \
                    norm_team(ev["away"]) == norm_team(h["away"])
                if same_id or same_names:
                    extra.append(dict(league=h["league"], date=date.fromisoformat(h["date"]),
                                      home=h["home"], away=h["away"], hg=ev["hg"], ag=ev["ag"]))
                    break
    return extra


def _same_team(a, b):
    a, b = norm_team(a), norm_team(b)
    return a == b or (min(len(a), len(b)) >= 5 and (a in b or b in a))


def results_from_espn(history, today, fetch, now, max_age_days=10):
    """Brezplačen obračun (ESPN): za vsak odprt predlog poišče končan rezultat na dan tekme (±1 dan)."""
    extra, cache = [], {}
    for h in history:
        if h.get("result") != "pending":
            continue
        d = date.fromisoformat(h["date"])
        if d > today or (today - d).days > max_age_days:
            continue
        if now - datetime.fromisoformat(h["kickoff"]) < timedelta(hours=2):
            continue
        found = None
        for off in (0, 1, -1):
            day = d + timedelta(days=off)
            if (h["league"], day) not in cache:
                cache[(h["league"], day)] = fetch(h["league"], day) or []
            for ev in cache[(h["league"], day)]:
                if _same_team(ev["home"], h["home"]) and _same_team(ev["away"], h["away"]):
                    found = ev
                    break
            if found:
                break
        if found:
            extra.append(dict(league=h["league"], date=d, home=h["home"], away=h["away"],
                              hg=found["hg"], ag=found["ag"]))
    return extra
