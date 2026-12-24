# Projektregeln (Token-Optimierung)

- **Tech-Stack:** Reines HTML5, CSS3, Vanilla JavaScript (ES6 Module). Keine Frameworks, kein Build-Tool.
- **Dateigröße:** Halte jede Datei strikt unter 150 Zeilen. Teile Logik bei Bedarf in kleine Module auf.
- **Kontext-Sparmodus:** Scanne niemals das gesamte Projekt. Lies nur Dateien, die ich explizit mit `@Dateiname` erwähne, sowie `SPECS.md`.
- **Edits & Antworten:** Nutze ausschließlich gezielte Patch-Edits (keine kompletten Dateien neu schreiben). Antworte extrem kurz ohne Einleitungen oder Erklärungen.
- **Tests:** Schreibe für jede neue Logik-Funktion sofort einen kurzen Test in tests/test.js.
- **Cache-Update:** Erhöhe bei jeder Änderung die Cache-Version in sw.js.