"""Obračun končanih tekem v history.json (R po referenčni kvoti)."""
from datetime import date, timedelta
from .sources import norm_team

VOID_AFTER_DAYS = 4


def settle(history, results, today):
    idx = {}
    for m in results:
        idx[(m["league"], norm_team(m["home"]), norm_team(m["away"]), m["date"])] = m
    changed = 0
    for h in history:
        if h.get("result") != "pending":
            continue
        d = date.fromisoformat(h["date"])
        if d >= today:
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
