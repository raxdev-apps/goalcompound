/* GoalCompound by RAXDEV – PWA brez ogrodij, brez strežnika.
   Podatki: data/*.json (GitHub Actions), osebni bankroll: localStorage (samo v tem brskalniku).
   Jezik: SL / EN (gumb v glavi). */
"use strict";

const slN = (n, one, two, few, many) => n % 100 === 1 ? one : n % 100 === 2 ? two : n % 100 === 3 || n % 100 === 4 ? few : many;
const LS_KEY = "gc.bank.v1", LS_LANG = "gc.lang";
const MIN_ODDS = 1.35;
const RAX_URL = "https://raxdev-apps.github.io/";
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fx = (x, d = 2) => (x == null || isNaN(x) ? "—" : Number(x).toFixed(d));
const FRAC_D = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 20, 25, 40, 50, 100];
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
function ox(x) {                                   // kvota v izbranem formatu (decimalna / ulomek / ameriška)
  if (x == null || isNaN(x)) return "—";
  const f = (typeof UI !== "undefined" && UI.oddsFmt) || "dec", d = Number(x);
  if (f === "frac") {
    let best = [1, 1, 9]; for (const q of FRAC_D) { const n = Math.round((d - 1) * q), e = Math.abs((d - 1) - n / q); if (n > 0 && e < best[2] - 1e-9) best = [n, q, e]; }
    const g = gcd(best[0], best[1]); return `${best[0] / g}/${best[1] / g}`;
  }
  if (f === "us") return d >= 2 ? "+" + Math.round((d - 1) * 100) : String(-Math.round(100 / (d - 1)));
  return d.toFixed(2);
}
function parseOdds(v) {                            // sprejme 1.38, 1,38, 19/50, +150, -263
  const s = String(v ?? "").trim().replace(",", ".");
  let m;
  if ((m = s.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/))) return +m[2] ? 1 + m[1] / m[2] : NaN;
  if ((m = s.match(/^([+-])(\d+(?:\.\d+)?)$/)) && +m[2] >= 100) return m[1] === "+" ? 1 + m[2] / 100 : 1 + 100 / m[2];
  return parseFloat(s);
}
const sgn = (x, d = 2) => (x > 0 ? "+" : "") + fx(x, d);
const pct = (x, d = 1) => (x == null || isNaN(x) ? "—" : (x * 100).toFixed(d) + " %");
const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const localDate = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
const round2 = x => Math.round(x * 100) / 100;

/* ================================================================== JEZIK */
let LANG = (() => { try { return localStorage.getItem(LS_LANG); } catch { return null; } })()
  || ((navigator.language || "sl").toLowerCase().startsWith("sl") ? "sl" : "en");
const LOC = () => (LANG === "sl" ? "sl-SI" : "en-GB");
const eur = x => (x ?? 0).toLocaleString(LOC(), { style: "currency", currency: "EUR" });
const dLong = d => { const s = new Date(d + "T12:00:00").toLocaleDateString(LOC(), { weekday: "long", day: "numeric", month: "long" }); return s.charAt(0).toUpperCase() + s.slice(1); };
const dShort = d => new Date(d + "T12:00:00").toLocaleDateString(LOC(), { weekday: "short", day: "numeric", month: "numeric" });

const T = {
  sl: {
    mineH: "Moja statistika", mineR: n => `igrane (${n})`, mineT: (n, w, r) => `Spremljane (brez denarja): ${n} · zadetki ${w} · ${r}R`,
    mH: "Dobro jutro!", mY: (n, w, r, k) => `Včeraj (model): igrane ${n}, zadetki ${w}, ${r}R · spremljane ${k}.`, mY0: "Včeraj ni bilo obračunanih tekem.",
    mBank: (b, m) => `Tvoj bankroll: ${b} · ta mesec ${m}.`, mT: (n, o, u) => `Danes: predlogov ${n}, zahtevane kvote ${o}. Preveri kvoto in igraj le, če dosega zahtevano, ostalo spremljaj. Vložek 1R${u ? ` = ${u}` : ""}.`, mT0: "Danes ni predlogov – ne igramo.", mWait: "Današnji predlogi še niso pripravljeni.",
    mWin: "Lep dan. Vložek ostane 1R.", mLoss: "En dan je šum.", mNone: "Ni prednosti, ni stave.", mFlat: "Disciplina šteje vsak dan.", marathon: "Maraton, ne šprint.",
    "nav.home": "Domov", "nav.today": "Kandidati", "nav.bets": "Stave", "nav.bank": "Denarnica", "nav.calc": "Kalkulator", "nav.hist": "Rezultati",
    live: "V živo · model", liveAria: "V živo", demoTag: "DEMO", demoTxt: "Testni način: prava imena klubov, izmišljeni podatki. Za prave stave preklopi na LIVE.", liveTxt: "Pravi podatki z dnevnim izborom modela.", liveErrT: "Live podatki niso dosegljivi", liveErrS: "Live podatkov ni bilo mogoče naložiti. V tem predogledu preklopi na DEMO; na tvoji GitHub strani se naložijo pravi.", toDemo: "Preklopi na DEMO",
    h1a: "Disciplina, ki se", h1b: "obrestuje.",
    lead: "Vsak dan 0–6 statistično izbranih stav na gole. Fiksen vložek 1R, mesečni rebalans in rast bankrolla na dolgi rok – brez ugibanja.",
    ctaToday: n => n ? `Preveri današnje kandidate (${n})` : "Preveri današnje kandidate", ctaHow: "Kako deluje",
    trust1: "Samo single stave", trust2: "Vložek 1 % bankrolla", trust3: "Javno beležen vsak predlog",
    modelRes: "Rezultat modela (igrane stave)", noQuote: "brez kvote", allAtMin: (n, r) => `Vseh ${n} predlogov po zahtevani minimalni kvoti bi bilo ${r}R (brez potrjene kvote ne šteje).`, bets: "stav", hit: "zadetkov", roi: "ROI", since: d => `od ${+d.slice(8, 10)}. ${+d.slice(5, 7)}.`,
    startTitle: "Začni v treh korakih",
    s1t: "Nastavi bankroll", s1p: "Vpiši začetni znesek. 1R postane 1 % in ostane enak ves mesec.", s1go: "Nastavi →", s1done: b => `Nastavljeno · 1R = ${b}`,
    s2t: "Odigraj dnevne predloge", s2p: "Preveri kvoto pri svoji stavnici. Ko je dovolj visoka, klikni »Odigraj 1R«.", s2go: "Na stave →",
    s3t: "Pusti, da se obrestuje", s3p: "1. v mesecu se 1R preračuna. Dobiček poveča vložke, izguba jih zmanjša.", s3go: "Izračun rasti →",
    todayPrev: "Današnji izbor", allPicks: "Vse stave →", noPicksPrev: "Danes ni stave, ki bi prestala filtre. Tudi to je disciplina.",
    yourBank: "Tvoj bankroll", toRebal: "do rebalansa", unit: "1R", setBankCta: "Nastavi bankroll",
    rax: "Ideje, ki zaživijo na zaslonu.", raxBy: "Ustvarjeno pri", raxP: "Vsi projekti, igre in spletne strani", raxCta: "Obišči RAXDEV →", noTrack: "Brez sledenja in piškotkov", foot: "Model ne zagotavlja dobička. Samo za polnoletne; stavi odgovorno.",
    // stave
    todayH: "Današnji kandidati", pickH: d => `Kandidati · ${d}`, of: (a, b) => `${a} od ${b}`,
    scanned: s => `pregledanih ${s} tekem`,
    notReady: d => `<b>Današnji izbor še ni pripravljen.</b> Prikazan je izbor za ${d}. Program teče vsak dan zjutraj in zvečer.`,
    needBank: `Nastavi začetni bankroll v zavihku <b>Denarnica</b>, da lahko stave beležiš v R in €.`,
    loading: "Nalagam predloge …", staleT: "Rezultati niso osveženi", staleS: "Varnostni filter je ustavil izbor. Brez svežih podatkov ni stav.",
    newsH: "Novosti", newsS: "Zadnje posodobitve in obračunane tekme.", newsMode: m => m === "settle" ? "Obračun rezultatov" : "Rezultati + novi predlogi", newsNoRes: "Brez novih rezultatov.", newsPlayed: "igrano", newsTracked: "spremljano", allDoneT: "Vse rešeno za danes", allDoneS: "Vse predloge si odigral ali spremljaš. Novi kandidati pridejo jutri zjutraj. Odigrane in spremljane najdeš v zavihkih Bankroll in Rezultati.", zeroT: t => `${t ? "Danes" : "Ta dan"} 0 predlogov`, zeroS: n => `Pregledanih ${n} tekem, nobena ne izpolnjuje strogih kriterijev. Tudi to je disciplina.`,
    nextFx: d => `Naslednje tekme v razporedu: <b>${d}</b>.`, updated: d => `Posodobljeno ${d}`,
    mbH: "Moje stave", mbS: "Samo stave, ki si jih označil sam – ločeno od skupne statistike GoalCompounda.", mbPl: "Igrane (1R)", mbTr: "Spremljane (brez denarja)",
    mbR: "rezultat", mbNone: "V tem obdobju še nimaš stav", mbGo: "Odpri Kandidate", mbNote: "Igrane gredo v Denarnico, spremljane samo v statistiko. Izidi se vpišejo samodejno po obračunu tekem.",
    bkH: "Kvote stavnic", bkSnap: t => `posnetek ob ${t} · pred stavo preveri kvoto pri stavnici`, bkCol: ["Stavnica", "Kvota", "Prednost"],
    stPlay: o => `Za igro · najboljša ${o}`, stCand: "Samo kandidat", stCandS: (o, m) => `Najboljša ${o} je pod zahtevano ${m}. Spremljaj ali vpiši višjo kvoto svoje stavnice.`,
    stNone: "Ni ponudbe – preveri pri stavnici", stNoneS: "Stavnice v našem viru danes ne ponujajo tega trga. Kvoto preveri pri svoji stavnici.", stFairTrk: o => `Za statistiko GoalCompound to tekmo samodejno spremlja po pošteni kvoti <b class="mono">${o}</b>.`,
    stNotChk: "Kvote danes niso preverjene", stSus: "sumljivo", stSusS: "Kvota je nenavadno visoka (morda napačna linija ali zastarela) in ne šteje za najboljšo.",
    bkN: n => n === 1 ? "1 stavnica" : n === 2 ? "2 stavnici" : n < 5 ? `${n} stavnice` : `${n} stavnic`, bkPlay: "Igral 1R", bkTrack: "Spremljaj", bkMore: n => `Pokaži vse stavnice (${n})`, bkPlayed: "Igrano ✓", bkTracked: "Spremljano ✓", bkNeedBank: "Za igro najprej nastavi Denarnico.",
    csAlt: o => `Pri stavnici tudi kot: <b>${o}</b> clean sheet – Ne`,
    confirmed: "Potrjeno", checkOdds: "Preveri kvoto", bet: "Stava", g2: "2+ gola", g1: "vsaj 1 gol",
    fair: "poštena kvota", offered: "ponujena", required: "zahtevana", edge: "prednost", last5: "Zadnjih 5:", lamTxt: "Pričakovani goli λ",
    model: "model", market: "trg", prob: "verjetnost", enterOdds: "Vpiši kvoto svoje stavnice.",
    evAt: (k, e, ok, min) => `Pri kvoti ${k} je pričakovani donos <b class="${e >= 0 ? "pos" : "neg"}">${sgn(e * 100, 1)} %</b> na stavo${ok ? "." : ` · potrebuješ vsaj ${min}`}`,
    play: "Odigraj 1R", added: "Dodano ✓", howH: "Kako uporabljam predloge – korak za korakom", howSteps: [
      "<b>Preglej današnje tekme.</b> Vsak predlog kaže tekmo, verjetnost in <b>zahtevano kvoto</b> (najnižjo, pri kateri se stava izplača). Predlogi se osvežijo vsako jutro, drugi zagon zvečer samo obračuna rezultate.",
      "<b>Odpri svojo stavnico</b> in poišči isti trg (npr. »Albacete – vsaj 1 gol«). Kvoto, ki jo ponuja, vpiši v polje na kartici predloga.",
      "<b>Kvota je enaka zahtevani ali višja</b> (donos je zelen): pritisni <b>»Odigraj 1R«</b> in odigraj stavo pri stavnici z zneskom 1R.",
      "<b>Kvota je pod zahtevano</b> (donos je rdeč): stave <b>ne igraj</b> za pravi denar. Pritisni <b>»Samo spremljaj«</b> – kvota se zabeleži samo za statistiko.",
      "<b>Rezultati se obračunajo sami.</b> Konec meseca v zavihku Zgodovina poglej kartico »Spremljane stave«: tako vidiš, kaj bi prinesle tudi stave pod zahtevano kvoto."],
    playedTag: "Igrano", observe: "Samo spremljaj (ne igram)", observed: "Spremljano ✓", observeHint: "Zabeleži kvoto in sledi rezultatu brez stave – za statistiko predlogov, kjer kvota ni dosegla zahtevane.", shadowH: "Spremljane stave (brez denarja)", shadowS: "Predlogi, ki si jih vpisal s svojo kvoto, pa jih nisi igral. Obračunajo se po tvoji kvoti, 1R na stavo – tako po mesecu vidiš, kaj bi prinesle tudi stave pod zahtevano kvoto.", shadowBelow: "pod zahtevano kvoto", shadowMeet: "ustreznih (bi igral)", shadowMeetR: "R ustreznih", wouldPlay: "bi bilo igrano", detOdds: "Kvota ob stavi", detEdge: "Prednost", detReq: "Zahtevana kvota", detVerdict: "Ocena", detOk: "ustrezala", detNo: "ni ustrezala", detNoOdds: r => `Kvota ni bila vpisana. Zahtevana kvota: ${r}.`, shadowBelowR: "R teh stav", shadowReq: "zahtevana", myOdds: o => `kvota ≥ ${o}`, why: "Zakaj ta predlog?",
    whyTO: (t, l, p) => `Za dobitek mora <b>${t}</b> doseči vsaj 2 gola. Pri pričakovanih ${l} golih se to zgodi v približno ${p} % tekem.`,
    whyUD: (t, l, p) => `<b>${t}</b> mora zadeti vsaj enkrat. Pri pričakovanih ${l} golih se to zgodi v približno ${p} % tekem.`,
    whyMix: (m, k) => `Ocena združuje model (${m}) in pričakovanje trga${k}.`,
    formTO: s => `Na zadnjih tekmah na tem prizorišču je dala 2+ gola v ${s} tekem, nasprotnikova obramba ni nadpovprečno zaprta.`,
    formUD: s => `Zadela je na ${s} zadnjih tekem, favorit pa pogosto prejema gole.`,
    priceC: (o, b, e) => `Najboljša najdena kvota je ${o} (${b}), kar je ${e} % nad pošteno – toliko povprečnega dobička na vsak vložen 1R.`,
    priceX: (m, f) => `API kvote ni našel. Odigraj jo le, če tvoja stavnica ponuja vsaj <b>${m}</b> – to je najnižja kvota, pri kateri se stava po modelu splača.`,
    fairIs: (p, f) => `Poštena kvota je 1 / ${p} % = ${f}.`, loseToo: p => `Tudi dobra stava izgubi v približno ${p} % primerov; prednost se pokaže šele na stotinah stav.`,
    // kalkulator
    calcH: "Kalkulator rasti", calcS: "Koliko lahko zraste bankroll pri disciplini 1R in mesečnem rebalansu.",
    cBank: "Začetni bankroll", cN: "Stav na mesec", cWin: "Uspešnost zadetkov", cOdds: "Povprečna kvota", cMon: "Obdobje", mo: "mes.",
    after: m => `Čez ${m} mes. z rebalansom 1R`, vsFixed: "proti fiksnemu", fixedStake: "fiksni vložek", monthly: "mesečni donos", roiBet: "ROI na stavo",
    breakeven: "prag (1/kvota)", above: "nad pragom", total: "stav skupaj", lgComp: "Rebalans 1R", lgFix: "Fiksni vložek",
    inEur: x => `V evrih: ${x}`, setForEur: "Nastavi bankroll, da vidiš znesek v evrih.", start: "začetek", nMonth: n => `${n}. mesec`,
    formula: "Končni bankroll = B₀ × (1 + 0,01 × N × (p·(k−1) − (1−p)))<sup>meseci</sup>. Izračun pričakovane vrednosti, ne napoved.",
    // bankroll
    bankH: "Denarnica", bankS0: "Začni s 100R in pusti, da disciplina dela zate.", bankS: "Tvoje stave, 1R in mesečni rebalans.",
    bankIntro: "Vpiši začetni znesek v evrih. <b>1R</b> bo 1 % tega zneska in ostane enak do konca meseca.",
    eg: "npr. 500", startBtn: "Začni", localOnly: "Podatki ostanejo samo v tem brskalniku. Varnostno kopijo lahko kasneje izvoziš.",
    badAmt: "Vpiši pozitiven znesek", balance: "Stanje", total2: "skupaj", unitIn: m => `1R v ${m}`, totalR: "skupaj R", thisMonth: "ta mesec",
    hits: n => `zadetki (${n})`, avgClv: "povp. CLV", profitTot: "dobiček od začetka", myOdds: "Tvoja kvota", stakeL: "Vložek", resultL: "Rezultat", modelL: "Model", finalL: "Končni izid", wonL: "DOBLJENA", lostL: "IZGUBLJENA", open: n => `Odprte stave (${n})`, noOpen: "Ni odprtih stav.", chartH: "Graf mojih stav", chartNone: "Graf se pokaže po prvi zaključeni igrani stavi.", chartNow: "Zdaj", chartBest: "Najvišje", chartDD: "Največji padec", chartSub: "Samo tvoje odigrane stave, po tvojih kvotah.", cBets: "Stav", cHit: "Zadetki", cAvg: "Povp. kvota", cStreak: "Niz", cTip: "Povleci po grafu za podrobnosti", cNoPer: "V tem obdobju ni zaključenih stav.", cStart: "Začetek", months: "Meseci (rebalans 1R)",
    month: "Mesec", startCol: "Začetek", closed: "Zaključene", noClosed: "Še ni zaključenih stav.", exp: "Izvozi JSON", imp: "Uvozi", rst: "Ponastavi",
    sure: "Res izbrišem?", rstQ: "Izbrišem bankroll in vse stave v tem brskalniku?", badFile: "Datoteka ni veljaven izvoz GoalCompound.",
    closing: "Zaključna kvota (CLV)", manual: "Ročna stava",
    // zgodovina
    histH: "Rezultati modela", histS: "Vsak objavljen predlog z rezultatom – javna sled, ki je ni mogoče popraviti.",
    totalModel: "Rezultat igranih stav", settled: "obračunanih", confN: "igranih", avgOdds: "povp. kvota", be: "prag",
    confNote: (n, r) => `V rezultat štejejo samo predlogi s potrjeno kvoto (API). ${n} obračunanih predlogov brez potrjene kvote ni všteto; po zahtevani minimalni kvoti bi prispevali ${r}R.`,
    byMarket: "Po trgih", byMonth: "Po mesecih", recent: "Zadnji predlogi", perToday: "Danes", perWeek: "Ta teden", perMonth: "Ta mesec", perYear: "Letos", perAll: "Vsi", pStav: "Obračunanih", pHit: "Zadetki", pR: "R igrano", pOpen: "Odprte", pTrkR: "R spremljano", more: n => `Pokaži več (${n})`, noPer: "V tem obdobju ni predlogov.", mkt: "Trg", hitsCol: "Zadetki", openTag: "odprto", noData: "Ni podatkov.",
    whatHere: "Kaj vidim tukaj?", close: "Zapri",
    updH: "Zadnja posodobitev", updAuto: "samodejno", updManual: "ročno", updOld: "zastarelo",
    updAt: d => d, updCand: n => `${n} ${slN(n, "kandidat", "kandidata", "kandidati", "kandidatov")}`, updPicks: n => `${n} ${slN(n, "predlog", "predloga", "predlogi", "predlogov")}`, updSettled: (n, w, l) => `zaključenih ${n} (${w} ✓ / ${l} ✗)`, updOpen: n => `${n} ${slN(n, "odprt", "odprta", "odprti", "odprtih")}`, updNone: "Model še ni zabeležil zagona.",
    bandsH: "Uspešnost po kvotah", bandsS: "Vsi obračunani kandidati GoalCompounda po kvoti modela (najboljša ponujena ali poštena), razdeljeni po pasovih. Zadetki so zeleni, ko so nad pragom za ničlo.",
    bCol: "Pas", bN: "Stav W/L", bWL: "W / L", bHit: "Zadetki", bNeed: "Potrebno", bR: "R", bTracked: "spremljano", bPlayed: "igrano", bFew: "malo podatkov", bWould: "bi bilo", bEmpty: "Še ni obračunanih predlogov z znano kvoto.",
    setH: "Nastavitve", setOdds: "Format kvot", oddsDec: "Decimalni 1.38", oddsFrac: "Ulomek 19/50", oddsUs: "Ameriški −263", oddsEx: "Primer", setData: "Moji podatki", dataS: "Shrani banko, igrane in spremljane stave v datoteko ali jih naloži nazaj (npr. na novo napravo).", dataExp: "Izvozi statistiko", dataImp: "Naloži statistiko", dataOk: "Datoteka je shranjena.", dataLoaded: "Statistika naložena ✓", glowT: "Osvetli kvote", instBar: "Namesti GoalCompound na začetni zaslon", instLater: "Kasneje", instH: "Namesti aplikacijo", instS: "Dodaj GoalCompound na začetni zaslon – odpre se kot prava aplikacija, brez brskalnika.", instBtn: "Namesti", instDone: "Aplikacija je nameščena ✓", instIos: "Na iPhonu: tapni <b>Deli</b> (kvadrat s puščico) → <b>Dodaj na začetni zaslon</b>.", instMan: "V brskalniku odpri meni <b>⋮</b> → <b>Namesti aplikacijo</b> / <b>Dodaj na začetni zaslon</b>.", notH: "Obvestila o rezultatih", notS: "Ko sistem zjutraj objavi nove predloge ali zvečer obračuna tekme, dobiš obvestilo.", notBtn: "Vklopi obvestila", notOn: "Obvestila so vklopljena ✓", notOff: "Obvestila so v brskalniku blokirana. Dovoli jih v nastavitvah strani.", notNo: "Ta brskalnik ne podpira obvestil.", notTest: "Testno obvestilo", notPicksT: "Novi predlogi za danes", notPicksB: "GoalCompound je objavil današnje stave. Preveri kvote.", notSetT: "Rezultati so obračunani", notSetB: "Večerni obračun je končan – poglej, kako so se odrezale stave.", notTip: "Najbolje deluje, ko je aplikacija nameščena na začetni zaslon (Android, Chrome).", th_mat: "Mat črna", th_titan: "Titan", thd_titan: "Antracit in signalno oranžna", thd_mat: "Črna, bela in nogometno zelena", authBtn: "Prijava z Googlom", authH: "RAXDEV račun", authS: "En račun za vse RAXDEV aplikacije.", authSoon: "Denarnica, igrane in spremljane stave se shranijo v oblak in so na voljo na vseh tvojih napravah. Brez prijave vse deluje, podatki pa ostanejo samo na tej napravi.", authSync: "Sinhroniziraj zdaj", authAcc: "Račun", authOut: "Odjava", authIn: "Prijavljen:", close: "Zapri", th_graphite: "Grafit", thd_graphite: "Srebrna in šampanjec", setSrc: "Podatki", setDesign: "Dizajn",
    setMode: "Način", dark: "Temno", light: "Svetlo", auto: "Samodejno", setLang: "Jezik", setBall: "3D žoga namesto miške", on: "Vklop", off: "Izklop",
    setBallNote: "Deluje na računalniku z miško. Na telefonu je izklopljena.",
    tourCtaT: "Vodič po korakih", tourCtaS: "11 kratkih korakov, 1 minuta", startTour: "Začni vodič",
    tourStep: (a, b) => `Korak ${a} od ${b}`, tourSkip: "Preskoči", tourBack: "Nazaj", tourNext: "Naprej →", tourDone: "Končaj ✓",
    toastT: "Prvič tukaj?", toastS: "Pokažem ti, kako deluje – v 1 minuti.",
    bandOdds: "Kvote danes", bandLast: "Zadnje kvote", bandRes: "Rezultati", dragHint: "zavrti me ↻", stepN: n => `Korak ${n}`,
    playLbl: "Vpiši kvoto svoje stavnice in odigraj", chModel: "Rezultat modela", chToday: "Današnji izbor", chBank: "Tvoj bankroll",
    tour: {
      t1: ["Dobrodošel v GoalCompound", "Vsak dan program pregleda tekme in izbere 0–6 stav na gole z matematično prednostjo. V nekaj korakih ti pokažem, kako ga uporabljaš."],
      t2: ["Trak z ekipami in kvotami", "Zgornja vrsta: današnje tekme, stava, kvota in verjetnost. Spodnja: zadnji rezultati modela. Klikni katerokoli za podrobnosti."],
      t3: ["Rezultat modela", "Skupni dobiček vseh objavljenih predlogov, merjen v R (vložkih), in krivulja rasti skozi čas."],
      t4: ["1. korak: nastavi bankroll", "Vpiši znesek, ki ga namenjaš stavam. 1R = 1 % tega zneska in ostane enak ves mesec."],
      t5: ["2. korak: preberi predlog", "Krog kaže verjetnost po modelu. Oznaka pove, ali je kvota potrjena ali jo moraš preveriti pri svoji stavnici."],
      t6: ["Kvote na kratko", "Poštena kvota = 1 / verjetnost. Stavi samo, če tvoja stavnica ponuja več od zahtevane kvote."],
      t7: ["3. korak: vpiši kvoto in odigraj", "Vpiši kvoto svoje stavnice. Ko je dovolj visoka, se odklene gumb »Odigraj 1R« in stava se zabeleži v bankroll."],
      t8: ["4. korak: spremljaj in obračunaj", "Stave iz predlogov se obračunajo samodejno. 1. v mesecu se 1R preračuna – to je rebalans."],
      t9: ["Rast na dolgi rok", "Z drsniki preveri, kako bi rastel bankroll pri izbrani uspešnosti in kvotah."],
      t10: ["Javna sled rezultatov", "Vsak predlog z rezultatom. Model se presoja šele po nekaj sto stavah."],
      t11: ["Videz po tvoje", "Tukaj izbereš enega od treh dizajnov, svetel ali temen način in 3D žogo kot kazalec. Pomoč je vedno pod gumbom ?."],
    },
  },
  en: {
    mineH: "My statistics", mineR: n => `played (${n})`, mineT: (n, w, r) => `Tracked (no money): ${n} · hits ${w} · ${r}R`,
    mH: "Good morning!", mY: (n, w, r, k) => `Yesterday (model): played ${n}, hits ${w}, ${r}R · tracked ${k}.`, mY0: "No matches were settled yesterday.",
    mBank: (b, m) => `Your bankroll: ${b} · this month ${m}.`, mT: (n, o, u) => `Today: picks ${n}, required odds ${o}. Check your price and play only if it reaches the required odds, track the rest. Stake 1R${u ? ` = ${u}` : ""}.`, mT0: "No picks today – we don't bet.", mWait: "Today's picks are not ready yet.",
    mWin: "Good day. The stake stays 1R.", mLoss: "One day is noise.", mNone: "No edge, no bet.", mFlat: "Discipline counts every day.", marathon: "A marathon, not a sprint.",
    "nav.home": "Home", "nav.today": "Candidates", "nav.bets": "Bets", "nav.bank": "Wallet", "nav.calc": "Calculator", "nav.hist": "Results",
    live: "Live · model", liveAria: "Live", demoTag: "DEMO", demoTxt: "Test mode: real club names, made-up data. Switch to LIVE for real picks.", liveTxt: "Real data with the model's daily selection.", liveErrT: "Live data unavailable", liveErrS: "Live data couldn't be loaded. In this preview switch to DEMO; on your GitHub page the real data loads.", toDemo: "Switch to DEMO",
    h1a: "Discipline that", h1b: "compounds.",
    lead: "0–6 statistically selected goal bets a day. A fixed 1R stake, a monthly rebalance and long-term bankroll growth – no guesswork.",
    ctaToday: n => n ? `Check today's candidates (${n})` : "Check today's candidates", ctaHow: "How it works",
    trust1: "Single bets only", trust2: "Stake = 1% of bankroll", trust3: "Every pick publicly logged",
    modelRes: "Model performance (played bets)", noQuote: "no price", allAtMin: (n, r) => `All ${n} picks at the required minimum odds would be ${r}R (picks without a confirmed price don't count).`, bets: "bets", hit: "hit rate", roi: "ROI", since: d => `since ${d}`,
    startTitle: "Get started in three steps",
    s1t: "Set your bankroll", s1p: "Enter a starting amount. 1R becomes 1% and stays fixed all month.", s1go: "Set up →", s1done: b => `Done · 1R = ${b}`,
    s2t: "Play the daily picks", s2p: "Check the price at your bookmaker. When it's high enough, tap \"Play 1R\".", s2go: "To picks →",
    s3t: "Let it compound", s3p: "On the 1st of each month 1R is recalculated. Profit grows stakes, losses shrink them.", s3go: "Growth calculator →",
    todayPrev: "Today's selection", allPicks: "All picks →", noPicksPrev: "No bet passed the filters today. That's discipline too.",
    yourBank: "Your bankroll", toRebal: "to rebalance", unit: "1R", setBankCta: "Set bankroll",
    rax: "Ideas that come alive on screen.", raxBy: "Made at", raxP: "All projects, games and websites", raxCta: "Visit RAXDEV →", noTrack: "No tracking or cookies", foot: "The model does not guarantee profit. Adults only; bet responsibly.",
    todayH: "Today's candidates", pickH: d => `Candidates · ${d}`, of: (a, b) => `${a} of ${b}`,
    scanned: s => `${s} matches scanned`,
    notReady: d => `<b>Today's selection isn't ready yet.</b> Showing the selection for ${d}. The program runs every morning and evening.`,
    needBank: `Set your starting bankroll in the <b>Wallet</b> tab to track bets in R and €.`,
    loading: "Loading picks …", staleT: "Results not refreshed", staleS: "The safety filter stopped the selection. No fresh data, no bets.",
    newsH: "What's new", newsS: "Latest updates and settled matches.", newsMode: m => m === "settle" ? "Results settled" : "Results + new picks", newsNoRes: "No new results.", newsPlayed: "played", newsTracked: "tracked", allDoneT: "All done for today", allDoneS: "You have played or tracked every pick. New candidates arrive tomorrow morning. Played and tracked bets are in the Bankroll and Results tabs.", zeroT: t => `${t ? "Today" : "This day"}: 0 picks`, zeroS: n => `${n} matches scanned, none met the strict criteria. That's discipline too.`,
    nextFx: d => `Next scheduled matches: <b>${d}</b>.`, updated: d => `Updated ${d}`,
    mbH: "My bets", mbS: "Only the bets you marked yourself – separate from GoalCompound's overall statistics.", mbPl: "Played (1R)", mbTr: "Tracked (no money)",
    mbR: "result", mbNone: "No bets in this period yet", mbGo: "Open Candidates", mbNote: "Played bets go to your Wallet, tracked ones only to the statistics. Results are filled in automatically after matches are settled.",
    bkH: "Bookmaker odds", bkSnap: t => `snapshot at ${t} · check the price at your bookmaker before betting`, bkCol: ["Bookmaker", "Odds", "Edge"],
    stPlay: o => `Playable · best ${o}`, stCand: "Candidate only", stCandS: (o, m) => `Best price ${o} is below the required ${m}. Track it or enter a higher price from your bookmaker.`,
    stNone: "No offer – check your bookmaker", stNoneS: "Bookmakers in our feed don't offer this market today. Check the price at your own bookmaker.", stFairTrk: o => `For the statistics GoalCompound tracks this match automatically at the fair odds <b class="mono">${o}</b>.`,
    stNotChk: "Odds not checked today", stSus: "suspicious", stSusS: "Unusually high price (maybe a wrong line or stale) – not counted as the best.",
    bkN: n => `${n} bookmaker${n === 1 ? "" : "s"}`, bkPlay: "Played 1R", bkTrack: "Track", bkMore: n => `Show all bookmakers (${n})`, bkPlayed: "Played ✓", bkTracked: "Tracked ✓", bkNeedBank: "Set up your Wallet first to play.",
    csAlt: o => `Also listed as: <b>${o}</b> clean sheet – No`,
    confirmed: "Confirmed", checkOdds: "Check odds", bet: "Bet", g2: "2+ goals", g1: "at least 1 goal",
    fair: "fair odds", offered: "offered", required: "required", edge: "edge", last5: "Last 5:", lamTxt: "Expected goals λ",
    model: "model", market: "market", prob: "probability", enterOdds: "Enter your bookmaker's odds.",
    evAt: (k, e, ok, min) => `At odds ${k} the expected return is <b class="${e >= 0 ? "pos" : "neg"}">${sgn(e * 100, 1)}%</b> per bet${ok ? "." : ` · you need at least ${min}`}`,
    play: "Play 1R", added: "Added ✓", howH: "How to use the picks – step by step", howSteps: [
      "<b>Check today's matches.</b> Each pick shows the match, its probability and the <b>required odds</b> (the lowest price at which the bet pays off). Picks refresh every morning; the evening run only settles results.",
      "<b>Open your bookmaker</b> and find the same market (e.g. \"Albacete – at least 1 goal\"). Enter the price it offers in the field on the pick card.",
      "<b>Odds are at or above the required odds</b> (return is green): tap <b>\"Play 1R\"</b> and place the bet at your bookmaker for 1R.",
      "<b>Odds are below the required odds</b> (return is red): <b>don't bet</b> real money. Tap <b>\"Track only\"</b> – the price is recorded for statistics only.",
      "<b>Results settle automatically.</b> At the end of the month open History and read the \"Tracked bets\" card to see what bets below the required odds would have returned."],
    playedTag: "Played", observe: "Track only (don't play)", observed: "Tracked ✓", observeHint: "Records your odds and follows the result without a bet – for stats on picks where the price fell short of the required odds.", shadowH: "Tracked bets (no money)", shadowS: "Picks you entered with your own odds but didn't play. Settled at your odds, 1R per bet – so after a month you see what bets below the required odds would have returned.", shadowBelow: "below required odds", shadowMeet: "qualifying (would play)", shadowMeetR: "R of qualifying", wouldPlay: "would be played", detOdds: "Odds at bet", detEdge: "Edge", detReq: "Required odds", detVerdict: "Verdict", detOk: "qualified", detNo: "did not qualify", detNoOdds: r => `No odds entered. Required odds: ${r}.`, shadowBelowR: "R of those", shadowReq: "required", myOdds: o => `odds ≥ ${o}`, why: "Why this pick?",
    whyTO: (t, l, p) => `<b>${t}</b> must score at least 2 goals. With ${l} expected goals this happens in about ${p}% of matches.`,
    whyUD: (t, l, p) => `<b>${t}</b> must score at least once. With ${l} expected goals this happens in about ${p}% of matches.`,
    whyMix: (m, k) => `The estimate blends the model (${m}) with the market's expectation${k}.`,
    formTO: s => `In recent matches at this venue they scored 2+ in ${s} of games, and the opponent's defence isn't above average.`,
    formUD: s => `They scored in ${s} of recent matches, and the favourite often concedes.`,
    priceC: (o, b, e) => `Best price found is ${o} (${b}), ${e}% above fair – the average profit per 1R staked.`,
    priceX: (m, f) => `The API found no price. Only play it if your bookmaker offers at least <b>${m}</b> – the lowest price at which the bet pays off according to the model.`,
    fairIs: (p, f) => `Fair odds are 1 / ${p}% = ${f}.`, loseToo: p => `Even a good bet loses about ${p}% of the time; the edge only shows over hundreds of bets.`,
    calcH: "Growth calculator", calcS: "How far a bankroll can grow with 1R discipline and a monthly rebalance.",
    cBank: "Starting bankroll", cN: "Bets per month", cWin: "Hit rate", cOdds: "Average odds", cMon: "Period", mo: "mo",
    after: m => `After ${m} mo with 1R rebalance`, vsFixed: "vs fixed", fixedStake: "fixed stake", monthly: "monthly return", roiBet: "ROI per bet",
    breakeven: "break-even (1/odds)", above: "above break-even", total: "total bets", lgComp: "1R rebalance", lgFix: "Fixed stake",
    inEur: x => `In euros: ${x}`, setForEur: "Set your bankroll to see the amount in euros.", start: "start", nMonth: n => `month ${n}`,
    formula: "Final bankroll = B₀ × (1 + 0.01 × N × (p·(k−1) − (1−p)))<sup>months</sup>. An expected-value calculation, not a forecast.",
    bankH: "Wallet", bankS0: "Start with 100R and let discipline work for you.", bankS: "Your bets, 1R and the monthly rebalance.",
    bankIntro: "Enter your starting amount in euros. <b>1R</b> will be 1% of it and stays fixed until the end of the month.",
    eg: "e.g. 500", startBtn: "Start", localOnly: "Data stays in this browser only. You can export a backup later.",
    badAmt: "Enter a positive amount", balance: "Balance", total2: "total", unitIn: m => `1R in ${m}`, totalR: "total R", thisMonth: "this month",
    hits: n => `hits (${n})`, avgClv: "avg CLV", profitTot: "profit since start", myOdds: "Your odds", stakeL: "Stake", resultL: "Result", modelL: "Model", finalL: "Final score", wonL: "WON", lostL: "LOST", open: n => `Open bets (${n})`, noOpen: "No open bets.", chartH: "My bets chart", chartNone: "The chart appears after your first settled bet.", chartNow: "Now", chartBest: "Peak", chartDD: "Max drawdown", chartSub: "Only the bets you played, at your odds.", cBets: "Bets", cHit: "Hit rate", cAvg: "Avg odds", cStreak: "Streak", cTip: "Drag across the chart for details", cNoPer: "No settled bets in this period.", cStart: "Start", months: "Months (1R rebalance)",
    month: "Month", startCol: "Start", closed: "Settled", noClosed: "No settled bets yet.", exp: "Export JSON", imp: "Import", rst: "Reset",
    sure: "Really delete?", rstQ: "Delete the bankroll and all bets in this browser?", badFile: "Not a valid GoalCompound export.",
    closing: "Closing odds (CLV)", manual: "Manual bet",
    histH: "Model results", histS: "Every published pick with its result – a public track record that can't be edited.",
    totalModel: "Played bets result", settled: "settled", confN: "played", avgOdds: "avg odds", be: "break-even",
    confNote: (n, r) => `Only picks with a confirmed price (API) count. ${n} settled picks without a confirmed price are excluded; at the required minimum odds they would add ${r}R.`,
    byMarket: "By market", byMonth: "By month", recent: "Latest picks", perToday: "Today", perWeek: "This week", perMonth: "This month", perYear: "This year", perAll: "All", pStav: "Settled", pHit: "Hit rate", pR: "R played", pOpen: "Open", pTrkR: "R tracked", more: n => `Show more (${n})`, noPer: "No picks in this period.", mkt: "Market", hitsCol: "Hits", openTag: "open", noData: "No data.",
    whatHere: "What am I looking at?", close: "Close",
    updH: "Last update", updAuto: "automatic", updManual: "manual", updOld: "outdated",
    updAt: d => d, updCand: n => `${n} candidates`, updPicks: n => `${n} picks`, updSettled: (n, w, l) => `${n} settled (${w} ✓ / ${l} ✗)`, updOpen: n => `${n} open`, updNone: "The model hasn't logged a run yet.",
    bandsH: "Performance by odds", bandsS: "Every settled GoalCompound candidate at the model's price (best offered or fair), split into odds bands. The hit rate turns green when it beats the break-even rate.",
    bCol: "Band", bN: "Bets W/L", bWL: "W / L", bHit: "Hit rate", bNeed: "Needed", bR: "R", bTracked: "tracked", bPlayed: "played", bFew: "little data", bWould: "would be", bEmpty: "No settled picks with a known price yet.",
    setH: "Settings", setOdds: "Odds format", oddsDec: "Decimal 1.38", oddsFrac: "Fractional 19/50", oddsUs: "American −263", oddsEx: "Example", setData: "My data", dataS: "Save your bankroll, played and tracked bets to a file, or load them back (e.g. on a new device).", dataExp: "Export statistics", dataImp: "Import statistics", dataOk: "File saved.", dataLoaded: "Statistics loaded ✓", glowT: "Light up the odds", instBar: "Install GoalCompound on your home screen", instLater: "Later", instH: "Install the app", instS: "Add GoalCompound to your home screen – it opens like a real app, without the browser.", instBtn: "Install", instDone: "App is installed ✓", instIos: "On iPhone: tap <b>Share</b> (square with arrow) → <b>Add to Home Screen</b>.", instMan: "Open the browser menu <b>⋮</b> → <b>Install app</b> / <b>Add to Home screen</b>.", notH: "Result notifications", notS: "Get a notification when the system publishes new picks in the morning or settles matches in the evening.", notBtn: "Turn on notifications", notOn: "Notifications are on ✓", notOff: "Notifications are blocked in the browser. Allow them in the site settings.", notNo: "This browser doesn't support notifications.", notTest: "Test notification", notPicksT: "New picks for today", notPicksB: "GoalCompound published today's bets. Check the odds.", notSetT: "Results settled", notSetB: "Evening settlement is done – see how the bets went.", notTip: "Works best when the app is installed to the home screen (Android, Chrome).", th_mat: "Matte black", th_titan: "Titan", thd_titan: "Charcoal and signal orange", thd_mat: "Black, white and pitch green", authBtn: "Sign in with Google", authH: "RAXDEV account", authS: "One account for all RAXDEV apps.", authSoon: "Your wallet, played and tracked bets are saved to the cloud and available on all your devices. Everything works without signing in, but data then stays on this device only.", authSync: "Sync now", authAcc: "Account", authOut: "Sign out", authIn: "Signed in:", close: "Close", th_graphite: "Graphite", thd_graphite: "Silver and champagne", setSrc: "Data", setDesign: "Design",
    setMode: "Mode", dark: "Dark", light: "Light", auto: "Auto", setLang: "Language", setBall: "3D ball instead of the mouse", on: "On", off: "Off",
    setBallNote: "Works on computers with a mouse. Off on phones.",
    tourCtaT: "Step-by-step guide", tourCtaS: "11 short steps, 1 minute", startTour: "Start guide",
    tourStep: (a, b) => `Step ${a} of ${b}`, tourSkip: "Skip", tourBack: "Back", tourNext: "Next →", tourDone: "Finish ✓",
    toastT: "First time here?", toastS: "Let me show you how it works – in 1 minute.",
    bandOdds: "Odds today", bandLast: "Latest odds", bandRes: "Results", dragHint: "spin me ↻", stepN: n => `Step ${n}`,
    playLbl: "Enter your bookmaker's odds and play", chModel: "Model performance", chToday: "Today's selection", chBank: "Your bankroll",
    tour: {
      t1: ["Welcome to GoalCompound", "Every day the program scans the fixtures and picks 0–6 goal bets with a mathematical edge. Here's how to use it in a few steps."],
      t2: ["Teams and odds ticker", "Top row: today's matches, bet, odds and probability. Bottom row: the model's latest results. Tap any item for details."],
      t3: ["Model performance", "Total profit of all published picks, measured in R (stakes), and its growth curve over time."],
      t4: ["Step 1: set your bankroll", "Enter the amount you set aside for betting. 1R = 1% of it and stays fixed all month."],
      t5: ["Step 2: read the pick", "The ring shows the model's probability. The tag tells you whether the price is confirmed or you need to check it at your bookmaker."],
      t6: ["Odds at a glance", "Fair odds = 1 / probability. Only bet if your bookmaker pays more than the required odds."],
      t7: ["Step 3: enter odds and play", "Type your bookmaker's odds. When they're high enough, \"Play 1R\" unlocks and the bet is logged in your bankroll."],
      t8: ["Step 4: track and settle", "Bets from picks settle automatically. On the 1st of each month 1R is recalculated – the rebalance."],
      t9: ["Long-term growth", "Use the sliders to see how a bankroll would grow at a given hit rate and odds."],
      t10: ["Public track record", "Every pick with its result. Judge the model only after several hundred bets."],
      t11: ["Make it yours", "Pick one of three designs, light or dark mode and the 3D ball cursor here. Help is always under the ? button."],
    },
  },
};
/* v1.6 – Novosti in samodejna zgodovina (po vzoru Edge 1X2) */
Object.assign(T.sl, {
  newsS: "Zadnje posodobitve, pregledane tekme in obračunani rezultati.", nDanes: "Danes igraj", nOpenCand: "Odpri kandidate",
  nQual: n => `${n} ${n === 1 ? "kvalificirana stava" : n === 2 ? "kvalificirani stavi" : n < 5 ? "kvalificirane stave" : "kvalificiranih stav"}`,
  nAllDone: "Vse današnje stave so opravljene ✓", nNoneToday: "Danes ni kvalificiranih stav", nNotYet: "Današnji predlogi še niso objavljeni",
  nCandOnly: n => `+ ${n} samo za spremljanje`, nHist: "Zgodovina posodobitev", nOpenScan: "Odpri skener", nOpenRes: "Rezultati",
  nFound: "Najdeni kandidati (klikni za analizo)", nSettledL: "Obračunane tekme", nAnal: "Analiza", nPlayQ: "Za igro", nTrkQ: "Samo spremljanje",
  nRunPicks: (n, c) => `Rezultati + sken tekem · ${c} kandidatov (${n} predlogov)`, nRunSettle: "Obračun rezultatov",
  autoH: "Samodejna zgodovina GoalCompound (igrano & spremljano)", autoS: "Samodejna zgodovina", srcOP: "vir: OddsPapi (300+ stavnic)", chkShort: o => `PREVERI KVOTO ≥ ${o}`, trkShort: "SPREMLJANO", scHi: "odlično", scMid: "dobro", scLo: "šibko", scAtReq: o => `Score pri ≥ ${o} · vpiši kvoto`, scMore: "Več o score →", scP: "Verjetnost gola", scF: "Forma", scK: "Kvota proti zahtevani", scHow: "Score 0–100: 75+ odlično, 60–74 dobro, pod 60 šibko. Kakovost modela (verjetnost + forma) do 50, kvota do 50 – pod zahtevano kvoto hitro pade. Score je pomoč pri izbiri; igra se še vedno samo pri kvoti ≥ zahtevana.", scBandsH: "Uspešnost po score", scBandsS: "Vsi obračunani kandidati po score (igrani po najvišji kvoti, spremljani po ponujeni ali pošteni). Po nekaj mesecih pokaže, ali višji score res pomeni več zadetkov.", chkPlayIf: o => `Preveri kvoto – igraj, če ≥ ${o}`, nChkQ: "Preveri kvoto pri stavnici", nChkN: n => `+ ${n} preveri kvoto pri svoji stavnici (igraj, če ≥ zahtevana)`, vOk: e => `✓ ZA IGRO · prednost ${e} %`, vNo: o => `✗ Premalo – igraj šele pri ≥ ${o}, sicer samo spremljaj`, noSrcOdds: "V našem viru ni bilo kvote – spremljano po pošteni kvoti", kSfxPl: "igrano", kSfxTr: "spremljano", kHitW: "Zadetost", srcBest: "najvišja", srcFair: "poštena", detSettle: "Kvota obračuna", detWhy: "Zakaj", whyPl: "kvota ≥ zahtevana → igrano", whyLow: "kvota pod zahtevano → spremljano", whyNone: "ni ponudbe → spremljano po pošteni",
  autoNote: "GoalCompound sam beleži vse kvalificirane kandidate: igrane po najvišji najdeni kvoti, spremljane po ponujeni ali pošteni kvoti. Tvoje osebne stave so v zavihkih Stave in Denarnica.", mktMonth: "Po trgih in mesecih", autoHint: "Klikni vrstico za podrobnosti kvote in prednosti",
  gAll: "Vsi", gPl: "Igrano", gTr: "Spremljano", kWL: "W / L (igrano)", kHit: "Zadetost (igrano)", kRpl: "Igrano R", kRtr: "Spremljano R",
  bPL: "IGRANO", bTR: "SPREMLJANO ✓", tPlay: "Za igro", tTrack: "Samo spremljanje",
});
Object.assign(T.en, {
  newsS: "Latest updates, scanned matches and settled results.", nDanes: "Play today", nOpenCand: "Open candidates",
  nQual: n => `${n} qualified bet${n === 1 ? "" : "s"}`,
  nAllDone: "All of today's bets are done ✓", nNoneToday: "No qualified bets today", nNotYet: "Today's picks are not published yet",
  nCandOnly: n => `+ ${n} track only`, nHist: "Update history", nOpenScan: "Open scanner", nOpenRes: "Results",
  nFound: "Found candidates (click to analyze)", nSettledL: "Settled matches", nAnal: "Analysis", nPlayQ: "To play", nTrkQ: "Track only",
  nRunPicks: (n, c) => `Results + match scan · ${c} candidates (${n} picks)`, nRunSettle: "Results settled",
  autoH: "Automatic GoalCompound history (played & tracked)", autoS: "Automatic history", srcOP: "source: OddsPapi (300+ bookmakers)", chkShort: o => `CHECK ODDS ≥ ${o}`, trkShort: "TRACKED", scHi: "excellent", scMid: "good", scLo: "weak", scAtReq: o => `Score at ≥ ${o} · enter odds`, scMore: "More about score →", scP: "Goal probability", scF: "Form", scK: "Odds vs required", scHow: "Score 0–100: 75+ excellent, 60–74 good, below 60 weak. Model quality (probability + form) up to 50, odds up to 50 – drops fast below the required odds. Score helps you choose; you still only play at odds ≥ required.", scBandsH: "Performance by score", scBandsS: "All settled candidates by score (played at best odds, tracked at offered or fair odds). After a few months it shows whether a higher score really means more hits.", chkPlayIf: o => `Check odds – play if ≥ ${o}`, nChkQ: "Check odds at your bookmaker", nChkN: n => `+ ${n} check odds at your bookmaker (play if ≥ required)`, vOk: e => `✓ PLAY · edge ${e}%`, vNo: o => `✗ Too low – play only at ≥ ${o}, otherwise track`, noSrcOdds: "No odds in our feed – tracked at fair odds", kSfxPl: "played", kSfxTr: "tracked", kHitW: "Hit rate", srcBest: "best", srcFair: "fair", detSettle: "Settled at", detWhy: "Why", whyPl: "odds ≥ required → played", whyLow: "odds below required → tracked", whyNone: "no offer → tracked at fair odds",
  autoNote: "GoalCompound records every qualified candidate by itself: played at the best odds found, tracked at the offered or fair odds. Your own bets are in the Bets and Wallet tabs.", mktMonth: "By market and month", autoHint: "Click a row for odds and edge details",
  gAll: "All", gPl: "Played", gTr: "Tracked", kWL: "W / L (played)", kHit: "Hit rate (played)", kRpl: "Played R", kRtr: "Tracked R",
  bPL: "PLAYED", bTR: "TRACKED ✓", tPlay: "To play", tTrack: "Track only",
});
const t = (k, ...a) => { const v = (T[LANG] && T[LANG][k]) ?? T.sl[k] ?? k; return typeof v === "function" ? v(...a) : v; };

const HELP = {
  sl: {
    today: `<ul><li><b>Verjetnost</b> – kako pogosto se po modelu izid zgodi (60 % = 6 od 10 takšnih tekem).</li>
      <li><b>Poštena kvota</b> = 1 / verjetnost. Če stavnica ponuja več, je stava v tvoj prid.</li>
      <li><b>Zahtevana kvota</b> – najnižja, pri kateri stavo odigraš. Pod njo stavo samo spremljaš.</li>
      <li><b>POTRJENO</b> – kvoto je našel API. <b>PREVERI KVOTO</b> – preveri jo pri svoji stavnici in vpiši.</li>
      <li>»Odigraj 1R« se odklene šele pri dovolj visoki kvoti. Pri nižji kvoti uporabi »Samo spremljaj« – stava se beleži brez denarja.</li></ul>`,
    calc: `<ul><li><b>ROI na stavo</b> = uspešnost × (kvota − 1) − neuspešnost. Pri 58 % in 1,85: +7,3 % na 1R.</li>
      <li><b>Mesečni donos</b> = 1 % × število stav × ROI. 60 stav × 7,3 % × 1 % = +4,4 % na mesec.</li>
      <li><b>Prag</b> = 1 / kvota – uspešnost, pri kateri si na ničli.</li>
      <li><b>Zelena krivulja</b>: vsak mesec 1R = 1 % novega bankrolla (obrestno-obrestno). <b>Črtkana</b>: ves čas enak vložek.</li></ul>`,
    bank: `<ul><li><b>1R</b> = 1 % bankrolla na začetku meseca, ves mesec enak.</li>
      <li><b>Rebalans</b>: v novem mesecu se 1R izračuna znova.</li>
      <li><b>R in €</b>: R meri uspešnost neodvisno od velikosti vložka, € je dejanski denar.</li>
      <li><b>Zaključene</b>: odpri meni in izberi obdobje (danes, teden, mesec, leto, vse).</li></ul>`,
    hist: `<ul><li>Dobljena stava prinese (kvota − 1)R, izgubljena −1R, neveljavna 0.</li>
      <li><b>ROI</b> = skupni R / število stav. <b>Prag</b> = 1 / povprečna kvota.</li>
      <li><b>Koledar</b>: vsak dan pokaže dobiček ali izgubo v R. Klikni dan za seznam tekem.</li>
      <li>Ocena modela je smiselna šele po nekaj sto stavah.</li></ul>`,
  },
  en: {
    today: `<ul><li><b>Probability</b> – how often the model expects the outcome (60% = 6 of 10 such matches).</li>
      <li><b>Fair odds</b> = 1 / probability. If the bookmaker pays more, the bet is in your favour.</li>
      <li><b>Required odds</b> – the lowest price to play. Below it you only track the bet.</li>
      <li><b>CONFIRMED</b> – the API found a price. <b>CHECK ODDS</b> – check it at your bookmaker and enter it.</li>
      <li>"Play 1R" unlocks only when the price is high enough. At lower odds use "Track only" – the bet is recorded without money.</li></ul>`,
    calc: `<ul><li><b>ROI per bet</b> = hit rate × (odds − 1) − miss rate. At 58% and 1.85: +7.3% per 1R.</li>
      <li><b>Monthly return</b> = 1% × bets × ROI. 60 bets × 7.3% × 1% = +4.4% per month.</li>
      <li><b>Break-even</b> = 1 / odds – the hit rate where you're at zero.</li>
      <li><b>Green curve</b>: each month 1R = 1% of the new bankroll (compounding). <b>Dashed</b>: a fixed stake.</li></ul>`,
    bank: `<ul><li><b>1R</b> = 1% of the bankroll at the start of the month, fixed all month.</li>
      <li><b>Rebalance</b>: 1R is recalculated each new month.</li>
      <li><b>R and €</b>: R measures performance independent of stake size; € is real money.</li>
      <li><b>Closed</b>: open the menu and pick a period (today, week, month, year, all).</li></ul>`,
    hist: `<ul><li>A win pays (odds − 1)R, a loss −1R, a void 0.</li>
      <li><b>ROI</b> = total R / number of bets. <b>Break-even</b> = 1 / average odds.</li>
      <li><b>Calendar</b>: each day shows profit or loss in R. Tap a day for its matches.</li>
      <li>The model can only be judged after several hundred bets.</li></ul>`,
  },
};
const howBox = () => `<details class="help"><summary>${t("howH")}</summary><div><ol style="margin:6px 0 0;padding-left:20px;display:grid;gap:7px">${t("howSteps").map(x => `<li>${x}</li>`).join("")}</ol></div></details>`;
const helpBox = k => `<details class="help"><summary>${t("whatHere")}</summary><div>${HELP[LANG][k]}</div></details>`;

const GUIDE = {
  sl: `<div class="row"><h2>Kako deluje GoalCompound</h2><button class="btn ghost sm" data-close>Zapri</button></div>
  <div class="tourCta"><div><b>Vodič po korakih</b><span>11 kratkih korakov, 1 minuta</span></div><button class="btn sm" data-tour>Začni vodič</button></div>
  <h3>Pravila</h3><ul><li>Samo posamične (single) stave, nikoli kombinacije.</li><li>Največ 12 stav na dan, lahko tudi 0.</li><li>Igraš samo, ko kvota stavnice doseže zahtevano kvoto; sicer stavo spremljaš.</li><li>Vsaka stava je 1R = 1 % bankrolla na začetku meseca.</li></ul>
  <h3>Kako nastane predlog</h3><p>Model vsak dan pregleda tekme v več ligah, oceni verjetnost gola na podlagi forme in trga ter izloči tekme z nezanesljivimi podatki. V izbor pridejo samo stave, kjer je ponujena kvota višja od poštene.</p>
  <h3>1R in mesečni rebalans</h3><p>Bankroll 500 € → 1R = 5 € ves mesec. Če stanje zraste na 540 €, je naslednji 1R 5,40 €; če pade na 470 €, je 4,70 €.</p>
  <h3>Igrano, spremljano, preveri kvoto</h3><ul>
    <li><b class="pos">● Za igro / Igrano</b> – motor je našel kvoto stavnice, ki je vsaj zahtevana. Šteje v rezultat modela.</li>
    <li><b style="color:#F0B429">Preveri kvoto – igraj, če ≥ X</b> – v našem viru kvote ni bilo. Poglej pri svoji stavnici: če dobiš vsaj X, ob vpisu kvote dobiš »✓ ZA IGRO«.</li>
    <li><b style="color:#4F8CFF">Spremljano</b> – kvota je bila prenizka ali je ni bilo. Ne igra se, a GoalCompound tekmo vseeno obračuna (po ponujeni ali pošteni kvoti), da dolgoročno vidimo, kje so prednosti.</li>
    <li>Tvoje stave (kar odigraš ali daš na spremljanje) so v zavihkih Stave in Denarnica. Rezultati so skupna samodejna statistika modela – enaka za vse.</li></ul>
  <h3>Score (0–100)</h3><p>Score na hitro pove, kako močan je kandidat. Sestavljen je iz dveh polovic:</p><ul>
    <li><b>Kakovost modela do 50:</b> verjetnost gola glede na trg (do 25) + forma ekipe na zadnjih tekmah (do 25).</li>
    <li><b>Kvota do 50:</b> kvota vsaj zahtevana = 35–50 (več za večjo prednost); pod zahtevano hitro pade proti 0.</li></ul>
  <p><b class="pos">75+ odlično</b> · <b style="color:#F0B429">60–74 dobro</b> · <b class="neg">pod 60 šibko</b> (običajno ker je kvota pod zahtevano).</p>
  <p><b>Score ne odloča, ali se igra.</b> Igra se vedno, ko je kvota ≥ zahtevana – tudi pri rumenem score (pomeni le manjšo prednost). Če imaš več kandidatov in ne želiš igrati vseh, vzemi najprej zelene. Kandidat brez kvote pokaže »Score pri ≥ X«; ko vpišeš svojo kvoto, se score sproti preračuna.</p>
  <p class="muted small">Score je pripisan tudi starejšim stavam (za nazaj, iz shranjenih podatkov). V Rezultatih → »Uspešnost po score« se zbira, ali višji score res pomeni več zadetkov. Po ~100 igranih stavah bomo uteži po potrebi popravili.</p>
  <h3>Poštena in zahtevana kvota</h3><p><b>Poštena kvota</b> = 1 / verjetnost modela (kvota brez marže). <b>Zahtevana kvota</b> je nekoliko višja – dovolj, da imamo vsaj ~3 % prednosti. Šele pri zahtevani kvoti se stava dolgoročno splača.</p>
  <h3>Slovar</h3><dl><dt>R</dt><dd>En vložek. +6,4R = dobiček 6,4 vložka.</dd><dt>EV</dt><dd>p × kvota − 1. Povprečni dobiček na 1R.</dd>
  <dt>λ</dt><dd>Pričakovano število golov ekipe.</dd><dt>Prag</dt><dd>1 / kvota. Delež zadetkov za ničlo.</dd><dt>ROI</dt><dd>Skupni R / število stav.</dd>
</dl>
  <p class="muted small" style="margin-top:22px">Model ne zagotavlja dobička. Stavi le, če je zakonito in si polnoleten.</p>`,
  en: `<div class="row"><h2>How GoalCompound works</h2><button class="btn ghost sm" data-close>Close</button></div>
  <div class="tourCta"><div><b>Step-by-step guide</b><span>11 short steps, 1 minute</span></div><button class="btn sm" data-tour>Start guide</button></div>
  <h3>Rules</h3><ul><li>Single bets only, never accumulators.</li><li>At most 12 bets a day, possibly 0.</li><li>You play only when the bookmaker reaches the required odds; otherwise you track the bet.</li><li>Each bet is 1R = 1% of the bankroll at the start of the month.</li></ul>
  <h3>How a pick is made</h3><p>Every day the model scans fixtures across many leagues, estimates the chance of a goal from form and the market, and drops matches with unreliable data. Only bets where the offered odds beat the fair odds make the cut.</p>
  <h3>1R and the monthly rebalance</h3><p>Bankroll €500 → 1R = €5 all month. If it grows to €540, next month's 1R is €5.40; if it drops to €470, it's €4.70.</p>
  <h3>Played, tracked, check odds</h3><ul>
    <li><b class="pos">● To play / Played</b> – the engine found bookmaker odds at least equal to the required odds. Counts in the model result.</li>
    <li><b style="color:#F0B429">Check odds – play if ≥ X</b> – our feed had no odds. Check your bookmaker: if you get at least X, entering it shows “✓ PLAY”.</li>
    <li><b style="color:#4F8CFF">Tracked</b> – odds too low or missing. Not played, but GoalCompound still settles it (at offered or fair odds) so we learn where the long-term edge is.</li>
    <li>Your own bets (played or tracked) are in the Bets and Wallet tabs. Results are the model's automatic record – the same for everyone.</li></ul>
  <h3>Score (0–100)</h3><p>Score quickly tells you how strong a candidate is. It has two halves:</p><ul>
    <li><b>Model quality up to 50:</b> goal probability vs the market (up to 25) + team form over recent matches (up to 25).</li>
    <li><b>Odds up to 50:</b> odds at least the required = 35–50 (more for a bigger edge); below required it drops fast towards 0.</li></ul>
  <p><b class="pos">75+ excellent</b> · <b style="color:#F0B429">60–74 good</b> · <b class="neg">below 60 weak</b> (usually because odds are below required).</p>
  <p><b>Score does not decide whether you play.</b> You always play when odds ≥ required – also with a yellow score (it just means a smaller edge). If you have several candidates and don't want to play all, start with the green ones. A candidate without odds shows “Score at ≥ X”; enter your odds and the score updates live.</p>
  <p class="muted small">Older bets also get a score (computed afterwards from stored data). Results → “Performance by score” collects whether a higher score really means more hits. After ~100 played bets we'll tune the weights if needed.</p>
  <h3>Fair and required odds</h3><p><b>Fair odds</b> = 1 / model probability (odds without margin). <b>Required odds</b> are a bit higher – enough for at least ~3% edge. Only at the required odds does the bet pay off long-term.</p>
  <h3>Glossary</h3><dl><dt>R</dt><dd>One stake. +6.4R = profit of 6.4 stakes.</dd><dt>EV</dt><dd>p × odds − 1. Average profit per 1R.</dd>
  <dt>λ</dt><dd>A team's expected goals.</dd><dt>Break-even</dt><dd>1 / odds. Hit rate needed to be at zero.</dd><dt>ROI</dt><dd>Total R / number of bets.</dd>
</dl>
  <p class="muted small" style="margin-top:22px">The model does not guarantee profit. Only bet where legal and if you are an adult.</p>`,
};

/* ================================================================== STANJE */
const S = { picks: null, history: [], meta: {} };
let bank = (() => { try { return JSON.parse(localStorage.getItem(LS_KEY)) || null; } catch { return null; } })();
let shadow = (() => { try { return JSON.parse(localStorage.getItem("gc.shadow.v1")) || []; } catch { return []; } })();
const saveShadow = () => { try { localStorage.setItem("gc.shadow.v1", JSON.stringify(shadow)); } catch (e) { console.warn(e); } };
const shadowHas = id => shadow.some(x => x.pickId === id);
/* Skupna statistika GoalCompounda: samo odločitve modela (igrano 1R po najboljši kvoti, spremljano po ponujeni
   ali pošteni kvoti). Igralčevi kliki (Denarnica, Spremljaj) gredo samo v Mojo statistiko. */
const modelRof = h => { const o = h.odds || h.ref_odds; if (h.status === "confirmed" || !o || (h.result !== "won" && h.result !== "lost")) return null; return h.result === "won" ? +(o - 1).toFixed(2) : -1; };
const shadowRof = h => { const x = shadow.find(y => y.pickId === h.id) || ((h.status === "tracked" || h.status === "check") && (h.odds || h.ref_odds) ? { odds: h.odds || h.ref_odds } : null); if (!x || (h.result !== "won" && h.result !== "lost")) return null; return h.result === "won" ? +(x.odds - 1).toFixed(2) : -1; };
function addShadow(p, odds, book) {
  if (already(p.id)) return;
  if (shadowHas(p.id)) return;
  shadow.push({ pickId: p.id, odds: +odds, minOdds: p.min_odds, date: p.date, label: `${p.home} – ${p.away}`, sel: `${p.team} · ${p.market_label || p.market}`, book: book || null, added: new Date().toISOString() });
  saveShadow();
}
function saveBank(b) { try { localStorage.setItem(LS_KEY, JSON.stringify(b)); } catch (e) { console.warn(e); } }
const balance = (b = bank) => b.startEur + b.bets.reduce((s, x) => s + (x.pl ?? 0), 0);
/* Mesečni rebalans: ob prvem odprtju v novem mesecu 1R = 1 % skupnega bankrolla. */
function ensureMonth() {
  if (!bank) return;
  const cur = monthKey();
  if (!bank.months[cur]) {
    const st = balance();
    bank.months[cur] = { startEur: round2(st), unitEur: round2(st * 0.01), opened: new Date().toISOString() };
    saveBank(bank);
  }
}
const unitNow = () => bank?.months[monthKey()]?.unitEur ?? 0;
const baseUnit = () => bank ? bank.startEur / 100 : 1;
const already = id => !!bank?.bets.some(b => b.pickId === id);
const handled = id => already(id) || shadowHas(id);          // odigrano ali spremljano = rešeno
const openPicks = () => (S.picks?.picks || []).filter(p => !handled(p.id));

function addBet(pick, odds, book) {
  ensureMonth();
  if (pick?.id && shadowHas(pick.id)) { shadow = shadow.filter(x => x.pickId !== pick.id); saveShadow(); }   // igrana stava ni več "samo spremljana"
  const u = unitNow();
  bank.bets.push({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    pickId: pick?.id || null, date: pick?.date || localDate(),
    label: pick ? `${pick.home} – ${pick.away}` : t("manual"),
    sel: pick ? `${pick.team} · ${pick.market_label}` : "",
    market: pick?.market || "", p: pick?.p ?? null, odds: +odds, book: book || null, closing: null,
    stakeEur: u, unitEur: u, month: monthKey(), status: "pending", pl: null, settledMonth: null,
  });
  saveBank(bank);
}
function settleBet(bet, status) {
  bet.status = status;
  bet.pl = status === "won" ? round2(bet.stakeEur * (bet.odds - 1)) : status === "lost" ? -bet.stakeEur : 0;
  bet.settledMonth = monthKey();
  saveBank(bank);
}
function autoSettle() {
  if (!bank) return;
  const byId = new Map(S.history.map(h => [h.id, h]));
  for (const b of bank.bets) {
    if (b.status !== "pending" || !b.pickId) continue;
    const h = byId.get(b.pickId);
    if (h && ["won", "lost", "void"].includes(h.result)) settleBet(b, h.result);
  }
}

/* ================================================================== SKUPNI GRADNIKI */
const isDemo = () => UI.src === "demo";
const demoStrip = () => !isDemo() ? "" : `<div class="srcbar${isDemo() ? " demo" : ""}"><div class="seg two"><button data-src="live" class="${isDemo() ? "" : "on"}"><i></i>LIVE</button><button data-src="demo" class="${isDemo() ? "on" : ""}">DEMO</button></div>
  <span>${isDemo() ? t("demoTxt") : S.liveErr ? t("liveErrS") : t("liveTxt")}</span></div>`;
const noUD = s => String(s ?? "").replace(/Underdog\s*/gi, "");
const mkName = m => (m === "TO15" ? "Team Over 1.5" : "Team Over 0.5");
const initials = n => { const w = String(n).replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/).filter(Boolean); return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] || "?").slice(0, 2)).toUpperCase(); };
const hue = n => [...String(n)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 17);
/* Izmišljeni grbi: ščit z monogramom v barvah kluba (znani klubi iz tabele, ostali iz imena) */
const CLUB_COLORS = [
  [/manchester u|man u/, "#DA291C", "#FBE122"], [/manchester c|man c/, "#6CABDD", "#FFFFFF"], [/liverpool/, "#C8102E", "#FFFFFF"], [/arsenal/, "#EF0107", "#FFFFFF"],
  [/chelsea/, "#034694", "#FFFFFF"], [/tottenham|spurs/, "#132257", "#FFFFFF"], [/newcastle/, "#241F20", "#FFFFFF"], [/aston villa/, "#670E36", "#95BFE5"],
  [/west ham/, "#7A263A", "#1BB1E7"], [/everton/, "#003399", "#FFFFFF"], [/leeds/, "#FFCD00", "#1D428A"], [/leicester/, "#003090", "#FDBE11"],
  [/sunderland/, "#EB172B", "#FFFFFF"], [/sheffield w/, "#1C4E9D", "#FFFFFF"], [/sheffield u/, "#EE2737", "#FFFFFF"], [/brighton/, "#0057B8", "#FFFFFF"],
  [/wolves|wolverhampton/, "#FDB913", "#231F20"], [/forest/, "#DD0000", "#FFFFFF"], [/fulham/, "#FFFFFF", "#111111"], [/palace/, "#1B458F", "#C4122E"],
  [/brentford/, "#E30613", "#FFFFFF"], [/bournemouth/, "#DA291C", "#111111"], [/inter(?! ?(?:miami|lasa))|internazionale/, "#0068A8", "#111111"], [/milan/, "#FB090B", "#111111"],
  [/juventus/, "#111111", "#FFFFFF"], [/napoli/, "#12A0D7", "#FFFFFF"], [/roma/, "#8E1F2F", "#F0BC42"], [/lazio/, "#87D8F7", "#FFFFFF"],
  [/atalanta/, "#1E71B8", "#111111"], [/fiorentina/, "#4B2E83", "#FFFFFF"], [/barcelona/, "#A50044", "#004D98"], [/real madrid/, "#FFFFFF", "#FEBE10"],
  [/atletico/, "#CB3524", "#272E61"], [/sevilla/, "#FFFFFF", "#D4021D"], [/valencia/, "#FFFFFF", "#EE8707"], [/villarreal/, "#FBE10F", "#005187"],
  [/betis/, "#0BB363", "#FFFFFF"], [/sociedad/, "#0067B1", "#FFFFFF"], [/athletic|bilbao/, "#EE2523", "#FFFFFF"], [/almeria/, "#EE1119", "#FFFFFF"],
  [/albacete/, "#FFFFFF", "#C8102E"], [/bayern/, "#DC052D", "#0066B2"], [/dortmund/, "#FDE100", "#111111"], [/leverkusen/, "#E32221", "#111111"],
  [/leipzig/, "#DD0741", "#FFFFFF"], [/frankfurt/, "#E1000F", "#111111"], [/stuttgart/, "#FFFFFF", "#E32219"], [/freiburg/, "#E2001A", "#111111"],
  [/union berlin/, "#EB1923", "#FFD700"], [/psg|paris/, "#004170", "#DA291C"], [/marseille/, "#2FAEE0", "#FFFFFF"], [/lyon/, "#1D3C8F", "#DA291C"],
  [/monaco/, "#E71D2B", "#FFFFFF"], [/lille/, "#E01E13", "#1B2C5B"], [/ajax/, "#D2122E", "#FFFFFF"], [/psv/, "#E2001A", "#FFFFFF"],
  [/feyenoord/, "#EE1C25", "#FFFFFF"], [/benfica/, "#E30613", "#FFFFFF"], [/porto/, "#003B8E", "#FFFFFF"], [/sporting/, "#00855F", "#FFFFFF"],
  [/braga/, "#E2001A", "#FFFFFF"], [/celtic/, "#16A34A", "#FFFFFF"], [/rangers/, "#1B458F", "#C4122E"], [/galatasaray/, "#F47920", "#A90432"],
  [/fenerbahce/, "#FFED00", "#00205B"], [/besiktas/, "#111111", "#FFFFFF"], [/olympiacos/, "#E30613", "#FFFFFF"], [/panathinaikos/, "#0A7D3E", "#FFFFFF"],
  [/brann/, "#E2001A", "#FFFFFF"], [/gilloise/, "#FFD500", "#1A3C8C"], [/anderlecht/, "#5B2C83", "#FFFFFF"], [/brugge/, "#0A3C8C", "#111111"], [/genk/, "#0A5CB8", "#FFFFFF"],
];
const clubColors = n => {
  const k = String(n).normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
  for (const [re, a, b] of CLUB_COLORS) if (re.test(k)) return [a, b];
  const h = hue(n); return [`hsl(${h} 58% 40%)`, `hsl(${(h + 150) % 360} 20% 92%)`];
};
let crestN = 0;
const av = (name, cls = "") => {
  const [c1, c2] = clubColors(name), id = "cr" + (++crestN), pat = hue(name) % 4;
  const L = "M16 1 2 5v14c0 9 7 15 14 18z", R = "M16 1l14 4v14c0 9-7 15-14 18z", S = "M16 1 30 5v14c0 9-7 15-14 18C9 34 2 28 2 19V5z";
  const art = pat === 0 ? `<path d="${L}" fill="${c1}"/><path d="${R}" fill="${c2}"/>`
    : pat === 1 ? `<path d="${S}" fill="${c1}"/><rect x="0" y="14" width="32" height="9" fill="${c2}" clip-path="url(#${id})"/>`
    : pat === 2 ? `<path d="${S}" fill="${c1}"/><path d="M0 12l16 9 16-9v8L16 29 0 20z" fill="${c2}" clip-path="url(#${id})"/>`
    : `<path d="${S}" fill="${c1}"/><rect x="10" y="0" width="6" height="38" fill="${c2}" clip-path="url(#${id})"/><rect x="22" y="0" width="6" height="38" fill="${c2}" clip-path="url(#${id})"/>`;
  return `<span class="av crest ${cls}"><svg viewBox="0 0 32 38" aria-hidden="true"><defs><clipPath id="${id}"><path d="${S}"/></clipPath></defs>${art}
    <path d="${S}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.6"/><text x="16" y="25" text-anchor="middle" class="ct">${esc(initials(name))}</text></svg></span>`;
};
const team = (name, me) => `<div class="tm${me ? " me" : ""}">${av(name)}<b>${esc(name)}</b></div>`;
const ICON = {
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/></svg>`,
  pie: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v9h9"/></svg>`,
  log: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>`,
  alert: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3 2 20h20z"/><path d="M12 10v4"/><circle cx="12" cy="17" r=".8" fill="currentColor"/></svg>`,
  calm: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
  wallet: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v4"/><rect x="3" y="8" width="18" height="12" rx="3.5"/><circle cx="16.5" cy="14" r="1.4" fill="currentColor"/></svg>`,
  ball: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m12 7 3.3 2.4-1.3 3.9h-4l-1.3-3.9z"/><path d="M12 7V3.5M15.3 9.4l3.3-1.2M14 13.3l2 3M10 13.3l-2 3M8.7 9.4 5.4 8.2"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l10.5-6.5z"/></svg>`,
  chart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20 9 13l4 3 8-10"/><path d="M15 6h6v6"/></svg>`,
  sliders: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.5"/><circle cx="10" cy="17" r="2.5"/></svg>`,
  chev: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>`,
};
const emptyCard = (ic, ti, s) => `<div class="card empty"><div class="big">${ICON[ic]}</div><b>${ti}</b><p class="muted small">${s}</p></div>`;
const modelStats = () => {
  const settledAll = S.history.filter(h => h.result === "won" || h.result === "lost");
  const done = settledAll.filter(h => h.status === "confirmed");      // samo kvote, ki jih je API res našel
  const w = done.filter(h => h.result === "won").length, R = done.reduce((s, h) => s + (h.r || 0), 0);
  const cum = done.reduce((a, h) => (a.push((a.at(-1) || 0) + (h.r || 0)), a), [0]);
  return { nAll: settledAll.length, RAll: settledAll.reduce((s, h) => s + (h.r || 0), 0), n: done.length, hit: done.length ? w / done.length : null, R, roi: done.length ? R / done.length : null, cum, first: done[0]?.date };
};

/* ================================================================== DOMOV */
function band(d) {
  const picks = d?.picks || [];
  const res = S.history.filter(h => h.result === "won" || h.result === "lost" || h.result === "void").slice(-18);
  // današnje tekme z resnično kvoto: kvota stavnice ali igralčeva kvota (igrano v Denarnici / spremljano)
  const myOdds = p => bank?.bets.find(b => b.pickId === p.id)?.odds || shadow.find(x => x.pickId === p.id)?.odds || null;
  const live = picks.filter(p => p.odds || myOdds(p)).map(p => p.odds ? p : Object.assign({}, p, { odds: myOdds(p), mine: true }))
    .sort((x, y) => String(x.kickoff || "").localeCompare(String(y.kickoff || "")));
  const oddsSrc = live.length ? live : picks.length ? picks : S.history.slice(-8);
  const fill = arr => { let o = arr.slice(); while (o.length && o.length < 8) o = o.concat(arr); return o; };
  const tkO = p => `<div class="tk" data-go="${picks.length ? "today" : "hist"}">${av(p.home, "xs")}<span class="mt mtm">${esc(p.home)}</span><span class="vs2">–</span><span class="mt mtm">${esc(p.away)}</span>${av(p.away, "xs")}
     <span class="mk2 pk">${esc(p.team)} ${p.market === "TO15" ? "over 1.5" : "over 0.5"}</span>${p.mine ? `<span class="mine" title="${t("observed")}">✓</span>` : ""}<span class="od${p.odds ? "" : " req"}">${p.odds ? "" : "≥"}${ox(p.odds || p.ref_odds || p.min_odds)}</span></div>`;
  const tkR = h => {
    const w = h.result === "won", conf = h.status === "confirmed", ov = h.market === "TO15" ? "over 1.5" : "over 0.5";
    const sc = h.score ? esc(h.score).replace("-", " – ") : "";
    // odigrane (potrjena kvota): ▲/▼ + R; ostale: samo rezultat v barvi (zeleno zadeto, rdeče zgrešeno, rumeno void)
    const sr = conf ? null : modelRof(h);
    const chip = sr !== null ? `<span class="rs trk ${sr >= 0 ? "w" : "l"}" title="${t("observed")}">${sr >= 0 ? "▲ " + sgn(sr, 2) : "▼ −1.00"}R</span>`
      : conf && h.result !== "void" ? `<span class="rs pl ${w ? "w" : "l"}">${w ? "▲ " + sgn(h.r, 2) : "▼ −1.00"}R</span>`
      : `<span class="rs ${w ? "w" : h.result === "lost" ? "l" : "v"}">${h.result === "void" || !sc ? "void" : sc}</span>`;
    return `<div class="tk" data-go="hist">${av(h.team, "xs")}<span class="mt">${esc(h.team)} ${ov}</span><span class="mk2">${esc(h.home)} – ${esc(h.away)}${(conf || sr !== null) && sc ? " · " + sc : ""}</span>${chip}</div>`; };
  if (!oddsSrc.length && !res.length) return "";
  const lane = (cls, lbl, items) => items.length ? `<div class="lane ${cls}"><div class="lbl2"><i></i>${lbl}${cls === "odds" ? `<button class="glowbtn${UI.glowOn ? " on" : ""}" data-glow title="${t("glowT")}" aria-pressed="${UI.glowOn}"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z"/></svg></button>` : ""}</div><div class="track"><div class="tr">${items}${items}</div></div></div>` : "";
  return `<div class="band${UI.glowOn ? " glow" : ""}">${lane("odds", picks.length ? t("bandOdds") : t("bandLast"), fill(oddsSrc).map(tkO).join(""))}${lane("res", t("bandRes"), fill(res.slice().reverse()).map(tkR).join(""))}</div>`;
}
/* ================================================================== STATUS ZAGONA */
function updBanner() {
  const m = S.meta || {}, d = S.picks || {}, u = m.last_update || {};
  const at = u.at || m.last_run || d.generated_at;
  if (!at) return `<div class="upd"><span class="liveDot live"></span><span class="muted small">${t("updNone")}</span></div>`;
  const dt = new Date(at), old = Date.now() - dt.getTime() > 26 * 3600e3;
  const when = dt.toLocaleString(LOC(), { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
  const cand = u.candidates ?? d.candidates, picks = u.picks ?? (d.picks || []).length;
  const open = u.open ?? S.history.filter(h => h.result === "pending").length;
  const parts = [t("updPicks", picks),
    u.settled != null ? t("updSettled", u.settled, u.won || 0, u.lost || 0) : null, t("updOpen", open)].filter(Boolean);
  return `<div class="upd${old ? " old" : ""}" data-news role="button" tabindex="0"><span class="liveDot ${old ? "" : "live"}"></span><div><b>${t("updH")}: ${esc(when)}</b>${old ? ` <span class="chip warn">${t("updOld")}</span>` : ""}
    <div class="small muted">${parts.join(" · ")}</div></div><span class="upd-go" aria-hidden="true">${ICON.arrow}</span></div>`;
}
const isPlayedH = h => h.status === "confirmed";                     // skupna statistika: odločitev modela
const ovTxt = m => m === "TO15" ? "over 1.5" : "over 0.5";
const todayPicks = () => (S.picks && S.picks.date === localDate() ? S.picks.picks || [] : []);
function nRow(h, extra = "") {                   // vrstica kandidata/rezultata v Novostih
  const res = h.result === "won" || h.result === "lost" || h.result === "void";
  const pl = isPlayedH(h), noOdds = !h.odds;
  const rv = !res ? null : h.result === "void" ? 0 : pl ? h.r : modelRof(h);
  // desno: rezultat (profit/izguba) ali kvota
  const right = res
    ? `<span class="pill res ${h.result === "void" ? "void" : rv >= 0 ? "won" : "lost"}">${h.result === "void" ? "VOID" : rv != null ? sgn(rv, 2) + " R" : h.result === "won" ? "✓" : "✗"}</span>`
    : noOdds ? `<span class="pill odd req">≥ ${ox(h.min_odds)}</span>` : `<span class="pill odd">@ ${ox(h.odds)}</span>`;
  // status
  const st = pl ? `<span class="pill st play">● ${res ? t("bPL") : t("tPlay").toUpperCase()}</span>`
    : noOdds && !res ? `<span class="pill st chk">${t("chkShort", ox(h.min_odds))}</span>`
    : `<span class="pill st trk">${t("trkShort")}</span>${noOdds ? `<span class="pill fair" title="${t("noSrcOdds")}">${t("srcFair").toUpperCase()}</span>` : ""}`;
  // score
  const scv = gcScore(h, res ? refOdds(h) : null);
  const sc = scv.hasOdds ? `<span class="pill sc ${scCls(scv.s)}">SCORE ${scv.s}</span>`
    : `<span class="pill sc na" title="${t("scAtReq", ox(h.min_odds))}">SCORE ${gcScore(h, h.min_odds).s}*</span>`;
  const scoreTxt = h.score ? `<span class="pill fs ${h.result}">${esc(h.score)}</span>` : "";
  return `<button type="button" class="nc ${pl ? "g-pl" : noOdds && !res ? "g-ck" : "g-tr"}${res ? " " + h.result : ""}" data-pid="${esc(h.id)}">
    <span class="nc-m mono">${h.market === "TO15" ? "1.5" : "0.5"}</span>
    <span class="nc-b"><b>${esc(h.home)} – ${esc(h.away)}</b>
      <small>${esc(h.league_name || h.league || "")} · ${esc(h.team)} ${ovTxt(h.market)}${extra}</small>
      <span class="nc-p">${st}${sc}${scoreTxt}</span></span>
    <span class="nc-r">${right}<em>${t("nAnal")} ${ICON.arrow}</em></span></button>`;
}
function renderNews() {
  const log = (S.meta?.update_log?.length ? S.meta.update_log : S.meta?.last_update ? [S.meta.last_update] : []);
  const dtf = at => new Date(at).toLocaleString(LOC(), { weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
  const byId = new Map(S.history.map(h => [h.id, h]));
  // DANES IGRAJ
  const tp = todayPicks(), q = tp.filter(p => p.status === "confirmed"), qOpen = q.filter(p => !handled(p.id));
  const cChk = tp.filter(p => p.status !== "confirmed" && !p.odds && !handled(p.id)).length;
  const cOnly = tp.filter(p => p.status !== "confirmed" && p.odds && !handled(p.id)).length;
  const head = !tp.length && !(S.picks && S.picks.date === localDate()) ? t("nNotYet") : qOpen.length ? t("nQual", qOpen.length) : q.length ? t("nAllDone") : t("nNoneToday");
  const danes = `<button type="button" class="ndanes" data-opencand>
    <div class="nd-top"><div><div class="nd-k mono">${t("nDanes")}</div><div class="nd-h">${head}</div></div>
    <span class="btn sm nd-btn">${t("nOpenCand")} ${ICON.arrow}</span></div>
    ${qOpen.length ? `<div class="nd-l">${qOpen.map(p => `<div><span>${esc(p.home)} – ${esc(p.away)}</span><b class="mono">${esc(p.team)} ${ovTxt(p.market)} @ ${ox(p.odds)} · 1R</b></div>`).join("")}</div>` : ""}
    ${cChk ? `<div class="nd-c small nd-chk">${t("nChkN", cChk)}</div>` : ""}${cOnly ? `<div class="nd-c small muted">${t("nCandOnly", cOnly)}</div>` : ""}</button>`;
  // ZGODOVINA POSODOBITEV
  const seenPickDay = new Set();
  const items = log.map(u => {
    const day = localDate(new Date(u.at)), picksRun = u.mode !== "settle";
    let cands = [];
    if (picksRun && !seenPickDay.has(day)) {            // kandidate pokažemo pri zadnjem jutranjem zagonu dneva
      seenPickDay.add(day);
      const src = day === localDate() && tp.length ? tp.map(p => byId.get(p.id) || p) : S.history.filter(h => h.date === day);
      cands = src.slice().sort((a, b) => (isPlayedH(b) - isPlayedH(a)) || String(a.kickoff || "").localeCompare(String(b.kickoff || "")));
    }
    const res = (u.results || []).map(r => byId.get(r.id) || Object.assign({ league_name: "", market: "", status: "tracked" }, r, { id: r.id || "" }));
    const sum = picksRun ? t("nRunPicks", u.picks ?? cands.length, u.candidates ?? cands.length) : t("nRunSettle");
    return `<div class="nitem2"><div class="ni-h"><b>${esc(dtf(u.at))}</b><button type="button" class="ni-go" data-go="${picksRun ? "today" : "hist"}" data-close>${picksRun ? t("nOpenScan") : t("nOpenRes")} →</button></div>
      <div class="small muted">${sum} · ${t("updOpen", u.open ?? 0)}${u.settled ? " · " + t("updSettled", u.settled, u.won || 0, u.lost || 0) : ""}</div>
      ${cands.length ? `<div class="ni-k">${t("nFound")}</div><div class="ni-l">${cands.map(h => nRow(h)).join("")}</div>` : ""}
      ${res.length ? `<div class="ni-k">${t("nSettledL")}</div><div class="ni-l">${res.map(h => nRow(h)).join("")}</div>` : !cands.length ? `<div class="small muted" style="margin-top:6px">${t("newsNoRes")}</div>` : ""}
    </div>`;
  }).join("");
  $("#newsIn").innerHTML = `<div class="row"><h2>${t("newsH")}</h2><button class="btn ghost sm" data-close>${t("close")}</button></div>
    <p class="sub">${t("newsS")}</p>${danes}<div class="ni-sec">${t("nHist")}</div><div class="ni-scroll">${items || `<p class="muted">${t("updNone")}</p>`}</div>`;
}
/* klik na kandidata v Novostih: odprt današnji → Kandidati; sicer → Rezultati z odprtimi podrobnostmi */
function openPick(id) {
  $("#news").hidden = true;
  const tp = todayPicks().find(p => p.id === id);
  if (tp && !handled(id)) {
    go("today");
    setTimeout(() => { const c = document.querySelector(`[data-pick="${CSS.escape(id)}"]`); if (!c) return; c.querySelector("details.why")?.setAttribute("open", ""); c.scrollIntoView({ behavior: "smooth", block: "start" }); c.classList.add("flash"); setTimeout(() => c.classList.remove("flash"), 1800); }, 60);
    return;
  }
  recentPer = "all"; recentGrp = "all"; recentLim = 9999;
  const box = document.getElementById("recentBox"); if (box) box.innerHTML = recentBox();
  go("hist"); openAcc("auto", false);
  setTimeout(() => { const r = document.querySelector(`[data-hid="${CSS.escape(id)}"]`); if (!r) return; r.open = true; r.scrollIntoView({ behavior: "smooth", block: "center" }); r.classList.add("flash"); setTimeout(() => r.classList.remove("flash"), 1800); }, 60);
}
document.addEventListener("click", e => {
  const pc = e.target.closest("[data-pid]"); if (pc) { e.preventDefault(); if (pc.dataset.pid) openPick(pc.dataset.pid); return; }
  if (e.target.closest("[data-opencand]")) { $("#news").hidden = true; go("today"); }
});

/* ================================================================== USPEŠNOST PO PASOVIH KVOT */
const BANDS = [[0, 1.20], [1.20, 1.30], [1.30, 1.35], [1.35, 1.40], [1.40, 1.50], [1.50, 1.60], [1.60, 1.70], [1.70, 1.80], [1.80, 1.90], [1.90, 2.00], [2.00, Infinity]];
const bandLbl = ([a, b]) => a === 0 ? `< ${fx(b)}` : b === Infinity ? `${fx(a)}+` : `${fx(a)}–${fx(b - 0.01)}`;
function pickOdds(h) {                       // skupna statistika: kvota modela (najboljša ponujena ali poštena), ne igralčeva
  if ((h.status === "confirmed" || h.status === "tracked" || h.status === "check") && (h.odds || h.ref_odds)) return +(h.odds || h.ref_odds);
  return null;                               // "check" = starejši predlogi brez kvote (spremljani po zahtevani kvoti)
}
function scoreBandsCard() {
  const B = [["75+", 75, 101, "hi"], ["60–74", 60, 75, "mid"], ["< 60", 0, 60, "lo"]];
  const done = S.history.filter(h => h.result === "won" || h.result === "lost");
  const rows = B.map(([l, a, b, c]) => {
    const it = done.filter(h => { const s = gcScore(h, refOdds(h)).s; return s >= a && s < b; });
    const w = it.filter(h => h.result === "won").length, R = it.reduce((x, h) => x + (hR(h) ?? 0), 0);
    const nP = it.filter(isPlayedH).length;
    return it.length ? `<tr><td><b class="mono sc-${c}">${l}</b></td><td>${it.length}<div class="few">${t("gPl").toLowerCase()} ${nP}</div></td><td><b>${pct(w / it.length, 0)}</b><div class="few">${w} / ${it.length - w}</div></td><td class="mono ${R >= 0 ? "pos" : "neg"}">${sgn(R, 2)}</td></tr>` : "";
  }).join("");
  return `<div class="card bands"><p class="small muted" style="margin-top:0">${t("scBandsS")}</p>
    ${rows ? `<table><tr><th>Score</th><th>${t("bN")}</th><th>${t("bHit")}</th><th>${t("bR")}</th></tr>${rows}</table>` : `<p class="muted small">${t("bEmpty")}</p>`}</div>`;
}
function bandsCard() {
  const rows = BANDS.map(bd => ({ bd, items: [] }));
  for (const h of S.history) {
    if (h.result !== "won" && h.result !== "lost") continue;
    const k = pickOdds(h); if (!k) continue;
    const r = rows.find(x => k >= x.bd[0] - 1e-9 && k < x.bd[1] - 1e-9); if (r) r.items.push({ h, k });
  }
  const used = rows.filter(r => r.items.length);
  const body = used.map(({ bd, items }) => {
    const n = items.length, w = items.filter(o => o.h.result === "won").length, hit = w / n;
    const avg = items.reduce((a, o) => a + o.k, 0) / n, need = 1 / avg;
    const R = items.reduce((a, o) => a + (o.h.result === "won" ? o.k - 1 : -1), 0);
    const tracked = bd[1] <= MIN_ODDS + 1e-9;
    return `<tr class="${tracked ? "trk" : ""}"><td><b class="mono">${bandLbl(bd)}</b><div class="tag ${tracked ? "trk" : "play"}">${tracked ? t("bTracked") : t("bPlayed")}</div></td>
      <td>${n}<div class="few">${w} / ${n - w}</div></td>
      <td><b class="${hit >= need ? "pos" : "neg"}">${pct(hit, 0)}</b>${n < 30 ? `<div class="few">${t("bFew")}</div>` : ""}</td>
      <td class="muted">${pct(need, 0)}</td>
      <td class="mono ${R >= 0 ? "pos" : "neg"}">${sgn(R, 1)}${tracked ? `<div class="few">${t("bWould")}</div>` : ""}</td></tr>`;
  }).join("");
  return `<h3 class="sec">${t("bandsH")}</h3><div class="card bands"><p class="small muted" style="margin-top:0">${t("bandsS")}</p>
    ${used.length ? `<table><tr><th>${t("bCol")}</th><th>${t("bN")}</th><th>${t("bHit")}</th><th>${t("bNeed")}</th><th>${t("bR")}</th></tr>${body}</table>` : `<p class="muted small">${t("bEmpty")}</p>`}</div>`;
}
const ch = (ic, title, extra = "") => `<div class="ch"><span class="ic">${ICON[ic]}</span><b>${title}</b>${extra}</div>`;
function renderHome() {
  renderHome0();
  const el = $("#tab-home"); if (el && !el.querySelector("[data-authcard]")) el.insertAdjacentHTML("beforeend", installCard() + notifCard() + authCard());
}
function renderHome0() {
  const el = $("#tab-home"), d = S.picks, ms = modelStats();
  const picks = d?.picks || [];
  const step = (n, ti, p, go, tab, done) => `<button class="card step-c${done ? " done" : ""}" style="--i:${n}" data-go="${tab}">
     <div class="n"><span class="ic">${done ? "✓" : n}</span>${t("stepN", n)}</div><b>${ti}</b><p>${p}</p><div class="go">${go}</div></button>`;
  const prev = picks.slice(0, 4).map(p => `<div class="prev" data-go="today">${av(p.team, "sm")}
     <div class="t"><b>${esc(p.team)} · ${p.market === "TO15" ? t("g2") : t("g1")}</b><span>${esc(p.home)} – ${esc(p.away)} · ${esc(p.league_name || p.league)}</span></div>
     <div class="o"><b>${ox(p.odds || p.min_odds)}</b><span>${Math.round(p.p * 100)} % · ${p.odds ? sgn(p.edge_best * 100, 1) + " %" : t("checkOdds")}</span></div></div>`).join("");
  let bankCard;
  if (bank) {
    ensureMonth();
    const bal = balance();
    bankCard = `<div class="card act" style="--i:3">${ch("wallet", t("chBank"))}<div class="bankHero"><div>
       <div class="bigN num">${eur(bal)}</div><div class="pills"><span class="chip">${fx(bal / baseUnit(), 1)}R</span><span class="chip ok">1R = ${eur(unitNow())}</span></div></div>
       <div class="ring gold cdRing"><div><b class="cd">—</b><span>${t("toRebal")}</span></div></div></div></div>`;
  } else bankCard = `<div class="card act" style="--i:3">${ch("wallet", t("chBank"))}<div class="bigN num" style="font-size:40px;font-weight:700;margin:2px 0 6px">100.0R</div>
       <p class="muted small">${t("bankIntro")}</p><button class="btn" data-go="bank">${t("setBankCta")} ${ICON.arrow}</button></div>`;
  el.innerHTML = `
   <div class="hero">
    <div>
     ${demoStrip()}${updBanner()}
     ${isDemo() ? `<span class="chip warn eyebrow">DEMO</span>` : ""}
     <h1 class="h1">${t("h1a")} <em>${t("h1b")}</em></h1>
     <p class="lead">${t("lead")}</p>
     <div class="ctas"><button class="btn lg" data-go="today">${t("ctaToday", picks.filter(p => !handled(p.id)).length)} ${ICON.arrow}</button>
       <button class="btn ghost lg" data-tour>${ICON.play}${t("ctaHow")}</button></div>
     <div class="trust"><span>${ICON.shield}${t("trust1")}</span><span>${ICON.pie}${t("trust2")}</span><span>${ICON.log}${t("trust3")}</span></div>
    </div>
    <div class="heroWrap">
     <div class="card heroCard act" style="--i:1">
      <div class="hdr"><div><div class="lbl">${t("modelRes")}</div><div class="bigN" id="cntR">${sgn(ms.R, 1)}R</div></div></div>
      ${spark(ms.cum, 150, true)}
      <div class="mini"><div><b>${ms.n}</b><span>${t("bets")}</span></div><div><b>${pct(ms.hit, 0)}</b><span>${t("hit")}</span></div>
        <div><b class="${(ms.roi ?? 0) >= 0 ? "pos" : "neg"}">${ms.roi == null ? "—" : sgn(ms.roi * 100, 1) + " %"}</b><span>${t("roi")}${ms.first ? " · " + t("since", ms.first) : ""}</span></div></div>
     </div>
    </div>
   </div>
   ${morningCard()}
   ${myCard()}
   ${band(d)}
   <h3 class="sec">${t("startTitle")}</h3>
   <div class="steps">
     ${step(1, t("s1t"), bank ? t("s1done", eur(unitNow())) : t("s1p"), t("s1go"), "bank", !!bank)}
     ${step(2, t("s2t"), t("s2p"), t("s2go"), "today")}
     ${step(3, t("s3t"), t("s3p"), t("s3go"), "calc")}
   </div>
   <div class="split" style="margin-top:14px">
     <div class="card act" style="--i:2">${ch("ball", t("chToday"), `<span class="chip mk">${t("of", picks.length, d?.rules?.max_picks ?? 6)}</span>`)}
       <div>${prev || `<p class="muted small">${d?.status === "stale_data" ? t("staleS") : t("noPicksPrev")}</p>`}</div>
       ${picks.length ? `<button class="btn ghost sm" data-go="today" style="margin-top:10px">${t("allPicks")}</button>` : ""}</div>
     ${bankCard}
   </div>
   ${raxBanner()}
   <p class="foot"><b>GoalCompound v${APP_VERSION}</b> · © 2026 RAXDEV · ${t("noTrack")}<br>${t("foot")}</p>`;
  countUp($("#cntR"), ms.R);
  tickCountdown();
}
function countUp(el, to) {
  if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const t0 = performance.now(), dur = 1400;
  const f = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = sgn(to * e, 1) + "R"; if (k < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}

/* ================================================================== STAVE */
function renderToday() {
  const el = $("#tab-today"), d = S.picks;
  if (!d) { el.innerHTML = emptyCard("calm", t("loading"), ""); return; }
  const isToday = d.date === localDate();
  let html = demoStrip() + updBanner();
  if (!isToday) html += `<div class="banner">${t("notReady", esc(dShort(d.date)))}</div>`;
  html += `<div class="row"><h2>${isToday ? t("todayH") : t("pickH", esc(dShort(d.date)))}</h2><span class="chip mk">${t("of", d.picks.length, d.rules?.max_picks ?? 6)}</span></div>
    <p class="sub">${isToday ? esc(dLong(d.date)) + " · " : ""}${t("scanned", d.scanned)}</p>`;
  html += howBox() + helpBox("today");
  if (!bank) html += `<div class="banner">${t("needBank")}</div>`;
  if (S.liveErr) html += emptyCard("alert", t("liveErrT"), t("liveErrS") + `<br><br><button class="btn sm" data-src="demo">${t("toDemo")}</button>`);
  else if (d.status === "stale_data") html += emptyCard("alert", t("staleT"), t("staleS"));
  else if (!d.picks.length) html += emptyCard("calm", t("zeroT", isToday), t("zeroS", d.scanned) + (d.next_date ? "<br>" + t("nextFx", esc(dShort(d.next_date))) : ""));
  html += `${d.picks.length && !d.picks.some(p => !handled(p.id)) ? emptyCard("calm", t("allDoneT"), t("allDoneS")) : ""}${(() => { const op = d.picks.filter(p => !handled(p.id)), a = op.filter(p => p.status === "confirmed"), c = op.filter(p => p.status !== "confirmed" && !p.odds), b = op.filter(p => p.status !== "confirmed" && p.odds);
    const sec = (cls, lbl, arr, o) => arr.length ? `<div class="kgrp ${cls}"><i></i>${lbl} (${arr.length})</div><div class="picks">${arr.map((p, i) => pickCard(p, i + o)).join("")}</div>` : "";
    return sec("g-pl", t("nPlayQ"), a, 0) + sec("g-ck", t("nChkQ"), c, a.length) + sec("g-tr", t("nTrkQ"), b, a.length + c.length); })()}`;
  html += `<p class="muted small" style="margin-top:14px">${t("updated", esc(new Date(d.generated_at).toLocaleString(LOC())))}</p>`;
  el.innerHTML = html;
  el.querySelectorAll("[data-pick]").forEach(card => {
    const p = d.picks.find(x => x.id === card.dataset.pick);
    const inp = $("input", card), btn = $(".play", card), ev = $(".liveedge", card), obs = $(".obs", card);
    const upd = () => {
      const k = parseOdds(inp.value);
      const e = p.p * k - 1, ok = k >= Math.max(MIN_ODDS, p.min_odds - 1e-9);
      const sb = card.querySelector("[data-scb]"); if (sb) sb.outerHTML = scoreBadge(p, isNaN(k) ? null : k);
      ev.innerHTML = isNaN(k) ? t("enterOdds") : t("evAt", ox(k), e, ok, ox(p.min_odds)) + `<div class="verdict ${ok ? "ok" : "no"}">${ok ? t("vOk", sgn(e * 100, 1)) : t("vNo", ox(Math.max(MIN_ODDS, p.min_odds)))}</div>`;
      btn.disabled = !bank || !ok || already(p.id);
      if (obs) obs.disabled = isNaN(k) || k < 1.01 || shadowHas(p.id) || already(p.id);
    };
    obs?.addEventListener("click", () => { addShadow(p, parseOdds(inp.value)); renderAll(); });
    inp.addEventListener("input", upd); upd();
    card.querySelectorAll(".step").forEach(s => s.addEventListener("click", () => {
      const k = parseOdds(inp.value) || p.min_odds;
      inp.value = Math.max(1.01, k + parseFloat(s.dataset.d)).toFixed(2); upd();
    }));
    btn.addEventListener("click", () => { const r = btn.getBoundingClientRect(); addBet(p, parseOdds(inp.value)); confetti(r.left + r.width / 2, r.top + r.height / 2); renderAll(); });
    card.querySelectorAll(".bk-play").forEach(b => b.addEventListener("click", () => {
      if (!bank || already(p.id)) return;
      const r = b.getBoundingClientRect(); addBet(p, +b.dataset.o, b.dataset.bk); confetti(r.left + r.width / 2, r.top + r.height / 2); renderAll();
    }));
    card.querySelectorAll(".bk-trk").forEach(b => b.addEventListener("click", () => { addShadow(p, +b.dataset.o, b.dataset.bk); renderAll(); }));
  });
}
/* ================================================================== GOALCOMPOUND SCORE (0–100)
   Kakovost modela 50 (verjetnost gola glede na trg 25 + forma 25) + kvota 50 (≥ zahtevana: 35–50 po prednosti;
   pod zahtevano: 0–35 glede na razliko). Brez kvote v viru: prikaz »pri zahtevani kvoti«. Samo prikaz, ne odloča. */
const clamp01 = x => Math.max(0, Math.min(1, x));
function gcScore(p, oddsIn) {
  const to = p.market === "TO15";
  const P = 25 * clamp01(to ? (p.p - 0.50) / 0.20 : (p.p - 0.62) / 0.20);
  const f = p.form || {}, fs = to ? f.share_2plus : f.share_scored;
  const F = fs == null ? 12 : 25 * clamp01(to ? (fs - 0.25) / 0.6 : (fs - 0.5) / 0.5);
  const o = +oddsIn || +p.odds || null, req = Math.max(MIN_ODDS, p.min_odds || 0);
  let K = null;
  if (o) { const e = p.p * o - 1; K = o >= req - 1e-9 ? 35 + 15 * clamp01((e - 0.03) / 0.07) : 35 * clamp01(1 - (req - o) / 0.10); }
  return { s: Math.round(P + F + (K ?? 0)), P: Math.round(P), F: Math.round(F), K: K == null ? null : Math.round(K), hasOdds: !!o };
}
const scCls = s => s >= 75 ? "hi" : s >= 60 ? "mid" : "lo";
const scLbl = s => s >= 75 ? t("scHi") : s >= 60 ? t("scMid") : t("scLo");
function scoreBadge(p, oddsIn) {           // na kartici kandidata
  const sc = gcScore(p, oddsIn);
  if (sc.hasOdds) return `<div class="scb ${scCls(sc.s)}" data-scb><b class="mono">${sc.s}</b><span>Score · ${scLbl(sc.s)}</span></div>`;
  const at = gcScore(p, p.min_odds).s;
  return `<div class="scb na" data-scb><b class="mono">${at}</b><span>${t("scAtReq", ox(p.min_odds))}</span></div>`;
}
function scoreBars(p, oddsIn) {
  const sc = gcScore(p, oddsIn), bar = (l, v, m) => `<div class="scr"><span>${l}</span><i><em style="width:${v == null ? 0 : v / m * 100}%"></em></i><b class="mono">${v == null ? "—" : v}/${m}</b></div>`;
  return `<div class="scBars">${bar(t("scP"), sc.P, 25)}${bar(t("scF"), sc.F, 25)}${bar(t("scK"), sc.K, 50)}<p class="small muted">${t("scHow")} <button type="button" class="linkbtn" data-help-score>${t("scMore")}</button></p></div>`;
}
function whyBox(p) {
  const pc = Math.round(p.p * 100), lm = p.lam_market != null ? ` (${fx(p.lam_market)})` : "";
  const goal = p.market === "TO15" ? t("whyTO", esc(p.team), fx(p.lam), pc) : t("whyUD", esc(p.team), fx(p.lam), pc);
  const form = p.market === "TO15" ? t("formTO", pct(p.form?.share_2plus, 0)) : t("formUD", pct(p.form?.share_scored, 0));
  const price = p.status === "confirmed" ? t("priceC", ox(p.odds), esc(p.book || "—"), sgn(p.edge_best * 100, 1)) : t("priceX", ox(p.min_odds), ox(p.fair_odds));
  return `<details class="why"><summary>${t("why")}</summary><div>
    <p>${goal} ${t("whyMix", fx(p.lam_model), lm)}</p><p>${form}</p><p>${t("fairIs", pc, ox(p.fair_odds))} ${price}</p>
    <p class="muted">${t("loseToo", 100 - pc)}</p>${scoreBars(p)}</div></details>`;
}
/* Kvote stavnic (posnetek ob jutranjem zagonu): do 10 stavnic, prve 3 vidne, ostale pod »Pokaži vse«. */
const bookOk = (p, x) => !x.sus && x.o >= Math.max(MIN_ODDS, p.min_odds - 1e-9);
function booksBox(p) {
  const rows = p.books || [], done = already(p.id) ? "pl" : shadowHas(p.id) ? "tr" : "";
  const opp = p.side === "H" ? p.away : p.home;
  const cs = p.market === "UD05" ? `<div class="bk-alt">${t("csAlt", esc(opp))}</div>` : "";
  const snap = p.odds_at || S.picks?.generated_at;
  const at = snap ? new Date(snap).toLocaleTimeString(LOC(), { hour: "2-digit", minute: "2-digit" }) : "08:08";
  if (!rows.length) {
    const nc = !p.odds_state || p.odds_state === "not_checked";      // stari podatki (pred v1.5) ali brez poizvedbe
    const msg = nc ? t("stNotChk") : t("stNoneS");
    return `<div class="bk none"><div class="bk-h"><b>${t("bkH")}</b><span class="chip warn">${nc ? t("stNotChk") : t("stNone")}</span></div><p class="small muted">${msg}</p><p class="small muted">${t("stFairTrk", ox(p.fair_odds))}</p>${cs}</div>`;
  }
  const row = x => {
    const e = x.e ?? p.p * x.o - 1, ok = bookOk(p, x);
    const act = done || x.sus ? "<span></span>" : ok
      ? `<button class="btn sm bk-play" data-bk="${esc(x.b)}" data-o="${x.o}" ${bank ? "" : `disabled title="${t("bkNeedBank")}"`}>${t("bkPlay")}</button>`
      : `<button class="btn ghost sm bk-trk" data-bk="${esc(x.b)}" data-o="${x.o}">${t("bkTrack")}</button>`;
    return `<div class="bk-r${ok ? " ok" : ""}${x.sus ? " sus" : ""}"><span class="bk-n">${esc(x.b)}${x.sus ? ` <i class="bk-sus" title="${t("stSusS")}">${t("stSus")}</i>` : ""}</span>
      <b class="bk-o mono">${ox(x.o)}</b><span class="bk-e mono ${e >= 0 ? "pos" : "neg"}">${sgn(e * 100, 1)}%</span>${act}</div>`;
  };
  const best = rows.find(x => !x.sus) || rows[0];
  const head = `<span class="bk-c small muted">${t("bkN", rows.length)}</span>`;
  const sub = p.status === "rejected" && !done ? `<p class="small muted bk-sub">${t("stCandS", ox(best.o), ox(p.min_odds))}</p>` : "";
  const doneTag = done ? `<span class="tag ${done === "pl" ? "play" : "trk"}">${done === "pl" ? t("bkPlayed") : t("bkTracked")}</span>` : "";
  return `<div class="bk${p.status === "confirmed" ? " is-ok" : ""}">
    <div class="bk-h"><b>${t("bkH")}</b>${doneTag || head}</div>
    <div class="bk-m small muted">${t("fair")} <b class="mono">${ox(p.fair_odds)}</b> · ${t("required")} <b class="mono">${ox(p.min_odds)}</b></div>${sub}
    <div class="bk-t">${rows.slice(0, 3).map(row).join("")}</div>
    ${rows.length > 3 ? `<details class="bk-more"><summary>${t("bkMore", rows.length)}</summary><div class="bk-t">${rows.slice(3).map(row).join("")}</div></details>` : ""}
    <div class="bk-f">${t("bkSnap", at)}${p.odds_src === "oddspapi" ? ` · ${t("srcOP")}` : ""}</div>${cs}</div>`;
}
function pickCard(p, i = 0) {
  const ko = new Date(p.kickoff).toLocaleTimeString(LOC(), { hour: "2-digit", minute: "2-digit" });
  const need = p.market === "TO15" ? 2 : 1;
  const st = p.status === "confirmed" ? `<span class="chip ok">● ${t("stPlay", ox(p.odds))}</span>`
    : p.status === "rejected" ? `<span class="chip">● ${t("stCand")}</span>`
    : `<span class="chip warn chk">● ${t("chkPlayIf", ox(p.min_odds))}</span>`;
  const dots = (p.form?.team || []).map(sc => `<span class="dot${parseInt(sc, 10) >= need ? " hit" : ""}">${esc(sc)}</span>`).join("");
  const lamTxt = p.lam_market != null ? `${t("model")} ${fx(p.lam_model)} · ${t("market")} ${fx(p.lam_market)}` : `${t("model")} ${fx(p.lam_model)}`;
  return `<article class="card act" style="--i:${i}" data-pick="${esc(p.id)}">
    <div class="pk-top"><span>${esc(p.league_name || p.league)} · <span class="mono">${ko}</span></span><span class="chip mk">${mkName(p.market)}</span></div>
    <div class="teams">${team(p.home, p.side === "H")}<span class="vs">VS</span>${team(p.away, p.side === "A")}</div>
    <div class="pk-main">
      <div class="ring sm" style="--p:${Math.round(p.p * 100)}"><div><b>${Math.round(p.p * 100)}%</b><span>${t("prob")}</span></div></div>
      <div class="pk-sel"><span class="small muted">${t("bet")}</span><b>${esc(p.team)} · ${p.market === "TO15" ? t("g2") : t("g1")}</b>${st}</div>
      ${scoreBadge(p)}
    </div>
    <div class="grid3">
      <div class="kpi"><b>${ox(p.fair_odds)}</b><span>${t("fair")}</span></div>
      <div class="kpi"><b class="gold">${p.odds ? ox(p.odds) : ox(p.min_odds)}</b><span>${p.odds ? t("offered") : t("required")}</span></div>
      <div class="kpi"><b class="${p.odds ? (p.edge_best >= 0 ? "pos" : "neg") : ""}">${p.odds ? sgn(p.edge_best * 100, 1) + "%" : "—"}</b><span>${t("edge")}</span></div>
    </div>
    <div class="playbox mid"><div class="lb"><span>${ICON.play}</span>${t("playLbl")}</div>
    <div class="oddsrow">
      <button class="step" data-d="-0.05" aria-label="−">−</button>
      <input inputmode="${UI.oddsFmt === "frac" || UI.oddsFmt === "us" ? "text" : "decimal"}" value="${p.odds ? ox(p.odds) : ""}" placeholder="${t("myOdds", ox(p.min_odds))}">
      <button class="step" data-d="0.05" aria-label="+">+</button>
      <button class="btn play">${already(p.id) ? t("added") : t("play")}</button>
    </div>
    <div class="liveedge"></div>
    ${already(p.id) ? "" : `<button class="btn ghost sm obs" style="margin-top:8px">${shadowHas(p.id) ? t("observed") : t("observe")}</button>`}
    <div class="small muted" style="margin-top:4px">${t("observeHint")}</div></div>
    ${booksBox(p)}
    <div class="dots"><span>${t("last5")}</span>${dots}</div>
    <div class="small muted" style="margin-top:6px">${t("lamTxt")} = <span class="mono">${fx(p.lam)}</span> (${lamTxt})</div>
    ${whyBox(p)}
  </article>`;
}

/* ================================================================== RAST (kalkulator) */
const CALC = { bank: 100, n: 60, win: 70, odds: 1.70, months: 12 };
const CFMT = { bank: v => v + "R", n: v => v, win: v => v + " %", odds: v => Number(v).toFixed(2), months: v => v + " " + t("mo") };
function renderCalc() {
  const el = $("#tab-calc");
  const sl = (k, label, min, max, step) => `<div class="slider"><div class="row"><span>${label}</span><b id="v-${k}">${CFMT[k](CALC[k])}</b></div>
     <input type="range" min="${min}" max="${max}" step="${step}" value="${CALC[k]}" data-k="${k}" aria-label="${label}"></div>`;
  el.innerHTML = `${demoStrip()}<h2>${t("calcH")}</h2><p class="sub">${t("calcS")}</p>${helpBox("calc")}
   <div class="split"><div class="card act" id="calcOut"></div>
   <div class="card">${ch("sliders", t("calcH"))}${sl("bank", t("cBank"), 50, 1000, 10)}${sl("n", t("cN"), 10, 180, 1)}${sl("win", t("cWin"), 30, 90, 0.5)}${sl("odds", t("cOdds"), 1.3, 4, 0.01)}${sl("months", t("cMon"), 1, 36, 1)}</div></div>
   <p class="muted small">${t("formula")}</p>`;
  el.querySelectorAll("input[type=range]").forEach(r => r.addEventListener("input", () => {
    CALC[r.dataset.k] = parseFloat(r.value); $("#v-" + r.dataset.k).textContent = CFMT[r.dataset.k](CALC[r.dataset.k]); calcOut();
  }));
  calcOut();
}
function simulate({ bank: B, n, win, odds, months }) {
  const p = win / 100, ev = p * (odds - 1) - (1 - p), r = 0.01 * n * ev, comp = [B], fixed = [B];
  for (let m = 1; m <= months; m++) { comp.push(Math.max(0, comp[m - 1] * (1 + r))); fixed.push(Math.max(0, B * (1 + m * r))); }
  return { p, ev, r, comp, fixed, be: 1 / odds };
}
function calcOut() {
  const s = simulate(CALC), fin = s.comp.at(-1), finF = s.fixed.at(-1);
  $("#calcOut").innerHTML = `
   <div class="big-result"><div><div class="lbl">${t("after", CALC.months)}</div><b class="bigN ${fin >= CALC.bank ? "pos" : "neg"} num">${fx(fin, 1)}R</b></div>
     <span class="chip ${fin >= finF ? "ok" : "bad"}">${sgn(fin - finF, 1)}R ${t("vsFixed")}</span></div>
   ${chart(s.comp, s.fixed)}
   <div class="legend"><span><i style="background:var(--grad)"></i>${t("lgComp")}</span><span><i style="background:var(--mut)"></i>${t("lgFix")}</span></div>
   <div class="grid3">
    <div class="kpi"><b>${fx(finF, 1)}R</b><span>${t("fixedStake")}</span></div>
    <div class="kpi"><b class="${s.r >= 0 ? "pos" : "neg"}">${sgn(s.r * 100, 1)}%</b><span>${t("monthly")}</span></div>
    <div class="kpi"><b>${sgn(s.ev * 100, 1)}%</b><span>${t("roiBet")}</span></div>
    <div class="kpi"><b>${pct(s.be)}</b><span>${t("breakeven")}</span></div>
    <div class="kpi"><b>${sgn((CALC.win / 100 - s.be) * 100, 1)}pp</b><span>${t("above")}</span></div>
    <div class="kpi"><b>${CALC.n * CALC.months}</b><span>${t("total")}</span></div>
   </div>
   <p class="small muted">${bank ? t("inEur", eur(fin * baseUnit())) : t("setForEur")}</p>`;
}
function chart(a, b) {
  const W = 600, H = 240, P = 40, all = a.concat(b), max = Math.max(...all) * 1.06, min = Math.min(...all, 0);
  const X = i => P + (i / (a.length - 1 || 1)) * (W - P - 10), Y = v => H - 24 - ((v - min) / (max - min || 1)) * (H - 40);
  const path = arr => arr.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join(" ");
  const area = path(a) + ` L${X(a.length - 1).toFixed(1)} ${Y(min).toFixed(1)} L${X(0)} ${Y(min).toFixed(1)} Z`;
  const ticks = [min, (min + max) / 2, max].map(v => `<text x="2" y="${Y(v) + 4}" font-size="12" class="axt">${Math.round(v)}</text>
     <line x1="${P}" x2="${W - 10}" y1="${Y(v)}" y2="${Y(v)}" class="gridln" stroke-dasharray="2 4"/>`).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">
    <defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="stopA" stop-opacity=".32"/><stop offset="1" class="stopA" stop-opacity="0"/></linearGradient>
    <linearGradient id="gl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" class="stopA"/><stop offset="1" class="stopB"/></linearGradient></defs>
    ${ticks}<path d="${area}" fill="url(#ga)"/>
    <path d="${path(b)}" fill="none" class="fixl" stroke-width="2" stroke-dasharray="5 5"/>
    <path d="${path(a)}" fill="none" stroke="url(#gl)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${X(a.length - 1)}" cy="${Y(a.at(-1))}" r="6" class="enddot" stroke-width="3"/>
    <text x="${P}" y="${H - 4}" font-size="12" class="axt">${t("start")}</text>
    <text x="${W - 10}" y="${H - 4}" font-size="12" text-anchor="end" class="axt">${t("nMonth", a.length - 1)}</text></svg>`;
}
let sparkN = 0;
function spark(vals, H = 100, area = false) {
  if (vals.length < 2) return "";
  const id = "sp" + (++sparkN), W = 600, min = Math.min(0, ...vals), max = Math.max(0, ...vals);
  const X = i => 4 + i / (vals.length - 1) * (W - 12), Y = v => H - 8 - (v - min) / (max - min || 1) * (H - 18);
  const d = vals.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join(" ");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">
    <defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" class="stopA"/><stop offset="1" class="stopB"/></linearGradient>
    <linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="stopA" stop-opacity=".28"/><stop offset="1" class="stopA" stop-opacity="0"/></linearGradient></defs>
    <line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" class="gridln" stroke-dasharray="2 4"/>
    ${area ? `<path d="${d} L${X(vals.length - 1)} ${H} L${X(0)} ${H} Z" fill="url(#${id}a)"/>` : ""}
    <path d="${d}" fill="none" stroke="url(#${id})" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" pathLength="1" style="stroke-dasharray:1;stroke-dashoffset:1;animation:draw 1.8s ease .3s forwards"/>
    <circle cx="${X(vals.length - 1)}" cy="${Y(vals.at(-1))}" r="5" class="enddot" stroke-width="2"/></svg>`;
}




/* ================================================================== NAMESTITEV + OBVESTILA */
let installEvt = null;
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; document.querySelectorAll("[data-instcard]").forEach(x => x.outerHTML = installCard()); showInstallBar(); });
function showInstallBar() {
  if (isStandalone() || document.getElementById("instBar")) return;
  try { const d = +localStorage.getItem("gc.inst.later") || 0; if (Date.now() - d < 3 * 864e5) return; } catch {}
  const b = document.createElement("div"); b.id = "instBar"; b.className = "instbar";
  b.innerHTML = `<img src="icons/icon-192.png" alt=""><div><b>GoalCompound</b><span>${t("instBar")}</span></div><button class="btn sm" data-instgo>${t("instBtn")}</button><button class="x" data-instx aria-label="${t("instLater")}">✕</button>`;
  document.body.appendChild(b); requestAnimationFrame(() => b.classList.add("in"));
}
function hideInstallBar(later) { const b = document.getElementById("instBar"); if (b) b.remove(); if (later) try { localStorage.setItem("gc.inst.later", Date.now()); } catch {} }
function doInstall() {
  if (installEvt) { installEvt.prompt(); installEvt.userChoice.then(r => { if (r.outcome === "accepted") hideInstallBar(); }).finally(() => { installEvt = null; refreshAppCards(); }); return; }
  const m = document.createElement("div"); m.className = "sheet"; m.style.zIndex = 130;
  m.innerHTML = `<div class="in authbox"><h3 style="margin-top:0;font-size:18px">${t("instH")}</h3><p>${t("instS")}</p><p>${isIOS() ? t("instIos") : t("instMan")}</p><button class="btn ghost" style="width:100%">${t("close")}</button></div>`;
  document.body.appendChild(m); m.onclick = e => { if (e.target === m || e.target.closest("button")) m.remove(); };
}
setTimeout(showInstallBar, 2500);
window.addEventListener("appinstalled", () => { installEvt = null; hideInstallBar(); document.querySelectorAll("[data-instcard]").forEach(x => x.outerHTML = installCard()); });
const ICO_DL = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>';
const ICO_BELL = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
function installCard() {
  const done = isStandalone();
  const act = done ? `<span class="chip ok">${t("instDone")}</span>` : `<button class="btn sm" data-install>${ICO_DL}${t("instBtn")}</button>`;
  const hint = "";
  return `<div class="card act appcard" data-instcard><div class="row" style="gap:12px;align-items:center;flex-wrap:wrap"><div class="appico">${ICO_DL}</div><div style="flex:1;min-width:170px"><b>${t("instH")}</b><div class="small muted">${t("instS")}</div></div>${act}</div>${hint}</div>`;
}
const notifState = () => !("Notification" in window) || !("serviceWorker" in navigator) ? "no" : Notification.permission;
function notifCard() {
  const st = notifState();
  const act = st === "granted" ? `<span class="chip ok">${t("notOn")}</span><button class="btn ghost sm" data-ntest>${t("notTest")}</button>`
    : st === "denied" || st === "no" ? ""
    : `<button class="btn sm" data-notif>${ICO_BELL}${t("notBtn")}</button>`;
  const note = st === "denied" ? t("notOff") : st === "no" ? t("notNo") : t("notTip");
  return `<div class="card act appcard" data-notcard><div class="row" style="gap:12px;align-items:center;flex-wrap:wrap"><div class="appico">${ICO_BELL}</div><div style="flex:1;min-width:170px"><b>${t("notH")}</b><div class="small muted">${t("notS")}</div></div>${act ? `<div class="row" style="gap:8px;flex-wrap:wrap">${act}</div>` : ""}</div><p class="small muted" style="margin:8px 0 0">${note}</p></div>`;
}
const refreshAppCards = () => { document.querySelectorAll("[data-notcard]").forEach(x => x.outerHTML = notifCard()); document.querySelectorAll("[data-instcard]").forEach(x => x.outerHTML = installCard()); };
async function swMsg(msg) { try { const r = await navigator.serviceWorker.ready; r.active && r.active.postMessage(msg); } catch {} }
async function enableNotif() {
  if (notifState() === "no") return;
  const p = await Notification.requestPermission();
  if (p === "granted") {
    swMsg({ type: "gc-texts", lang: LANG, texts: { picksT: t("notPicksT"), picksB: t("notPicksB"), setT: t("notSetT"), setB: t("notSetB") } });
    swMsg({ type: "gc-seen", lastRun: (S.meta && S.meta.last_run) || "" });
    try { const r = await navigator.serviceWorker.ready; if ("periodicSync" in r) await r.periodicSync.register("gc-check", { minInterval: 4 * 3600 * 1000 }); } catch {}
  }
  refreshAppCards();
}
async function testNotif() { try { const r = await navigator.serviceWorker.ready; r.showNotification(t("notPicksT"), { body: t("notPicksB"), icon: "icons/icon-192.png", badge: "icons/badge-96.png", tag: "gc-test" }); } catch {} }
// ob vsakem odprtju: posodobi besedila v SW in preveri, ali so prišli novi podatki
if ("serviceWorker" in navigator) navigator.serviceWorker.ready.then(() => { if (notifState() === "granted") { swMsg({ type: "gc-texts", lang: LANG, texts: { picksT: t("notPicksT"), picksB: t("notPicksB"), setT: t("notSetT"), setB: t("notSetB") } }); swMsg({ type: "gc-check" }); } }).catch(() => {});
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && notifState() === "granted") swMsg({ type: "gc-check" }); });

/* ================================================================== RAXDEV ACCOUNT (Supabase kasneje) */
// Ko bo Supabase pripravljen, v index.html pred app.js dodaš:
//   window.RAXDEV_AUTH = { url: "https://xxxx.supabase.co", key: "anon-key" };
/* Prijava in račun: povsod isti gumb in meni iz skupne knjižnice RAXDEV Cloud (moje aplikacije, sinhronizacija, odjava). */
const authUser = () => { try { return window.RXCloud && RXCloud.user(); } catch { return null; } };
function authSync() {
  const u = authUser();
  document.querySelectorAll("[data-authcard] .small.muted").forEach(el => {
    const v = u ? `${t("authIn")} ${u.email || ""}` : t("authS");
    if (el.textContent !== v) el.textContent = v;
  });
}
function authMount() { if (window.RXCloud && [...document.querySelectorAll("[data-rx-login]")].some(el => !el.__rxc)) { RXCloud.mount(); authSync(); } }
if (window.RXCloud) RXCloud.onChange(authSync);
new MutationObserver(authMount).observe(document.body, { childList: true, subtree: true });
const authCard = () => `<div class="card act" data-authcard style="--i:9"><div class="row" style="gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap"><div style="flex:1;min-width:180px"><b>${t("authH")}</b><div class="small muted">${t("authS")}</div></div><div data-rx-login></div></div></div>`;

/* ================================================================== BANKROLL */
function renderBank() {
  renderBank0();
  const el = $("#tab-bank"); if (el && !el.querySelector("[data-authcard]")) el.insertAdjacentHTML("beforeend", authCard());
}
/* Denarnica → Zaključene: zložljiv meni z obdobji (samo igralčeve odigrane stave) */
let closedPer = "all";
function closedBox() {
  const all = bank.bets.filter(b => b.status !== "pending");
  const L = all.filter(b => inPeriod(b.date || "", closedPer)).slice().reverse();
  const d = L.filter(b => b.status === "won" || b.status === "lost"), w = d.filter(b => b.status === "won").length;
  const R = L.reduce((s, b) => s + (b.pl ?? 0) / (b.unitEur || 1), 0), E = L.reduce((s, b) => s + (b.pl ?? 0), 0);
  const totR = all.reduce((s, b) => s + (b.pl ?? 0) / (b.unitEur || 1), 0);
  const pers = [["today", "perToday"], ["week", "perWeek"], ["month", "perMonth"], ["year", "perYear"], ["all", "perAll"]];
  return acc("bclosed", `${t("closed")} (${all.length})`, all.length ? `<b class="${totR >= 0 ? "pos" : "neg"}">${sgn(totR, 2)}R</b>` : "",
    `<div class="perTabs" role="tablist">${pers.map(([k, l]) => `<button class="perTab${k === closedPer ? " on" : ""}" data-cper="${k}">${t(l)}</button>`).join("")}</div>
      <div class="ah-k" style="margin:12px 0">
        <div><b class="mono">${w} / ${d.length - w}</b><span>W / L</span></div>
        <div><b class="mono">${d.length ? pct(w / d.length, 0) : "—"}</b><span>${t("kHitW")}</span></div>
        <div><b class="mono ${R >= 0 ? "pos" : "neg"}">${sgn(R, 2)} R</b><span>R</span></div>
        <div><b class="mono ${E >= 0 ? "pos" : "neg"}">${eur(E)}</b><span>€</span></div></div>
      <div class="ahg-l">${L.length ? L.map(betRow).join("") : `<p class="muted small">${all.length ? t("noPer") : t("noClosed")}</p>`}</div>`);
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-cper]"); if (!b) return;
  closedPer = b.dataset.cper; renderBank();
});
/* Denarnica → graf na vrhu: rezultat igralčevih odigranih stav (po njegovih kvotah in vložkih) */
let walletUnit = "R", walletPer = "all", walletData = null, walletRO = null;
document.addEventListener("click", e => {
  const b = e.target.closest("[data-wunit],[data-wper]"); if (!b) return;
  if (b.dataset.wunit) walletUnit = b.dataset.wunit; else walletPer = b.dataset.wper;
  renderBank();
});
const wDay = d => d ? `${+d.slice(8, 10)}. ${+d.slice(5, 7)}.` : "";
function chartBox() {
  walletData = null;
  const all = bank.bets.filter(b => b.status === "won" || b.status === "lost")
    .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
  const head = `<div class="wc-head"><h3>${t("chartH")}</h3>
    <div class="wc-seg">${["R", "€"].map(u => `<button type="button" class="${u === walletUnit ? "on" : ""}" data-wunit="${u}" aria-pressed="${u === walletUnit}">${u}</button>`).join("")}</div></div>`;
  if (!all.length) return `<div class="card wc">${head}<p class="muted small">${t("chartNone")}</p></div>`;
  const R = walletUnit === "R";
  const val = b => R ? b.pl / b.unitEur : b.pl;
  const L = all.filter(b => inPeriod(b.date || "", walletPer));
  const pers = `<div class="wc-per">${[["week", "perWeek"], ["month", "perMonth"], ["year", "perYear"], ["all", "perAll"]].map(([k, l]) => `<button type="button" class="${k === walletPer ? "on" : ""}" data-wper="${k}">${t(l)}</button>`).join("")}</div>`;
  if (!L.length) return `<div class="card wc">${head}${pers}<p class="muted small">${t("cNoPer")}</p></div>`;
  const base = R ? 0 : bank.startEur + all.slice(0, all.indexOf(L[0])).reduce((s, b) => s + b.pl, 0);
  const vals = L.reduce((a, b) => (a.push(a.at(-1) + val(b)), a), [base]);
  let peak = base, dd = 0; for (const v of vals) { peak = Math.max(peak, v); dd = Math.max(dd, peak - v); }
  const now = vals.at(-1), diff = now - base, won = L.filter(b => b.status === "won").length;
  const stake = L.reduce((s, b) => s + (b.stakeEur || b.unitEur), 0), roi = L.reduce((s, b) => s + b.pl, 0) / stake;
  let k = 0; const last = L.at(-1).status; while (k < L.length && L[L.length - 1 - k].status === last) k++;
  const money = v => R ? sgn(v, 2) + " R" : eur(v), delta = v => R ? sgn(v, 2) + " R" : (v > 0 ? "+" : "") + eur(v);
  walletData = { L, vals, base, R, money, delta, val };
  const stat = (v, l, cls = "") => `<div><b class="mono ${cls}">${v}</b><span>${l}</span></div>`;
  return `<div class="card wc">${head}
    <div class="wc-hero"><b class="mono ${R ? (now >= 0 ? "pos" : "neg") : ""}">${money(now)}</b>
      <span class="wc-delta mono ${diff >= 0 ? "pos" : "neg"}">${diff >= 0 ? "▲" : "▼"} ${delta(diff)}</span></div>
    <p class="muted small wc-sub">${t("chartSub")}</p>${pers}
    <div class="wc-plot" id="wcPlot"></div>
    <p class="wc-hint">${t("cTip")}</p>
    <div class="wc-stats">
      ${stat(L.length, t("cBets"))}${stat(pct(won / L.length, 0), t("cHit"))}${stat(sgn(roi * 100, 1) + " %", "ROI", roi >= 0 ? "pos" : "neg")}
      ${stat(fx(L.reduce((s, b) => s + b.odds, 0) / L.length, 2), t("cAvg"))}${stat(R ? fx(dd, 2) + " R" : eur(dd), t("chartDD"))}${stat(k + (last === "won" ? " W" : " L"), t("cStreak"), last === "won" ? "pos" : "neg")}
    </div></div>`;
}
/* Riše v dejanski širini okvirja, da so napise enako veliki na telefonu in računalniku. */
function drawWallet(box) {
  const d = walletData, W = Math.round(box.clientWidth); if (!d || !W) return;
  const { L, vals, base, R, money, delta, val } = d;
  const H = W < 520 ? 250 : 320, barH = 40, left = R ? 40 : 58, right = 10, top = 14, bottom = H - barH - 34;
  let lo = Math.min(base, ...vals), hi = Math.max(base, ...vals); const span = (hi - lo) || 1; lo -= span * .1; hi += span * .1;
  const n = vals.length - 1, X = i => left + i / n * (W - left - right), Y = v => top + (hi - v) / (hi - lo) * (bottom - top);
  const raw = (hi - lo) / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].find(m => m * mag >= raw) * mag;
  let grid = ""; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
    const lbl = R ? (v > 1e-9 ? "+" : "") + +v.toFixed(2) + "R" : Math.round(v * 100) / 100 + " €";
    grid += `<line class="gridln" x1="${left}" x2="${W - right}" y1="${Y(v)}" y2="${Y(v)}"/><text class="axt" x="${left - 6}" y="${Y(v) + 3.5}" text-anchor="end">${lbl}</text>`;
  }
  const line = vals.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join(" ");
  const area = `${line} L${X(n)} ${Y(base)} L${X(0)} ${Y(base)} Z`;
  const by = Y(base), mid = H - 22 - barH / 2, maxAbs = Math.max(...L.map(b => Math.abs(val(b)))) || 1, bw = Math.max(1.5, Math.min(14, (W - left - right) / n * .55));
  const bars = L.map((b, i) => { const h = Math.abs(val(b)) / maxAbs * barH / 2; return `<rect x="${Math.min(W - right - bw, X(i + 1) - bw / 2)}" y="${b.pl >= 0 ? mid - h : mid}" width="${bw}" height="${h}" rx="1.5" class="${b.pl >= 0 ? "wpos" : "wneg"}"/>`; }).join("");
  const dots = n <= 40 ? L.map((b, i) => `<circle cx="${X(i + 1)}" cy="${Y(vals[i + 1])}" r="3.2" class="wdot ${b.pl >= 0 ? "wpos" : "wneg"}"/>`).join("") : "";
  const ticks = [...new Set([0, Math.floor((n - 1) / 2), n - 1])].map((i, j, a) => `<text class="axt" x="${X(i + 1)}" y="${H - 4}" text-anchor="${j === a.length - 1 ? "end" : j ? "middle" : "start"}">${wDay(L[i].date)}</text>`).join("");
  box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t("chartH")}">
      <defs><clipPath id="wcUp"><rect x="0" y="0" width="${W}" height="${by}"/></clipPath><clipPath id="wcDn"><rect x="0" y="${by}" width="${W}" height="${H}"/></clipPath></defs>
      ${grid}
      <path d="${area}" clip-path="url(#wcUp)" class="wpos" opacity=".16"/><path d="${area}" clip-path="url(#wcDn)" class="wneg" opacity=".16"/>
      <line class="wbase" x1="${left}" x2="${W - right}" y1="${by}" y2="${by}"/>
      <path d="${line}" class="wline wpos-s" clip-path="url(#wcUp)"/><path d="${line}" class="wline wneg-s" clip-path="url(#wcDn)"/>
      ${dots}<circle cx="${X(n)}" cy="${Y(vals[n])}" r="5.5" class="wend ${vals[n] >= base ? "wpos" : "wneg"}"/>
      <line class="gridln" x1="${left}" x2="${W - right}" y1="${mid}" y2="${mid}"/>${bars}${ticks}
      <g class="wcur" style="display:none"><line y1="${top}" y2="${H - 22}"/><circle r="6"/></g></svg><div class="wc-tip" hidden></div>`;
  const svg = box.firstElementChild, cur = svg.querySelector(".wcur"), tip = box.querySelector(".wc-tip");
  const show = e => {
    const r = svg.getBoundingClientRect(), i = Math.max(1, Math.min(n, Math.round((e.clientX - r.left - left) / (W - left - right) * n))), b = L[i - 1];
    cur.style.display = ""; cur.querySelector("line").setAttribute("x1", X(i)); cur.querySelector("line").setAttribute("x2", X(i));
    cur.querySelector("circle").setAttribute("cx", X(i)); cur.querySelector("circle").setAttribute("cy", Y(vals[i]));
    tip.hidden = false;
    tip.innerHTML = `<small>${wDay(b.date)} · @${fx(b.odds, 2)}</small>${b.team ? `<b>${esc(b.team)}</b>` : ""}<span class="${b.pl >= 0 ? "pos" : "neg"}">${b.pl >= 0 ? "✓" : "✗"} ${delta(val(b))}</span><em>= ${money(vals[i])}</em>`;
    tip.style.left = `${Math.max(0, Math.min(W - tip.offsetWidth, X(i) - tip.offsetWidth / 2))}px`;
    tip.style.top = `${Y(vals[i]) > H / 2 - 30 ? 0 : bottom - tip.offsetHeight}px`;
  };
  const hide = () => { cur.style.display = "none"; tip.hidden = true; };
  svg.addEventListener("pointermove", show); svg.addEventListener("pointerdown", show);
  svg.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") hide(); });
}
function mountWallet() {
  walletRO?.disconnect();
  const box = $("#wcPlot"); if (!box) return;
  let w = 0;
  walletRO = new ResizeObserver(() => { if (box.clientWidth && box.clientWidth !== w) { w = box.clientWidth; drawWallet(box); } });
  walletRO.observe(box);
}
function renderBank0() {
  const el = $("#tab-bank");
  if (!bank) {
    el.innerHTML = `${demoStrip()}<h2>${t("bankH")}</h2><p class="sub">${t("bankS0")}</p>${helpBox("bank")}<div class="card act">${ch("wallet", t("s1t"))}
      <p>${t("bankIntro")}</p>
      <div class="row" style="gap:8px;flex-wrap:wrap;justify-content:flex-start;margin:12px 0">${[100, 250, 500, 1000].map(v => `<button class="btn ghost sm" data-preset="${v}">${eur(v)}</button>`).join("")}</div>
      <div class="inline"><input id="startEur" inputmode="decimal" placeholder="${t("eg")}"><button class="btn" id="startBtn">${t("startBtn")}</button></div>
      <p class="small muted">${t("localOnly")}</p></div>`;
    el.querySelectorAll("[data-preset]").forEach(x => x.onclick = () => { $("#startEur").value = x.dataset.preset; });
    $("#startBtn").onclick = () => {
      const v = parseFloat($("#startEur").value.replace(",", "."));
      if (!(v > 0)) { $("#startEur").style.borderColor = "var(--bad)"; $("#startEur").value = ""; $("#startEur").placeholder = t("badAmt"); return; }
      bank = { v: 1, startEur: v, created: new Date().toISOString(), months: {}, bets: [] };
      ensureMonth(); saveBank(bank); renderAll();
    };
    return;
  }
  ensureMonth();
  const bal = balance(), mk = monthKey(), mo = bank.months[mk];
  const settled = bank.bets.filter(b => b.status === "won" || b.status === "lost");
  const totR = bank.bets.reduce((s, b) => s + (b.pl != null ? b.pl / b.unitEur : 0), 0);
  const monR = bank.bets.filter(b => b.settledMonth === mk).reduce((s, b) => s + (b.pl ?? 0) / b.unitEur, 0);
  const monEur = bank.bets.filter(b => b.settledMonth === mk).reduce((s, b) => s + (b.pl ?? 0), 0);
  const wins = settled.filter(b => b.status === "won").length;
  const clv = bank.bets.filter(b => b.closing > 1).map(b => b.odds / b.closing - 1);
  const avgClv = clv.length ? clv.reduce((a, b) => a + b, 0) / clv.length : null;
  const pending = bank.bets.filter(b => b.status === "pending");
  const recent = bank.bets.filter(b => b.status !== "pending").slice(-30).reverse();
  el.innerHTML = `${demoStrip()}<h2>${t("bankH")}</h2><p class="sub">${t("bankS")}</p>${chartBox()}${helpBox("bank")}${reportBox()}
   ${myCard()}
   <div class="card act"><div class="bankHero"><div><div class="lbl">${t("balance")}</div><div class="bigN num">${eur(bal)}</div>
     <div class="pills"><span class="chip">${fx(bal / baseUnit(), 1)}R</span><span class="chip ok">1R = ${eur(mo.unitEur)}</span></div></div>
     <div class="ring gold cdRing"><div><b class="cd">—</b><span>${t("toRebal")}</span></div></div></div>
    <div class="grid3">
     <div class="kpi"><b class="${totR >= 0 ? "pos" : "neg"}">${sgn(totR, 1)}R</b><span>${t("totalR")}</span></div>
     <div class="kpi"><b class="${monR >= 0 ? "pos" : "neg"}">${sgn(monR, 1)}R</b><span>${t("thisMonth")} · ${eur(monEur)}</span></div>
     <div class="kpi"><b>${settled.length ? pct(wins / settled.length, 0) : "—"}</b><span>${t("hits", settled.length)}</span></div>
     <div class="kpi"><b>${eur(mo.unitEur)}</b><span>${t("unitIn", mk)}</span></div>
     <div class="kpi"><b>${eur(bal)}</b><span>${t("total2")}</span></div>
     <div class="kpi"><b class="${bal - bank.startEur >= 0 ? "pos" : "neg"}">${bal - bank.startEur >= 0 ? "+" : ""}${eur(bal - bank.startEur)}</b><span>${t("profitTot")}</span></div>
    </div></div>
   ${acc("bopen", t("open", pending.length), "", `<div class="card list">${pending.length ? pending.map(betRow).join("") : `<p class="muted small">${t("noOpen")}</p>`}</div>`)}
   ${closedBox()}
   ${acc("bmonths", t("months"), "", `<div class="card"><table><tr><th>${t("month")}</th><th>${t("startCol")}</th><th>1R</th><th>R</th></tr>
     ${Object.entries(bank.months).sort().reverse().map(([k, m]) => {
       const r = bank.bets.filter(b => b.settledMonth === k).reduce((s, b) => s + (b.pl ?? 0) / b.unitEur, 0);
       return `<tr><td>${k}</td><td>${eur(m.startEur)}</td><td>${eur(m.unitEur)}</td><td class="${r >= 0 ? "pos" : "neg"}">${sgn(r, 1)}</td></tr>`; }).join("")}
   </table></div>`)}
   <div class="card"><div class="row" style="justify-content:flex-start;flex-wrap:wrap"><button class="btn ghost sm" id="exp">${t("exp")}</button>
     <label class="btn ghost sm" style="cursor:pointer">${t("imp")}<input type="file" id="imp" accept="application/json" hidden></label>
     <button class="btn ghost sm" id="rst">${t("rst")}</button></div></div>`;
  el.querySelectorAll("[data-bet]").forEach(row => {
    const b = bank.bets.find(x => x.id === row.dataset.bet);
    row.querySelectorAll("[data-st]").forEach(btn => btn.onclick = () => { settleBet(b, btn.dataset.st); renderAll(); });
    const ci = $("input", row);
    if (ci) ci.onchange = () => { b.closing = parseOdds(ci.value) || null; saveBank(bank); renderAll(); };
  });
  $("#exp").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(bank, null, 1)], { type: "application/json" }));
    a.download = `goalcompound-bankroll-${localDate()}.json`; a.click();
  };
  $("#imp").onchange = async e => {
    try { const b = JSON.parse(await e.target.files[0].text()); if (!b.bets || !b.months) throw 0; bank = b; saveBank(bank); renderAll(); }
    catch { e.target.parentElement.textContent = t("badFile"); }
  };
  $("#rst").onclick = e => {
    const b = e.currentTarget;
    if (b.dataset.sure) { try { localStorage.setItem("gc.seed.reset", new Date().toISOString()); localStorage.removeItem(LS_KEY); } catch {} bank = null; renderAll(); }
    else { b.dataset.sure = 1; b.textContent = t("sure"); }
  };
  mountWallet();
  tickCountdown();
}
function betRow(b) {
  const r = b.pl != null ? b.pl / b.unitEur : null;
  if (b.status === "pending") {
    const right = `<span style="display:flex;gap:6px;flex-shrink:0"><button class="btn sm" data-st="won">✓</button><button class="btn ghost sm" data-st="lost">✗</button><button class="btn ghost sm" data-st="void">0</button></span>`;
    return `<div class="item" data-bet="${esc(b.id)}"><div class="row"><div><b>${esc(b.label)}</b><div class="small muted">${esc(noUD(b.sel))} · <span class="mono">${ox(b.odds)}</span> · ${eur(b.stakeEur)} · ${esc(b.date)}</div></div>${right}</div></div>`;
  }
  // zaključena stava: kot vrstica v Rezultatih (grb, kvota, score, izid, R) – klik odpre podrobnosti
  const h = b.pickId ? S.history.find(x => x.id === b.pickId) : null;
  const team = h?.team || String(b.sel || "").split(" · ")[0] || b.label;
  const won = b.status === "won", lost = b.status === "lost";
  const fs = h?.score ? ` · <b class="${won ? "pos" : lost ? "neg" : "gold"}">${esc(h.score)}</b>` : "";
  const scv = h ? gcScore(h, b.odds) : null;
  const sc = scv ? ` <b class="scTag sc-${scCls(scv.s)}">${scv.s}</b>` : "";
  const bk = b.book ? ` <i class="srcT">${esc(b.book)}</i>` : "";
  const sel = h ? `${esc(h.team)} ${ovTxt(h.market)}` : esc(noUD(b.sel));
  const e = h?.p ? h.p * b.odds - 1 : null, req = h ? Math.max(MIN_ODDS, h.min_odds || 0) : null;
  const det = `<div class="rcDet">
    <div><span>${t("myOdds")}</span><b class="mono">${ox(b.odds)}${b.book ? ` <i class="muted">${esc(b.book)}</i>` : ""}</b></div>
    <div><span>${t("detEdge")}</span><b class="mono ${e == null ? "" : e >= 0 ? "pos" : "neg"}">${e == null ? "—" : sgn(e * 100, 1) + " %"}</b></div>
    <div><span>${t("stakeL")}</span><b class="mono">${eur(b.stakeEur)} · 1R</b></div>
    <div><span>${t("resultL")}</span><b class="mono ${b.pl >= 0 ? "pos" : "neg"}">${b.pl >= 0 ? "+" : ""}${eur(b.pl ?? 0)}</b></div>
    ${h ? `<div><span>${t("fair")}</span><b class="mono">${ox(h.fair_odds)}</b></div>
    <div><span>${t("detReq")}</span><b class="mono">${ox(req)}</b></div>
    <div><span>${t("prob")}</span><b class="mono">${h.p ? Math.round(h.p * 100) + " %" : "—"}</b></div>
    <div><span>Score</span><b class="mono sc-${scCls(scv.s)}">${scv.s} · ${scLbl(scv.s)}</b></div>
    <div><span>${t("modelL")}</span><b class="${isPlayedH(h) ? "pos" : ""}" style="${isPlayedH(h) ? "" : "color:var(--trk)"}">${isPlayedH(h) ? t("bPL") : t("trkShort")}</b></div>
    <div><span>${t("finalL")}</span><b class="mono ${won ? "pos" : lost ? "neg" : ""}">${esc(h.score || "—")}</b></div>` : ""}
  </div>`;
  return `<details class="ah${won ? " g-pl" : lost ? " g-ls" : ""}" data-bet="${esc(b.id)}"><summary>${av(team, "sm")}
    <div class="ah-b"><b>${esc(b.label)}</b><small class="mono">${esc(h?.kickoff ? new Date(h.kickoff).toLocaleString(LOC(), { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) : new Date(b.date).toLocaleDateString(LOC(), { day: "numeric", month: "numeric" }))} · ${sel} · <span class="gold">@${ox(b.odds)}</span>${sc}${bk}${fs}</small></div>
    <div class="ah-r"><b class="mono ${r > 0 ? "pos" : r < 0 ? "neg" : "muted"}">${b.status === "void" ? "void" : sgn(r, 2) + "R"}</b>
    <span class="ah-tag ${won ? "g-pl" : lost ? "lost" : "g-tr"}">${won ? "✓ " + t("wonL") : lost ? "✗ " + t("lostL") : "VOID"}</span></div><span class="ah-x" aria-hidden="true"></span></summary>${det}</details>`;
}

/* ================================================================== REZULTATI */
/* Rezultati: zložljivi oddelki (stanje se zapomni) */
const HACC = new Set((() => { try { return JSON.parse(localStorage.getItem("gc.hacc")) || []; } catch { return []; } })());
const saveHacc = () => { try { localStorage.setItem("gc.hacc", JSON.stringify([...HACC])); } catch {} };
const acc = (k, title, meta, inner) => `<details class="acc" data-acc="${k}"${HACC.has(k) ? " open" : ""}><summary><span class="acc-t">${title}</span>${meta ? `<span class="acc-m mono">${meta}</span>` : ""}<span class="acc-x" aria-hidden="true"></span></summary><div class="acc-b">${inner}</div></details>`;
document.addEventListener("toggle", e => {
  const d = e.target; if (!d.matches?.("details.acc")) return;
  d.open ? HACC.add(d.dataset.acc) : HACC.delete(d.dataset.acc); saveHacc();
  document.querySelectorAll(`[data-accgo="${d.dataset.acc}"]`).forEach(b => b.classList.toggle("on", d.open));
}, true);
function openAcc(k, only = true) {
  document.querySelectorAll("details.acc").forEach(d => { if (d.dataset.acc === k) d.open = true; else if (only) d.open = false; });
  const d = document.querySelector(`details.acc[data-acc="${k}"]`);
  if (d) setTimeout(() => window.scrollTo({ top: d.getBoundingClientRect().top + scrollY - 90, behavior: "smooth" }), 30);
}
document.addEventListener("click", e => { const b = e.target.closest("[data-accgo]"); if (b) openAcc(b.dataset.accgo); });
function renderHist() {
  const el = $("#tab-hist"), H = S.history.slice();
  const done = H.filter(h => h.result === "won" || h.result === "lost");
  const stat = arr => {
    const w = arr.filter(h => h.result === "won").length, R = arr.reduce((s, h) => s + (h.r || 0), 0);
    return { n: arr.length, w, R, hit: arr.length ? w / arr.length : null, roi: arr.length ? R / arr.length : null,
      odds: arr.length ? arr.reduce((s, h) => s + h.ref_odds, 0) / arr.length : null };
  };
  const all = stat(done), doneC = done.filter(h => h.status === "confirmed"), conf = stat(doneC);
  const byM = {}; for (const h of doneC) (byM[h.date.slice(0, 7)] ||= []).push(h);
  const byMk = { TO15: stat(doneC.filter(h => h.market === "TO15")), UD05: stat(doneC.filter(h => h.market === "UD05")) };
  const roi = s => (s.roi == null ? "—" : sgn(s.roi * 100, 1) + "%");
  const byId = new Map(S.history.map(h => [h.id, h]));
  const sh = shadow.map(x => ({ x, h: byId.get(x.pickId) })).filter(o => o.h);
  const shDone = sh.filter(o => o.h.result === "won" || o.h.result === "lost");
  const shR = o => (o.h.result === "won" ? o.x.odds - 1 : -1);
  const shSum = shDone.reduce((a, o) => a + shR(o), 0), shW = shDone.filter(o => o.h.result === "won").length;
  const reqOf = o => o.h.min_odds ?? o.x.minOdds ?? 0;           // zahtevana kvota po trenutnih pravilih
  const meets = o => o.x.odds >= Math.max(MIN_ODDS, reqOf(o)) - 1e-9;   // ustreza = bi bila igrana
  const shBelow = shDone.filter(o => !meets(o)), shPlay = shDone.filter(meets);
  const shBelowR = shBelow.reduce((a, o) => a + shR(o), 0), shPlayR = shPlay.reduce((a, o) => a + shR(o), 0);
  const shadowCard = shadow.length ? `<h3 class="sec">${t("shadowH")}</h3><div class="card"><p class="small muted" style="margin-top:0">${t("shadowS")}</p>
    <div class="grid3"><div class="kpi"><b>${shDone.length}</b><span>${t("settled")}</span></div>
     <div class="kpi"><b>${shDone.length ? pct(shW / shDone.length, 0) : "—"}</b><span>${t("hit")}</span></div>
     <div class="kpi"><b class="${shSum >= 0 ? "pos" : "neg"}">${sgn(shSum, 1)}R</b><span>${t("totalR")}</span></div>
     <div class="kpi"><b>${shDone.length ? sgn((shSum / shDone.length) * 100, 1) + "%" : "—"}</b><span>ROI</span></div>
     <div class="kpi"><b>${shPlay.length}</b><span>${t("shadowMeet")}</span></div>
     <div class="kpi"><b class="${shPlayR >= 0 ? "pos" : "neg"}">${sgn(shPlayR, 1)}R</b><span>${t("shadowMeetR")}</span></div>
     <div class="kpi"><b>${shBelow.length}</b><span>${t("shadowBelow")}</span></div>
     <div class="kpi"><b class="${shBelowR >= 0 ? "pos" : "neg"}">${sgn(shBelowR, 1)}R</b><span>${t("shadowBelowR")}</span></div></div>
    <div class="list" style="margin-top:10px">${sh.slice().sort((a, b) => String(b.h.kickoff || b.h.date).localeCompare(String(a.h.kickoff || a.h.date))).slice(0, 40).map(o => `<div class="item"><div class="row"><div><b>${esc(o.x.label)}</b>
      <div class="small muted">${esc(noUD(o.x.sel))} · <span class="mono">@${ox(o.x.odds)}</span> · ${t("shadowReq")} ${ox(reqOf(o))}${meets(o) ? " · " + t("wouldPlay") : ""}${o.h.score ? " · " + esc(o.h.score) : ""}</div></div>
      ${o.h.result === "won" || o.h.result === "lost" ? `<b class="mono ${shR(o) >= 0 ? "pos" : "neg"}">${sgn(shR(o), 2)}R</b>` : `<span class="chip">${t("openTag")}</span>`}</div></div>`).join("")}</div></div>` : "";
  el.innerHTML = `${demoStrip()}<h2>${t("histH")}</h2><p class="sub">${t("histS")}</p>${helpBox("hist")}
   <div class="card act"><div class="big-result"><div><div class="lbl">${t("totalModel")}</div><b class="bigN num ${conf.R >= 0 ? "pos" : "neg"}">${sgn(conf.R, 1)}R</b></div><span class="chip">${conf.n} ${t("bets")}</span></div>
   ${spark(doneC.reduce((acc, h) => (acc.push((acc.at(-1) || 0) + (h.r || 0)), acc), [0]), 120, true)}
   <div class="grid3">
    <div class="kpi"><b>${conf.n}</b><span>${t("confN")}</span></div><div class="kpi"><b>${pct(conf.hit, 0)}</b><span>${t("hit")}</span></div>
    <div class="kpi"><b>${roi(conf)}</b><span>ROI</span></div><div class="kpi"><b>${ox(conf.odds)}</b><span>${t("avgOdds")}</span></div>
    <div class="kpi"><b>${conf.odds ? pct(1 / conf.odds, 0) : "—"}</b><span>${t("be")}</span></div><div class="kpi"><b>${all.n}</b><span>${t("settled")}</span></div>
   </div></div>
   ${calBox("hist")}
   <div class="accNav">${[["auto", t("autoS")], ["bands", t("bandsH")], ["score", t("scBandsH")], ["split", t("mktMonth")]].filter(Boolean).map(([k, l]) => `<button type="button" class="accChip${HACC.has(k) ? " on" : ""}" data-accgo="${k}">${l}</button>`).join("")}</div>
   ${acc("auto", t("autoH"), `${S.history.length} · ${t("gPl")} ${S.history.filter(isPlayedH).length}`, `<div class="card autoH" id="recentBox">${recentBox()}</div>`)}
   ${acc("bands", t("bandsH"), `${done.length} ${t("settled").toLowerCase()}`, bandsCard().replace(/^<h3 class="sec">[\s\S]*?<\/h3>/, ""))}
   ${acc("score", t("scBandsH"), "", scoreBandsCard())}
   ${acc("split", t("mktMonth"), "", `<div class="split">
   <div><h3 class="sec">${t("byMarket")}</h3><div class="card"><table><tr><th>${t("mkt")}</th><th>N</th><th>${t("hitsCol")}</th><th>R</th><th>ROI</th></tr>
    ${Object.entries(byMk).map(([k, s]) => `<tr><td>${mkName(k)}</td><td>${s.n}</td><td>${pct(s.hit, 0)}</td><td class="${s.R >= 0 ? "pos" : "neg"}">${sgn(s.R, 1)}</td><td>${roi(s)}</td></tr>`).join("")}
   </table></div></div>
   <div><h3 class="sec">${t("byMonth")}</h3><div class="card"><table><tr><th>${t("month")}</th><th>N</th><th>${t("hitsCol")}</th><th>R</th></tr>
    ${Object.entries(byM).sort().reverse().map(([m, a]) => { const s = stat(a); return `<tr><td>${m}</td><td>${s.n}</td><td>${pct(s.hit, 0)}</td><td class="${s.R >= 0 ? "pos" : "neg"}">${sgn(s.R, 1)}</td></tr>`; }).join("")}
   </table></div></div></div>`)}`;
}

/* ================================================================== ZADNJI PREDLOGI: obdobja + statistika */
let recentPer = "all", recentLim = 40, recentGrp = "all";
const recentDet = h => {
  const k = refOdds(h), req = Math.max(MIN_ODDS, h.min_odds || 0), e = h.p ? h.p * k - 1 : null;
  return `<div class="rcDet"><div><span>${t("detSettle")}</span><b class="mono">${ox(k)} <i class="muted">${esc(refSrc(h))}</i></b></div><div><span>${t("detEdge")}</span><b class="mono ${e >= 0 ? "pos" : "neg"}">${e == null ? "—" : sgn(e * 100, 1) + " %"}</b></div><div><span>${t("fair")}</span><b class="mono">${ox(h.fair_odds)}</b></div><div><span>${t("detReq")}</span><b class="mono">${ox(req)}</b></div><div><span>${t("prob")}</span><b class="mono">${h.p ? Math.round(h.p * 100) + " %" : "—"}</b></div><div><span>Score</span><b class="mono sc-${scCls(gcScore(h, k).s)}">${gcScore(h, k).s} · ${scLbl(gcScore(h, k).s)}</b></div><div><span>${t("detWhy")}</span><b class="${isPlayedH(h) ? "pos" : ""}" style="${isPlayedH(h) ? "" : "color:var(--trk)"}">${isPlayedH(h) ? t("whyPl") : h.odds ? t("whyLow") : t("whyNone")}</b></div></div>`;
};
const refOdds = h => +(h.odds || h.ref_odds || h.fair_odds || h.min_odds);
const refSrc = h => h.odds ? (h.book || t("srcBest")) : t("srcFair");   // najvišja ponujena (stavnica) ali poštena
const hR = h => h.result === "void" ? 0 : isPlayedH(h) ? (h.r ?? null) : modelRof(h);
const recentItem = h => {
  const pl = isPlayedH(h), done = h.result === "won" || h.result === "lost" || h.result === "void", r = done ? hR(h) : null;
  const when = h.kickoff ? new Date(h.kickoff).toLocaleString(LOC(), { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) : h.date;
  const sc = h.score ? `<b class="${h.result === "won" ? "pos" : h.result === "lost" ? "neg" : "gold"}">${esc(h.score)}</b>` : "";
  const scv = gcScore(h, refOdds(h));
  return `<details class="ah ${pl ? "g-pl" : "g-tr"}" data-hid="${esc(h.id)}"><summary>${av(h.team, "sm")}
    <div class="ah-b"><b>${esc(h.home)} – ${esc(h.away)}</b><small class="mono ah-l1">${esc(when)} · ${esc(h.team)} ${ovTxt(h.market)}</small><small class="mono ah-l2"><b class="scTag sc-${scCls(scv.s)}">${scv.s}</b><span class="gold">@${ox(refOdds(h))}</span>${sc}</small></div>
    <div class="ah-r"><b class="mono ${r > 0 ? "pos" : r < 0 ? "neg" : "muted"}">${!done ? t("openTag") : h.result === "void" ? "void" : r != null ? sgn(r, 2) + "R" : h.result === "won" ? "✓" : "✗"}</b>
    <span class="ah-tag ${pl ? "g-pl" : "g-tr"}">${pl ? "● " + t("bPL") : t("bTR")}</span></div><span class="ah-x" aria-hidden="true"></span></summary>${recentDet(h)}</details>`;
};
function inPeriod(dateStr, per) {
  if (per === "all") return true;
  const today = localDate(), d = dateStr;
  if (per === "today") return d === today;
  if (per === "month") return d.slice(0, 7) === today.slice(0, 7);
  if (per === "year") return d.slice(0, 4) === today.slice(0, 4);
  const n = new Date(), mon = new Date(n.getFullYear(), n.getMonth(), n.getDate() - ((n.getDay() + 6) % 7));
  return d >= localDate(mon) && d <= today;
}
function recentBox() {
  const pers = ["today", "week", "month", "year", "all"], key = { today: "perToday", week: "perWeek", month: "perMonth", year: "perYear", all: "perAll" };
  const L = S.history.filter(h => inPeriod(h.date, recentPer));
  const P = L.filter(isPlayedH), Tr = L.filter(h => !isPlayedH(h));
  const fin = a => a.filter(h => h.result === "won" || h.result === "lost");
  const pD = fin(P), pW = pD.filter(h => h.result === "won").length;
  const rPl = pD.reduce((a, h) => a + (h.r || 0), 0), rTr = fin(Tr).reduce((a, h) => a + (modelRof(h) ?? 0), 0);
  const sortD = a => a.slice().sort((x, y) => String(y.kickoff || y.date).localeCompare(String(x.kickoff || x.date)));
  const grp = (cls, title, arr) => {
    if (!arr.length) return "";
    const d = fin(arr), w = d.filter(h => h.result === "won").length, R = d.reduce((a, h) => a + (hR(h) ?? 0), 0);
    const shown = sortD(arr).slice(0, recentLim);
    return `<section class="ahg ${cls}"><div class="ahg-h"><h4><i></i>${title} (${arr.length})</h4><span class="mono">${w} / ${d.length - w} · <b class="${R >= 0 ? "pos" : "neg"}">${sgn(R, 2)}R</b></span></div>
      <div class="ahg-l">${shown.map(recentItem).join("")}</div>${arr.length > recentLim ? `<button class="btn ghost sm" data-more style="margin-top:10px">${t("more", arr.length - recentLim)}</button>` : ""}</section>`;
  };
  const seg = [["all", t("gAll"), L.length], ["played", t("gPl"), P.length], ["tracked", t("gTr"), Tr.length]];
  return `<div class="ah-top"><h3>${t("autoH")}</h3><div class="perTabs" role="tablist">${pers.map(p => `<button class="perTab${p === recentPer ? " on" : ""}" data-per="${p}" role="tab" aria-selected="${p === recentPer}">${t(key[p])}</button>`).join("")}</div></div>
    <div class="ah-bar"><div class="seg">${seg.map(([k, l, n]) => `<button class="${k === recentGrp ? "on" : ""}" data-grp="${k}">${l} (${n})</button>`).join("")}</div><span class="small muted">${t("autoHint")}</span></div>
    <p class="small muted autoNote">${t("autoNote")}</p>
    ${(() => {
      const tile = (v, l, cls = "") => `<div><b class="mono ${cls}">${v}</b><span>${l}</span></div>`;
      if (recentGrp === "all") return `<div class="ah-k">${tile(`${pW} / ${pD.length - pW}`, t("kWL"))}${tile(pD.length ? pct(pW / pD.length, 0) : "0 %", t("kHit"))}${tile(sgn(rPl, 2) + " R", t("kRpl"), rPl >= 0 ? "pos" : "neg")}${tile(sgn(rTr, 2) + " R", t("kRtr"), rTr >= 0 ? "pos" : "neg")}</div>`;
      const pl = recentGrp === "played", arr = pl ? P : Tr, d = fin(arr), w = d.filter(h => h.result === "won").length;
      const R = d.reduce((a, h) => a + (hR(h) ?? 0), 0), avgO = d.length ? d.reduce((a, h) => a + refOdds(h), 0) / d.length : null;
      const sfx = pl ? t("kSfxPl") : t("kSfxTr");
      return `<div class="ah-k ${pl ? "k-pl" : "k-tr"}">${tile(`${w} / ${d.length - w}`, `W / L (${sfx})`)}${tile(d.length ? pct(w / d.length, 0) : "0 %", `${t("kHitW")} (${sfx})`)}${tile(sgn(R, 2) + " R", pl ? t("kRpl") : t("kRtr"), R >= 0 ? "pos" : "neg")}${tile(d.length ? sgn(R / d.length * 100, 1) + " %" : "—", `ROI · ${t("avgOdds")} ${avgO ? ox(avgO) : "—"}`, R >= 0 ? "pos" : "neg")}</div>`;
    })()}
    ${L.length ? (recentGrp !== "tracked" ? grp("g-pl", t("gPl"), P) : "") + (recentGrp !== "played" ? grp("g-tr", t("gTr"), Tr) : "") : `<p class="muted small">${t("noPer")}</p>`}`;
}
document.addEventListener("click", e => {
  const g = e.target.closest("[data-grp]"); if (!g) return;
  recentGrp = g.dataset.grp; recentLim = 40;
  const box = document.getElementById("recentBox"); if (box) box.innerHTML = recentBox();
});
document.addEventListener("click", e => {
  const pt = e.target.closest("[data-per]"), mo = e.target.closest("[data-more]");
  if (!pt && !mo) return;
  if (pt) { recentPer = pt.dataset.per; recentLim = 40; } else recentLim += 40;
  const box = document.getElementById("recentBox"); if (box) box.innerHTML = recentBox();
});

/* ================================================================== OZADJE: vgravirane sveče */
function drawCandles() {
  const g = $("#candles"); if (!g) return;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let y = 860, out = "";
  for (let i = 0; i < 46; i++) {
    const x = 20 + i * 34, trend = -9 - i * .35, o = y, c = y + trend + (rnd() - .45) * 46;
    const hi = Math.min(o, c) - rnd() * 26, lo = Math.max(o, c) + rnd() * 26, up = c < o;
    out += `<line x1="${x + 7}" x2="${x + 7}" y1="${hi.toFixed(0)}" y2="${lo.toFixed(0)}"/><rect class="${up ? "up" : "dn"}" x="${x}" y="${Math.min(o, c).toFixed(0)}" width="14" height="${Math.max(3, Math.abs(c - o)).toFixed(0)}"/>`;
    y = c;
  }
  g.innerHTML = out;
}


/* ================================================================== VIDEZ (tema, način, kazalec) */
const LS_UI = "gc.ui3";
let UI = Object.assign({ theme: "mat", mode: "dark", glowOn: true, src: window.GC_DEFAULT_SRC || "live" }, (() => { try { return JSON.parse(localStorage.getItem(LS_UI)) || {}; } catch { return {}; } })());
const THEMES = {
  mat: { bg: "#0B0B0B", a: "#1E7A3E", b: "#0B3D1F", c: "#2FBF5B" },
  titan: { bg: "#111214", a: "#FF7A1A", b: "#3A3D42", c: "#E6E6E6" },
  graphite: { bg: "#0C0D0F", a: "#E6EAF0", b: "#8E99A8", c: "#D9C08A" },
};
function applyUI() {
  if (!THEMES[UI.theme]) UI.theme = "mat";
  const h = document.documentElement;
  h.dataset.theme = UI.theme;
  h.dataset.mode = UI.mode === "auto" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : UI.mode;
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = getComputedStyle(h).getPropertyValue("--bg").trim() || "#05080E";
  try { localStorage.setItem(LS_UI, JSON.stringify(UI)); } catch {}
  Cursor.toggle(false);
  Fx.recolor?.();
}
matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", () => UI.mode === "auto" && applyUI());
function renderSettings() {
  /* predogled teme: pomanjšana kartica aplikacije v barvah teme (glava, obroč verjetnosti, kvota, gumb) */
  const pv = k => { const c = THEMES[k]; return `<div class="pv" style="--pb:${c.bg};--pa:${c.a};--pc:${c.c};--pd:${c.b}">
    <div class="pv-top"><i class="pv-logo"></i><i class="pv-ln"></i><i class="pv-tab"></i></div>
    <div class="pv-card"><i class="pv-ring"></i><div class="pv-tx"><i></i><i></i></div><b class="pv-odd">1.56</b></div>
    <div class="pv-row"><i class="pv-btn"></i><i class="pv-gh"></i></div></div>`; };
  const seg = (key, opts, two) => `<div class="seg${two ? " two" : ""}">${opts.map(([v, l]) => `<button data-set="${key}" data-v="${v}" class="${String(UI[key] ?? (key === "lang" ? LANG : "")) === String(v) ? "on" : ""}">${l}</button>`).join("")}</div>`;
  $("#setIn").innerHTML = `<div class="row"><h2>${t("setH")}</h2><button class="btn ghost sm" data-close>${t("close")}</button></div>
    <div class="setrow"><span class="lbl">${t("setDesign")}</span><div class="themes">${Object.keys(THEMES).map(k => `<button class="th${UI.theme === k ? " on" : ""}" data-th="${k}">${pv(k)}<b>${t("th_" + k)}</b><span>${t("thd_" + k)}</span></button>`).join("")}</div></div>
    <div class="setrow"><span class="lbl">${t("setSrc")}</span><div class="seg two">${[["live", "LIVE"], ["demo", "DEMO"]].map(([v, l]) => `<button data-src="${v}" class="${UI.src === v ? "on" : ""}">${l}</button>`).join("")}</div></div>
    <div class="setrow"><span class="lbl">${t("setMode")}</span>${seg("mode", [["dark", t("dark")], ["light", t("light")], ["auto", t("auto")]])}</div>
    <div class="setrow"><span class="lbl">${t("setLang")}</span><div class="seg two">${[["sl", "Slovenščina"], ["en", "English"]].map(([v, l]) => `<button data-lang="${v}" class="${LANG === v ? "on" : ""}">${l}</button>`).join("")}</div></div>
    <div class="setrow"><span class="lbl">${t("setOdds")}</span><div class="seg">${[["dec", t("oddsDec")], ["frac", t("oddsFrac")], ["us", t("oddsUs")]].map(([v, l]) => `<button data-odds="${v}" class="${(UI.oddsFmt || "dec") === v ? "on" : ""}">${l}</button>`).join("")}</div><span class="small muted">${t("oddsEx")}: ${ox(1.38)}</span></div>
    <div class="setrow"><span class="lbl">${t("setData")}</span><p class="small muted" style="margin:0 0 8px">${t("dataS")}</p><div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm" data-bk="exp">${t("dataExp")}</button><label class="btn ghost sm" style="cursor:pointer">${t("dataImp")}<input type="file" accept="application/json,.json" data-bk="imp" hidden></label></div><div class="small muted" id="bkMsg" style="margin-top:8px"></div></div>
    ${welcomeCta()}
    <div class="tourCta"><div><b>${t("tourCtaT")}</b><span>${t("tourCtaS")}</span></div><button class="btn sm" data-tour>${t("startTour")}</button></div>`;
  const box = $("#setIn");
  box.querySelectorAll("[data-th]").forEach(b => b.onclick = () => { UI.theme = b.dataset.th; applyUI(); renderSettings(); });
  box.querySelectorAll("[data-set]").forEach(b => b.onclick = () => { const k = b.dataset.set; UI[k] = k === "ball" ? b.dataset.v === "true" : b.dataset.v; applyUI(); renderSettings(); });
  box.querySelectorAll("[data-odds]").forEach(b => b.onclick = () => { UI.oddsFmt = b.dataset.odds; applyUI(); renderAll(); renderSettings(); });
  const msg = m => { const e = $("#bkMsg"); if (e) e.textContent = m; };
  box.querySelector('[data-bk="exp"]').onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: "goalcompound", v: 2, exported: new Date().toISOString(), bank, shadow, ui: { oddsFmt: UI.oddsFmt || "dec", theme: UI.theme, mode: UI.mode, lang: LANG } }, null, 1)], { type: "application/json" }));
    a.download = `goalcompound-statistika-${localDate()}.json`; a.click(); msg(t("dataOk"));
  };
  box.querySelector('[data-bk="imp"]').onchange = async e => {
    try {
      const b = JSON.parse(await e.target.files[0].text());
      if (b.app === "goalcompound" && b.v === 2) { bank = b.bank || null; shadow = Array.isArray(b.shadow) ? b.shadow : []; if (b.ui?.oddsFmt) UI.oddsFmt = b.ui.oddsFmt; }
      else if (b.bets && b.months) bank = b;
      else throw 0;
      if (bank) saveBank(bank); else try { localStorage.removeItem(LS_KEY); } catch {}
      saveShadow(); autoSettle(); applyUI(); renderAll(); renderSettings(); msg(t("dataLoaded"));
    } catch { msg(t("badFile")); }
  };
  box.querySelectorAll("[data-lang]").forEach(b => b.onclick = () => { setLang(b.dataset.lang); renderSettings(); });
}
function openSheet(id) { const g = $("#" + id); g.hidden = false; g.scrollTop = 0; if (id === "settings") renderSettings(); if (id === "news") renderNews(); }
function setLang(l) { LANG = l; try { localStorage.setItem(LS_LANG, LANG); } catch {} renderAll(); }

/* ================================================================== 3D NOGOMETNA ŽOGA (prisekan ikozaeder na krogli) */
const Ball = (() => {
  const phi = (1 + Math.sqrt(5)) / 2;
  const V = [[0, 1, phi], [0, 1, -phi], [0, -1, phi], [0, -1, -phi], [1, phi, 0], [1, -phi, 0], [-1, phi, 0], [-1, -phi, 0], [phi, 0, 1], [phi, 0, -1], [-phi, 0, 1], [-phi, 0, -1]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const adj = (i, j) => Math.abs(d2(V[i], V[j]) - 4) < 1e-6;
  const polys = [];
  V.forEach((v, i) => {
    const n = norm(v), u = norm(cross(n, Math.abs(n[0]) < .9 ? [1, 0, 0] : [0, 1, 0])), w = cross(n, u);
    const pts = V.map((_, j) => j).filter(j => j !== i && adj(i, j)).map(j => lerp(v, V[j], 1 / 3));
    pts.sort((a, b) => Math.atan2(dot(a, w), dot(a, u)) - Math.atan2(dot(b, w), dot(b, u)));
    polys.push({ pent: true, pts });
  });
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) {
    if (!(adj(i, j) && adj(j, k) && adj(i, k))) continue;
    const [a, b, c] = [V[i], V[j], V[k]];
    polys.push({ pent: false, pts: [lerp(a, b, 1 / 3), lerp(a, b, 2 / 3), lerp(b, c, 1 / 3), lerp(b, c, 2 / 3), lerp(c, a, 1 / 3), lerp(c, a, 2 / 3)] });
  }
  const SUB = 4;
  const faces = polys.map(f => {
    const ring = [];
    f.pts.forEach((p, i) => { const q = f.pts[(i + 1) % f.pts.length]; for (let s = 0; s < SUB; s++) ring.push(norm(lerp(p, q, s / SUB))); });
    return { pent: f.pent, ring, c: norm(f.pts.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0])) };
  });
  const L = norm([-.45, .6, .7]);
  const mul = (M, p) => [M[0] * p[0] + M[1] * p[1] + M[2] * p[2], M[3] * p[0] + M[4] * p[1] + M[5] * p[2], M[6] * p[0] + M[7] * p[1] + M[8] * p[2]];
  function rotate(M, axis, ang) {
    if (!ang) return M;
    const [x, y, z] = norm(axis), c = Math.cos(ang), s = Math.sin(ang), C = 1 - c;
    const R = [c + x * x * C, x * y * C - z * s, x * z * C + y * s, y * x * C + z * s, c + y * y * C, y * z * C - x * s, z * x * C - y * s, z * y * C + x * s, c + z * z * C];
    const o = new Array(9);
    for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) o[r * 3 + q] = R[r * 3] * M[q] + R[r * 3 + 1] * M[3 + q] + R[r * 3 + 2] * M[6 + q];
    return o;
  }
  function draw(cv, M) {
    const ctx = cv.getContext("2d"), S = cv.width, r = S / 2 * .9, cx = S / 2, cy = S / 2;
    ctx.clearRect(0, 0, S, S);
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
    ctx.fillStyle = "#cfd5dd"; ctx.fillRect(0, 0, S, S);
    const vis = [];
    for (const f of faces) { const c = mul(M, f.c); if (c[2] > -.45) vis.push([c, f]); }
    vis.sort((a, b) => a[0][2] - b[0][2]);
    ctx.lineJoin = "round"; ctx.lineWidth = Math.max(.6, r * .03); ctx.strokeStyle = "rgba(20,24,30,.35)";
    for (const [c, f] of vis) {
      const sh = .38 + .62 * Math.max(0, dot(c, L));
      ctx.beginPath();
      f.ring.forEach((p, i) => { const q = mul(M, p); const X = cx + r * q[0], Y = cy - r * q[1]; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
      ctx.closePath();
      const v = f.pent ? Math.round(14 + 40 * sh) : Math.round(150 + 105 * sh);
      ctx.fillStyle = f.pent ? `rgb(${v},${v + 2},${v + 6})` : `rgb(${v},${v},${Math.min(255, v + 3)})`;
      ctx.fill(); ctx.stroke();
    }
    let g = ctx.createRadialGradient(cx - r * .38, cy - r * .42, r * .05, cx - r * .3, cy - r * .35, r * .75);
    g.addColorStop(0, "rgba(255,255,255,.75)"); g.addColorStop(.35, "rgba(255,255,255,.12)"); g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    g = ctx.createRadialGradient(cx - r * .2, cy - r * .2, r * .45, cx, cy, r * 1.02);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,8,20,.55)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    ctx.restore();
  }
  return { draw, rotate, I: () => [1, 0, 0, 0, 1, 0, 0, 0, 1] };
})();
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* kazalec */
const Cursor = (() => {
  const fine = matchMedia("(pointer: fine)").matches;
  let on = false, M = Ball.rotate(Ball.I(), [1, .4, 0], .6), x = -100, y = -100, dirty = true, el, cv;
  const R = 17;
  function move(e) {
    const dx = e.clientX - x, dy = e.clientY - y, dist = Math.hypot(dx, dy);
    if (x > -50 && dist > 0 && dist < 300) { M = Ball.rotate(M, [dy, dx, 0], dist / R); dirty = true; }
    x = e.clientX; y = e.clientY;
    el.style.transform = `translate(${x - R}px,${y - R}px)`;
    el.classList.add("on");
    const tg = e.target.closest?.("button,a,label,summary,[data-go],.tk,input[type=range]");
    el.classList.toggle("hov", !!tg);
    el.style.visibility = e.target.closest?.("input:not([type=range])") ? "hidden" : "visible";
  }
  function down(e) { el.classList.add("down"); const r = document.createElement("div"); r.className = "ripple"; r.style.left = e.clientX + "px"; r.style.top = e.clientY + "px"; document.body.appendChild(r); setTimeout(() => r.remove(), 650); }
  function up() { el.classList.remove("down"); }
  function leave() { el.classList.remove("on"); }
  function toggle(v) {
    el = el || $("#cursorBall"); cv = cv || $("#cursorBall canvas");
    const want = fine && v;
    if (want === on) return; on = want;
    document.documentElement.classList.toggle("ballcur", on);
    const f = on ? "addEventListener" : "removeEventListener";
    window[f]("mousemove", move, { passive: true }); window[f]("mousedown", down); window[f]("mouseup", up);
    document.documentElement[f]("mouseleave", leave);
    if (!on) el.classList.remove("on");
  }
  function frame(dt) { if (!on) return; if (!RM) { M = Ball.rotate(M, [.25, 1, .15], dt * .9); dirty = true; } if (dirty) { Ball.draw(cv, M); dirty = false; } }
  return { toggle, frame };
})();

let lastT = performance.now();
function loop(now) {
  const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  Cursor.frame(dt);
  landingFrame(dt);
  requestAnimationFrame(loop);
}

/* ================================================================== KONFETI ob odigrani stavi */
function confetti(x, y) {
  if (RM) return;
  const cs = getComputedStyle(document.documentElement), cols = ["--acc", "--acc2", "--gold", "--txt"].map(v => cs.getPropertyValue(v).trim());
  for (let i = 0; i < 28; i++) {
    const d = document.createElement("i"), a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 140;
    d.className = "cf";
    d.style.cssText = `left:${x}px;top:${y}px;background:${cols[i % 4]};--dx:${Math.cos(a) * s}px;--dy:${Math.sin(a) * s - 60}px;--r:${Math.random() * 720 - 360}deg;${i % 3 ? "" : "border-radius:50%;width:9px;height:9px;"}`;
    document.body.appendChild(d); setTimeout(() => d.remove(), 1200);
  }
}

/* ================================================================== VODIČ PO KORAKIH */
const TOUR = [
  { tab: "home", sel: ".h1", k: "t1" }, { tab: "home", sel: ".band", k: "t2" }, { tab: "home", sel: ".heroWrap", k: "t3" },
  { tab: "bank", sel: "#tab-bank .card", k: "t4" }, { tab: "today", sel: ".picks .pk-main|#tab-today .empty", k: "t5" },
  { tab: "today", sel: ".picks .grid3", k: "t6" }, { tab: "today", sel: ".picks .playbox", k: "t7" },
  { tab: "bank", sel: "#tab-bank h3.sec|#tab-bank .card", k: "t8" }, { tab: "calc", sel: "#calcOut", k: "t9" },
  { tab: "hist", sel: "#tab-hist .card", k: "t10" }, { tab: "home", sel: "#setBtn", k: "t11" },
];
let tourI = -1;
function startTour() {
  if (isLanding()) { document.body.classList.remove("onland"); try { sessionStorage.setItem("gc.in", "1"); } catch {} }
  ["guide", "settings"].forEach(id => $("#" + id).hidden = true);
  $("#toastBox").innerHTML = "";
  try { localStorage.setItem("gc.tour", "1"); } catch {}
  tourI = 0; $("#tour").hidden = false; showStep();
}
function endTour() { tourI = -1; $("#tour").hidden = true; go("home", true); }
function tourTarget(st) { for (const s of st.sel.split("|")) { const e = document.querySelector(s); if (e && e.offsetParent !== null) return e; } return null; }
function showStep() {
  const st = TOUR[tourI]; if (!st) return endTour();
  go(st.tab, true);
  setTimeout(() => {
    const el = tourTarget(st);
    if (!el) { tourI++; return showStep(); }
    el.scrollIntoView({ block: "center", behavior: "instant" });
    setTimeout(() => placeStep(el), 80);
  }, 60);
}
function placeStep(el) {
  const st = TOUR[tourI], tp = T[LANG].tour[st.k], n = TOUR.length;
  const tip = $("#tour .tip"), spot = $("#tour .spot"), r = el.getBoundingClientRect(), pad = 8;
  Object.assign(spot.style, { left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + pad * 2 + "px", height: Math.min(r.height + pad * 2, innerHeight - 20) + "px" });
  tip.innerHTML = `<div class="k"><span>${tourI + 1}</span>${t("tourStep", tourI + 1, n)}</div><h4>${tp[0]}</h4><p>${tp[1]}</p>
    <div class="bar2">${TOUR.map((_, i) => `<i class="${i <= tourI ? "on" : ""}"></i>`).join("")}</div>
    <div class="row"><button class="btn ghost sm" data-tq>${t("tourSkip")}</button><span style="display:flex;gap:8px">${tourI ? `<button class="btn ghost sm" data-tb>${t("tourBack")}</button>` : ""}<button class="btn sm" data-tn>${tourI === n - 1 ? t("tourDone") : t("tourNext")}</button></span></div>`;
  const th = tip.offsetHeight, tw = tip.offsetWidth, vh = innerHeight, vw = innerWidth;
  let top = r.bottom + pad + 14;
  if (top + th > vh - 90) top = r.top - pad - 14 - th;
  if (top < 12) top = Math.max(12, vh - th - 100);
  tip.style.top = top + "px";
  tip.style.left = Math.max(12, Math.min(vw - tw - 12, r.left + r.width / 2 - tw / 2)) + "px";
  tip.querySelector("[data-tn]").onclick = () => { tourI++; tourI >= n ? endTour() : showStep(); };
  const b = tip.querySelector("[data-tb]"); if (b) b.onclick = () => { tourI--; showStep(); };
  tip.querySelector("[data-tq]").onclick = endTour;
}
window.addEventListener("resize", () => { if (tourI >= 0) { const el = tourTarget(TOUR[tourI]); if (el) placeStep(el); } });
function maybeToast() {
  let seen = false; try { seen = !!localStorage.getItem("gc.tour"); } catch {}
  if (seen) return;
  let w = false; try { w = !!localStorage.getItem("gc.welcome"); } catch {}
  if (!w) return void setTimeout(() => { if (tourI < 0 && !isLanding()) showWelcome(); }, 900);   // nov uporabnik: prvi koraki
  setTimeout(() => {
    if (tourI >= 0) return;
    $("#toastBox").innerHTML = `<div class="toast"><div class="logo" style="width:38px;height:38px;border-radius:12px"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M9.5 9.3a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .8-1 1.5v.5"/><circle cx="12" cy="17" r=".6" fill="#fff"/></svg></div>
      <div style="flex:1"><b>${t("toastT")}</b><span>${t("toastS")}</span></div><button class="btn sm" data-tour>${t("startTour")}</button><button class="x" aria-label="×">×</button></div>`;
    $("#toastBox .x").onclick = () => { $("#toastBox").innerHTML = ""; try { localStorage.setItem("gc.tour", "1"); } catch {} };
  }, 1800);
}


/* ================================================================== PREDSTRAN (landing) */
const APP_VERSION = "2.1.0";
const LT = {
  sl: {
    badge: "100 % brezplačno · brez registracije", h1a: "Nogomet kot", h1b: "naložba.",
    lead: "GoalCompound vsak dan s statističnim modelom izbere 0–6 stav na gole z merljivo prednostjo. Fiksen vložek 1R, mesečni rebalans in javna sled vsakega predloga.",
    open: "Vstopi v GoalCompound", demo: "Poglej demo", s1: "rezultat modela", s2: "zadetkov", s3: "cena", s4: "stav na dan",
    howK: "Kako deluje", howH: "Od tekme do stave v treh korakih",
    h1t: "Algoritem preišče tekme", h1p: "Vsak dan pregleda tekme v več ligah in išče samo priložnosti, kjer imamo resnično prednost pred trgom – z majhnim tveganjem.",
    h2t: "Igra samo prave vrednosti", h2p: "V izbor pride le stava, kjer je kvota na trgu dovolj dobra glede na tveganje. Vse ostalo samo spremljamo – brez denarja.",
    h3t: "Ti odigraš 1R", h3p: "Vsaka stava je 1 % bankrolla. 1. v mesecu se vložek preračuna – dobiček se obrestuje, izguba samodejno zmanjša tveganje.",
    fK: "Zakaj GoalCompound", fH: "Zgrajeno za disciplino, ne za srečo",
    f: [["Statistični model", "Poisson + časovno uteževanje forme + primerjava s trgom."], ["Samo single stave", "Brez kombinacij. Največ 6 na dan, pogosto tudi 0."],
        ["1R in rebalans", "Fiksen vložek 1 % in mesečni preračun za obrestno rast."], ["Javna sled", "Vsak predlog je zabeležen z rezultatom – nič se ne skrije."],
        ["0 € in zasebno", "Brez računa, reklam in sledenja. Bankroll ostane v tvojem brskalniku."], ["Po tvoje", "Trije dizajni, svetel/temen način, SL in EN, vodič po korakih."]],
    gK: "Moč obrestovanja", gH: "Majhna prednost, dolg rok",
    gP: (a, b) => `Pri 60 stavah na mesec, 58 % zadetkih in povprečni kvoti 1,85 zraste 100R v 12 mesecih na <b>${a}R</b> z rebalansom – proti ${b}R s fiksnim vložkom.`,
    gNote: "Izračun pričakovane vrednosti, ne obljuba. Dejanski meseci nihajo.", gCta: "Preizkusi kalkulator",
    cH: "Pripravljen na prvi matchday?", cP: "Odpri aplikacijo, nastavi bankroll in poglej današnji izbor. Vodič po korakih te popelje skozi vse v eni minuti.",
    card1: "današnja stava", card3: "do rebalansa", fallbackPick: "Danes brez stave – tudi to je disciplina.",
  },
  en: {
    badge: "100% free · no sign-up", h1a: "Football as an", h1b: "investment.",
    lead: "Every day GoalCompound's statistical model picks 0–6 goal bets with a measurable edge. A fixed 1R stake, a monthly rebalance and a public record of every pick.",
    open: "Enter GoalCompound", demo: "See the demo", s1: "model result", s2: "hit rate", s3: "price", s4: "bets a day",
    howK: "How it works", howH: "From fixture to bet in three steps",
    h1t: "The algorithm scans the matches", h1p: "Every day it checks matches across several leagues and looks only for opportunities where we have a real edge over the market – at low risk.",
    h2t: "It plays only real value", h2p: "A bet makes the cut only if the market odds are good enough for the risk. Everything else is just tracked – no money.",
    h3t: "You play 1R", h3p: "Every bet is 1% of the bankroll. On the 1st of each month the stake is recalculated – profit compounds, losses shrink risk automatically.",
    fK: "Why GoalCompound", fH: "Built for discipline, not luck",
    f: [["Statistical model", "Poisson + time-weighted form + market comparison."], ["Singles only", "No accumulators. At most 6 a day, often 0."],
        ["1R and rebalance", "A fixed 1% stake and a monthly recalculation for compound growth."], ["Public record", "Every pick is logged with its result – nothing is hidden."],
        ["€0 and private", "No account, ads or tracking. Your bankroll stays in your browser."], ["Your way", "Three designs, light/dark mode, SL and EN, a step-by-step guide."]],
    gK: "The power of compounding", gH: "A small edge, a long horizon",
    gP: (a, b) => `With 60 bets a month, a 58% hit rate and average odds of 1.85, 100R grows to <b>${a}R</b> in 12 months with the rebalance – versus ${b}R with a fixed stake.`,
    gNote: "An expected-value calculation, not a promise. Real months vary.", gCta: "Try the calculator",
    cH: "Ready for your first matchday?", cP: "Open the app, set your bankroll and see today's selection. The step-by-step guide walks you through everything in a minute.",
    card1: "today's pick", card3: "to rebalance", fallbackPick: "No bet today – that's discipline too.",
  },
};
const lt = k => LT[LANG][k];
const FICON = ["chart", "ball", "pie", "log", "shield", "sliders"];
const isLanding = () => document.body.classList.contains("onland");
function renderLanding() {
  const el = $("#landing"); if (!el) return;
  const d = S.picks, ms = modelStats(), p0 = d?.picks?.[0];
  const sim = simulate({ bank: 100, n: 60, win: 58, odds: 1.85, months: 12 });
  el.innerHTML = `
  <div class="ln-fx"><canvas id="lnFx"></canvas></div>
  <header class="ln-top"><div class="bar">
    <div class="brand"><span class="logo">${$(".logo").innerHTML}</span><span class="bt"><b>GoalCompound</b><small>by RAXDEV</small></span></div>
    <div class="acts">${flagsHTML()}<div class="rxslot" data-rx-login></div><button class="btn sm" data-enter>${lt("open")} ${ICON.arrow}</button></div>
  </div></header>
  <div class="ln-hero">
    <div class="ln-copy">
      <span class="chip ok live">${lt("badge")}</span>
      <h1 class="ln-h1"><span class="w">${lt("h1a")}</span> <em>${lt("h1b")}</em></h1>
      <p class="ln-lead">${lt("lead")}</p>
      <div class="ctas"><button class="btn lg" data-enter>${lt("open")} ${ICON.arrow}</button><button class="btn ghost lg" data-enter="demo">${ICON.play}${lt("demo")}</button></div>
      <div class="ln-stats">
        <div><b class="num" data-count="${ms.R}" data-fmt="R">${sgn(ms.R, 1)}R</b><span>${lt("s1")}</span></div>
        <div><b class="num" data-count="${(ms.hit ?? 0) * 100}" data-fmt="%">${pct(ms.hit, 0)}</b><span>${lt("s2")}</span></div>
        <div><b class="num">0–6</b><span>${lt("s4")}</span></div>
      </div>
    </div>
    <div class="ln-stage" id="lnStage">
      <div class="orbit o-a"></div><div class="orbit o-b"></div><div class="orbit o-c"></div>
      <div class="phone" data-depth="10">${phoneScreen(d, ms)}</div>
      <div class="fcard fc1" data-depth="34">${p0 ? `<small>${lt("card1")} · ${esc(p0.league_name || p0.league)}</small><div class="row"><b>${esc(p0.team)} · ${p0.market === "TO15" ? t("g2") : t("g1")}</b><span class="od">${ox(p0.odds || p0.min_odds)}</span></div><span class="small muted">${esc(p0.home)} – ${esc(p0.away)} · ${Math.round(p0.p * 100)} %</span>` : `<small>${lt("card1")}</small><b>${lt("fallbackPick")}</b>`}</div>
      <div class="fcard fc2" data-depth="22"><small>${t("modelRes")}</small><b class="num big">${sgn(ms.R, 1)}R</b>${spark(ms.cum, 70)}</div>
      <div class="fcard fc3" data-depth="46"><div class="ring sm gold cdRing"><div><b class="cd" style="font-size:12px">—</b></div></div><div><small>1R = 1 %</small><b>${lt("card3")}</b></div></div>
    </div>
  </div>
  ${band(d)}
  <section class="ln-sec rv"><div class="kick">${lt("howK")}</div><h2 class="ln-h2">${lt("howH")}</h2>
    <div class="ln-how">${[1, 2, 3].map(i => `<div class="card rv" style="--d:${i}"><div class="hn">0${i}</div><b>${lt("h" + i + "t")}</b><p>${lt("h" + i + "p")}</p></div>`).join("")}</div></section>
  <section class="ln-sec rv"><div class="kick">${lt("fK")}</div><h2 class="ln-h2">${lt("fH")}</h2>
    <div class="ln-feat">${lt("f").map(([a, b], i) => `<div class="card rv" style="--d:${i % 3}"><span class="fi">${ICON[FICON[i]]}</span><b>${a}</b><p>${b}</p></div>`).join("")}</div></section>
  <section class="ln-sec rv"><div class="ln-grow card act">
    <div><div class="kick">${lt("gK")}</div><h2 class="ln-h2" style="margin-bottom:10px">${lt("gH")}</h2><p class="ln-p">${lt("gP")(fx(sim.comp.at(-1), 0), fx(sim.fixed.at(-1), 0))}</p>
      <p class="small muted">${lt("gNote")}</p><button class="btn ghost" data-enter="calc">${lt("gCta")} ${ICON.arrow}</button></div>
    <div>${chart(sim.comp, sim.fixed)}<div class="legend"><span><i style="background:var(--grad)"></i>${t("lgComp")}</span><span><i style="background:var(--mut)"></i>${t("lgFix")}</span></div></div>
  </div></section>
  <section class="ln-sec rv"><div class="ln-final">
    <h2 class="ln-h2">${lt("cH")}</h2><p class="ln-p">${lt("cP")}</p>
    <div class="ctas" style="justify-content:center"><button class="btn lg" data-enter>${lt("open")} ${ICON.arrow}</button><button class="btn ghost lg" data-enter="tour">${ICON.play}${t("startTour")}</button></div>
  </div></section>
  <div class="ln-sec">${raxBanner()}<p class="foot"><b>GoalCompound v${APP_VERSION}</b> · © 2026 RAXDEV · ${t("noTrack")}<br>${t("foot")}</p></div>`;
  bindLanding();
}
function bindLanding() {
  const el = $("#landing");
  // parallax
  const st = $("#lnStage");
  const tilt = (mx, my) => {
    st.querySelectorAll("[data-depth]").forEach(n => { const k = +n.dataset.depth; n.style.transform = `translate(${-mx * k}px,${-my * k}px)`; });
    st.style.transform = `perspective(1200px) rotateY(${mx * 6}deg) rotateX(${-my * 6}deg)`;
  };
  if (st && !RM) {
    el.onmousemove = e => { const r = st.getBoundingClientRect(); tilt((e.clientX - r.left - r.width / 2) / r.width, (e.clientY - r.top - r.height / 2) / r.height); };
    // telefon: nagib s prstom (vleci po zaslonu) ...
    el.onpointermove = e => { if (e.pointerType === "mouse") return; tilt(Math.max(-.6, Math.min(.6, (e.clientX / innerWidth - .5) * 1.2)), Math.max(-.6, Math.min(.6, (e.clientY / innerHeight - .5) * 1.2))); };
    // ... in z nagibanjem telefona (žiroskop, Android)
    if (!matchMedia("(pointer:fine)").matches && "DeviceOrientationEvent" in window && typeof DeviceOrientationEvent.requestPermission !== "function") {
      let b0 = null, g0 = null;
      const ori = e => { if (!isLanding() || e.beta == null) return; if (b0 == null) { b0 = e.beta; g0 = e.gamma; }
        tilt(Math.max(-.5, Math.min(.5, (e.gamma - g0) / 40)), Math.max(-.5, Math.min(.5, (e.beta - b0) / 40))); };
      window.removeEventListener("deviceorientation", window.__gcOri || (() => {})); window.__gcOri = ori; window.addEventListener("deviceorientation", ori, { passive: true });
    }
    st.style.transition = "transform .25s ease-out";
  }
  // val ob dotiku (telefon)
  el.onpointerdown = e => { if (e.pointerType === "mouse" || RM) return; const r = document.createElement("div"); r.className = "ripple tap"; r.style.left = e.clientX + "px"; r.style.top = e.clientY + "px"; document.body.appendChild(r); setTimeout(() => r.remove(), 800); };
  // count-up
  el.querySelectorAll("[data-count]").forEach(n => {
    if (RM) return; const to = +n.dataset.count, f = n.dataset.fmt, t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / 1600), v = to * (1 - Math.pow(1 - k, 3)); n.textContent = f === "R" ? sgn(v, 1) + "R" : Math.round(v) + " %"; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
  // reveal
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }), { threshold: .12 });
  el.querySelectorAll(".rv").forEach(n => io.observe(n));
  Fx.init($("#lnFx"));
  tickCountdown();
}
function phoneScreen(d, ms) {
  const ps = (d?.picks || []).slice(0, 3);
  return `<div class="ph-notch"></div><div class="ph-scr">
    <div class="ph-bar"><span class="logo">${$(".logo").innerHTML}</span><b>GoalCompound</b><span class="chip ok live" style="margin-left:auto;padding:3px 8px;font-size:10px">LIVE</span></div>
    <div class="ph-card"><small>${t("modelRes")}</small><b class="num big">${sgn(ms.R, 1)}R</b>${spark(ms.cum, 90, true)}
      <div class="ph-k"><span><b class="num">${ms.n}</b>${t("bets")}</span><span><b class="num">${pct(ms.hit, 0)}</b>${t("hit")}</span><span><b class="num pos">${ms.roi == null ? "—" : sgn(ms.roi * 100, 1) + "%"}</b>ROI</span></div></div>
    <div class="ph-h">${t("todayH")}</div>
    ${ps.map(p => `<div class="ph-pick">${av(p.team, "xs")}<div><b>${esc(p.team)} · ${p.market === "TO15" ? t("g2") : t("g1")}</b><span>${esc(p.home)} – ${esc(p.away)}</span></div><em>${ox(p.odds || p.min_odds)}</em></div>`).join("") || `<div class="ph-pick"><div><b>${lt("fallbackPick")}</b></div></div>`}
    <div class="ph-btn">${t("play")}</div>
    <div class="ph-nav"><i class="on"></i><i></i><i></i><i></i><i></i></div></div>`;
}
function landingFrame(dt) {
  if (!isLanding()) return;
  Fx.frame(dt);
}
/* delci v ozadju predstrani – podatkovna mreža, ki reagira na miško */
const Fx = (() => {
  let cv, ctx, P = [], W = 0, H = 0, mx = -999, my = -999, col = "#7FBF6A", Q = [], touch = false, tOff = 0;
  function init(c) {
    cv = c; if (!cv) return; ctx = cv.getContext("2d");
    const rs = () => { const r = cv.parentElement.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    rs(); addEventListener("resize", rs);
    const n = Math.min(70, Math.round(W / 22));
    P = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * 12, vy: -6 - Math.random() * 14, r: 1 + Math.random() * 1.8 }));
    const host = cv.parentElement.parentElement, at = e => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; };
    host.addEventListener("mousemove", at);
    // telefon: dotik premika delce, pusti val in poveže delce s prstom
    host.addEventListener("pointerdown", e => { if (e.pointerType === "mouse") return; touch = true; clearTimeout(tOff); at(e); Q.push({ x: mx, y: my, t: 0 }); if (Q.length > 6) Q.shift(); }, { passive: true });
    host.addEventListener("pointermove", e => { if (e.pointerType === "mouse") return; at(e); }, { passive: true });
    const off = () => { tOff = setTimeout(() => { touch = false; mx = my = -999; }, 900); };
    host.addEventListener("pointerup", off, { passive: true }); host.addEventListener("pointercancel", off, { passive: true });
    col = getComputedStyle(document.documentElement).getPropertyValue("--acc").trim() || col;
  }
  function frame(dt) {
    if (!cv || RM) return;
    ctx.clearRect(0, 0, W, H);
    for (const p of P) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      const dx = p.x - mx, dy = p.y - my, d = Math.hypot(dx, dy);
      if (d < 120) { const f = touch ? 90 : 30; p.x += dx / d * f * dt; p.y += dy / d * f * dt; }
      for (const q of Q) { const ex = p.x - q.x, ey = p.y - q.y, dd = Math.hypot(ex, ey) || 1, rr = 8 + q.t / 1.1 * 150; if (Math.abs(dd - rr) < 18) { p.x += ex / dd * 60 * dt; p.y += ey / dd * 60 * dt; } }
      if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; } if (p.x < -10) p.x = W + 10; if (p.x > W + 10) p.x = -10;
    }
    ctx.strokeStyle = col; ctx.fillStyle = col;
    for (let i = 0; i < P.length; i++) {
      const a = P[i];
      for (let j = i + 1; j < P.length; j++) { const b = P[j], d = Math.hypot(a.x - b.x, a.y - b.y); if (d < 110) { ctx.globalAlpha = (1 - d / 110) * .18; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); } }
      ctx.globalAlpha = .55; ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 7); ctx.fill();
    }
    // povezave do prsta / miške
    if (mx > -900) for (const a of P) { const d = Math.hypot(a.x - mx, a.y - my); if (d < 150) { ctx.globalAlpha = (1 - d / 150) * .45; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mx, my); ctx.stroke(); } }
    if (touch && mx > -900) { const g = ctx.createRadialGradient(mx, my, 0, mx, my, 70); g.addColorStop(0, col); g.addColorStop(1, "transparent"); ctx.globalAlpha = .18; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx, my, 70, 0, 7); ctx.fill(); ctx.fillStyle = col; }
    // valovi ob dotiku
    for (const q of Q) { q.t += dt; const k = q.t / 1.1; if (k >= 1) continue;
      for (const [o, w] of [[0, 2], [.18, 1.2]]) { const kk = Math.max(0, k - o); ctx.globalAlpha = (1 - kk) * .7; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(q.x, q.y, 8 + kk * 150, 0, 7); ctx.stroke(); } }
    Q = Q.filter(q => q.t < 1.1); ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
  return { init, frame, recolor: () => { col = getComputedStyle(document.documentElement).getPropertyValue("--acc").trim() || col; } };
})();
function showLanding() { document.body.classList.add("onland"); window.scrollTo(0, 0); renderLanding(); }
function enterApp(where) {
  document.body.classList.remove("onland");
  try { sessionStorage.setItem("gc.in", "1"); } catch {}
  if (where === "demo" && UI.src !== "demo") { UI.src = "demo"; applyUI(); loadData(); }
  if (where === "tour") { go("home", true); return startTour(); }
  go(where === "calc" ? "calc" : where === "demo" ? "today" : "home", true);
  maybeToast();
}
const rxLogo = (w = 64) => `<svg class="rxlogo" viewBox="0 0 46 32" width="${w}" aria-hidden="true"><defs><linearGradient id="rxs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FAFAFB"/><stop offset=".45" stop-color="#C9CDD2"/><stop offset=".55" stop-color="#A9AEB4"/><stop offset="1" stop-color="#E6E7E9"/></linearGradient></defs><g fill="url(#rxs)" stroke="#5B6068" stroke-width=".35"><path d="M2 2h12.2c5.3 0 8.6 2.9 8.6 7.4 0 3.6-2.1 6.1-5.5 7l-2.6-3.9c1.6-.5 2.5-1.6 2.5-3.1 0-2-1.4-3.1-3.6-3.1H7.6V30H2z"/><path d="M19.6 2h6.4l17.6 28h-6.4z"/><path d="M37.6 2H44L30.3 23.8l-3.2-5.1z"/><path d="M12.6 17.2h6.2L26 30h-6.4z" opacity=".92"/></g></svg>`;
function raxBanner() {
  return `<aside class="rax" aria-label="RAXDEV">${rxLogo(64)}
    <div class="rxt"><small>${t("raxBy")}</small><b class="rxw">RAXDEV</b><span>${t("rax")} · ${t("raxP")}</span></div>
    <a href="${RAX_URL}" target="_blank" rel="noopener">${t("raxCta")}</a></aside>`;
}

/* ================================================================== ZAGON */
function tickCountdown() {
  const now = new Date(), end = new Date(now.getFullYear(), now.getMonth() + 1, 1), start = new Date(now.getFullYear(), now.getMonth(), 1);
  let s = Math.max(0, (end - now) / 1000);
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const txt = d > 0 ? `${d}d ${h}h` : `${h}h ${Math.floor(s / 60)}m`;
  document.querySelectorAll(".cd").forEach(e => e.textContent = txt);
  document.querySelectorAll(".cdRing").forEach(e => e.style.setProperty("--p", Math.round((now - start) / (end - start) * 100)));
}
const FLAG = {
  sl: `<svg viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#fff"/><rect y="6.67" width="30" height="6.67" fill="#005DA4"/><rect y="13.33" width="30" height="6.67" fill="#ED1C24"/><path d="M6 3h6v5c0 2.6-1.6 4.1-3 4.8C7.6 12.1 6 10.6 6 8z" fill="#005DA4" stroke="#ED1C24" stroke-width=".8"/><path d="M6.9 9.2 8.4 6.6l1 1.4.9-1.4 1 2.6z" fill="#fff"/></svg>`,
  en: `<svg viewBox="0 0 60 40" aria-hidden="true"><rect width="60" height="40" fill="#012169"/><path d="M0 0l60 40M60 0 0 40" stroke="#fff" stroke-width="8"/><path d="M0 0l60 40M60 0 0 40" stroke="#C8102E" stroke-width="3"/><path d="M30 0v40M0 20h60" stroke="#fff" stroke-width="13"/><path d="M30 0v40M0 20h60" stroke="#C8102E" stroke-width="7.5"/></svg>`,
};
const flagsHTML = () => `<div class="flags">${[["sl", "SL", "Slovenščina"], ["en", "EN", "English"]].map(([l, c, n]) => `<button class="fl${LANG === l ? " on" : ""}" data-flag="${l}" aria-label="${n}" aria-pressed="${LANG === l}">${FLAG[l]}<small>${c}</small></button>`).join("")}</div>`;
const GEAR = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`;
const SUN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>`;
const MOON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/></svg>`;
function closeLookMenu() { document.getElementById("lookMenu")?.remove(); $("#setBtn")?.setAttribute("aria-expanded", "false"); }
function toggleLookMenu() {      // spustni seznam dizajnov
  if (document.getElementById("lookMenu")) return closeLookMenu();
  const btn = $("#setBtn"), r = btn.getBoundingClientRect(), m = document.createElement("div");
  m.id = "lookMenu"; m.className = "lookmenu"; m.setAttribute("role", "menu");
  m.style.top = Math.round(r.bottom + 8) + "px";
  m.innerHTML = Object.keys(THEMES).map(k => { const c = THEMES[k];
    return `<button role="menuitemradio" aria-checked="${UI.theme === k}" data-lk="${k}" class="${UI.theme === k ? "on" : ""}"><i class="sw" style="background:linear-gradient(135deg,${c.a},${c.b});box-shadow:0 0 0 2px ${c.bg},0 0 0 3.5px ${c.c}"></i><span><b>${t("th_" + k)}</b><small>${t("thd_" + k)}</small></span><em>${UI.theme === k ? "✓" : ""}</em></button>`; }).join("");
  document.body.appendChild(m); btn.setAttribute("aria-expanded", "true");
  m.querySelectorAll("[data-lk]").forEach(b => b.onclick = () => { UI.theme = b.dataset.lk; applyUI(); applyLook(); closeLookMenu(); });
}
function applyLook() {      // gumba videza v glavi: barvna pika = trenutni dizajn, sonce/luna = način
  const c = THEMES[UI.theme] || THEMES.mat, tb = $("#setBtn"), mb = $("#modeBtn");
  if (tb) { tb.innerHTML = GEAR; tb.title = t("setH"); tb.setAttribute("aria-label", t("setH")); }
  if (mb) mb.innerHTML = document.documentElement.dataset.mode === "light" ? SUN : MOON;
}
function applyLang() {
  document.documentElement.lang = LANG;
  const fl = $("#flags"); if (fl) fl.outerHTML = flagsHTML().replace('class="flags"', 'class="flags" id="flags"');
  applyLook();
  document.querySelectorAll("[data-t]").forEach(e => e.textContent = t(e.dataset.t));
  $("#guideIn").innerHTML = GUIDE[LANG].replace('<div class="tourCta">', welcomeCta() + '<div class="tourCta">');
}
function renderAll() {
  applyLang();
  const n = openPicks().length, nb = $("#navBadge");
  nb.hidden = !n; nb.textContent = n;
  renderHome(); renderToday(); renderBets(); renderCalc(); renderBank(); renderHist();
  if (isLanding()) renderLanding();
}
function go(tab, instant) {
  document.querySelectorAll(".nav button").forEach(x => x.classList.toggle("on", x.dataset.tab === tab));
  document.querySelectorAll(".tab").forEach(s => s.classList.toggle("active", s.id === "tab-" + tab));
  window.scrollTo({ top: 0, behavior: instant || window.scrollY > 900 ? "instant" : "smooth" });   // dolga stran: brez dolgega drsenja
}


async function getJSON(path) {
  const r = await fetch(path + "?t=" + Date.now(), { cache: "no-store" });
  if (!r.ok) throw new Error(path + " " + r.status);
  return r.json();
}
const LIVE_BASE = window.GC_DATA ? "https://raxdev-apps.github.io/goalcompound/" : "";
/* demo: predloge prestavi na današnji dan, da je izbor vedno »današnji« */
function demoShift(p) {
  const td = localDate(), hh = ["18:30", "19:00", "20:45", "21:00", "21:00", "22:00"];
  p.date = td; p.demo = true; p.generated_at = new Date().toISOString();
  p.picks.forEach((k, i) => { k.date = td; k.kickoff = new Date(td + "T" + hh[i % 6] + ":00").toISOString(); });
  return p;
}
async function loadData() {
  S.liveErr = false;
  try {
    if (UI.src === "demo") {
      const D = window.GC_DATA || await getJSON("data/demo.json");
      S.picks = demoShift(JSON.parse(JSON.stringify(D.picks))); S.history = D.history; S.meta = JSON.parse(JSON.stringify(D.meta || {}));
      if (S.meta.last_update) S.meta.last_update.at = localDate() + "T08:07:31";
    } else {
      const [p, h, m] = await Promise.all([getJSON(LIVE_BASE + "data/daily_picks.json"), getJSON(LIVE_BASE + "data/history.json"), getJSON(LIVE_BASE + "data/meta.json").catch(() => ({}))]);
      S.picks = p; S.history = h; S.meta = m;
      autoSettle();
    }
  } catch (e) {
    if (UI.src === "live") S.liveErr = true;
    S.picks = { date: localDate(), picks: [], status: "stale_data", scanned: 0, candidates: 0, generated_at: new Date().toISOString(), model_version: "—" };
    S.history = [];
    console.warn(e);
  }
  renderAll();
}

/* nežen haptični odziv ob dotiku zavihka (samo telefoni, ki to podpirajo; Android) */
const softTap = () => { try { if (matchMedia("(hover: none)").matches && navigator.vibrate) navigator.vibrate(6); } catch {} };
document.querySelectorAll(".nav button").forEach(b => b.addEventListener("click", () => { if (!b.classList.contains("on")) softTap(); go(b.dataset.tab); }));
document.addEventListener("click", e => {
  const g = e.target.closest("[data-go]"); if (g && tourI < 0) go(g.dataset.go);
  if (e.target.closest("[data-tour]")) startTour();
  if (e.target.closest("[data-glow]")) { e.preventDefault(); e.stopPropagation(); UI.glowOn = !UI.glowOn; try { localStorage.setItem(LS_UI, JSON.stringify(UI)); } catch {} document.querySelectorAll(".band").forEach(b => b.classList.toggle("glow", UI.glowOn)); document.querySelectorAll("[data-glow]").forEach(b => { b.classList.toggle("on", UI.glowOn); b.setAttribute("aria-pressed", UI.glowOn); }); return; }
  if (e.target.closest("[data-install],[data-instgo]")) { doInstall(); return; }
  if (e.target.closest("[data-instx]")) { hideInstallBar(true); return; }
  if (e.target.closest("[data-notif]")) { enableNotif(); return; }
  if (e.target.closest("[data-ntest]")) { testNotif(); return; }
  const en = e.target.closest("[data-enter]"); if (en) enterApp(en.dataset.enter);
  const sr = e.target.closest("[data-src]"); if (sr && UI.src !== sr.dataset.src) { UI.src = sr.dataset.src; applyUI(); loadData(); }
  if (e.target.closest("[data-news]")) { openSheet("news"); return; }
  if (e.target.closest("[data-close]")) e.target.closest(".sheet").hidden = true;
  if (e.target.classList?.contains("sheet")) e.target.hidden = true;
});
$("#homeBtn").addEventListener("click", () => showLanding());
$("#guideBtn").addEventListener("click", () => openSheet("guide"));
document.addEventListener("click", e => {          // »Več o score« → pomoč, odprta pri razdelku Score
  if (!e.target.closest("[data-help-score]")) return;
  e.preventDefault(); openSheet("guide");
  setTimeout(() => { const h = [...document.querySelectorAll("#guideIn h3")].find(x => /^Score/.test(x.textContent)); h?.scrollIntoView({ behavior: "smooth", block: "start" }); }, 80);
});
$("#setBtn").addEventListener("click", e => { e.stopPropagation(); openSheet("settings"); });
$("#modeBtn").addEventListener("click", () => {      // en klik = svetlo / temno
  UI.mode = document.documentElement.dataset.mode === "light" ? "dark" : "light"; applyUI(); applyLook();
});
document.addEventListener("click", e => { const f = e.target.closest("[data-flag]"); if (f && f.dataset.flag !== LANG) setLang(f.dataset.flag); });
document.addEventListener("click", e => { if (!e.target.closest("#lookMenu")) closeLookMenu(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") { closeLookMenu(); document.querySelectorAll(".sheet").forEach(x => x.hidden = true); if (tourI >= 0) endTour(); } });
applyUI();
drawCandles();
setInterval(tickCountdown, 30000);
const startOnLanding = (() => { try { return !sessionStorage.getItem("gc.in") && !/[?&]app\b/.test(location.search); } catch { return true; } })();
if (startOnLanding) document.body.classList.add("onland");
renderAll(); loadData(); if (!startOnLanding) maybeToast();
requestAnimationFrame(loop);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
