'use strict';
/* Stammtisch – Innenleben, nach dem Gehirn aus freeTheNpcs (Kleinfeld), umgebaut fuer Chat-Personen.
   Bewusst.js -> Aufmerksamkeit + Gedankenstrom, gefuehl.js -> Gefuehle, episoden.js -> Erlebnisse, glauben.js -> Meinungen,
   vorhaben.js -> Vorhaben, wesen.js -> was sich bewaehrt, praegt; spielerbild.js -> Bild vom Nutzer, schlaf.js -> Nacht.
   Fast alles rechnet die App selbst. Nur die Nacht braucht einen KI-Aufruf. Es zeigt Mechanismen, keinen Beweis fuer Erleben. */
const TAG = 24 * STD;
const mindOn = p => p.mind !== false;
const GEF = { // Halbwertszeit in Stunden, Wort, Erkennung
  freude: [5, 'gut gelaunt', /froh|freud|gl[uü]ck|happy|gut gelaunt|begeistert|am[uü]siert/i], trauer: [16, 'traurig', /traur|entt[aä]usch|bedr[uü]ckt|verletzt/i],
  aerger: [6, 'genervt', /[aä]rger|genervt|w[uü]tend|sauer|gereizt|beleidigt/i], sorge: [9, 'besorgt', /sorge|besorgt|angst|unruhig|nerv[oö]s/i],
  stolz: [9, 'stolz', /stolz/i], dank: [10, 'dankbar', /dankbar|ger[uü]hrt/i], neid: [8, 'eifersüchtig', /eifers|neid/i], neugier: [4, 'neugierig', /neugier|gespannt|[uü]berrascht/i],
};
function G(p) {
  if (!p.g) p.g = { f: {}, strom: [], epi: [], glb: [], vh: [], rel: {}, u: { n: 0, h: Array(24).fill(0) }, wert: { start: 0, reden: 0 }, plan: [], tg: 0, nacht: 0, traum: '', tagebuch: '', wesen: '', alt: 0 };
  return p.g;
}

// ---------- Beziehungen: zu 'me' und zu den anderen Personen, -100..100 ----------
function nah(p, id) {
  const g = G(p); if (g.rel[id] != null) return g.rel[id];
  if (id === 'me') return g.rel.me = /familie|mutter|vater|schwester|bruder|tante|onkel|oma|opa|beste/i.test((p.rel || '') + p.bio) ? 65 : p.rel ? 45 : 25;
  const o = persona(id); return g.rel[id] = o && (p.bio || '').includes(o.name.split(/\s+/).pop()) ? 50 : 25;
}
const naeher = (p, id, d) => { const v = nah(p, id); G(p).rel[id] = Math.round(clamp(v + d * (d > 0 ? 1 - Math.max(0, v) / 130 : 1), -100, 100) * 10) / 10; };
const nahWort = v => v >= 70 ? 'steht dir sehr nah' : v >= 45 ? 'magst du gern' : v >= 15 ? 'findest du nett' : v >= -10 ? 'ist dir eher egal' : v >= -40 ? 'nervt dich gerade' : 'magst du nicht';

// ---------- Gefuehle: klingen von selbst ab ----------
function gef(p, k) { const f = G(p).f[k]; return f ? f.v * Math.pow(.5, (Date.now() - f.t) / STD / GEF[k][0]) : 0; }
function fuehl(p, k, v, why) { if (!GEF[k]) return; const alt = gef(p, k); G(p).f[k] = { v: Math.round(clamp(alt + v, 0, 100)), t: Date.now(), why: v > 0 && why ? String(why).slice(0, 110) : (G(p).f[k] || {}).why || '' }; }
const gefuehle = p => Object.keys(GEF).map(k => ({ k, v: gef(p, k), why: (G(p).f[k] || {}).why })).filter(x => x.v >= 14).sort((a, b) => b.v - a.v);
const muede = p => { if ((p.wach || 0) > Date.now()) return false; const h = new Date().getHours(); return p.sleep ? ((h - p.sleep.from + 24) % 24 >= 22 || (h - p.sleep.to + 24) % 24 < 1) : h >= 2 && h < 6; };
function stimmung(p) {
  const l = gefuehle(p).slice(0, 2).map(x => (x.v < 30 ? 'etwas ' : x.v > 65 ? 'sehr ' : '') + GEF[x.k][1]);
  if (muede(p)) l.push('müde'); return l.join(', ') || 'ausgeglichen';
}

// ---------- Erlebnisse ----------
function erlebnis(p, text, v, wer) {
  const g = G(p); g.epi.push({ t: Date.now(), s: String(text).replace(/\s+/g, ' ').slice(0, 160), v: Math.round(v), wer });
  if (g.epi.length > 40) { const w = e => Math.abs(e.v) * Math.pow(.5, (Date.now() - e.t) / TAG / 20); g.epi.splice(g.epi.indexOf(g.epi.slice(0, -5).sort((a, b) => w(a) - w(b))[0]), 1); }
}
const woerter = s => new Set((String(s).toLowerCase().match(/[\p{L}]{4,}/gu) || []).filter(w => !/^(aber|auch|nicht|dass|oder|eine[rnms]?|dein|mein|heute|dann|wenn|hast|habe|sind|wird|wieder|noch|schon|immer|kann|kannst|gerade|jetzt|mich|dich|doch|halt|sehr|mehr|etwas|alles|nichts|wegen)$/.test(w)).map(w => w.slice(0, 6)));
/** Was faellt der Person zu dem ein, worueber gerade gesprochen wird? */
function einfallen(p, text) {
  const q = woerter(text); if (!q.size) return null;
  let best = null;
  for (const e of G(p).epi) { if (Date.now() - e.t < 2 * STD) continue; let n = 0; for (const w of woerter(e.s)) if (q.has(w)) n++; const s = n + Math.abs(e.v) / 100; if (n && (!best || s > best.s)) best = { s, e }; }
  return best && best.e;
}

// ---------- Was jemand schreibt, loest etwas aus ----------
const ABSICHT = [
  ['sorry', /\b(sorry|tut mir leid|entschuldig\w*|verzeih\w*|war bl[oö]d von mir)\b/i], ['dank', /\b(danke\w*|dank dir|thx|merci)\b/i],
  ['spott', /\b(nervst|halt (die klappe|den mund|die fresse)|bist (so )?(dumm|deppert|bl[oö]d|peinlich|l[aä]stig)|idiot\w*|trottel|depp(ad)?|lass mich in ruhe|hasse dich|verpiss)\b/i],
  ['lieb', /\b(hab dich lieb|mag dich|liebe dich|bist (so |echt |voll )*(lieb|toll|super|cool|lustig|die beste|der beste|s[uü][sß]+)|gut gemacht|stolz auf dich|vermiss\w* dich)\b|❤️|😘/i],
  ['klage', /\b(mir geht'?s? (es )?(nicht|schlecht|mies|schei\w*)|bin (so |voll |echt )*(traurig|fertig|m[uü]de|krank|gestresst|einsam)|schei(ß|ss)\w* tag|kann nicht mehr)\b/i],
  ['jubel', /\b(geschafft|bestanden|gewonnen|endlich|juhu+|yess+|hab'?s? hinbekommen)\b/i],
];
const absicht = t => (ABSICHT.find(([, re]) => re.test(t)) || [''])[0];
function erlebt(p, von, text, nur) { // nur: Anteil 0..1, wenn die Person nicht direkt gemeint war
  if (!mindOn(p)) return;
  const k = absicht(text || ''), n = nah(p, von), q = `${who(von)} hat geschrieben: „${(text || '').slice(0, 90)}“`, s = nur;
  naeher(p, von, .25 * s);
  if (k === 'lieb') { fuehl(p, 'freude', 26 * s, q); naeher(p, von, 2 * s); if (s === 1) erlebnis(p, q, 35, von); }
  else if (k === 'dank') { fuehl(p, 'freude', 10 * s, q); naeher(p, von, s); }
  else if (k === 'spott') { const m = n > 55 ? .45 : 1; fuehl(p, 'aerger', 38 * m * s, q); if (m === 1) fuehl(p, 'trauer', 12 * s, q); naeher(p, von, -5 * m * s); if (s === 1) erlebnis(p, q, -40 * m, von); }
  else if (k === 'sorry') { const a = gef(p, 'aerger'); if (a > 8) { G(p).f.aerger.v = Math.round(a * .3); G(p).f.aerger.t = Date.now(); fuehl(p, 'dank', 12 * s, q); denk(p, `Passt schon. Gut, dass ${who(von)} das gesagt hat.`, 'gefuehl'); } naeher(p, von, 3 * s); }
  else if (k === 'klage') { if (n > 15) fuehl(p, 'sorge', 30 * s, q); if (s === 1) erlebnis(p, q, -25, von); }
  else if (k === 'jubel') { if (n > 0) fuehl(p, 'freude', 16 * s, q); if (s === 1) erlebnis(p, q, 25, von); }
}
/** Bild vom Nutzer: wann er schreibt, und ob sich Melden lohnt */
function nutzerSchreibt(p, c, davor) {
  if (!mindOn(p)) return;
  const g = G(p), u = g.u, h = new Date().getHours(), an = [h, (h + 23) % 24, (h + 1) % 24].reduce((s, i) => s + u.h[i], 0) / Math.max(1, u.n);
  if (u.n >= 40 && an < .03) { denk(p, `Um die Uhrzeit schreibt ${meName()} sonst nie.`, 'staunen'); fuehl(p, 'neugier', 20, 'ungewohnte Uhrzeit'); }
  if (davor && Date.now() - davor > 2.5 * TAG) { fuehl(p, 'freude', 18, `${meName()} meldet sich wieder`); denk(p, `Schön, wieder was von ${meName()} zu hören.`, 'person'); }
  u.h[h]++; u.n++; if (u.n > 600) { u.h = u.h.map(x => x / 2); u.n = u.h.reduce((a, b) => a + b, 0); }
  if (g.probe && g.probe.c === c.id) { if (Date.now() - g.probe.t < 8 * STD) g.wert.start = clamp(g.wert.start + .08, -.6, .6); g.probe = null; } // sich melden hat sich gelohnt
}

// ---------- Aufmerksamkeit: Dinge wetteifern, das staerkste wird zum Gedanken ----------
const jetztPlan = p => { const g = G(p), h = new Date().getHours(); if (g.planTag !== new Date().toDateString()) return null; return g.plan.filter(x => x.um <= h).pop() || null; };
function themen(p) {
  const g = G(p), me = meName(), o = [], now = Date.now(), add = (a, s, w, hook) => s && o.push({ a, s, w, hook });
  for (const x of gefuehle(p).slice(0, 2)) {
    if (x.k === 'aerger' && nah(p, 'me') > 45 && x.v < 45) add('gefuehl', 'Eigentlich ist es gar nicht so schlimm. Ich steiger mich da rein.', x.v / 90);
    else add('gefuehl', `Bin ${GEF[x.k][1]}.${x.why ? ' ' + x.why.replace(/[.!]+$/, '') + '.' : ''}`, x.v / 90, x.k !== 'aerger');
  }
  const c = S.chats.find(x => x.type === 'dm' && x.pid === p.id), l = c && lastMsg(c), weg = l ? (now - l.at) / STD : 0;
  if (weg > 30) add('person', pickOne([`Was ${me} wohl gerade macht?`, `Von ${me} hab ich länger nichts gehört. Wird viel zu tun haben.`, `Ich könnte ${me} mal wieder schreiben.`]), clamp(weg / 160, .2, .7) * (nah(p, 'me') + 40) / 100, true);
  const h = new Date().getHours(); if (g.u.n > 30 && g.u.h[h] / g.u.n > .1) add('person', `Um die Zeit schreibt ${me} meistens.`, .25);
  const alt = g.epi.filter(e => now - e.t > 8 * STD); if (alt.length) { const e = pickOne(alt); add('erinnerung', `Mir fällt was von ${ago(now - e.t).replace('vor ', 'vor ')} ein: ${e.s}`, .2 + Math.abs(e.v) / 110, true); }
  for (const v of g.vh) add('vorhaben', `Ich wollte ja noch: ${v.s}.`, .42, true);
  const pl = jetztPlan(p); if (pl) add('tun', `Gerade: ${pl.s}.`, .5, true);
  if (g.glb.length) { const b = pickOne(g.glb); add('meinung', b.s, .15 + b.w / 300); }
  if (muede(p)) add('bedarf', 'Bin müde, sollte eigentlich ins Bett.', .4);
  HIRN.gedanken(p, add); LEBEN.gedanken(p, add);
  return o.filter(x => !g.strom.slice(-5).some(y => y.s === x.s)).map(x => Object.assign(x, { w: x.w * rnd(.6, 1.4) })).sort((a, b) => b.w - a.w);
}
function denk(p, s, a) {
  const g = G(p); s = String(s || '').replace(/\s+/g, ' ').trim().slice(0, 240);
  if (!s || (g.strom.length && g.strom[g.strom.length - 1].s === s)) return;
  g.strom.push({ t: Date.now(), s, a: a || 'gedanke' }); if (g.strom.length > 60) g.strom.shift();
}
/** Zwischendurch denken: hoechstens alle 40 Minuten, nicht im Schlaf */
function gruebeln(p) {
  if (!mindOn(p)) return; const g = G(p);
  if (Date.now() - (g.tg || 0) < 40 * MIN || (g.strom.length && Date.now() - g.strom[g.strom.length - 1].t < 15 * MIN)) return;
  if (awakeAt(p, Date.now()) > Date.now() + 1000) return;
  g.tg = Date.now(); const t = themen(p)[0]; if (t && t.w > .2) denk(p, t.s, t.a);
}

// ---------- Wirkung aufs Verhalten ----------
/** Zeit bis zur naechsten eigenen Nachricht: Stimmung, Naehe und Erfahrung */
const drang = p => !mindOn(p) ? 1 : clamp(Math.exp(-(nah(p, 'me') - 40) / 160 - G(p).wert.start - gef(p, 'freude') / 250 - gef(p, 'sorge') / 200 + gef(p, 'aerger') / 90) * HIRN.drang(p), .4, 3);
const tempo = p => !mindOn(p) ? 1 : clamp(1 + gef(p, 'aerger') / 60 - gef(p, 'freude') / 250 - gef(p, 'sorge') / 200, .6, 2.2);
const redelust = p => !mindOn(p) ? 1 : clamp(1 + G(p).wert.reden + .25 * LEBEN.dom(p) + gef(p, 'freude') / 200 + gef(p, 'neugier') / 200 - gef(p, 'trauer') / 150 - (muede(p) ? .3 : 0), .35, 2);
/** Meldet sich lieber, wenn der Nutzer erfahrungsgemaess da ist */
function guteZeit(p, at) {
  if (!mindOn(p) || G(p).u.n < 20) return at;
  const u = G(p).u, w = t => { const h = new Date(t).getHours(); return (u.h[h] + .5 * (u.h[(h + 1) % 24] + u.h[(h + 23) % 24])) / u.n + rnd(0, .06); };
  let best = at, bw = w(at); for (let i = 0; i < 5; i++) { const t = Math.max(Date.now() + 10 * MIN, at + rnd(-3, 5) * STD), x = w(t); if (x > bw) { bw = x; best = t; } } return best;
}

// ---------- Fuer den Prompt: wenige, klare Zeilen ----------
function innen(p, c, wahl) {
  if (!mindOn(p)) return '';
  const g = G(p), g1 = c.type === 'group', L = [], f = gefuehle(p)[0], pl = jetztPlan(p), last = g.strom.filter(x => Date.now() - x.t < 10 * STD).slice(-1)[0];
  const L2 = [], add = (s, w) => L2.push({ s, w }); // Arbeitsraum: nur wenige Plaetze, das Staerkste gewinnt
  L.push(`Stimmung: ${stimmung(p)}${f && f.why ? ` (${f.why})` : ''}`);
  if (pl) L.push(`Heute, ab ${pl.um} Uhr: ${pl.s}`);
  L.push(`${meName()} ${nahWort(nah(p, 'me'))}.`);
  if (g1) { const o = members(c).filter(x => x.id !== p.id).sort((a, b) => Math.abs(nah(p, b.id) - 25) - Math.abs(nah(p, a.id) - 25)).slice(0, 3); o.forEach(x => L.push(`${x.name} ${nahWort(nah(p, x.id))}.`)); }
  LEBEN.zeilen(p, c).forEach(s => L.push(s));
  const m = g.glb.slice().sort((a, b) => b.w - a.w).slice(0, 3).map(b => b.s); if (m.length) add('Du bist der Meinung: ' + m.join(' '), .5);
  if (g.vh.length) add('Du hast dir vorgenommen: ' + g.vh.map(v => v.s).join('; '), .4);
  if (g.wesen) add(g.wesen, .25); const wt = HIRN.wort(p); if (wt && Math.random() < .3) add(`Euer eigenes Wort: „${wt.wort}“ (${wt.sinn}). Nur nutzen, wenn es passt.`, .35);
  if (last) add(`Zuletzt gedacht: „${last.s}“`, .45);
  const e = einfallen(p, M(c.id).filter(x => x.from !== 'sys' && x.from !== 'err').slice(-4).map(x => x.text).join(' ')); if (e) add(`Dir fällt dazu ein (${ago(Date.now() - e.t)}): ${e.s}`, .8);
  L2.sort((a, b) => b.w - a.w).slice(0, HIRN.H(p).temp.ws).forEach(x => L.push(x.s));
  if (wahl) L.push('Danach ist dir jetzt: ' + wahl);
  return ['', '# Was in dir vorgeht (färbt, wie du schreibst; sag es nicht auf)', ...L.map(x => '- ' + x)].join('\n');
}
function anlass(p) {
  if (!mindOn(p)) return ''; const t = themen(p).find(x => x.hook); if (!t) return '';
  denk(p, t.s, t.a); return `\nDein Anlass: ${t.s} Mach daraus eine natürliche Nachricht, zitier es nicht.`;
}
/** Gedanke und Gefuehl aus der Antwort des Modells uebernehmen */
function nachAntwort(p, c, out) {
  if (!mindOn(p)) return;
  if (out.think) denk(p, out.think, 'gedanke');
  const k = out.feel && Object.keys(GEF).find(x => GEF[x][2].test(out.feel));
  if (k) { const v = gef(p, k); fuehl(p, k, v > 50 ? 6 : 20, out.think); if (v < 15 && out.think) { const l = M(c.id).slice().reverse().find(m => m.from !== p.id && m.from !== 'sys' && m.from !== 'err'); erlebnis(p, out.think, /trauer|aerger|sorge|neid/.test(k) ? -22 : 22, l && l.from); } }
}

// ---------- Nacht: Tag verarbeiten, traeumen, Meinungen pruefen, Neues vornehmen, Tagesplan ----------
function planNacht(p, bald) {
  if (!mindOn(p)) { S.tasks = S.tasks.filter(t => !(t.kind === 'nacht' && t.pid === p.id)); return; }
  const o = S.tasks.find(t => t.kind === 'nacht' && t.pid === p.id); let at;
  if (bald) at = Date.now() + rnd(1, 3) * MIN;
  else { const d = new Date(); d.setHours(p.sleep ? (p.sleep.from + 2) % 24 : 5, Math.floor(rnd(0, 50)), 0, 0); if (d <= Date.now() + 6 * STD) d.setDate(d.getDate() + 1); at = +d; }
  if (o) { if (bald) o.at = Math.min(o.at, at); } else S.tasks.push({ id: uid(), kind: 'nacht', pid: p.id, chat: 'n_' + p.id, spont: true, at });
  save();
}
let vonHand = 0; // selbst ausgeloest: das Tageslimit fuer eigene Aufrufe gilt dann nicht
const voll = () => !vonHand && use().spont >= S.set.cap;
/** Knopf: Tag sofort verarbeiten. Gibt 'neu', 'nichts' oder 'laeuft' zurueck, wirft bei Fehlern */
async function nachtJetzt(p) {
  const k = 'n_' + p.id; if (busy.has(k)) return 'laeuft'; if (!conn(p.conn)) throw new Error('Noch kein API-Key hinterlegt');
  busy.add(k); vonHand++; try { return await nacht(p) ? 'neu' : 'nichts'; } finally { vonHand--; busy.delete(k); planNacht(p); save(); ui(k); }
}
async function nacht(p) {
  // Schlaf, Verblassen und Beziehungen hoechstens alle 8 Stunden, sonst liefe die Zeit beim mehrfachen Druecken davon
  const ruhe = Date.now() - (G(p).schlafT || 0) > 8 * STD; if (ruhe) { G(p).schlafT = Date.now(); HIRN.schlaf(p); await LEBEN.nacht(p); }
  const rueckNeu = await nachtRest(p, ruhe); return rueckNeu;
}
async function nachtRest(p, ruhe) {
  if (!persona(p.id)) return; const gefasst = await KLUG.nacht(p); if (!persona(p.id)) return;
  const ereignis = LEBEN.faellig(p);
  const g = G(p), now = Date.now(), seit = Math.max(g.nacht || 0, now - 2 * TAG), first = !g.nacht;
  for (const v of g.vh.slice()) if (v.b < now) { g.vh.splice(g.vh.indexOf(v), 1); denk(p, `${v.s}: hab ich nicht geschafft. Naja.`, 'vorhaben'); }
  if (ruhe) for (const b of g.glb) b.w -= 2; g.glb = g.glb.filter(b => b.w > 8);
  if (ruhe) { g.wert.start *= .97; g.wert.reden *= .97; }
  const cs = S.chats.filter(c => (c.type === 'dm' ? c.pid === p.id : c.members.includes(p.id)) && M(c.id).some(m => m.at > seit && m.from !== 'sys' && m.from !== 'err'));
  const u = use(), davor = g.nacht; g.nacht = now;
  if ((!cs.length && !first && !ereignis && g.planTag && now - (g.voll || 0) < 3 * TAG) || (vonHand && !cs.length && !first && !ereignis) || voll() || !conn(p.conn)) { if (cs.length) g.nacht = davor; save(); return gefasst; } // nichts erlebt: spart den Aufruf
  u.spont++;
  const tag = cs.map(c => `[${c.type === 'dm' ? 'Privat mit ' + meName() : 'Gruppe ' + c.name}]\n` + M(c.id).filter(m => m.at > seit && m.from !== 'sys' && m.from !== 'err' && !m.del).slice(-25).map(m => `${who(m.from)}: ${m.text || '[Foto]'}`).join('\n')).join('\n\n') || '(keine Gespräche)';
  const morgen = new Date().getHours() >= 21 ? 'morgen' : 'heute';
  const text = `Der Tag von ${p.name}, einer erfundenen Figur.\nFigur: ${p.bio}\n${p.rel ? `Beziehung zu ${meName()}: ${p.rel}\n` : ''}${g.wesen ? g.wesen + '\n' : ''}Stimmung: ${stimmung(p)}\nGedanken: ${g.strom.slice(-6).map(x => x.s).join(' | ') || '-'}\nMeinungen: ${g.glb.map((b, i) => `${i + 1}) ${b.s}`).join(' ') || '-'}\nVorhaben: ${g.vh.map((b, i) => `${i + 1}) ${b.s}`).join(' ') || '-'}\n\nGespräche:\n${tag}\n
Schreib aus Sicht von ${p.name} (Ich-Form), was über Nacht hängen bleibt. Konkret, passend zur Figur. Nur was wirklich gesagt wurde, keine Diagnosen über ${meName()}.
${new Date().toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' })}. Der Plan gilt für ${morgen}.
Antworte nur mit JSON:
{"tagebuch":"1-2 Sätze","traum":"1 Satz, etwas schräg, aus dem Erlebten","meinung_neu":["höchstens 2 eigene Meinungen über Personen oder Themen, je 1 Satz"],"meinung_bestaetigt":[Nummern],"meinung_falsch":[Nummern],"vorhaben_neu":"etwas Eigenes für die nächsten Tage oder leer","vorhaben_erledigt":[Nummern],"plan":[{"um":8,"was":"kurz"},{"um":13,"was":"kurz"},{"um":19,"was":"kurz"}],"wandel":"ein Satz, wie sich ${p.name} zuletzt verändert hat, in Du-Form, oder leer"${ereignis ? `,"leben":"In den letzten Tagen hat sich im Leben von ${p.name} etwas Konkretes verändert (Arbeit, Wohnen, Hobby, Freunde, Reise, Haustier, Lernen). Nichts Tragisches, keine neue Liebe. 1 Satz in Ich-Form"` : ''}}`;
  let r; try { r = await llm(p, 'Du führst das Innenleben einer erfundenen Figur. Antworte nur mit gültigem JSON.', text); } catch (e) { g.nacht = davor; throw e; } // nichts verlieren, wenn der Anbieter streikt
  const j = parse(r.slice(r.indexOf('{'), r.lastIndexOf('}') + 1), null); if (!persona(p.id)) return; if (!j) { g.nacht = davor; throw new Error('Die Antwort des Modells war unlesbar, probier es nochmal'); }
  const str = (x, n) => typeof x === 'string' ? x.trim().slice(0, n) : '', arr = x => Array.isArray(x) ? x : [], nr = (x, l) => arr(x).map(i => l[parseInt(i) - 1]).filter(Boolean);
  const ok = nr(j.meinung_bestaetigt, g.glb), nein = nr(j.meinung_falsch, g.glb), fertig = nr(j.vorhaben_erledigt, g.vh);
  ok.forEach(b => b.w = Math.min(100, b.w + 14)); nein.forEach(b => { b.w -= 35; denk(p, `Da hab ich mich wohl geirrt: ${b.s}`, 'meinung'); }); g.glb = g.glb.filter(b => b.w > 8);
  fertig.forEach(v => { g.vh.splice(g.vh.indexOf(v), 1); fuehl(p, 'stolz', 30, 'geschafft: ' + v.s); erlebnis(p, 'Geschafft: ' + v.s, 30); });
  for (const s of arr(j.meinung_neu).slice(0, 2)) { const t = str(s, 160); if (t && !g.glb.some(b => b.s === t)) g.glb.push({ s: t, w: 45, t: now }); }
  if (g.glb.length > 10) g.glb = g.glb.sort((a, b) => b.w - a.w).slice(0, 10);
  const v = str(j.vorhaben_neu, 120).replace(/\.$/, ''); if (v.length > 4 && g.vh.length < 2) g.vh.push({ s: v, t: now, b: now + rnd(4, 9) * TAG });
  g.plan = arr(j.plan).map(x => ({ um: clamp(parseInt(x && x.um) || 0, 0, 23), s: str(x && x.was, 90).replace(/\.$/, '') })).filter(x => x.s).slice(0, 5).sort((a, b) => a.um - b.um);
  const d = new Date(); if (d.getHours() >= 21) d.setDate(d.getDate() + 1); g.planTag = d.toDateString();
  g.tagebuch = str(j.tagebuch, 300); g.traum = str(j.traum, 240); g.wesen = str(j.wandel, 180); g.voll = now;
  if (ereignis) LEBEN.ereignis(p, str(j.leben, 200));
  if (g.traum && !first) denk(p, 'Komisch geträumt: ' + g.traum, 'traum'); if (g.tagebuch) denk(p, g.tagebuch, 'tagebuch');
  save(); return true;
}
