// Antworten und Reaktionen: Der nächste Beitrag knüpft an das an, was eben gesagt wurde (zustimmen, widersprechen,
// nachfragen, trösten, überbieten, danken, kontern, staunen, sich miterinnern, raten, schweigen).
// Reaktionen nennen möglichst die Sache selbst; was in diesem Gespräch schon gesagt wurde, fällt nicht noch einmal.
// Allgemeine Floskeln („Stimmt.“, „Na ja.“) sind als gen markiert und höchstens einmal je Gespräch erlaubt.
import { HOBBY, JA, JEIN, STAUNEN, SCHWEIGEN, wetterInfo, TRAUM_DEUTUNG, MIES, BERUF_FRAGE } from './worte.js';
import { befinden, gegengruss, ORT_ANTWORT, WETTER_ANTWORT } from './bau-rahmen.js';
import { feelingAbout } from '../memory.js';
import { eigeneFassung } from '../erinnern.js';
import { ACC } from '../zwiespalt.js';
import { statementOf } from '../influence.js';
import { FRAGEN } from '../dorf-fragen.js';
import { TOPICS } from '../influence.js';
import { m2Reaktion, aufWetter } from './antwort-m2.js';
import { m3Reaktion } from './bau-m3.js';
import { an } from '../m3-basis.js';
import { hatM } from './inhalt-m2.js';

const GEWICHT = { work: 'work', relax: 'relax', hobby: 'relax', social: 'social', eat: 'eat', sleep: 'sleep', pflege: 'social' };
const KALT = ['kuehl', 'gereizt'];
const hauptFakt = (m) => m?.fakten?.find((f) => !['zeit', 'beziehung', 'person', 'stimmung'].includes(f.art)) ?? m?.fakten?.[0] ?? null;
const klein1 = (s) => s[0].toLowerCase() + s.slice(1);

// Wahl unter den in diesem Gespräch noch nicht gesagten Reaktionen
const neu = (K, slot, liste) => K.w(slot, liste, K.g?.reakt ?? null);
// Ergebnis: leere Wahl ergibt keine Reaktion
const R = (art, s, extra = {}) => (s ? { art, s: [s], ...extra } : null);
const G = (K, art, slot, liste) => R(art, neu(K, slot, liste), { gen: true });
const nomen = (id) => HOBBY[id]?.nomen ?? null;

// Antwort auf eine Frage nach dem Sprecher selbst
// Antwort auf „Wie findest du eigentlich X?“ aus der eigenen Beziehung des Antwortenden
function meinungAntwort(f, K) {
  const x = f.about, r = K.sp.rel?.[x], a = r?.affection ?? 0;
  if (!r || r.familiarity < 8) return [`${x}? Kenne ich kaum.`, `Mit ${x} hatte ich noch nicht viel zu tun.`];
  return a >= 30 ? [`${x}? Mag ich sehr.`, `Mit ${x} verstehe ich mich prima.`] : a >= 8 ? [`${x} ist nett, finde ich.`, `Mit ${x} komme ich gut klar.`]
    : a <= -25 ? [`Hör mir bloß auf mit ${x}.`, `${x} kann ich nicht leiden.`] : a <= -8 ? [`Na ja, ${x} ist nicht so mein Fall.`, `Mit ${x} werde ich nicht so richtig warm.`] : [`${x} ist in Ordnung, mehr nicht.`, `Ganz gewöhnlich, würde ich sagen.`];
}
function antwort(prev, K) {
  const f = hauptFakt(prev), sp = K.sp, A = (s) => R('antwort', s);
  if (!f || f.art === 'stimmung' || prev.thema === 'befinden') return A(neu(K, 'an-bf', [befinden(K)]));
  if (f.art === 'offen') return offen(f.fakt ?? {}, K);
  if (f.art === 'hobby' && f.wer === sp.name) {
    const h = sp.hobbies?.[f.id], st = h ? Math.floor(h.skill / 25) : 0, N = nomen(f.id), last = h?.last ?? null;
    // Wann zuletzt? So passt die Antwort auf „Hast du heute …?“ wie auf „Kommst du voran?“
    const wann = last != null && K.state.t - last < 2 * 1440 ? K.wann(last) : null;
    const vor = wann ? neu(K, 'an-hb-w', [`Zuletzt ${wann}.`, `${wann[0].toUpperCase()}${wann.slice(1)} erst wieder.`, `${wann[0].toUpperCase()}${wann.slice(1)} war ich dran.`]) : neu(K, 'an-hb-n', ['In letzter Zeit kaum.', 'Ich komme gerade selten dazu.']);
    if (!vor) return null;
    const wie = neu(K, 'an-hb', st >= 2 ? ['Ich werde immer sicherer.', 'Es klappt immer besser.', `${N ? `Beim ${N}` : 'Da'} macht mir so schnell keiner was vor.`] : ['Es wird langsam.', 'Ich stolpere noch so durch.', 'Mühsam, ehrlich gesagt.']);
    return { art: 'antwort', s: [wie, vor] };
  }
  if (f.art === 'beruf' && f.wer === sp.name) {
    const z = sp.beruf?.zufrieden ?? 50, st = z >= 60 ? 0 : z >= 40 ? 1 : 2, q = BERUF_FRAGE.find(([re]) => re.test(prev.text ?? ''));
    if (q) return A(neu(K, `an-br-${q[2]}${st}`, q[1][st]));
    return A(neu(K, 'an-br', z >= 60 ? ['Gut, mir gefällt es da.', 'Viel zu tun, aber es macht Spaß.', 'Ich gehe gern hin.'] : z >= 40 ? ['Es geht so, wie immer halt.', 'Arbeit ist Arbeit.', 'Man kommt durch.'] : ['Frag lieber nicht.', 'Ehrlich gesagt, nicht so gut.', 'Ich hab schon Besseres erlebt.']));
  }
  if (f.art === 'gesund' && f.wer === sp.name) return A(neu(K, 'an-g', sp.gesund?.krank ? ['Noch nicht so richtig.', 'Es wird langsam.', 'Ich muss mich noch schonen.'] : ['Schon besser, danke.', 'Ja, es geht wieder.', 'Ich bin wieder auf den Beinen.']));
  if (f.art === 'tier') return A(neu(K, 'an-t', [`${f.name ?? 'Mein Tier'} ist frech wie immer.`, 'Bestens, danke!', 'Der Liebling des Hauses.']));
  if (f.art === 'ziel' && f.wer === sp.name) return A(neu(K, 'an-z', ['Ich bin dran.', 'Es geht voran, Schritt für Schritt.', 'Mal sehen, ob ich es schaffe.']));
  if (f.art === 'dorffrage') {
    const st = sp.dorf?.id === f.id ? sp.dorf.st : null;
    return A(neu(K, 'an-df', st == null ? ['Darüber habe ich mir noch keine Gedanken gemacht.', 'Ich weiß es ehrlich gesagt nicht.'] : st > 0.1 ? [`Ich bin dafür. ${grund(f, 1)}`, `Ich finde, das wäre gut. ${grund(f, 1)}`] : st < -0.1 ? [`Ich bin dagegen. ${grund(f, -1)}`, `Das braucht doch keiner. ${grund(f, -1)}`] : ['Ich bin noch unentschieden.', 'Schwer zu sagen, beides hat was.']));
  }
  if (f.art === 'meinung') return A(neu(K, 'an-mn', meinungAntwort(f, K)));
  if (f.art === 'ort') return A(neu(K, 'an-o', ['Ab und zu.', 'Öfter, als man denkt.', 'Wenn es sich ergibt.']));
  if (f.art === 'familie') return A(neu(K, 'an-f', f.name && f.name !== sp.name ? [`${f.name} geht es gut, danke.`, 'Alles bestens bei uns.'] : ['Gut, danke.', 'Alles bestens.']));
  return A(neu(K, 'an-bf', [befinden(K)]));
}
// Nachfrage beim nächsten Treffen: wie ist es ausgegangen?
function offen(o, K) {
  const sp = K.sp, A = (slot, l) => R('antwort', neu(K, slot, l));
  if (o.art === 'zwiespalt') { const e = sp.zwiespalt?.ergebnis; return A(`an-of-zw-${e}`, e === 'reue' ? ['Ehrlich gesagt, ich bereue es ein bisschen.', 'Nicht so gut, ich hätte es anders machen sollen.'] : e ? ['Gut, ich bin zufrieden damit.', 'Ich glaube, es war richtig so.'] : ['Das weiß ich noch nicht so recht.', 'Mal sehen, das zeigt sich noch.']); }
  if (o.art === 'gesund') return A('an-of-g', sp.gesund?.krank ? ['Noch nicht ganz, aber es wird.', 'Ich bin noch nicht über den Berg.'] : ['Ja, ich bin wieder gesund.', 'Alles wieder gut, danke.']);
  if (o.art === 'ziel') {
    // ein Misserfolg, den man verbirgt, wird nicht verraten
    if ((sp.secrets ?? []).some((x) => x.kind === 'misserfolg')) return A('an-of-z-x', ['Ach, lass uns über was anderes reden.', 'Davon erzähle ich ein andermal.', 'Frag mich das lieber nicht.', 'Darüber mag ich gerade nicht reden.', 'Ach, das ist so eine Sache.', 'Reden wir von was Schönerem.']);
    const d = sp.goalsDone?.at(-1), frisch = d && K.state.t - d.t < 10 * 1440;
    return A('an-of-z', frisch ? (d.outcome === 'erreicht' ? ['Ich hab es geschafft!', 'Es hat geklappt, stell dir vor.'] : ['Leider ist nichts daraus geworden.', 'Das hat nicht geklappt.']) : ['Ich bin noch dran.', 'Es dauert noch ein bisschen.']);
  }
  return A('an-bf', [befinden(K)]);
}
// Begründung zu einer Dorffrage: je Frage ein Grund dafür und einer dagegen
const GRUND = {
  park: ['Im Park erholt man sich besser.', 'Das kostet nur Geld aus der Dorfkasse.'],
  markt: ['Da kommt man leichter ins Gespräch.', 'Samstags will ich meine Ruhe haben.'],
  'abgabe-hoch': ['Dann ist mehr in der Dorfkasse.', 'Viele haben jetzt schon kaum genug.'],
  'abgabe-runter': ['Dann bleibt jedem mehr im Geldbeutel.', 'Dann fehlt das Geld für Feste und den Park.'],
  ruhe: ['Abends will man auch mal schlafen.', 'Gerade abends trifft man sich doch am Marktplatz.'],
  fest: ['Ein Fest bringt alle zusammen.', 'Das kostet jedes Jahr eine Menge.'],
};
function grund(f, s) {
  const g = GRUND[f.key];
  return g ? g[s > 0 ? 0 : 1] : s > 0 ? 'Das täte dem Dorf gut.' : 'Es ist gut so, wie es ist.';
}

// Blieb die Äußerung ohne Beleg (nur Thema und Wortlaut), geht die Reaktion trotzdem auf das Thema ein, statt nur zu nicken:
// eigene Haltung zu einem Dritten, Mitgefühl bei einem schlechten Befinden, Arbeit, Ort, Wetter, Hobby. Sonst null.
function ohneFakt(prev, K) {
  const sp = K.sp, li = K.li, th = String(prev.thema ?? ''), m = /^(?:person|meinung):(.+)$/.exec(th);
  if (m && ![sp.name, li.name, 'Du'].includes(m[1])) return R('zustimmen', neu(K, 're-of-mn', meinungAntwort({ about: m[1] }, K)));
  if (th === 'befinden') return MIES.test(prev.text ?? '') ? trost(K, null) : R('mitfreuen', neu(K, 're-of-bf', ['Schön, dass es dir gut geht.', 'Das hört man gern.', 'Dann ist ja alles in Ordnung bei dir.']));
  if (th === 'beruf' && li.beruf) return aufErzaehlung({ fakten: [{ art: 'beruf', wer: li.name, zufrieden: li.beruf.zufrieden ?? 50 }] }, K);
  if (th === 'ort' && K.where) return aufErzaehlung({ fakten: [{ art: 'ort', where: K.where }] }, K);
  if ((th === 'wetter' || th === 'allgemein') && K.state.wetter?.art) return aufErzaehlung({ fakten: [{ art: 'wetter', wetter: K.state.wetter.art }] }, K);
  const h = /^hobby:(.+)$/.exec(th);
  if (h && HOBBY[h[1]]) return aufErzaehlung({ fakten: [{ art: 'hobby', id: h[1], wer: li.name, stufe: Math.floor((li.hobbies?.[h[1]]?.skill ?? 0) / 25) }] }, K);
  if (th === 'ziel') return aufErzaehlung({ fakten: [{ art: 'ziel', wer: li.name }] }, K);
  return null;
}
const EP_WAS = { 'gemeinsame-zeit': ['die gemeinsame Zeit', 'der gemeinsamen Zeit'], treffen: ['das Treffen', 'dem Treffen'], fest: ['das Fest', 'dem Fest'], arbeit: ['die gemeinsame Arbeit', 'der gemeinsamen Arbeit'], hilfe: ['die Hilfe', 'der Hilfe'], pflege: ['die Pflege', 'der Pflege'], geschenk: ['das Geschenk', 'dem Geschenk'] };
// Reaktion auf eine Erzählung
function aufErzaehlung(prev, K) {
  const f = hauptFakt(prev), sp = K.sp, kalt = KALT.includes(K.L.ton), knapp = K.P.temp === 'knapp';
  if (!f) return ohneFakt(prev, K) ?? G(K, 'nicken', 're-nick', JEIN);
  switch (f.art) {
    case 'zeit': return K.state.wetter?.art ? aufErzaehlung({ fakten: [{ art: 'wetter', wetter: K.state.wetter.art }] }, K) : G(K, 'nicken', 're-nick', JEIN);
    case 'gefuehl': {
      if (!['freude', 'stolz', 'dankbarkeit'].includes(f.f)) return trost(K, f);
      if (kalt) return R('abwinken', neu(K, 're-abw', ['Schön für dich.', 'Aha, wie nett.']));
      const L = { freude: ['Das freut mich für dich!', 'Schön, dich so gut gelaunt zu sehen.', 'Das gönne ich dir.'], stolz: ['Darauf kannst du stolz bleiben.', 'Zu Recht stolz!', 'Das hast du dir verdient.'], dankbarkeit: f.about === sp.name ? ['Ach, das habe ich gern gemacht.', 'Für dich doch immer.'] : ['Schön, wenn man sich aufeinander verlassen kann.', 'So gehört sich das im Dorf.'] }[f.f];
      return R('mitfreuen', neu(K, `re-mitf-${f.f}`, L));
    }
    case 'hobby': {
      const N = nomen(f.id);
      if (!N) return G(K, 'interesse', 're-hb0', ['Spannend!', 'Erzähl mehr!']);
      if (f.wer !== sp.name && sp.hobby === f.id) return R('ueberbieten', neu(K, 're-hb-gleich', [`Das ${N === 'Schach' ? 'Schachspielen' : N} mag ich auch!`, `Beim ${N} sind wir uns ja einig.`, 'Das kenne ich, das mache ich auch gern.']), { thema: `hobby:${f.id}` });
      if (knapp || kalt) return R('abwinken', neu(K, 're-hb-kalt', [`Na ja, ${N} ist nicht so meins.`, 'Na ja, wer es mag.', 'Wenn es Spaß macht.']));
      return R('interesse', neu(K, 're-hb', (f.stufe ?? 0) >= 2 ? [`Beim ${N} bist du ja richtig gut geworden.`, `Respekt, wie du beim ${N} dranbleibst.`, `Beim ${N} würde ich dir gern mal zuschauen.`] : [`Beim ${N} wird das schon noch.`, `Beim ${N} braucht man eben Geduld.`, `Bleib dran beim ${N}.`]));
    }
    case 'beruf': return R('zustimmen', neu(K, 're-br', (f.zufrieden ?? 50) >= 50 ? ['Klingt gut.', 'Schön, wenn die Arbeit Spaß macht.', 'Klingt, als wärst du da gut aufgehoben.'] : ['Arbeit ist halt Arbeit.', 'Kopf hoch, das wird wieder.', 'Hoffentlich wird es bei der Arbeit bald besser.']));
    case 'episode': return aufEpisode(f, K);
    case 'meinung': { // Gleich oder anders gesehen? Aus der eigenen Beziehung des Zuhörers zu dieser Person
      const mine = sp.rel?.[f.about]?.affection ?? 0, gleich = Math.sign(Math.round(mine / 8)) === Math.sign(Math.round((f.aff ?? 0) / 8));
      if (gleich) return R('zustimmen', neu(K, 're-mn+', (f.aff ?? 0) >= 0 ? ['Geht mir genauso.', `Ja, ${f.about} ist schon in Ordnung.`, 'Da sind wir uns einig.'] : ['Ehrlich gesagt geht es mir genauso.', 'Da sagst du was.', 'Du bist nicht allein damit.']));
      return R('widersprechen', neu(K, 're-mn-', mine >= 8 ? [`Echt? Ich mag ${f.about} eigentlich.`, `Komisch, ich komme mit ${f.about} gut aus.`] : mine <= -8 ? [`Da sind wir uns nicht einig. Ich finde ${f.about} schwierig.`, `Also ich werde mit ${f.about} nicht warm.`] : [`So genau kenne ich ${f.about} gar nicht.`, `Hm, darüber habe ich mir noch keine Gedanken gemacht.`]));
    }
    case 'vorhaben': return R('ermutigen', neu(K, 're-vh', kalt ? ['Na dann.', 'Wenn du meinst.'] : ['Klingt gut!', 'Viel Spaß dabei!', 'Das wird bestimmt schön.']));
    case 'tier': return R('interesse', neu(K, 're-t', knapp ? ['Viecher.', `Soso, ${f.name}.`] : [`Ach, ${f.name} ist ja auch zu süß.`, `Grüß ${f.name} von mir.`, `Ohne ${f.name} wäre es bei dir nur halb so schön.`]));
    case 'familie': return R('zustimmen', neu(K, 're-f', f.name && f.name !== sp.name ? [`Grüß ${f.name} von mir.`, 'Schön zu hören.', 'Familie ist das Wichtigste.'] : ['Schön zu hören.', 'Familie ist das Wichtigste.']));
    case 'dorffrage': {
      const st = sp.dorf?.id === f.id ? sp.dorf.st : null, a = f.stance ?? (f.side === 'pro' ? 1 : f.side === 'contra' ? -1 : 0);
      if (st == null || Math.abs(st) < 0.1) return R('abwaegen', neu(K, 're-df0', ['Ich weiß noch nicht, was ich davon halten soll.', 'Da muss ich noch drüber nachdenken.', 'Bei der Frage bin ich noch unentschieden.']));
      const s = Math.sign(st);
      return s === Math.sign(a) ? R('zustimmen', neu(K, 're-df-ja', [`Finde ich auch. ${grund(f, s)}`, `Da sind wir uns einig. ${grund(f, s)}`])) : R('widersprechen', neu(K, 're-df-nein', [`Da bin ich anderer Meinung. ${grund(f, s)}`, `Nee, ich bin ${s > 0 ? 'dafür' : 'dagegen'}. ${grund(f, s)}`]));
    }
    case 'wetter': {
      const w = wetterInfo(f.wetter);
      if (!w) return G(K, 'zustimmen', 're-ja', JA);
      return R('zustimmen', neu(K, 're-we', w.gut ? ['Ja, herrlich heute.', 'Da geht einem das Herz auf.', 'So kann es bleiben.'] : w.gut === false ? ['Ja, ein Wetter zum Drinbleiben.', 'Hoffentlich wird es bald besser.', 'Da bleibt man lieber im Warmen.'] : ['Ja, so richtig hell wird es heute nicht.', 'Na, wenigstens bleibt es trocken.']));
    }
    case 'ort': return K.where ? R('zustimmen', neu(K, 're-ort', [`Ja, ${K.where} ist es schön.`, `${K.where[0].toUpperCase()}${K.where.slice(1)} bin ich auch gern.`])) : G(K, 'zustimmen', 're-ja', JA);
    case 'ziel': return kalt ? R('zweifeln', neu(K, 're-z-k', ['Na, mal sehen, ob das klappt.', 'Wenn du meinst.'])) : R('ermutigen', neu(K, 're-z', ['Das schaffst du!', 'Viel Glück dabei.', 'Ich drück dir die Daumen.']));
    case 'selbst': return (K.L.zuneigung ?? 0) > 10 ? R('zustimmen', neu(K, 're-sb', ['So kenne ich dich.', 'Das passt zu dir.', 'So habe ich dich auch erlebt.'])) : R('zweifeln', neu(K, 're-sb-k', ['Na ja, wenn du meinst.', 'So siehst du dich also.']));
    case 'gehoert': return R('antwort', neu(K, 're-gh', (sp.mood ?? 0) >= 0 ? ['Schon besser, danke.', 'Ach, das hat sich gelegt.', 'Inzwischen geht es.'] : ['Ja, leider immer noch.', 'Es ist nicht besser geworden.']));
    case 'kultur': return aufKultur(f, K);
    case 'form': return f.wert < 0 ? trost(K, f) : R('mitfreuen', neu(K, 're-fo', ['Das freut mich für dich!', 'Dann nutz den Tag!', 'So einen Tag hätte ich auch gern.', 'Das sieht man dir an.']));
    case 'witz': return R('lachen', neu(K, 're-wz', ['Ja, der war gut.', 'Den erzähl ich auch weiter.']));
    case 'traum': {
      if (f.about === sp.name && /\b(dir|dich|du)\b/.test(prev.text ?? '')) return R('deuten', neu(K, 're-tr-ich', ['Ich kam in deinem Traum vor? Was habe ich denn gemacht?', 'Von mir hast du geträumt? Hoffentlich was Gutes.', 'Ich in deinem Traum? Da bin ich gespannt, was ich dort getrieben habe.']));
      // Deutung nach dem, was im Traum geschah
      const T = f.text ?? '', D = TRAUM_DEUTUNG.find(([re]) => re.test(T));
      return R('deuten', neu(K, D ? `re-tr-${D[0].source.slice(0, 8)}` : 're-tr', D ? D[1] : ['Was für ein Traum!', 'Was der wohl bedeutet?', 'Träume sind Schäume.', 'Seltsam, so ein Traum.']));
    }
    case 'abend': {
      const L = f.so === true ? ['Das klingt, als wärst du mit dir im Reinen.', 'So kenne ich dich.', 'Schön, wenn man sich treu bleibt.', 'Das passt zu dir, finde ich.', 'Ja, so bist du wirklich.'] : f.so === false ? ['Du machst dir zu viele Gedanken.', 'Jeder ist mal anders, als man denkt.', 'Dass du darüber nachdenkst, ehrt dich.', 'Ach, das kommt bei jedem mal vor.', 'Sei nicht so streng mit dir.'] : ['Ruhige Abende sind auch was Schönes.', 'Manchmal ist nichts los, und das ist gut so.', 'Ein ruhiger Abend tut auch mal gut.', 'Klingt gemütlich.'];
      return R('nachdenklich', neu(K, `re-ab-${f.so}`, L));
    }
    case 'zwiespalt': {
      const rat = (sp.w?.[GEWICHT[f.v]] ?? 1) > (sp.w?.[GEWICHT[f.g]] ?? 1) ? f.v : f.g;
      return R('raten', rat === f.g ? neu(K, 're-rat-g', ['Ich finde, du hast richtig entschieden.', 'Das war schon richtig so.']) : an(K.state) ? neu(K, 're-rat-v', [`Ehrlich gesagt hätte ich ${ACC[f.v]} gewählt.`, `Ich hätte ${ACC[f.v]} genommen.`, `Ich hätte ${ACC[f.v]} vorgezogen.`]) : `Ehrlich gesagt hätte ich ${ACC[f.v]} gewählt.`); // mit Teil 3 wechselnd (sonst Wortlaut wie zuvor, Bit-Gleichheit von „aus“)
    }
    default: return G(K, 'nicken', 're-nick', JEIN);
  }
}
// Erlebnisse: Reaktion nach Art und Gefühl des Erlebten
function aufEpisode(f, K) {
  const art = { befoerderung: ['Glückwunsch zur Beförderung!', 'Eine Beförderung, das hast du verdient.'], stelle: ['Glückwunsch zur neuen Stelle!', 'Eine neue Stelle, wie schön.'], kuendigung: ['Das mit der Arbeit tut mir leid.', 'Ohne Arbeit, das ist hart.'], krank: ['Gute Besserung!', 'Krankheit ist das Schlimmste.'], gesund: ['Schön, dass es dir besser geht.', 'Gesundheit geht vor.'], geschenk: ['Geschenke machen immer Freude.', 'Wie aufmerksam.'], spott: ['Lass dich nicht ärgern.', 'Darüber würde ich mich auch ärgern.'], hilfe: ['Gut, wenn man sich hilft.', 'So gehört sich das unter Nachbarn.'], pflege: ['Gut, wenn man sich hilft.', 'Da warst du gut aufgehoben.'], fest: ['Feste sind doch das Schönste.', 'Da wäre ich gern dabei gewesen.'], dorffest: ['Das Dorffest war schön, oder?', 'Feste sind doch das Schönste.'], handel: ['Klingt nach einem guten Handel.', 'Handeln muss man können.'], tausch: ['Klingt nach einem guten Tausch.', 'Tauschen ist doch was Feines.'], entschuldigung: ['Gut, wenn man sich ausspricht.', 'Eine Entschuldigung macht vieles gut.'], absage: ['Schade, dass es nicht geklappt hat.', 'Absagen sind immer blöd.'], zusage: ['Schön, dass es klappt.', 'Da freust du dich bestimmt.'] }[f.kind];
  const gut = (f.feeling ?? 0) > 5, schlecht = (f.feeling ?? 0) < -5;
  const s = (art && neu(K, `re-ep-${f.kind}`, art)) || (gut && neu(K, 're-ep+', ['Wie schön!', 'Das klingt nach einem guten Tag.', 'Da hast du ja Glück gehabt.'])) || (schlecht && neu(K, 're-ep-', ['Das klingt ärgerlich.', 'So ein Pech.', 'Das hätte ich dir nicht gewünscht.'])) || null;
  return s ? R(schlecht ? 'mitfuehlen' : 'staunen', s) : G(K, 'staunen', 're-st', [...STAUNEN, 'Ach, das wusste ich gar nicht.']);
}
// Witz, Spruch, Lied, Brauch: Lachen oder Stöhnen nach Humor, „kenn ich schon“, wenn bekannt
function aufKultur(f, K) {
  const P = K.P, knapp = P.temp === 'knapp';
  if (f.kultur === 'witz') {
    if (f.autor === K.sp.name) return R('lachen', neu(K, 're-wz-a', ['Den hab ich mir doch ausgedacht!', 'Ha, der ist von mir!']));
    if (f.bekannt) return R('lachen', neu(K, 're-wz-b', P.humor > 0.45 ? ['Den kenne ich schon, aber der ist immer noch gut.', 'Den hast du mir schon mal erzählt, aber ich lach trotzdem.'] : ['Den kenne ich schon.', 'Der hat einen Bart.']));
    return R(P.humor > 0.45 && !knapp ? 'lachen' : 'stoehnen', neu(K, 're-wz', P.humor > 0.45 && !knapp ? ['Ha, der ist gut!', 'Ich lach mich schief!', 'Der war gut, den merk ich mir.', 'Hihi, köstlich.'] : ['Oh je, der war flach.', 'Haha. Sehr witzig.', 'Na, darüber kann man streiten.', 'Puh, was für ein Kalauer.']));
  }
  const L = { spruch: f.bekannt ? ['Den Spruch kenne ich.', 'Den sagt man jetzt öfter, oder?'] : ['Wie wahr.', 'Das stimmt, gerade in Kleinfeld.', 'Den Spruch merk ich mir.'], lied: ['Schöne Melodie.', 'Das geht ins Ohr.', 'Sing das noch mal!'], brauch: ['So machen wir es.', 'Ein schöner Brauch.', 'Den Brauch mag ich.'] }[f.kultur];
  return L ? R('reagieren', neu(K, `re-k-${f.kultur}`, L)) : G(K, 'nicken', 're-nick', JEIN);
}
// Mitgefühl, wenn möglich mit der Sache beim Namen
function trost(K, f = null) {
  if (KALT.includes(K.L.ton)) return R('abwinken', neu(K, 're-abw2', ['So schlimm wird es schon nicht werden.', 'Jeder hat mal einen schlechten Tag.', 'Das geht vorbei.']));
  if (K.P.temp === 'knapp' || K.P.direkt > 0.75) return R('ueberbieten', neu(K, 're-top', ['Und ich erst.', 'Wem sagst du das.', 'Willkommen im Club.']));
  const ab = f?.about && f.about !== K.sp.name ? K.ueber(f.about, 'akk') : null;
  const L = {
    trauer: ['Das tut mir leid, dass du so traurig bist.', 'Ach, du arme Haut. Das wird wieder.'],
    aerger: f?.about === K.sp.name ? ['Oh. Ist das wegen mir?', 'Bist du etwa auf mich sauer?'] : ab ? [`Über ${ab} würde ich mich auch ärgern.`, 'Ärger frisst einen auf, raus damit.'] : ['Ärger frisst einen auf, raus damit.', 'Ich verstehe, dass du sauer bist.'],
    angst: ['Das klingt beunruhigend. Pass auf dich auf.', 'Du musst keine Angst haben, ich bin ja da.'],
    einsamkeit: ['Du bist nicht allein, ich bin ja da.', 'Komm doch öfter mal vorbei.'],
    eifersucht: ['Eifersucht ist ein schweres Gefühl.', 'Das nagt, ich weiß.'],
    hunger: ['Dann iss erst mal was Ordentliches.', 'Mit leerem Magen ist alles doppelt schwer.'],
    energy: ['Dann gönn dir mal eine Pause.', 'Leg dich früh hin heute.'],
    fun: ['Dann lass uns mal was unternehmen.', 'Such dir was, das dir Spaß macht.'],
    social: ['Jetzt bin ich ja da.', 'Dann reden wir eben ein bisschen.'],
    gesund: ['Gute Besserung!', 'Schon dich ein bisschen.'],
    beruf: ['Arbeit kann einen schon fertigmachen.', 'Hoffentlich wird es bei der Arbeit bald besser.'],
    geld: ['Geld ist bei vielen gerade knapp.', 'Wenn es eng wird, sag Bescheid.'],
    wetter: ['Das Wetter schlägt aufs Gemüt.', 'Nach Regen kommt Sonne.'],
    form: { 'schlecht geschlafen': ['Dann leg dich heute früh hin.', 'Eine gute Nacht, und alles sieht anders aus.'], Hunger: ['Dann iss erst mal was Ordentliches.', 'Mit leerem Magen ist alles doppelt schwer.'], Regen: ['Bei dem Regen geht es vielen so.', 'Nach Regen kommt Sonne.'], Sturm: ['Der Sturm macht alle unruhig.'], Nebel: ['Der Nebel drückt auf die Stimmung, ich weiß.'] }[f?.gruende?.[0]] ?? ['Solche Tage gibt es eben.', 'Morgen sieht die Welt schon anders aus.', 'Lass den Tag einfach vorbeiziehen.'],
    rausch: f?.kater ? ['Selbst schuld, würde ich sagen.', 'Viel Wasser trinken hilft.'] : ['Dann mach mal langsam heute.', 'Setz dich lieber erst mal hin.'],
  }[f?.f ?? f?.need ?? f?.art];
  return R('troesten', (L && neu(K, `re-tr-${f.f ?? f.need ?? f.art}`, L)) || neu(K, 're-trost', ['Das tut mir leid.', 'Das wird schon wieder.', 'Kopf hoch.', 'Das klingt nicht schön.']));
}

// Dank für ein Lob: bescheiden oder selbstbewusst, mit der Sache
function dank(prev, K) {
  const f = hauptFakt(prev), P = K.P, bescheiden = K.L.verlegen || P.foermlich > 0.5 || P.temp === 'bedacht' || P.uebertreibt < -0.2;
  if (KALT.includes(K.L.ton)) return R('verlegen', neu(K, 're-verl', ['Na, übertreib mal nicht.', 'Hm, wenn du meinst.', 'Schon gut.']));
  if (hatM(K.sp, 'empfindlich') && K.ob(0.6, 're-rot')) return R('verlegen', neu(K, 're-rot', ['Ach, jetzt werde ich ganz rot.', 'Du machst mich ganz verlegen, hör auf.', 'Oh. Danke. Ich weiß gar nicht, was ich sagen soll.']));
  const N = f?.art === 'hobby' ? nomen(f.id) : null;
  const L = N ? (bescheiden ? [`Ach, beim ${N} bin ich noch lange nicht so weit.`, `Danke, aber beim ${N} lerne ich noch.`] : [`Danke! Beim ${N} habe ich auch viel geübt.`, `Freut mich, dass du das merkst. Das ${N === 'Schach' ? 'Schachspielen' : N} ist mir wichtig.`])
    : f?.art === 'beruf' ? (bescheiden ? ['Ach, ich mache nur meine Arbeit.', 'Danke, aber das ist doch selbstverständlich.'] : ['Danke, ich gebe mir bei der Arbeit auch Mühe.', 'Das höre ich gern, danke!'])
      : f?.art === 'episode' ? (bescheiden ? ['Das war doch selbstverständlich.', 'Ach, das war nicht der Rede wert.'] : ['Gern geschehen, das mache ich doch gern.', 'Für dich jederzeit.'])
        : bescheiden ? ['Du machst mich ja ganz verlegen.', 'Ach, das ist lieb von dir.'] : ['Danke, das höre ich gern.', 'Oh, danke dir!'];
  return R(bescheiden ? 'verlegen' : 'danken', neu(K, `re-dank-${f?.art ?? 'x'}-${bescheiden}`, L));
}

// Gerücht: zustimmen oder zweifeln, mit der Person beim Namen; Geheimnis: Verschwiegenheit versprechen
function aufGeruecht(prev, K) {
  const sp = K.sp, p = prev.fakten?.find((f) => f.art === 'person');
  if (prev.fakten?.some((f) => f.art === 'geheimnis')) return R('versprechen', neu(K, 're-ghv', ['Von mir erfährt das keiner.', 'Das bleibt unter uns, versprochen.', 'Ich sag nichts weiter.']));
  if (!p) return G(K, 'staunen', 're-st', STAUNEN);
  if (p.name === sp.name) return R('staunen', neu(K, 're-gr-ich', ['Redest du etwa über mich?', 'Moment mal, das bin doch ich.']));
  const X = K.ueber(p.name, 'nom'), Xd = K.ueber(p.name, 'dat'), Xa = K.ueber(p.name, 'akk');
  if (X === 'du') return R('staunen', neu(K, 're-gr-du', ['Das erzählst du mir über dich selbst?', 'Na, das ist ja offen.']));
  const mein = Math.sign(feelingAbout(sp.mem, p.name)), v = Math.sign(prev.val?.inhalt ?? p.feeling ?? 0);
  if (!mein || !v) return R('staunen', neu(K, 're-gr-neu', [`Ach, das wusste ich über ${Xa} gar nicht.`, `So hab ich ${Xa} noch gar nicht gesehen.`, `Über ${Xa}? Na so was.`]));
  if (mein === v) return R('zustimmen', neu(K, `re-gr-ja${v}`, v > 0 ? [`Ja, ${X} ist wirklich in Ordnung.`, `Das habe ich bei ${Xd} auch schon gemerkt.`, `Stimmt, auf ${Xa} kann man sich verlassen.`, `Mit ${Xd} verstehe ich mich auch gut.`, `Das gönne ich ${Xd} von Herzen.`, `Das sehe ich genauso, ${X} ist klasse.`] : [`Das passt zu ${Xd}.`, `Bei ${Xd} wundert mich das nicht.`, `Das sieht ${Xd} ähnlich.`, `Mit ${Xd} habe ich auch so meine Erfahrungen.`, `Überrascht mich nicht, ehrlich gesagt.`]));
  return R('zweifeln', neu(K, `re-gr-nein${v}`, v > 0 ? [`Na, ich habe mit ${Xd} anderes erlebt.`, `Ausgerechnet ${X}? Da bin ich skeptisch.`, `Bei ${Xd}? Das glaube ich erst, wenn ich es sehe.`, `Hm, mit ${Xd} werde ich trotzdem nicht warm.`] : [`Das kann ich mir bei ${Xd} kaum vorstellen.`, `Ach was, ${X} doch nicht.`, `Da tust du ${Xd} unrecht, glaube ich.`, `So kenne ich ${Xa} gar nicht.`]));
}

// Meinung: zustimmen oder widersprechen mit der eigenen Haltung als Grund
function aufHaltung(f, K) {
  const a = K.sp.attitudes?.[f.id] ?? 0, s = f.side === 'pro' ? 1 : -1;
  const T = TOPICS.find((x) => x.id === f.id)?.label ?? null;
  if (Math.abs(a) < 15) return R('abwaegen', neu(K, 're-hl0', T ? [`Über ${T} habe ich mir noch keine feste Meinung gebildet.`, `Beim Thema ${T} bin ich mir nicht so sicher.`, `${T}? Da sehe ich beide Seiten.`] : ['Darüber muss ich nachdenken.']));
  if (Math.sign(a) === s) return R('zustimmen', neu(K, 're-hl-ja', ['Sehe ich genauso.', 'Da sind wir uns einig.', 'Ganz meine Meinung.']));
  const eigen = statementOf(f.id, a > 0 ? 'pro' : 'contra');
  const nein = neu(K, 're-hl-nein', ['Das sehe ich anders.', 'Da bin ich anderer Meinung.', 'Na, ich weiß nicht.', 'Ich finde eher das Gegenteil.']);
  return nein ? R('widersprechen', `${nein} ${eigen}`, { ein: [eigen] }) : null;
}

// Nachfrage (warum nicht gekommen, Vorhaben, Meinung über jemanden): rührt sie an ein Geheimnis, nur ein Zögern
// (die eigentliche Antwort folgt als eigener Beitrag, talk-recht.js); sonst eine echte Antwort
function aufNachfrage(prev, K) {
  const f = prev.fakten?.find((x) => x.art === 'nachfrage') ?? {}, sp = K.sp, sec = sp.secrets ?? [];
  const heikel = f.sub === 'warum' ? sec.some((x) => x.kind === 'versetzt' && x.about === K.li.name) : f.sub === 'ziel' ? sec.some((x) => x.kind === 'misserfolg' && K.state.t - x.t < 8 * 1440) : sec.some((x) => ['abneigung', 'schwarm'].includes(x.kind) && x.about === f.about);
  if (heikel) return R('zoegern', neu(K, 're-nf-z', ['Hm, wie soll ich sagen …', 'Tja, also …', 'Ach, das …', 'Na ja, weißt du …']), { allein: true });
  if (f.sub === 'warum') return R('antwort', neu(K, 're-nf-w', ['Da kam leider was dazwischen.', 'Ich war wirklich verhindert, tut mir leid.', 'Entschuldige, es ging nicht anders.']));
  if (f.sub === 'ziel') return offen({ art: 'ziel' }, K);
  if (f.about && f.about !== sp.name) {
    const m = Math.sign(feelingAbout(sp.mem, f.about)), X = K.ueber(f.about, 'nom'), Xd = K.ueber(f.about, 'dat');
    if (X === 'du') return R('antwort', neu(K, 're-nf-du', ['Dich? Na, sehr gern!', 'Was für eine Frage, dich mag ich doch.']));
    return R('antwort', neu(K, `re-nf-m${m}`, m > 0 ? [`Mit ${Xd} komme ich gut aus.`, `${X} ist in Ordnung, finde ich.`] : m < 0 ? [`Mit ${Xd} werde ich nicht so recht warm.`, `Na ja, ${X} und ich, das passt nicht so.`] : [`So gut kenne ich ${K.ueber(f.about, 'akk')} gar nicht.`, `Da habe ich mir noch kein Urteil gebildet.`]));
  }
  return R('ausweichen', neu(K, 're-nf', ['Darüber rede ich ein andermal, wenn du nichts dagegen hast.', 'Das ist eine lange Geschichte, die erzähle ich dir in Ruhe.']));
}

// Reaktion auf die vorige Äußerung: { art, s: [Sätze], thema?, gen? } oder null
export function reagiere(prev, K) {
  if (!prev) return null;
  const fw = prev.fakten?.find((x) => x.art === 'gehirn'); // ein eigenes Wort, das der Hörer nicht kennt: nachfragen
  if (fw?.art === 'gehirn' && fw.sub === 'wort-nutzen' && fw.verstanden === false) return { art: 'wortfrage', s: [`Was meinst du mit „${fw.wort}“?`] };
  const m2 = ['gruessen', 'verabschieden'].includes(prev.akt) ? undefined : m2Reaktion(prev, K);
  const m = m2 !== undefined || ['gruessen', 'verabschieden'].includes(prev.akt) ? m2 : m3Reaktion(prev, K);
  const r = m !== undefined ? m : reaktion(prev, K);
  if (!r || !r.s?.length || r.s.some((x) => !x)) return null;
  // allgemeine Floskeln höchstens einmal je Gespräch
  if (r.gen && (K.g?.generisch ?? 0) >= 1) return null;
  return r;
}
function reaktion(prev, K) {
  const sp = K.sp, kalt = KALT.includes(K.L.ton);
  // nach einem Zögern (die Antwort wird erst danach entschieden): eine Reaktion, die zu jeder Antwort passt
  if (prev.bezug?.art === 'zoegern') return prev.thema === 'sorge' ? R('beistehen', neu(K, 're-zg-s', ['Ich bin für dich da, das weißt du.', 'Ich meine es nur gut mit dir.', 'Denk einfach mal drüber nach.'])) : R('annehmen', neu(K, 're-zg', ['Ich wollte es nur wissen.', 'Schon gut, ich frag ja nur.', 'Na gut, wie du meinst.']));
  switch (prev.akt) {
    case 'gruessen': {
      // Gegengruß nur als erste Zeile des Sprechers in diesem Gespräch
      const schon = K.g?.turns?.some((m) => m.sprecher === sp.name);
      if (schon && prev.frage === 'befinden') return R('antwort', neu(K, 'an-bf', [befinden(K)]));
      // auf „Ach, nicht so besonders.“ geht man ein
      if (schon) return prev.bezug?.art === 'gegengruss' && MIES.test(prev.text ?? '') ? R('troesten', neu(K, 're-bf-mies', ['Oh, das tut mir leid.', 'Das klingt nicht gut.', 'Kopf hoch, das wird schon wieder.', 'Na, hoffentlich wird es besser.'])) : null;
      const s = gegengruss(prev, K), fo = prev.fakten?.find((x) => x.art === 'form');
      // Antwort auf die Frage nach dem Wetter oder dem Ort; Mitgefühl, wenn das Gegenüber einen schlechten Tag hat
      const fw = prev.fakten?.find((x) => x.art === 'wetter'), ort = ORT_ANTWORT.find(([re]) => re.test(prev.text ?? ''));
      const wa = fw && WETTER_ANTWORT.find(([re]) => re.test(prev.text ?? ''));
      if (wa) s.push(neu(K, `gg-we-${wa[2]}`, wa[1]));
      else if (fw && K.state.wetter?.art) { const w = aufWetter({}, { wetter: K.state.wetter.art, wer: K.li.name, seit: 0 }, K); if (w) s.push(...w.s); }
      else if (ort) s.push(neu(K, `gg-ort-${ort[2]}`, ort[1]));
      else if (fo && fo.wert < 0) { const t = trost(K, fo); if (t) s.push(...t.s); }
      return { art: 'gegengruss', s: s.filter(Boolean), kurz: true };
    }
    case 'fragen': return antwort(prev, K);
    case 'erzaehlen': return aufErzaehlung(prev, K);
    case 'klagen': case 'anvertrauen':
      if (prev.fakten?.some((f) => f.art === 'geheimnis')) return R('versprechen', neu(K, 're-ghv', ['Bei mir ist das sicher.', 'Von mir erfährt das keiner.', 'Versprochen, ich sag nichts.']));
      return trost(K, hauptFakt(prev));
    case 'loben': return dank(prev, K);
    case 'sticheln': return K.P.direkt > 0.6 ? R('kontern', neu(K, 're-kont', ['Das sagt der Richtige.', 'Kümmer dich um deinen eigenen Kram.', 'Sehr witzig.', 'Selber.'])) : R('gekraenkt', neu(K, 're-kr', ['Das war jetzt nicht nett.', 'Autsch.', 'Was soll das?']));
    case 'tratschen': return aufGeruecht(prev, K);
    case 'erinnern': {
      const f = prev.fakten?.find((x) => x.art === 'episode'), ep = f && K.li.mem?.episodes.find((e) => e.id === f.id);
      const mine = ep && eigeneFassung(sp, K.li, ep);
      if (mine) return R('miterinnern', neu(K, 're-er-ja', ['Ja, das weiß ich noch!', 'Und wie ich mich erinnere.', 'Ach ja, das war was.', 'Das vergesse ich nicht.', 'Natürlich weiß ich das noch!', 'Wie könnte ich das vergessen?']));
      // vergessen: die Sache beim Namen nennen (Art und Zeit des Erlebnisses), wenn sie bekannt ist
      const was = EP_WAS[f?.kind], wo = f?.t != null ? K.wann(f.t) : null;
      return R('vergessen', neu(K, was && wo ? 're-er-nein-k' : wo ? 're-er-nein-z' : 're-er-nein', was && wo ? [`An ${was[0]} ${wo} erinnere ich mich nur noch dunkel.`, `${was[0][0].toUpperCase()}${was[0].slice(1)} ${wo}? Da fehlt mir vieles.`, `Von ${was[1]} ${wo} weiß ich nicht mehr viel.`, `Ich weiß nur noch, dass es ${wo} war, mehr nicht.`] : wo ? [`Das war ${wo}? Da fehlt mir vieles.`, `Ich weiß nur noch, dass es ${wo} war, mehr nicht.`, `Was ${wo} war, ist mir leider entfallen.`] : ['Ehrlich gesagt, das weiß ich nicht mehr so genau.', 'Da muss ich passen, das ist mir entfallen.', 'Das ist mir leider entfallen, tut mir leid.', 'So genau habe ich das nicht mehr im Kopf.']));
    }
    case 'entschuldigen': return (sp.rel?.[K.li.name]?.affection ?? 0) > -5 ? R('verzeihen', neu(K, 're-verz', ['Schon gut.', 'Schwamm drüber.', 'Vergessen wir es.', 'Ist schon in Ordnung.'])) : R('nachtragen', neu(K, 're-nacht', ['Das sagst du so leicht.', 'Hm. Ich überlege es mir.', 'Entschuldigen ist leicht.']));
    case 'ueberzeugen': {
      const f = prev.fakten?.[0];
      if (f?.art === 'haltung') return aufHaltung(f, K);
      if (f?.art === 'dorffrage') return aufErzaehlung({ fakten: [{ ...f, stance: f.side === 'pro' ? 1 : -1 }] }, K);
      if (f?.art === 'regel') return R('abwaegen', neu(K, 're-rg', f.aufhebung ? ['Die Regel hat aber auch was Gutes.', 'Abschaffen? Da bin ich nicht sicher.'] : ['Eine Regel dafür? Das überleg ich mir.', 'So eine Regel hätte was.']));
      if (f?.art === 'glaube') return R('abwaegen', neu(K, 're-gl', f.against ? ['Ganz so sicher wäre ich mir nicht.', 'Vielleicht ist es doch mehr als Zufall.'] : ['Ob das wirklich so ist?', 'Da glaube ich eher an Zufall.', 'Da ist was dran, das hab ich auch gemerkt.']));
      return G(K, 'abwaegen', 're-ue', ['Darüber muss ich nachdenken.', 'Hm, mal sehen.', 'Da ist vielleicht was dran.', 'Ich weiß nicht so recht.']);
    }
    case 'werben': return kalt ? R('abwaegen', neu(K, 're-wb-k', ['Versprechen kann ich nichts.', 'Wir werden sehen.'])) : R('abwaegen', neu(K, 're-wb', ['Ich überleg es mir mit der Stimme.', 'Bei der Wahl denke ich an dich.', 'Ich denke drüber nach, wen ich wähle.']));
    case 'mahnen': return R('vertroesten', neu(K, 're-mahn', ['Ich weiß, ich weiß. Bald.', 'Du bekommst dein Geld, versprochen.', 'Ich hab das Geld nicht vergessen.']));
    case 'nachfragen': return aufNachfrage(prev, K);
    case 'aussage': return R('annehmen', neu(K, 're-aus', ['Ach so ist das.', 'Gut, dass du es sagst.', 'Verstehe.']));
    default: return G(K, 'nicken', 're-sch', SCHWEIGEN);
  }
}
