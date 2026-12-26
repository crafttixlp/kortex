// Fragen des Spielers wirklich beantworten: Was hast du vor? Warum? Wer ist dein Freund? Was hältst du von Otto?
// Die Antwort kommt aus dem echten Zustand des Bewohners (Handlung, Vorhaben, Ziel, Beziehungen, Gefühle, Gehörtes).
// Nur Worte: liest den Zustand, ändert keine Zahl und zieht nie aus state.rng (Auswahl per Hash über K.w).
import { peekRelation } from '../relations.js';
import { activity } from '../hobbies.js';
import { describePlan, planById } from '../plans.js';
import { goalText, goalProgress, dominantFeeling } from '../inner.js';
import { partnerOf } from '../paar.js';
import { loveOf } from '../liebe.js';

const DAY = 1440;
const andere = (state, n) => state.npcs.filter((o) => o !== n && o.name !== n.name);
const aff = (n, name) => peekRelation(n.rel, name).affection;
const vertrautMitDir = (n) => { const r = peekRelation(n.rel, 'Du'); return r.affection >= 12 || r.trust >= 50; };
const S = (s) => (/[.!?…“]$/.test(s) ? s : `${s}.`);

// Welche Art Frage? Reihenfolge zählt (die genaueste zuerst)
const ARTEN = [
  ['mich', /(magst|liebst) du mich|(hältst|denkst) du (von mir|über mich)|wie findest du mich|bin ich (dein|nett)/],
  ['liebe', /verliebt|liebst du|schwarm|herzblatt|zusammen mit|partner|beziehung mit/],
  ['feinde', /nicht (leiden|ausstehen|mögen|magst)|wen magst du nicht|wer nervt|streit|feind|ärger(st)? dich|wer (geht|ist) dir (auf|zu)/],
  ['freunde', /freund|wen magst du|magst du jemand|wen hast du gern|wer ist dir (wichtig|lieb)|mit wem/],
  ['warum', /\b(warum|wieso|weshalb)\b/],
  ['vorhaben', /was (machst|tust|treibst) du|was hast du (heute |noch |morgen )?vor|vorhaben|was planst|pläne|wohin|wo willst du hin|was willst du (jetzt|heute|gleich)/],
  ['ziel', /\bziel|wunsch|wünschst|was willst du (im leben|erreichen)|traum vom|wovon träumst|was ist dir wichtig/],
  ['neues', /\bneu(es|igkeit)|was gibt('?s| es)|tratsch|klatsch|gehört|was ist (passiert|los im dorf)|erzähl (mal )?was|was geht im dorf/],
  ['selbst', /wer bist du|erzähl (mal )?(von|über) dir|über dich|wie alt|was arbeitest|was ist dein (beruf|job)|was bist du für/],
  ['befinden', /wie geht|wie fühlst|wie läuft('?s| es)|alles (gut|klar|ok)|bist du (traurig|sauer|müde|glücklich|wütend|krank|einsam|froh)|was ist los|was hast du denn|geht('?s| es) dir/],
];
export function frageArt(text, namen = []) {
  const t = String(text ?? '').toLowerCase();
  for (const [art, re] of ARTEN) if (art === 'mich' && re.test(t)) return { art };
  const name = namen.find((x) => new RegExp(`(^|[^a-zäöüß])${x.toLowerCase()}($|[^a-zäöüß])`).test(t));
  if (name) return { art: 'person', name };
  for (const [art, re] of ARTEN) if (re.test(t)) return { art };
  return null;
}

// ---------- Bausteine in der Ich-Form ----------
function jetztTun(n, K) {
  const a = n.action, hb = a === 'hobby' && n.doing ? activity(n.doing)?.label : null;
  if (hb) return K.w('fq-tun-h', [`Ich nehme mir gerade Zeit für ${hb}.`, `Gerade ist ${hb} dran.`]);
  return K.w(`fq-tun-${a}`, {
    eat: ['Ich hole mir gerade was zu essen.', 'Ich will mir was zu essen holen.'],
    work: ['Ich bin bei der Arbeit.', 'Ich arbeite gerade.'],
    sleep: ['Ich will eigentlich nur noch ins Bett.', 'Ich gehe gleich schlafen.'],
    social: ['Ich schaue mal, wer am Marktplatz ist.', 'Ich suche ein bisschen Gesellschaft.'],
    relax: ['Ich sitze ein bisschen im Park.', 'Ich ruhe mich ein bisschen aus.'],
    pflege: ['Ich kümmere mich um jemanden, der krank ist.'],
    greet: ['Ich wollte dich gerade begrüßen.'],
    avoid: ['Ich wollte eigentlich meine Ruhe haben.'],
  }[a] ?? ['Nichts Besonderes gerade.', 'Ich laufe ein bisschen herum.']);
}
function grundTun(n, K) {
  const a = n.action, nd = n.needs ?? {};
  if (a === 'eat') return nd.hunger < 25 ? K.w('fq-gr-e1', ['Mir knurrt der Magen.', 'Ich habe einen Bärenhunger.']) : K.w('fq-gr-e2', ['Ich hatte Lust auf ein Brötchen.', 'Ein bisschen Hunger habe ich schon.']);
  if (a === 'work') return (n.money ?? 50) < 20 ? `Ich habe nur noch ${Math.max(0, Math.round(n.money))} €, ich brauche Geld.` : n.goal?.kind === 'sparen' ? 'Ich will Geld zurücklegen, also arbeite ich.' : K.w('fq-gr-w', ['Die Arbeit macht sich nicht von allein.', 'Jemand muss es ja machen.']);
  if (a === 'sleep') return K.w('fq-gr-s', ['Ich bin hundemüde.', 'Mir fallen gleich die Augen zu.']);
  if (a === 'social') return K.w('fq-gr-so', ['Mir fehlt ein bisschen Gesellschaft.', 'Allein ist es mir gerade zu still.']);
  if (a === 'relax') return K.w('fq-gr-r', ['Ich brauche mal eine Pause.', 'Ich muss den Kopf freikriegen.']);
  if (a === 'hobby') return K.w('fq-gr-h', ['Das macht mir einfach Spaß.', 'Dabei kann ich am besten abschalten.']);
  if (a === 'pflege') return 'Wer krank ist, sollte nicht allein sein.';
  return null;
}
// Vorhaben in der Ich-Form (describePlan erzählt in der dritten Person)
const ICH = [[/^Will /, 'Ich will '], [/^Ist /, 'Ich bin '], [/^Hat /, 'Ich habe '], [/^Trifft sich /, 'Ich treffe mich '], [/^Lädt /, 'Ich lade '], [/^Gibt /, 'Ich gebe '], [/^Feiert /, 'Ich feiere '], [/^Kandidiert /, 'Ich kandidiere ']];
export function planSatz(state, n) {
  const p = n.plan ?? (n.invites ?? []).map((id) => planById(state, id)).find((x) => x && x.until > state.t);
  if (!p) return null;
  let s = describePlan(p, n);
  const r = ICH.find(([re]) => re.test(s));
  if (!r) return null;
  s = s.replace(r[0], r[1]).replace(/ und sucht /, ' und suche ').replace(/, (\d+) Zusagen\./, (m, z) => `, ${z} haben schon zugesagt.`);
  return S(s);
}
const zielIch = (g) => `Ich will ${goalText(g).replace(/^sich /, 'mich ')}`;
function zielSatz(state, n, K) {
  if (!n.goal) return null;
  const p = goalProgress(state, n), wie = p < 0.15 ? 'Ich habe gerade erst angefangen.' : p < 0.5 ? 'Ein Stück bin ich schon weiter.' : p < 0.85 ? 'Ich bin gut vorangekommen.' : 'Ich habe es fast geschafft.';
  return [S(zielIch(n.goal)), K.ob(0.7, 'fq-zw') ? wie : null].filter(Boolean);
}
// Warum fühlt sich jemand so? Der Grund steht in der dritten Person („hat ein Ziel erreicht“); einfache Formen werden zum Nebensatz.
function weil(why) {
  if (!why || /[,;]/.test(why) || why.length > 60) return null;
  let m;
  if ((m = /^hat (.+) (\S+)$/.exec(why))) return `weil ich ${m[1]} ${m[2]} habe`;
  if ((m = /^wurde (.+)$/.exec(why))) return `weil ich ${m[1]} wurde`;
  if ((m = /^ist (.+) (\S+)$/.exec(why))) return `weil ich ${m[1]} ${m[2]} bin`;
  return null;
}
const GEF = {
  aerger: (a) => (a ? `Ich ärgere mich über ${a}` : 'Ich bin ziemlich verärgert'), trauer: () => 'Mir ist schwer ums Herz', angst: (a) => (a ? `Ich habe Angst vor ${a}` : 'Mir ist etwas bange'),
  einsamkeit: () => 'Ich fühle mich ein bisschen einsam', eifersucht: (a) => (a ? `Ich bin eifersüchtig wegen ${a}` : 'Ich bin eifersüchtig'),
  freude: () => 'Mir geht es richtig gut', stolz: () => 'Ich bin ziemlich stolz', dankbarkeit: (a) => (a ? `Ich bin ${a} so dankbar` : 'Ich bin gerade sehr dankbar'),
};
function befindenSatz(n) {
  const d = dominantFeeling(n);
  if (!d) return null;
  const about = d.about === 'Du' ? (d.feeling === 'aerger' ? 'dich' : 'dir') : d.about;
  const w = weil(d.why), kern = GEF[d.feeling]?.(about);
  if (!kern) return null;
  return S(w && kern.length < 45 ? `${kern}, ${w}` : kern);
}
const bedarf = (n) => (n.needs?.hunger < 20 ? 'Und Hunger habe ich auch.' : n.needs?.energy < 15 ? 'Und ich bin todmüde.' : null);
function meinungUeber(state, n, name, K) {
  const o = state.npcs.find((x) => x.name === name), r = peekRelation(n.rel, name), p = partnerOf(state, n);
  if (p?.name === name) return K.w('fq-p-partner', [`${name}? Wir sind zusammen, das weißt du doch.`, `${name} ist mir das Wichtigste.`]);
  if ((n.kinder ?? []).includes(name)) return K.w('fq-p-kind', [`${name} ist mein Kind, ich bin so stolz.`, `${name}? Mein Kind, mein Ein und Alles.`]);
  if ((n.eltern ?? []).includes(name)) return K.w('fq-p-eltern', [`${name} hat mich großgezogen.`, `Ohne ${name} wäre ich nicht, wer ich bin.`]);
  if (!o || r.familiarity < 5) return `Mit ${name} hatte ich bisher kaum zu tun.`;
  const a = r.affection;
  const urteil = a >= 30 ? K.w('fq-p++', [`${name} ist mir richtig ans Herz gewachsen.`, `Auf ${name} lasse ich nichts kommen.`, `Mit ${name} verstehe ich mich prima.`])
    : a >= 10 ? K.w('fq-p+', [`${name} mag ich gern.`, `Mit ${name} komme ich gut aus.`, `${name} ist in Ordnung.`])
      : a <= -25 ? K.w('fq-p--', [`${name} kann ich nicht ausstehen.`, `Hör mir bloß auf mit ${name}.`])
        : a <= -8 ? K.w('fq-p-', [`Mit ${name} werde ich nicht richtig warm.`, `${name} ist mir manchmal zu viel.`])
          : K.w('fq-p0', [`${name} kenne ich ein bisschen, mehr nicht.`, `Zu ${name} habe ich keine besondere Meinung.`]);
  const zus = r.trust < 20 ? 'Trauen tue ich der Sache aber nicht.' : r.trust >= 70 ? `Und ${name} vertraue ich.` : null;
  const gehoert = n.mem?.knowledge?.filter((k) => k.about === name && k.source !== 'selbst').sort((x, y) => y.t - x.t)[0];
  const extra = gehoert && gehoert.fact.length < 70 ? `Ich habe gehört, ${name} ${gehoert.fact.startsWith(`${name} `) ? gehoert.fact.slice(name.length + 1) : gehoert.fact}.` : zus;
  return [urteil, extra].filter(Boolean).join(' ');
}

// Antwort auf eine Frage des Spielers: Liste von Sätzen oder null (dann antwortet der alte Weg)
export function spielerFrage(state, n, text, K) {
  const q = frageArt(text, andere(state, n).map((o) => o.name));
  if (!q) return null;
  const leute = andere(state, n).filter((o) => peekRelation(n.rel, o.name).familiarity >= 5);
  switch (q.art) {
    case 'person': return [meinungUeber(state, n, q.name, K)];
    case 'mich': {
      const r = peekRelation(n.rel, 'Du');
      return [r.affection >= 30 ? K.w('fq-m++', ['Ja, ich mag dich wirklich.', 'Du bist mir ans Herz gewachsen.']) : r.affection >= 10 ? K.w('fq-m+', ['Ja, ich mag dich.', 'Du bist in Ordnung, finde ich.'])
        : r.affection <= -20 ? K.w('fq-m--', ['Ehrlich? Nicht besonders.', 'Wenn ich ehrlich bin: nein.']) : r.affection <= -5 ? K.w('fq-m-', ['Du gehst mir manchmal auf die Nerven.', 'Ich bin mir noch nicht sicher.'])
          : K.w('fq-m0', ['Ich kenne dich ja noch kaum.', 'Frag mich in ein paar Tagen noch mal.'])];
    }
    case 'freunde': {
      const top = leute.filter((o) => o.name !== 'Du').sort((a, b) => aff(n, b.name) - aff(n, a.name));
      const out = [];
      if (top[0] && aff(n, top[0].name) >= 15) {
        out.push(K.w('fq-f1', [`Am besten verstehe ich mich mit ${top[0].name}.`, `${top[0].name} ist mir am liebsten.`]));
        if (top[1] && aff(n, top[1].name) >= 15) out.push(`Und mit ${top[1].name} auch.`);
      } else if (top[0] && aff(n, top[0].name) > 3) out.push(`Richtige Freunde habe ich hier noch nicht. Am ehesten noch ${top[0].name}.`);
      else out.push(K.w('fq-f0', ['Ehrlich gesagt habe ich hier noch keine richtigen Freunde.', 'Richtige Freunde? Bisher nicht.']));
      if (aff(n, 'Du') >= 25) out.push('Und du gehörst inzwischen auch dazu.');
      return out;
    }
    case 'feinde': {
      const low = leute.sort((a, b) => aff(n, a.name) - aff(n, b.name))[0];
      if (!low || aff(n, low.name) > -8) return [K.w('fq-x0', ['Eigentlich komme ich mit allen ganz gut aus.', 'Streit habe ich mit niemandem, zum Glück.'])];
      if (!vertrautMitDir(n)) return [K.w('fq-x-', ['Über andere rede ich nicht so gern.', 'Das behalte ich lieber für mich.'])];
      return [aff(n, low.name) <= -25 ? `Mit ${low.name} komme ich überhaupt nicht klar.` : `${low.name} geht mir manchmal auf die Nerven.`, K.w('fq-x+', ['Aber sag es nicht weiter.', 'Das bleibt unter uns, ja?'])];
    }
    case 'liebe': {
      const p = partnerOf(state, n);
      if (p) return [K.w('fq-l-p', [`Ich bin mit ${p.name} zusammen.`, `${p.name} und ich sind ein Paar.`]), K.w('fq-l-p2', ['Ich bin froh darüber.', 'Das tut mir gut.'])];
      const s = andere(state, n).map((o) => [o, loveOf(n, o)]).sort((a, b) => b[1] - a[1])[0];
      if (s && s[1] >= 25) return vertrautMitDir(n) ? [`Na ja, ${s[0].name} geht mir nicht aus dem Kopf.`, 'Aber verrat das niemandem!'] : [K.w('fq-l-v', ['Das geht dich nichts an.', 'Darüber rede ich nicht.']), 'Wieso fragst du?'];
      return [K.w('fq-l0', ['Verliebt? Nein, im Moment nicht.', 'Nein, da ist gerade niemand.'])];
    }
    case 'warum': return [grundTun(n, K) ?? befindenSatz(n) ?? 'Einfach so, glaube ich.'];
    case 'vorhaben': {
      const out = [jetztTun(n, K)], pl = planSatz(state, n);
      if (pl) out.push(pl); else if (n.goal) out.push(`${K.w('fq-vz', ['Und eigentlich', 'Und überhaupt'])}: ${zielIch(n.goal).replace(/^Ich will/, 'ich will')}.`);
      else { const g = grundTun(n, K); if (g) out.push(g); }
      return out;
    }
    case 'ziel': {
      const z = zielSatz(state, n, K), w = n.gehirn?.wunsch?.text;
      if (z) return z;
      if (w) return [S(`Ich habe mir vorgenommen: ${w}`)];
      return [K.w('fq-z0', ['Ein großes Ziel habe ich gerade nicht.', 'Im Moment lebe ich einfach so in den Tag.'])];
    }
    case 'neues': {
      const k = n.mem?.knowledge?.filter((x) => x.source !== 'selbst' && x.about !== n.name && x.about !== 'Du' && state.t - (x.t ?? 0) < 6 * DAY && x.fact.length < 80).sort((a, b) => b.t - a.t)[0];
      if (k) return [`${K.w('fq-n', ['Ich habe gehört,', 'Man erzählt sich,', 'Angeblich'])} ${k.about} ${k.fact.startsWith(`${k.about} `) ? k.fact.slice(k.about.length + 1) : k.fact}.`.replace('Angeblich ', 'Angeblich: ')];
      const e = n.mem?.episodes?.filter((x) => state.t - x.t < 3 * DAY && Math.abs(x.feeling) >= 8 && !['tagesnotiz', 'gespraech', 'gruss', 'gemeinsame-zeit', 'erkenntnis', 'traum'].includes(x.kind) && x.text.length < 110).sort((a, b) => Math.abs(b.feeling) - Math.abs(a.feeling))[0];
      if (e) return [K.w('fq-n-e', ['Bei mir war was los:', 'Neulich erst:']), S(e.text)];
      return [K.w('fq-n0', ['Hier passiert gerade nicht viel.', 'Nichts, was ich wüsste.'])];
    }
    case 'selbst': {
      const out = [`Ich bin ${n.name}${n.age ? `, ${Math.floor(n.age)} Jahre alt` : ''}.`];
      if (n.beruf?.name) out.push(`Ich arbeite als ${n.beruf.name}.`);
      if (n.hobby) out.push(`Am liebsten mache ich ${activity(n.hobby)?.label ?? n.hobby}.`);
      else if (n.trait) out.push(`Man sagt, ich sei ${String(n.trait).split(',')[0].trim()}.`);
      return out.slice(0, 3);
    }
    case 'befinden': {
      const b = befindenSatz(n);
      return b ? [b, bedarf(n)].filter(Boolean) : null; // ohne starkes Gefühl: die gewohnte Antwort zum Befinden
    }
  }
  return null;
}
