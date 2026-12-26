// Weitergeben: Im Gespräch erklärt ein Bewohner dem anderen eine eigene Entdeckung. Der Zuhörer erkennt sie sofort, wenn er selbst
// schon Ähnliches erlebt hat (eigene Häufung nah am Konzept), sonst merkt er sich das Wort nur vom Hören und muss es erst selbst
// erleben (schicht.js: wiedererkennen), sonst vergisst er es wieder. Haben beide für dieselbe Sache verschiedene Wörter, setzt
// sich das verbreitetere durch (bei Gleichstand das ältere). Ohne Zufall.
import { emit } from '../events.js';
import { addEpisode } from '../memory.js';
import { peekRelation } from '../relations.js';
import { entdeckenAn, konzepte, bereich, abstand, alsZahlen, bestaetige, eigenFrei, GRENZEN } from './schicht.js';

const PAUSE = 6 * 60;
export function entdeckenGespraech(state, a, b) {
  if (!entdeckenAn(state) || !state.entdeckungen) return;
  for (const [sp, li] of [[a, b], [b, a]]) {
    if ((sp.age ?? 30) < 6 || (li.age ?? 30) < 6) continue;
    if (state.t - (sp.entd?.gesagt ?? -PAUSE) < PAUSE) continue;
    if (peekRelation(sp.rel, li.name).affection < 5) continue; // man erklärt Eigenes nur, wem man etwas zugeneigt ist
    const kon = Object.values(konzepte(state)).filter((k) => k.kenner[sp.name]?.eigen && !k.kenner[li.name]).sort((x, y) => y.kenner[sp.name].s - x.kenner[sp.name].s || x.t - y.t)[0];
    if (!kon) continue;
    (sp.entd ??= { w: null, b: {} }).gesagt = state.t;
    erklaere(state, sp, li, kon);
  }
}
export function erklaere(state, sp, li, kon) {
  const B = bereich(kon.bereich), p = alsZahlen(kon.p), wieder = B?.wieder ?? GRENZEN.wieder;
  // Hat der Zuhörer ein eigenes Wort für dasselbe? Dann konkurrieren die Wörter
  const eigenes = Object.values(konzepte(state)).find((k) => k !== kon && k.bereich === kon.bereich && k.kenner[li.name]?.eigen && abstand(p, alsZahlen(k.p)) <= wieder);
  if (eigenes) {
    const za = Object.keys(kon.kenner).length, zb = Object.keys(eigenes.kenner).length, sieger = za > zb || (za === zb && kon.t <= eigenes.t) ? kon : eigenes, verlierer = sieger === kon ? eigenes : kon;
    const wer = sieger === kon ? li : sp; // wer sein Wort aufgibt
    const war = !!verlierer.kenner[wer.name]?.eigen; delete verlierer.kenner[wer.name]; sieger.kenner[wer.name] = { s: 2, t: state.t, eigen: war || !!sieger.kenner[wer.name]?.eigen }; // eigen bleibt, was es war (der Tausch ändert die Zahl nicht)
    for (const F of Object.values(wer.entd?.b ?? {})) for (const h of F.k) if (h.kon === verlierer.id) h.kon = sieger.id;
    emit(state, { type: 'wortstreit', actor: wer.name, about: (wer === li ? sp : li).name, cause: sieger.ev ?? null, reason: `„${sieger.wort}“ und „${verlierer.wort}“ meinen dasselbe (${sieger.bedeutung}); „${sieger.wort}“ kennen mehr`,
      text: `${wer.name} sagt statt „${verlierer.wort}“ jetzt „${sieger.wort}“, wie ${(wer === li ? sp : li).name}.` });
    return sieger;
  }
  const hat = !eigenFrei(state, li, kon.bereich) ? null : Object.values(li.entd?.b?.[kon.bereich]?.k ?? []).find((h) => !h.kon && h.n >= 2 && abstand(p, alsZahlen(h.p)) <= wieder);
  kon.kenner[li.name] = { s: hat ? 2 : 1, t: state.t, eigen: !!hat };
  if (hat) hat.kon = kon.id;
  bestaetige(state, sp, kon);
  const satz = B?.satz?.(kon) ?? `so nenne ich es, wenn es ${kon.bedeutung} ist`;
  const id = emit(state, { type: 'entdeckung-erklaert', actor: sp.name, about: li.name, cause: kon.ev ?? null, reason: `wollte ${li.name} das eigene Wort „${kon.wort}“ erklären`,
    text: `${sp.name} erklärt ${li.name} „${kon.wort}“: „${satz}.“ ${li.name} ${hat ? 'kennt das selbst und nickt' : 'merkt sich das Wort'}.` });
  addEpisode(li.mem, { t: state.t, who: [sp.name], kind: 'gelernt', feeling: 5, source: sp.name, text: `${sp.name} nennt es „${kon.wort}“: ${kon.bedeutung}.`, event: id });
  return kon;
}
