// Treffen mehrerer Bewohner an einem Ort, nach dem Muster der Feste: einladen, zusagen, zur Zeit nachsehen, wer da ist.
// Dient der Schlichtung (schlichtung.js) und der Andacht (ritual.js). Importiert bewusst nicht sim.js.
import { dist, fmtTime, PLACES } from './world.js';
import { rnd, pick } from './rng.js';
import { SHARED_ACTIONS } from './plans.js';
import { plog, giveUp, endPlan, NOSHOW } from './planning.js';
import { npcNamed, say, withX } from './util.js';

const DAY = 1440, near = (a, b) => dist(a, b) < 70;
export const names = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} und ${xs.at(-1)}` : xs[0] ?? '');
// da ist, wer den Ort gewählt hat und dort (auch beim Umherschlendern) steht
export const presentAt = (p, x) => { const r = PLACES[p.place === 'social' ? 'platz' : 'park']; return x.action === p.place && x.x > r.x - 20 && x.x < r.x + r.w + 20 && x.y > r.y - 20 && x.y < r.y + r.h + 20; };

// Ein bis zwei Tage später, 17 bis 19 Uhr
export const makeGathering = (state, place) => withX(state, () => makeG(state, place));
function makeG(state, place) {
  const day = Math.floor(state.t / DAY) + 1 + Math.floor(rnd(state, 0, 2)), at = day * DAY + (17 + Math.floor(rnd(state, 0, 3))) * 60;
  return { place, at, until: at + 120, guests: [], invited: [], accepted: {}, status: 'einladend' };
}

function invite(state, host, o, p, cfg) {
  p.invited.push(o.name);
  plog(state, p, 'einladung', host.name, p.reason, `${host.name} lädt ${o.name} ${cfg.inviteText} ein (${fmtTime(p.at)})`, p.events[0].id, o.name);
  say(host, cfg.say(o), state, { an: o.name });
  const a = cfg.accept(state, p, o, host);
  const id = plog(state, p, a.accepted ? 'zusage' : 'absage', o.name, a.reason, `${o.name} sagt ${host.name} ${a.accepted ? 'zu' : 'ab'}`, undefined, host.name);
  if (!a.accepted) return say(o, pick(state, ['Heute lieber nicht.', 'Tut mir leid, ich kann nicht.']), state, { akt: 'absage', an: host.name });
  p.guests.push(o.name); p.accepted[o.name] = id; o.invites.push(p.id);
  say(o, pick(state, ['Gern, ich komme.', 'Das passt gut, bis dann.']), state, { akt: 'zusage', an: host.name });
}

// Läuft jede Spielminute für den Gastgeber. cfg: { inviteText, say(o), accept(state,p,o,host), eligible(x), minGuests, required, hold(state,host,here,gone,p) → Ereignis-ID, noun }
export const gatherStep = (state, n, p, cfg) => withX(state, () => step(state, n, p, cfg));
function step(state, n, p, cfg) {
  const t = state.t, miss = (cfg.required ?? []).filter((x) => !p.guests.includes(x));
  if (p.status === 'läuft') return t >= p.until ? endPlan(state, p, 'erfüllt') : undefined;
  if (t >= p.at + 45) {
    const guests = p.guests.map((g) => npcNamed(state, g)), here = guests.filter((g) => presentAt(p, g)), gone = guests.filter((g) => !presentAt(p, g));
    const goneReq = (cfg.required ?? []).filter((x) => gone.some((g) => g.name === x));
    if (presentAt(p, n) && here.length >= cfg.minGuests && !goneReq.length) { p.status = 'läuft'; return cfg.hold(state, n, here, gone, p); }
    const reason = !guests.length ? 'hat niemanden gefunden, der kommen wollte' : !presentAt(p, n) ? 'war selbst nicht rechtzeitig da' : goneReq.length ? `${goneReq[0]} ist nicht erschienen` : `hat nur ${here.length} von ${guests.length} Eingeladenen angetroffen`;
    const id = giveUp(state, p, n.name, reason, `${n.name} muss ${{ andacht: 'die Andacht', abstimmung: 'die Abstimmung', trauerfeier: 'die Trauerfeier' }[cfg.noun] ?? 'das Gespräch'} absagen`);
    for (const g of gone) plog(state, p, 'vorhaben-gescheitert', g.name, g.action === p.place ? 'war noch unterwegs' : NOSHOW[g.action], `${g.name} ist nicht gekommen`, id, n.name);
    return id;
  }
  if (t >= p.at - 120) {
    if (p.guests.length < cfg.minGuests || miss.length) giveUp(state, p, n.name, `${p.guests.length ? `hat nur ${p.guests.length} Zusagen${miss.length ? `, ${miss[0]} fehlt` : ''}` : 'hat keine Zusage'} und sagt lieber ab`, `${n.name} sagt ab`);
    return;
  }
  for (const x of state.npcs) {
    if (x === n || p.invited.includes(x.name) || !cfg.eligible(x) || !(n.arrived && x.arrived && n.action === x.action && SHARED_ACTIONS.includes(n.action) && near(n, x))) continue;
    invite(state, n, x, p, cfg);
  }
}
