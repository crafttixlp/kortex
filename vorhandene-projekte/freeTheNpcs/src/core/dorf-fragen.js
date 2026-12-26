// Katalog der Dorffragen als Daten: wer sie aus welchem Grund stellt (nutzen, why), welche Haltung dazugehört (att),
// und was ein Ja im Dorf verändert (apply). nutzen: eigener Vorteil -1..1 aus Bedürfnissen, Geld, Charakter und Hobbys.
import { stimmeOf, machtStat } from './macht.js';
import { FEST_COST } from './fest.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const att = (n, k) => (n.attitudes?.[k] ?? 0) / 100;
const lean = (n, k) => (n.w?.[k] ?? 1) - 1;
const poor = (n) => clamp((60 - n.money) / 60, 0, 1);
const kasse = (state) => Math.round(state.macht?.kasse ?? 0);
// Park und Dorffest kosten so viel wie ein Fest und zählen in der Kasse auch so (kasseFest); ist nicht genug darin, zahlt niemand
export function spend(state) {
  const m = state.macht;
  if (!m || m.kasse < FEST_COST) return 0;
  m.kasse -= FEST_COST; m.soll -= FEST_COST; machtStat(state, 'kasseFest');
  return FEST_COST;
}

export const FRAGEN = {
  park: {
    label: 'Park vergrößern', frage: 'Soll der Park vergrößert werden?', att: ['arbeit', -1],
    beschluss: 'Der Park wird vergrößert, im Park erholt man sich besser',
    possible: (state) => state.dorf.park < 2,
    nutzen(state, n) {
      const l = n.leisure ?? { relax: 0, hobby: 0 }, parkLean = l.relax / (l.relax + l.hobby + 600);
      return clamp(1.2 * (parkLean - 0.4) + 0.5 * (50 - n.needs.fun) / 50 + 0.3 * lean(n, 'relax') - (kasse(state) < FEST_COST ? 0.1 : 0), -1, 1);
    },
    why: (state, n) => `verbringt viel Zeit im Park (Spaß ${Math.round(n.needs.fun)}) und wünscht sich dort mehr Platz und Bänke`,
    apply(state) { state.dorf.park++; const c = spend(state); return `Der Park wächst (Stufe ${state.dorf.park})${c ? `, ${c} € aus der Dorfkasse` : ', die Dorfkasse ist zu leer, also packen alle selbst an'}`; },
  },
  markt: {
    label: 'Markttag einführen', frage: 'Soll es samstags einen Markttag am Marktplatz geben?', att: ['geselligkeit', 1],
    beschluss: 'Samstags ist Markttag am Marktplatz, dort kommt man leichter ins Gespräch',
    possible: (state) => !state.dorf.markt,
    nutzen: (state, n) => clamp(0.6 * (55 - n.needs.social) / 55 + 0.7 * lean(n, 'social') + 0.3 * att(n, 'geselligkeit'), -1, 1),
    why: (state, n) => (n.needs.social < 45 ? `fühlt sich oft einsam (Kontakte ${Math.round(n.needs.social)}) und wünscht sich einen Tag, an dem alle zusammenkommen` : 'ist gern unter Leuten und wünscht sich einen Markttag, an dem am Marktplatz etwas los ist'),
    apply(state) { state.dorf.markt = true; return 'Ab jetzt ist samstags Markttag'; },
  },
  'abgabe-hoch': {
    label: 'Beitrag erhöhen', frage: 'Sollen die Beiträge zur Dorfkasse erhöht werden?', att: ['geben', 1],
    beschluss: 'Die Beiträge zur Dorfkasse steigen um die Hälfte',
    possible: (state) => state.dorf.abgabe < 1,
    nutzen: (state, n) => clamp(0.5 * att(n, 'geben') - 0.7 * poor(n) + (stimmeOf(state) === n.name ? 0.4 : 0) + (kasse(state) < 25 ? 0.3 : 0), -1, 1),
    why: (state, n) => (stimmeOf(state) === n.name ? `braucht als Dorfstimme mehr in der Kasse (nur ${kasse(state)} €)` : `sieht, dass in der Dorfkasse nur ${kasse(state)} € liegen, und will, dass jeder mehr beiträgt`),
    apply(state) { state.dorf.abgabe++; return 'Die Beiträge zur Dorfkasse steigen'; },
  },
  'abgabe-runter': {
    label: 'Beitrag senken', frage: 'Sollen die Beiträge zur Dorfkasse gesenkt werden?', att: ['geben', -1],
    beschluss: 'Die Beiträge zur Dorfkasse werden halbiert',
    possible: (state) => state.dorf.abgabe > -1,
    nutzen: (state, n) => clamp(0.9 * poor(n) - 0.4 * att(n, 'geben') - (stimmeOf(state) === n.name ? 0.4 : 0) - (kasse(state) < 25 ? 0.2 : 0), -1, 1),
    why: (state, n) => `hat nur ${Math.round(n.money)} € und findet die Beiträge zur Dorfkasse zu hoch`,
    apply(state) { state.dorf.abgabe--; return 'Die Beiträge zur Dorfkasse sinken'; },
  },
  ruhe: {
    label: 'Abendruhe', frage: 'Soll es abends ab 21 Uhr ruhiger zugehen?', att: ['geselligkeit', -1],
    beschluss: 'Ab 21 Uhr ist Abendruhe, am Marktplatz wird dann weniger geplaudert',
    possible: (state) => !state.dorf.ruhe,
    nutzen: (state, n) => clamp(-0.9 * lean(n, 'social') + 0.35 * (8 - (n.wake ?? 8)) / 2 + 0.4 * (45 - n.needs.energy) / 45 - 0.3 * att(n, 'geselligkeit'), -1, 1),
    why: (state, n) => ((n.wake ?? 8) <= 7 ? `steht früh auf (um ${n.wake} Uhr) und möchte abends mehr Ruhe` : 'ist abends oft müde und möchte, dass es ab 21 Uhr ruhiger wird'),
    apply(state) { state.dorf.ruhe = true; return 'Ab 21 Uhr ist Abendruhe'; },
  },
  fest: {
    label: 'Dorffest jedes Jahr', frage: 'Soll jedes Dorfjahr ein Dorffest stattfinden?', att: ['geselligkeit', 1],
    beschluss: 'Jedes Dorfjahr gibt es ein Dorffest für alle',
    possible: (state) => !state.dorf.fest,
    nutzen: (state, n) => clamp(0.8 * lean(n, 'social') + 0.4 * att(n, 'geselligkeit') + 0.3 * (n.mood ?? 0) / 100 + 0.3 * (50 - n.needs.fun) / 50 - 0.2 * poor(n), -1, 1),
    why: (state, n) => `feiert gern (Stimmung ${Math.round(n.mood ?? 0)}) und wünscht sich jedes Dorfjahr ein Dorffest`,
    apply(state, f) {
      const J = state.jahrTage ?? 24, day = Math.floor(state.t / 1440);
      state.dorf.fest = true; state.dorf.festAt = (Math.floor(day / J) + 1) * J; state.dorf.festBy = f.by;
      return `Das erste Dorffest ist an Tag ${state.dorf.festAt + 1}`;
    },
  },
};
export const FRAGE_KEYS = Object.keys(FRAGEN);
