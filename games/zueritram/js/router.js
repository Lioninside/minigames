/* ================= LOKALE ROUTENSUCHE =================
   Kuerzeste Route im lokalen Netz (network.js). Wird gebraucht fuer:
     - Schwierigkeitsgrad: wie oft muss man mindestens umsteigen?
     - Schaetzung der Fahrzeit, solange der echte Fahrplan nicht geprueft ist
       oder nicht erreichbar ist.
   Zeitmodell: pro Haltestellenabstand MIN_PER_STOP Minuten, pro Umstieg TRANSFER_MIN.
*/

const MIN_PER_STOP = 1.6;
const TRANSFER_MIN = 4;

/* Dijkstra ueber Zustaende (Haltestelle, Linie). Liefert { minutes, legs } oder null. */
function localBestRoute(from, to) {
  if (from === to) return { minutes: 0, legs: [] };
  const dist = new Map();
  const prev = new Map();
  const queue = [];
  const key = (stop, line) => stop + '|' + line;

  dist.set(key(from, ''), 0);
  queue.push({ stop: from, line: '', d: 0 });

  while (queue.length) {
    queue.sort((a, b) => a.d - b.d);
    const cur = queue.shift();
    const curKey = key(cur.stop, cur.line);
    if (cur.d > dist.get(curKey)) continue;
    if (cur.stop === to) return { minutes: Math.round(cur.d), legs: rebuild(prev, curKey) };

    for (const line of linesAtStop(cur.stop)) {
      if (line.id === cur.line) continue; // gleiche Linie erneut besteigen bringt nichts
      const i = line.stops.indexOf(cur.stop);
      const penalty = cur.line === '' ? 0 : TRANSFER_MIN;
      line.stops.forEach((stop, j) => {
        if (j === i) return;
        const d = cur.d + penalty + Math.abs(j - i) * MIN_PER_STOP;
        const k = key(stop, line.id);
        if (!dist.has(k) || d < dist.get(k)) {
          dist.set(k, d);
          prev.set(k, { fromKey: curKey, leg: { line: line.id, from: cur.stop, to: stop } });
          queue.push({ stop, line: line.id, d });
        }
      });
    }
  }
  return null;
}

function rebuild(prev, k) {
  const legs = [];
  while (prev.has(k)) {
    const p = prev.get(k);
    legs.unshift(p.leg);
    k = p.fromKey;
  }
  return legs;
}

/* Geschaetzte Fahrzeit einer vom Spieler gebauten Route. Unbekannte Abschnitte
   (Linie haelt laut Liste nicht an beiden Haltestellen) werden mit null markiert. */
function estimateLegs(legs) {
  let total = 0;
  let unknown = false;
  legs.forEach((leg, n) => {
    const line = lineById(leg.line);
    const i = line ? line.stops.indexOf(leg.from) : -1;
    const j = line ? line.stops.indexOf(leg.to) : -1;
    if (i < 0 || j < 0) { unknown = true; return; }
    total += Math.abs(j - i) * MIN_PER_STOP + (n > 0 ? TRANSFER_MIN : 0);
  });
  return unknown ? null : Math.round(total);
}
