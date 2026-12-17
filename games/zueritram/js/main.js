/* ================= SPIEL =================
   Ablauf: Aufgabe auslosen -> Route abschnittsweise bauen (Linie waehlen, Ausstieg waehlen)
   -> mit dem echten Fahrplan (Werktag 11:00) vergleichen -> Punkte.
*/

const STORAGE_KEY = 'zueritram.save.v1';
const MAX_LEGS = 6;

const state = {
  start: null,
  end: null,
  legs: [],          // { line, from, to }
  pendingLine: null, // gewaehlte Linie fuer den naechsten Abschnitt
  checked: false,
  scored: false,    // Punkte gibt es pro Aufgabe nur einmal
  busy: false
};

const save = loadSave();
const $ = id => document.getElementById(id);

/* ---------- Speicherstand ---------- */

function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (s && typeof s.rounds === 'number') return s;
  } catch { /* leer */ }
  return { rounds: 0, points: 0, perfect: 0 };
}

function writeSave() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(save)); } catch { /* privat-Modus */ }
}

function renderStats() {
  $('statRounds').textContent = save.rounds;
  $('statPoints').textContent = save.points;
  $('statPerfect').textContent = save.perfect;
}

/* ---------- Hilfen ---------- */

function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k === 'style') n.style.cssText = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) n.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return n;
}

function badge(lineId) {
  const l = lineById(lineId);
  if (!l) return el('span', { class: 'badge unknown', title: 'Linie ' + lineId }, lineId);
  return el('span', { class: 'badge', style: `--b:${l.color};--t:${l.text}`, title: 'Tram ' + l.id }, l.id);
}

function currentStop() {
  return state.legs.length ? state.legs[state.legs.length - 1].to : state.start;
}

function routeComplete() {
  return state.legs.length > 0 && currentStop() === state.end;
}

const STOPS = allStops();

/* ---------- Aufgabe auslosen ---------- */

function newTask() {
  const minTransfers = Number($('difficulty').value);
  let start, end, best;
  for (let tries = 0; tries < 400; tries++) {
    start = STOPS[Math.floor(Math.random() * STOPS.length)];
    end = STOPS[Math.floor(Math.random() * STOPS.length)];
    if (start === end) continue;
    best = localBestRoute(start, end);
    if (!best) continue;
    const transfers = best.legs.length - 1;
    // Leicht: genau direkt. Mittel/Schwer: mindestens so viele Umstiege.
    if (minTransfers === 0 ? transfers === 0 : transfers >= minTransfers) break;
  }
  state.start = start;
  state.end = end;
  state.legs = [];
  state.pendingLine = null;
  state.checked = false;
  state.scored = false;
  renderAll();
  $('result').replaceChildren(el('p', { class: 'dim' }, 'Baue zuerst eine Route bis zum Ziel.'));
}

/* ---------- Darstellung ---------- */

function renderAll() {
  $('startName').textContent = state.start;
  $('endName').textContent = state.end;
  $('startLines').replaceChildren(...linesAtStop(state.start).map(l => badge(l.id)));
  $('endLines').replaceChildren(...linesAtStop(state.end).map(l => badge(l.id)));
  $('compareWhen').textContent = prettyDate(compareDate());
  renderLegs();
  renderStep();
  renderSvg();
  $('btnCheck').disabled = !routeComplete() || state.busy;
  $('btnUndo').disabled = state.legs.length === 0 && !state.pendingLine;
  $('btnClear').disabled = state.legs.length === 0 && !state.pendingLine;
}

function renderLegs() {
  const items = state.legs.map((leg, i) => {
    const line = lineById(leg.line);
    const known = line && line.stops.includes(leg.from) && line.stops.includes(leg.to);
    return el('li', {},
      el('span', { class: 'num' }, (i + 1) + '.'),
      badge(leg.line),
      el('span', {}, leg.from, ' → ', el('strong', {}, leg.to)),
      known ? null : el('span', { class: 'warn' }, 'laut Spielplan unbekannt – der Fahrplan entscheidet')
    );
  });
  $('legList').replaceChildren(...items);
}

function renderStep() {
  const box = $('step');
  const here = currentStop();

  if (routeComplete()) {
    const est = estimateLegs(state.legs);
    box.replaceChildren(
      el('p', { class: 'done-msg' }, `Ziel ${state.end} erreicht – ${state.legs.length - 1}× umsteigen.`),
      el('p', { class: 'dim' }, est != null ? `Grobe Schätzung des Spiels: etwa ${est} Minuten. Jetzt mit dem echten Fahrplan prüfen.` : 'Jetzt mit dem echten Fahrplan prüfen.')
    );
    return;
  }
  if (state.legs.length >= MAX_LEGS) {
    box.replaceChildren(el('p', { class: 'warn' }, `Mehr als ${MAX_LEGS} Abschnitte sind nicht vorgesehen. Entferne einen Abschnitt.`));
    return;
  }

  // Schritt A: Linie waehlen
  const serving = new Set(linesAtStop(here).map(l => l.id));
  const used = state.legs.length ? state.legs[state.legs.length - 1].line : null;
  const chips = TRAM_LINES.map(l => el('button', {
    type: 'button',
    class: 'chip-line' + (serving.has(l.id) ? '' : ' off'),
    'aria-pressed': state.pendingLine === l.id ? 'true' : 'false',
    title: serving.has(l.id) ? `Tram ${l.id} hält hier` : `Tram ${l.id} hält laut Spielplan nicht an ${here}`,
    onclick: () => { state.pendingLine = l.id; renderAll(); }
  }, badge(l.id)));

  const parts = [
    el('p', {}, 'Du bist bei ', el('strong', {}, here), '. Welche Tramlinie nimmst du?',
      used ? el('span', { class: 'dim' }, ` (zuletzt Linie ${used})`) : null),
    el('div', { class: 'chips' }, chips)
  ];

  // Schritt B: Ausstieg waehlen
  if (state.pendingLine) {
    const line = lineById(state.pendingLine);
    const i = line ? line.stops.indexOf(here) : -1;
    parts.push(el('p', { style: 'margin-top:14px' }, 'Bis wohin fährst du mit ', badge(state.pendingLine), '?'));
    if (i >= 0) {
      const dirs = [];
      const fwd = line.stops.slice(i + 1);
      const back = line.stops.slice(0, i).reverse();
      if (fwd.length) dirs.push(dirBox(`Richtung ${line.stops[line.stops.length - 1]}`, fwd));
      if (back.length) dirs.push(dirBox(`Richtung ${line.stops[0]}`, back));
      parts.push(el('div', { class: 'dirs' }, dirs));
    } else {
      parts.push(el('p', { class: 'note' }, `Laut Spielplan hält Linie ${state.pendingLine} nicht an ${here}. Du kannst trotzdem eine Haltestelle eintippen – der Fahrplan prüft es.`));
    }
    const input = el('input', { type: 'text', list: 'stopOptions', placeholder: 'Andere Haltestelle eintippen …', 'aria-label': 'Ausstiegshaltestelle' });
    const submit = () => {
      const v = matchStop(input.value);
      if (!v) { input.setCustomValidity('Haltestelle nicht gefunden'); input.reportValidity(); return; }
      addLeg(v);
    };
    input.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
    input.addEventListener('input', () => input.setCustomValidity(''));
    parts.push(el('div', { class: 'free' }, input, el('button', { type: 'button', onclick: submit }, 'Übernehmen')));
  }
  box.replaceChildren(...parts);
}

function dirBox(title, stops) {
  return el('div', { class: 'dir' },
    el('h3', {}, title),
    el('ol', {}, stops.map(s => {
      const xfer = linesAtStop(s).length > 1;
      return el('li', {}, el('button', {
        type: 'button',
        class: 'stop-btn' + (s === state.end ? ' target' : ''),
        onclick: () => addLeg(s)
      }, s, xfer ? el('span', { class: 'xfer', title: 'Umsteigemöglichkeit' }, '⇄') : null));
    }))
  );
}

function matchStop(text) {
  const t = text.trim().replace(/^Zürich,\s*/i, '').toLowerCase();
  if (!t) return null;
  return STOPS.find(s => s.toLowerCase() === t) || STOPS.find(s => s.toLowerCase().startsWith(t)) || null;
}

function addLeg(to) {
  const from = currentStop();
  if (to === from) return;
  state.legs.push({ line: state.pendingLine, from, to });
  state.pendingLine = null;
  state.checked = false;
  renderAll();
}

/* SVG-Schema: Haltestellen als Punkte, Abschnitte in Linienfarbe. */
function renderSvg() {
  const svg = $('routeSvg');
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (tag, attrs, text) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text != null) n.textContent = text;
    return n;
  };
  const points = [state.start, ...state.legs.map(l => l.to)];
  const done = routeComplete();
  if (!done) points.push(null); // Luecke bis zum Ziel
  const lastLabel = state.end;
  const n = Math.max(points.length, 2);
  const x0 = 50, x1 = 850, y = 52;
  const xs = points.map((_, i) => x0 + (x1 - x0) * (n === 1 ? 0 : i / (n - 1)));

  const kids = [];
  for (let i = 0; i < points.length - 1; i++) {
    const leg = state.legs[i];
    if (leg) {
      const l = lineById(leg.line);
      kids.push(mk('line', { x1: xs[i], y1: y, x2: xs[i + 1], y2: y, stroke: l ? l.color : '#888', 'stroke-width': 10, 'stroke-linecap': 'round' }));
      const mx = (xs[i] + xs[i + 1]) / 2;
      kids.push(mk('rect', { x: mx - 17, y: y - 30, width: 34, height: 20, rx: 4, fill: l ? l.color : '#888' }));
      kids.push(mk('text', { x: mx, y: y - 15, 'text-anchor': 'middle', style: `fill:${l ? l.text : '#fff'};font-weight:800` }, leg.line));
    } else {
      kids.push(mk('line', { x1: xs[i], y1: y, x2: xs[i + 1], y2: y, stroke: '#7a8a99', 'stroke-width': 3, 'stroke-dasharray': '6 7' }));
    }
  }
  points.forEach((p, i) => {
    const isEnd = p === null || (done && i === points.length - 1);
    const label = p === null ? lastLabel : p;
    kids.push(mk('circle', { cx: xs[i], cy: y, r: isEnd || i === 0 ? 11 : 8, fill: '#fff', stroke: '#1d2731', 'stroke-width': 4 }));
    const anchor = i === 0 ? 'start' : (i === points.length - 1 ? 'end' : 'middle');
    const tx = i === 0 ? xs[i] - 12 : (i === points.length - 1 ? xs[i] + 12 : xs[i]);
    kids.push(mk('text', { x: tx, y: y + 34, 'text-anchor': anchor, class: p === null ? 'dimtext' : '' }, shorten(label)));
  });
  svg.replaceChildren(...kids);
}

function shorten(s) {
  return s.length > 24 ? s.slice(0, 22) + '…' : s;
}

/* ---------- Pruefen ---------- */

async function check() {
  if (!routeComplete() || state.busy) return;
  state.busy = true;
  renderAll();
  const date = compareDate();
  const vias = state.legs.slice(0, -1).map(l => l.to);
  const out = $('result');
  out.replaceChildren(el('p', { class: 'dim' }, `Frage den Fahrplan für ${prettyDate(date)}, 11:00 Uhr ab …`));

  let best = null, mine = null, error = null;
  try {
    const [bestConns, mineConns] = await Promise.all([
      fetchConnections(state.start, state.end, date),
      vias.length ? fetchConnections(state.start, state.end, date, vias) : null
    ]);
    best = bestInWindow(bestConns, date);
    // Ohne Umstieg: die direkte Verbindung mit der gewaehlten Linie suchen.
    if (mineConns) mine = bestInWindow(mineConns, date);
    else mine = pickDirect(bestConns, state.legs[0].line, date);
  } catch (e) {
    error = e;
  }
  state.busy = false;

  if (error || !best) {
    showOffline(out, date, error);
  } else {
    showResult(out, date, best, mine);
  }
  renderAll();
}

function pickDirect(conns, lineId, date) {
  const direct = conns.filter(c => c.legs.length === 1 && c.legs[0].line === lineId);
  return bestInWindow(direct, date);
}

function sameLines(a, b) {
  return a.length === b.length && a.every((x, i) => String(x) === String(b[i]));
}

function scoreFor(diff, exact) {
  if (exact || diff <= 0) return 100;
  if (diff <= 2) return 80;
  if (diff <= 5) return 60;
  if (diff <= 10) return 35;
  return 15;
}

function showResult(out, date, best, mine) {
  const myLines = state.legs.map(l => l.line);
  const bestLines = best.legs.map(l => l.line);
  const exact = sameLines(myLines, bestLines) &&
    state.legs.slice(0, -1).every((l, i) => best.legs[i] && sameStop(best.legs[i].to, l.to));

  let diff = null, verdictText, verdictClass, points;
  if (mine) {
    diff = mine.minutes - best.minutes;
    points = scoreFor(diff, exact);
    if (exact) { verdictText = 'Volltreffer! Genau die schnellste Verbindung.'; verdictClass = 'good'; }
    else if (diff <= 0) { verdictText = 'Genauso schnell wie die Fahrplan-Empfehlung!'; verdictClass = 'good'; }
    else if (diff <= 5) { verdictText = `Fast! Nur ${diff} Minute${diff === 1 ? '' : 'n'} langsamer.`; verdictClass = 'ok'; }
    else { verdictText = `${diff} Minuten langsamer als die schnellste Verbindung.`; verdictClass = 'bad'; }
  } else {
    points = 10;
    verdictText = 'Für deine Route hat der Fahrplan keine passende Tramverbindung gefunden.';
    verdictClass = 'bad';
  }

  state.checked = true;
  let awarded = false;
  if (!state.scored) {
    awarded = true;
    save.rounds += 1;
    save.points += points;
    if (points === 100) save.perfect += 1;
    writeSave();
    state.scored = true;
    renderStats();
  }
  const scoreLabel = awarded ? `+${points} Punkte` : `${points} Punkte – diese Aufgabe ist schon gewertet`;

  const mineLineMismatch = mine && !sameLines(myLines, mine.legs.map(l => l.line));
  out.replaceChildren(
    el('p', { class: 'verdict ' + verdictClass }, verdictText, ' ', el('span', { class: 'dim' }, scoreLabel)),
    el('div', { class: 'compare' },
      connBox('Deine Route laut Fahrplan', mine),
      connBox('Schnellste Tramverbindung', best)
    ),
    mineLineMismatch ? el('p', { class: 'note' },
      'Hinweis: Über deine Umsteigehaltestellen schlägt der Fahrplan andere Linien vor als die, die du gewählt hast. ' +
      'Bewertet wird die Fahrzeit über deine Umsteigepunkte.') : null,
    el('p', { class: 'note' }, `Fahrplan: ${prettyDate(date)}, Abfahrt ab 11:00 Uhr, nur Tram (Fusswege beim Umsteigen möglich).`),
    links(date)
  );
}

function sameStop(a, b) {
  return shortName(a).toLowerCase() === shortName(fullStopName(b)).toLowerCase() ||
    shortName(a).toLowerCase() === b.toLowerCase();
}

function connBox(title, c) {
  if (!c) return el('div', { class: 'conn' }, el('h3', {}, title), el('p', { class: 'dim' }, 'Keine Verbindung gefunden.'));
  return el('div', { class: 'conn' },
    el('h3', {}, title),
    el('div', { class: 'big' }, `${c.minutes} min`),
    el('div', { class: 'dim' }, `${hhmm(c.dep)} → ${hhmm(c.arr)} · ${c.transfers}× umsteigen`),
    el('ul', {}, c.legs.map(l => el('li', {},
      el('span', { class: 't' }, hhmm(l.dep)),
      badge(l.line),
      el('span', {}, `${l.from} → ${l.to}`)
    )))
  );
}

function links(date) {
  const vias = state.legs.slice(0, -1).map(l => l.to);
  return el('div', { class: 'links' },
    el('a', { href: sbbLink(state.start, state.end, date), target: '_blank', rel: 'noopener' }, 'Auf sbb.ch nachschauen ↗'),
    el('a', { href: searchChLink(state.start, state.end, date), target: '_blank', rel: 'noopener' }, 'search.ch: schnellste ↗'),
    vias.length ? el('a', { href: searchChLink(state.start, state.end, date, vias), target: '_blank', rel: 'noopener' }, 'search.ch: deine Route ↗') : null
  );
}

/* Fahrplan nicht erreichbar: lokale Schaetzung, keine Punkte, Links zum Selberpruefen. */
function showOffline(out, date, error) {
  const mineEst = estimateLegs(state.legs);
  const best = localBestRoute(state.start, state.end);
  out.replaceChildren(
    el('p', { class: 'verdict ok' }, 'Der Fahrplan ist gerade nicht erreichbar.'),
    el('p', { class: 'note' }, error ? `Grund: ${error.name === 'AbortError' ? 'Zeitüberschreitung' : error.message}` : 'Keine Verbindung im Zeitfenster gefunden.'),
    el('div', { class: 'compare' },
      el('div', { class: 'conn' }, el('h3', {}, 'Deine Route (Schätzung des Spiels)'),
        el('div', { class: 'big' }, mineEst != null ? `~${mineEst} min` : '?')),
      el('div', { class: 'conn' }, el('h3', {}, 'Vorschlag des Spiels (Schätzung)'),
        el('div', { class: 'big' }, best ? `~${best.minutes} min` : '?'),
        best ? el('ul', {}, best.legs.map(l => el('li', {}, badge(l.line), el('span', {}, `${l.from} → ${l.to}`)))) : null)
    ),
    el('p', { class: 'note' }, 'Ohne Fahrplan gibt es keine Punkte. Prüfe die Verbindung selbst:'),
    links(date)
  );
}

/* ---------- Start ---------- */

function init() {
  $('stopOptions').replaceChildren(...STOPS.map(s => el('option', { value: s })));
  $('btnNew').addEventListener('click', newTask);
  $('difficulty').addEventListener('change', newTask);
  $('btnCheck').addEventListener('click', check);
  $('btnUndo').addEventListener('click', () => {
    if (state.pendingLine) state.pendingLine = null;
    else state.legs.pop();
    state.checked = false;
    renderAll();
  });
  $('btnClear').addEventListener('click', () => {
    state.legs = [];
    state.pendingLine = null;
    state.checked = false;
    renderAll();
  });
  renderStats();
  newTask();
}

init();
