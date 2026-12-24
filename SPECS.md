# App-Spezifikation: Familien-Finanz-PWA (Offline-First)

## 1. Architektur & UI (iOS PWA)
- **Navigation:** 4 Hauptseiten per Swipe (Touch) & Bottom-Tabbar wechselbar: `Dashboard`, `Transaktionen`, `Analyse`, `Einstellungen`.
- **Header:** Benutzername + Avatar (Base64 lokal), Dark/Light-Mode Toggle, optionaler App-Lock (PIN + WebAuthn/FaceID).
- **Datenbasis:** Komplett roh startend (optionaler Button "Beispieldaten laden"). 100% lokal in `IndexedDB`.

## 2. Datenmodell (IndexedDB Stores)
- `accounts`: `{id, name, type (Bank/Bargeld), balance}` (beliebig viele Konten, Startguthaben frei wählbar).
- `categories`: `{id, name, parentId (für Unterkategorien), monthlyBudget}` (frei erstell-, umbenenn-, löschbar).
- `planned`: `{id, title, amount, accountId, categoryId, startDate, interval (monatlich/quartal/halbjahr/jährlich/custom), contractEndDate, remindDate, reminderMuted}`
- `transactions`: `{id, title, amount, date, accountId, categoryId, plannedId (optional), diffToPlanned}`
- `merchants`: `{name, defaultCategoryId, count}` (Lernt Händlernamen & Standard-Kategorie automatisch für Autocomplete).

## 3. Kernfunktionen & Logik
- **Dashboard-Kacheln:**
  1. *Konten-Carousel (Swipe):* Gesamtsaldo aller Konten + Einzelkonten-Salden.
  2. *Fixkosten-Vorschau:* Summe offener geplanter Ausgaben bis Monatsende & Jahresende.
  3. *Budget-Fortschritt:* Balken pro Kategorie (Ist-Ausgaben vs. Soll-Budget im aktuellen Monat).
  4. *Anstehende Fixkosten:* Fällige geplante Posten. Klick öffnet Modal -> Betrag anpassbar (z.B. 52,20€ statt 50€, Differenz -2,20€ wird gespeichert) -> Bucht in `transactions` & zieht vom Konto ab.
- **Schnellbuchung & Autocomplete:** Eingabe von z.B. "L" schlägt bekannte Händler (z.B. Lidl) vor und wählt automatisch die verknüpfte Kategorie (z.B. Lebensunterhalt), manuell überschreibbar.
- **Vertrags-Wächter:** 3 Monate vor `contractEndDate` Banner/Modal beim App-Start mit 3 Buttons: *Schließen* (erscheint beim nächsten Start wieder), *In 4 Wochen erinnern* (`remindDate` +28 Tage), *Dauerhaft aussetzen*.
- **Transaktionen & Suche:** Filter & Suche nach Text, Betrag, Datum; umschaltbar zwischen `Tatsächlich` und `Geplant/Erwartet`.
- **Analyse & Ausgaben-Kontrolle:** Ansicht für *Aktueller Monat*, *Jahr bis heute (YTD)* und *Gesamtes Jahr*. Lokaler Statistik-Algorithmus (Hochrechnung zum Monatsende, Trend-Vergleich zum Vormonat, Top-Kostentreiber-Warnung).
- **Backup:** Kompletter Datenbank-Export und -Import als `.json`-Datei.
