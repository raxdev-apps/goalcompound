# GoalCompound v1.0 · by RAXDEV

![GoalCompound](screenshots/showcase.png)

Mobilna PWA za disciplinirane **single** stave na gole: najmanjša kvota **1.50**, **0–6** stav na dan, vložek **1R**
z **mesečnim rebalansom** (1R = 1 % bankrolla na začetku meseca). Infrastruktura: GitHub Pages + GitHub Actions, **0 €/mesec**.

## Trgi
| Trg | Pogoj ekipe | Pogoj nasprotnika / kvote |
|---|---|---|
| Team Over 1.5 (TO15) | ≥ 50 % zadnjih tekem doma/v gosteh z 2+ goloma, povp. ≥ 1.55 | obramba nasprotnika ni nadpovprečno zaprta (faktor ≥ 0.95) |
| Underdog Team Over 0.5 (UD05) | avtsajder zadel na ≥ 70 % zadnjih tekem | favorit prejel na ≥ 55 % tekem, kvota za zmago avtsajderja ≥ 2.20 |

Potrjen predlog: kvota ≥ 1.50 **in** `p × kvota − 1 ≥ 5 %` (in ≤ 25 %, sicer sumljivo).

## Zagon
```bash
python -m unittest discover tests          # testi
python tests/make_sample.py 2026-12-12      # sintetični podatki
GC_EXTRA= python -m engine.run --date 2026-12-12 --offline tests/sample
python -m http.server 8000                  # odpri http://localhost:8000
```

## Namestitev na GitHub (5 min)
1. Ustvari **javni** repozitorij `goalcompound` in naloži vse datoteke.
2. *Settings → Pages*: Source = **Deploy from a branch**, branch `main`, mapa `/ (root)`.
3. Brezplačen ključ na [the-odds-api.com](https://the-odds-api.com) → *Settings → Secrets → Actions* → `ODDS_API_KEY`.
4. (neobvezno) *Settings → Variables* → `GC_EXTRA` = `USA` (privzeto) ali npr. `USA,AUT,DNK`; `GC_UEFA` = `UCL,UEL,UECL` (privzeto: Liga prvakov, Evropska liga, Konferenčna liga).
5. *Actions → dailypicks → Run workflow*. Po prvem zagonu DEMO podatke zamenjajo resnični.
6. Na telefonu odpri `https://<uporabnik>.github.io/goalcompound/` → *Dodaj na začetni zaslon*.

## Struktura
```
index.html  styles.css  app.js  sw.js  manifest.webmanifest  icons/
data/daily_picks.json   data/history.json   data/meta.json       ← piše GitHub Actions
engine/config.py        vse nastavitve (pragovi, lige, krediti)
engine/sources.py       football-data.co.uk + The Odds API, predpomnilnik
engine/model.py         λ (napad × obramba × liga), Poisson, λ iz kvot trga
engine/select.py        trga, varnostni filter, izbor 0–6
engine/settle.py        obračun v R
engine/run.py           dnevni zagon
engine/aliases.json     usklajevanje imen ekip med viri (dopolnjuj)
.github/workflows/dailypicks.yml
tests/
```

## Opozorila
* Model ne zagotavlja dobička; kvote team_totals so v brezplačnem API-ju za evropski nogomet lahko redke – takrat je predlog
  označen **»preveri kvoto ≥ X«** in ga potrdiš sam z vnosom kvote.
* Stave samo, če je to v tvoji državi zakonito in si polnoleten. Igraj odgovorno.

## v1.0.0 (december 2026)
- Predstran s predogledom aplikacije v telefonu, animiranim ozadjem (igrišče + borzni graf) in trakom kvot; vstop v aplikacijo z gumbom »Odpri aplikacijo«.
- Aplikacija: Domov, Stave, Bankroll, Rast, Rezultati; vodič po korakih; SL/EN.
- Preklop LIVE / DEMO (demo podatki v `data/demo.json`).
- Trije dizajni (Stadion – privzet temno zelen, Terminal, Champions), temen/svetel način.
- Bankroll v brskalniku, 1R mesečni rebalans, CLV, izvoz/uvoz.
- Nameščena PWA (`?app=1`) se odpre neposredno v aplikaciji brez predstrani.
