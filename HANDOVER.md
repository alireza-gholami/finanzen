# Projekt-Übergabe: Familien-Finanzen PWA (Stand: Schritt 19)

## 1. Rahmenbedingungen & Workflow
- **Repo & Live-URL:** `https://github.io` (Hosting über GitHub Pages).
- **Entwicklung:** VS Code mit **OpenAI Codex** (`GPT-6.3-Astra`, Reasoning: `Low`).
- **Strikte Regeln (`AGENTS.md`):** Reines Vanilla HTML5/CSS3/JS (ES6 Module, keine Frameworks), maximal **150 Zeilen pro Datei**, nach jedem Edit **Cache-Version in `sw.js` erhöhen** (aktuell v19) und Tests in `tests/test.js` pflegen.
- **Kommunikation & Git:** Kurze Antworten, schrittweise Prompts für Codex (immer neuer Chat `+` pro Schritt) + passende englische Commit-Message.

## 2. Aktueller Funktionsumfang (100% Offline, IndexedDB)
- **Design:** Natives iOS-Grouped-Card-Design (`#1C1C1E` auf `#000000`), Dark/Light-Mode, Safe-Area-Notch-Support, 5 Bottom-Tabs + Touch-Swipe (`Dashboard`, `Transaktionen`, `Planung`, `Analyse`, `Einstellungen`).
- **Header & Sicherheit:** Profilbild/Name, **Benachrichtigungs-Glocke** mit Badge für Verträge (3 Monate vor Ende: Schließen, +4 Wochen, Aussetzen), Auto-FaceID (WebAuthn) beim Start mit PIN-Fallback.
- **Dashboard:** Konten-Carousel (Swipe + Punkte + Farben + Jahresend-Prognose), Mini-Kacheln (Konten-Anzahl & offene Fixkosten Monat/Jahr), paginierter Budget-Status, anstehende Fixkosten mit direktem „Buchen“-Button (Betrag anpassbar, Differenz wird gespeichert).
- **Schnellbuchung (`+` Button):** Händler-Autocomplete (z. B. `L` -> `Lidl` verknüpft automatisch Kategorie), Konto-Auswahl, optionales **Ereignis-Tag** (Urlaub, Geburtstag) inkl. „Aktiver Urlaubs-Modus“.
- **Transaktionen:** Universalsuche (filtert automatisch nach Betrag, Text, Kategorie oder Ereignis), klare Trennung Tatsächlich vs. Geplant, farbige Konto-Badges.
- **Planung:** Getrennte Masken für Ausgaben (Name kommt automatisch aus Haupt-/Unterkategorie, Budget-Modus Soll=Ist, Vertragsende) und Einnahmen (freie Bezeichnung), zukünftige Betragsanpassungen (z. B. Gehaltserhöhung), alphabetische Kategorien-Baumansicht.
- **Analyse:** Zeitraum-Wahl (`Monat`, `YTD`, `Jahr`), SVG-Donut-Chart, Top-3-Ausgaben + lokale Trend-/Hochrechnungs-KI, aufklappbare Kategorien-Ampel (Rot = über Plan, Grün = gespart, Grau = im Plan) sowie Jahresübersicht für besondere Ereignisse.
- **Einstellungen:** Konten verwalten (Farbe & Startguthaben), JSON-Export/Import (inkl. `test-backup.json`).
