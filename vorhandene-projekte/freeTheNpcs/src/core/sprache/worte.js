// Wortfelder und Synonymgruppen: dieselbe Idee in vielen Fassungen. Nur Daten und kleine Helfer.
import { np, pp } from './grammatik.js';

// Hobbys: Verb, Ort, typische Dinge
export const HOBBY = {
  angeln: { verb: 'angeln', nomen: 'Angeln', wo: () => pp('an', 'Teich'), ding: 'Fisch', zeug: 'Angel' },
  gaertnern: { verb: 'gärtnern', nomen: 'Gärtnern', wo: () => pp('in', 'Garten'), ding: 'Blume', zeug: 'Gießkanne' },
  zeichnen: { verb: 'zeichnen', nomen: 'Zeichnen', wo: () => pp('in', 'Park'), ding: 'Zeichnung', zeug: 'Pinsel' },
  spazieren: { verb: 'gehen', eng: 'spazieren', nomen: 'Spazieren', wo: () => pp('auf', 'Wiese'), ding: 'Weg', zeug: 'Stiefel' },
  backen: { verb: 'backen', nomen: 'Backen', wo: () => pp('in', 'Küche'), ding: 'Kuchen', zeug: 'Teig' },
  musizieren: { verb: 'musizieren', nomen: 'Musizieren', wo: () => pp('an', 'Marktplatz'), ding: 'Lied', zeug: 'Gitarre' },
  schach: { verb: 'spielen', obj: 'Schach', nomen: 'Schach', wo: () => pp('an', 'Marktplatz'), ding: 'Partie', zeug: 'Schachbrett' },
  lesen: { verb: 'lesen', nomen: 'Lesen', wo: () => 'zu Hause', ding: 'Buch', zeug: 'Buch' },
};
// Gegenstände aus dem Besitz → Lexikon (Grundform, Zahl)
export const DING = { Fisch: ['Fisch', 'sg'], Blumen: ['Blume', 'pl'], Gemüse: ['Gemüse', 'sg'], Kuchen: ['Kuchen', 'sg'], Zeichnung: ['Zeichnung', 'sg'], Brot: ['Brot', 'sg'], Brezel: ['Brezel', 'sg'] };
export const dingNp = (name, kasus = 'akk', art = 'ein') => { const [l, z] = DING[name] ?? [name, 'sg']; return np(l, { kasus, art: z === 'pl' ? 'none' : art, zahl: z }); };

// Gefühle: Adjektiv, Nomen, Stärkegrade
export const GEFUEHL = {
  freude: { adj: ['froh', 'glücklich', 'gut gelaunt'], nomen: 'Freude', bild: ['Ich könnte Bäume ausreißen', 'Heute ist so ein guter Tag', 'Mir geht es richtig gut'] },
  stolz: { adj: ['stolz'], nomen: 'Stolz', bild: ['Ich bin ein bisschen stolz auf mich', 'Das hätte mir keiner zugetraut', 'Da habe ich was geschafft'] },
  dankbarkeit: { adj: ['dankbar'], nomen: 'Dankbarkeit', bild: ['Ich habe Glück mit den Leuten hier', 'Es gibt gute Menschen in Kleinfeld'] },
  trauer: { adj: ['traurig', 'bedrückt', 'niedergeschlagen'], nomen: 'Trauer', bild: ['Mir ist schwer ums Herz', 'Es geht mir nicht so gut', 'Irgendwie hängt mir alles nach'] },
  aerger: { adj: ['sauer', 'wütend', 'verärgert'], nomen: 'Ärger', bild: ['Ich könnte platzen', 'Mir ist die Hutschnur gerissen', 'Ich koche noch immer'] },
  angst: { adj: ['ängstlich', 'unruhig'], nomen: 'Angst', bild: ['Mir ist mulmig zumute', 'Mir sitzt der Schreck noch in den Knochen', 'Ich habe ein ungutes Gefühl'] },
  einsamkeit: { adj: ['einsam', 'allein'], nomen: 'Einsamkeit', bild: ['Es war so still um mich', 'Mir fehlt Gesellschaft', 'Manchmal fällt mir die Decke auf den Kopf'] },
  eifersucht: { adj: ['eifersüchtig'], nomen: 'Eifersucht', bild: ['Das wurmt mich', 'Das nagt an mir', 'Ich kann es nicht ganz verbergen'] },
};
// Bedürfnisse beim Klagen
export const BEDARF = {
  hunger: { satz: ['Mir knurrt der Magen', 'Ich habe einen Bärenhunger', 'Ich bin ganz schön hungrig', 'Ich brauche dringend was zu essen'], leicht: 'hungrig' },
  energy: { satz: ['Ich bin hundemüde', 'Mir fallen gleich die Augen zu', 'Ich bin völlig erledigt', 'Ich könnte im Stehen schlafen'], leicht: 'müde' },
  fun: { satz: ['Mir ist so langweilig', 'Ich langweile mich zu Tode', 'Heute passiert einfach nichts', 'Mir fehlt ein bisschen Abwechslung'], leicht: 'gelangweilt' },
  social: { satz: ['Ich war zu lange allein', 'Mir fehlt Gesellschaft', 'Ich habe kaum jemanden gesehen'], leicht: 'einsam' },
};
// Arbeitsorte nach Beruf
export const ARBEIT_WO = { buero: () => pp('in', 'Büro'), baeckerei: () => pp('in', 'Bäckerei'), park: () => pp('in', 'Gemeindegarten'), platz: () => pp('an', 'Stand') };
// Wetter (falls im Zustand vorhanden)
export const WETTER = [
  [/sonn|klar|heiter/, { gut: true, satz: ['Was für ein Sonnenschein heute', 'Die Sonne meint es gut mit uns', 'Herrliches Wetter heute'] }],
  [/regen|niesel|schauer/, { gut: false, satz: ['Dieser Regen hört gar nicht mehr auf', 'Bei dem Regen bleibt man lieber drin', 'Nass ist es heute'] }],
  [/gewitter|sturm/, { gut: false, satz: ['Bei dem Sturm fliegt einem noch das Dach weg', 'Das Gewitter war vielleicht laut'] }],
  [/nebel/, { gut: false, satz: ['Man sieht ja die Hand vor Augen nicht', 'Dieser Nebel heute'] }],
  [/schnee|frost|kalt/, { gut: false, satz: ['Ganz schön kalt heute', 'Mir frieren gleich die Finger ab'] }],
  [/heiß|hitze|warm/, { gut: true, satz: ['Ist das eine Hitze heute', 'Warm ist es heute'] }],
  [/wolk|woelk|bedeckt|grau/, { gut: null, satz: ['Grau ist es heute', 'Der Himmel hängt ganz schön tief'] }],
];
export const wetterInfo = (art) => (WETTER.find(([re]) => re.test(String(art).toLowerCase()))?.[1] ?? null);

// Bindewörter und Übergänge
export const UEBERGANG = { weiter: ['Und', 'Apropos', 'Ach, und'], neu: ['Übrigens', 'Ach, übrigens', 'Was ich noch sagen wollte'], holprig: ['Ganz was anderes', 'Wo wir gerade dabei sind', 'Anderes Thema'] };
// Verstärker nach Stärke (0..3)
export const STAERKE = { klein: ['ein bisschen', 'etwas', 'ein wenig'], mittel: ['ziemlich', 'recht'], gross: ['furchtbar', 'total', 'richtig'] };
// Modalpartikeln nach Haltung
export const PARTIKEL = { selbstverstaendlich: ['ja', 'doch', 'eben'], weich: ['mal', 'ja', 'schon'], resigniert: ['halt', 'eben', 'nun mal'], nachdruck: ['doch', 'schon', 'ja wirklich'] };
// Antwortwörter
export const JA = ['Stimmt.', 'Genau.', 'Allerdings.', 'Das kannst du laut sagen.', 'Und wie!', 'Da hast du recht.', 'Ganz meine Meinung.'];
export const JEIN = ['Na ja.', 'Hm, vielleicht.', 'Wie man es nimmt.', 'Schon möglich.', 'Das kommt drauf an.'];
export const NEIN = ['Das sehe ich anders.', 'Ach was.', 'Na, ich weiß nicht.', 'Da bin ich anderer Meinung.', 'Das glaube ich kaum.'];
export const STAUNEN = ['Was du nicht sagst!', 'Echt?', 'Nicht im Ernst!', 'Ach, wirklich?', 'Sieh mal einer an.', 'Na so was.'];
export const TROST = ['Das tut mir leid.', 'Ach, du arme Haut.', 'Das wird schon wieder.', 'Kopf hoch.', 'Das klingt nicht schön.', 'Oje.'];
export const DANK = ['Danke dir!', 'Das ist lieb von dir.', 'Oh, danke!', 'Das freut mich aber.', 'Du machst mich ja ganz verlegen.'];
export const LACHEN = ['Ha, der ist gut!', 'Hihi.', 'Haha, schön.', 'Der war gut.', 'Ich lach mich schief.'];
export const SCHWEIGEN = ['Hm.', 'Na ja.', 'Tja.', 'Ach so.', 'Soso.'];
// Traumdeutung nach dem Inhalt (Schlüsselwörter aus traum.js)
export const TRAUM_DEUTUNG = [
  [/stritt|schimpfte/, ['Hoffentlich bleibt der Streit im Traum.', 'Da steckt wohl noch Ärger in dir.']],
  [/leeres Dorf|leer und still|ziellos|nur .* winkte/, ['Klingt einsam, so ein Traum.', 'Vielleicht brauchst du einfach mehr Gesellschaft.']],
  [/regnete/, ['Regen im Traum, und draußen vielleicht auch bald.', 'Ein trüber Traum, aber nur ein Traum.']],
  [/tanzte|flog|klatschte|Krone/, ['Was für ein schöner Traum!', 'So einen Traum hätte ich auch gern mal.', 'Da bist du sicher gut gelaunt aufgewacht.']],
  [/jagte|Schatten|Haustür nicht/, ['Klingt unheimlich.', 'Da wäre ich auch schweißgebadet aufgewacht.']],
  [/Korb voller Brot|Tisch gedeckt/, ['Da hattest du wohl Hunger.', 'Klingt gemütlich, der Traum.']],
  [/kein Platz|jemand anderem/, ['Das klingt, als würde dich was beschäftigen.', 'Ach, so ein Traum nagt.']],
  [/redete ich pausenlos|Gespräch mit/, ['Im Traum auch noch reden, Respekt.', 'Da hast du dich wohl müde geredet.']],
  [/lachte jemand|beleidigt/, ['Lass dich davon nicht ärgern, war ja nur ein Traum.', 'Unheimlich, so ein Lachen ohne Grund.']],
  [/abstimmte|stimmte das ganze Dorf/, ['Die Dorffrage verfolgt dich bis in den Schlaf.', 'Ha, das Dorf und seine Abstimmungen.']],
  [/sang das ganze Dorf/, ['Dein Lied im ganzen Dorf, das wäre was.', 'Schöner Traum, finde ich.']],
];
// Antworten auf „Wie geht’s?“, die nach Mitgefühl verlangen
export const MIES = /nicht so besonders|Ging schon besser|es geht so|Geht so|Mäßig|Schlecht\.|mies|Frag nicht|Muss ja|Kater|krank|Schädel|nicht mein Tag|nicht gut drauf|nicht so gut|nicht so toll|besser laufen/;
// Antworten zur Arbeit, passend zur Frage (zufrieden, mittel, unzufrieden)
export const BERUF_FRAGE = [
  [/viel zu tun/i, [['Mehr als genug, aber ich mach das gern.', 'Es geht, und es macht Spaß.'], ['Wie immer, es reicht mir.', 'Es hält sich in Grenzen.'], ['Viel zu viel, ehrlich gesagt.', 'Mir wächst es über den Kopf.']], 'v'],
  [/Spaß/, [['Ja, meistens schon.', 'Doch, die macht mir Spaß.'], ['Mal mehr, mal weniger.', 'Spaß ist übertrieben, aber es geht.'], ['Ehrlich gesagt, nein.', 'Spaß ist was anderes.']], 's'],
  [/zufrieden/, [['Ja, sehr.', 'Doch, ich bin zufrieden.'], ['Es könnte schlechter laufen.', 'Man kommt durch.'], ['Nicht wirklich.', 'Ehrlich gesagt, nein.']], 'z'],
];
