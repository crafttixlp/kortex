// Satzbau für Inhalte: erzählen, klagen, fragen, loben, sticheln, bereuen. Jede Funktion bekommt einen Fakt (mit Beleg)
// und den Formulierungskontext K und gibt einen oder mehrere fertige Sätze zurück.
import { klausel, np, pp, satz, gross } from './grammatik.js';
import { HOBBY, GEFUEHL, BEDARF, ARBEIT_WO, wetterInfo, dingNp } from './worte.js';
import { ichSatz, mitPartikel, zielIch, zielDu, obSatz, mitZeit } from './umformen.js';
import { goalText } from '../inner.js';
import { wetterSaetze, formSatz } from './bau-m2.js';

const MADE_PP = { Fisch: 'geangelt', Blumen: 'gezogen', Gemüse: 'gezogen', Kuchen: 'gebacken', Zeichnung: 'gezeichnet' };
const STANCE = (v) => (v >= 0.5 ? 'klar dafür' : v > 0.1 ? 'eher dafür' : v >= -0.1 ? 'noch unentschieden' : v > -0.5 ? 'eher dagegen' : 'klar dagegen');
const zuInf = (t) => t.replace(/ (auf|an|mit|ein|aus|vor|nach|weiter|los|zurück)?(\S+)$/, (m, pre, v) => ` ${pre ?? ''}zu${pre ? '' : ' '}${v}`.replace('zu ', ' zu ').replace(/  +/g, ' '));
const inf = (h) => (h.obj ? `${h.obj} ${h.verb}` : h.eng ? `${h.eng} ${h.verb}` : h.verb); // "Schach spielen", "spazieren gehen"
const BEI = (h) => pp('bei', h.nomen), IM = (h) => pp('in', h.nomen);
const ORT = {
  'im Park': ['Hier im Park lässt es sich aushalten', 'Im Park ist es schön ruhig', 'Ich mag die Bänke hier im Park'],
  'am Marktplatz': ['Am Marktplatz ist immer was los', 'Hier am Marktplatz trifft man halt alle', 'Ich mag das Gewusel am Marktplatz'],
  'in der Bäckerei': ['Hier riecht es immer so gut nach Brot', 'Die Brötchen hier sind die besten', 'In der Bäckerei ist es schön warm'],
  'im Büro': ['Im Büro ist es wenigstens ruhig', 'Hier im Büro stapeln sich die Akten', 'Im Büro vergeht die Zeit nicht'],
};

// Grund eines Gefühls als angehängter Hauptsatz: ", ich habe nämlich …"
function grund(f, K) {
  const s = ichSatz(f.why, { spielerHoert: K.du });
  if (!s || s.length > 60) return null;
  return K.ob(0.5, 'gr') ? mitPartikel(s, 'nämlich') : s;
}
const wer = (K, name, kasus) => K.ueber(name, kasus);

// Meinung über jemand Dritten, aus der eigenen Beziehung (auch genutzt für Antworten)
export function meinungSaetze(f, K) {
  const x = f.about, a = f.aff ?? 0;
  const s = [K.w(`mn-${a >= 30 ? 2 : a >= 8 ? 1 : a <= -25 ? -2 : a <= -8 ? -1 : 0}`, a >= 30 ? [`Mit ${x} verstehe ich mich richtig gut.`, `${x} ist mir echt ans Herz gewachsen.`, `Auf ${x} lasse ich nichts kommen.`]
    : a >= 8 ? [`${x} ist eigentlich ganz nett, finde ich.`, `Mit ${x} komme ich gut aus.`, `Ich mag ${x}.`]
      : a <= -25 ? [`${x} kann ich nicht ausstehen.`, `${x} geht mir gewaltig auf die Nerven.`, `Mit ${x} werde ich einfach nicht warm.`]
        : a <= -8 ? [`${x} ist mir manchmal zu viel.`, `Ich weiß nicht so recht, was ich von ${x} halten soll.`, `Mit ${x} werde ich nicht richtig warm.`]
          : [`Ich frage mich, was ${x} eigentlich so treibt.`, `${x} kenne ich gar nicht so richtig.`])];
  if ((f.trust ?? 30) < 20 && K.ob(0.6, 'mn-tr')) s.push(K.w('mn-tr', [`Trauen tue ich ${x} jedenfalls nicht.`, `Und ehrlich gesagt traue ich ${x} nicht über den Weg.`]));
  else if (f.frage !== true && K.ob(0.35, 'mn-q')) s.push(K.w('mn-q', ['Wie siehst du das?', 'Oder wie findest du das?', 'Geht es dir auch so?']));
  return s;
}

// ---------- erzählen ----------
export function erzaehle(f, K) {
  const s = K.state;
  switch (f.art) {
    case 'meinung': return meinungSaetze(f, K);
    case 'vorhaben': return [f.text];
    case 'gefuehl': {
      const G = GEFUEHL[f.f], adj = K.w('gf-adj', G.adj), v = K.verst(f.wert / 100), g = grund(f, K);
      if (f.f === 'dankbarkeit' && f.about) return [satz(K.w('dank', [`ich bin ${wer(K, f.about, 'dat')} so dankbar`, `was wär ich nur ohne ${wer(K, f.about, 'akk')}`, `${wer(K, f.about, 'nom')} hat mir so viel Gutes getan`]), f.about === K.li.name ? '!' : '.')];
      const kern = K.w('gf-kern', [`ich bin ${v ? `${v} ` : ''}${adj}`, G.bild[0], G.bild[1] ?? G.bild[0], G.bild[2] ?? G.bild[0]]);
      return [satz(g && kern.length < 40 ? `${kern}, ${g}` : kern, f.f === 'freude' && K.P.uebertreibt > 0 ? '!' : '.')];
    }
    case 'hobby': {
      const h = HOBBY[f.id], out = [];
      if (!h) return null;
      if (f.werk && s.t - f.werk.t < 3 * 1440 && MADE_PP[f.werk.name]) out.push(satz(klausel({ subj: 'ich', verb: 'haben', adv: [K.wann(f.werk.t)], obj: [dingNp(f.werk.name)], eng: [MADE_PP[f.werk.name]] })));
      else if (f.last && s.t - f.last < 3 * 1440) out.push(satz(klausel({ subj: 'ich', verb: h.verb, tempus: 'perf', adv: [K.wann(f.last)], obj: h.obj ? [h.obj] : [], eng: h.eng ? [h.eng] : [] })));
      const stufe = f.stufe ?? 0;
      out.push(satz(K.w(`hb-stufe${Math.min(2, Math.ceil(stufe / 2))}`, stufe === 0
        ? [`${BEI(h)} bin ich noch blutiger Anfänger`, `mit dem ${h.nomen} hapert es noch ein bisschen`, `${BEI(h)} stelle ich mich noch ungeschickt an`]
        : stufe <= 2 ? [`${BEI(h)} werde ich langsam besser`, `${IM(h)} bin ich inzwischen ganz ordentlich`, `${BEI(h)} geht es ${K.pt('schon')} voran`.replace('  ', ' ')]
          : [`${IM(h)} macht mir so schnell keiner was vor`, `${BEI(h)} bin ich mittlerweile richtig gut`, `${IM(h)} habe ich es weit gebracht`])));
      if ((f.liking ?? 0) > 50) out.push(satz(K.w('hb-lust', [`nichts geht über das ${h.nomen}`, `${BEI(h)} vergesse ich alles um mich herum`, `ich könnte den ganzen Tag ${inf(h)}`, `das ${h.nomen} ist mein Ausgleich`])));
      return out;
    }
    case 'beruf': {
      const wo = ARBEIT_WO[f.ortArt]?.() ?? pp('bei', 'Arbeit'), z = f.zufrieden;
      return [satz(K.w(`br${z >= 65 ? 2 : z >= 40 ? 1 : 0}`, z >= 65
        ? [`die Arbeit ${wo} macht mir richtig Spaß`, `${wo} läuft es gerade ${K.P.gut}`, `ich gehe gern zur Arbeit ${wo}`]
        : z >= 40 ? [`${wo} ist es wie immer, viel zu tun`, `die Arbeit ${wo} läuft so vor sich hin`, `${wo} gibt es immer was zu tun`]
          : [`die Arbeit ${wo} schlaucht mich`, `ich weiß nicht, ob die Stelle ${wo} das Richtige für mich ist`, `${wo} macht es mir gerade keinen Spaß`]))];
    }
    case 'episode': {
      const zeit = K.wann(f.t), mit = f.text === f.roh ? mitZeit(f.roh, zeit) : null;
      const kern = mit ?? (f.text === f.roh ? null : f.text);
      if (!kern) return null;
      return [K.w('ep-auf', ['Stell dir vor:', 'Weißt du was?', 'Hör mal:', 'Ach, übrigens:']), satz(kern)];
    }
    case 'tier': {
      const t = np(f.tierart === 'Katze' ? 'Katze' : 'Hund', { art: 'mein' });
      return [satz(K.w('tier', (f.hunger ?? 60) < 40 ? [`${f.name} hat schon wieder Hunger`, `${gross(t)} ${f.name} frisst mir die Haare vom Kopf`] : (f.beachtung ?? 60) < 40 ? [`${f.name} schmollt, ich hatte zu wenig Zeit`, `${gross(t)} ${f.name} will mehr Aufmerksamkeit`] : [`${f.name} geht es prächtig`, `${gross(t)} ${f.name} hält mich ganz schön auf Trab`, `ohne ${f.name} wär es still bei mir`]))];
    }
    case 'familie': {
      const aff = K.sp.rel?.[f.name]?.affection ?? 0;
      if (f.rolle === 'partner') return [satz(K.w('fam-p', aff > 40 ? [`mit ${f.name} läuft es gut`, `${f.name} und ich, wir passen gut zusammen`, `ich bin froh, dass ich ${f.name} habe`] : [`mit ${f.name} ist es gerade nicht so einfach`, `${f.name} und ich hatten schon bessere Tage`]))];
      return [satz(K.w('fam-k', [`${f.name} wird so schnell groß`, `${f.name} hält mich auf Trab`, `${f.name} hat jeden Tag neue Ideen`]))];
    }
    case 'dorffrage': {
      if (f.stance == null) return null;
      return [satz(K.w('df', [`bei der Frage „${f.label}“ bin ich ${STANCE(f.stance)}`, `${f.frage} Ich bin ${STANCE(f.stance)}`, `zur Dorffrage: Ich bin ${STANCE(f.stance)}`]))];
    }
    case 'ort': return [satz(K.w('ort', ORT[f.where] ?? [`hier ${f.where} ist es ganz ${K.P.gut}`, `ich bin gern hier ${f.where}`]))];
    case 'wetter': { const x = wetterSaetze(f, K); if (x) return x; const w = wetterInfo(f.wetter); return w ? [satz(K.w('wt', w.satz), w.gut ? '!' : '.')] : null; }
    case 'form': { const s = formSatz(K.sp, (slot, l) => K.w(slot, l)); return s ? [s] : null; }
    case 'ziel': { const t = zielIch(goalText({ kind: f.kind, target: f.target, value: K.sp.goal?.value })); return [satz(K.w('ziel', [`ich will ${K.pt('ja')} ${t}`, `mein Plan ist, ${zuInf(t)}`, `ich habe mir vorgenommen, ${zuInf(t)}`]).replace(/\s+/g, ' '))]; }
    case 'selbst': {
      const m = f.text.match(/^Ich (\S+) (.+)$/);
      if (m && !/^(mich|mir)$/.test(m[2].split(' ')[0])) return [`Ich ${m[1]} ${K.w('sb-pt', ['halt', 'eben', 'nun mal'])} ${m[2]}`];
      return [`${K.w('sb-auf', ['Ich sag mir immer:', 'Bei mir gilt:', 'Ich bin so:'])} ${f.text}`];
    }
    case 'gehoert': return [satz(`du hast ${K.pt('doch')} ${K.wann(f.t)} gesagt, ${f.dass}`.replace(/\s+/g, ' ')), satz(K.w('gh-f', ['ist das noch so', 'wie ist es jetzt', 'hat sich daran was geändert']), '?')];
    case 'gesund': return klage(f, K);
    default: return null;
  }
}

// ---------- klagen ----------
export function klage(f, K) {
  switch (f.art) {
    case 'gefuehl': {
      const g = grund(f, K), a = f.about, v = K.verst(f.wert / 100);
      const mitWem = a && a !== K.sp.name;
      const L = {
        aerger: mitWem ? [`ich ärgere mich über ${wer(K, a, 'akk')}`, `${wer(K, a, 'nom')} hat mich ${v || 'richtig'} geärgert`.replace('hat mich ', a === K.li.name ? 'hast mich ' : 'hat mich '), `auf ${wer(K, a, 'akk')} bin ich ${v ? `${v} ` : ''}sauer`] : GEFUEHL.aerger.bild,
        angst: mitWem ? [`${wer(K, a, 'nom')} macht mir Angst`.replace('du macht', 'du machst'), `vor ${wer(K, a, 'dat')} habe ich ein bisschen Angst`] : GEFUEHL.angst.bild,
        eifersucht: mitWem ? [`wegen ${wer(K, a, 'dat')} bin ich eifersüchtig`, `das mit ${wer(K, a, 'dat')} macht mich eifersüchtig`] : GEFUEHL.eifersucht.bild,
      }[f.f] ?? [...GEFUEHL[f.f].bild, `ich bin ${v ? `${v} ` : ''}${GEFUEHL[f.f].adj[0]}`];
      const kern = K.w(`kl-${f.f}`, L);
      return [satz(g && kern.length < 42 && !mitWem ? `${kern}, ${g}` : kern)];
    }
    case 'beduerfnis': return [satz(K.w(`bd-${f.need}`, BEDARF[f.need]?.satz ?? ['Mir geht es nicht gut']))];
    case 'gesund': {
      if (f.zustand === 'krank') return [satz(K.w('kr', [`ich habe mir ${np(f.krankheit === 'Fieber' ? 'Fieber' : f.krankheit === 'Grippe' ? 'Grippe' : 'Erkältung', { kasus: 'akk', art: f.krankheit === 'Fieber' ? 'none' : 'ein' })} eingefangen`, `${f.krankheit === 'Fieber' ? 'das Fieber' : np(f.krankheit === 'Grippe' ? 'Grippe' : 'Erkältung', { art: 'def' })} hat mich ${K.pt('ganz schön')} erwischt`, 'ich liege eigentlich flach', 'mir geht es gar nicht gut']).replace(/\s+/g, ' '))];
      if (f.zustand === 'erschoepft') return [satz(K.w('ers', ['ich bin völlig erschöpft', 'ich kann kaum noch', 'ich bin fix und fertig', 'ich brauche dringend eine Pause']))];
      return [satz(K.w('ang', ['ich fühle mich etwas angeschlagen', 'so ganz auf dem Damm bin ich nicht', 'irgendwas liegt mir in den Knochen']))];
    }
    case 'beruf': return erzaehle({ ...f, zufrieden: Math.min(f.zufrieden, 30) }, K);
    case 'geld': return [satz(K.w('geld', ['das Geld ist gerade knapp', 'mein Geldbeutel ist leer', 'ich weiß nicht, wie ich die Woche rumkriege', 'ich muss jeden Cent zweimal umdrehen']))];
    case 'lektion': return [satz(`${f.text.replace(/\.$/, '')}, ${K.w('lk', ['ich weiß', 'das sag ich mir ja selbst', 'aber na ja'])}`)];
    case 'wetter': return erzaehle(f, K);
    case 'rausch': return [satz(K.w(f.kater ? 'rs-k' : 'rs', f.kater ? ['mir brummt der Schädel', 'ich habe einen ordentlichen Kater', 'gestern war wohl ein Glas zu viel'] : ['ich habe wohl einen über den Durst getrunken', 'mir dreht sich alles', 'mir ist ein bisschen schwindelig']))];
    case 'form': { const s = formSatz(K.sp, (slot, l) => K.w(slot, l)); return s ? [s] : null; }
    case 'stimmung': return [satz(K.w('st', ['heute ist nicht mein Tag', 'irgendwie läuft heute alles schief', 'ich bin heute mit dem falschen Fuß aufgestanden', 'manchmal ist alles ein bisschen viel']))];
    case 'schuld': return [satz(K.w('sd', [`ich warte noch auf meine ${f.amount} €`, `die ${f.amount} € von neulich wären längst fällig`, `Geliehenes bringt man zurück, und es sind ${f.amount} €`, `ich hätte gern meine ${f.amount} € zurück`]))];
    default: return erzaehle(f, K);
  }
}

// ---------- fragen (an das Gegenüber) ----------
export function frage(f, K) {
  switch (f.art) {
    case 'hobby': {
      const h = HOBBY[f.id]; if (!h) return null;
      const L = [`wie läuft es mit dem ${h.nomen}`, `kommst du ${BEI(h)} voran`, `machst du noch viel ${h.nomen === 'Schach' ? 'Schach' : `mit dem ${h.nomen}`}`];
      if (f.last && K.state.t - f.last < 3 * 1440) L.push(klausel({ subj: 'du', verb: h.verb, tempus: 'perf', art: 'frage', adv: [K.wann(f.last)], obj: h.obj ? [h.obj] : [], eng: h.eng ? [h.eng] : [] }));
      return [satz(K.w('fr-hb', L), '?')];
    }
    case 'beruf': { const wo = ARBEIT_WO[f.ortArt]?.() ?? 'bei der Arbeit'; return [satz(K.w('fr-br', [`wie läuft die Arbeit ${wo}`, `viel zu tun ${wo}`, 'und, macht die Arbeit Spaß', `bist du zufrieden ${wo}`]), '?')]; }
    case 'gesund': return [satz(K.w(`fr-g${f.zustand}`, f.zustand === 'krank' ? ['geht es dir wieder besser', `was macht ${f.krankheit === 'Fieber' ? 'das Fieber' : f.krankheit === 'Grippe' ? 'die Grippe' : 'die Erkältung'}`, 'bist du wieder auf den Beinen'] : ['du siehst müde aus, ist alles in Ordnung', 'gönnst du dir auch mal eine Pause', 'du wirkst geschafft, war es viel heute']), '?')];
    case 'tier': return [satz(K.w('fr-t', [`was macht ${f.name}`, `wie geht es ${f.name}`, `hält ${f.name} dich auf Trab`]), '?')];
    case 'ziel': { const t = zielDu(goalText({ kind: f.kind, target: f.target, value: K.li.goal?.value })); return [satz(K.w('fr-z', [t.startsWith('dich ') ? `willst du dich immer noch ${t.slice(5)}` : `willst du immer noch ${t}`, 'wie weit bist du eigentlich mit deinem Vorhaben', 'und, klappt es mit deinem Vorhaben']), '?')]; }
    case 'dorffrage': { const ob = obSatz(f.frage); return [satz(K.w('fr-df', [`was meinst du: ${f.frage.replace(/\?$/, '')}`, ob ? `wie stehst du eigentlich zu der Frage, ${ob}` : `was hältst du von „${f.label}“`, `bist du bei „${f.label}“ dafür oder dagegen`]), '?')];
    }
    case 'befinden': case 'stimmung': return [satz(K.w('fr-bf', ['wie geht es dir', 'wie geht es dir heute', 'alles gut bei dir', 'und, wie läuft es so', 'was gibt es Neues bei dir', 'was macht das Leben']), '?')];
    case 'ort': return [satz(K.w('fr-o', [`bist du oft hier ${f.where}`, `trifft man dich öfter ${f.where === 'zu Hause' ? 'hier' : f.where}`, `kommst du gern ${f.where === 'am Marktplatz' ? 'auf den Marktplatz' : 'hierher'}`]), '?')];
    case 'familie': return [satz(K.w('fr-f', [`wie geht es ${f.name}`, `was macht ${f.name}`]), '?')];
    case 'meinung': return [satz(K.w('fr-mn', [`wie findest du eigentlich ${f.about}`, `was hältst du von ${f.about}`, `kommst du gut mit ${f.about} aus`]), '?')];
    default: return null;
  }
}

// ---------- loben ----------
export function lob(f, K) {
  switch (f.art) {
    case 'hobby': {
      const h = HOBBY[f.id]; if (!h) return null;
      return [satz(K.w(`lb-hb${f.stufe >= 3 ? 1 : 0}`, f.stufe >= 3 ? [`${IM(h)} kann dir keiner das Wasser reichen`, `${BEI(h)} bist du richtig gut`, `${IM(h)} bist du ja inzwischen ein Profi`] : [`${BEI(h)} bist du ${K.pt('schon')} richtig gut geworden`, `man merkt, dass du viel übst`, `${BEI(h)} machst du dich ${K.P.gut === 'gut' ? 'gut' : 'prima'}`]).replace(/\s+/g, ' '), '!')];
    }
    case 'beruf': return [satz(K.w('lb-br', [`als ${f.titel} machst du das ${K.P.gut === 'in Ordnung' ? 'gut' : 'prima'}`, 'dass du aufgestiegen bist, freut mich', 'die Arbeit liegt dir, das sieht man']))];
    case 'episode': {
      const z = K.wann(f.t), k = f.kind;
      const T = {
        pflege: ['dass du dich um mich gekümmert hast, vergesse ich dir nicht', 'ohne deine Pflege wäre ich nicht so schnell gesund geworden'],
        geschenk: [`das Geschenk von dir war ${K.P.gut}`, 'über dein Geschenk habe ich mich sehr gefreut'],
        hilfe: [`danke noch mal für deine Hilfe ${z}`, 'deine Hilfe war Gold wert'],
        fest: [`dein Fest ${z} war ${K.P.gut}`, `das Fest ${z} war wirklich gelungen`],
        treffen: [`unser Treffen ${z} war schön`, `die Zeit mit dir ${z} hat mir gutgetan`],
        zusage: [`schön, dass du ${z} gekommen bist`, 'auf dich ist Verlass'],
      }[k] ?? [`was du ${z} getan hast, war ${K.P.gut === 'in Ordnung' ? 'nett' : 'lieb'} von dir`, `was du ${z} getan hast, habe ich nicht vergessen`];
      return [satz(K.w(`lb-ep-${k}`, T))];
    }
    case 'beziehung': { // das Lob aus dem, was beide verbindet: ein schönes Erlebnis, Vertrauen
      const ep = K.sp.mem.episodes.filter((e) => e.who.includes(K.li.name) && e.feeling > 5 && e.kind !== 'tagesnotiz' && K.state.t - e.t < 30 * 1440).sort((a, b) => b.t - a.t)[0], tr = K.sp.rel?.[K.li.name]?.trust ?? 0;
      const T = [...(ep ? [`die Zeit mit dir ${K.wann(ep.t)} hat mir gutgetan`, `mit dir war es ${K.wann(ep.t)} richtig angenehm`] : []), ...(tr >= 40 ? ['auf dich kann ich mich verlassen', 'dir kann ich vertrauen'] : [])];
      if (T.length) return [satz(K.w('lb-bz', T), K.P.waerme > 0.6 ? '!' : '.')];
      return [satz(K.w('lb-allg', ['mit dir redet es sich gut', 'du bist ein feiner Mensch', 'schön, dass es dich gibt', 'du hast immer ein offenes Ohr', 'mit dir kann man Pferde stehlen', 'du tust mir gut']), K.P.waerme > 0.6 ? '!' : '.')];
    }
    default: return [satz(K.w('lb-allg', ['mit dir redet es sich gut', 'du bist ein feiner Mensch', 'schön, dass es dich gibt', 'du hast immer ein offenes Ohr', 'mit dir kann man Pferde stehlen', 'du tust mir gut']), K.P.waerme > 0.6 ? '!' : '.')];
  }
}

// ---------- sticheln ----------
export function stichel(f, K) {
  switch (f.art) {
    case 'hobby': { const h = HOBBY[f.id]; return h && [satz(K.w('sp-hb', [`${BEI(h)} wird das wohl nichts mehr, oder`, `und, das mit dem ${h.nomen} klappt immer noch nicht so recht, oder`, `${IM(h)} bist du wohl kein Naturtalent`]), '?')]; }
    case 'zielDone': return [satz(`${gross(zielDu(f.text))}? ${K.w('sp-z', ['Daraus ist wohl nichts geworden', 'Das hat ja prima geklappt', 'Na, das war wohl nichts'])}`)];
    case 'beruf': return [satz(K.w('sp-br', [`immer noch ${f.titel}`, `als ${f.titel} wirst du wohl alt`]), '?')];
    case 'gesund': return [satz(K.w('sp-g', ['du siehst aus wie drei Tage Regenwetter', 'na, schon wieder schlappgemacht']))];
    default: return [satz(K.w('sp-allg', ['ach, du schon wieder', 'na, wieder nichts geschafft heute', 'was für ein Auftritt', 'du siehst aber mitgenommen aus', 'na, auch schon wach', 'dich hat man ja lange nicht vermisst']))];
  }
}

// ---------- bereuen ----------
export function reue(f, K) {
  const z = f.t != null ? K.wann(f.t) : 'neulich';
  switch (f.art) {
    case 'spott': return [satz(K.w('re-sp', [`ich hätte mich ${z} nicht über dich lustig machen sollen`, `das ${z}, als ich dich verspottet habe, tut mir leid`, `mein Spott ${z} war nicht in Ordnung`]))];
    case 'schuldig': return [satz(K.w('re-sd', ['ich will das wiedergutmachen, ehrlich', 'ich weiß, ich stehe noch in deiner Schuld', 'das bringe ich wieder in Ordnung']))];
    case 'episode': return [satz(K.w('re-ep', [`was ich ${z} gemacht habe, war nicht in Ordnung`, `wegen ${z}: Es tut mir leid`, `ich denke noch an ${z}, das war nicht schön`]))];
    default: return [satz(K.w('re-allg', ['ich war zu hart zu dir', 'lass uns das vergessen', 'es tut mir leid, wenn ich dich verletzt habe', 'entschuldige, das war nicht so gemeint', 'können wir das vergessen']))];
  }
}
