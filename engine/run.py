"""Dnevni zagon: python -m engine.run [--date YYYY-MM-DD] [--offline tests/sample]

1. naloži rezultate (forma) in razpored s kvotami 1X2/O-U (0 kreditov)
2. obračuna včerajšnje predloge v data/history.json
3. zgradi kandidate (statistični pogoji + varnostni filter)
4. za najboljše kandidate pridobi kvote team_totals (≤ MAX_TEAM_TOTAL_LOOKUPS kreditov)
5. zapiše data/daily_picks.json (0–6 predlogov), history.json in meta.json
"""
import argparse, json, os
from datetime import datetime, date, timedelta
from zoneinfo import ZoneInfo

from . import config as C
from . import oddspapi
from .sources import (DIAG, load_results, load_fixtures, Credits, odds_api_events, norm_team, odds_api_scores, espn_scores,
                      fetch_event_market, parse_books, merge_books, match_event)
from .model import TeamTable
from .select import build_candidates, attach_odds, rank_and_pick
from .settle import settle, results_from_scores, results_from_espn

MODEL_VERSION = "1.0.2"


def jload(name, default):
    p = os.path.join(C.DATA_DIR, name)
    if os.path.exists(p):
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    return default


def jsave(name, obj):
    os.makedirs(C.DATA_DIR, exist_ok=True)
    with open(os.path.join(C.DATA_DIR, name), "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1, default=str)


def _lg(league):
    return C.MAIN_DIVS.get(league) or C.EXTRA_LEAGUES.get(league) or C.UEFA.get(league)


def sport_key(league):
    return _lg(league)[1]


def league_name(league):
    return _lg(league)[0]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date")
    ap.add_argument("--offline", help="mapa z vzorčnimi CSV/JSON (brez omrežja)")
    ap.add_argument("--mode", choices=["picks", "settle", "probe", "opprobe"], default="picks",
                    help="picks = obračun + novi predlogi za naslednjih 24 ur; settle = samo obračun končanih tekem")
    a = ap.parse_args()
    tz = ZoneInfo(C.TZ)
    today = date.fromisoformat(a.date) if a.date else datetime.now(tz).date()

    meta = jload("meta.json", {})
    month = today.strftime("%Y-%m")
    if meta.get("credits_month") != month:            # krediti se ponastavijo 1. v mesecu
        meta.update(credits_month=month, odds_api_remaining=None)
    credits = Credits(meta)
    credits.start_day(today)

    if a.mode == "opprobe":                          # preizkus OddsPapi (~4 zahtevki), predlogi ostanejo nespremenjeni
        rep = oddspapi.probe(meta, today, C.DATA_DIR, jload("daily_picks.json", {}).get("picks") or [])
        print(json.dumps(rep, ensure_ascii=False, indent=1))
        jsave("meta.json", meta)
        return
    if a.mode == "probe":                            # enkraten preizkus pokritosti stavnic
        from .probe import run as probe_run
        probe_run(meta, credits, jload("daily_picks.json", {}).get("picks") or [], sport_key)
        jsave("meta.json", meta)
        return

    results = load_results(today, a.offline)
    history = jload("history.json", [])
    if meta.pop("demo", False) and not a.offline:      # prvi pravi zagon: zavrži DEMO zgodovino
        history = []
    now = datetime.now(tz)
    extra = [] if a.offline else results_from_espn(history, today, espn_scores, now)      # brezplačno
    if C.SCORES_FALLBACK_ODDS_API and not a.offline and os.environ.get("GC_NO_API") != "1":
        done = {(e["league"], norm_team(e["home"]), norm_team(e["away"])) for e in extra}
        extra += results_from_scores([h for h in history if (h["league"], norm_team(h["home"]), norm_team(h["away"])) not in done],
                                     results, today, lambda sp: odds_api_scores(sp, credits), sport_key, now)
    pending_before = {h["id"] for h in history if h.get("result") == "pending"}
    n_settled = settle(history, results + extra, today)
    newly = [h for h in history if h["id"] in pending_before and h.get("result") != "pending"]
    trigger = os.environ.get("GC_TRIGGER", "manual")

    if a.mode == "settle":                           # samo označi končane tekme
        if not newly and n_settled == 0:             # nič novega: brez zapisa in commita (zagon lahko teče na vsaki 2 uri)
            print(f"{today}: način settle, ni novih rezultatov")
            return
        jsave("history.json", history)
        meta.update(last_run=now.isoformat(timespec="seconds"), settled_last_run=n_settled)
        prev = jload("daily_picks.json", {})
        log_update(meta, update_block(now, "settle", trigger, prev.get("candidates"), len(prev.get("picks") or []),
                                      newly, history))
        jsave("meta.json", meta)
        print(f"{today}: način settle, obračunano {n_settled}, krediti {meta.get('odds_api_remaining')}")
        return

    last_result = max((m["date"] for m in results), default=None)
    stale = last_result is None or (today - last_result).days > C.MAX_RESULTS_AGE_DAYS
    # okno 24 ur: od zdaj naprej (ali, pri ročnem datumu, od polnoči tistega dne)
    start = datetime.combine(today, datetime.min.time(), tzinfo=tz) if a.date else now
    end = start + timedelta(hours=24)
    fixtures, next_date = load_fixtures(start, end, a.offline, credits)
    table = TeamTable(results, today)

    cands, excluded = [], []
    if not stale:
        for fx in fixtures:
            cs, why = build_candidates(fx, table)
            if why:
                excluded.append(dict(match=f"{fx['home']} – {fx['away']}", reasons=why))
            cands.extend(cs)

    # stopnja 2: kvote stavnic samo za najbolj obetavne kandidate (glej lookup_odds)
    lookup_odds(cands, meta, credits, today, a.offline)
    meta["odds_diag"] = dict(at=datetime.now(tz).isoformat(timespec="seconds"), candidates=len(cands),
                             credits_after=meta.get("odds_api_remaining"), items=DIAG[:30])
    print("[odds-diag]", json.dumps(meta["odds_diag"], ensure_ascii=False)[:6000])

    picks = rank_and_pick(cands)
    for p in picks:
        p["league_name"] = league_name(p["league"])
        p.pop("focus_bonus", None)

    status = "stale_data" if stale else ("ok" if picks else "no_picks")
    jsave("daily_picks.json", dict(
        date=today.isoformat(), generated_at=datetime.now(tz).isoformat(timespec="seconds"),
        model_version=MODEL_VERSION, status=status, rules=dict(min_odds=C.MIN_ODDS, max_picks=C.MAX_PICKS_PER_DAY),
        scanned=len(fixtures), candidates=len(cands), picks=picks,
        last_results_date=str(last_result) if last_result else None,
        next_date=str(next_date) if next_date else None,
        credits_remaining=meta.get("odds_api_remaining")))

    known = {h["id"] for h in history}
    by_id = {h["id"]: h for h in history}
    for p in picks:
        h = by_id.get(p["id"])
        if h and h.get("result") == "pending" and p.get("odds_state") in ("ok", "none", "no_event") \
                and datetime.fromisoformat(p["kickoff"]) > datetime.now(tz) and h.get("status") in ("check", "tracked", "confirmed"):
            # ponovni zagon pred začetkom tekme: posodobi kvote in pravilo (igrano / spremljano / poštena kvota)
            if p["status"] == "confirmed":
                h.update({**p, "result": "pending", "r": None, "ref_odds": p["odds"]}); h.pop("ref_src", None)
            elif p["status"] == "rejected":
                h.update({**p, "status": "tracked", "result": "pending", "r": None, "ref_odds": p["odds"]}); h.pop("ref_src", None)
            else:
                h.update({**p, "status": "tracked", "result": "pending", "r": None, "ref_odds": p["fair_odds"], "ref_src": "fair"})
            continue
        if p["id"] not in known:
            if p["status"] == "rejected":           # samo kandidat: kvota znana, pod zahtevano -> spremljano
                history.append({**p, "status": "tracked", "result": "pending", "r": None, "ref_odds": p["odds"]})
            elif p["status"] == "confirmed":
                history.append({**p, "result": "pending", "r": None, "ref_odds": p["odds"]})
            else:                                   # stavnice ne ponujajo trga: spremljano po pošteni kvoti
                history.append({**p, "status": "tracked", "result": "pending", "r": None,
                                "ref_odds": p["fair_odds"], "ref_src": "fair"})
    # kandidati, katerim je trg kvote že znan, a prednost ni dosegla pravila -> "spremljano" (ne igrano); v Stave jih ni
    taken = {(p["league"], p["home"], p["away"]) for p in picks}
    for c in cands:
        if c["status"] != "rejected" or c.get("reject_reason") or c["id"] in known or (c["league"], c["home"], c["away"]) in taken:
            continue
        taken.add((c["league"], c["home"], c["away"]))
        history.append({**c, "status": "tracked", "league_name": league_name(c["league"]), "result": "pending", "r": None,
                        "ref_odds": c["odds"]})
        c.pop("focus_bonus", None)
    jsave("history.json", history)
    meta.update(last_run=datetime.now(tz).isoformat(timespec="seconds"), settled_last_run=n_settled)
    log_update(meta, update_block(datetime.now(tz), "picks", trigger, len(cands), len(picks), newly, history))
    jsave("meta.json", meta)
    print(f"{today}: tekem {len(fixtures)}, kandidatov {len(cands)}, predlogov {len(picks)}, "
          f"obračunano {n_settled}, status {status}, krediti {meta.get('odds_api_remaining')}")


def update_block(now, mode, trigger, candidates, picks, newly, history):
    """Povzetek zadnjega zagona za banner v aplikaciji."""
    cnt = lambda r: sum(1 for h in newly if h.get("result") == r)
    return dict(at=now.isoformat(timespec="seconds"), mode=mode,
                trigger="auto" if trigger == "schedule" else "manual",
                candidates=candidates, picks=picks, settled=len(newly),
                won=cnt("won"), lost=cnt("lost"), void=cnt("void"),
                open=sum(1 for h in history if h.get("result") == "pending"),
                results=[dict(id=h.get("id"), home=h.get("home"), away=h.get("away"), team=h.get("team"), result=h.get("result"),
                              r=h.get("r"), score=h.get("score")) for h in newly])


def log_update(meta, block):
    """last_update = zadnji zagon; update_log = zadnjih 40 zagonov za stran Novosti."""
    meta["last_update"] = block
    meta["update_log"] = ([block] + (meta.get("update_log") or []))[:40]


def jload_offline(d, name):
    if not d:
        return None
    p = os.path.join(d, name)
    if not os.path.exists(p):
        return {}
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def simulated_books(c, seed):
    """Samo za demo/teste brez omrežja: nekaj stavnic s pošteno kvoto × naključni faktor."""
    if seed is None:
        return None
    import random, zlib
    rnd = random.Random(zlib.crc32(f"{seed}{c['id']}".encode()))
    names = ["Pinnacle", "Betway", "Unibet", "Betsson", "William Hill", "Coolbet", "888sport"]
    n = rnd.randint(0, 6)
    base = c["fair_odds"] * rnd.uniform(0.88, 1.10)
    return [dict(b=names[i], o=round(base * rnd.uniform(0.95, 1.04), 2), m="alternate_team_totals", t=None) for i in range(n)]


def league_coverage(history=None):
    """Delež preverjanj po ligah, ki so vrnila ponudbo (ok) – iz zgodovine. Laplace: neznana liga = 0,5."""
    if history is None:
        history = jload("history.json", [])
    cov = {}
    for h in history:
        st = h.get("odds_state")
        if st in ("ok", "none", "no_event"):
            k = cov.setdefault(h.get("league"), [0, 0])
            k[0] += st == "ok"
            k[1] += 1
    return {lg: (ok + 1) / (n + 2) for lg, (ok, n) in cov.items()}


def lookup_priority(c, cov):
    """Vrstni red preverjanja kvot: najprej lige, kjer vir res ima ponudbo, nato kandidati najbližje igri
    (višja verjetnost modela), nazadnje nižja zahtevana kvota. Lige brez ponudbe so prazni odgovori (0 kreditov),
    a pridejo na konec, da proračun ne poteče pred obetavnimi kandidati."""
    return (-round(cov.get(c.get("league"), 0.5), 2), -c.get("p", 0), c["min_odds"])


def lookup_odds(cands, meta, credits, today, offline=None, prev_picks=None):
    """Kvote stavnic za kandidate (urejene po zahtevani kvoti).

    * En klic na tekmo za TT_PRIMARY (alternate_team_totals: vse linije obeh ekip) velja za vse kandidate tekme.
    * TT_SECONDARY (team_totals) le, če je stavnic < TT_SECONDARY_IF_BOOKS_BELOW ali nobena ne doseže zahtevane kvote.
    * Vsak klic gre skozi Credits.can_spend (rezerva) in dnevni proračun za kvote (odds_budget_left).
    * Kandidat, ki ima kvote že od današnjega zagona, jih obdrži (ponovni zagon ne porabi kreditov)."""
    cov = league_coverage()
    cands.sort(key=lambda c: lookup_priority(c, cov))
    if meta.get("lookups_date") != today.isoformat():   # dnevna meja čez vse zagone
        meta.update(lookups_date=today.isoformat(), lookups_n=0)
    if prev_picks is None:
        prev = jload("daily_picks.json", {})
        prev_picks = (prev.get("picks") or []) if prev.get("date") == today.isoformat() else []
    prev_by_id = {p["id"]: p for p in prev_picks if p.get("odds_state") in ("ok", "none", "no_event")}
    offline_tt = jload_offline(offline, "team_totals.json")
    events_cache, data_cache = {}, {}
    n_reg = len([r for r in C.TT_REGIONS.split(",") if r.strip()])

    def get(sk, ev_id, market):
        k = (ev_id, market)
        if k not in data_cache:
            if credits.odds_budget_left() < n_reg:
                return None                          # ne shranimo: morda pozneje ni potrebno
            data_cache[k] = fetch_event_market(sk, ev_id, market, credits)
        return data_cache[k]

    for c in cands:
        old = prev_by_id.get(c["id"])
        if old:                                      # že preverjeno danes
            attach_odds(c, old.get("books") if old.get("odds_state") == "ok" else [], old.get("odds_state"))
            c["odds_at"] = old.get("odds_at")
            for k in ("op_checked", "odds_src"):
                if old.get(k):
                    c[k] = old[k]
            continue
        if offline_tt is not None:
            attach_odds(c, simulated_books(c, offline_tt.get("simulate_seed")) if offline_tt else None)
            continue
        if meta["lookups_n"] >= C.MAX_TEAM_TOTAL_LOOKUPS:
            attach_odds(c, None, "not_checked")
            continue
        sk = sport_key(c["league"])
        ev_id, team_api = c.get("odds_api_id"), c["team"]
        if not ev_id:
            if sk not in events_cache:
                events_cache[sk] = odds_api_events(sk, credits)        # brezplačno
            ev = match_event(events_cache[sk], c["home"], c["away"], c["kickoff"])
            if not ev:
                DIAG.append(dict(kind="find_event", sport=sk, match=f'{c["home"]} – {c["away"]}',
                                 n_events=len(events_cache[sk]), result="tekma ni najdena"))
                attach_odds(c, [], "no_event")
                continue
            ev_id = ev["id"]
            team_api = ev["home_team"] if c["side"] == "H" else ev["away_team"]
            c["odds_api_id"] = ev_id
        d1 = get(sk, ev_id, C.TT_PRIMARY)
        if d1 is None:
            attach_odds(c, None, "not_checked")
            continue
        meta["lookups_n"] += 1
        books = parse_books(d1, team_api, c["line"], C.TT_PRIMARY)
        # drugi klic (glavna linija ekipe) samo, ko lahko spremeni odločitev: nobena kvota še ne doseže zahtevane
        # ali pa je stavnic premalo za zanesljivo najboljšo kvoto
        if not any(b["o"] >= c["min_odds"] for b in books) or len(books) < C.TT_SECONDARY_IF_BOOKS_BELOW:
            d2 = get(sk, ev_id, C.TT_SECONDARY)
            if d2:
                books = merge_books(books, parse_books(d2, team_api, c["line"], C.TT_SECONDARY), limit=C.MAX_BOOKS)
        attach_odds(c, merge_books(books, limit=C.MAX_BOOKS))
        c["odds_at"] = datetime.now(ZoneInfo(C.TZ)).isoformat(timespec="minutes")

    # rezervni vir: OddsPapi (300+ stavnic, tudi 20Bet) za kandidate, ki so ostali brez kvote
    if offline_tt is None:
        prev_op = {p["id"]: p for p in prev_picks if p.get("op_checked")}
        for c in cands:
            if c["id"] in prev_op and not c.get("op_checked"):
                c["op_checked"] = True                 # danes že preverjeno v OddsPapi
        try:
            n = oddspapi.fill(cands, meta, today, C.DATA_DIR, attach_odds)
            if n:
                print(f"[oddspapi] preverjenih {n} kandidatov")
        except Exception as e:                        # rezervni vir nikoli ne ustavi zagona
            print(f"[oddspapi] napaka: {e}")


if __name__ == "__main__":
    main()
