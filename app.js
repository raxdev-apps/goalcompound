/* GoalCompound PWA – brez ogrodij, brez strežnika. Podatki: data/*.json (GitHub Actions),
   osebni bankroll: localStorage (ostane samo v tem brskalniku). */
"use strict";

const LS_KEY = "gc.bank.v1";
const MIN_ODDS = 1.5;
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const eur = x => (x ?? 0).toLocaleString("sl-SI", { style: "currency", currency: "EUR" });
const fx = (x, d = 2) => (x == null || isNaN(x) ? "—" : Number(x).toFixed(d));
const sgn = (x, d = 2) => (x > 0 ? "+" : "") + fx(x, d);
const pct = (x, d = 1) => (x == null || isNaN(x) ? "—" : (x * 100).toFixed(d) + " %");
const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

const S = { picks: null, history: [], meta: {} };

/* ------------------------------------------------------------------ bankroll (localStorage) */
function loadBank() {
  try { return JSON.parse(localStorage.getItem(LS_KEY)) || null; } catch { return null; }
}
function saveBank(b) { try { localStorage.setItem(LS_KEY, JSON.stringify(b)); } catch (e) { alert("Shranjevanje ni uspelo: " + e.message); } }

let bank = loadBank();

function balance(b = bank) {
  return b.startEur + b.bets.reduce((s, x) => s + (x.pl ?? 0), 0);
}
/* Mesečni rebalans: ob prvem odprtju v novem mesecu se zaključi prejšnji mesec in
   1R = 1 % skupnega bankrolla (odprte stave se štejejo po vložku, rezultat gre v mesec obračuna). */
function ensureMonth() {
  if (!bank) return;
  const cur = monthKey();
  if (!bank.months[cur]) {
    const start = balance();
    bank.months[cur] = { startEur: round2(start), unitEur: round2(start * 0.01), opened: new Date().toISOString() };
    saveBank(bank);
  }
}
const round2 = x => Math.round(x * 100) / 100;
const unitNow = () => bank?.months[monthKey()]?.unitEur ?? 0;
const baseUnit = () => bank ? bank.startEur / 100 : 1;

function addBet(pick, odds) {
  ensureMonth();
  const u = unitNow();
  bank.bets.push({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    pickId: pick?.id || null, date: pick?.date || new Date().toISOString().slice(0, 10),
    label: pick ? `${pick.home} – ${pick.away}` : "Ročna stava",
    sel: pick ? `${pick.team} · ${pick.market_label}` : "",
    market: pick?.market || "", p: pick?.p ?? null, odds: +odds, closing: null,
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
/* samodejni obračun iz data/history.json */
function autoSettle() {
  if (!bank) return;
  const byId = new Map(S.history.map(h => [h.id, h]));
  let n = 0;
  for (const b of bank.bets) {
    if (b.status !== "pending" || !b.pickId) continue;
    const h = byId.get(b.pickId);
    if (h && ["won", "lost", "void"].includes(h.result)) { settleBet(b, h.result); n++; }
  }
  return n;
}

/* ------------------------------------------------------------------ header */
function renderHeader() {
  if (bank) {
    ensureMonth();
    const bal = balance();
    $("#hdrR").textContent = fx(bal / baseUnit(), 1) + "R";
    $("#hdrEur").textContent = eur(bal);
    $("#hdrUnit").textContent = eur(unitNow());
  } else {
    $("#hdrR").textContent = "100.0R";
    $("#hdrEur").textContent = "nastavi v zavihku Bankroll";
    $("#hdrUnit").textContent = "—";
  }
}
function tickCountdown() {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  let s = Math.max(0, (end - now) / 1000);
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60);
  $("#countdown").textContent = d > 0 ? `${d} d ${h} h` : `${h} h ${m} min`;
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  $("#monthRing").style.setProperty("--p", Math.round((now - start) / (end - start) * 100));
}


/* ------------------------------------------------------------------ razlage */
const HELP = {
  today: `<p>Vsak dan model pregleda vse tekme in izbere <b>0–6</b> single stav. Če nobena tekma ne izpolni pogojev, je predlogov 0 — tudi to je del discipline.</p>
    <ul><li><b>Verjetnost</b> — kako pogosto se po modelu ta izid zgodi (npr. 60 % = 6 od 10 takšnih tekem).</li>
    <li><b>Poštena kvota</b> = 1 / verjetnost. Če stavnica ponuja več, je stava v tvoj prid.</li>
    <li><b>Zahtevana kvota</b> — najnižja kvota, pri kateri stavo odigraš: vsaj 5 % nad pošteno in nikoli pod 1,50.</li>
    <li><b>POTRJENO</b> — kvoto je našel API in je dovolj visoka. <b>PREVERI KVOTO</b> — API kvote ni imel; preveri jo pri svoji stavnici in vpiši.</li>
    <li>Ko vpišeš kvoto, vidiš <b>EV</b> (pričakovani donos na stavo). Gumb »Odigraj 1R« se odklene šele pri dovolj visoki kvoti.</li></ul>
    <p>Odpri »Zakaj ta predlog?« na kartici za razlago v enem odstavku.</p>`,
  calc: `<p>Kalkulator pokaže, kaj bi se zgodilo z bankrollom, <b>če</b> bi dolgoročno dosegal izbrano uspešnost pri izbrani povprečni kvoti.</p>
    <ul><li><b>ROI na stavo</b> = uspešnost × (kvota − 1) − neuspešnost. Pri 58 % in kvoti 1,85: 0,58 × 0,85 − 0,42 = +7,3 % na vsak vložen 1R.</li>
    <li><b>Mesečni donos</b> = 1 % × število stav × ROI. 60 stav × 7,3 % × 1 % = +4,4 % bankrolla na mesec.</li>
    <li><b>Prag</b> = 1 / kvota — uspešnost, pri kateri si na ničli. Pri kvoti 1,85 je to 54,1 %.</li>
    <li><b>Zelena krivulja</b> (rebalans): vsak mesec 1R = 1 % novega bankrolla, zato dobiček raste obrestno-obrestno, izguba pa samodejno zmanjša vložke. <b>Rumena</b>: ves čas enak vložek.</li></ul>
    <p>To je izračun pričakovane vrednosti, ne napoved: v resnici so meseci boljši in slabši od povprečja.</p>`,
  bank: `<p>Tukaj vodiš svoj dejanski bankroll. Podatki ostanejo samo v tem brskalniku.</p>
    <ul><li><b>1R</b> = 1 % bankrolla na začetku meseca. Ves mesec je vložek enak, tudi če bankroll vmes niha.</li>
    <li><b>Rebalans</b>: ob prehodu v nov mesec se 1R izračuna znova. Po dobrem mesecu so vložki večji, po slabem manjši.</li>
    <li><b>R in €</b>: R pokaže uspešnost neodvisno od velikosti vložka (+6,4R = 6,4 vložka dobička), € pa dejanski denar.</li>
    <li><b>CLV</b>: vpiši kvoto tik pred začetkom tekme. Če si stavil višjo kvoto od zaključne, je CLV pozitiven — najboljši zgodnji znak, da model res najde vrednost.</li>
    <li>Stave iz predlogov se zaključijo samodejno, ko je rezultat znan; ✓ / ✗ / 0 so za ročni obračun.</li></ul>`,
  hist: `<p>Uradna sled modela: vsak objavljen predlog z rezultatom, ne glede na to, ali si ga odigral.</p>
    <ul><li><b>R</b>: dobljena stava prinese (kvota − 1)R, izgubljena −1R, neveljavna 0.</li>
    <li><b>ROI</b> = skupni R / število stav. <b>Prag</b> = 1 / povprečna kvota — zadetki morajo biti nad njim.</li>
    <li>Predlogi »preveri kvoto« se obračunajo po zahtevani minimalni kvoti, potrjeni po kvoti iz API.</li>
    <li>Ocena modela je smiselna šele po nekaj sto stavah; 30 stav je še vedno večinoma sreča.</li></ul>`,
};
const helpBox = k => `<details class="help"><summary>Kaj vidim tukaj?</summary>${HELP[k]}</details>`;

function whyBox(p) {
  const pc = Math.round(p.p * 100), lm = p.lam_market != null ? ` (${fx(p.lam_market)})` : "";
  const goal = p.market === "TO15"
    ? `Za dobitek mora <b>${esc(p.team)}</b> doseči vsaj 2 gola. Pri pričakovanih ${fx(p.lam)} golih se to zgodi v približno ${pc} % tekem.`
    : `<b>${esc(p.team)}</b> je avtsajder in mora zadeti vsaj enkrat. Pri pričakovanih ${fx(p.lam)} golih se to zgodi v približno ${pc} % tekem.`;
  const form = p.market === "TO15"
    ? `Na zadnjih tekmah na tem prizorišču je dala 2+ gola v ${pct(p.form?.share_2plus, 0)} tekem, nasprotnikova obramba pa ni nadpovprečno zaprta.`
    : `Zadela je na ${pct(p.form?.share_scored, 0)} zadnjih tekem, favorit pa pogosto prejema gole.`;
  const price = p.status === "confirmed"
    ? `Najboljša najdena kvota je ${fx(p.odds)} (${esc(p.book || "stavnica")}), kar je ${sgn(p.edge_best * 100, 1)} % nad pošteno — v povprečju toliko dobička na vsak vložen 1R.`
    : `API kvote ni našel. Odigraj jo le, če tvoja stavnica ponuja vsaj <b>${fx(p.min_odds)}</b> (5 % nad pošteno ${fx(p.fair_odds)} in najmanj 1,50).`;
  return `<details class="why"><summary>Zakaj ta predlog?</summary>
    <p>${goal} Ocena je povprečje modela (${fx(p.lam_model)}) in tega, kar kažejo kvote trga${lm}.</p>
    <p>${form}</p><p>Poštena kvota je 1 / ${pc} % = ${fx(p.fair_odds)}. ${price}</p>
    <p class="muted">Tudi dobra stava izgubi v približno ${100 - pc} % primerov; prednost se pokaže šele na stotinah stav.</p></details>`;
}

/* ------------------------------------------------------------------ DANES */
function renderToday() {
  const el = $("#tab-today");
  const d = S.picks;
  if (!d) { el.innerHTML = `<div class="card empty"><div class="big">⏳</div>Nalagam današnje predloge …</div>`; return; }
  let html = "";
  if (d.demo) html += `<div class="banner">DEMO podatki (sintetične lige). Prvi zagon GitHub Actions jih zamenja z resničnimi.</div>`;
  const dt = new Date(d.date + "T12:00:00").toLocaleDateString("sl-SI", { weekday: "long", day: "numeric", month: "long" });
  const isToday = d.date === localDate();
  const dtShort = new Date(d.date + "T12:00:00").toLocaleDateString("sl-SI", { weekday: "long", day: "numeric", month: "numeric" });
  if (!isToday) html += `<div class="banner"><b>Današnji izbor še ni pripravljen.</b> Prikazan je izbor za ${esc(dtShort)}. Program se zažene vsak dan ob 8:17 in 15:17 (ali ročno v GitHub Actions).</div>`;
  html += `<div class="row"><h2>${isToday ? "Današnji izbor" : "Izbor · " + esc(dtShort)}</h2><span class="chip mk">${d.picks.length} od ${d.rules?.max_picks ?? 6}</span></div>
    <p class="sub">${isToday ? esc(dt.charAt(0).toUpperCase() + dt.slice(1)) + " · " : ""}pregledanih ${d.scanned} tekem, ${d.candidates} kandidatov · kvota od ${fx(d.rules?.min_odds ?? 1.5)}</p>`;
  html += helpBox("today");
  if (!bank) html += `<div class="banner">Nastavi začetni bankroll v zavihku <b>Bankroll</b>, da lahko stave beležiš v R in €.</div>`;
  if (d.status === "stale_data") html += emptyCard("⚠️", "Rezultati niso osveženi", "Varnostni filter je ustavil izbor. Brez svežih podatkov ni stav.");
  else if (!d.picks.length) {
    const nx = d.next_date ? new Date(d.next_date + "T12:00:00").toLocaleDateString("sl-SI", { weekday: "long", day: "numeric", month: "numeric" }) : null;
    html += emptyCard("🧘", `${isToday ? "Danes" : "Ta dan"} 0 predlogov`, `Pregledanih ${d.scanned} tekem, nobena ne izpolnjuje strogih kriterijev. Tudi to je disciplina.${nx ? `<br>Naslednje tekme v razporedu: <b>${esc(nx)}</b>.` : ""}`);
  }
  d.picks.forEach((p, i) => html += pickCard(p, i));
  html += `<p class="muted small">Posodobljeno: ${esc(new Date(d.generated_at).toLocaleString("sl-SI"))} · model ${esc(d.model_version)}</p>`;
  el.innerHTML = html;
  el.querySelectorAll("[data-pick]").forEach(card => {
    const p = d.picks.find(x => x.id === card.dataset.pick);
    const inp = $("input", card), btn = $(".play", card), ev = $(".liveedge", card);
    const upd = () => {
      const k = parseFloat(String(inp.value).replace(",", "."));
      const e = p.p * k - 1;
      const ok = k >= Math.max(MIN_ODDS, p.min_odds - 1e-9);
      ev.innerHTML = isNaN(k) ? "Vpiši kvoto svoje stavnice." : `Pri kvoti ${fx(k)} je pričakovani donos <b class="${e >= 0 ? "pos" : "neg"}">${sgn(e * 100, 1)} %</b> na stavo${ok ? "." : ` · potrebuješ vsaj ${fx(p.min_odds)}`}`;
      btn.disabled = !bank || !ok || already(p.id);
    };
    inp.addEventListener("input", upd); upd();
    card.querySelectorAll(".step").forEach(s => s.addEventListener("click", () => {
      const k = parseFloat(String(inp.value).replace(",", ".")) || p.min_odds;
      inp.value = Math.max(1.01, k + parseFloat(s.dataset.d)).toFixed(2); upd();
    }));
    btn.addEventListener("click", () => { addBet(p, parseFloat(inp.value.replace(",", "."))); renderAll(); });
  });
}
const localDate = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
const already = id => !!bank?.bets.some(b => b.pickId === id);
const emptyCard = (ic, t, s) => `<div class="card empty"><div class="big">${ic}</div><b>${t}</b><p class="muted small">${s}</p></div>`;

const initials = n => String(n).replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/).filter(Boolean).slice(-2).map(w => w[0]).join("").toUpperCase() || "?";
const hue = n => [...String(n)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 17);
function team(name, me) {
  return `<div class="tm${me ? " me" : ""}"><span class="av" style="--h:${hue(name)}">${esc(initials(name))}</span><b>${esc(name)}</b></div>`;
}
function pickCard(p, i = 0) {
  const ko = new Date(p.kickoff).toLocaleTimeString("sl-SI", { hour: "2-digit", minute: "2-digit" });
  const need = p.market === "TO15" ? 2 : 1;
  const st = p.status === "confirmed"
    ? `<span class="chip ok">● Potrjeno · ${esc(p.book || "")}</span>`
    : `<span class="chip warn">● Preveri kvoto</span>`;
  const dots = (p.form?.team || []).map(sc => { const g = parseInt(sc, 10); return `<span class="dot${g >= need ? " hit" : ""}">${esc(sc)}</span>`; }).join("");
  const lamTxt = p.lam_market != null ? `model ${fx(p.lam_model)} · trg ${fx(p.lam_market)}` : `model ${fx(p.lam_model)}`;
  return `<article class="card" style="--i:${i}" data-pick="${esc(p.id)}">
    <div class="pk-top"><span>${esc(p.league_name || p.league)} · ${ko}</span><span class="chip mk">${p.market === "TO15" ? "Team Over 1.5" : "Underdog Over 0.5"}</span></div>
    <div class="teams">${team(p.home, p.side === "H")}<span class="vs">vs</span>${team(p.away, p.side === "A")}</div>
    <div class="pk-main">
      <div class="ring sm pos" style="--p:${Math.round(p.p * 100)}"><div><b>${Math.round(p.p * 100)}%</b><span>verjetnost</span></div></div>
      <div class="pk-sel"><span class="small muted">Stava</span><b>${esc(p.team)} · ${p.market === "TO15" ? "2+ gola" : "vsaj 1 gol"}</b>${st}</div>
    </div>
    <div class="grid3">
      <div class="kpi"><b>${fx(p.fair_odds)}</b><span>poštena kvota</span></div>
      <div class="kpi"><b>${p.odds ? fx(p.odds) : fx(p.min_odds)}</b><span>${p.odds ? "ponujena" : "zahtevana"}</span></div>
      <div class="kpi"><b class="${p.odds ? (p.edge_best >= 0 ? "pos" : "neg") : ""}">${p.odds ? sgn(p.edge_best * 100, 1) + "%" : "—"}</b><span>prednost</span></div>
    </div>
    <div class="dots"><span>Zadnjih 5:</span>${dots}</div>
    <div class="small muted" style="margin-top:6px">Pričakovani goli λ = ${fx(p.lam)} (${lamTxt})</div>
    ${whyBox(p)}
    <div class="oddsrow">
      <button class="step" data-d="-0.05" aria-label="Zmanjšaj kvoto">−</button>
      <input inputmode="decimal" value="${p.odds ? fx(p.odds) : ""}" placeholder="kvota ≥ ${fx(p.min_odds)}" aria-label="Moja kvota">
      <button class="step" data-d="0.05" aria-label="Povečaj kvoto">+</button>
      <button class="btn play">${already(p.id) ? "Dodano ✓" : "Odigraj 1R"}</button>
    </div>
    <div class="liveedge"></div>
  </article>`;
}

/* ------------------------------------------------------------------ KALKULATOR 1R */
const CALC = { bank: 100, n: 60, win: 58, odds: 1.85, months: 12 };
function renderCalc() {
  const el = $("#tab-calc");
  const sl = (k, label, min, max, step, fmt) =>
    `<div class="slider"><div class="row"><span>${label}</span><b id="v-${k}">${fmt(CALC[k])}</b></div>
     <input type="range" min="${min}" max="${max}" step="${step}" value="${CALC[k]}" data-k="${k}" aria-label="${label}"></div>`;
  el.innerHTML = `<h2>Kalkulator 1R</h2><p class="sub">Koliko lahko zraste bankroll pri disciplini 1R.</p>${helpBox("calc")}
   <div class="card">
    ${sl("bank", "Začetni bankroll", 50, 1000, 10, v => v + "R")}
    ${sl("n", "Stav na mesec", 10, 180, 1, v => v)}
    ${sl("win", "Uspešnost zadetkov", 30, 90, 0.5, v => v + " %")}
    ${sl("odds", "Povprečna kvota", 1.5, 4, 0.01, v => Number(v).toFixed(2))}
    ${sl("months", "Obdobje", 1, 36, 1, v => v + " mes.")}
   </div>
   <div class="card" id="calcOut"></div>
   <p class="muted small">Končni bankroll = B₀ × (1 + 0,01 × N × (p·(k−1) − (1−p)))<sup>meseci</sup>. Model predpostavlja, da se dolgoročna uspešnost uresniči; dejanski rezultati nihajo.</p>`;
  el.querySelectorAll("input[type=range]").forEach(r => r.addEventListener("input", () => {
    CALC[r.dataset.k] = parseFloat(r.value);
    $("#v-" + r.dataset.k).textContent = r.dataset.k === "odds" ? CALC.odds.toFixed(2) : r.dataset.k === "win" ? CALC.win + " %" :
      r.dataset.k === "bank" ? CALC.bank + "R" : r.dataset.k === "months" ? CALC.months + " mes." : CALC.n;
    calcOut();
  }));
  calcOut();
}
function simulate({ bank: B, n, win, odds, months }) {
  const p = win / 100, ev = p * (odds - 1) - (1 - p), r = 0.01 * n * ev;
  const comp = [B], fixed = [B];
  for (let m = 1; m <= months; m++) {
    comp.push(Math.max(0, comp[m - 1] * (1 + r)));
    fixed.push(Math.max(0, B * (1 + m * r)));
  }
  return { p, ev, r, comp, fixed, be: 1 / odds };
}
function calcOut() {
  const s = simulate(CALC);
  const fin = s.comp.at(-1), finF = s.fixed.at(-1);
  const eurNote = bank ? ` · ${eur(fin * baseUnit())}` : "";
  $("#calcOut").innerHTML = `
   <div class="big-result"><div><div class="eyebrow">Čez ${CALC.months} mes. z rebalansom 1R</div><b class="${fin >= CALC.bank ? "pos" : "neg"}">${fx(fin, 1)}R</b></div>
     <span class="chip ${fin >= finF ? "ok" : "bad"}">${sgn(fin - finF, 1)}R proti fiksnemu</span></div>
   <div class="grid3">
    <div class="kpi"><b>${fx(finF, 1)}R</b><span>fiksni vložek</span></div>
    <div class="kpi"><b class="${s.r >= 0 ? "pos" : "neg"}">${sgn(s.r * 100, 1)} %</b><span>mesečni donos</span></div>
    <div class="kpi"><b>${sgn(s.ev * 100, 1)} %</b><span>ROI na stavo</span></div>
    <div class="kpi"><b>${pct(s.be)}</b><span>prag (1/kvota)</span></div>
    <div class="kpi"><b>${sgn((CALC.win / 100 - s.be) * 100, 1)} pp</b><span>nad pragom</span></div>
    <div class="kpi"><b>${CALC.n * CALC.months}</b><span>stav skupaj</span></div>
   </div>${chart(s.comp, s.fixed)}
   <div class="legend"><span><i style="background:var(--grad)"></i>Rebalans 1R</span><span><i style="background:var(--mut)"></i>Fiksni vložek</span></div>
   <p class="small muted">${eurNote ? "V evrih: " + eurNote.slice(3) : "Nastavi bankroll, da vidiš znesek v evrih."}</p>`;
}
function chart(a, b) {
  const W = 600, H = 230, P = 38, all = a.concat(b), max = Math.max(...all) * 1.06, min = Math.min(...all, 0);
  const X = i => P + (i / (a.length - 1 || 1)) * (W - P - 10), Y = v => H - 24 - ((v - min) / (max - min || 1)) * (H - 40);
  const path = arr => arr.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join(" ");
  const area = path(a) + ` L${X(a.length - 1).toFixed(1)} ${Y(min).toFixed(1)} L${X(0)} ${Y(min).toFixed(1)} Z`;
  const ticks = [min, (min + max) / 2, max].map(v => `<text x="2" y="${Y(v) + 4}" font-size="12" style="fill:var(--mut)">${Math.round(v)}</text>
     <line x1="${P}" x2="${W - 10}" y1="${Y(v)}" y2="${Y(v)}" style="stroke:var(--line)" stroke-dasharray="2 4"/>`).join("");
  const lx = X(a.length - 1), ly = Y(a.at(-1));
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Krivulja rasti bankrolla">
    <defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF8A3D" stop-opacity=".35"/><stop offset="1" stop-color="#FF8A3D" stop-opacity="0"/></linearGradient>
    <linearGradient id="gl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FF7A45"/><stop offset="1" stop-color="#FFB84D"/></linearGradient></defs>
    ${ticks}<path d="${area}" fill="url(#ga)"/>
    <path d="${path(b)}" fill="none" style="stroke:var(--mut)" stroke-width="2" stroke-dasharray="5 5"/>
    <path d="${path(a)}" fill="none" stroke="url(#gl)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${lx}" cy="${ly}" r="6" fill="#FFB84D" style="stroke:var(--panel)" stroke-width="3"/>
    <text x="${P}" y="${H - 4}" font-size="12" style="fill:var(--mut)">začetek</text>
    <text x="${W - 10}" y="${H - 4}" font-size="12" text-anchor="end" style="fill:var(--mut)">${a.length - 1}. mesec</text></svg>`;
}
function spark(vals) {
  if (vals.length < 2) return "";
  const W = 600, H = 90, min = Math.min(0, ...vals), max = Math.max(0, ...vals);
  const X = i => 4 + i / (vals.length - 1) * (W - 8), Y = v => H - 6 - (v - min) / (max - min || 1) * (H - 12);
  const d = vals.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join(" ");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Kumulativni R modela">
    <line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" style="stroke:var(--line)" stroke-dasharray="2 4"/>
    <path d="${d}" fill="none" stroke="url(#gs)" stroke-width="3" stroke-linejoin="round"/>
    <defs><linearGradient id="gs" x1="0" x2="1"><stop offset="0" stop-color="#FF7A45"/><stop offset="1" stop-color="#FFB84D"/></linearGradient></defs></svg>`;
}

/* ------------------------------------------------------------------ BANKROLL */
function renderBank() {
  const el = $("#tab-bank");
  if (!bank) {
    el.innerHTML = `<h2>Bankroll</h2><p class="sub">Začni s 100R in pusti, da disciplina dela zate.</p>${helpBox("bank")}<div class="card">
      <p>Vpiši začetni znesek v evrih. <b>1R</b> bo 1 % tega zneska in ostane enak do konca meseca.</p>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin:10px 0">${[100, 250, 500, 1000].map(v => `<button class="btn ghost sm" data-preset="${v}">${v} €</button>`).join("")}</div>
      <div class="inline"><input id="startEur" inputmode="decimal" placeholder="npr. 500"><button class="btn" id="startBtn">Začni</button></div>
      <p class="small muted">Podatki ostanejo samo v tem brskalniku (localStorage). Varnostno kopijo lahko kasneje izvoziš.</p></div>`;
    el.querySelectorAll("[data-preset]").forEach(x => x.onclick = () => { $("#startEur").value = x.dataset.preset; });
    $("#startBtn").onclick = () => {
      const v = parseFloat($("#startEur").value.replace(",", "."));
      if (!(v > 0)) return alert("Vpiši pozitiven znesek.");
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

  el.innerHTML = `<h2>Bankroll</h2><p class="sub">Tvoje stave, 1R in mesečni rebalans.</p>${helpBox("bank")}
   <div class="card"><div class="grid3">
     <div class="kpi"><b>${eur(bal)}</b><span>skupaj</span></div>
     <div class="kpi"><b>${eur(mo.unitEur)}</b><span>1R v ${mk}</span></div>
     <div class="kpi"><b class="${totR >= 0 ? "pos" : "neg"}">${sgn(totR, 1)}R</b><span>skupaj R</span></div>
     <div class="kpi"><b class="${monR >= 0 ? "pos" : "neg"}">${sgn(monR, 1)}R</b><span>ta mesec · ${eur(monEur)}</span></div>
     <div class="kpi"><b>${settled.length ? pct(wins / settled.length, 0) : "—"}</b><span>zadetki (${settled.length})</span></div>
     <div class="kpi"><b class="${(avgClv ?? 0) >= 0 ? "pos" : "neg"}">${avgClv == null ? "—" : sgn(avgClv * 100, 1) + " %"}</b><span>povp. CLV</span></div>
   </div></div>
   <h3>Odprte stave (${pending.length})</h3>
   <div class="card list">${pending.length ? pending.map(betRow).join("") : `<p class="muted small">Ni odprtih stav.</p>`}</div>
   <h3>Meseci (rebalans 1R)</h3>
   <div class="card"><table><tr><th>Mesec</th><th>Začetek</th><th>1R</th><th>R</th></tr>
     ${Object.entries(bank.months).sort().reverse().map(([k, m]) => {
       const r = bank.bets.filter(b => b.settledMonth === k).reduce((s, b) => s + (b.pl ?? 0) / b.unitEur, 0);
       return `<tr><td>${k}</td><td>${eur(m.startEur)}</td><td>${eur(m.unitEur)}</td><td class="${r >= 0 ? "pos" : "neg"}">${sgn(r, 1)}</td></tr>`; }).join("")}
   </table></div>
   <h3>Zaključene</h3>
   <div class="card list">${recent.length ? recent.map(betRow).join("") : `<p class="muted small">Še ni zaključenih stav.</p>`}</div>
   <div class="card"><div class="row"><button class="btn ghost sm" id="exp">Izvozi JSON</button>
     <label class="btn ghost sm" style="cursor:pointer;border:1px solid var(--line);border-radius:10px;padding:6px 10px;font-size:12.5px">Uvozi<input type="file" id="imp" accept="application/json" hidden></label>
     <button class="btn ghost sm" id="rst">Ponastavi</button></div></div>`;

  el.querySelectorAll("[data-bet]").forEach(row => {
    const b = bank.bets.find(x => x.id === row.dataset.bet);
    row.querySelectorAll("[data-st]").forEach(btn => btn.onclick = () => { settleBet(b, btn.dataset.st); renderAll(); });
    const ci = $("input", row);
    if (ci) ci.onchange = () => { b.closing = parseFloat(ci.value.replace(",", ".")) || null; saveBank(bank); renderAll(); };
  });
  $("#exp").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(bank, null, 1)], { type: "application/json" }));
    a.download = `goalcompound-bankroll-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  };
  $("#imp").onchange = async e => {
    try { const b = JSON.parse(await e.target.files[0].text()); if (!b.bets || !b.months) throw 0; bank = b; saveBank(bank); renderAll(); }
    catch { alert("Datoteka ni veljaven izvoz GoalCompound."); }
  };
  $("#rst").onclick = () => { if (confirm("Izbrišem bankroll in vse stave v tem brskalniku?")) { localStorage.removeItem(LS_KEY); bank = null; renderAll(); } };
}
function betRow(b) {
  const r = b.pl != null ? b.pl / b.unitEur : null;
  const right = b.status === "pending"
    ? `<span style="display:flex;gap:6px;flex-shrink:0"><button class="btn sm" data-st="won">✓</button> <button class="btn ghost sm" data-st="lost">✗</button> <button class="btn ghost sm" data-st="void">0</button></span>`
    : `<b class="${r >= 0 ? "pos" : "neg"}">${sgn(r, 2)}R</b>`;
  return `<div class="item" data-bet="${esc(b.id)}"><div class="row"><div><b>${esc(b.label)}</b><div class="small muted">${esc(b.sel)} · ${fx(b.odds)} · ${eur(b.stakeEur)} · ${esc(b.date)}</div></div>${right}</div>
    <div class="inline small"><span class="muted">Zaključna kvota (CLV)</span><input style="max-width:110px;padding:6px" inputmode="decimal" value="${b.closing ?? ""}" placeholder="—">
    ${b.closing > 1 ? `<span class="${b.odds / b.closing - 1 >= 0 ? "pos" : "neg"}">${sgn((b.odds / b.closing - 1) * 100, 1)} %</span>` : ""}</div></div>`;
}

/* ------------------------------------------------------------------ ZGODOVINA (uradna sled modela) */
function renderHist() {
  const el = $("#tab-hist");
  const H = S.history.slice();
  const done = H.filter(h => h.result === "won" || h.result === "lost");
  const stat = arr => {
    const w = arr.filter(h => h.result === "won").length, R = arr.reduce((s, h) => s + (h.r || 0), 0);
    return { n: arr.length, w, R, hit: arr.length ? w / arr.length : null, roi: arr.length ? R / arr.length : null,
      odds: arr.length ? arr.reduce((s, h) => s + h.ref_odds, 0) / arr.length : null };
  };
  const all = stat(done), conf = stat(done.filter(h => h.status === "confirmed"));
  const byM = {}; for (const h of done) (byM[h.date.slice(0, 7)] ||= []).push(h);
  const byMk = { TO15: stat(done.filter(h => h.market === "TO15")), UD05: stat(done.filter(h => h.market === "UD05")) };
  el.innerHTML = `<h2>Zgodovina modela</h2><p class="sub">Vsak objavljen predlog z rezultatom.</p>${helpBox("hist")}
   ${S.picks?.demo ? `<div class="banner">DEMO zgodovina na sintetičnih podatkih.</div>` : ""}
   <div class="card"><div class="big-result"><div><div class="eyebrow">Skupni rezultat modela</div><b class="${all.R >= 0 ? "pos" : "neg"}">${sgn(all.R, 1)}R</b></div><span class="chip">${all.n} stav</span></div>
   ${spark(done.reduce((acc, h) => (acc.push((acc.at(-1) || 0) + (h.r || 0)), acc), [0]))}
   <div class="grid3">
    <div class="kpi"><b>${all.n}</b><span>obračunanih</span></div>
    <div class="kpi"><b>${pct(all.hit, 0)}</b><span>zadetkov</span></div>
    <div class="kpi"><b>${conf.n}</b><span>potrjenih</span></div>
    <div class="kpi"><b>${all.roi == null ? "—" : sgn(all.roi * 100, 1) + " %"}</b><span>ROI</span></div>
    <div class="kpi"><b>${fx(all.odds)}</b><span>povp. kvota</span></div>
    <div class="kpi"><b>${all.odds ? pct(1 / all.odds, 0) : "—"}</b><span>prag</span></div>
   </div><p class="small muted">Samo potrjeni (kvota iz API): ${conf.n} stav · ${sgn(conf.R, 1)}R. Predlogi "preveri kvoto" se obračunajo po zahtevani minimalni kvoti.</p></div>
   <h3>Po trgih</h3><div class="card"><table><tr><th>Trg</th><th>Stave</th><th>Zadetki</th><th>R</th><th>ROI</th></tr>
    ${Object.entries(byMk).map(([k, s]) => `<tr><td>${k === "TO15" ? "Team Over 1.5" : "Underdog Over 0.5"}</td><td>${s.n}</td><td>${pct(s.hit, 0)}</td><td class="${s.R >= 0 ? "pos" : "neg"}">${sgn(s.R, 1)}</td><td>${s.roi == null ? "—" : sgn(s.roi * 100, 1) + " %"}</td></tr>`).join("")}
   </table></div>
   <h3>Po mesecih</h3><div class="card"><table><tr><th>Mesec</th><th>Stave</th><th>Zadetki</th><th>R</th></tr>
    ${Object.entries(byM).sort().reverse().map(([m, a]) => { const s = stat(a); return `<tr><td>${m}</td><td>${s.n}</td><td>${pct(s.hit, 0)}</td><td class="${s.R >= 0 ? "pos" : "neg"}">${sgn(s.R, 1)}</td></tr>`; }).join("")}
   </table></div>
   <h3>Zadnji predlogi</h3><div class="card list">
    ${H.slice(-40).reverse().map(h => `<div class="item"><div class="row"><div><b>${esc(h.home)} – ${esc(h.away)}</b>
      <div class="small muted">${esc(h.date)} · ${esc(h.team)} ${h.market === "TO15" ? "TO 1.5" : "UD 0.5"} · @${fx(h.ref_odds)}${h.score ? " · " + esc(h.score) : ""}</div></div>
      ${h.result === "pending" ? `<span class="chip">odprto</span>` : h.result === "void" ? `<span class="chip">void</span>` :
        `<b class="${h.r >= 0 ? "pos" : "neg"}">${sgn(h.r, 2)}R</b>`}</div></div>`).join("") || `<p class="muted small">Ni podatkov.</p>`}
   </div>`;
}

/* ------------------------------------------------------------------ zagon */
function renderAll() { renderHeader(); renderToday(); renderCalc(); renderBank(); renderHist(); }

async function getJSON(path) {
  const r = await fetch(path + "?t=" + Date.now(), { cache: "no-store" });
  if (!r.ok) throw new Error(path + " " + r.status);
  return r.json();
}
async function loadData() {
  try {
    const [p, h, m] = await Promise.all([getJSON("data/daily_picks.json"), getJSON("data/history.json"), getJSON("data/meta.json").catch(() => ({}))]);
    S.picks = p; S.history = h; S.meta = m;
    autoSettle();
  } catch (e) {
    S.picks = { date: new Date().toISOString().slice(0, 10), picks: [], status: "stale_data", scanned: 0, candidates: 0, generated_at: new Date().toISOString(), model_version: "—" };
    console.warn(e);
  }
  renderAll();
}

document.querySelectorAll("nav.bottom button").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll("nav.bottom button").forEach(x => x.classList.toggle("on", x === b));
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.id === "tab-" + b.dataset.tab));
  window.scrollTo(0, 0);
}));

const gd = $("#guide");
$("#guideBtn").addEventListener("click", () => { gd.hidden = false; gd.scrollTop = 0; });
$("#guideClose").addEventListener("click", () => { gd.hidden = true; });
document.addEventListener("keydown", e => { if (e.key === "Escape") gd.hidden = true; });
tickCountdown(); setInterval(tickCountdown, 30000);
renderAll(); loadData();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
