/* GoalCompound – moja statistika in jutranji pregled */
/* ---------- moja statistika: pojavi se po prvi zaključeni igrani ali spremljani stavi ---------- */
function myStats() {
  if (!bank || isDemo()) return null;
  const byId = new Map(S.history.map(h => [h.id, h]));
  const played = bank.bets.filter(b => b.status === "won" || b.status === "lost")
    .map(b => ({ date: b.date, won: b.status === "won", r: b.pl / b.unitEur }));
  const tracked = shadow.map(x => ({ x, h: byId.get(x.pickId) })).filter(({ h }) => h && (h.result === "won" || h.result === "lost"))
    .map(({ x, h }) => ({ date: h.date, won: h.result === "won", r: h.result === "won" ? x.odds - 1 : -1 }));
  if (!played.length && !tracked.length) return null;
  const sum = a => ({ n: a.length, wins: a.filter(v => v.won).length, R: a.reduce((s, v) => s + v.r, 0) });
  return { played: sum(played), tracked: sum(tracked), since: [...played, ...tracked].map(v => v.date).sort()[0] };
}
function myCard() {
  const s = myStats(); if (!s) return "";
  const p = s.played, k = s.tracked;
  return `<div class="card mine">${ch("wallet", t("mineH"), `<span class="chip mineChip">${t("since", dShort(s.since))}</span>`)}
    <div class="grid3">
      <div class="kpi"><b class="${p.R >= 0 ? "pos" : "neg"}">${p.n ? sgn(p.R, 2) + "R" : "—"}</b><span>${t("mineR", p.n)}</span></div>
      <div class="kpi"><b>${p.n ? pct(p.wins / p.n, 0) : "—"}</b><span>${t("hit")}</span></div>
      <div class="kpi"><b>${p.n ? sgn(p.R / p.n * 100, 1) + " %" : "—"}</b><span>${t("roi")}</span></div>
    </div>
    ${k.n ? `<p class="small muted" style="margin:10px 0 0">${t("mineT", k.n, k.wins, sgn(k.R, 2))}</p>` : ""}</div>`;
}

/* ---------- jutranji pregled ---------- */
const QUOTES = {
  sl: ["»Počasi se daleč pride.«", "»Zrno do zrna pogača, kamen na kamen palača.«", "»Tisoč milj dolga pot se začne z enim korakom.« – Laozi", "»Rim ni bil zgrajen v enem dnevu.«", "»Kdor ne ve, kam pluje, mu noben veter ni ugoden.« – Seneka"],
  en: ["“Slow and steady wins the race.”", "“Little strokes fell great oaks.” – Franklin", "“A journey of a thousand miles begins with a single step.” – Laozi", "“Rome wasn’t built in a day.”", "“No wind favours one who has no port in mind.” – Seneca"],
};
function morningCard() {
  if (isDemo() || !S.picks) return "";
  const now = new Date(), today = localDate(now), yd = new Date(now); yd.setDate(yd.getDate() - 1);
  const res = S.history.filter(h => h.date === localDate(yd) && (h.result === "won" || h.result === "lost"));
  const played = res.filter(h => h.status === "confirmed"), tracked = res.length - played.length;
  const R = played.reduce((s, h) => s + (h.r || 0), 0);
  const fresh = S.picks.date === today, picks = fresh ? (S.picks.picks || []) : [];
  const odds = picks.map(p => p.min_odds).filter(Boolean).sort((a, b) => a - b);
  const lines = [res.length ? t("mY", played.length, played.filter(h => h.result === "won").length, sgn(R, 2), tracked) : t("mY0")];
  if (bank) {
    const m = bank.bets.filter(b => b.settledMonth === monthKey()).reduce((s, b) => s + (b.pl ?? 0), 0);
    lines.push(t("mBank", eur(balance()), (m > 0 ? "+" : "") + eur(m)));
  }
  lines.push(!fresh ? t("mWait") : picks.length ? t("mT", picks.length, odds.length ? `${ox(odds[0])}–${ox(odds.at(-1))}` : "—", bank ? eur(unitNow()) : "") : t("mT0"));
  const mood = fresh && !picks.length ? t("mNone") : played.length && R > 0 ? t("mWin") : played.length && R < 0 ? t("mLoss") : t("mFlat");
  const q = QUOTES[LANG] || QUOTES.sl, i = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5) % q.length;
  return `<div class="card morning"><b>${t("mH")}</b>${lines.map(l => `<p>${l}</p>`).join("")}<p class="mood">${mood} <em>${t("marathon")}</em></p><p class="small muted">${q[i]}</p></div>`;
}

/* ---------- prvi koraki: kratek pozdrav za nove uporabnike (ponovno odpre se pod »?«) ---------- */
const WELCOME = {
  sl: { h: "Dobrodošli v GoalCompound", step: (a, b) => `${a} / ${b}`, next: "Naprej", back: "Nazaj", skip: "Preskoči",
    s: [["Predlog", "Vsako jutro model izbere nekaj stav na gole. Pri vsaki vidiš <b>zahtevano kvoto</b> – najnižjo, pri kateri se stava še splača."],
        ["Tvoja kvota", "Pri svoji stavnici poišči isto stavo in vpiši njeno kvoto. Ko doseže zahtevano, se odklene gumb <b>Odigraj 1R</b>."],
        ["Igrano ali spremljano", "<b>Igrano</b>: vložiš 1R, stava gre v tvojo Denarnico. <b>Spremljano</b>: brez denarja, samo beležiš izid – ko kvota ni dovolj visoka."],
        ["1R in dolga pot", "1R je 1 % Denarnice in ves mesec ostane enak; 1. v mesecu se preračuna. Rezultat pokažejo šele stotine stav. Maraton, ne šprint."]],
    bank: "Nastavi Denarnico", picks: "Na današnje stave", tour: "Podroben vodič (1 min)", cta: "Prvi koraki", ctaS: "4 kratke kartice" },
  en: { h: "Welcome to GoalCompound", step: (a, b) => `${a} / ${b}`, next: "Next", back: "Back", skip: "Skip",
    s: [["The pick", "Every morning the model selects a few goal bets. Each shows the <b>required odds</b> – the lowest price at which the bet is still worth it."],
        ["Your odds", "Find the same bet at your bookmaker and enter its odds. Once they reach the required odds, <b>Play 1R</b> unlocks."],
        ["Played or tracked", "<b>Played</b>: you stake 1R and the bet goes to your Wallet. <b>Tracked</b>: no money, you just log the result – when the odds are too low."],
        ["1R and the long run", "1R is 1% of your Wallet and stays the same all month; it is recalculated on the 1st. Only hundreds of bets show the result. A marathon, not a sprint."]],
    bank: "Set up your Wallet", picks: "Go to today's picks", tour: "Detailed guide (1 min)", cta: "First steps", ctaS: "4 short cards" },
};
const W = () => WELCOME[LANG] || WELCOME.sl;
const welcomeCta = () => `<div class="tourCta"><div><b>${W().cta}</b><span>${W().ctaS}</span></div><button class="btn sm" data-welcome>${W().next}</button></div>`;
function showWelcome() {
  document.getElementById("welcome")?.remove();
  try { localStorage.setItem("gc.welcome", "1"); localStorage.setItem("gc.tour", "1"); } catch {}
  $("#toastBox").innerHTML = "";
  const m = document.createElement("div"); m.className = "sheet"; m.id = "welcome"; m.style.zIndex = 110; m.setAttribute("role", "dialog");
  let i = 0;
  const draw = () => {
    const w = W(), n = w.s.length, [ti, tx] = w.s[i], last = i === n - 1;
    m.innerHTML = `<div class="in wbox"><div class="row"><span class="wstep">${w.h}</span><button class="btn ghost sm" data-w="x">${last ? t("close") : w.skip}</button></div>
      <div class="wcard" key="${i}"><span class="wn">${i + 1}</span><h2>${ti}</h2><p>${tx}</p></div>
      <div class="wdots">${w.s.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div>
      ${last ? `<div class="wbtns"><button class="btn" data-w="go">${bank ? w.picks : w.bank} ${ICON.arrow}</button><button class="btn ghost" data-tour>${w.tour}</button></div>`
        : `<div class="wbtns row"><button class="btn ghost" data-w="back" ${i ? "" : "disabled"}>${w.back}</button><button class="btn" data-w="next">${w.next} ${ICON.arrow}</button></div>`}</div>`;
  };
  m.addEventListener("click", e => {
    if (e.target === m) return m.remove();
    if (e.target.closest("[data-tour]")) return m.remove();
    const a = e.target.closest("[data-w]")?.dataset.w; if (!a) return;
    if (a === "next") { i++; draw(); } else if (a === "back") { i = Math.max(0, i - 1); draw(); }
    else if (a === "go") { m.remove(); go(bank ? "today" : "bank"); }
    else m.remove();
  });
  document.addEventListener("keydown", function k(e) { if (!document.body.contains(m)) return document.removeEventListener("keydown", k); if (e.key === "Escape") m.remove(); if (e.key === "ArrowRight" && i < W().s.length - 1) { i++; draw(); } if (e.key === "ArrowLeft" && i) { i--; draw(); } });
  draw(); document.body.appendChild(m);
}
document.addEventListener("click", e => { if (e.target.closest("[data-welcome]")) { e.target.closest(".sheet")?.setAttribute("hidden", ""); showWelcome(); } });

/* ---------- Stave: samo igralčeve stave (igrane in spremljane), ločeno od skupne statistike GoalCompounda ---------- */
let betsPer = "today";
function myBets(per) {
  const byId = new Map(S.history.map(h => [h.id, h]));
  const pl = (bank?.bets || []).filter(b => b.pickId !== undefined && inPeriod(b.date, per)).map(b => ({
    label: b.label, sel: b.sel, book: b.book, odds: b.odds, date: b.date, res: b.status, kind: "pl", h: byId.get(b.pickId),
    r: b.pl != null ? b.pl / b.unitEur : null, eur: b.pl }));
  const tr = shadow.filter(x => inPeriod(x.date, per)).map(x => {
    const res = byId.get(x.pickId)?.result || "pending";
    return { label: x.label, sel: x.sel, book: x.book, odds: x.odds, date: x.date, res, kind: "tr", h: byId.get(x.pickId),
      r: res === "won" ? x.odds - 1 : res === "lost" ? -1 : res === "void" ? 0 : null };
  });
  const sum = a => { const d = a.filter(v => v.res === "won" || v.res === "lost");
    return { n: a.length, open: a.filter(v => v.res === "pending").length, done: d.length, wins: d.filter(v => v.res === "won").length,
      R: a.reduce((s, v) => s + (v.r ?? 0), 0), eur: a.reduce((s, v) => s + (v.eur ?? 0), 0) }; };
  return { pl, tr, sp: sum(pl), st: sum(tr) };
}
function renderBets() {
  const el = document.getElementById("tab-bets"); if (!el) return;
  const { pl, tr, sp, st } = myBets(betsPer);
  const pers = [["today", "perToday"], ["week", "perWeek"], ["month", "perMonth"], ["all", "perAll"]];
  const det = v => {
    const h = v.h, k = +v.odds, req = h ? Math.max(MIN_ODDS, h.min_odds || 0) : null;
    if (!h || !h.p || !k) return `<div class="rcDet small muted">${t("detNoOdds", req ? ox(req) : "—")}</div>`;
    const e = h.p * k - 1, ok = k >= req - 1e-9;
    return `<div class="rcDet"><div><span>${t("detOdds")}</span><b class="mono">${ox(k)}</b></div><div><span>${t("detEdge")}</span><b class="mono ${e >= 0 ? "pos" : "neg"}">${sgn(e * 100, 1)} %</b></div><div><span>${t("detReq")}</span><b class="mono">${ox(req)}</b></div><div><span>${t("detVerdict")}</span><b class="${ok ? "pos" : "neg"}">${ok ? t("detOk") : t("detNo")}</b></div></div>`;
  };
  const row = v => {
    const h = v.h, sc = h?.score ? ` · <b style="color:var(--${v.res === "won" ? "pos" : v.res === "lost" ? "bad" : "gold"})">${esc(h.score)}</b>` : "";
    const right = v.res === "pending" ? `<span class="chip">${t("openTag")}</span>`
      : v.res === "void" ? `<span class="chip">void</span>`
      : `<span style="text-align:right"><b class="mono ${v.r >= 0 ? "pos" : "neg"}">${sgn(v.r, 2)}R</b><div><span class="tag ${v.kind === "pl" ? "play" : "trk"}">${v.kind === "pl" ? "● " + t("playedTag") : t("observed")}</span></div></span>`;
    return `<details class="item rc ${v.res === "pending" ? "i-op" : v.kind === "pl" ? "i-pl" : "i-tr"}"><summary><div class="row"><div style="display:flex;gap:10px;align-items:center">${h ? av(h.team, "sm") : ""}<div><b>${esc(h ? `${h.home} – ${h.away}` : v.label)}</b>
      <div class="small muted">${esc(v.date)} · ${esc(noUD(v.sel || ""))} · <span class="mono">@${ox(v.odds)}</span>${v.book ? " · " + esc(v.book) : ""}${sc}</div></div></div>${right}</div></summary>${det(v)}</details>`;
  };
  const box = (cls, h, x, eurOn) => `<div class="card mb-s ${cls}"><div class="row"><b>${h}</b><span class="chip">${x.n}</span></div>
    <div class="grid3">
      <div class="kpi"><b class="${x.R >= 0 ? "pos" : "neg"}">${x.done ? sgn(x.R, 2) + "R" : "—"}</b><span>${eurOn && x.done ? eur(x.eur) : t("mbR")}</span></div>
      <div class="kpi"><b>${x.done ? pct(x.wins / x.done, 0) : "—"}</b><span>${t("hit")} · ${x.wins}/${x.done}</span></div>
      <div class="kpi"><b>${x.open}</b><span>${t("pOpen")}</span></div>
    </div></div>`;
  el.innerHTML = `${demoStrip()}<h2>${t("mbH")}</h2><p class="sub">${t("mbS")}</p>
    <div class="perTabs" role="tablist">${pers.map(([k, l]) => `<button class="perTab${k === betsPer ? " on" : ""}" data-bper="${k}" role="tab" aria-selected="${k === betsPer}">${t(l)}</button>`).join("")}</div>
    ${!bank ? `<div class="banner">${t("needBank")} <button class="btn sm" data-go="bank" style="margin-left:8px">${t("nav.bank")}</button></div>` : ""}
    <div class="mb-g">${box("is-pl", t("mbPl"), sp, true)}${box("is-tr", t("mbTr"), st, false)}</div>
    ${reportBox()}
    ${!pl.length && !tr.length ? emptyCard("calm", t("mbNone"), `<button class="btn sm" data-go="today">${t("mbGo")}</button>`) : ""}
    ${pl.length ? `<h3 class="sec">${t("mbPl")} (${pl.length})</h3><div class="card list">${pl.slice().reverse().map(row).join("")}</div>` : ""}
    ${tr.length ? `<h3 class="sec">${t("mbTr")} (${tr.length})</h3><div class="card list">${tr.slice().reverse().map(row).join("")}</div>` : ""}
    <p class="muted small" style="margin-top:14px">${t("mbNote")}</p>`;
}
document.addEventListener("click", e => { const b = e.target.closest("[data-bper]"); if (b) { betsPer = b.dataset.bper; renderBets(); } });

/* ---------- Mesečno poročilo (PDF, zaklenjeno): samo igralčevi podatki, ustvari se na napravi ---------- */
const RPT_T = {
  sl: { h: "Mesečno poročilo (PDF)", s: "Tvoja banka, igrane in spremljane stave izbranega meseca v urejenem, zaklenjenem PDF.", btn: "Izvozi PDF", busy: "Pripravljam …", err: "Izvoz ni uspel. Preveri povezavo in poskusi znova.", ok: "Poročilo je shranjeno ✓", noBank: "Za poročilo najprej nastavi Denarnico." },
  en: { h: "Monthly report (PDF)", s: "Your bankroll, played and tracked bets for the chosen month in a tidy, locked PDF.", btn: "Export PDF", busy: "Preparing …", err: "Export failed. Check your connection and try again.", ok: "Report saved ✓", noBank: "Set up your Wallet first to export a report." },
};
const rt = k => (RPT_T[LANG] || RPT_T.sl)[k];
const rptMonths = () => {
  const s = new Set([monthKey()]);
  (bank?.bets || []).forEach(b => b.date && s.add(b.date.slice(0, 7)));
  shadow.forEach(x => x.date && s.add(x.date.slice(0, 7)));
  return [...s].sort().reverse();
};
const rptLabel = m => { const d = new Date(m + "-15T12:00:00").toLocaleDateString(LOC(), { month: "long", year: "numeric" }); return d.charAt(0).toUpperCase() + d.slice(1); };
function reportBox() {
  return `<div class="card rpt"><div class="row" style="gap:10px;flex-wrap:wrap"><div style="flex:1;min-width:200px"><b>${rt("h")}</b><div class="small muted">${bank ? rt("s") : rt("noBank")}</div></div>
    <div class="rpt-f"><select class="rpt-m" aria-label="${rt("h")}">${rptMonths().map(m => `<option value="${m}">${esc(rptLabel(m))}</option>`).join("")}</select>
    <button class="btn sm" data-rpt ${bank ? "" : "disabled"}>${rt("btn")}</button></div></div><div class="small muted rpt-msg"></div></div>`;
}
let RPT_ASSETS = null;
const loadScript = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
const toB64 = buf => { let s = ""; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); };
async function rptAssets() {
  if (RPT_ASSETS) return RPT_ASSETS;
  if (!window.jspdf) await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.2/jspdf.umd.min.js");
  if (!window.gcReport) await loadScript("report/report.js");
  const f = n => fetch(`report/PlusJakartaSans_${n}.ttf`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(toB64);
  const [reg, bold, xbold, logo] = await Promise.all([f("400Regular"), f("700Bold"), f("800ExtraBold"),
    fetch("icons/icon-192.png").then(r => r.arrayBuffer()).then(b => "data:image/png;base64," + toB64(b))]);
  return (RPT_ASSETS = { reg, bold, xbold, logo });
}
function rptData(m) {
  const byId = new Map(S.history.map(h => [h.id, h]));
  const split = l => { const [a, b] = String(l || "").split(" – "); return [a || "—", b || ""]; };
  const sel = s => String(s || "").replace("Team Over 0.5", LANG === "en" ? "over 0.5" : "nad 0,5").replace("Team Over 1.5", LANG === "en" ? "over 1.5" : "nad 1,5");
  const bets = [];
  (bank?.bets || []).filter(b => b.date?.slice(0, 7) === m).forEach(b => { const h = byId.get(b.pickId), [home, away] = split(b.label);
    bets.push({ date: b.date, home, away, sel: sel(b.sel), book: b.book, odds: +b.odds, res: b.status, kind: "pl", league: h?.league_name || h?.league || "—", eur: b.pl }); });
  shadow.filter(x => x.date?.slice(0, 7) === m).forEach(x => { const h = byId.get(x.pickId), [home, away] = split(x.label);
    bets.push({ date: x.date, home, away, sel: sel(x.sel), book: x.book, odds: +x.odds, res: h?.result || "pending", kind: "tr", league: h?.league_name || h?.league || "—", eur: null }); });
  const mo = bank?.months?.[m] || {}, start = mo.startEur ?? bank?.startEur ?? 0;
  const end = start + (bank?.bets || []).filter(b => (b.settledMonth || b.month || b.date?.slice(0, 7)) === m).reduce((s, b) => s + (b.pl ?? 0), 0);
  const u = authUser();
  return { player: u?.name || u?.full_name || u?.email || "—", month: m, exported: new Date(),
    bank: { start, end: m === monthKey() ? balance() : end, unit: mo.unitEur ?? start / 100, cur: "€" }, bets };
}
async function exportReport(btn) {
  const box = btn.closest(".rpt"), msg = box.querySelector(".rpt-msg"), m = box.querySelector(".rpt-m").value;
  btn.disabled = true; const lbl = btn.textContent; btn.textContent = rt("busy"); msg.textContent = "";
  try {
    const A = await rptAssets(), doc = gcReport(window.jspdf.jsPDF, A, rptData(m), LANG);
    const a = document.createElement("a"); a.href = URL.createObjectURL(doc.output("blob"));
    a.download = `GoalCompound-${LANG === "en" ? "report" : "porocilo"}-${m}.pdf`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000); msg.textContent = rt("ok");
  } catch (e) { console.warn(e); msg.textContent = rt("err"); }
  btn.disabled = false; btn.textContent = lbl;
}
document.addEventListener("click", e => { const b = e.target.closest("[data-rpt]"); if (b && !b.disabled) exportReport(b); });
