"""OddsPapi (oddspapi.io) – drugi vir kvot, samo kot rezerva.

The Odds API ima ~40 stavnic in za manjše lige pogosto nima trga »gol ekipe«. OddsPapi združuje 300+ stavnic
(med njimi 20Bet). Uporabimo ga SAMO za kandidate, ki po The Odds API ostanejo brez kvote
(odds_state none / no_event / not_checked), zato porabimo malo zahtevkov.

Brezplačni paket: 250 zahtevkov na mesec (vsak klic = 1 zahtevek, ne glede na velikost odgovora).
Poraba na dan: 1 klic za seznam tekem + 1 klic na kandidata. Meje:
  * dnevno: OP_DAY_CAP (med tednom) / OP_DAY_CAP_WEEKEND (sobota, nedelja)
  * mesečno: ustavimo se pri request_limit − OP_RESERVE (stanje iz /v4/account, ki ne porabi kvote)
Seznam trgov (/v4/markets) se prenese enkrat in shrani v data/oddspapi_markets.json.

Ključ: GitHub secret ODDSPAPI_KEY (okoljska spremenljivka). Brez ključa modul ne naredi ničesar.
"""
import json
import os
import re
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from . import config as C
from .sources import team_close

BASE = "https://api.oddspapi.io/v4"
UA = {"User-Agent": "GoalCompound/1.9 (+https://raxdev-apps.github.io/goalcompound/)"}
EXCHANGES = ("betfair-ex", "polymarket", "kalshi", "matchbook", "smarkets", "sporttrade", "prophetx", "novig")
NICE = {"20bet": "20Bet", "bet365": "bet365", "1xbet": "1xBet", "pinnacle": "Pinnacle", "betway": "Betway",
        "unibet": "Unibet", "williamhill": "William Hill", "bwin": "bwin", "betfair": "Betfair", "22bet": "22Bet",
        "betano": "Betano", "stake": "Stake", "ggbet": "GGBet", "melbet": "Melbet", "mostbet": "Mostbet"}
DIAG = []
_last_call = [0.0]


def key():
    return os.environ.get("ODDSPAPI_KEY", "").strip()


def base_book(slug):
    """'888sport.es' -> '888sport', 'williamhill-nj' -> 'williamhill', 'pinnacle+30' -> 'pinnacle'."""
    s = slug.lower().split("+")[0].split(".")[0]
    head, _, tail = s.rpartition("-")
    return head if head and len(tail) <= 3 and not s.endswith("-ex") else s


def nice(slug):
    base = base_book(slug)
    return NICE.get(base, base.replace("-", " ").title())


def _get(path, params, cooldown=0.6):
    """Klic API; vrne (json | None, napaka | None). apiKey na koncu (ne gre v diagnostiko)."""
    wait = cooldown - (time.time() - _last_call[0])
    if wait > 0:
        time.sleep(wait)
    q = urllib.parse.urlencode({**params, "apiKey": key()})
    try:
        req = urllib.request.Request(f"{BASE}{path}?{q}", headers=UA)
        with urllib.request.urlopen(req, timeout=40) as r:
            _last_call[0] = time.time()
            return json.loads(r.read().decode("utf-8")), None
    except urllib.error.HTTPError as e:
        _last_call[0] = time.time()
        try:
            body = e.read().decode("utf-8")[:300]
        except Exception:
            body = ""
        return None, f"HTTP {e.code} {body}"
    except Exception as e:                       # omrežje, JSON
        _last_call[0] = time.time()
        return None, str(e)[:200]


class Budget:
    """Mesečna in dnevna meja zahtevkov (stanje v meta['oddspapi'])."""

    def __init__(self, meta, today):
        self.st = meta.setdefault("oddspapi", {})
        self.today = today
        month = today.strftime("%Y-%m")
        if self.st.get("month") != month:
            self.st.update(month=month, used=0, limit=C.OP_MONTH_LIMIT)
        if self.st.get("date") != today.isoformat():
            self.st.update(date=today.isoformat(), day=0)
        acc, err = _get("/account", {}, cooldown=0.2)       # ne porabi kvote
        if acc:
            a = acc[0] if isinstance(acc, list) and acc else acc
            lim, cnt = a.get("request_limit"), a.get("request_count")
            if isinstance(lim, (int, float)) and lim > 0:
                self.st["limit"] = int(lim)
            if isinstance(cnt, (int, float)):
                self.st["used"] = int(cnt)
        elif err:
            DIAG.append(dict(kind="account", result=err))

    def day_cap(self):
        return C.OP_DAY_CAP_WEEKEND if self.today.weekday() >= 5 else C.OP_DAY_CAP

    def left(self):
        month_left = self.st.get("limit", C.OP_MONTH_LIMIT) - C.OP_RESERVE - self.st.get("used", 0)
        return max(0, min(self.day_cap() - self.st.get("day", 0), month_left))

    def spend(self):
        self.st["used"] = self.st.get("used", 0) + 1
        self.st["day"] = self.st.get("day", 0) + 1


def load_markets(data_dir, budget):
    """Trgi »gol ekipe« za nogomet: {marketId: {team: 1|2, line, period, over: outcomeId}}."""
    path = os.path.join(data_dir, "oddspapi_markets.json")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            return {int(k): v for k, v in json.load(f).items()}
    if budget.left() < 1:
        return None
    js, err = _get("/markets", {"language": "en"})
    budget.spend()
    if not js:
        DIAG.append(dict(kind="markets", result=err))
        return None
    out = {}
    for m in js:
        mt = str(m.get("marketType", ""))
        if m.get("sportId") != C.OP_SPORT_ID or not mt.startswith("teamtotals-team") or m.get("playerProp"):
            continue
        over = next((o["outcomeId"] for o in m.get("outcomes", []) if str(o.get("outcomeName", "")).lower().startswith("over")), None)
        if over is None:
            continue
        out[int(m["marketId"])] = dict(team=1 if mt.endswith("1") else 2, line=float(m.get("handicap") or 0),
                                       period=m.get("period"), over=over, name=m.get("marketName"))
    with open(path, "w", encoding="utf-8") as f:
        json.dump({str(k): v for k, v in sorted(out.items())}, f, ensure_ascii=False, indent=1)
    DIAG.append(dict(kind="markets", result=f"{len(out)} trgov gol ekipe"))
    return out


def fixtures(today, budget):
    """Tekme od danes do +36 h (en klic)."""
    if budget.left() < 1:
        return None
    start = datetime(today.year, today.month, today.day, tzinfo=timezone.utc) - timedelta(hours=2)
    end = start + timedelta(hours=40)
    js, err = _get("/fixtures", {"sportId": C.OP_SPORT_ID, "from": start.strftime("%Y-%m-%dT%H:%M:%SZ"),
                                 "to": end.strftime("%Y-%m-%dT%H:%M:%SZ"), "statusId": 0})
    budget.spend()
    if js is None:
        DIAG.append(dict(kind="fixtures", result=err))
        return None
    DIAG.append(dict(kind="fixtures", result=f"{len(js)} tekem"))
    return js


FAKE = re.compile(r"\b(srl|esoccer|e-soccer|esports?|cyber|virtual|simulated|fifa)\b|\(e\)", re.I)


def is_fake(f):
    """Simulirane / e-šport tekme (npr. »SC Freiburg SRL – VfB Stuttgart Srl · Bundesliga SRL«)."""
    txt = " ".join(str(f.get(k) or "") for k in ("participant1Name", "participant2Name", "tournamentName", "categoryName"))
    return bool(FAKE.search(txt))


def match_fixture(fx, home, away, kickoff):
    """Vrne (fixture, swapped). Obe ekipi se ujemata (± 3 h); rezerva: ena ekipa + začetek ± 30 min (enolično).
    swapped=True, ko je participant1 gost (redko). Simulirane tekme so izključene."""
    try:
        ko = datetime.fromisoformat(kickoff)
    except (TypeError, ValueError):
        ko = None

    def dt(f):
        try:
            return abs((datetime.fromisoformat(f["startTime"].replace("Z", "+00:00")) - ko).total_seconds())
        except (KeyError, TypeError, ValueError, AttributeError):
            return None

    real = [f for f in fx or [] if not is_fake(f)]
    for f in real:
        d = dt(f) if ko else None
        if d is not None and d > 3 * 3600:
            continue
        p1, p2 = f.get("participant1Name", ""), f.get("participant2Name", "")
        if team_close(p1, home) and team_close(p2, away):
            return f, False
        if team_close(p1, away) and team_close(p2, home):
            return f, True
    if ko:                                                # rezerva: ena ekipa se ujema in začetek je skoraj enak
        hit = []
        for f in real:
            d = dt(f)
            if d is None or d > 30 * 60:
                continue
            p1, p2 = f.get("participant1Name", ""), f.get("participant2Name", "")
            if team_close(p1, home) or team_close(p2, away):
                hit.append((f, False))
            elif team_close(p1, away) or team_close(p2, home):
                hit.append((f, True))
        if len(hit) == 1:
            return hit[0]
    return None, False


def parse_odds(js, markets, team_no, line):
    """Seznam dict(b, o, m, t) za »ekipa over line« iz odgovora /v4/odds."""
    seen = {}
    want = {mid: m for mid, m in markets.items() if m["team"] == team_no and abs(m["line"] - line) < 1e-9
            and m.get("period") in C.OP_PERIODS}
    for slug, bk in (js.get("bookmakerOdds") or {}).items():
        full = slug.split("+")[0].lower()
        base = base_book(slug)
        if full in EXCHANGES or full.endswith("-ex") or base not in C.OP_BOOKS \
                or not bk.get("bookmakerIsActive", True) or bk.get("suspended"):
            continue
        best = None
        for mid, mk in (bk.get("markets") or {}).items():
            try:
                m = want.get(int(mid))
            except ValueError:
                m = None
            if not m or mk.get("marketActive") is False:
                continue
            oc = (mk.get("outcomes") or {}).get(str(m["over"])) or (mk.get("outcomes") or {}).get(m["over"])
            for pl in ((oc or {}).get("players") or {}).values():
                pr = pl.get("price")
                if pl.get("active") is False or not isinstance(pr, (int, float)) or pr <= 1.01:
                    continue
                if not best or pr > best["o"]:
                    best = dict(b=nice(slug), o=round(float(pr), 3), m="oddspapi", t=pl.get("changedAt"))
        if best and (best["b"] not in seen or best["o"] > seen[best["b"]]["o"]):
            seen[best["b"]] = best                       # regionalne različice iste stavnice -> ena, z najvišjo kvoto
    return sorted(seen.values(), key=lambda x: -x["o"])


def fill(cands, meta, today, data_dir, attach_odds):
    """Doda kvote iz OddsPapi kandidatom brez kvote. Vrne število preverjenih kandidatov."""
    DIAG.clear()
    need = [c for c in cands if c.get("odds_state") in ("none", "no_event", "not_checked") and not c.get("op_checked")]
    if not key() or not need or os.environ.get("GC_NO_API"):
        return 0
    budget = Budget(meta, today)
    if budget.left() < 2:
        DIAG.append(dict(kind="budget", result=f"ni proračuna (dan {budget.st.get('day')}, mesec {budget.st.get('used')}/{budget.st.get('limit')})"))
        meta["oddspapi_diag"] = DIAG[:]
        return 0
    mk = load_markets(data_dir, budget)
    fx = fixtures(today, budget) if mk else None
    n = 0
    for c in need:
        if fx is None or budget.left() < 1:
            break
        f, swapped = match_fixture(fx, c["home"], c["away"], c.get("kickoff"))
        if not f:
            c["op_checked"] = True
            DIAG.append(dict(kind="match", match=f'{c["home"]} – {c["away"]}', result="tekma ni najdena"))
            continue
        if f.get("hasOdds") is False:
            c["op_checked"] = True
            DIAG.append(dict(kind="odds", match=f'{c["home"]} – {c["away"]}', result="brez kvot"))
            continue
        js, err = _get("/odds", {"fixtureId": f["fixtureId"], "oddsFormat": "decimal"}, cooldown=0.3)
        budget.spend()
        n += 1
        c["op_checked"] = True
        if js is None:
            DIAG.append(dict(kind="odds", match=f'{c["home"]} – {c["away"]}', result=err))
            continue
        team_no = (1 if c["side"] == "H" else 2) if not swapped else (2 if c["side"] == "H" else 1)
        books = parse_odds(js, mk, team_no, c["line"])
        d = dict(kind="odds", match=f'{c["home"]} – {c["away"]}', n_bookmakers=len(js.get("bookmakerOdds") or {}),
                 n_books=len(books), best=(f'{books[0]["b"]} {books[0]["o"]}' if books else None))
        if not books:
            ids = set()
            for bk in (js.get("bookmakerOdds") or {}).values():
                ids.update(int(k) for k in (bk.get("markets") or {}).keys() if str(k).isdigit())
            d["tt_ids"] = sorted(i for i in ids if i in mk)[:12]
        DIAG.append(d)
        if books:
            attach_odds(c, books[:C.MAX_BOOKS])
            c["odds_src"] = "oddspapi"
            c["odds_at"] = datetime.now(ZoneInfo(C.TZ)).isoformat(timespec="minutes")
        elif c.get("odds_state") == "not_checked":
            c["odds_state"] = "none"
    meta["oddspapi_diag"] = DIAG[:]
    return n


def probe(meta, today, data_dir, picks):
    """Enkraten preizkus (način opprobe): stanje računa, trgi gol ekipe, seznam tekem, ujemanje današnjih
    kandidatov brez kvote in kvote za največ 2 tekmi. Ne spreminja predlogov in zgodovine. ~4 zahtevki."""
    DIAG.clear()
    rep = dict(at=datetime.now(ZoneInfo(C.TZ)).isoformat(timespec="minutes"), key=bool(key()))
    if not key():
        rep["result"] = "ni ključa ODDSPAPI_KEY"
        meta["oddspapi_probe"] = rep
        return rep
    budget = Budget(meta, today)
    rep["account"] = dict(used=budget.st.get("used"), limit=budget.st.get("limit"))
    mk = load_markets(data_dir, budget) or {}            # shranjen seznam (0 zahtevkov) ali enkraten prenos
    periods = {}
    for m in mk.values():
        periods[m.get("period")] = periods.get(m.get("period"), 0) + 1
    rep["markets"] = dict(n=len(mk), periods=periods,
                          sample=[dict(id=k, **{x: v[x] for x in ("team", "line", "period", "name")}) for k, v in list(mk.items())[:8]])
    start = datetime(today.year, today.month, today.day, tzinfo=timezone.utc) - timedelta(hours=2)
    js, err = _get("/fixtures", {"sportId": C.OP_SPORT_ID, "from": start.strftime("%Y-%m-%dT%H:%M:%SZ"),
                                 "to": (start + timedelta(hours=40)).strftime("%Y-%m-%dT%H:%M:%SZ")})
    budget.spend()
    rep["fixtures"] = dict(n=len(js) if js else 0, err=err)
    rows = []
    tried = 0
    for p in picks:
        f, sw = match_fixture(js, p["home"], p["away"], p.get("kickoff"))
        r = dict(match=f'{p["home"]} – {p["away"]}', found=bool(f), swapped=sw,
                 op=(f'{f.get("participant1Name")} – {f.get("participant2Name")} · {f.get("tournamentName")} · {f.get("statusName")}' if f else None))
        if f and tried < 2 and not p.get("odds"):
            tried += 1
            o, e2 = _get("/odds", {"fixtureId": f["fixtureId"], "oddsFormat": "decimal"}, cooldown=0.3)
            budget.spend()
            if o:
                team_no = (1 if p["side"] == "H" else 2) if not sw else (2 if p["side"] == "H" else 1)
                b = parse_odds(o, mk, team_no, p["line"])
                r.update(n_bookmakers=len(o.get("bookmakerOdds") or {}), books=[f'{x["b"]} {x["o"]}' for x in b[:8]])
                if not b:                                     # diagnostika: kateri trgi gol ekipe sploh so
                    ids = set()
                    for bk in (o.get("bookmakerOdds") or {}).values():
                        ids.update(int(k) for k in (bk.get("markets") or {}).keys() if str(k).isdigit())
                    r["tt_market_ids_present"] = sorted(i for i in ids if i in mk)[:20]
            else:
                r["err"] = e2
        rows.append(r)
    rep["picks"] = rows
    # preizkus branja kvot na tekmah, ki se še niso začele: najprej današnji kandidati, nato moške tekme večjih lig
    now = datetime.now(timezone.utc)

    def future(f, mins=20):
        try:
            return datetime.fromisoformat(f["startTime"].replace("Z", "+00:00")) > now + timedelta(minutes=mins)
        except (KeyError, TypeError, ValueError, AttributeError):
            return False
    pool = []
    for p in picks:
        f, _ = match_fixture(js, p["home"], p["away"], p.get("kickoff"))
        if f and future(f):
            pool.append(f)
    bad = re.compile(r"women|wfc|u1\d|u2\d|reserve|youth|ii\b|\bb\b", re.I)
    top = ("Premier League", "Bundesliga", "LaLiga", "Serie A", "Ligue 1", "Super Lig", "Eredivisie", "Championship")
    pool += sorted([f for f in (js or []) if not is_fake(f) and future(f) and f.get("tournamentName") in top
                    and not bad.search(f"{f.get('tournamentName')} {f.get('participant1Name')} {f.get('participant2Name')}")],
                   key=lambda f: f.get("startTime") or "")
    seen, pre = set(), []
    for f in pool:
        if f["fixtureId"] in seen or len(pre) >= 2:
            continue
        seen.add(f["fixtureId"])
        o, e2 = _get("/odds", {"fixtureId": f["fixtureId"], "oddsFormat": "decimal"}, cooldown=0.3)
        budget.spend()
        r = dict(match=f'{f.get("participant1Name")} – {f.get("participant2Name")} · {f.get("tournamentName")} · {f.get("startTime")}', err=e2)
        if o:
            bks = o.get("bookmakerOdds") or {}
            r["n_bookmakers"] = len(bks)
            for tn, nm in ((1, f.get("participant1Name")), (2, f.get("participant2Name"))):
                for ln in (0.5, 1.5):
                    b = parse_odds(o, mk, tn, ln)
                    r[f"{nm} over {ln}"] = [f'{x["b"]} {x["o"]}' for x in b[:6]] + ([f"… skupaj {len(b)}"] if len(b) > 6 else [])
            r["has_20bet"] = any(base_book(k) == "20bet" for k in bks)
            tt, allk = {}, set()
            for slug, bk in bks.items():
                ks = list((bk.get("markets") or {}).keys())
                allk.update(ks)
                hit = [k for k in ks if str(k).isdigit() and int(k) in mk]
                if hit:
                    tt[slug] = len(hit)
            r["books_with_tt"] = dict(list(tt.items())[:15])
            r["market_key_sample"] = sorted(map(str, allk))[:25]
            for slug, bk in bks.items():                    # surov vzorec enega trga gol ekipe (format)
                for k, m in (bk.get("markets") or {}).items():
                    if str(k).isdigit() and int(k) in mk:
                        r["raw_sample"] = dict(slug=slug, market=k, meta=mk[int(k)], body=json.dumps(m)[:700])
                        break
                if "raw_sample" in r:
                    break
            if "raw_sample" not in r and bks:
                slug, bk = next(iter(bks.items()))
                k, m = next(iter((bk.get("markets") or {"-": {}}).items()))
                r["raw_any"] = dict(slug=slug, market=k, body=json.dumps(m)[:500])
        pre.append(r)
    rep["pregame"] = pre
    rep["account_after"] = dict(used=budget.st.get("used"), limit=budget.st.get("limit"))
    rep["diag"] = DIAG[:]
    meta["oddspapi_probe"] = rep
    return rep
