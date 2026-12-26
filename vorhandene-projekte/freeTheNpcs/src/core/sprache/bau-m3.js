// Satzbau für Menschlicher Teil 3: Groll, Wiedersehen, Prägung, Krise, Beistand, Rolle je nach Gegenüber, dazu die Reaktionen darauf.
// m3Teile liefert je Äußerung Listen von Fassungen (eine je Satz); der Sprachkern wählt über K.w, der alte Baustein (einfach) über einen festen Hash.
// Keine Zufallszahlen, keine Pronomen für Bewohner (er, sie, ihn, ihr) und keine Namen des Sprechers.
import { satz } from './grammatik.js';
import { peekRelation } from '../relations.js';
import { m3bTeile, m3bReaktion } from './bau-m3b.js';

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const PHASE = {
  schock: ['Ich kann es noch gar nicht fassen.', 'Ich stehe noch völlig neben mir.', 'Ich weiß gerade nicht, wo mir der Kopf steht.'],
  rueckzug: ['Ich möchte gerade lieber meine Ruhe haben.', 'Mir ist im Moment nach Alleinsein zumute.', 'Ich ziehe mich gerade ein wenig zurück.'],
  rueckkehr: ['Es wird langsam besser.', 'Langsam finde ich wieder zurück.', 'Ich komme allmählich wieder auf die Beine.'],
};
const KRISE = {
  tod: (f) => [f.who ? `${f.who} fehlt mir sehr.` : 'Der Verlust nimmt mich sehr mit.', 'Ich trauere um einen nahen Menschen.'],
  trennung: () => ['Die Trennung nimmt mich sehr mit.', 'Die Trennung hat mich hart getroffen.'],
  jobverlust: () => ['Ohne Arbeit komme ich nicht zur Ruhe.', 'Die Sorge um die Arbeit lässt mich nicht los.'],
  krankheit: () => ['Die Krankheit hat mich sehr mitgenommen.', 'Ich muss mich von der Krankheit erst erholen.'],
};
const BEISTAND = {
  tod: (f) => [f.who ? `Ich weiß, wie sehr dir ${f.who} fehlt.` : 'Ich weiß, wie schwer der Verlust für dich ist.', 'Ich weiß, wie nahe dir der Verlust geht.'],
  trennung: () => ['Ich weiß, wie weh die Trennung tut.', 'Die Trennung geht dir bestimmt sehr nahe.'],
  jobverlust: () => ['Ich weiß, dass dich die Sorge um die Arbeit quält.', 'Das mit der Arbeit macht dir bestimmt zu schaffen.'],
  krankheit: () => ['Ich weiß, dass dich die Krankheit mitgenommen hat.', 'Die Krankheit hat dich bestimmt geschwächt.'],
};
const PRAEG_Z = ['Das merke ich bis heute.', 'Das hat mich bis heute geprägt.', 'Das begleitet mich bis heute.'];
const BED = {
  hunger: ['Hast du heute schon etwas Ordentliches gegessen?', 'Du hast bestimmt Hunger, oder?'], energy: ['Du siehst müde aus. Geh nachher früh ins Bett.', 'Schlaf dich heute gut aus, ja?'],
  fun: ['Hast du heute schon etwas gespielt?', 'Du siehst aus, als wäre dir langweilig.'], social: ['Hast du heute schon mit anderen gespielt?', 'Du bist so allein. Such dir jemanden zum Spielen.'],
};
const FREUND = {
  trauer: ['Mir ist in letzter Zeit oft schwer ums Herz.'], freude: ['Mir geht es gerade richtig gut.'], aerger: ['Mich ärgert gerade einiges.'], einsamkeit: ['Ich fühle mich manchmal ziemlich allein.'],
  angst: ['Ich mache mir in letzter Zeit viele Sorgen.'], stolz: ['Ich bin gerade ziemlich stolz auf mich.'], dankbarkeit: ['Ich bin gerade sehr dankbar für vieles.'], eifersucht: ['Ich muss mir etwas von der Seele reden.'],
};

// Listen von Fassungen: je Eintrag ein Satz (oder null, wenn zu dem Fakt nichts passt)
export function m3Teile(f) {
  switch (f.art) {
    case 'groll': return [
      f.hart ? ['Es sitzt tief bei mir.', 'Ich kann das nicht einfach vergessen.'] : ['Ich muss etwas loswerden.', 'Es lässt mir keine Ruhe.', 'Ich muss mit dir reden.'],
      f.hart ? [`Ich trage dir ${f.grund} immer noch nach.`, `${cap(f.grund)} habe ich dir noch lange nicht verziehen.`] : [`Ich trage dir ${f.grund} noch nach.`, `${cap(f.grund)} habe ich dir noch nicht verziehen.`],
      f.hart ? ['Das wird nicht so schnell besser.', 'Dafür brauche ich sehr lange.'] : ['Ich möchte, dass das aus der Welt ist.', 'Lass uns das klären.', 'Ich will nicht, dass es zwischen uns steht.']];
    case 'vermisst': return [
      f.vermisst ? [`Dich habe ich ${f.tage} Tage nicht gesehen.`, `Seit ${f.tage} Tagen habe ich dich nicht gesehen.`, `${f.tage} Tage ohne dich waren lang.`] : [`Dich habe ich ja ${f.tage} Tage nicht gesehen!`, 'Lange nicht gesehen!', 'Schön, dass wir uns mal wiedersehen.'],
      f.vermisst ? ['Du hast mir gefehlt.', 'Ich habe dich vermisst.', 'Ich habe oft an dich gedacht.'] : ['Wie ist es dir ergangen?', 'Was gibt es bei dir Neues?'],
      f.news ? ['Bei mir war inzwischen einiges los.', 'Bei mir ist in der Zwischenzeit etwas passiert.'] : null, f.news ? [f.news] : null];
    case 'praegung': return [[f.ich], PRAEG_Z];
    case 'krise': return [(KRISE[f.k] ?? KRISE.tod)(f), PHASE[f.phase] ?? PHASE.schock];
    case 'beistand': return [['Mir ist aufgefallen, dass es dir nicht gut geht.', 'Ich habe gemerkt, wie schwer die Zeit für dich ist.', 'Ich sehe, dass dich etwas bedrückt.'], (BEISTAND[f.k] ?? BEISTAND.tod)(f),
      ['Ich bin für dich da.', 'Wenn du reden willst, höre ich zu.', 'Du bist nicht allein damit.']];
    case 'rolle': return ROLLE[f.r]?.(f) ?? null;
    default: return m3bTeile(f);
  }
}
const ROLLE = {
  kind: (f) => [f.bed ? BED[f.bed] : ['Pass gut auf dich auf, ja?', 'Du machst das gut.'], ['Du kannst jederzeit zu mir kommen.', 'Bei mir bist du gut aufgehoben.']],
  amt: () => [['Ich hätte ein Anliegen für das Dorf.', 'Ich möchte nicht lange stören.'], ['Ich hoffe, ich komme nicht ungelegen.', 'Hast du einen Moment Zeit?']],
  freund: (f) => [['Dir kann ich es ja sagen.', 'Dir vertraue ich.', 'Bei dir kann ich offen reden.'], f.gefuehl ? FREUND[f.gefuehl] : ['Bei dir kann ich so sein, wie ich bin.']],
  fremder: (f) => ((f.fam ?? 0) >= 6 ? [['Eigentlich sollten wir öfter mal reden.', 'Wir hatten noch nicht viel miteinander zu tun.'], ['Was machst du so, wenn du nicht arbeitest?', 'Was treibt dich eigentlich so um?']] // man kennt sich vom Sehen: keine Fragen wie unter Fremden
    : [['Wir kennen uns noch kaum.', 'Wir haben noch nicht viel miteinander gesprochen.'], ['Was machst du hier so?', 'Wohnst du schon lange hier?', 'Woher kommst du eigentlich?']]),
  rivale: (f) => [['Na, wieder obenauf?', 'Du schon wieder.', 'Wie schön, dass wir uns begegnen.'], f.groll ? ['Ich vergesse nicht, was zwischen uns war.'] : ['Wir beide werden wohl keine Freunde mehr.', 'Du und ich, das bleibt schwierig.']],
  partner: () => [['Schön, dass wir uns sehen.'], ['Ich bin froh, dass es uns gibt.']],
};

// Kern für den Sprachkern (K.w wählt eine Fassung je Satz)
export function m3Kern(msg, K) {
  const f = msg.fakten?.[0]; if (!f) return null;
  const teile = m3Teile(f); if (!teile) return null;
  const out = teile.map((v, i) => (v ? K.w(`m3-${f.art}-${f.r ?? f.k ?? f.p ?? ''}-${i}`, v) : null)).filter(Boolean);
  return out.length ? out.map((s) => (/[.!?…:]$/.test(s) ? s : satz(s))) : null;
}
// Alter Baustein (einfach und Rückfall): feste Auswahl über einen Hash
// „einfach“ bleibt bei knappen festen Sätzen: ohne eingebettete Liedtexte, Hobbys oder Rückblicke (die gibt es nur in „reich“)
const ALT_B = { lied: ['Ich habe ein Lied geschrieben. Soll ich es dir vorsingen?', 'Mir ist ein Lied eingefallen, magst du es hören?'], rueckblick: ['Wenn ich so zurückschaue, hat sich vieles verändert.', 'Es hat sich in letzter Zeit einiges getan bei mir.'], neugier: ['Was machst du eigentlich gern?', 'Und, was gibt es Neues bei dir?'] };
export function m3Alt(f, li, h) {
  if (ALT_B[f.art]) return ALT_B[f.art][Math.abs(h) % ALT_B[f.art].length];
  const teile = m3Teile(f); if (!teile) return null;
  return teile.filter(Boolean).map((v, i) => v[Math.abs(h + i * 7) % v.length]).join(' ');
}

const RE_ROLLE = { kind: ['Ja, mache ich.', 'Ist gut.'], amt: ['Ich sehe, was sich machen lässt.', 'Sag ruhig, worum es geht.'], freund: ['Danke, dass du mir das sagst.', 'Du kannst mir immer alles sagen.'], fremder: ['Ich wohne schon eine Weile hier.', 'Wir können das ja ändern.'], rivale: ['Spar dir das.', 'Wie du meinst.'], partner: ['Ich auch.'] };
const R = (art, s) => (s ? { art, s: [s] } : null);
// Reaktion des Zuhörers (Sprachkern); undefined, wenn das Thema nicht von hier ist
export function m3Reaktion(prev, K) {
  const f = prev?.fakten?.[0], sp = K.sp, li = K.li;
  if (!f) return undefined;
  const aff = peekRelation(sp.rel ?? {}, li.name).affection, w = (slot, l) => K.w(slot, l, K.g?.reakt ?? null);
  switch (f.art) {
    case 'groll': return sp.m3?.groll?.[li.name] ? R('einsehen', w('re-m3-gr-w', ['Mir ging es mit dir genauso.', 'Dann sind wir wohl beide verstimmt.'])) : aff >= 10 ? R('einsehen', w('re-m3-gr-j', ['Das tut mir leid, so war es nicht gemeint.', 'Das wollte ich nicht, ehrlich.', 'Dass es dich so beschäftigt, wusste ich nicht.'])) : R('abwehren', w('re-m3-gr-n', ['Das sehe ich anders.', 'Darüber kann man streiten.', 'Das ist lange her.']));
    case 'vermisst': return f.vermisst ? (aff >= 30 ? R('erwidern', w('re-m3-vm-j', ['Mir ging es genauso.', 'Ich habe dich auch vermisst.', 'Schön, dass wir uns wiedersehen.'])) : R('freuen', w('re-m3-vm-n', ['Das ist nett von dir.', 'Es freut mich, das zu hören.']))) : R('freuen', w('re-m3-vm-0', ['Ja, es ist wirklich lange her.', 'Stimmt, wir haben uns lange nicht gesehen.']));
    case 'krise': return R('beistehen', w('re-m3-kr', ['Das tut mir leid.', 'Ich bin für dich da.', 'Du kannst jederzeit mit mir reden.']));
    case 'beistand': return R('danken', w(`re-m3-bs-${f.phase}`, f.phase === 'rueckkehr' ? ['Danke, es geht schon besser.'] : ['Danke, das tut gut.', 'Lieb, dass du fragst.', 'Danke, dass du da bist.']));
    case 'praegung': return R('verstehen', w('re-m3-pr', ['Das kann ich gut verstehen.', 'Das erklärt einiges.', 'Davon hast du noch nie erzählt.']));
    case 'rolle': { const L = RE_ROLLE[f.r]; return L ? R('antwort', w(`re-m3-ro-${f.r}`, L)) : undefined; }
    default: return m3bReaktion(prev, K);
  }
}
