// Satzbau für die Vertiefungen 14d (wie bau-v2.js: Listen von Fassungen je Satz). Keine Zufallszahlen, keine Pronomen für Bewohner.
import { v3Aktiv } from '../v3-basis.js';
import { isKind } from '../leben.js';
import { rufScore } from '../village.js';

// Sprechstil nach Gegenüber: dieselbe Person grüßt Kinder einfach und den Dorfvorsteher oder Angesehene förmlich; Vertraute bleiben beim lockeren Gruß (bau-rahmen.js).
// Beziehungsstufe und Ansehen kommen aus dem Zustand; nur Wortlaut, ändert nie eine Zahl.
export function v3Gruss(K) {
  const { state, sp, li, L } = K; if (!li || li.name === 'Du' || !v3Aktiv(state) || !sp || sp === li) return null;
  if (['freund', 'enger-freund', 'partner', 'familie'].includes(L.stufe) || L.ton === 'herzlich') return null;
  if (isKind(li) && !isKind(sp)) return { art: 'einfach', liste: ['Hallo, na du', 'Hallöchen', 'Hey, wie geht es dir'] };
  if (state.macht?.stimme === li.name || rufScore(state, li.name) >= 30) return { art: 'foermlich', liste: [`Guten Tag, ${li.name}`, `Einen guten Tag, ${li.name}`, `Ich grüße dich, ${li.name}`] };
  return null;
}
const WETTER_IRONIE = { regen: ['Na, das ist ja ein Traumwetter heute.', 'Herrliches Wetter, genau richtig, um nass zu werden.'], nebel: ['Was für eine klare Sicht heute!', 'Wunderbar, man sieht ja fast die eigene Nasenspitze.'], sturm: ['Ein laues Lüftchen, wie herrlich.', 'Schönes Wetter für einen Spaziergang, wirklich.'], bewoelkt: ['Was für ein strahlender Sonnentag.', 'Die Sonne blendet ja richtig heute.'] };
export function v3Teile(f) {
  if (f.art !== 'vertiefung3') return null;
  switch (f.sub) {
    case 'aufklaeren': return f.was === 'ironie' ? [['Das mit dem Wetter neulich war ironisch gemeint, ich meinte das Gegenteil.', 'Neulich war ich ironisch, das hast du wohl wörtlich genommen.'], ['Ich wollte dich nicht verwirren.', 'Das war nur ein Spaß.']] : f.was === 'scherz' ? [['Mein Scherz neulich war nicht böse gemeint.', 'Ich glaube, ich habe dich mit einem Scherz gekränkt, und das wollte ich nicht.'], ['Es tut mir leid, wenn es so angekommen ist.', 'Wir sind doch gut miteinander.']] : [['Meine Frage neulich war freundlich gemeint, nicht als Vorwurf.', 'Ich glaube, du hast meine Frage falsch verstanden, ich meinte es nur freundlich.'], ['Ich hoffe, das ist jetzt geklärt.', 'Wir sind doch gut miteinander.']];
    case 'hinweis': return [[`Zum Rätsel um ${f.o}: ${f.text}.`, `Ich habe etwas gehört, das zum Rätsel passt: ${f.text}.`], ['Vielleicht hilft dir das weiter.', 'Setz es mit dem zusammen, was du schon weißt.']];
    case 'unglueck': return [[`Weißt du noch, ${f.nom} bei ${f.bei}?`, `Denkst du noch an ${f.nom} bei ${f.bei}?`], [f.viele ? 'Damals haben viele mit angepackt.' : 'Damals haben nur wenige mit angepackt.', 'Das war ein Schreck für das ganze Dorf.']];
    case 'mode': return [[`Hast du schon gesehen: ${f.was}! Das ist gerade in Mode.`, `Alle reden von ${f.was}, das macht im Moment die Runde.`], ['Das solltest du auch einmal ausprobieren.', 'Ich bin gespannt, wie lange es sich hält.']];
    case 'museum': return [[f.tot ? `Im Dorfmuseum liegt ${f.titel}. Daran erinnere ich mich gern.` : f.selbst ? `Ich habe ${f.titel} ins Dorfmuseum gegeben.` : `Im Dorfmuseum liegt jetzt ${f.titel}, gestiftet von ${f.von}.`, 'Schau doch einmal im Dorfmuseum vorbei.'], ['Schön, dass im Dorf etwas bewahrt wird.', 'So geht nicht alles verloren.']];
    case 'ort': return [[`Kennst du ${f.akk}, ${f.was}?`, `Weißt du eigentlich, ${f.was}? Das war ${f.akk}.`], ['Seitdem schaue ich anders auf den Ort.', 'Orte merken sich eben etwas.']];
    case 'lieblingsthema': return [[`Du magst doch ${f.thema}, oder? Erzähl mal.`, `Ich weiß doch, wie gern du über ${f.thema} sprichst.`], ['Davon höre ich gern mehr.', 'Da kennst du dich aus.']];
    case 'langweiler': return [[`Ich muss dir unbedingt etwas über ${f.thema} erzählen.`, `Beim Thema ${f.thema} kann ich einfach nicht aufhören.`], ['Das beschäftigt mich gerade sehr.', 'Es nimmt mich richtig mit.']];
    case 'ironie': return [WETTER_IRONIE[f.wetter] ?? WETTER_IRONIE.bewoelkt, ['Du weißt schon, wie ich das meine.', 'Na ja.']];
    case 'schweigen': return f.grund === 'aerger' ? [['Darüber möchte ich im Moment nicht reden.', 'Dazu sage ich lieber nichts.'], ['Reden wir über etwas anderes.', 'Was gibt es sonst Neues?']] : f.grund === 'verlegen' ? [['Das ist mir etwas peinlich, lass uns das Thema wechseln.', 'Ach, darüber möchte ich nicht sprechen.'], ['Was gibt es sonst Neues?', 'Reden wir lieber über etwas anderes.']] : [['Dazu kann ich nichts sagen, es ist nicht meine Sache allein.', 'Das bleibt unter uns, darüber spreche ich nicht.'], ['Reden wir lieber über etwas anderes.', 'Was gibt es sonst Neues?']];
    case 'dorfwort': return [[`Bei uns sagt man „${f.wort}“: ${f.sinn}.`, `„${f.wort}“ bedeutet bei uns: ${f.sinn}.`], ['Das lernst du noch.', 'Du gehörst ja bald dazu.']];
    default: return null;
  }
}
const R = (art, s) => (s ? { art, s: [s] } : null);
// Reaktion des Zuhörers; undefined, wenn das Thema nicht von hier ist
export function v3Reaktion(prev, K) {
  const f = prev?.fakten?.[0]; if (!f || f.art !== 'vertiefung3') return undefined;
  const w = (slot, l) => K.w(slot, l, K.g?.reakt ?? null);
  switch (f.sub) {
    case 'aufklaeren': return R('beistehen', w('re-v3-au', ['Danke, dass du das sagst.', 'Schon gut, jetzt verstehe ich es.', 'Das tut gut zu hören.']));
    case 'hinweis': return R('interesse', w('re-v3-hi', ['Das ist ein guter Hinweis.', 'Interessant, das passt zu dem, was ich weiß.', 'Danke, das merke ich mir.']));
    case 'unglueck': return R('erwidern', w('re-v3-un', ['Daran denke ich auch oft.', 'Das war eine schwere Zeit.', 'Gut, dass das Dorf zusammengehalten hat.']));
    case 'mode': return R('interesse', w('re-v3-mo', ['Das habe ich auch schon gesehen.', 'Vielleicht probiere ich es aus.', 'Na, mal sehen.']));
    case 'museum': return R('zustimmen', w('re-v3-mu', ['Eine schöne Idee, das Museum.', 'Da schaue ich bald vorbei.', 'Gut, dass das bewahrt wird.']));
    case 'ort': return R('interesse', w('re-v3-or', ['Das wusste ich nicht.', 'Ach, deshalb bleibt man dort so gern stehen.', 'Dann sehe ich den Ort jetzt mit anderen Augen.']));
    case 'lieblingsthema': return R('freuen', w('re-v3-li', ['Oh, gern! Da kann ich lange erzählen.', 'Ja, dabei blühe ich auf.', 'Schön, dass du daran denkst.']));
    case 'langweiler': return R('erwidern', w('re-v3-la', ['Ach so, ja. Hm.', 'Aha, wenn du meinst.', 'Interessant, glaube ich.']));
    case 'ironie': return f.nah ? R('zustimmen', w('re-v3-ir', ['Haha, ja, wirklich ein Traumwetter.', 'Ja, ein Wetter zum Verlieben.'])) : R('erwidern', w('re-v3-iw', ['Findest du? Ich finde es eher ungemütlich.', 'Meinst du das ernst? Mir scheint es eher nass.']));
    case 'schweigen': return R('erwidern', w('re-v3-sc', ['Schon gut, ich frage nicht weiter.', 'Dann reden wir eben über etwas anderes.']));
    case 'dorfwort': return R('interesse', w('re-v3-dw', ['Ach so, das wusste ich nicht.', 'Das merke ich mir.', 'Man lernt nie aus.']));
    default: return undefined;
  }
}
