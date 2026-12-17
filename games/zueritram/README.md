# 🚋 Züri-Tram-Router

Ein Fahrplan-Quiz für das Zürcher Tramnetz. Das Spiel lost eine Start- und eine Zielhaltestelle
aus. Du planst die schnellste Verbindung mit Umsteigen, danach wird deine Route mit dem echten
Fahrplan verglichen.

## Spielablauf

1. **Aufgabe:** Start und Ziel werden zufällig gewählt. Die Schwierigkeit legt fest, wie oft man
   mindestens umsteigen muss: Leicht (direkt), Mittel (mind. 1×), Schwer (mind. 2×).
2. **Route bauen:** Für jeden Abschnitt wählst du eine Tramlinie und die Haltestelle, an der du
   aussteigst. Linien, die laut Spielplan an deiner Haltestelle halten, sind hervorgehoben.
   Haltestellen mit ⇄ sind Umsteigeorte. Wer es besser weiss als der Spielplan, kann jede Linie
   wählen und die Haltestelle eintippen.
3. **Prüfen:** Das Spiel fragt den Fahrplan zweimal ab:
   - die schnellste Tramverbindung von Start zu Ziel,
   - die Verbindung über deine Umsteigehaltestellen (`via`).
   Verglichen werden die Fahrzeiten.

## Vergleichszeit

Verglichen wird **immer um 11:00 Uhr an einem Werktag** (Montag bis Freitag). Ist heute
Wochenende oder ein fester Feiertag (1./2. Januar, 1. Mai, 1. August, 24.–26. und 31. Dezember),
nimmt das Spiel den nächsten Werktag. Gewertet werden Verbindungen mit Abfahrt zwischen 11:00 und
11:30 Uhr (Zürcher Zeit), nur Tram, Fusswege beim Umsteigen sind erlaubt.

## Punkte

| Ergebnis | Punkte |
|---|---|
| Gleich schnell wie die schnellste Verbindung oder identische Linien und Umsteigeorte | 100 (Volltreffer) |
| bis 2 Minuten langsamer | 80 |
| bis 5 Minuten langsamer | 60 |
| bis 10 Minuten langsamer | 35 |
| mehr als 10 Minuten langsamer | 15 |
| Fahrplan findet keine Verbindung über deine Umsteigeorte | 10 |

Jede Aufgabe wird nur einmal gewertet. Runden, Punkte und Volltreffer liegen im `localStorage`
unter `zueritram.save.v1`.

## Fahrplandaten und sbb.ch

- Die Abfrage läuft direkt im Browser über
  [transport.opendata.ch](https://transport.opendata.ch) (`/v1/connections`). Die Schnittstelle
  liefert den offiziellen Schweizer Fahrplan und erlaubt Aufrufe aus dem Browser. sbb.ch selbst
  bietet keine offene Schnittstelle, die eine Webseite direkt abfragen könnte.
- Nach dem Prüfen gibt es Links, um dieselbe Suche (Werktag, 11:00) auf **sbb.ch** und auf
  search.ch nachzuschauen.
- Ist der Fahrplan nicht erreichbar, zeigt das Spiel nur eine eigene Schätzung (1,6 Minuten pro
  Haltestelle, 4 Minuten pro Umstieg) und vergibt keine Punkte.

## Grenzen der Haltestellenliste

`js/network.js` enthält die Linien mit ihren Haltestellen. Die Liste wurde ohne Zugriff auf eine
offizielle Quelle erstellt und ist eine **Näherung**: einzelne Zwischenhalte können fehlen,
Linienführungen können vom aktuellen Fahrplan abweichen. Sie dient nur zum Auslosen, für die
Linienvorschläge und für die Schätzung. Die Bewertung kommt immer aus dem echten Fahrplan.
Korrekturen gehören in `js/network.js`.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche |
| `css/style.css` | Gestaltung (hell und dunkel) |
| `js/network.js` | Tramlinien, Haltestellen, Linienfarben |
| `js/router.js` | lokale Routensuche und Zeitschätzung |
| `js/timetable.js` | Fahrplanabfrage, Werktag-11-Uhr-Regel, Links zu sbb.ch und search.ch |
| `js/main.js` | Spielablauf, Routenbau, Bewertung, Speicherstand |
