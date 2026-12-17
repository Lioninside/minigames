/* ================= TRAMNETZ ZÜRICH =================
   Linien mit Haltestellen in Fahrtreihenfolge (von Endstation zu Endstation).

   ACHTUNG: Diese Daten wurden ohne Zugriff auf eine offizielle Quelle zusammengestellt
   (Stand-Annahme 2025/2026). Einzelne Zwischenhalte koennen fehlen oder falsch eingeordnet
   sein. Das Spiel verlaesst sich deshalb fuer die Bewertung NICHT auf diese Liste, sondern
   fragt den echten Fahrplan ab (siehe timetable.js). Die Liste dient nur fuer:
     - die Auswahl von Start- und Zielhaltestelle,
     - Vorschlaege, welche Linie an einer Haltestelle haelt,
     - eine grobe Schaetzung, falls der Fahrplan nicht erreichbar ist.

   Haltestellennamen ohne "Zürich, "-Praefix. Haltestellen ausserhalb der Stadt stehen in
   STOP_FULL_NAMES mit ihrem vollen Fahrplannamen.
*/

const TRAM_LINES = [
  { id: '2', color: '#e2001a', text: '#fff', stops: [
    'Bahnhof Tiefenbrunnen', 'Wildbachstrasse', 'Fröhlichstrasse', 'Feldeggstrasse', 'Kreuzstrasse',
    'Opernhaus', 'Bellevue', 'Bürkliplatz', 'Paradeplatz', 'Sihlstrasse', 'Stauffacher',
    'Bezirksgebäude', 'Kalkbreite/Bhf. Wiedikon', 'Lochergut', 'Zypressenstrasse', 'Albisriederplatz',
    'Letzigrund', 'Kappeli', 'Lindenplatz', 'Farbhof'
  ]},
  { id: '3', color: '#00a03c', text: '#fff', stops: [
    'Klusplatz', 'Hegibachplatz', 'Hottingerplatz', 'Kunsthaus', 'Neumarkt', 'Central',
    'Bahnhofplatz/HB', 'Bahnhofstrasse/HB', 'Löwenplatz', 'Sihlpost/HB', 'Stauffacher',
    'Bezirksgebäude', 'Kalkbreite/Bhf. Wiedikon', 'Lochergut', 'Zypressenstrasse', 'Albisriederplatz',
    'Hubertus', 'Fellenbergstrasse', 'Albisrieden'
  ]},
  { id: '4', color: '#22398c', text: '#fff', stops: [
    'Bahnhof Tiefenbrunnen', 'Höschgasse', 'Feldeggstrasse', 'Kreuzstrasse', 'Opernhaus', 'Bellevue',
    'Helmhaus', 'Rathaus', 'Rudolf-Brun-Brücke', 'Bahnhofquai/HB', 'Museum für Gestaltung',
    'Limmatplatz', 'Quellenstrasse', 'Dammweg', 'Escher-Wyss-Platz', 'Toni-Areal', 'Pfingstweid',
    'Bahnhof Altstetten Nord'
  ]},
  { id: '5', color: '#8a5a34', text: '#fff', stops: [
    'Zoo', 'Toblerplatz', 'Kirche Fluntern', 'Platte', 'Kantonsschule', 'Kunsthaus', 'Bellevue',
    'Bürkliplatz', 'Rentenanstalt', 'Bahnhof Enge', 'Bahnhof Enge/Bederstrasse', 'Laubegg'
  ]},
  { id: '6', color: '#d99d4a', text: '#1a1206', stops: [
    'Zoo', 'Toblerplatz', 'Kirche Fluntern', 'Platte', 'ETH/Universitätsspital', 'Haldenegg',
    'Central', 'Bahnhofplatz/HB', 'Bahnhofstrasse/HB', 'Rennweg', 'Paradeplatz', 'Stockerstrasse',
    'Bahnhof Enge', 'Bahnhof Enge/Bederstrasse'
  ]},
  { id: '7', color: '#1d1d1b', text: '#fff', stops: [
    'Wollishofen', 'Morgental', 'Billoweg', 'Brunaustrasse', 'Bahnhof Enge', 'Stockerstrasse',
    'Paradeplatz', 'Rennweg', 'Bahnhofstrasse/HB', 'Bahnhofplatz/HB', 'Central', 'Haldenegg',
    'Ottikerstrasse', 'Röslistrasse', 'Milchbuck', 'Tierspital', 'Waldgarten', 'Schörlistrasse',
    'Schwamendingerplatz', 'Bahnhof Stettbach'
  ]},
  { id: '8', color: '#8cc63f', text: '#1a2a0a', stops: [
    'Klusplatz', 'Hegibachplatz', 'Römerhof', 'Kreuzplatz', 'Bahnhof Stadelhofen', 'Bellevue',
    'Bürkliplatz', 'Paradeplatz', 'Sihlstrasse', 'Stauffacher', 'Helvetiaplatz', 'Bäckeranlage',
    'Hardplatz', 'Bahnhof Hardbrücke', 'Hardturm'
  ]},
  { id: '9', color: '#5b2b88', text: '#fff', stops: [
    'Hirzenbach', 'Schwamendingerplatz', 'Schörlistrasse', 'Waldgarten', 'Tierspital', 'Milchbuck',
    'Universität Irchel', 'Haldenbach', 'ETH/Universitätsspital', 'Kantonsschule', 'Kunsthaus',
    'Bellevue', 'Bürkliplatz', 'Paradeplatz', 'Sihlstrasse', 'Stauffacher', 'Werd',
    'Schmiede Wiedikon', 'Goldbrunnenplatz', 'Talwiesenstrasse', 'Heuried', 'Triemli'
  ]},
  { id: '10', color: '#e5007d', text: '#fff', stops: [
    'Bahnhofplatz/HB', 'Central', 'Haldenegg', 'ETH/Universitätsspital', 'Haldenbach',
    'Universität Irchel', 'Milchbuck', 'Hirschwiesenstrasse', 'Sternen Oerlikon',
    'Bahnhof Oerlikon Ost', 'Leutschenbach', 'Glattpark', 'Flughafen'
  ]},
  { id: '11', color: '#00a651', text: '#fff', stops: [
    'Rehalp', 'Balgrist', 'Burgwies', 'Hegibachplatz', 'Kreuzplatz', 'Bahnhof Stadelhofen',
    'Bellevue', 'Bürkliplatz', 'Paradeplatz', 'Rennweg', 'Bahnhofstrasse/HB', 'Bahnhofplatz/HB',
    'Bahnhofquai/HB', 'Stampfenbachplatz', 'Beckenhof', 'Kronenstrasse', 'Schaffhauserplatz',
    'Guggachstrasse', 'Bad Allenmoos', 'Sternen Oerlikon', 'Bahnhof Oerlikon Ost', 'Leutschenbach',
    'Auzelg'
  ]},
  { id: '13', color: '#ffd500', text: '#1a1600', stops: [
    'Albisgütli', 'Strassenverkehrsamt', 'Uetlihof', 'Saalsporthalle', 'Giesshübel',
    'Bahnhof Selnau', 'Stauffacher', 'Sihlpost/HB', 'Bahnhofplatz/HB', 'Bahnhofquai/HB',
    'Museum für Gestaltung', 'Limmatplatz', 'Escher-Wyss-Platz', 'Wipkingerplatz', 'Lehenstrasse',
    'Waidfussweg', 'Meierhofplatz', 'Frankental'
  ]},
  { id: '14', color: '#00a0e2', text: '#fff', stops: [
    'Triemli', 'Heuried', 'Talwiesenstrasse', 'Goldbrunnenplatz', 'Schmiede Wiedikon', 'Werd',
    'Stauffacher', 'Sihlpost/HB', 'Bahnhofplatz/HB', 'Bahnhofquai/HB', 'Stampfenbachplatz',
    'Beckenhof', 'Kronenstrasse', 'Schaffhauserplatz', 'Guggachstrasse', 'Bucheggplatz',
    'Berninaplatz', 'Seebach'
  ]},
  { id: '15', color: '#e2001a', text: '#fff', stops: [
    'Klusplatz', 'Hegibachplatz', 'Römerhof', 'Kreuzplatz', 'Bahnhof Stadelhofen', 'Bellevue',
    'Helmhaus', 'Rathaus', 'Rudolf-Brun-Brücke', 'Central', 'Stampfenbachplatz', 'Beckenhof',
    'Kronenstrasse', 'Schaffhauserplatz', 'Bucheggplatz'
  ]},
  { id: '17', color: '#a3238e', text: '#fff', stops: [
    'Bahnhofplatz/HB', 'Bahnhofquai/HB', 'Museum für Gestaltung', 'Limmatplatz', 'Quellenstrasse',
    'Dammweg', 'Escher-Wyss-Platz', 'Förrlibuckstrasse', 'Fischerweg', 'Hardturm', 'Werdhölzli'
  ]}
];

/* Volle Fahrplannamen fuer Haltestellen, die nicht "Zürich, <Name>" heissen. */
const STOP_FULL_NAMES = {
  'Glattpark': 'Opfikon, Glattpark',
  'Flughafen': 'Zürich Flughafen, Bahnhof'
};

function fullStopName(stop) {
  return STOP_FULL_NAMES[stop] || `Zürich, ${stop}`;
}

/* Alle Haltestellen, alphabetisch. */
function allStops() {
  const set = new Set();
  for (const l of TRAM_LINES) l.stops.forEach(s => set.add(s));
  return [...set].sort((a, b) => a.localeCompare(b, 'de'));
}

function lineById(id) {
  return TRAM_LINES.find(l => l.id === String(id)) || null;
}

/* Linien, die laut lokaler Liste an einer Haltestelle halten. */
function linesAtStop(stop) {
  return TRAM_LINES.filter(l => l.stops.includes(stop));
}
