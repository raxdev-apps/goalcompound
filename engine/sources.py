"""Viri podatkov z dvostopenjskim filtriranjem in predpomnilnikom.

Stopnja 1 (0 kreditov): football-data.co.uk – rezultati (forma, golovi) + fixtures.csv
          (razpored in kvote 1X2, O/U 2.5) za glavne evropske lige.
          Dodatne lige (MLS ...): rezultati iz /new/<KODA>.csv, razpored + 1X2/totals
          iz The Odds API (1 klic na ligo, 2 kredita).
Stopnja 2 (1 kredit/tekmo): The Odds API /events/{id}/odds?markets=team_totals
          SAMO za kandidate, ki so prestali statistične pogoje.
"""
import calendar
import csv, io, json, os, time, unicodedata, re
import urllib.request, urllib.parse
from datetime import datetime, date, timedelta
from zoneinfo import ZoneInfo

from . import config as C

UA = {"User-Agent": "GoalCompound/1.0 (+github pages pwa)"}

# diagnostika (samo zapis, ne vpliva na odločitve): kaj so vrnile poizvedbe za kvote
DIAG = []


# ------------------------------------------------------------------ http + cache
def _cache_path(key):
    os.makedirs(C.CACHE_DIR, exist_ok=True)
    return os.path.join(C.CACHE_DIR, re.sub(r"[^A-Za-z0-9_.-]", "_", key))


def http_get(url, max_age_h=6.0, headers_out=None):
    """GET z datotečnim predpomnilnikom (GitHub Actions cache ga ohrani med zagoni)."""
    path = _cache_path(url.split("apiKey=")[0])
    if os.path.exists(path) and time.time() - os.path.getmtime(path) < max_age_h * 3600:
        with open(path, "rb") as f:
            return f.read()
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=40) as r:
        body = r.read()
        if headers_out is not None:
            headers_out.update({k.lower(): v for k, v in r.headers.items()})
    with open(path, "wb") as f:
        f.write(body)
    return body


def _decode(b):
    for enc in ("utf-8-sig", "latin-1"):
        try:
            return b.decode(enc)
        except UnicodeDecodeError:
            pass
    return b.decode("utf-8", "replace")


def read_csv_bytes(b):
    rows = list(csv.DictReader(io.StringIO(_decode(b))))
    return [{(k or "").strip(): (v or "").strip() for k, v in r.items()} for r in rows]


# ------------------------------------------------------------------ helpers
def norm_team(name):
    """Normalizirano ime za ujemanje med viri (football-data.co.uk ↔ The Odds API)."""
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"\b(fc|cf|afc|sc|ac|sv|fk|cd|ud|rc|bk|if|ff|club|de|the|sk|kv|krc|ogc|losc|bsc|vfb|vfl|tsg|ssc|ss|gnk|nk|cfr|rsc|kaa|krc|fsv|sl|as)\b", " ", s)
    s = re.sub(r"[^a-z0-9]", "", s)
    return ALIASES.get(s, s)


def _load_aliases():
    p = os.path.join(os.path.dirname(__file__), "aliases.json")
    if os.path.exists(p):
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    return {}


ALIASES = _load_aliases()


def parse_date(s):
    for fmt in ("%d/%m/%Y", "%d/%m/%y", "%Y-%m-%d"):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            pass
    return None


def fnum(r, *keys):
    for k in keys:
        v = r.get(k, "")
        try:
            x = float(v)
            if x > 1.0:
                return x
        except ValueError:
            pass
    return None


def season_code(d):
    y = d.year % 100 if d.month >= 7 else (d.year - 1) % 100
    return f"{y:02d}{(y + 1) % 100:02d}"


# ------------------------------------------------------------------ results (stopnja 1)
def _result_row(league, r, home_k, away_k, hg_k, ag_k):
    d = parse_date(r.get("Date", ""))
    if not d or r.get(hg_k, "") == "" or r.get(ag_k, "") == "":
        return None
    try:
        hg, ag = int(float(r[hg_k])), int(float(r[ag_k]))
    except ValueError:
        return None
    return dict(league=league, date=d, home=r[home_k], away=r[away_k], hg=hg, ag=ag,
                close=dict(h=fnum(r, "AvgCH", "PSCH"), d=fnum(r, "AvgCD", "PSCD"),
                           a=fnum(r, "AvgCA", "PSCA"), o25=fnum(r, "AvgC>2.5", "PC>2.5")))


def load_results(today, offline_dir=None):
    """Vrne seznam odigranih tekem (trenutna + prejšnja sezona) za vse aktivne lige."""
    out = []
    seasons = [season_code(today), season_code(today - timedelta(days=365))]
    for div in C.MAIN_DIVS:
        for s in seasons:
            try:
                b = _offline(offline_dir, f"{div}.csv") if offline_dir else \
                    http_get(f"{C.FD_BASE}/mmz4281/{s}/{div}.csv", max_age_h=6 if s == seasons[0] else 24 * 30)
            except Exception as e:  # liga/sezona morda ne obstaja
                print(f"[results] {div} {s}: {e}")
                continue
            if b is None:
                continue
            for r in read_csv_bytes(b):
                m = _result_row(div, r, "HomeTeam", "AwayTeam", "FTHG", "FTAG")
                if m:
                    out.append(m)
            if offline_dir:
                break
    for code in sorted(set(C.ENABLED_EXTRA) | set(C.RESULTS_EXTRA)):
        code = code.strip()
        if code not in C.EXTRA_LEAGUES:
            continue
        try:
            b = _offline(offline_dir, f"{code}.csv") if offline_dir else http_get(f"{C.FD_BASE}/new/{code}.csv", max_age_h=12)
        except Exception as e:
            print(f"[results] {code}: {e}")
            continue
        if b is None:
            continue
        for r in read_csv_bytes(b):
            m = _result_row(code, r, "Home", "Away", "HG", "AG")
            if m and (today - m["date"]).days < 500:
                out.append(m)
    # dvojnike (ista tekma v dveh datotekah) odstranimo
    seen, uniq = set(), []
    for m in sorted(out, key=lambda x: x["date"]):
        k = (m["league"], m["date"], norm_team(m["home"]), norm_team(m["away"]))
        if k not in seen:
            seen.add(k)
            uniq.append(m)
    return uniq


def _offline(d, name):
    p = os.path.join(d, name)
    if not os.path.exists(p):
        return None
    with open(p, "rb") as f:
        return f.read()


# ------------------------------------------------------------------ fixtures (stopnja 1)
def load_fixtures(start, end, offline_dir=None, credits=None):
    """Tekme z začetkom v oknu [start, end) (npr. naslednjih 24 ur) s kvotami 1X2 in O/U 2.5.
    Vrne (seznam tekem, datum prve tekme po koncu okna ali None)."""
    tz = ZoneInfo(C.TZ)
    uk = ZoneInfo("Europe/London")
    fx = []
    future = set()
    b = _offline(offline_dir, "fixtures.csv") if offline_dir else http_get(f"{C.FD_BASE}/fixtures.csv", max_age_h=3)
    for r in read_csv_bytes(b or b""):
        div = r.get("Div")
        if div not in C.MAIN_DIVS:
            continue
        d = parse_date(r.get("Date", ""))
        if not d:
            continue
        t = r.get("Time") or "15:00"
        try:
            ko = datetime.strptime(f"{d} {t}", "%Y-%m-%d %H:%M").replace(tzinfo=uk).astimezone(tz)
        except ValueError:
            continue
        if ko >= end:
            future.add(ko.date())
        if not (start <= ko < end):
            continue
        fx.append(dict(league=div, kickoff=ko.isoformat(), home=r["HomeTeam"], away=r["AwayTeam"],
                       odds=dict(h=fnum(r, "AvgH", "B365H"), d=fnum(r, "AvgD", "B365D"), a=fnum(r, "AvgA", "B365A"),
                                 o25=fnum(r, "Avg>2.5", "B365>2.5"), u25=fnum(r, "Avg<2.5", "B365<2.5"))))
    # rezerva: football-data.co.uk fixtures.csv je včasih zastarel -> za lige brez tekem v oknu
    # seznam dogodkov (0 kreditov) in kvote iz The Odds API (2 kredita na ligo, samo če so tekme v oknu)
    if C.FALLBACK_ODDS_API and (offline_dir or C.ODDS_API_KEY):
        have_divs = {f["league"] for f in fx}
        order = [d for d in C.MAIN_DIVS if d in C.FOCUS_LEAGUES] + [d for d in C.MAIN_DIVS if d not in C.FOCUS_LEAGUES]
        used = 0
        for div in order:
            if div in have_divs or used >= C.MAX_FALLBACK_LEAGUES:
                continue
            sport = C.MAIN_DIVS[div][1]
            if offline_dir:
                b = _offline(offline_dir, f"oddsapi_{div}.json")
                events = json.loads(b) if b else []
            else:
                evs = odds_api_events(sport, credits)
                kos = [datetime.fromisoformat(e["commence_time"].replace("Z", "+00:00")).astimezone(tz) for e in evs]
                future.update(k.date() for k in kos if k >= end)
                if not any(start <= k < end for k in kos):
                    continue
                events = odds_api_featured(sport, credits)
            added = False
            for ev in events:
                ko = datetime.fromisoformat(ev["commence_time"].replace("Z", "+00:00")).astimezone(tz)
                if ko >= end:
                    future.add(ko.date())
                if not (start <= ko < end):
                    continue
                fx.append(dict(league=div, kickoff=ko.isoformat(), home=ev["home_team"], away=ev["away_team"],
                               odds=_avg_featured(ev), odds_api_id=ev.get("id")))
                added = True
            used += 1 if added else 0
    # dodatne lige (MLS ...) – razpored in kvote iz The Odds API
    for code in C.ENABLED_EXTRA:
        code = code.strip()
        if code not in C.EXTRA_LEAGUES:
            continue
        if offline_dir:
            b = _offline(offline_dir, f"oddsapi_{code}.json")
            events = json.loads(b) if b else []
        else:
            events = odds_api_featured(C.EXTRA_LEAGUES[code][1], credits)
        for ev in events:
            ko = datetime.fromisoformat(ev["commence_time"].replace("Z", "+00:00")).astimezone(tz)
            if ko >= end:
                future.add(ko.date())
            if not (start <= ko < end):
                continue
            fx.append(dict(league=code, kickoff=ko.isoformat(), home=ev["home_team"], away=ev["away_team"],
                           odds=_avg_featured(ev), odds_api_id=ev.get("id")))
    # evropski pokali: najprej brezplačen seznam dogodkov, kvote (2 kredita) samo če je danes tekma
    for code in C.ENABLED_UEFA:
        code = code.strip()
        if code not in C.UEFA:
            continue
        sport = C.UEFA[code][1]
        if offline_dir:
            b = _offline(offline_dir, f"oddsapi_{code}.json")
            events = json.loads(b) if b else []
        else:
            evs = odds_api_events(sport, credits)
            kos = [datetime.fromisoformat(e["commence_time"].replace("Z", "+00:00")).astimezone(tz) for e in evs]
            future.update(k.date() for k in kos if k >= end)
            events = odds_api_featured(sport, credits) if any(start <= k < end for k in kos) else []
        for ev in events:
            ko = datetime.fromisoformat(ev["commence_time"].replace("Z", "+00:00")).astimezone(tz)
            if ko >= end:
                future.add(ko.date())
            if not (start <= ko < end):
                continue
            fx.append(dict(league=code, kickoff=ko.isoformat(), home=ev["home_team"], away=ev["away_team"],
                           odds=_avg_featured(ev), odds_api_id=ev.get("id")))
    return fx, (min(future) if future else None)


def _avg_featured(ev):
    acc = {"h": [], "d": [], "a": [], "o25": [], "u25": []}
    for bk in ev.get("bookmakers", []):
        for mk in bk.get("markets", []):
            for o in mk.get("outcomes", []):
                if mk["key"] == "h2h":
                    k = "h" if o["name"] == ev["home_team"] else "a" if o["name"] == ev["away_team"] else "d"
                    acc[k].append(o["price"])
                elif mk["key"] == "totals" and abs(o.get("point", 0) - 2.5) < 1e-9:
                    acc["o25" if o["name"] == "Over" else "u25"].append(o["price"])
    return {k: (round(sum(v) / len(v), 3) if v else None) for k, v in acc.items()}


# ------------------------------------------------------------------ The Odds API
class Credits:
    """Sledenje porabi kreditov (500/mesec) z dnevnim proračunom."""
    def __init__(self, state):
        self.state = state  # dict iz data/meta.json

    def start_day(self, today):
        """Dnevni proračun = (stanje - rezerva) / preostali dnevi v mesecu."""
        cb = self.state.get("cb") or {}
        if cb.get("d") == today.isoformat():
            return
        rem = self.state.get("odds_api_remaining")
        rem = 500 if rem is None else rem
        left = calendar.monthrange(today.year, today.month)[1] - today.day + 1
        self.state["cb"] = dict(d=today.isoformat(), b=max(0, int((rem - C.CREDIT_RESERVE) / left)), p=0, s=0)

    def can_spend(self, n=1, kind=None):
        rem = self.state.get("odds_api_remaining")
        if not C.ODDS_API_KEY or (rem is not None and rem - n < C.CREDIT_RESERVE):
            return False
        cb = self.state.get("cb")
        if C.DAILY_CREDIT_LIMIT and kind and cb and cb.get("d"):
            if cb.get("p", 0) + cb.get("s", 0) + n > cb["b"] * C.CREDIT_TOTAL:
                return False
            share = C.CREDIT_SHARE.get(kind, 1.0)
            return cb.get(kind[0], 0) + n <= cb["b"] * share
        return True

    def note(self, label, cost, skipped=False):
        """Zapis porabe po vrstah klicev (zadnjih 14 dni) za meritev namesto ocene."""
        day = self.state.get("cb", {}).get("d") or "?"
        u = self.state.setdefault("usage", {})
        d = u.setdefault(day, {})
        key = label.split(":")[0]
        d[key] = d.get(key, 0) + cost
        d["_calls"] = d.get("_calls", 0) + 1
        if skipped:
            d["_skipped"] = d.get("_skipped", 0) + 1
        for k in sorted(u)[:-14]:
            u.pop(k)

    def spent_today(self, key=None):
        day = self.state.get("cb", {}).get("d")
        d = (self.state.get("usage") or {}).get(day, {})
        if key:
            return d.get(key, 0)
        return sum(v for k, v in d.items() if not k.startswith("_"))

    @staticmethod
    def day_weight(d):
        return C.WEEKEND_WEIGHT if d.weekday() >= 5 else 1.0

    def odds_budget_left(self):
        """Krediti, ki jih danes še smemo porabiti za kvote stavnic.
        Preostanek meseca (stanje - rezerva - ocena ostalih klicev) se razdeli po utežeh dni:
        sobota in nedelja dobita WEEKEND_WEIGHT × delež delovnega dne (največ ponudbe).
        Proračun se vsak dan preračuna iz pravega stanja, zato mesec nikoli ne pade pod rezervo."""
        rem = self.state.get("odds_api_remaining")
        if not C.ODDS_API_KEY or rem is None:
            return 0 if not C.ODDS_API_KEY else C.ODDS_LOOKUP_CREDITS_MAX
        cb = self.state.get("cb") or {}
        try:
            d = date.fromisoformat(cb.get("d"))
        except (TypeError, ValueError):
            d = date.today()
        last = calendar.monthrange(d.year, d.month)[1]
        days = [d.replace(day=k) for k in range(d.day, last + 1)]
        W = sum(self.day_weight(x) for x in days)
        spent = self.spent_today("odds")
        pool = rem + spent - C.CREDIT_RESERVE - C.OTHER_CREDITS_PER_DAY * len(days)
        share = pool * self.day_weight(d) / max(1.0, W)                # delež tega dne na začetku dneva
        hard = C.ODDS_LOOKUP_CREDITS_MAX_WEEKEND if d.weekday() >= 5 else C.ODDS_LOOKUP_CREDITS_MAX
        cap = min(hard, int(share))
        return max(0, min(cap - spent, rem - C.CREDIT_RESERVE))

    def update(self, headers, kind=None):
        if "x-requests-remaining" in headers:
            old = self.state.get("odds_api_remaining")
            self.state["odds_api_remaining"] = int(float(headers["x-requests-remaining"]))
            self.state["odds_api_used"] = int(float(headers.get("x-requests-used", 0)))
            cb = self.state.get("cb")
            if kind and cb and old is not None and self.state["odds_api_remaining"] < old:
                cb[kind[0]] = cb.get(kind[0], 0) + (old - self.state["odds_api_remaining"])


def _odds_api(path, params, credits, cost, kind="picks", label=None):
    """Plačljiv klic The Odds API. cost = najvišja možna cena (za preverjanje meje)."""
    if credits is None or not credits.can_spend(cost, kind):
        if credits is not None:
            credits.note(label or path, 0, skipped=True)
        return None
    q = urllib.parse.urlencode({**params, "apiKey": C.ODDS_API_KEY})
    h = {}
    try:
        body = http_get(f"{C.ODDS_API}{path}?{q}", max_age_h=2, headers_out=h)
    except Exception as e:
        print(f"[odds-api] {path}: {e}")
        return None
    credits.update(h, kind)
    DIAG_LAST.clear()
    DIAG_LAST.update(cost=h.get("x-requests-last"), cached=not h)
    if h:                                           # iz predpomnilnika = 0 kreditov
        credits.note(label or path, int(float(h.get("x-requests-last", 0) or 0)))
    return json.loads(body)


DIAG_LAST = {}


def odds_api_featured(sport, credits):
    return _odds_api(f"/sports/{sport}/odds", dict(regions=C.ODDS_REGIONS, markets="h2h,totals",
                                                   oddsFormat="decimal"), credits, 2, label=f"featured:{sport}") or []


def odds_api_events(sport, credits):
    """Seznam dogodkov – ta klic ne porablja kreditov."""
    if not C.ODDS_API_KEY:
        return []
    q = urllib.parse.urlencode({"apiKey": C.ODDS_API_KEY})
    try:
        return json.loads(http_get(f"{C.ODDS_API}/sports/{sport}/events?{q}", max_age_h=6))
    except Exception as e:
        print(f"[odds-api events] {sport}: {e}")
        return []


def odds_api_scores(sport, credits, days_from=3):
    """Končni rezultati zadnjih dni (2 kredita na tekmovanje) – za obračun pokalov
    in rezervo, ko football-data.co.uk še ni osvežen."""
    data = _odds_api(f"/sports/{sport}/scores", dict(daysFrom=days_from, dateFormat="iso"), credits, 2, "settle", label=f"scores:{sport}")
    out = []
    for ev in data or []:
        if not ev.get("completed") or not ev.get("scores"):
            continue
        sc = {norm_team(x["name"]): x.get("score") for x in ev["scores"]}
        try:
            hg, ag = int(sc[norm_team(ev["home_team"])]), int(sc[norm_team(ev["away_team"])])
        except (KeyError, TypeError, ValueError):
            continue
        out.append(dict(id=ev.get("id"), commence_time=ev["commence_time"],
                        home=ev["home_team"], away=ev["away_team"], hg=hg, ag=ag))
    return out


def fetch_event_market(sport, event_id, market, credits, regions=None):
    """En plačljiv klic za en dogodek in en trg (team_totals ali alternate_team_totals).
    Odgovor vsebuje vse ekipe in linije tekme, zato zadošča za vse kandidate te tekme.
    Cena = 1 kredit na regijo, ki vrne podatke; prazen odgovor je brezplačen. None = klic ni bil izveden."""
    regions = regions or C.TT_REGIONS
    n_reg = len([r for r in regions.split(",") if r.strip()])
    data = _odds_api(f"/sports/{sport}/events/{event_id}/odds",
                     dict(regions=regions, markets=market, oddsFormat="decimal"), credits, n_reg, "picks",
                     label=f"odds:{market}")
    d = dict(kind=market, sport=sport, event=event_id)
    if data is None:
        d["result"] = "ni klica (krediti ali napaka)"
    else:
        d.update(cost=DIAG_LAST.get("cost"), n_books=len(data.get("bookmakers", [])),
                 books=[bk.get("key") for bk in data.get("bookmakers", [])][:15])
    DIAG.append(d)
    return data


def parse_books(data, team_api, line, market):
    out = []
    for bk in data.get("bookmakers", []):
        for mk in bk.get("markets", []):
            if mk.get("key") != market:
                continue
            for o in mk.get("outcomes", []):
                if o.get("name") == "Over" and abs(float(o.get("point", -1)) - line) < 1e-9 \
                        and team_close(o.get("description", ""), team_api):
                    out.append(dict(b=bk.get("title") or bk.get("key"), o=float(o["price"]), m=market,
                                    t=mk.get("last_update") or bk.get("last_update")))
    return out


def merge_books(*lists, limit=10):
    """Združi sezname; pri podvojeni stavnici obdrži višjo kvoto. Vrne do `limit` najboljših."""
    best = {}
    for lst in lists:
        for x in lst or []:
            k = x["b"].lower()
            if k not in best or x["o"] > best[k]["o"]:
                best[k] = x
    return sorted(best.values(), key=lambda x: -x["o"])[:limit]


def team_close(a, b):
    """Ujemanje imen ekip med viri: enaka normalizirana imena ali eno vsebuje drugo (≥ 4 znake),
    npr. 'Besiktas' ↔ 'Besiktas JK', 'Gaziantep' ↔ 'Gazişehir Gaziantep'."""
    a, b = norm_team(a or ""), norm_team(b or "")
    if not a or not b:
        return False
    if a == b:
        return True
    return min(len(a), len(b)) >= 4 and (a in b or b in a)


def match_event(events, home, away, kickoff=None):
    """Poišče dogodek v The Odds API: obe imeni se ujemata (team_close); če je podan začetek,
    mora biti razlika ≤ 3 ure. Vrne dogodek ali None."""
    ko = None
    if kickoff:
        try:
            ko = datetime.fromisoformat(kickoff)
        except ValueError:
            ko = None
    for ev in events or []:
        if not (team_close(ev.get("home_team", ""), home) and team_close(ev.get("away_team", ""), away)):
            continue
        if ko and ev.get("commence_time"):
            t = datetime.fromisoformat(ev["commence_time"].replace("Z", "+00:00"))
            if abs((t - ko).total_seconds()) > 3 * 3600:
                continue
        return ev
    return None


# ------------------------------------------------------------------ rezultati: ESPN (brezplačno, brez kreditov)
def espn_scores(code, day):
    """Končani rezultati lige za dan (date) iz javnega ESPN scoreboarda. 0 kreditov."""
    slug = C.ESPN_SLUGS.get(code)
    if not slug:
        return []
    url = f"{C.ESPN_BASE}/{slug}/scoreboard?dates={day.strftime('%Y%m%d')}&limit=200"
    try:
        data = json.loads(http_get(url, max_age_h=0.1))
    except Exception as e:
        print(f"[espn] {slug} {day}: {e}")
        return []
    out = []
    for ev in data.get("events", []):
        try:
            comp = ev["competitions"][0]
            if not (comp.get("status") or ev.get("status", {})).get("type", {}).get("completed"):
                continue
            t = {c["homeAway"]: c for c in comp["competitors"]}
            out.append(dict(home=t["home"]["team"]["displayName"], away=t["away"]["team"]["displayName"],
                            hg=int(float(t["home"]["score"])), ag=int(float(t["away"]["score"]))))
        except (KeyError, IndexError, TypeError, ValueError):
            continue
    return out
