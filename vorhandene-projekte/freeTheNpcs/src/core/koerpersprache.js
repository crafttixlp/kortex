// Körpersprache (Etappe 13a): Gefühle und Beziehungen als sichtbare Signale je Bewohner. Rein: liest nur, legt nichts an, zieht keinen Zufall.
// Die Signale sind eine Ansicht auf den Zustand (Gefühle, Stimmung, Beziehungen, Groll, Müdigkeit, Nachbarn in der Nähe); eine Ansicht (Karte, Minecraft)
// kann sie darstellen: Freunde stehen näher, Zerstrittene wenden sich ab, Trauer lässt den Kopf hängen, Freude winkt, Wut stapft davon.
// Felder: haltung, geste, zugewandt (Name oder null), abgewandt (Name oder null), abstand ({ Name: Wunschabstand in Pixeln }), blickGrad (Grad 0..359 oder null).
import { peekRelation } from './relations.js';
import { stimmenAn } from './stimmen-basis.js';

export const NAHBEREICH = 160, MAX_NACHBARN = 3;
export const ABSTAND = { paar: 14, freund: 22, bekannt: 42, feind: 95 }; // Wunschabstand in Pixeln (der Kern hält mindestens 16)
export const HALTUNGEN = ['aufrecht', 'offen', 'gebeugt', 'angespannt', 'geduckt', 'muede', 'zurueckgezogen', 'schwach', 'liegt'];
export const GESTEN = ['winken', 'stapfen', 'kopfhaengen', 'zittern'];

const gef = (n, f) => n.feelings?.[f] ?? 0;
const winkel = (dx, dy) => Math.round(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360);
const istPaar = (state, n, o) => (state.paare ?? []).some((p) => (p.a === n.name && p.b === o.name) || (p.b === n.name && p.a === o.name));

// Wie jemand dasteht: aus dem stärksten Gefühl, der Stimmung und dem Körper
export function haltungVon(n) {
  if (n.action === 'sleep' && n.arrived) return 'liegt';
  if (n.gesund?.krank) return 'schwach';
  if (gef(n, 'angst') >= 25) return 'geduckt';
  if (gef(n, 'aerger') >= 25) return 'angespannt';
  if (gef(n, 'trauer') >= 25 || (n.mood ?? 0) <= -35) return 'gebeugt';
  if (gef(n, 'einsamkeit') >= 30) return 'zurueckgezogen';
  if ((n.needs?.energy ?? 100) < 20) return 'muede';
  if (gef(n, 'freude') >= 25 || gef(n, 'stolz') >= 25 || (n.mood ?? 0) >= 35) return 'offen';
  return 'aufrecht';
}
// Wie jemand zu einem anderen steht: 'paar', 'freund', 'bekannt' oder 'feind' (Abneigung, Groll oder Ärger auf genau diesen)
export function stehtZu(state, n, o) {
  const r = peekRelation(n.rel, o.name), groll = n.m3?.groll?.[o.name]?.wert ?? 0, argwohn = gef(n, 'aerger') >= 25 && n.feelCause?.aerger?.about === o.name;
  if (r.affection <= -25 || groll >= 20 || argwohn) return 'feind';
  if (istPaar(state, n, o)) return 'paar';
  return r.affection >= 40 ? 'freund' : 'bekannt';
}

// Signale eines Bewohners (null bei Schalter 'aus' oder wenn er nicht im Dorf steht)
export function koerpersprache(state, n) {
  if (!stimmenAn(state) || n.reise) return null;
  const nah = state.npcs.filter((o) => o !== n && !o.reise && Math.hypot(o.x - n.x, o.y - n.y) <= NAHBEREICH)
    .map((o) => ({ o, d: Math.hypot(o.x - n.x, o.y - n.y), s: stehtZu(state, n, o) })).sort((a, b) => a.d - b.d || a.o.id - b.o.id).slice(0, MAX_NACHBARN);
  const freund = nah.filter((x) => x.s === 'freund' || x.s === 'paar').sort((a, b) => peekRelation(n.rel, b.o.name).affection - peekRelation(n.rel, a.o.name).affection)[0] ?? null, feind = nah.find((x) => x.s === 'feind') ?? null;
  const haltung = haltungVon(n);
  const geste = haltung === 'liegt' ? null : gef(n, 'aerger') >= 40 ? 'stapfen' : gef(n, 'angst') >= 40 ? 'zittern' : gef(n, 'trauer') >= 40 ? 'kopfhaengen' : gef(n, 'freude') >= 30 && freund ? 'winken' : null;
  const ziel = feind ? { x: n.x - (feind.o.x - n.x), y: n.y - (feind.o.y - n.y) } : freund ? freund.o : null; // vom Feind weg, zum Freund hin
  return {
    haltung, geste, zugewandt: freund?.o.name ?? null, abgewandt: feind?.o.name ?? null,
    abstand: Object.fromEntries(nah.map((x) => [x.o.name, ABSTAND[x.s]])), blickGrad: ziel ? winkel(ziel.x - n.x, ziel.y - n.y) : null,
  };
}
