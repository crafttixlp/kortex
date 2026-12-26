// Gehörtes Wissen und Geheimnisse als eigener Satz: Die Simulation legt Fakten als festen Text ab („Jonas ist mit dem Ziel
// „…“ gescheitert und schämt sich dafür“). Hier wird daraus ein natürlicher Satz mit Wertung (gut −1…+1), und wer spricht
// oder zuhört, erscheint als ich/du. faktSatz gibt { s, val } (s ohne Schlusszeichen, Anfang klein außer Namen) oder null.
import { personalisiere } from './person.js';

const N = '([A-ZÄÖÜ][a-zäöüß]+)';
// Ziel als Infinitivgruppe, mit „sich“ für das Reflexiv
const ZIEL = [
  [/^mit (\S+) Freundschaft schließen$/, 'sich mit $1 anfreunden'], [/^sich mit (\S+) versöhnen$/, 'sich mit $1 versöhnen'],
  [/^auf (\d+) € sparen$/, '$1 € sparen'], [/^bei mindestens drei Bewohnern beliebt werden$/, 'im Dorf beliebter werden'],
];
export function zielInf(text) { for (const [re, r] of ZIEL) if (re.test(text)) return text.replace(re, r); return text; }

// Personenformen: ich/du für Sprecher und Zuhörer, der Neue im Dorf für dich als Besucher, sonst der Name
function wer(K, name) {
  if (name === K.sp.name) return { p: 0, nom: 'ich', akk: 'mich', dat: 'mir', refl: 'mich' };
  if (name === K.li.name) return { p: 1, nom: 'du', akk: 'dich', dat: 'dir', refl: 'dich' };
  if (name === 'Du') return { p: 2, nom: 'der Neue im Dorf', akk: 'den Neuen im Dorf', dat: 'dem Neuen im Dorf', refl: 'sich' };
  return { p: 2, nom: name, akk: name, dat: name, refl: 'sich' };
}
const v = (x, er, ich, du) => [ich, du, er][x.p];

// [Muster, Wertung, Bau]; im Bau: a = Subjekt, b = zweite Person, g = Gruppen
const MUSTER = [
  [new RegExp(`^${N} ist mit dem Ziel „(.+)“ gescheitert und schämt sich dafür$`), -1, (K, a, g) => {
    const z = zielInf(g[2]).replace(/^sich /, `${a.refl} `);
    return `${a.nom} ${v(a, 'wollte', 'wollte', 'wolltest')} ${z}, daraus ist wohl nichts geworden`;
  }],
  [new RegExp(`^${N} musste ein Fest (.+) absagen und schämt sich dafür$`), -1, (K, a, g) => `${a.nom} ${v(a, 'musste', 'musste', 'musstest')} ein Fest ${g[2]} absagen, und das ist ${a.dat} ziemlich unangenehm`],
  [new RegExp(`^${N} schuldet ${N} noch (\\d+) € und schämt sich dafür$`), -1, (K, a, g) => { const b = wer(K, g[2]); return `${a.nom} ${v(a, 'schuldet', 'schulde', 'schuldest')} ${b.dat} noch ${g[3]} € und ${v(a, 'traut sich', 'traue mich', 'traust dich')} nicht, das anzusprechen`; }],
  [new RegExp(`^${N} hat (\\d+) € aus der Dorfkasse genommen$`), -1, (K, a, g) => `${a.nom} ${v(a, 'hat', 'habe', 'hast')} heimlich ${g[2]} € aus der Dorfkasse genommen`],
  [new RegExp(`^${N} hat ${N} (.+) versprochen und das Versprechen gebrochen$`), -1, (K, a, g) => { const b = wer(K, g[2]); return `${a.nom} ${v(a, 'hat', 'habe', 'hast')} ${b.dat} ${g[3]} versprochen und nicht Wort gehalten`; }],
  [new RegExp(`^${N} kann ${N} eigentlich nicht leiden, tut aber freundlich$`), -1, (K, a, g) => { const b = wer(K, g[2]); return `${a.nom} ${v(a, 'kann', 'kann', 'kannst')} ${b.akk} eigentlich nicht ausstehen und ${v(a, 'tut', 'tue', 'tust')} nur freundlich`; }],
  [new RegExp(`^${N} liebt ${N}, aber ${N} erwidert das nicht$`), -1, (K, a, g) => { const b = wer(K, g[2]); return `${a.nom} ${v(a, 'ist', 'bin', 'bist')} in ${b.akk} verliebt, aber ${b.nom} ${v(b, 'will', 'will', 'willst')} davon nichts wissen`; }],
  [new RegExp(`^${N} hat ${N} bei der Verabredung (.+) absichtlich versetzt$`), -1, (K, a, g) => { const b = wer(K, g[2]); return `${a.nom} ${v(a, 'hat', 'habe', 'hast')} ${b.akk} ${g[3]} absichtlich sitzen lassen`; }],
  [new RegExp(`^${N} hat ${N} absichtlich versetzt$`), -1, (K, a, g) => { const b = wer(K, g[2]); return `${a.nom} ${v(a, 'hat', 'habe', 'hast')} ${b.akk} absichtlich sitzen lassen`; }],
  [new RegExp(`^${N} mag das Geschenk von ${N}$`), 1, (K, a, g) => { const b = wer(K, g[2]); return `${a.nom} ${v(a, 'freut', 'freue', 'freust')} ${a.refl} über das Geschenk von ${b.dat}`; }],
  [new RegExp(`^${N} mag (.+) kaum$`), -1, (K, a, g) => `${a.nom} ${v(a, 'kann', 'kann', 'kannst')} mit ${g[2]} wenig anfangen`],
  [new RegExp(`^${N} hat keine Zeit$`), 0, (K, a) => `${a.nom} ${v(a, 'hat', 'habe', 'hast')} gerade keine Zeit`],
  [new RegExp(`^${N} hatte Zeit, wollte aber lieber allein sein$`), -1, (K, a) => `${a.nom} ${v(a, 'hatte', 'hatte', 'hattest')} eigentlich Zeit, ${v(a, 'wollte', 'wollte', 'wolltest')} aber lieber allein bleiben`],
  [new RegExp(`^${N} hat das Vorhaben geschafft$`), 1, (K, a) => `bei ${a.dat} hat das mit dem Vorhaben geklappt`],
  [new RegExp(`^${N} ist mit dem Vorhaben gescheitert$`), -1, (K, a) => `bei ${a.dat} ist das Vorhaben schiefgegangen`],
  [new RegExp(`^${N} war an dem Tag völlig erschöpft$`), 0, (K, a) => `${a.nom} ${v(a, 'war', 'war', 'warst')} an dem Tag völlig erledigt`],
  [new RegExp(`^${N} war nicht erschöpft, sondern wollte lieber etwas anderes tun$`), -1, (K, a) => `${a.nom} ${v(a, 'war', 'war', 'warst')} gar nicht erledigt, ${v(a, 'hatte', 'hatte', 'hattest')} nur keine Lust`],
  [new RegExp(`^${N} mag ${N} sehr gern$`), 1, (K, a, g) => { const b = wer(K, g[2]); return `${a.nom} ${v(a, 'mag', 'mag', 'magst')} ${b.akk} sehr gern`; }],
  [new RegExp(`^${N} mag ${N} sehr$`), 1, (K, a, g) => { const b = wer(K, g[2]); return `${a.nom} ${v(a, 'mag', 'mag', 'magst')} ${b.akk} sehr`; }],
  [new RegExp(`^${N} ist ${N} gleichgültig$`), 0, (K, a, g) => { const b = wer(K, g[2]); return `${b.nom} ${v(b, 'ist', 'bin', 'bist')} ${a.dat} ziemlich egal`; }],
];
// Aussagen ohne Subjekt über die Person „about“
const PRAED = { 'ist nett': [1, (a) => `${a.nom} ${v(a, 'ist', 'bin', 'bist')} nett`], 'ist unhöflich': [-1, (a) => `${a.nom} ${v(a, 'ist', 'bin', 'bist')} ziemlich unhöflich`] };

export function faktSatz(fact, about, K) {
  if (typeof fact !== 'string') return null;
  if (PRAED[fact]) { const [val, bau] = PRAED[fact]; return { s: bau(wer(K, about)), val }; }
  for (const [re, val, bau] of MUSTER) {
    const g = re.exec(fact);
    if (g) return { s: personalisiere(bau(K, wer(K, g[1]), g), K.sp, K.li) ?? null, val };
  }
  // unbekannte Form: ganzer Satz über eine dritte Person bleibt, wenn niemand Anwesendes darin vorkommt
  const s = personalisiere(fact, K.sp, K.li);
  return s ? { s, val: /schämt|gescheitert|nicht leiden|gebrochen|versetzt|schuldet/.test(fact) ? -1 : 0 } : null;
}
// Wertung eines Fakts allein (für Tests und Rahmen)
export const faktWert = (fact) => { if (PRAED[fact]) return PRAED[fact][0]; for (const [re, val] of MUSTER) if (re.test(fact)) return val; return /schämt|gescheitert|nicht leiden|gebrochen|versetzt|schuldet/.test(fact) ? -1 : 0; };

// Erinnerungstexte glätten: Notizen ohne Subjekt („Zeit mit Otto im Büro verbracht.“) werden ganze Sätze
// Gebaute Werke stehen in der Simulation ohne Artikel („hat Brunnendach mitgebaut“)
const BAU_AKK = { 'Neue Bank': 'die neue Bank', Brunnendach: 'das Brunnendach', Steinofen: 'den Steinofen', 'Steg am Teich': 'den Steg am Teich', 'Spielgerät': 'das Spielgerät', Vorratsschuppen: 'den Vorratsschuppen' };
const GLATT = [
  [/(hat|haben) (Neue Bank|Brunnendach|Steinofen|Steg am Teich|Spielgerät|Vorratsschuppen) (mit)?gebaut/g, (_, v, n, m) => `${v} ${BAU_AKK[n]} ${m ?? ''}gebaut`],
  [/(^|[:.!?] )Zeit mit (\S+) (.+?) verbracht\./g, '$1Ich habe $3 Zeit mit $2 verbracht.'],
  [/Ich habe mein Ziel erreicht: (.+?)\./g, (_, z) => `Ich habe mein Ziel erreicht: Ich wollte ${zielInf(z).replace(/^sich /, 'mich ')}, und das hat geklappt.`],
  [/Ich habe das Ziel aufgegeben: (.+?)\./g, (_, z) => `Ich wollte ${zielInf(z).replace(/^sich /, 'mich ')}, aber daraus wurde nichts.`],
];
export const glatt = (text) => (typeof text === 'string' ? GLATT.reduce((t, [re, r]) => t.replace(re, r), text) : text);
