// Sprecherprofil: wie jemand redet. Fest aus Charakter, Alter, Beruf und Selbstbild abgeleitet (ohne Zufallsstrom),
// je Äußerung gefärbt von Laune, Gefühl, Beziehung, Tagesform, Rausch und Verlegenheit.
import { h32, wahl } from './zufall.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const hat = (n, w) => `${n.trait ?? ''}`.includes(w);
export const altersstufe = (n) => { const a = n.age ?? 30; return a < 14 ? 'kind' : a < 18 ? 'jugend' : a >= 68 ? 'alt' : 'erwachsen'; };

// Füllwörter nach Temperament (am Satzanfang, gefolgt von Komma)
const FUELLER = {
  warm: ['ach', 'weißt du', 'na', 'also'], knapp: ['tja', 'hm', 'na ja', 'also gut'], neugierig: ['sag mal', 'stell dir vor', 'oh', 'hey'],
  bedacht: ['nun', 'tja', 'also', 'ach ja'], kind: ['guck mal', 'hey', 'du'], jugend: ['echt', 'boah', 'hey'], genuss: ['ach', 'mensch', 'na'],
};
const SIGNATUR = ['nun gut', 'ehrlich gesagt', 'weißt du was', 'sagen wir so', 'wie gesagt', 'ich sag mal', 'mal ehrlich', 'nun ja', 'pass auf', 'schau mal', 'kurz gesagt', 'na hör mal', 'also wirklich', 'offen gesagt', 'hör zu', 'na schön', 'sieh mal', 'du, hör mal'];
// Verstärker und Lieblingswörter für "gut"
const VERSTAERKER = { warm: ['richtig', 'wirklich', 'so'], knapp: ['ziemlich', 'recht'], neugierig: ['total', 'echt', 'richtig'], bedacht: ['recht', 'sehr', 'durchaus'], kind: ['voll', 'total'], jugend: ['voll', 'echt'], genuss: ['herrlich', 'richtig', 'so'] };
const GUT = { warm: ['schön', 'prima', 'wunderbar'], knapp: ['gut', 'in Ordnung', 'ganz gut'], neugierig: ['toll', 'klasse', 'spannend'], bedacht: ['gut', 'erfreulich', 'schön'], kind: ['toll', 'super', 'cool'], jugend: ['cool', 'super', 'stark'], genuss: ['herrlich', 'fein', 'schön'] };
// Redensarten: nach Selbstbild, Temperament und Beruf
const MAROTTEN = {
  fleissig: ['Von nichts kommt nichts.', 'Erst die Arbeit, dann das Vergnügen.'], verlass: ['Auf mich ist Verlass.', 'Versprochen ist versprochen.'],
  gesellig: ['Je mehr, desto lustiger.', 'Zusammen ist man weniger allein.'], einzelgaenger: ['Ich brauch meine Ruhe.', 'Leben und leben lassen.'],
  geniesser: ['Man gönnt sich ja sonst nichts.', 'Das Leben ist zu kurz für schlechtes Brot.'], gutmuetig: ['Schwamm drüber.', 'Wird schon wieder.'],
  standhaft: ['Mit mir nicht.', 'Da bin ich eigen.'], hilfsbereit: ['Wofür hat man Nachbarn?', 'Kein Ding.'], neugierig: ['Erzähl schon!', 'Das will ich genau wissen.'],
  gemocht: ['Wir verstehen uns, oder?', 'Was wär ich ohne euch?'], gelassen: ['Nur keine Hektik.', 'Kommt Zeit, kommt Rat.'], locker: ['Nicht so eng sehen.', 'Läuft schon.'],
  eigenes: ['Erst mal ich, dann die anderen.', 'Jeder ist sich selbst der Nächste.'], zurueckhaltend: ['Ich sag ja nichts.', 'Na ja, wie man es nimmt.'], allein: ['Mir doch egal.', 'Sollen die doch reden.'],
  knapp: ['Ist halt so.', 'Muss ja.'], warm: ['Kopf hoch.', 'Das wird schon.'], kind: ['Das ist voll gemein.', 'Ich will auch!'], alt: ['Früher war mehr Ruhe.', 'Zu meiner Zeit gab es so was nicht.'],
  baeckerei: ['Gut Ding will Weile haben.', 'Ohne Mehl kein Brot.'], buero: ['Ordnung ist das halbe Leben.', 'Eins nach dem anderen.'], garten: ['Was man sät, das erntet man.', 'Gut gegossen ist halb gewachsen.'],
};
// Regionale Farbe, leicht und beständig
const REGION = {
  nord: { hallo: 'Moin', frage: 'ne', nein: 'nö', tschuess: 'Tschüss' }, sued: { hallo: 'Servus', frage: 'gell', nein: 'nein', tschuess: 'Servus' },
  mitte: { hallo: 'Hallo', frage: 'oder', nein: 'nein', tschuess: 'Tschüss' },
};

// Feste Eigenheiten: berechnet aus dem Bewohner, ohne Zufall
// Lieblingswort je Dorf eindeutig: vergeben bei der ersten Benutzung (nicht nach Ankunft), bei Gleichstand das nächste freie (state.sprache.sig)
function signatur(n, state, g) {
  const S = state?.sprache; if (!S) return wahl(g, SIGNATUR, 'sig');
  const sig = (S.sig ??= {});
  if (sig[n.name] == null) {
    const lebend = new Set((state.npcs ?? []).map((x) => x.name)), belegt = new Set(Object.entries(sig).filter(([k]) => lebend.has(k)).map(([, v]) => v));
    let i = SIGNATUR.indexOf(wahl(g, SIGNATUR, 'sig'));
    for (let k = 0; k < SIGNATUR.length && belegt.has(i); k++) i = (i + 1) % SIGNATUR.length;
    sig[n.name] = i;
  }
  return SIGNATUR[sig[n.name]];
}
export function profil(n, state = null) {
  if (!n || !n.name || n.name === 'Du') return SPIELER;
  const alter = altersstufe(n), soc = (n.w?.social ?? 1) - 1, work = (n.w?.work ?? 1) - 1;
  let temp = 'warm';
  if (hat(n, 'grantig') || hat(n, 'Einzelgänger')) temp = 'knapp';
  else if (hat(n, 'neugierig') || hat(n, 'verspielt')) temp = 'neugierig';
  else if (hat(n, 'bedächtig') || hat(n, 'nachtragend') || hat(n, 'ruhig') || hat(n, 'fleißig')) temp = 'bedacht';
  else if (hat(n, 'verfressen') || hat(n, 'genussvoll') || hat(n, 'faul')) temp = 'genuss';
  const tk = alter === 'kind' ? 'kind' : alter === 'jugend' ? 'jugend' : temp;
  const g = h32(n.name, 'profil');
  const redselig = clamp(0.5 + soc * 0.45 + (hat(n, 'redet gern') ? 0.25 : 0) + (temp === 'knapp' ? -0.25 : 0) + (alter === 'kind' ? -0.2 : 0) + (alter === 'alt' ? 0.1 : 0), 0.05, 1);
  const direkt = clamp(0.45 + ((n.grudge ?? 1) - 1) * 0.5 + (temp === 'knapp' ? 0.35 : 0) - ((n.forgive ?? 1) - 1) * 0.2 + (alter === 'kind' ? 0.3 : 0), 0, 1);
  const waerme = clamp(0.5 + ((n.forgive ?? 1) - 1) * 0.35 + (hat(n, 'gesellig') ? 0.2 : 0) + (temp === 'knapp' ? -0.35 : 0) + soc * 0.1, 0, 1);
  const humor = clamp(0.3 + (hat(n, 'verspielt') ? 0.45 : 0) + (hat(n, 'gesellig') ? 0.2 : 0) + (temp === 'genuss' ? 0.15 : 0) + ((g >> 3) % 10) / 50, 0, 1);
  const foermlich = clamp(0.25 + (alter === 'alt' ? 0.4 : 0) + (temp === 'bedacht' ? 0.2 : 0) + work * 0.1 - (alter === 'kind' || alter === 'jugend' ? 0.25 : 0), 0, 1);
  const fragelust = clamp(0.3 + (n.curious ? 0.45 : 0) + soc * 0.15 + (alter === 'kind' ? 0.2 : 0), 0, 1);
  const uebertreibt = clamp((temp === 'neugierig' ? 0.5 : 0) + (temp === 'genuss' ? 0.3 : 0) + (temp === 'knapp' ? -0.6 : 0) + (temp === 'bedacht' ? -0.3 : 0) + (alter === 'kind' ? 0.4 : 0), -1, 1);
  const region = ['nord', 'sued', 'mitte', 'mitte'][g % 4];
  // Redensarten: aus dem stärksten Satz des Selbstbilds, dem Temperament und dem Beruf
  const selbst = [...(n.selbst?.saetze ?? [])].sort((a, b) => b.staerke - a.staerke)[0]?.key;
  const pools = [MAROTTEN[selbst], MAROTTEN[tk], MAROTTEN[alter === 'alt' ? 'alt' : n.beruf?.art ?? 'buero']].filter(Boolean);
  const marotten = [...new Set(pools.map((p, i) => wahl(g, p, 'm', i)))].slice(0, 3);
  // eigenes Lieblingswort: macht den Sprecher wiedererkennbar (aus dem Namen, ohne Zufall)
  const fp = FUELLER[tk], fueller = [signatur(n, state, g), wahl(g, fp, 'f1'), wahl(g, fp.filter((x) => x !== wahl(g, fp, 'f1')), 'f2')];
  return {
    name: n.name, alter, temp: tk, redselig, direkt, waerme, humor, foermlich, fragelust, uebertreibt, region, R: REGION[region],
    fueller, verstaerker: wahl(g, VERSTAERKER[tk], 'v'), gut: wahl(g, GUT[tk], 'g'), gutAlle: GUT[tk], marotten,
    anrede: clamp(0.25 + waerme * 0.35 + (temp === 'knapp' ? -0.15 : 0), 0.1, 0.7), // wie oft der Name des Gegenübers fällt
    laenge: redselig > 0.7 ? 3 : redselig > 0.4 ? 2 : 1,
  };
}
const SPIELER = { name: 'Du', alter: 'erwachsen', temp: 'warm', redselig: 0.5, direkt: 0.5, waerme: 0.6, humor: 0.4, foermlich: 0.3, fragelust: 0.4, uebertreibt: 0, region: 'mitte', R: REGION.mitte, fueller: ['also', 'na'], verstaerker: 'wirklich', gut: 'schön', gutAlle: GUT.warm, marotten: [], anrede: 0.3, laenge: 2 };

// Lage für diese Äußerung: Beziehung, Tonfall, Laune, Verlegenheit, Rausch, Tagesform
export function lage(state, sp, li, stufeVon) {
  const r = li && sp.rel?.[li.name] ? sp.rel[li.name] : { affection: 0, trust: 30, familiarity: 0 };
  const partner = (state.paare ?? []).some((p) => (p.a === sp.name && p.b === li?.name) || (p.b === sp.name && p.a === li?.name));
  const familie = !!li && ((sp.eltern ?? []).includes(li.name) || (sp.kinder ?? []).includes(li.name) || (li.eltern ?? []).some((e) => (sp.eltern ?? []).includes(e)));
  let stufe = stufeVon(r);
  if (partner) stufe = 'partner'; else if (familie && r.affection > -25) stufe = 'familie';
  else if (r.affection < -25 && r.familiarity >= 30) stufe = 'rivale';
  const laune = sp.mood ?? 0, aerger = sp.feelings?.aerger ?? 0, aufGegen = sp.feelCause?.aerger?.about === li?.name;
  const form = clamp(sp.form?.wert ?? 0, -1, 1) || 0; // Tagesform des heutigen Tages
  const rs = sp.rausch, rausch = clamp(rs?.pegel && typeof rs.pegel === 'object' ? Object.values(rs.pegel).reduce((a, b) => a + (b || 0), 0) : rs?.pegel ?? 0, 0, 1) || 0;
  const kater = !!(rs?.kater?.da && state.t < rs.kater.bis), entzug = rs?.entzug?.jetzt ?? 0;
  // verlegen: Angst, eben verspottet oder eine Peinlichkeit vor genau diesem Gegenüber (wer empfindlich ist, vor allen)
  const pe = sp.peinlich && state.t < sp.peinlich.bis ? sp.peinlich : null, empf = !!sp.marotten?.some((q) => q.id === 'empfindlich');
  const verlegen = (sp.feelings?.angst ?? 0) > 30 || (sp.geh?.mockAt && li && state.t - (li.geh?.mockAt?.[sp.name] ?? -1e9) < 720) || (pe && (pe.vor === li?.name || empf)) || false;
  // vorsichtig: glaubt (einigermaßen sicher), dass das Gegenüber einen nicht mag
  const g = li ? sp.vermutung?.[li.name] : null, vorsichtig = !!g && g.sicher >= 0.3 && g.mag <= -0.35;
  const w = r.affection + laune * 0.3 - (aufGegen ? aerger : aerger * 0.3) + form * 12 - (kater ? 8 : 0) - entzug * 15;
  const ton = w >= 45 ? 'herzlich' : w >= 15 ? 'freundlich' : w >= -10 ? 'neutral' : w >= -35 ? 'kuehl' : 'gereizt';
  return { stufe, ton, laune, rausch, form, kater, entzug, vorsichtig, verlegen: !!verlegen, vertraut: r.familiarity, zuneigung: r.affection, vertrauen: r.trust, du: li?.name === 'Du' };
}
