/* GoalCompound – mesečno poročilo igralca (PDF, zaklenjeno). Deluje v brskalniku in v Node (jsPDF 2.5).
   gcReport(jsPDF, assets, data, lang) -> jsPDF dokument
   assets = { reg, bold, xbold: base64 TTF Plus Jakarta Sans, logo: dataURL PNG }
   data = { player, month:"2026-12", exported: Date, bank:{start,end,unit,cur:"€"}, bets:[{date,home,away,sel,book,odds,res,kind:"pl"|"tr",league,eur}] } */
(function (root) {
  const L = {
    sl: { title: "Mesečno poročilo", sub: "Osebna evidenca stav", player: "Igralec", period: "Obdobje", exp: "Izvoženo",
      kEnd: "Banka konec meseca", kChg: "Sprememba", kR: "Rezultat igranih", kHit: "Zadetki igranih",
      bankH: "Banka", bStart: "Začetek meseca", bEnd: "Konec meseca", bUnit: "Vložek 1R", bDiff: "Razlika",
      plH: "Igrane stave (1R)", trH: "Spremljane (brez denarja)", n: "Stav", wl: "Zmage / porazi", hit: "Zadetki", R: "Rezultat",
      eur: "V evrih", roi: "Donos (ROI)", avg: "Povp. kvota", open: "Odprte",
      curveH: "Potek meseca (igrane, kumulativno R)", lgH: "Po ligah", bandH: "Po pasovih kvot", league: "Liga", band: "Pas",
      listH: "Vse stave v mesecu", cols: ["Datum", "Tekma", "Stava", "Stavnica", "Kvota", "Izid", "R", "€"],
      kind: { pl: "igrano", tr: "spremljano" }, res: { won: "zadeto", lost: "zgrešeno", void: "void", pending: "odprto" },
      foot: "GoalCompound by RAXDEV · osebna evidenca, ni finančni nasvet · dokument je zaklenjen za urejanje", page: (a, b) => `stran ${a}/${b}`,
      none: "V tem mesecu ni stav.", months: ["januar", "februar", "marec", "april", "maj", "junij", "julij", "avgust", "september", "oktober", "november", "december"] },
    en: { title: "Monthly report", sub: "Personal betting record", player: "Player", period: "Period", exp: "Exported",
      kEnd: "Bankroll at month end", kChg: "Change", kR: "Played result", kHit: "Played hit rate",
      bankH: "Bankroll", bStart: "Start of month", bEnd: "End of month", bUnit: "Stake 1R", bDiff: "Difference",
      plH: "Played bets (1R)", trH: "Tracked (no money)", n: "Bets", wl: "Won / lost", hit: "Hit rate", R: "Result",
      eur: "In euros", roi: "Return (ROI)", avg: "Avg. odds", open: "Open",
      curveH: "Month progress (played, cumulative R)", lgH: "By league", bandH: "By odds band", league: "League", band: "Band",
      listH: "All bets this month", cols: ["Date", "Match", "Bet", "Bookmaker", "Odds", "Result", "R", "€"],
      kind: { pl: "played", tr: "tracked" }, res: { won: "won", lost: "lost", void: "void", pending: "open" },
      foot: "GoalCompound by RAXDEV · personal record, not financial advice · document locked for editing", page: (a, b) => `page ${a}/${b}`,
      none: "No bets this month.", months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] },
  };
  const C = { ink: [17, 19, 22], mut: [110, 116, 124], line: [226, 229, 233], soft: [246, 247, 249], dark: [11, 11, 11], acc: [47, 191, 91], bad: [214, 59, 59], gold: [196, 150, 40] };
  const BANDS = [[0, 1.35], [1.35, 1.40], [1.40, 1.50], [1.50, 1.60], [1.60, 1.80], [1.80, 2.00], [2.00, 99]];

  function stats(a) {
    const d = a.filter(b => b.res === "won" || b.res === "lost"), w = d.filter(b => b.res === "won").length;
    const R = a.reduce((s, b) => s + (b.res === "won" ? b.odds - 1 : b.res === "lost" ? -1 : 0), 0);
    const eur = a.reduce((s, b) => s + (b.eur || 0), 0);
    return { n: a.length, d: d.length, w, l: d.length - w, hit: d.length ? w / d.length : null, R, eur,
      roi: d.length ? R / d.length : null, avg: a.length ? a.reduce((s, b) => s + b.odds, 0) / a.length : null, open: a.filter(b => b.res === "pending").length };
  }

  function gcReport(jsPDF, A, D, lang) {
    const t = L[lang] || L.sl, cur = D.bank?.cur || "€";
    const doc = new jsPDF({ unit: "mm", format: "a4", compress: true,
      encryption: { userPassword: "", ownerPassword: "gc-" + Math.random().toString(36).slice(2) + Date.now(), userPermissions: ["print"] } });
    doc.addFileToVFS("pj-r.ttf", A.reg); doc.addFont("pj-r.ttf", "PJ", "normal");
    doc.addFileToVFS("pj-b.ttf", A.bold); doc.addFont("pj-b.ttf", "PJ", "bold");
    doc.addFileToVFS("pj-x.ttf", A.xbold); doc.addFont("pj-x.ttf", "PJX", "normal");
    doc.setProperties({ title: `GoalCompound – ${t.title} ${D.month}`, author: "GoalCompound by RAXDEV", creator: "GoalCompound" });
    const W = 210, M = 16, CW = W - 2 * M;
    const fx = (x, n = 2) => x == null ? "—" : x.toLocaleString(lang === "en" ? "en-GB" : "sl-SI", { minimumFractionDigits: n, maximumFractionDigits: n });
    const sg = (x, n = 2) => x == null ? "—" : (x > 0 ? "+" : x < 0 ? "−" : "") + fx(Math.abs(x), n);
    const pc = x => x == null ? "—" : fx(x * 100, 0) + " %";
    const money = x => fx(x) + " " + cur;
    const col = c => doc.setTextColor(...c), fill = c => doc.setFillColor(...c), draw = c => doc.setDrawColor(...c);
    const txt = (s, x, y, o = {}) => { doc.setFont(o.x ? "PJX" : "PJ", o.x ? "normal" : o.b ? "bold" : "normal"); doc.setFontSize(o.s || 9); col(o.c || C.ink); doc.text(String(s), x, y, { align: o.a || "left", maxWidth: o.w }); };
    const [yy, mm] = D.month.split("-").map(Number);
    const monthName = t.months[mm - 1] + " " + yy, last = new Date(yy, mm, 0).getDate();
    const bets = (D.bets || []).filter(b => b.date.slice(0, 7) === D.month).sort((a, b) => a.date.localeCompare(b.date));
    const pl = bets.filter(b => b.kind === "pl"), tr = bets.filter(b => b.kind === "tr"), sp = stats(pl), st = stats(tr);
    const bank = D.bank || {}, diff = (bank.end ?? 0) - (bank.start ?? 0);

    // ---------- glava
    fill(C.dark); doc.rect(0, 0, W, 50, "F");
    fill(C.acc); doc.rect(0, 50, W, 1.2, "F");
    if (A.logo) doc.addImage(A.logo, "PNG", M, 11, 15, 15);
    txt("GoalCompound", M + 19, 17.5, { x: 1, s: 13, c: [255, 255, 255] });
    txt("by RAXDEV", M + 19, 23, { b: 1, s: 7.5, c: [160, 166, 172] });
    txt(t.title, W - M, 17.5, { x: 1, s: 17, c: [255, 255, 255], a: "right" });
    txt(monthName.charAt(0).toUpperCase() + monthName.slice(1), W - M, 24.5, { b: 1, s: 10, c: C.acc, a: "right" });
    const meta = [[t.player, D.player || "—"], [t.period, `1.–${last}. ${mm}. ${yy}`], [t.exp, D.exported.toLocaleString(lang === "en" ? "en-GB" : "sl-SI", { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })]];
    meta.forEach(([k, v], i) => { const x = M + i * (CW / 3); txt(k.toUpperCase(), x, 36, { b: 1, s: 6.5, c: [140, 146, 152] }); txt(v, x, 42, { b: 1, s: 9.5, c: [255, 255, 255], w: CW / 3 - 4 }); });

    // ---------- ključne številke
    let y = 60;
    const kpis = [[t.kEnd, money(bank.end ?? 0), C.ink], [t.kChg, `${sg(diff)} ${cur} · ${bank.start ? sg(diff / bank.start * 100, 1) + " %" : "—"}`, diff >= 0 ? C.acc : C.bad],
      [t.kR, `${sg(sp.R)} R`, sp.R >= 0 ? C.acc : C.bad], [t.kHit, `${pc(sp.hit)} · ${sp.w}/${sp.d}`, C.ink]];
    const kw = (CW - 9) / 4;
    kpis.forEach(([k, v, c], i) => { const x = M + i * (kw + 3); fill(C.soft); draw(C.line); doc.setLineWidth(.3); doc.roundedRect(x, y, kw, 22, 2.5, 2.5, "FD");
      txt(k, x + 4, y + 7, { b: 1, s: 7, c: C.mut, w: kw - 8 }); txt(v, x + 4, y + 16, { x: 1, s: 11.5, c, w: kw - 6 }); });
    y += 31;

    // ---------- banka + igrane + spremljane (tri stolpci)
    const box = (x, w, h, title, rows, accent) => {
      draw(accent ? C.acc : C.line); doc.setLineWidth(accent ? .5 : .3); doc.roundedRect(x, y, w, h, 2.5, 2.5, "S");
      txt(title, x + 4, y + 7, { b: 1, s: 9.5 });
      rows.forEach(([k, v, c], i) => { const ry = y + 15 + i * 6.2; txt(k, x + 4, ry, { s: 8, c: C.mut }); txt(v, x + w - 4, ry, { b: 1, s: 8.5, c: c || C.ink, a: "right" }); });
    };
    const bw = (CW - 6) / 3, bh = 15 + 7 * 6.2;
    box(M, bw, bh, t.bankH, [[t.bStart, money(bank.start ?? 0)], [t.bEnd, money(bank.end ?? 0)], [t.bDiff, `${sg(diff)} ${cur}`, diff >= 0 ? C.acc : C.bad], [t.bUnit, money(bank.unit ?? 0)]]);
    box(M + bw + 3, bw, bh, t.plH, [[t.n, String(sp.n)], [t.wl, `${sp.w} / ${sp.l}`], [t.hit, pc(sp.hit)], [t.R, `${sg(sp.R)} R`, sp.R >= 0 ? C.acc : C.bad],
      [t.eur, `${sg(sp.eur)} ${cur}`, sp.eur >= 0 ? C.acc : C.bad], [t.roi, sp.roi == null ? "—" : sg(sp.roi * 100, 1) + " %"], [t.avg, fx(sp.avg)]], true);
    box(M + 2 * (bw + 3), bw, bh, t.trH, [[t.n, String(st.n)], [t.wl, `${st.w} / ${st.l}`], [t.hit, pc(st.hit)], [t.R, `${sg(st.R)} R`, st.R >= 0 ? C.acc : C.bad],
      [t.avg, fx(st.avg)], [t.open, String(st.open)]]);
    y += bh + 9;

    // ---------- potek meseca (kumulativno R po dnevih)
    txt(t.curveH, M, y, { b: 1, s: 9.5 }); y += 4;
    const ch = 34; fill(C.soft); doc.roundedRect(M, y, CW, ch, 2.5, 2.5, "F");
    const days = Array.from({ length: last }, (_, i) => i + 1);
    let acc = 0; const pts = days.map(d => { pl.filter(b => +b.date.slice(8, 10) === d).forEach(b => acc += b.res === "won" ? b.odds - 1 : b.res === "lost" ? -1 : 0); return acc; });
    const lo = Math.min(0, ...pts), hi = Math.max(0.5, ...pts), px = d => M + 6 + (d - 1) / (last - 1) * (CW - 12), py = v => y + ch - 5 - (v - lo) / (hi - lo) * (ch - 11);
    draw(C.line); doc.setLineWidth(.25); doc.setLineDashPattern([1, 1], 0); doc.line(M + 4, py(0), M + CW - 4, py(0)); doc.setLineDashPattern([], 0);
    txt("0R", M + CW - 3, py(0) - 1, { s: 6, c: C.mut, a: "right" });
    draw(C.acc); doc.setLineWidth(.8);
    const upto = Math.min(last, Math.max(...pl.map(b => +b.date.slice(8, 10)), 1));
    for (let d = 2; d <= upto; d++) doc.line(px(d - 1), py(pts[d - 2]), px(d), py(pts[d - 1]));
    fill(C.acc); doc.circle(px(upto), py(pts[upto - 1]), 1.1, "F");
    txt(`${sg(pts[upto - 1])} R`, px(upto) - 2, py(pts[upto - 1]) - 2.5, { b: 1, s: 7.5, c: C.acc, a: "right" });
    [1, 10, 20, last].forEach(d => txt(`${d}.`, px(d), y + ch + 3.5, { s: 6, c: C.mut, a: "center" }));
    y += ch + 11;

    // ---------- po ligah in po pasovih kvot (igrane)
    const tbl = (x, w, title, head, rows) => {
      txt(title, x, y, { b: 1, s: 9.5 });
      let ty = y + 6; fill(C.soft); doc.rect(x, ty - 4, w, 6, "F");
      const cx = [x + 2, x + w * .52, x + w * .7, x + w - 2];
      head.forEach((h, i) => txt(h, cx[i], ty, { b: 1, s: 7, c: C.mut, a: i ? "right" : "left" }));
      rows.forEach(r => { ty += 6; draw(C.line); doc.setLineWidth(.2); doc.line(x, ty + 2, x + w, ty + 2);
        r.forEach((v, i) => txt(v, cx[i], ty, { s: 8, b: i === 3, c: i === 3 ? (v.startsWith("−") ? C.bad : C.acc) : C.ink, a: i ? "right" : "left", w: i ? undefined : w * .45 })); });
      return ty;
    };
    const grp = (keyf) => { const m = new Map(); pl.forEach(b => { const k = keyf(b); if (k == null) return; m.set(k, [...(m.get(k) || []), b]); }); return m; };
    const lg = [...grp(b => b.league || "—")].map(([k, a]) => { const s = stats(a); return [k, String(s.n), pc(s.hit), sg(s.R)]; }).sort((a, b) => +b[1] - +a[1]).slice(0, 8);
    const bd = BANDS.map(([a, b]) => { const s = stats(pl.filter(x => x.odds >= a && x.odds < b)); return s.n ? [a === 0 ? `< ${fx(b)}` : b === 99 ? `${fx(a)}+` : `${fx(a)}–${fx(b - .01)}`, String(s.n), pc(s.hit), sg(s.R)] : null; }).filter(Boolean);
    const tw = (CW - 8) / 2;
    const e1 = tbl(M, tw, t.lgH, [t.league, t.n, t.hit, "R"], lg), e2 = tbl(M + tw + 8, tw, t.bandH, [t.band, t.n, t.hit, "R"], bd);
    y = Math.max(e1, e2) + 12;

    // ---------- seznam vseh stav
    const cols = t.cols, cw = [16, 46, 38, 22, 13, 18, 12, 13], cxs = cw.reduce((a, w, i) => [...a, (a[i - 1] ?? M) + (i ? cw[i - 1] : 0)], []);
    const head = () => { txt(t.listH, M, y, { b: 1, s: 9.5 }); y += 6; fill(C.dark); doc.rect(M, y - 4.2, CW, 6.2, "F");
      cols.forEach((c, i) => txt(c, i >= 4 ? cxs[i] + cw[i] - 1.5 : cxs[i] + 1.5, y, { b: 1, s: 7, c: [255, 255, 255], a: i >= 4 ? "right" : "left" })); y += 2.5; };
    if (y > 250) { doc.addPage(); y = 20; }
    head();
    if (!bets.length) { y += 6; txt(t.none, M + 2, y, { s: 8.5, c: C.mut }); }
    bets.forEach((b, i) => {
      if (y > 274) { doc.addPage(); y = 20; head(); }
      y += 5.6;
      if (i % 2) { fill(C.soft); doc.rect(M, y - 3.9, CW, 5.6, "F"); }
      const R = b.res === "won" ? b.odds - 1 : b.res === "lost" ? -1 : b.res === "void" ? 0 : null;
      const rc = b.res === "won" ? C.acc : b.res === "lost" ? C.bad : C.mut;
      if (b.kind === "pl") { fill(C.acc); doc.rect(M, y - 3.9, .9, 5.6, "F"); }
      const v = [`${+b.date.slice(8, 10)}. ${+b.date.slice(5, 7)}.`, `${b.home} – ${b.away}`, `${b.sel} · ${t.kind[b.kind]}`, b.book || "—", fx(b.odds),
        t.res[b.res] || b.res, R == null ? "—" : sg(R), b.kind === "pl" && b.eur != null && b.res !== "pending" ? sg(b.eur) : "—"];
      v.forEach((s, j) => { let str = String(s); doc.setFont("PJ", j === 6 ? "bold" : "normal"); doc.setFontSize(7.2);
        while (doc.getTextWidth(str) > cw[j] - 2.5 && str.length > 3) str = str.slice(0, -2) + "…";
        txt(str, j >= 4 ? cxs[j] + cw[j] - 1.5 : cxs[j] + 1.5, y, { s: 7.2, b: j === 6, c: j === 5 || j === 6 ? rc : j === 2 && b.kind === "tr" ? C.mut : C.ink, a: j >= 4 ? "right" : "left" }); });
    });

    // ---------- noga na vsaki strani
    const np = doc.getNumberOfPages();
    for (let p = 1; p <= np; p++) { doc.setPage(p); draw(C.line); doc.setLineWidth(.3); doc.line(M, 286, W - M, 286);
      txt(t.foot, M, 290.5, { s: 6.5, c: C.mut }); txt(t.page(p, np), W - M, 290.5, { s: 6.5, c: C.mut, a: "right" }); }
    return doc;
  }
  root.gcReport = gcReport;
  if (typeof module !== "undefined") module.exports = { gcReport };
})(typeof window !== "undefined" ? window : globalThis);
