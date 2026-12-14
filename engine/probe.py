"""Enkraten preizkus pokritosti (mode=probe): koliko stavnic ponudi team_totals in
alternate_team_totals v regijah eu in uk. Ne spreminja predlogov ali zgodovine."""
import json, urllib.parse
from datetime import datetime
from . import config as C
from .sources import http_get, odds_api_events, norm_team


def _close(a, b):
    a, b = norm_team(a), norm_team(b)
    return a == b or (min(len(a), len(b)) >= 4 and (a in b or b in a))


def run(meta, credits, picks, sport_key, max_events=2):
    out, cache = [], {}
    for p in picks:
        if len(out) >= max_events:
            break
        sk = sport_key(p["league"])
        if sk not in cache:
            cache[sk] = odds_api_events(sk, credits)
        ev = next((e for e in cache[sk] if _close(e["home_team"], p["home"]) and _close(e["away_team"], p["away"])), None)
        if not ev:
            out.append(dict(match=f'{p["home"]} – {p["away"]}', result="tekma ni najdena"))
            continue
        team_api = ev["home_team"] if p["side"] == "H" else ev["away_team"]
        if not credits.can_spend(4, "picks"):
            out.append(dict(match=f'{p["home"]} – {p["away"]}', result="premalo kreditov"))
            break
        q = urllib.parse.urlencode(dict(regions="eu,uk", markets="team_totals,alternate_team_totals",
                                        oddsFormat="decimal", apiKey=C.ODDS_API_KEY))
        h = {}
        try:
            data = json.loads(http_get(f"{C.ODDS_API}/sports/{sk}/events/{ev['id']}/odds?{q}", max_age_h=0, headers_out=h))
        except Exception as e:
            out.append(dict(match=f'{p["home"]} – {p["away"]}', result=f"napaka {e}"))
            continue
        credits.update(h, "picks")
        books = []
        for bk in data.get("bookmakers", []):
            lines = {}
            for mk in bk.get("markets", []):
                for o in mk.get("outcomes", []):
                    if o.get("name") == "Over" and norm_team(o.get("description", "")) == norm_team(team_api):
                        lines.setdefault(mk["key"], []).append(f'{o.get("point")}@{o.get("price")}')
            hit = [mk for mk, ls in lines.items() if any(x.startswith(f'{p["line"]}@') for x in ls)]
            books.append(dict(book=bk.get("key"), lines=lines, has_line=hit))
        out.append(dict(match=f'{ev["home_team"]} – {ev["away_team"]}', team=team_api, line=p["line"],
                        cost=h.get("x-requests-last"), n_books=len(books),
                        n_with_line=sum(1 for b in books if b["has_line"]), books=books))
    meta["probe"] = dict(at=datetime.now().isoformat(timespec="seconds"), regions="eu,uk", items=out)
    print("[probe]", json.dumps(meta["probe"], ensure_ascii=False)[:9000])
