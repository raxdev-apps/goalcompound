Mesečno poročilo (PDF) – pripravljeno, še NI vključeno v aplikacijo.
- report.js: gcReport(jsPDF, assets, data, lang) -> zaklenjen PDF (dovoljeno samo tiskanje).
- Pisave: Plus Jakarta Sans TTF (č, š, ž). jsPDF 2.5.2 (cdnjs) naložiti šele ob izvozu.
- Vključitev: gumb »Mesečno poročilo (PDF)« v Stave in Denarnici; data iz bank.bets (kind pl) + shadow (kind tr),
  izid iz history.json, banka začetek/konec iz bank.months.
- make-sample.js: testni primer v Node (npm i jspdf@2.5.2 @expo-google-fonts/plus-jakarta-sans).
