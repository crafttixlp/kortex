// Ich und du in übernommenem Text: Kommt der Sprecher oder der Zuhörer in einem Spruch, Witz, Traum oder einer Erinnerung
// mit Namen vor, wird daraus „ich/mich/mir“ bzw. „du/dich/dir“, mit passendem Fall und angepasstem Verb.
// Geht das nicht sicher (Genitiv, Aufzählung, unklare Stellung), gibt personalisiere() null zurück.
import { VERBEN, VOLL } from './lexikon-verben.js';
import { praesens } from './grammatik.js';

const DAT = ['mit', 'bei', 'von', 'zu', 'nach', 'aus', 'seit', 'gegenüber', 'Erstes', 'Letztes'];
const AKK = ['für', 'über', 'ohne', 'gegen', 'durch', 'um', 'auf', 'an'];
const NOM_VOR = ['sogar', 'auch', 'nur', 'außer'];
const NEBEN = ['das', 'der', 'die', 'den', 'dem', 'wenn', 'weil', 'dass', 'ob', 'wie', 'als', 'wo', 'was'], PRON = ['mir', 'dir', 'mich', 'dich', 'uns', 'es'];
const ARTIKEL = ['ein', 'eine', 'einen', 'einem', 'einer', 'den', 'die', 'das', 'dem', 'der', 'mein', 'meine', 'meinen', 'etwas', 'was'];
const FORM = { ich: { nom: 'ich', akk: 'mich', dat: 'mir' }, du: { nom: 'du', akk: 'dich', dat: 'dir' } };

// 3. Person Singular → [ich, du]
const VERB3 = new Map();
for (const inf of Object.keys(VERBEN)) VERB3.set(praesens(inf, 2), [praesens(inf, 0), praesens(inf, 1)]);
for (const [b, f] of Object.entries(VOLL)) VERB3.set(f[2], [f[0], f[1]]);
const STARK = { war: 'warst', ging: 'gingst', kam: 'kamst', lief: 'liefst', rief: 'riefst', sah: 'sahst', saß: 'saßt', stand: 'standst', trug: 'trugst', sang: 'sangst', flog: 'flogst', gab: 'gabst', nahm: 'nahmst', fand: 'fandst', stritt: 'strittest', schlief: 'schliefst', aß: 'aßt', traf: 'trafst', half: 'halfst', sprach: 'sprachst', las: 'last', blieb: 'bliebst', schrieb: 'schriebst', tat: 'tatest', wusste: 'wusstest' };
const KEIN_VERB = new Set(['nicht', 'mit', 'und', 'oder', 'aber', 'dort', 'jetzt', 'heute', 'gut', 'acht', 'nacht', 'Nacht', 'oft', 'selbst', 'sonst', 'erst', 'meist', 'fast', 'bis', 'als', 'wie', 'im', 'am', 'beim', 'Brot', 'Welt', 'Zeit', 'Arbeit']);
// Konjugiert eine Form der 3. Person für ich (0) oder du (1); null, wenn das Wort kein Verb zu sein scheint
function konj(wort, p) {
  const gross = /^[A-ZÄÖÜ]/.test(wort), w = gross ? wort[0].toLowerCase() + wort.slice(1) : wort, auf = (x) => (gross ? x[0].toUpperCase() + x.slice(1) : x);
  if (KEIN_VERB.has(w) || KEIN_VERB.has(wort)) return null;
  if (VERB3.has(w)) return auf(VERB3.get(w)[p]);
  if (STARK[w]) return auf(p ? STARK[w] : w);
  if (/^[a-zäöüß]+te$/.test(w)) return auf(p ? `${w}st` : w); // schenkte, wollte
  if (/^[a-zäöüß]{3,}t$/.test(w)) { // regelmäßiges Präsens: summt, fragt, arbeitet
    const st = /[dt]et$/.test(w) ? w.slice(0, -2) : w.slice(0, -1);
    return auf(p ? (/[dt]$/.test(st) ? `${st}est` : /[sßzx]$/.test(st) ? `${st}t` : `${st}st`) : `${st}e`);
  }
  return null;
}

const BUCH = 'A-Za-zÄÖÜäöüß';
// Ersetzt den Namen einer Person durch das Pronomen p ('ich' oder 'du'); null, wenn eine Stelle unklar bleibt
function ersetze(text, name, p) {
  if (new RegExp(`(^|[^${BUCH}])${name}s([^${BUCH}]|$)`).test(text)) return null; // Genitiv
  const re = new RegExp(`(^|[^${BUCH}])(${name})(?![${BUCH}])`, 'g');
  let out = '', last = 0, m, fehler = false;
  while ((m = re.exec(text))) {
    const pos = m.index + m[1].length, vor = text.slice(0, pos), nach = text.slice(pos + name.length);
    const vw = /([A-Za-zÄÖÜäöüß]+)\s+$/.exec(vor), nw = /^\s+([A-Za-zÄÖÜäöüß]+)/.exec(nach);
    const anfang = /(^|[.!?„:]\s*)$/.test(vor), satzbeginn = anfang || /,\s*$/.test(vor);
    const gr = (x) => (anfang ? x[0].toUpperCase() + x.slice(1) : x);
    let neu = null, start = pos, ende = pos + name.length;
    const v0 = vw?.[1].toLowerCase(), pi = p === 'ich' ? 0 : 1;
    const vor2 = vw && /([A-Za-zÄÖÜäöüß]+)\s+$/.exec(vor.slice(0, vor.length - vw[0].length));
    if (vw && (DAT.includes(vw[1]) || DAT.includes(v0))) neu = FORM[p].dat;
    else if (vw && AKK.includes(v0)) neu = FORM[p].akk;
    else if (vw && NOM_VOR.includes(v0)) neu = FORM[p].nom;
    else if (vw && NEBEN.includes(v0) && nw && konj(nw[1], pi)) { neu = `${FORM[p].nom} ${konj(nw[1], pi)}`; ende = pos + name.length + nw[0].length; } // …, das Jonas erzählt
    else if (satzbeginn && nw && konj(nw[1], pi)) { neu = `${gr(FORM[p].nom)} ${konj(nw[1], pi)}`; ende = pos + name.length + nw[0].length; }
    else if (vw && konj(vw[1], 0)) { neu = `${konj(vw[1], pi)} ${FORM[p].nom}`; start = pos - vw[0].length; } // Fragt Jonas → Frage ich; summt Jonas → summe ich
    else if (vw && PRON.includes(v0) && !(p === 'du' ? ['dir', 'dich'] : ['mir', 'mich']).includes(v0) && vor2 && konj(vor2[1], 0)) { neu = `${konj(vor2[1], pi)} ${FORM[p].nom} ${vw[1]}`; start = pos - vw[0].length - vor2[0].length; } // schenkte mir Otto → schenktest du mir
    // nach einem Verb: Name vor Artikel ist Dativ („habe Jonas eine Brezel geschenkt“), vor Partizip Akkusativ („habe Jonas getroffen“)
    else if (vw && /^[a-zäöüß]+$/.test(vw[1]) && nw && ARTIKEL.includes(nw[1])) neu = FORM[p].dat;
    else if (vw && /^[a-zäöüß]+$/.test(vw[1]) && nw && /^ge[a-zäöüß]{2,}(t|en)$/.test(nw[1])) neu = FORM[p].akk;
    if (!neu) { fehler = true; break; }
    out += text.slice(last, start) + neu; last = ende;
  }
  if (fehler) return null;
  return out + text.slice(last);
}

const kommtVor = (text, name) => !!name && new RegExp(`(^|[^${BUCH}])${name}s?([^${BUCH}]|$)`).test(text); // auch im Genitiv („Ottos“), dann null
// Übernommenen Text aus Sicht von Sprecher (ich) und Zuhörer (du) umschreiben
// Aufzählung „Otto, Selin und Mara waren da“ mit Sprecher oder Zuhörer darin: „du warst da, und Otto und Mara auch“
const WER = '(?:[A-ZÄÖÜ][a-zäöüß]+|jemand)';
function liste(text, name, p) {
  return text.replace(new RegExp(`((?:${WER}, )*${WER} und ${WER}) waren da`, 'g'), (m, l, pos) => {
    const teile = l.split(/, | und /);
    if (!teile.includes(name)) return m;
    const rest = teile.filter((x) => x !== name), r = rest.length > 1 ? `${rest.slice(0, -1).join(', ')} und ${rest.at(-1)}` : rest[0];
    const gr = /(^|[.!?:]\s*)$/.test(text.slice(0, pos)), w = p === 'ich' ? 'ich war' : 'du warst';
    return `${gr ? w[0].toUpperCase() + w.slice(1) : w} da, und ${r} auch`;
  });
}
export function personalisiere(text, sp, li) {
  let t = text;
  if (sp?.name) t = liste(t, sp.name, 'ich');
  if (li?.name && li.name !== 'Du') t = liste(t, li.name, 'du');
  if (sp?.name && kommtVor(t, sp.name)) t = ersetze(t, sp.name, 'ich');
  if (t && li?.name && li.name !== 'Du' && kommtVor(t, li.name)) t = ersetze(t, li.name, 'du');
  return t;
}
export const nennt = (text, sp, li) => kommtVor(text, sp?.name) || (li?.name !== 'Du' && kommtVor(text, li?.name));
