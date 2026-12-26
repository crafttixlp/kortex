// Reaktionen auf die Themen aus Menschlicher Teil 2 und Rauschmittel. Sie nennen die Sache und folgen dem, was im Zustand steht:
// Sticheleien nimmt man nach der Passung gelassen oder gereizt, Hilfe nach dem, was wirklich los ist, die Sorge mit einem Zögern
// (die eigentliche Antwort entscheiden die Zahlen danach, talk-rausch.js). Gibt undefined zurück, wenn das Thema nicht hierher gehört.
import { compatibility, peekRelation } from '../relations.js';
import { hatM } from './inhalt-m2.js';
import { wetterGut } from './bau-m2.js';

const R = (art, s, extra = {}) => (s ? { art, s: [s], ...extra } : null);
const neu = (K, slot, liste) => K.w(slot, liste, K.g?.reakt ?? null);
const GUT = { unpuenktlich: 'Besser spät als nie!', traeumer: 'Wer langsam geht, kommt auch an.', brummer: 'Ohne Summen geht die Arbeit nicht.', sammler: 'Jedes Stück erzählt eine Geschichte.', erzaehler: 'Aber die Geschichte ist doch gut!', plappermaul: 'Einer muss ja reden.', aberglaeubisch: 'Vorsicht ist besser als Nachsicht.', selbstlacher: 'Hihi, ich kann nicht anders.', empfindlich: 'Ach je, jetzt werde ich rot.', unrastig: 'Ein bisschen Abwechslung braucht man.', ordentlich: 'Ordnung ist das halbe Leben.', namensvergesser: 'Namen sind eben nicht meine Stärke, aber dich kenne ich doch!', fruehvogel: 'Der frühe Vogel, sag ich nur.', nachteule: 'Nachts ist es eben am schönsten.', unterbrecher: 'Entschuldige, alte Gewohnheit.', regenfreund: 'Regen ist eben schön.' };

export function aufWetter(prev, f, K) {
  const sp = K.sp, art = f.wetter, ich = sp.lieblingswetter === art || (art === 'regen' && hatM(sp, 'regenfreund')), fuehlig = (sp.wetterfuehlig ?? 0.5) > 0.6;
  const er = f.wer === K.li.name ? wetterGut(f) : (art === 'sonnig' ? 1 : art === 'bewoelkt' ? 0 : -1), meins = ich ? 1 : art === 'sonnig' ? 1 : art === 'bewoelkt' ? 0 : -1;
  if (f.schlecht && er <= 0 && meins <= 0) return R('troesten', neu(K, 're-m2-we-s', ['Lass dich vom Wetter nicht runterziehen.', 'Bestimmt sieht es morgen besser aus.', 'Das Wetter drückt, ich weiß.']));
  if (prev.frage === 'meinung' || prev.frage === 'wetter') {
    if (meins > 0) return R('antwort', neu(K, `re-m2-we-a+${art}`, ich && art !== 'sonnig' ? ['Ich mag das Wetter, ehrlich gesagt.', 'Mir gefällt es, ob du es glaubst oder nicht.'] : ['Ich gehe nachher noch raus.', 'Bei so einem Wetter bleibe ich nicht drinnen.']));
    return R('antwort', neu(K, `re-m2-we-a-${art}`, fuehlig ? ['Schlecht, ich spüre so ein Wetter immer gleich.', 'Ich bleibe heute lieber drinnen.'] : ['Ich mache es mir drinnen gemütlich.', 'Geht schon, man gewöhnt sich dran.']));
  }
  if (er > 0 && meins > 0) return R('zustimmen', neu(K, `re-m2-we-j${art}`, art === 'sonnig' ? ['Ja, herrlich! Da möchte man gar nicht rein.', 'Stimmt, die Sonne tut gut.', 'So kann es bleiben.'] : ['Da sind wir uns ja einig.', 'Endlich mal jemand, der das auch mag.']));
  if (er < 0 && meins > 0) return R('widersprechen', neu(K, `re-m2-we-w${art}`, { regen: ['Ach, ich mag Regen eigentlich.', 'Also mir gefällt der Regen.'], sturm: ['Ich mag so einen Sturm ja.', 'Mir gefällt der Wind.'], nebel: ['Ich finde den Nebel ganz schön.', 'Mir gefällt der Nebel.'] }[art] ?? ['Ich finde es gar nicht so schlimm.']));
  if (er > 0 && meins < 0) return R('widersprechen', neu(K, `re-m2-we-x${art}`, ['Da bist du wohl allein mit.', 'Na, ich weiß nicht, mir ist das zu ungemütlich.']));
  if (er < 0) return R('zustimmen', neu(K, `re-m2-we-n${art}`, f.seit >= 2 ? ['Und das schon seit Tagen.', 'Hoffentlich hört das bald auf.', 'Ein Wetter zum Drinbleiben.'] : ['Ja, ein Wetter zum Drinbleiben.', 'Hoffentlich wird es bald besser.', 'Da bleibt man lieber im Warmen.']));
  return R('zustimmen', neu(K, 're-m2-we-0', ['Ja, so richtig hell wird es heute nicht.', 'Na, wenigstens bleibt es trocken.', 'Ein Wetter zum Spazierengehen.']));
}

function aufNeck(f, K) {
  const sp = K.sp, gut = compatibility(sp, K.li) >= 0.6;
  if (hatM(sp, 'empfindlich') && (f.sting || !gut)) return R('verlegen', neu(K, 're-m2-nk-v', ['Oh. Ist das so auffällig?', 'Ach je, jetzt ist mir das peinlich.']));
  if (gut) return R('lachen', neu(K, `re-m2-nk-g`, [GUT[f.id] ?? 'Erwischt!', 'Erwischt!', 'Tja, so bin ich eben.', 'Ich kann nicht anders.']));
  if (f.sting) return R('gereizt', neu(K, 're-m2-nk-s', ['Musst du immer darauf herumreiten?', 'Das geht dich gar nichts an.', 'Lass das doch mal.', 'Jeder hat so seine Eigenheiten, du auch.']));
  return R('abwinken', neu(K, 're-m2-nk-m', ['Na ja, so bin ich halt.', 'Wenn du meinst.', 'Hm, das sagen viele.']));
}

function aufHilfe(f, K) {
  const sp = K.sp, w = f.wahr;
  if (w === 'essen') return R('annehmen', neu(K, 're-m2-hi-e', ['Ehrlich gesagt habe ich Hunger.', 'Ein Bissen zu essen wäre jetzt was.']));
  if (w === 'ruhe') return R('annehmen', neu(K, 're-m2-hi-r', ['Ich bin todmüde, das stimmt.', 'Ich bräuchte vor allem Schlaf.']));
  if (w === 'hilfe') return R('annehmen', neu(K, 're-m2-hi-h', sp.gesund?.krank ? ['Ich bin krank, ja. Lieb, dass du fragst.', 'Mir geht es wirklich nicht gut, ich bin krank.'] : ['Mir ist das Geld ausgegangen, ehrlich gesagt.', 'Ich bin gerade ziemlich knapp bei Kasse.']));
  if (w === 'versoehnung') return R('annehmen', neu(K, 're-m2-hi-v', ['Eigentlich wollte ich mich mit dir aussprechen.', 'Ich wollte nur, dass wieder alles gut ist zwischen uns.']));
  const grund = { arbeit: 'Ich habe nur viel zu tun.', gesellschaft: 'Ich wollte nur ein bisschen unter Leute.' }[w];
  return R('ablehnen', neu(K, 're-m2-hi-n', ['Danke, aber mir fehlt nichts.', 'Lieb von dir, aber es geht mir gut.', 'Nein, alles in Ordnung, wirklich.']), grund ? { zwei: grund } : {});
}

function aufSammler(f, K) {
  const sp = K.sp, gibt = f.hat && peekRelation(sp.rel ?? {}, K.li.name).affection >= 15;
  if (gibt) return R('annehmen', neu(K, 're-m2-sa-j', ['Für dich? Aber gern!', 'Na klar, nimm es mit.', 'Gern, bei dir ist es gut aufgehoben.']));
  if (f.hat) return R('ablehnen', neu(K, 're-m2-sa-n', ['Hm, das behalte ich lieber.', 'Das gebe ich nicht her, tut mir leid.']));
  return R('antwort', neu(K, 're-m2-sa-0', ['Nein, tut mir leid, so was habe ich nicht.', 'Leider nicht. Aber ich halte die Augen offen.']));
}

function aufGeschichte(f, K) {
  const gut = compatibility(K.sp, K.li) >= 0.6;
  if (!f.n) return R('interesse', neu(K, 're-m2-gs-0', ['Nein, die kannte ich noch nicht!', 'Ha, das ist ja eine Geschichte!', 'Wirklich? Das ist ja lustig.']));
  return gut ? R('lachen', neu(K, 're-m2-gs-g', ['Die kenne ich schon, aber erzähl ruhig.', 'Die höre ich immer wieder gern.', 'Jedes Mal ein bisschen größer, was?']))
    : R('stoehnen', neu(K, 're-m2-gs-b', ['Die kenne ich schon auswendig.', 'Nicht schon wieder diese Geschichte.', 'Jaja, ich weiß, wie die ausgeht.']));
}

function aufLaune(f, K) {
  const sp = K.sp;
  if (f.ziel === sp.name) return R('mitfreuen', neu(K, 're-m2-la-z', f.laune === 'schenken' ? ['Und ich habe mich so über das Geschenk gefreut!', 'Darüber habe ich mich riesig gefreut.'] : ['Und ich habe mich so gefreut!', 'Darüber habe ich mich riesig gefreut.']));
  if (f.laune === 'freinehmen') return R('staunen', neu(K, 're-m2-la-f', ['Ein freier Tag steht dir gut.', 'Recht so, man muss nicht immer arbeiten.', 'Du und frei? Das hätte ich nie gedacht.']));
  if (f.laune === 'ausflug') return R('staunen', neu(K, 're-m2-la-a', ['Ein Ausflug, wie schön.', 'Das hätte ich auch mal nötig.']));
  return R('staunen', neu(K, 're-m2-la', ['Das hätte ich dir gar nicht zugetraut!', 'Na so was, das passt gar nicht zu dir.', 'Du überraschst mich.']));
}

// Reaktion auf eine Äußerung zu diesen Themen; undefined, wenn nicht zuständig
export function m2Reaktion(prev, K) {
  const f = prev?.fakten?.[0];
  // auf die Antwort zu der eigenen Bitte, Frage oder Klärung eingehen
  const vor = K.g?.turns?.at(-2), va = vor?.sprecher === K.sp.name ? vor.fakten?.[0]?.art : null, ba = prev?.bezug?.art;
  if (va && ba && prev.thema !== 'neck') { // steckt in der Antwort eine Stichelei, bekommt diese die Reaktion
    const L = { sammler: { annehmen: ['Danke, das freut mich wirklich!', 'Wie lieb von dir, danke!'], ablehnen: ['Schade, aber ich verstehe das.', 'Na gut, dann eben nicht.'], antwort: ['Schade. Trotzdem danke.', 'Na gut, dann frag ich mal woanders.'] },
      klaerung: { beruhigen: ['Da bin ich aber erleichtert.', 'Gut, dann habe ich mir das nur eingebildet.', 'Ein Glück, das wollte ich hören.'] },
      rueckzug: { gestehen: ['Ach was, ich habe nichts gegen dich!', 'Das war dann wohl ein Missverständnis.', 'Gut, dass wir darüber reden.'] } }[va]?.[ba];
    if (L) return R(va === 'sammler' && ba !== 'annehmen' ? 'bedauern' : 'erleichtert', neu(K, `re-m2-nach-${va}-${ba}`, L));
  }
  if (!f) return undefined;
  if (f.art === 'wetter' && prev.topicKind === 'wetter') return aufWetter(prev, f, K);
  switch (f.art) {
    case 'marotte': return aufNeck(f, K);
    case 'geschichte': return aufGeschichte(f, K);
    case 'verwechselt': return compatibility(K.sp, K.li) >= 0.6 ? R('verzeihen', neu(K, 're-m2-vw-g', ['Macht nichts, das passiert.', 'Hauptsache, du erkennst mich.', 'Halb so wild.'])) : R('gekraenkt', neu(K, 're-m2-vw-b', ['Ich heiße immer noch so wie gestern.', 'So schwer ist mein Name doch nicht.', 'Schon wieder?']));
    case 'sammler': return aufSammler(f, K);
    case 'hilfe': { const r = aufHilfe(f, K); if (r?.zwei) r.s.push(r.zwei); return r; }
    case 'klaerung': return peekRelation(K.sp.rel ?? {}, K.li.name).affection >= 10 ? R('beruhigen', neu(K, 're-m2-kl-j', ['Was? Nein, im Gegenteil, ich mag dich!', 'Ach was, wie kommst du denn darauf?', 'Nein, ganz und gar nicht. Ich bin froh, dass du fragst.']))
      : R('beruhigen', neu(K, 're-m2-kl-n', ['Nein, ich habe nichts gegen dich.', 'Da hast du dir was eingebildet.', 'Nein, wirklich nicht. Alles gut.']));
    case 'rueckzug': return R('gestehen', neu(K, 're-m2-rz', ['Ehrlich gesagt dachte ich, du kannst mich nicht leiden.', 'Ich hatte das Gefühl, du magst mich nicht.', 'Na ja, ich dachte, du bist sauer auf mich.']));
    case 'laune': return aufLaune(f, K);
    // Sorge: erst nur ein Zögern; die Antwort (Einsicht, Ausweichen, Leugnen) folgt nach den Zahlen in derselben Zeile
    case 'sorge': return R('zoegern', neu(K, 're-m2-so', ['Hm …', 'Ach, das …', 'Puh, weißt du …', 'Na ja …', 'Das ist nicht so einfach …']), { allein: true });
    default: return undefined;
  }
}
