const { jsPDF } = require("jspdf"); const fs = require("fs"); const { gcReport } = require("./report.js");
const F = n => fs.readFileSync(`node_modules/@expo-google-fonts/plus-jakarta-sans/${n}/PlusJakartaSans_${n}.ttf`).toString("base64");
const A = { reg: F("400Regular"), bold: F("700Bold"), xbold: F("800ExtraBold"), logo: "data:image/png;base64," + fs.readFileSync("/home/claude/goalcompound/icons/icon-192.png").toString("base64") };
const M = [["Feyenoord","Heerenveen","N1"],["Brentford","Everton","E0"],["Mainz","Freiburg","D1"],["Braga","Arouca","P1"],["Lens","Nantes","F1"],["Bologna","Udinese","I1"],["Utrecht","Ajax","N1"],["Leeds","Coventry","E1"],["Genk","Mechelen","B1"],["St. Pauli","Hamburg","D2"],["Juventus","Monza","I1"],["Besiktas","Gaziantep","T1"],["Sevilla","Getafe","SP1"],["PSV","Twente","N1"],["Burton","Bromley","E2"]];
const LG = {N1:"Eredivisie",E0:"Premier League",D1:"Bundesliga",P1:"Primeira Liga",F1:"Ligue 1",I1:"Serie A",E1:"Championship",B1:"Jupiler Pro League",D2:"2. Bundesliga",T1:"Süper Lig",SP1:"La Liga",E2:"League One"};
const BK = ["Betway","Unibet","Pinnacle","Betsson","20bet","Nordic Bet","888sport"];
let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const bets = []; let bal = 1000;
for (let d = 1; d <= 14; d++) for (let k = 0; k < 2 + (d % 3 === 0 ? 1 : 0); k++) {
  const m = M[Math.floor(r() * M.length)], kind = r() < .7 ? "pl" : "tr", odds = +(1.36 + r() * .55).toFixed(2);
  const res = d === 14 ? "pending" : r() < 1 / odds + .06 ? "won" : r() < .05 ? "void" : "lost";
  const u = 10, eur = kind === "pl" ? (res === "won" ? +(u * (odds - 1)).toFixed(2) : res === "lost" ? -u : 0) : null;
  if (kind === "pl" && eur) bal += eur;
  const team = r() < .5 ? m[0] : m[1];
  bets.push({ date: `2026-12-${String(d).padStart(2, "0")}`, home: m[0], away: m[1], sel: `${team} ${r() < .6 ? "nad 0,5" : "nad 1,5"}`, book: BK[Math.floor(r() * BK.length)], odds, res, kind, league: LG[m[2]], eur });
}
const data = { player: "Janez (testni podatki)", month: "2026-12", exported: new Date("2026-12-14T11:58:00"), bank: { start: 1000, end: +bal.toFixed(2), unit: 10, cur: "€" }, bets };
const doc = gcReport(jsPDF, A, data, "sl");
fs.writeFileSync("/home/claude/out/GoalCompound-mesecno-porocilo-december-2026-TEST.pdf", Buffer.from(doc.output("arraybuffer")));
console.log("bets", bets.length, "end", bal.toFixed(2));
