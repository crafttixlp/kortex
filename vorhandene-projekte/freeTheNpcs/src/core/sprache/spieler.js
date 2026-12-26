// Antworten an den Spieler: dieselben Bausteine wie unter Bewohnern. Die Art der Antwort (warm, kalt, patzig …)
// entscheidet talk.js an Zahlen; hier wird nur formuliert, und ein Thema aus deinem freien Text wird aufgegriffen,
// wenn der Bewohner etwas darüber weiß. Sonst sagt er ehrlich, dass er nichts weiß.
import { kontext, initSprache, reich, SPIELER, annehmen } from './kontext.js';
import { befinden } from './bau-rahmen.js';
import { erzaehle } from './bau-kern.js';
import { fHobby, fBeruf, fGesund, fTier, fFamilie, fFrage, erzaehlStoff, waehle } from './inhalt.js';
import { satz } from './grammatik.js';
import { sauber } from './stil.js';
import { HOBBY, DANK } from './worte.js';
import { stichworte } from '../understand.js';
import { feelingAbout, factsAbout } from '../memory.js';
import { spielerFrage } from './fragen.js';
import { h32 } from './zufall.js';

// Was der Bewohner zum Thema aus deinem Text sagen kann: Sätze oder null
function zumThema(state, n, K, themen) {
  for (const name of themen.namen) {
    if (name === n.name) return [K.w('sp-ich', ['Was willst du denn über mich wissen?', 'Über mich? Da gibt es nicht viel zu erzählen.'])];
    const gef = feelingAbout(n.mem, name), w = factsAbout(n.mem, name)[0];
    if (!gef && !w && !(n.rel?.[name]?.familiarity > 10)) return [`Über ${name} weiß ich nicht viel.`];
    const urteil = gef > 10 ? K.w('sp-p+', [`${name}? Mag ich gern.`, `Mit ${name} komme ich gut aus.`]) : gef < -10 ? K.w('sp-p-', [`Mit ${name} komme ich nicht so klar.`, `${name}? Da sag ich lieber nichts.`]) : K.w('sp-p0', [`${name} kenne ich ein bisschen.`, `Mit ${name} habe ich nicht viel zu tun.`]);
    return w ? [urteil, satz(`ich habe gehört, ${name} ${w.fact.startsWith(`${name} `) ? w.fact.slice(name.length + 1) : w.fact}`)] : [urteil];
  }
  for (const th of themen.themen) {
    let f = null;
    if (HOBBY[th]) {
      f = n.hobbies?.[th] ? fHobby(n, th) : null;
      if (!f) { const wer = state.npcs.find((x) => x !== n && x.hobby === th); return [wer ? `Da musst du ${wer.name} fragen, ${wer.name} kennt sich damit aus.` : K.w('sp-nix', ['Davon weiß ich nichts.', 'Davon verstehe ich nichts.'])]; }
    } else if (th === 'arbeit') f = fBeruf(n);
    else if (th === 'gesundheit') f = fGesund(n);
    else if (th === 'tier') f = fTier(state, n);
    else if (th === 'familie') f = fFamilie(state, n);
    else if (th === 'dorffrage') { f = fFrage(state, n); if (!f) return ['Im Moment gibt es keine Dorffrage, soweit ich weiß.']; if (f.stance == null) return ['Darüber habe ich mir noch keine Gedanken gemacht.']; }
    else if (th === 'wetter') f = state.wetter?.art ? { art: 'wetter', wetter: state.wetter.art } : null;
    const s = f && erzaehle(f, K);
    return s?.length ? s.slice(0, 2) : [K.w('sp-nix', ['Davon weiß ich nichts.', 'Da kann ich dir nichts zu sagen.', 'Keine Ahnung, ehrlich.'])];
  }
  return null;
}

// Statt nur „Das freut mich“ ein wahrer Satz aus dem eigenen Leben (Arbeit, Hobby, Wetter, Vorhaben …), wenn der Bewohner etwas zu erzählen hat
function konkret(state, n, K) {
  const k = waehle(h32(n.name, state.t, 'sp-konk'), erzaehlStoff(state, n, SPIELER, {}).filter((x) => x.fakt && x.fakt.art !== 'gehirn'), {});
  const s = k && erzaehle(k.fakt, K);
  return s?.length ? s[0] : null;
}
const KEY = {
  warm: () => DANK, verzeihen: () => ['Schon gut, vergessen wir es.', 'Na gut, Schwamm drüber.', 'Danke, das bedeutet mir was.', 'Ist in Ordnung.'],
  neutral: () => ['Hallo.', 'Na, guten Tag.', 'Tag auch.', 'Grüß dich.'], kalt: () => ['Ich muss weiter.', 'Hm. Ich habe zu tun.', 'Bis dann.', 'Jetzt nicht.'],
  patzig: () => ['Sag mal, geht es noch?', 'Das sagt der Richtige.', 'Misch dich nicht ein.', 'Selber.'], gekraenkt: () => ['Das war nicht nett von dir.', 'Autsch, das tut weh.', 'Was soll das?', 'Das hätte ich nicht gedacht.'],
};
// Antwort eines Bewohners auf dich. key: Art der Antwort (aus replyTo); freitext: was du geschrieben hast
export function antwortSpieler(state, n, intent, key, freitext = null) {
  if (!reich(state) || !n?.name) return null;
  initSprache(state);
  for (let salz = 0; salz < 4; salz++) {
    const K = kontext(state, n, SPIELER, { turn: 1 }, salz), out = [];
    const themen = freitext ? stichworte(freitext, state.npcs.map((x) => x.name)) : { namen: [], themen: [] };
    if (key === 'antwort') {
      const fq = freitext ? spielerFrage(state, n, freitext, K) : null; // echte Antwort auf deine Frage (fragen.js)
      if (fq?.length) { out.push(...fq); const text = out.join(' '); if (sauber(text) && text.length <= 200) { annehmen(state, n, K, text); state.spracheStats.zeilen++; return text; } out.length = 0; }
      if (intent === 'frage' && !themen.namen.length && !themen.themen.length) out.push(befinden(K));
      const t = zumThema(state, n, K, themen);
      if (intent === 'frage' && !t && n.gehirn?.stufe >= 4 && n.gehirn.frage && state.settings?.gehirn === 'lernend' && K.ob(0.5, 'sp-dasein')) out.push(n.gehirn.frage.text); // Fragen über das eigene Dasein (gehirn/)
      if (t) out.push(...t); else if (intent !== 'frage') out.push((K.ob(0.8, 'sp-konk2') && konkret(state, n, K)) || K.w('sp-plaud', ['Ach, man hat immer zu tun.', 'Ja, ich bin gern hier.', 'Mal so, mal so.', 'Bei mir läuft alles seinen Gang.']));
    } else if (key === 'neutral' && intent === 'gruss') {
      const op = n.rel?.Du?.affection ?? 0;
      out.push(op < -10 ? K.w('sp-g-', ['Hm. Na gut.', 'Ach, du.', 'Tag.']) : n.trait?.includes('grantig') && op < 30 ? K.w('sp-gg', ['Jaja, hallo.', 'Tag auch.', 'Hm, hallo.']) : K.w('sp-g', ['Hallo!', 'Moin!', 'Hey, schön!', 'Grüß dich!', 'Ach, hallo!', `${K.P.R.hallo}!`]));
    } else {
      out.push(K.w(`sp-${key}`, (KEY[key] ?? KEY.neutral)()));
      if (key === 'warm' && intent === 'kompliment' && K.ob(0.5, 'sp-zur')) out.push(K.w('sp-zur', ['Du bist auch ein guter Mensch.', 'Das gebe ich gern zurück.']));
      const t = zumThema(state, n, K, themen); if (t && ['warm', 'verzeihen'].includes(key)) out.push(...t);
      else if (!t && key === 'warm' && ['plaudern', 'kompliment'].includes(intent) && K.ob(0.7, 'sp-konk')) { const c = konkret(state, n, K); if (c) out.push(c); }
    }
    const text = out.join(' ');
    if (!sauber(text) || text.length > 160) continue;
    annehmen(state, n, K, text);
    state.spracheStats.zeilen++;
    return text;
  }
  state.spracheStats.zeilen++; state.spracheStats.fallback++;
  return null;
}
