/* ================= ECHTER FAHRPLAN =================
   Abfrage des Schweizer Fahrplans ueber transport.opendata.ch (freie Schnittstelle auf Basis
   des offiziellen Fahrplans, erlaubt Aufrufe direkt aus dem Browser). sbb.ch selbst bietet
   keine offene Schnittstelle fuer Browser an; dorthin fuehrt ein Link mit denselben Angaben.

   Vergleichszeit ist IMMER 11:00 Uhr an einem normalen Werktag (Mo-Fr, keine Feiertage),
   damit nie ein Abend- oder Wochenendfahrplan zum Vergleich kommt.
*/

const API_BASE = 'https://transport.opendata.ch/v1/connections';
const COMPARE_TIME = '11:00';
/* Nur Verbindungen, die zwischen 11:00 und 11:30 abfahren, zaehlen. */
const DEPARTURE_WINDOW_MIN = 30;

/* Feste Feiertage (MM-TT), an denen ein Sonntagsfahrplan gelten kann. */
const FIXED_HOLIDAYS = ['01-01', '01-02', '05-01', '08-01', '12-24', '12-25', '12-26', '12-31'];

/* Naechster Werktag ab heute (heute zaehlt mit). */
function compareDate(now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let i = 0; i < 14; i++) {
    const wd = d.getDay();
    const mmdd = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    if (wd >= 1 && wd <= 5 && !FIXED_HOLIDAYS.includes(mmdd)) return d;
    d.setDate(d.getDate() + 1);
  }
  return d;
}

function isoDate(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function swissDate(d) {
  return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear();
}

function prettyDate(d) {
  return d.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/* Links zu sbb.ch und search.ch mit vorausgefuellter Suche (Werktag, 11:00). */
function sbbLink(from, to, date) {
  const p = new URLSearchParams({
    von: fullStopName(from), nach: fullStopName(to),
    datum: swissDate(date), zeit: COMPARE_TIME, an: 'false', suche: 'true'
  });
  return 'https://www.sbb.ch/de/kaufen/pages/fahrplan/fahrplan.xhtml?' + p.toString();
}

function searchChLink(from, to, date, vias = []) {
  const p = new URLSearchParams({
    from: fullStopName(from), to: fullStopName(to), date: swissDate(date), time: COMPARE_TIME
  });
  vias.forEach(v => p.append('via[]', fullStopName(v)));
  return 'https://search.ch/fahrplan/?' + p.toString();
}

/* Verbindungen abfragen. vias: Liste von Umsteigehaltestellen (max. 5). */
async function fetchConnections(from, to, date, vias = []) {
  const p = new URLSearchParams();
  p.set('from', fullStopName(from));
  p.set('to', fullStopName(to));
  p.set('date', isoDate(date));
  p.set('time', COMPARE_TIME);
  p.set('limit', '6');
  p.append('transportations[]', 'tram');
  vias.slice(0, 5).forEach(v => p.append('via[]', fullStopName(v)));

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(API_BASE + '?' + p.toString(), { signal: ctrl.signal });
    if (!res.ok) throw new Error('Fahrplan antwortet mit HTTP ' + res.status);
    const data = await res.json();
    return (data.connections || []).map(parseConnection).filter(Boolean);
  } finally {
    clearTimeout(timer);
  }
}

/* Liniennummer aus einem Abschnitt lesen ("T 4", "4", category T + number 4). */
function sectionLine(journey) {
  if (!journey) return null;
  const num = String(journey.number || '').trim();
  if (/^\d{1,3}$/.test(num)) return num;
  const m = String(journey.name || '').match(/(\d{1,3})\s*$/);
  return m ? m[1] : (num || journey.name || '?');
}

/* API-Zeit lesen: bevorzugt Unix-Zeitstempel, sonst ISO-Text ("+0100" -> "+01:00"). */
function apiTime(ts, text) {
  if (typeof ts === 'number' && ts > 0) return new Date(ts * 1000);
  if (!text) return null;
  return new Date(String(text).replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
}

/* Uhrzeit in Zuerich (Minuten seit Mitternacht) und Datum, unabhaengig von der Zeitzone des Geraets. */
const ZH_FMT = new Intl.DateTimeFormat('de-CH', {
  timeZone: 'Europe/Zurich', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
function zurichParts(d) {
  const o = {};
  for (const p of ZH_FMT.formatToParts(d)) o[p.type] = p.value;
  return { date: `${o.year}-${o.month}-${o.day}`, minutes: Number(o.hour) * 60 + Number(o.minute) };
}

function shortName(stationName) {
  return String(stationName || '').replace(/^Zürich,\s*/, '');
}

function parseConnection(c) {
  const depDate = c.from && apiTime(c.from.departureTimestamp, c.from.departure);
  const arrDate = c.to && apiTime(c.to.arrivalTimestamp, c.to.arrival);
  if (!depDate || !arrDate || isNaN(depDate) || isNaN(arrDate)) return null;
  const legs = [];
  let walks = 0;
  for (const s of c.sections || []) {
    if (s.journey) {
      legs.push({
        line: sectionLine(s.journey),
        category: s.journey.category || '',
        from: shortName(s.departure && s.departure.station && s.departure.station.name),
        to: shortName(s.arrival && s.arrival.station && s.arrival.station.name),
        dep: s.departure ? apiTime(s.departure.departureTimestamp, s.departure.departure) : null,
        arr: s.arrival ? apiTime(s.arrival.arrivalTimestamp, s.arrival.arrival) : null
      });
    } else if (s.walk) {
      walks++;
    }
  }
  return {
    dep: depDate,
    arr: arrDate,
    minutes: Math.round((arrDate - depDate) / 60000),
    transfers: Math.max(0, legs.length - 1),
    walks,
    legs
  };
}

/* Schnellste Verbindung im Abfahrtsfenster 11:00-11:30 (bei Gleichstand: weniger Umstiege). */
function bestInWindow(conns, date) {
  const day = isoDate(date);
  const from = 11 * 60, to = from + DEPARTURE_WINDOW_MIN;
  let pool = conns.filter(c => {
    const z = zurichParts(c.dep);
    return z.date === day && z.minutes >= from && z.minutes <= to && c.legs.length > 0;
  });
  if (!pool.length) pool = conns.filter(c => c.legs.length > 0);
  pool.sort((a, b) => a.minutes - b.minutes || a.transfers - b.transfers || a.dep - b.dep);
  return pool[0] || null;
}

function hhmm(d) {
  return d && !isNaN(d) ? d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' }) : '–';
}
