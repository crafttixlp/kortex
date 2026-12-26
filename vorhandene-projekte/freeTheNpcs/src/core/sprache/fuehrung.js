// Gesprächsführung: Jede Äußerung bekommt einen Sprechakt, ein Thema und Inhalte, die an das Vorige anknüpfen.
// Ein Gedächtnis je Paar (state.sprache.paare) merkt sich Themen, offene Fragen und Witze, damit nicht jeden Tag
// dasselbe besprochen wird und beim nächsten Treffen nachgefragt werden kann. Nur state.sprache wird verändert.
import { topicFakten, erzaehlStoff, klageStoff, frageStoff, lobStoff, spottStoff, reueStoff, waehle, POS } from './inhalt.js';
import { dassDu } from './umformen.js';
import { themaGewicht, sprachLernen } from '../gehirn/sprechen.js';
import { gehirnGruss } from '../gehirn/sprache.js';
import { M2_THEMEN } from './inhalt-m2.js';
import { M3_THEMEN } from './inhalt-m3.js';
const M3_AKT = { groll: 'klagen', krise: 'klagen', beistand: 'anbieten', vermisst: 'erzaehlen', praegung: 'erzaehlen', rolle: 'erzaehlen', kreis: 'erzaehlen', aussen: 'klagen', lied: 'erzaehlen', neugier: 'fragen', rueckblick: 'erzaehlen' };
const M2_AKT = { sorge: 'sorgen', neck: 'necken', hilfe: 'anbieten', klaerung: 'klaeren', rueckzug: 'nachhaken' };

const DAY = 1440, MAX_THEMEN = 12, MAX_OFFEN = 4, MAX_GEHOERT = 12;
export const AKT = { gruss: 'gruessen', plaudern: 'erzaehlen', frage: 'fragen', kompliment: 'loben', klagen: 'klagen', geruecht: 'tratschen', erinnerung: 'erinnern', spott: 'sticheln', entschuldigung: 'entschuldigen', ueberzeugen: 'ueberzeugen', werben: 'werben', abschied: 'verabschieden' };
const FEST = ['person', 'erinnerung', 'fassung', 'gefuehl', 'beduerfnis', 'schuld', 'hobby', 'haltung', 'traum', 'abend', 'dilemma', 'kultur', 'dorffrage', 'regel', 'geheimnis', 'nachfrage', 'wahl', 'glaube', ...M2_THEMEN, ...M3_THEMEN];

export const paarKey = (a, b) => [a, b].sort().join('|');
export function paarOf(state, a, b) {
  const P = (state.sprache.paare ??= {}), k = paarKey(a, b);
  return (P[k] ??= { themen: [], offen: [], witze: [] });
}
const themaOf = (topic) => {
  const k = topic?.kind;
  if (k === 'person' || k === 'nachfrage') return `person:${topic.about}`;
  if (k === 'hobby') return `hobby:${topic.id}`;
  if (k === 'gefuehl') return `gefuehl:${topic.feeling}`;
  if (k === 'beduerfnis') return `bedarf:${topic.need}`;
  return k ?? 'allgemein';
};

// Vergisst alles in state.sprache, was an diesen Namen geknüpft ist (Beitrag eines Gegangenen): Maps nach Name, Paar-Schlüssel (a|b, sortiert) und gelernte Vorlieben (a>b).
// Kein Zufall, ändert nichts außer state.sprache.
export function spracheVergiss(state, name) {
  const S = state?.sprache; if (!S || !name) return;
  for (const f of ['zuletzt', 'gehoert', 'blasen', 'sig', 'kennt']) if (S[f]) delete S[f][name];
  if (S.paare) for (const k of Object.keys(S.paare)) if (k.split('|').includes(name)) delete S.paare[k];
  const L = S.lern; if (!L) return;
  for (const f of ['w', 'vok', 'vok0', 'gefragt']) if (L[f]) delete L[f][name];
  if (L.p) for (const k of Object.keys(L.p)) if (k === name || (k.includes('>') && k.split('>').includes(name))) delete L.p[k];
}
// Absicherung: einmal je Spieltag fallen Einträge zu Namen weg, die nicht mehr im Dorf leben (und nicht du sind)
function spracheAufraeumen(state) {
  const S = state.sprache, tag = Math.floor(state.t / DAY);
  if (!S || S.putzTag === tag) return;
  S.putzTag = tag;
  const namen = new Set(), L = S.lern ?? {};
  for (const f of ['zuletzt', 'gehoert', 'blasen', 'sig', 'kennt']) for (const k of Object.keys(S[f] ?? {})) namen.add(k);
  for (const k of Object.keys(S.paare ?? {})) for (const x of k.split('|')) namen.add(x);
  for (const f of ['w', 'vok', 'vok0', 'gefragt']) for (const k of Object.keys(L[f] ?? {})) namen.add(k);
  for (const k of Object.keys(L.p ?? {})) for (const x of k.split('>')) namen.add(x);
  for (const x of namen) if (x !== 'Du' && !state.npcs.some((n) => n.name === x)) spracheVergiss(state, x);
}

// Plant die Äußerung: { akt, thema, fakten, topicKind, intent, side, kern, offenNr }
export function plane(state, sp, li, intent, topic, ctx, samen) {
  const g = ctx.gespraech, prev = g?.turns?.length ? g.turns.at(-1) : null, kind = topic?.kind;
  let akt = AKT[intent] ?? 'erzaehlen';
  if (kind === 'schuld') akt = 'mahnen';
  else if (kind === 'nachfrage') akt = 'nachfragen';
  else if (kind === 'geheimnis') akt = topic.op === 'verrat' ? 'tratschen' : 'anvertrauen';
  else if (kind === 'gefuehl') akt = POS.includes(topic.feeling) ? 'erzaehlen' : 'klagen';
  else if (['traum', 'abend', 'kultur', 'dilemma'].includes(kind)) akt = 'erzaehlen';
  else if (M2_THEMEN.includes(kind)) akt = M2_AKT[kind] ?? 'erzaehlen';
  else if (M3_THEMEN.includes(kind)) akt = M3_AKT[kind] ?? 'erzaehlen';
  const msg = { akt, intent, topicKind: kind ?? 'allgemein', side: topic?.side ?? null, thema: themaOf(topic), fakten: [], sprecher: sp.name, adressat: li.name, t: state.t };
  if (topic?.kind === 'erinnerung' && topic.about) msg.kern = topic.text;
  // Antwort auf eine Frage nach einem Geheimnis: der Inhalt steht fest, nur die Rahmung wird formuliert
  if (kind === 'aussage') { msg.akt = 'aussage'; msg.thema = 'aussage'; msg.kern = topic.kern; msg.luege = !!topic.luege; msg.sorge = topic.sorge ?? null; msg.schweigen = topic.schweigen ?? null; msg.fakten = topic.ref ? [{ art: 'aussage', ref: topic.ref }] : []; return msg; }
  if (akt === 'gruessen' || akt === 'verabschieden' || intent === 'werben') {
    if (intent === 'werben') msg.fakten = topicFakten(state, sp, li, topic?.kind === 'wahl' ? topic : { kind: 'wahl', promise: topic?.promise ?? null });
    msg.fakten.push({ art: 'zeit', ref: { typ: 'zeit' } });
    if (akt === 'gruessen' && !prev) { const z = gehirnGruss(state, sp, li, samen); if (z) { msg.fakten.unshift(z.fakt); msg.thema = z.thema; } } // gehirn/sprache.js
    return msg;
  }
  if (FEST.includes(kind) && kind !== 'hobby') { msg.fakten = topicFakten(state, sp, li, topic); if (msg.fakten.length || kind !== 'person') return msg; }
  // Inhalt frei wählen: aus dem eigenen Leben, über das Gegenüber, mit Blick auf das Vorige und auf das Paargedächtnis
  const paar = li.name === 'Du' ? { themen: [], offen: [], witze: [] } : paarOf(state, sp.name, li.name);
  const kuerzlich = paar.themen.filter((x) => state.t - x.t < 2 * DAY).map((x) => x.thema), imGespraech = g?.themen ?? [];
  const opts = { vorher: prev?.thema ?? null, kuerzlich, imGespraech, gew: (k) => themaGewicht(state, sp, li, k.thema, k.fakt) };
  let stoff = [];
  const ohne = new Set(paar.themen.filter((x) => state.t - x.t < 3 * DAY).map((x) => x.thema));
  if (kind === 'hobby') stoff = [{ thema: `hobby:${topic.id}`, fakt: topicFakten(state, sp, li, topic)[0], w: 1 }];
  else if (akt === 'erzaehlen') {
    stoff = erzaehlStoff(state, sp, li, { where: ctx.where, ortThema: kind === 'ort', ohne });
    const witz = paar.witze.find((w) => state.t - w.t > DAY / 2 && state.t - w.t < 6 * DAY && w.von !== sp.name);
    if (witz) stoff.push({ thema: 'witz', fakt: { art: 'witz', text: witz.text, ref: { typ: 'kultur', id: witz.id } }, w: 0.5 });
  } else if (akt === 'fragen') {
    const offen = paar.offen.find((o) => o.von === sp.name && state.t - o.t > DAY / 2 && state.t - o.t < 10 * DAY);
    if (offen) { msg.thema = offen.thema; msg.fakten = [{ art: 'offen', fakt: offen.fakt, t: offen.t, ref: { typ: 'paar', key: paarKey(sp.name, li.name) } }]; msg.offenNr = offen.nr; return msg; }
    stoff = frageStoff(state, sp, li, { where: ctx.where });
    const pf = prev?.fakten?.find((f) => f.wer === li.name && ['hobby', 'beruf', 'tier', 'ziel', 'gesund', 'familie'].includes(f.art));
    if (pf) stoff.push({ thema: prev.thema, fakt: pf, w: 2 });
  } else if (akt === 'loben') stoff = lobStoff(state, sp, li);
  else if (akt === 'klagen') stoff = klageStoff(state, sp, li);
  else if (akt === 'sticheln') stoff = spottStoff(state, sp, li);
  else if (akt === 'entschuldigen') stoff = reueStoff(state, sp, li);
  const k = waehle(samen, stoff.filter((x) => x.fakt), opts);
  if (k) { msg.thema = k.thema; msg.fakten = [k.fakt]; }
  else if (kind === 'ort') { msg.fakten = topicFakten(state, sp, li, topic); msg.thema = 'ort'; }
  return msg;
}

// Was der Zuhörer behält: die strukturierte Nachricht (Belege, Thema, dass-Satz für spätere Bezüge) und den Text
export function merke(state, msg, text, kernSatz) {
  const S = state.sprache, nr = (S.nr = (S.nr ?? 0) + 1);
  msg.nr = nr;
  if (msg.adressat === 'Du' || !state.npcs.some((n) => n.name === msg.adressat)) return;
  const liste = ((S.gehoert ??= {})[msg.adressat] ??= []);
  const dass = kernSatz && ['erzaehlen', 'klagen'].includes(msg.akt) && msg.fakten.some((f) => ['gefuehl', 'hobby', 'beruf', 'gesund', 'ziel', 'beduerfnis', 'geld'].includes(f.art)) ? dassDu(kernSatz) : null;
  liste.push({ nr, von: msg.sprecher, t: state.t, akt: msg.akt, thema: msg.thema, belege: msg.fakten.map((f) => f.ref).filter(Boolean), dass: dass && dass.length < 70 ? dass : null, text });
  if (liste.length > MAX_GEHOERT) liste.splice(0, liste.length - MAX_GEHOERT);
}

// Nach dem Gespräch: Themen, offene Fragen und Witze ins Paargedächtnis
export function gespraechEnde(state, g) {
  spracheAufraeumen(state);
  if (!g?.turns?.length) return;
  sprachLernen(state, g); // was ist angekommen? (gehirn/sprechen.js)
  const [a, b] = g.wer;
  if (!state.npcs.some((n) => n.name === a) || !state.npcs.some((n) => n.name === b)) return;
  const paar = paarOf(state, a, b);
  for (const m of g.turns) {
    if (m.thema && !['allgemein', 'gruss', 'abschied'].includes(m.thema) && m.akt !== 'gruessen' && m.akt !== 'verabschieden') paar.themen.push({ thema: m.thema, t: state.t, von: m.sprecher });
    const f = m.fakten?.[0];
    if (f && f.wer === m.sprecher && ['ziel', 'gesund'].includes(f.art) && (f.art !== 'gesund' || f.zustand !== 'gesund')) paar.offen.push({ nr: m.nr, von: m.adressat, an: m.sprecher, thema: m.thema, fakt: Object.fromEntries(Object.entries({ art: f.art, zustand: f.zustand, krankheit: f.krankheit, kind: f.kind }).filter(([, v]) => v !== undefined)), t: state.t });
    if (f?.art === 'zwiespalt') paar.offen.push({ nr: m.nr, von: m.adressat, an: m.sprecher, thema: 'zwiespalt', fakt: { art: 'zwiespalt' }, t: state.t });
    if (f?.art === 'kultur' && f.kultur === 'witz') paar.witze.push({ id: f.id, text: f.text, von: m.sprecher, t: state.t });
    if (m.offenNr != null) paar.offen = paar.offen.filter((o) => o.nr !== m.offenNr);
  }
  if (paar.themen.length > MAX_THEMEN) paar.themen.splice(0, paar.themen.length - MAX_THEMEN);
  if (paar.offen.length > MAX_OFFEN) paar.offen.splice(0, paar.offen.length - MAX_OFFEN);
  if (paar.witze.length > 4) paar.witze.splice(0, paar.witze.length - 4);
}
