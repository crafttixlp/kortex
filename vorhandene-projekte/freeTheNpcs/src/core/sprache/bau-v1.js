// Satzbau für die Vertiefungen 14b (wie bau-fein.js: Listen von Fassungen je Satz). Keine Zufallszahlen, keine Pronomen für Bewohner.
import { activity } from '../hobbies.js';
import { GEBIETE } from '../v1-dorf.js';
import { wochentag } from '../v1-beziehung.js';

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const IMD = { angeln: 'dem Angeln', gaertnern: 'dem Gärtnern', zeichnen: 'dem Zeichnen', spazieren: 'dem Spazieren', backen: 'dem Backen', musizieren: 'dem Musizieren', schach: 'dem Schach', lesen: 'dem Lesen' };
const IAK = { angeln: 'das Angeln', gaertnern: 'das Gärtnern', zeichnen: 'das Zeichnen', spazieren: 'das Spazieren', backen: 'das Backen', musizieren: 'das Musizieren', schach: 'das Schach', lesen: 'das Lesen' };
const dat = (id) => IMD[id] ?? activity(id)?.label ?? id, akk = (id) => IAK[id] ?? activity(id)?.label ?? id;
const GRUND = { regen: 'Damals fing es an zu regnen.', beduerfnis: 'Damals musste einer von uns dringend weg.', dritter: 'Damals kam jemand dazu.' };
const AUSL = { jahrestag: 'Heute ist ein Jahrestag', ort: 'Dieser Ort erinnert mich', wetter: 'Bei diesem Wetter muss ich daran denken', gegenstand: 'Dieser Gegenstand erinnert mich' };
const TAT = { hilfe: ['Ich habe {x} geholfen, und darauf bin ich ein bisschen stolz.', 'Ich war froh, dir helfen zu können.'], geschenk: ['Ich habe {x} etwas geschenkt, das war mir wichtig.', 'Ich habe dir etwas geschenkt und stehe dazu.'], verrat: ['Ich habe {x} verraten, und das beschämt mich.', 'Ich habe dich verraten, und das beschämt mich.'], spott: ['Ich habe über {x} gespottet, das war nicht schön von mir.', 'Es tut mir leid, dass ich über dich gespottet habe.'] };
const MS = { kennenlernen: 'Weißt du noch, wie wir uns kennengelernt haben?', streit: 'Unser erster Streit damals, was für ein Anfang.', hilfe: 'Die erste Hilfe zwischen uns beiden vergesse ich nicht.', versoehnung: 'Dass wir uns damals versöhnt haben, war wichtig.' };

export function v1Teile(f) {
  if (f.art !== 'v1') return null;
  switch (f.sub) {
    case 'faden': return [['Wo waren wir stehen geblieben?', 'Unser Gespräch von neulich wurde unterbrochen, wo waren wir stehen geblieben?'], [GRUND[f.grund] ?? 'Damals kam etwas dazwischen.', 'Das Gespräch von neulich ist mir noch im Kopf.']];
    case 'ausloeser': { const w = f.rolle === 'du' ? 'dich' : f.person; return [[`${AUSL[f.was]}, an ${w} zu denken${f.was === 'ort' && f.ort ? `: ${f.ort}` : ''}.`, f.was === 'jahrestag' ? `Heute ist ein Jahrestag, und ich denke an ${w}.` : `Hier muss ich an ${w} denken.`], ['Es kommt einfach so zurück.', 'Manche Dinge vergisst man nicht.']]; }
    case 'schmerz': return [['Darüber habe ich lange nicht gesprochen.', 'Ich habe das lange mit mir herumgetragen.'], [f.rolle === 'du' ? 'Das mit uns beiden hat mir schwer zu schaffen gemacht.' : f.rolle === 'dritte' ? `Das mit ${f.person} hat mir schwer zu schaffen gemacht.` : 'Es war eine schwere Zeit.', 'Danke, dass du zuhörst.']];
    case 'selbsttat': { const [a, b] = TAT[f.tat]; const s = f.rolle === 'du' ? b : a.replace('{x}', f.person ?? 'jemandem'); return [[s], [f.was === 'stolz' ? 'Das hat sich gut angefühlt.' : 'Ich wollte es dir sagen.', f.was === 'stolz' ? 'Davon darf man ruhig erzählen.' : 'Es lässt mir keine Ruhe.']]; }
    case 'verweis': return [[`Frag doch ${f.person}, ${f.person} kennt sich mit ${dat(f.hobby)} aus.`, `Wenn es um ${akk(f.hobby)} geht, ist ${f.person} die richtige Adresse.`], ['Da kann man viel lernen.', 'Das hat sich im Dorf herumgesprochen.']];
    case 'wissensrat': return [[`Du kennst dich mit ${GEBIETE[f.gebiet].name} aus, kannst du mir etwas dazu sagen?`, `Ich wollte dich etwas über ${GEBIETE[f.gebiet].name} fragen, du weißt da mehr als ich.`], ['Dein Rat ist mir wichtig.', 'Du hast darin mehr Erfahrung.']];
    case 'dorfgeschichte': return [[f.legende ? `Man erzählt sich im Dorf bis heute: ${f.text}.` : `Das bleibt im Dorf in Erinnerung: ${f.text}.`, f.legende ? `Die Legende kennst du: ${f.text}.` : `Daran erinnert sich das Dorf: ${f.text}.`], f.legende && f.var >= 2 ? ['Mit jedem Erzählen wird die Geschichte größer.', 'Inzwischen weiß keiner mehr genau, wie es wirklich war.'] : ['Das hat uns alle verbunden.', 'Ein Stück gemeinsame Geschichte.']];
    case 'muster': return f.was === 'morgens' ? [['Nimm es mir morgens nicht übel: Morgens bin ich unausstehlich.', 'Ich habe gemerkt, dass ich morgens unausstehlich bin.'], f.aendern ? ['Ich will daran arbeiten.', 'Ich versuche, morgens freundlicher zu sein.'] : ['Es ist halt so.', 'Das ist bei mir leider so.']] : [['Ich habe gemerkt: Morgens bin ich am besten gelaunt.', 'Morgens bin ich am besten drauf, das ist mir aufgefallen.'], ['Da kann man mich am besten ansprechen.', 'Das darfst du ruhig ausnutzen.']];
    case 'vorsatz': return [['Ich habe mir etwas vorgenommen.', 'Es gab einen Fehler, und daraus habe ich gelernt.'], [f.text, 'Hoffentlich halte ich es durch.']];
    case 'faustregel': return [[`${cap(f.text)}, jedenfalls nach meiner Erfahrung.`, `Ich habe die Erfahrung gemacht: ${f.text}.`], ['Aber vielleicht täusche ich mich.', 'Ich lasse mich gern eines Besseren belehren.']];
    case 'dank': return [['Danke noch mal für deine Hilfe.', 'Ich vergesse nicht, was du für mich getan hast.'], ['Ich stehe in deiner Schuld.', 'Wenn du etwas brauchst, sag es mir.']];
    case 'respekt': return [[`Ich habe großen Respekt vor deinem Können bei ${dat(f.hobby)}.`, `Was du bei ${dat(f.hobby)} kannst, beeindruckt mich.`], ['Das wollte ich dir schon lange sagen.', 'Davon kann ich mir etwas abschauen.']];
    case 'meilenstein': return [[MS[f.was]], ['Daran denke ich gern.', 'Das gehört zu unserer Geschichte.']];
    case 'gekraenkt': return [['Du hast dich lange nicht gemeldet.', 'Wir haben uns lange nicht gesehen, und ich habe dich vermisst.'], ['Das hat mich ein bisschen gekränkt.', 'Zwischen Freunden darf das nicht passieren.']];
    case 'ritual': return [[`Am ${wochentag(f.wt)} ist unser ${activity(f.hobby)?.label ?? f.hobby} ausgefallen.`, `Wo warst du am ${wochentag(f.wt)}? Wir wollten doch ${akk(f.hobby)}.`], ['Ist alles in Ordnung?', 'Das hat mir gefehlt.']];
    case 'ermutigung': return [[`Gib beim ${activity(f.hobby)?.label ?? f.hobby} nicht auf, du wirst besser, das sehe ich doch.`, `Das mit ${dat(f.hobby)} wird schon, bleib dran.`], ['Du schaffst das.', 'Ich glaube an dich.']];
    case 'ausruestung': return f.schenken ? [[`Ich schenke dir Ausrüstung für ${akk(f.hobby)}.`], ['Du sollst richtig Freude daran haben.', 'Ich gönne es dir.']] : [[`Du hast noch keine Ausrüstung für ${akk(f.hobby)}, ich leihe dir meine.`], ['Gib sie mir einfach in ein paar Tagen zurück.', 'Probier es in Ruhe aus.']];
    case 'kombination': return [[`Ich habe etwas Neues erfunden: ${f.kombi}, aus ${dat(f.a)} und ${dat(f.b)}.`, `Aus ${dat(f.a)} und ${dat(f.b)} ist bei mir ${f.kombi} geworden.`], ['Das probiere ich bald wieder.', 'Du musst es einmal sehen.']];
    case 'vorhaben': return [[`Wie läuft es bei dir mit unserer ${f.vorhaben}?`, `Wir müssen uns wegen der ${f.vorhaben} absprechen.`], ['Ich freue mich darauf.', 'Zusammen schaffen wir das.']];
    case 'ort': return [[f.wert > 0 ? `Ich bin gern ${f.ort}, da habe ich schöne Stunden verbracht.` : `Ich bin nicht gern ${f.ort}, da ist mir zu viel schiefgegangen.`], [f.wert > 0 ? 'Dort geht es mir gut.' : 'Das hat sich so ergeben.', 'Das ist einfach meine Erfahrung.']];
    default: return null;
  }
}
const R = (art, s) => (s ? { art, s: [s] } : null);
// Reaktion des Zuhörers; undefined, wenn das Thema nicht von hier ist
export function v1Reaktion(prev, K) {
  const f = prev?.fakten?.[0]; if (!f || f.art !== 'v1') return undefined;
  const w = (slot, l) => K.w(`re-v1-${slot}`, l, K.g?.reakt ?? null);
  switch (f.sub) {
    case 'schmerz': return R('beistehen', w('sch', ['Danke, dass du mir das erzählst.', 'Das muss schwer gewesen sein.', 'Ich bin froh, dass du es sagen konntest.']));
    case 'selbsttat': return f.was === 'stolz' ? R('freuen', w('st', ['Darauf darfst du stolz sein.', 'Das freut mich für dich.'])) : R('beistehen', w('sc', ['Das kann ich verstehen.', 'Jeder macht mal Fehler.']));
    case 'vorsatz': return R('erwidern', w('vs', ['Das schaffst du.', 'Ich drück dir die Daumen.', 'Ein guter Plan.']));
    case 'muster': return R('erwidern', w('mu', ['Gut, dass du es weißt.', 'Das nehme ich dir nicht übel.', 'Danke für die Vorwarnung.']));
    case 'dank': return R('erwidern', w('dk', ['Das habe ich gern getan.', 'Dafür sind Freunde da.', 'Schon gut, nicht der Rede wert.']));
    case 'respekt': return R('freuen', w('rs', ['Das freut mich sehr.', 'Danke, das tut gut.']));
    case 'gekraenkt': return R('beistehen', w('gk', ['Du hast recht, tut mir leid.', 'Ich melde mich künftig öfter.']));
    case 'ermutigung': return R('beistehen', w('er', ['Danke, das tut gut.', 'Ich versuche es weiter.']));
    case 'kombination': return R('freuen', w('ko', ['Das klingt gut.', 'Da bin ich gespannt.']));
    case 'vorhaben': return R('freuen', w('vh', ['Da bin ich dabei.', 'Wir sind auf einem guten Weg.']));
    case 'ausruestung': return R('freuen', w('au', ['Das ist lieb von dir.', 'Danke, das hilft mir.']));
    default: return R('erwidern', w('al', ['Stimmt, so ist es.', 'Das kann ich nachvollziehen.', 'Gut zu wissen.']));
  }
}
