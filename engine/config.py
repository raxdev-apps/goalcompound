"""GoalCompound – osrednja konfiguracija (vse nastavitve na enem mestu)."""
import os

# ---------------------------------------------------------------- pravila stav
MIN_ODDS = 1.35            # najnižja dovoljena kvota za igrano stavo
MAX_PICKS_PER_DAY = 12     # 0–6 single stav na dan, skupaj čez oba trga
MIN_EDGE = 0.03            # najmanjša prednost (EV) za igrano stavo: p*kvota - 1 >= 3 %
MAX_EDGE = 0.25            # večji "edge" je sumljiv (napačna linija, zastarela kvota) -> izloči
MAX_P = 0.80               # nad tem je poštena kvota < 1.25 -> stavnica skoraj nikoli ne ponudi dovolj

# ---------------------------------------------------------------- model
FORM_N = 10                # zadnjih N tekem (skupaj)
VENUE_N = 8                # zadnjih N tekem doma / v gosteh
DECAY_DAYS = 120           # razpolovna doba uteži (dni)
SHRINK_K = 4.0             # "navidezne" povprečne tekme za krčenje proti ligi (Bayes)
VENUE_WEIGHT = 0.6         # delež doma/v gosteh v kombinaciji z zadnjo skupno formo
MODEL_WEIGHT = 0.5         # λ = w*model + (1-w)*trg (iz 1X2 in O/U 2.5); brez trga -> samo model
LAMBDA_MIN, LAMBDA_MAX = 0.20, 3.80

# ---------------------------------------------------------------- statistični pogoji trgov
TO15 = dict(min_share_2plus=0.50, min_avg_scored=1.55, min_opp_def=0.95)
UD05 = dict(min_share_scored=0.70, min_fav_conceded_share=0.55, min_dog_win_odds=2.20)

# ---------------------------------------------------------------- varnostni filter
MIN_MATCHES = 6            # najmanj tekem v vzorcu za vsako ekipo
MAX_DAYS_SINCE_LAST = 24   # daljši premor (reprezentanca, začetek sezone) -> izloči
MAX_MODEL_MARKET_GAP = 0.35  # |λ_model - λ_trg| / λ_trg
MAX_RESULTS_AGE_DAYS = 5   # če rezultati niso osveženi, dan preskočimo (0 predlogov)

# ---------------------------------------------------------------- viri podatkov
FD_BASE = "https://www.football-data.co.uk"
# glavne evropske lige (sezonske CSV + fixtures.csv s kvotami 1X2 in O/U 2.5)
MAIN_DIVS = {
    "E0": ("Premier League", "soccer_epl"),
    "E1": ("Championship", "soccer_efl_champ"),
    "E2": ("League One", "soccer_england_league1"),
    "E3": ("League Two", "soccer_england_league2"),
    "SC0": ("Scottish Premiership", "soccer_spl"),
    "D1": ("Bundesliga", "soccer_germany_bundesliga"),
    "D2": ("2. Bundesliga", "soccer_germany_bundesliga2"),
    "I1": ("Serie A", "soccer_italy_serie_a"),
    "I2": ("Serie B", "soccer_italy_serie_b"),
    "SP1": ("La Liga", "soccer_spain_la_liga"),
    "SP2": ("La Liga 2", "soccer_spain_segunda_division"),
    "F1": ("Ligue 1", "soccer_france_ligue_one"),
    "F2": ("Ligue 2", "soccer_france_ligue_two"),
    "N1": ("Eredivisie", "soccer_netherlands_eredivisie"),
    "B1": ("Jupiler Pro League", "soccer_belgium_first_div"),
    "P1": ("Primeira Liga", "soccer_portugal_primeira_liga"),
    "T1": ("Süper Lig", "soccer_turkey_super_league"),
    "G1": ("Super League Greece", "soccer_greece_super_league"),
}
# dodatne lige (en CSV z vsemi sezonami; razpored + kvote prek The Odds API)
EXTRA_LEAGUES = {
    "USA": ("MLS", "soccer_usa_mls"),
    "AUT": ("Austrian Bundesliga", "soccer_austria_bundesliga"),
    "DNK": ("Superliga", "soccer_denmark_superliga"),
    "NOR": ("Eliteserien", "soccer_norway_eliteserien"),
    "SWE": ("Allsvenskan", "soccer_sweden_allsvenskan"),
    "SWZ": ("Swiss Super League", "soccer_switzerland_superleague"),
    "POL": ("Ekstraklasa", "soccer_poland_ekstraklasa"),
    "ROU": ("Liga I", "soccer_romania_liga_1"),
    "FIN": ("Veikkausliiga", "soccer_finland_veikkausliiga"),
    "IRL": ("League of Ireland", "soccer_league_of_ireland"),
}
# rezultati dodatnih lig (0 kreditov) – za formo ekip v evropskih pokalih
RESULTS_EXTRA = ["AUT", "DNK", "NOR", "SWE", "SWZ", "POL", "ROU", "FIN", "IRL"]

# evropski pokali: razpored + 1X2/totals iz The Odds API (2 kredita na tekmovanje, samo na dneve s tekmami)
UEFA = {
    "UCL": ("Liga prvakov", "soccer_uefa_champs_league"),
    "UEL": ("Evropska liga", "soccer_uefa_europa_league"),
    "UECL": ("Konferenčna liga", "soccer_uefa_europa_conference_league"),
}
ENABLED_UEFA = [x for x in os.environ.get("GC_UEFA", "UCL,UEL,UECL").split(",") if x.strip()]
MODEL_WEIGHT_UEFA = 0.3        # ekipe iz različnih lig niso neposredno primerljive -> več teže trgu
MAX_MODEL_MARKET_GAP_UEFA = 0.60
ENABLED_EXTRA = [x for x in os.environ.get("GC_EXTRA", "USA").split(",") if x.strip()]   # privzeto samo MLS (varčevanje kreditov)
FOCUS_LEAGUES = {"N1", "D1", "SP1", "E0", "USA"}               # napadalne lige: +1 % k rangiranju

# ---------------------------------------------------------------- The Odds API (brezplačno: 500 kreditov/mesec)
ODDS_API = "https://api.the-odds-api.com/v4"
ODDS_API_KEY = os.environ.get("ODDS_API_KEY", "")
ODDS_REGIONS = "eu"
MAX_TEAM_TOTAL_LOOKUPS = 12      # največ kandidatov na dan, za katere iščemo kvote stavnic
TT_REGIONS = os.environ.get("GC_TT_REGIONS", "eu,uk")   # regije za kvote ekipe (1 kredit na regijo, ki vrne podatke)
TT_PRIMARY = "alternate_team_totals"   # vse linije (0.5, 1.5, 2.5 …) – preizkus 14. 12.: tu je bila linija 1.5
TT_SECONDARY = "team_totals"           # samo glavna linija ekipe – dodatni klic le po potrebi
TT_SECONDARY_IF_BOOKS_BELOW = 2        # dodatni klic, če je stavnic manj kot 2 ali nobena ne doseže zahtevane kvote (prihranek kreditov)
MAX_BOOKS = 10                         # koliko najboljših stavnic shranimo na kandidata
ODDS_LOOKUP_CREDITS_MAX = 18           # trdna dnevna meja kreditov za kvote stavnic (pon–pet)
ODDS_LOOKUP_CREDITS_MAX_WEEKEND = 40   # trdna meja za soboto in nedeljo (največ tekem)
WEEKEND_WEIGHT = 3.0                   # sobota/nedelja dobita 3 × delež delovnega dne (mesečni krediti se razdelijo po utežeh)
ODDS_DAY_FACTOR = 1.4                  # (ostane za združljivost; delež se zdaj računa po utežeh dni)
# OddsPapi (oddspapi.io) – rezervni vir kvot (300+ stavnic, tudi 20Bet) za kandidate brez kvote v The Odds API
OP_MONTH_LIMIT = 250                   # brezplačni paket: 250 zahtevkov / mesec (dejansko stanje se prebere iz /v4/account)
OP_RESERVE = 10                        # mesečna rezerva, ki ostane neporabljena
OP_DAY_CAP = 6                         # zahtevkov na delovni dan (1 seznam tekem + do 5 kandidatov)
OP_DAY_CAP_WEEKEND = 12                # zahtevkov ob sobotah in nedeljah
OP_SPORT_ID = 10                       # nogomet
OP_PERIODS = ("result", "fulltime")    # redni del tekme
# Samo uveljavljene evropske stavnice, dostopne igralcem v Sloveniji/EU (regionalne različice, npr. 888sport.es, se združijo).
# Izločeni so napovedni trgi in borze (Crypto.com, Fanatics Markets, Kalshi, Polymarket, Betfair Exchange) in obskurne stavnice,
# da je »najvišja kvota« realna – taka, ki jo igralec res dobi.
OP_BOOKS = ("20bet", "22bet", "1xbet", "bet365", "pinnacle", "williamhill", "unibet", "betway", "bwin", "betano", "888sport",
            "tipico", "interwetten", "admiralbet", "mozzartbet", "betsson", "nordicbet", "marathonbet", "betvictor", "10bet",
            "sportingbet", "stake", "ggbet", "melbet", "mostbet", "betclic", "bet-at-home", "superbet", "sisal", "snai",
            "betfair", "paddypower", "ladbrokes", "coral", "skybet", "fonbet", "parimatch", "vbet", "efbet", "winamax")
OTHER_CREDITS_PER_DAY = 2              # ocena ostalih klicev na dan (razpored/kvote lig); popravimo po meritvi (meta.usage)
FALLBACK_ODDS_API = os.environ.get("GC_FALLBACK", "1") != "0"   # razpored iz Odds API za lige, ki jih football-data nima
MAX_FALLBACK_LEAGUES = 6         # največ lig na zagon (2 kredita na ligo) – prednost imajo FOCUS_LEAGUES
CREDIT_RESERVE = 40              # pod to mejo ne porabimo več kreditov
CREDIT_SHARE = {"picks": 0.55, "settle": 1.0}   # obračun ima prednost (do celega dnevnega proračuna)
CREDIT_TOTAL = 1.25                              # skupaj največ 125 % dnevnega proračuna; proračun se vsak dan preračuna iz stanja   # delež dnevnega proračuna: kvote/razpored proti obračunu

TZ = "Europe/Ljubljana"
CACHE_DIR = os.environ.get("GC_CACHE", ".cache")
DATA_DIR = os.environ.get("GC_DATA", "data")

# ---------------------------------------------------------------- rezultati (brezplačno)
DAILY_CREDIT_LIMIT = os.environ.get("GC_DAILY_LIMIT", "0") == "1"   # dnevni proračun kreditov (trenutno izklopljen; ostane rezerva)
SCORES_FALLBACK_ODDS_API = os.environ.get("GC_SCORES_FALLBACK", "0") == "1"  # obračun prek Odds API /scores (plačljivo) samo po potrebi
ESPN_BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer"
ESPN_SLUGS = {
    "E0": "eng.1", "E1": "eng.2", "E2": "eng.3", "E3": "eng.4", "SC0": "sco.1",
    "D1": "ger.1", "D2": "ger.2", "I1": "ita.1", "I2": "ita.2", "SP1": "esp.1", "SP2": "esp.2",
    "F1": "fra.1", "F2": "fra.2", "N1": "ned.1", "B1": "bel.1", "P1": "por.1", "T1": "tur.1", "G1": "gre.1",
    "USA": "usa.1", "AUT": "aut.1", "DNK": "den.1", "NOR": "nor.1", "SWE": "swe.1", "SWZ": "sui.1",
    "POL": "pol.1", "ROU": "rou.1", "FIN": "fin.1", "IRL": "irl.1",
    "UCL": "uefa.champions", "UEL": "uefa.europa", "UECL": "uefa.europa.conf",
}
