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
