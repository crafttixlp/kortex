// Rahmen eines Gesprächs: Grüßen, Gegengruß, Abschied. Form nach Beziehungsstufe, Tageszeit, Region, Alter und Ton.
import { satz } from './grammatik.js';
import { tageszeit, stundeVon, pause } from './zeit.js';
import { HOBBY } from './worte.js';
import { formSatz, wetterGruss, KATER } from './bau-m2.js';
import { v3Gruss } from './bau-v3.js';

const KALT = ['kuehl', 'gereizt'];
// Grußformel ohne Satzzeichen
function formel(K) {
  const { P, L } = K, tz = tageszeit(K.state.t), R = P.R;
  if (P.alter === 'kind') return K.w('gr-kind', ['Hallo', 'Hi', 'Hey', 'Hallöchen']);
  if (KALT.includes(L.ton) || L.stufe === 'feindschaft' || L.stufe === 'rivale') return K.w('gr-kalt', ['Tag', 'Ach, du', 'Na', 'Hm, hallo', 'Soso']);
  const g3 = v3Gruss(K); if (g3) return K.w(`gr-v3-${g3.art}`, g3.liste); // Sprechstil nach Gegenüber (Kind: einfach, Dorfvorsteher und Angesehene: förmlich)
  const zeit = { morgen: ['Guten Morgen', 'Morgen'], mittag: ['Mahlzeit', 'Guten Tag'], tag: ['Guten Tag', 'Tag'], abend: ['Guten Abend', 'N’Abend'], nacht: ['Na, noch wach', 'Guten Abend'] }[tz];
  if (['freund', 'enger-freund', 'partner', 'familie'].includes(L.stufe) || L.ton === 'herzlich') {
    const nah = ['Hallo', 'Hey', 'Na, du', 'Da bist du ja', 'Schön, dich zu sehen', R.hallo, 'Ach, wie schön'];
    if (L.stufe === 'partner') nah.push('Hallo, mein Schatz', 'Da ist ja mein Lieblingsmensch');
    return K.w('gr-nah', nah);
  }
  const L2 = [...zeit, R.hallo, 'Hallo', 'Grüß dich'];
  if (P.alter === 'alt' || P.foermlich > 0.6) L2.push(...(tz === 'nacht' ? [] : [`${zeit[0]} auch`]), 'Ach, guten Tag'); // „Na, noch wach auch!“ gibt es nicht
  if (P.region === 'sued') L2.push('Grüß Gott');
  return K.w('gr-form', L2);
}
// Anschluss nach dem Gruß: Pause seit dem letzten Treffen, Uhrzeit, Ort, Wetter oder eine Frage
function anschluss(K, fakten) {
  const { P, L, sp, li, state } = K, h = stundeVon(state.t), opts = [];
  const zuletzt = sp.lastTalk?.[li.name], p = pause(state.t, zuletzt);
  if (p && !KALT.includes(L.ton)) { opts.push(['pause', ['Lange nicht gesehen!', 'Wo hast du denn gesteckt?', 'Dich sieht man ja auch mal wieder!', p === 'eine Ewigkeit' ? 'Das ist ja eine Ewigkeit her!' : 'Ein paar Tage ist es her, oder?'], { art: 'beziehung', other: li.name, ref: { typ: 'beziehung', npc: sp.name, other: li.name } }]); }
  else if (zuletzt != null && state.t - zuletzt < 720) opts.push(['wieder', ['Schon wieder wir zwei!', 'Wir sehen uns heute ja öfter.', 'Na, da sind wir wieder.', 'Du schon wieder, wie schön.', 'Wir laufen uns heute ständig über den Weg.']]);
  if (h < 7) opts.push(['frueh', ['So früh schon auf den Beinen?', 'Auch schon wach?']]);
  else if (h >= 21) opts.push(['spaet', ['Noch so spät unterwegs?', 'Du bist ja noch auf!']]);
  if (K.where && K.where !== 'zu Hause' && !KALT.includes(L.ton)) opts.push(['ort', [K.where === 'am Marktplatz' ? 'Was treibt dich auf den Marktplatz?' : `Auch mal ${K.where}?`, `Schön ${K.where}, oder?`, `Dich trifft man ja öfter ${K.where}.`, `Viel los ${K.where} heute, was?`]]);
  // das Wetter von heute, gefärbt vom eigenen Geschmack
  const wg = wetterGruss(state, sp);
  if (wg && !KALT.includes(L.ton) && !L.kater) { opts.push(['wetter', wg, { art: 'wetter', wetter: state.wetter.art, ref: { typ: 'wetter' } }]); }
  if ((sp.form?.wert ?? 0) >= 0.35 && !KALT.includes(L.ton)) opts.push(['gut', [state.wetter?.art === 'sonnig' ? 'Was für ein schöner Tag heute!' : 'Mir geht es heute richtig gut!', 'Heute bin ich richtig gut drauf!', 'Heute könnte ich Bäume ausreißen!']]);
  if (!KALT.includes(L.ton) && P.fragelust + P.waerme > 0.7) opts.push(['wiegehts', ['Wie geht’s?', 'Alles gut?', 'Wie läuft’s?', 'Alles klar bei dir?', 'Was macht die Kunst?', 'Na, wie steht’s?', 'Alles im Lot?', 'Wie geht es dir heute?']]);
  if (!opts.length || !K.ob(0.6 + P.redselig * 0.4, 'gr-ans')) return null;
  const [art, liste, fakt] = opts[Math.floor(K.zahl('gr-wahl') * opts.length)];
  const t = K.w(`gr-${art}`, liste);
  if (fakt) fakten.push(fakt); // nur der Inhalt, der wirklich gesagt wird
  // „…, oder?“ und „…, was?“ wollen Zustimmung, keine Antwort
  const echt = t.endsWith('?') && !/, (oder|was|nicht)\?$/.test(t);
  return { text: t, frage: echt ? (['wiegehts', 'frueh', 'spaet'].includes(art) ? 'befinden' : art) : null };
}

export function gruss(K, fakten) {
  const f = formel(K), an = K.an && K.ob(K.P.anrede + 0.25, 'gr-an') && !/Schatz|Lieblingsmensch/.test(f) ? `, ${K.an}` : '';
  const kalt = KALT.includes(K.L.ton) || K.L.stufe === 'rivale';
  const kopf = satz(`${f}${an}`, kalt ? '.' : '!');
  // verkatert oder an einem schlechten Tag: nur ein knapper Gruß
  const a = kalt || K.L.kater || (K.sp.form?.wert ?? 0) <= -0.5 ? null : anschluss(K, fakten);
  if (K.L.kater && K.ob(0.4, 'gr-kat')) return { saetze: [kopf.replace(/!$/, '.'), K.w('gr-kat', KATER)], frage: null };
  // an einem schlechten Tag sagt man es gleich
  const fs = !kalt && (K.sp.form?.wert ?? 0) <= -0.3 && K.ob(0.35, 'gr-fs') ? formSatz(K.sp, (slot, l) => K.w(slot, l)) : null;
  if (fs) { fakten.push({ art: 'form', wert: K.sp.form.wert, gruende: K.sp.form.gruende ?? [], wer: K.sp.name, ref: { typ: 'form', npc: K.sp.name } }); return { saetze: [kopf.replace(/!$/, '.'), fs], frage: null }; }
  return { saetze: a ? [kopf, a.text] : [kopf], frage: a?.frage ?? null };
}

// Wie es dem Sprecher geht, als kurze Antwort auf "Wie geht's?"
export function befinden(K) {
  const { sp, P } = K, m = sp.mood ?? 0, krank = sp.gesund?.krank, neg = Object.entries(sp.feelings ?? {}).filter(([f, v]) => v >= 25 && ['aerger', 'trauer', 'einsamkeit', 'angst', 'eifersucht'].includes(f)).sort((a, b) => b[1] - a[1])[0];
  if (sp.rausch?.kater?.da && K.state.t < sp.rausch.kater.bis) return K.w('bf-kater', ['Frag nicht. Mir brummt der Schädel.', 'Ehrlich gesagt, ich habe einen Kater.', 'Mein Kopf, frag lieber nicht.']);
  // schon gesagt, dass heute nicht der Tag ist: nicht noch einmal ausführlich
  if ((sp.form?.wert ?? 0) <= -0.3 && K.g?.turns?.some((m) => m.sprecher === sp.name && /nicht mein Tag|nicht gut drauf|nicht so gut:/.test(m.text ?? ''))) return K.w('bf-wg', ['Wie gesagt, nicht so besonders.', 'Wie gesagt, heute nicht so.', 'Ach, wie gesagt, es geht so.']);
  const fs = !krank && formSatz(sp, (slot, l) => K.w(slot, l));
  if (fs && ((sp.form?.wert ?? 0) < 0 || K.ob(0.7, 'bf-form'))) return fs;
  if (krank) return K.w('bf-krank', ['Nicht so gut, ich bin krank.', 'Geht so, mich hat es erwischt.', 'Ehrlich gesagt mies, ich bin krank.']);
  if (/Neues/.test(K.g?.turns?.at(-1)?.text ?? '') && !neg && m > -15) return K.w('bf-neu', ['Nicht viel.', 'Nichts Besonderes.', 'Ach, alles beim Alten.', 'Eigentlich nichts.']);
  if (P.temp === 'knapp') return K.w('bf-knapp', m < -15 ? ['Muss ja.', 'Frag nicht.', 'Schlecht.'] : ['Geht so.', 'Muss ja.', 'Kann nicht klagen.']);
  if (neg) return K.w('bf-neg', ['Ach, nicht so besonders.', 'Ging schon besser.', 'Na ja, es geht so.']);
  if (m > 30) return K.w('bf-gut', [`Bestens, danke!`, `Richtig ${P.gut}, danke!`, 'Mir geht’s prima!', 'Super, danke der Nachfrage!']);
  if (m < -15) return K.w('bf-mies', ['Nicht so toll, ehrlich gesagt.', 'Mäßig.', 'Es könnte besser laufen.']);
  return K.w('bf-mittel', ['Gut, danke.', 'Ganz gut, danke.', 'Kann nicht klagen.', 'Läuft.', 'Alles in Ordnung.', 'Ganz ordentlich, danke.', 'Alles im grünen Bereich.']);
}

// Gegengruß in Zug 1 (der andere hat zuerst gegrüßt)
export function gegengruss(prev, K) {
  const kalt = KALT.includes(K.L.ton);
  const f = kalt ? K.w('gg-kalt', ['Tag.', 'Hm.', 'Ja, hallo.', 'Na.']) : K.w('gg', [`Ach, hallo${K.an ? `, ${K.an}` : ''}!`, `Na, ${K.an ?? 'du'}!`, `${K.P.R.hallo}${K.an ? `, ${K.an}` : ''}!`, 'Hallo!', `Hallo zurück!`, `Grüß dich${K.an ? `, ${K.an}` : ''}!`, `Sieh an${K.an ? `, ${K.an}` : ''}!`, `Ach, du bist es${K.an ? `, ${K.an}` : ''}!`]);
  const out = [f];
  if (prev?.frage === 'befinden') { out.push(befinden(K)); if (!kalt && K.ob(K.P.waerme * 0.7, 'gg-zurueck')) out.push(K.w('gg-und', ['Und dir?', 'Und selbst?', 'Und bei dir?'])); }
  return out;
}

// Abschied: Grund (eigenes Bedürfnis), Formel, Wunsch zum Gesprächsthema
export function abschied(K, gespraech, fakten) {
  const { sp, P, L, state } = K, tz = tageszeit(state.t), kalt = KALT.includes(L.ton), out = [];
  const n = sp.needs ?? {}, low = Object.entries(n).filter(([k]) => k !== 'social').sort((a, b) => a[1] - b[1])[0];
  if (low && low[1] < 35 && K.ob(0.6, 'ab-grund')) {
    out.push(K.w(`ab-${low[0]}`, { hunger: ['Ich hol mir jetzt was zu essen.', 'Mein Magen knurrt, ich muss los.', 'Ich hab Hunger, ich geh was essen.', 'Jetzt brauch ich erst mal was in den Magen.'], energy: ['Ich muss ins Bett, ich bin hundemüde.', 'Ich leg mich hin.', 'Ich bin müde, ich geh nach Hause.', 'Mir fallen gleich die Augen zu.'], fun: ['Ich brauch jetzt ein bisschen Abwechslung.', 'Ich geh noch ein bisschen raus.', 'Ich muss mal was anderes sehen.', 'Mir ist nach ein bisschen Bewegung.'] }[low[0]]));
    fakten.push({ art: 'beduerfnis', need: low[0], ref: { typ: 'beduerfnis', npc: sp.name, need: low[0] } });
  } else if (sp.action === 'work' && K.ob(0.5, 'ab-arb')) out.push(K.w('ab-arbeit', ['Die Arbeit ruft.', 'Ich muss weitermachen.', 'Die Pflicht ruft.', 'Ich muss zurück an die Arbeit.']));
  else if (K.ob(0.3 + P.redselig * 0.3, 'ab-weiter')) out.push(K.w('ab-muss', ['Ich muss weiter.', 'So, ich muss dann mal.', 'Ich will dich nicht aufhalten.', 'Ich muss los.', 'Ich muss jetzt wirklich los.', 'Ich hab noch was vor.']));
  // Wunsch zum Thema des Gesprächs, wenn das Gegenüber etwas von sich erzählt hat
  const vonIhm = gespraech?.turns?.filter((m) => m.sprecher === K.li.name) ?? [], f0 = vonIhm.flatMap((m) => m.fakten ?? []);
  const krank = f0.find((f) => f.art === 'gesund' && f.zustand !== 'gesund' && f.wer === K.li.name), hob = f0.find((f) => f.art === 'hobby' && f.wer === K.li.name), ziel = f0.find((f) => f.art === 'ziel' && f.wer === K.li.name), trau = f0.find((f) => f.art === 'gefuehl' && ['trauer', 'einsamkeit', 'angst'].includes(f.f));
  let wunsch = null;
  if (!kalt) {
    if (krank) wunsch = K.w('ab-krank', ['Gute Besserung!', 'Werd schnell wieder gesund!', 'Pass auf dich auf!']);
    else if (trau) wunsch = K.w('ab-trau', ['Kopf hoch!', 'Das wird wieder.', 'Du weißt, wo du mich findest.']);
    else if (ziel) wunsch = K.w('ab-ziel', ['Viel Glück mit deinem Vorhaben!', 'Ich drück dir die Daumen!']);
    else if (hob && HOBBY[hob.id]) wunsch = K.w('ab-hob', [`Viel Spaß noch beim ${HOBBY[hob.id].nomen}!`, `Und weiter so mit dem ${HOBBY[hob.id].nomen}!`]);
    // sonst manchmal ein Wunsch zum Wetter
    else if (state.wetter?.art && K.ob(0.3, 'ab-we')) { wunsch = K.w(`ab-we-${state.wetter.art}`, { sonnig: ['Genieß die Sonne!', 'Mach was Schönes aus dem Tag!'], bewoelkt: ['Vielleicht kommt ja noch die Sonne raus.', 'Lass dir den Tag nicht vergrauen.'], regen: ['Komm gut nach Hause bei dem Regen!', 'Werd nicht nass!'], sturm: ['Halt dich gut fest bei dem Sturm!', 'Pass auf dich auf bei dem Wind!'], nebel: ['Verlauf dich nicht im Nebel!', 'Pass auf im Nebel!'] }[state.wetter.art] ?? ['Mach’s dir schön!']); fakten.push({ art: 'wetter', wetter: state.wetter.art, ref: { typ: 'wetter' } }); }
  }
  const an = K.an && K.ob(P.anrede, 'ab-an') ? `, ${K.an}` : '';
  const formelL = kalt ? ['Also dann.', 'Tschüss.', 'Man sieht sich.', 'Ich geh dann.']
    : tz === 'nacht' ? [`Gute Nacht${an}!`, `Schlaf gut${an}!`, `Bis morgen${an}!`]
      : tz === 'abend' ? [`Schönen Abend noch${an}!`, `Bis morgen${an}!`, `Mach’s gut${an}!`, `${P.R.tschuess}${an}!`, `Einen schönen Abend dir${an}!`]
        : [`Mach’s gut${an}!`, `Bis bald${an}!`, `${P.R.tschuess}${an}!`, `Bis dann${an}!`, `Man sieht sich${an}!`, `Bis später${an}!`, `Schönen Tag noch${an}!`, `Wir sehen uns${an}!`, ...(L.stufe === 'freund' || L.stufe === 'enger-freund' || L.stufe === 'partner' ? [`Pass auf dich auf${an}!`, `War schön mit dir${an}!`] : [])];
  out.push(K.w('ab-formel', formelL));
  if (wunsch) out.splice(out.length - 1, 0, wunsch);
  // offene Frage für das nächste Treffen
  const offen = krank ?? ziel ?? null;
  return { saetze: out.map((s) => satz(s)), offen };
}

// Antworten auf die Ortsbemerkung im Gruß, passend zur Form der Bemerkung
export const ORT_ANTWORT = [
  [/^Auch mal |Auch mal \S/, ['Ja, ab und zu komme ich her.', 'Ich wollte ein bisschen unter Leute.', 'Ja, mal was anderes sehen.'], 'a'],
  [/Schön .*, oder\?/, ['Ja, hier ist es schön.', 'Ich bin gern hier.', 'Finde ich auch.'], 's'],
  [/Was treibt dich/, ['Ich schau mich nur ein bisschen um.', 'Ich wollte ein bisschen unter Leute.', 'Ach, nur ein paar Besorgungen.'], 't'],
  [/Viel los .*, was\?/, ['Ja, ganz schön was los.', 'Es geht, ich hab schon mehr Trubel gesehen.', 'Allerdings.'], 'v'],
  [/trifft man ja öfter/, ['Ich bin eben gern hier.', 'Stimmt, ich komme oft her.', 'Dich ja auch.'], 'o'],
];
// Antworten auf Wetterbemerkungen im Gruß, die eine eigene Antwort verlangen
export const WETTER_ANTWORT = [
  [/aufklart/, ['Hoffentlich.', 'Wäre schön, aber ich glaube nicht.', 'Mal sehen, vielleicht später.'], 'a'],
  [/Regen unterwegs/, ['Muss ja, die Arbeit wartet nicht.', 'Ein bisschen Regen hält mich nicht auf.'], 'u'],
  [/Schirm/, ['Den hab ich natürlich zu Hause vergessen.', 'Nein, und das merke ich jetzt.'], 's'],
  [/Dach/, ['Bis jetzt hält es, zum Glück.', 'Hoffentlich, es klappert schon ganz schön.'], 'd'],
  [/ganz nass!/, ['Ja, ich bin völlig durchgeweicht.', 'Ich hatte keinen Schirm dabei.'], 'n'],
  [/zerzaust/, ['Ich seh bestimmt furchtbar aus.', 'Der Wind ist gnadenlos heute.'], 'z'],
  [/wegweht/, ['Keine Sorge, ich halte mich fest.', 'Ich pass schon auf.'], 'w'],
  [/fast nicht erkannt/, ['Ging mir genauso.', 'Ich dich auch fast nicht.'], 'e'],
];
