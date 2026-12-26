// Verben und Adjektive mit Grammatikdaten.
// Verb: [Infinitiv (trennbar mit |), "du|er" bei unregelmäßigem Präsens ('' = regelmäßig), Partizip II ('' = regelmäßig), Hilfsverb h/s]
const VERB_ROH = [
  ['haben', 'hast|hat', 'gehabt', 'h'], ['werden', 'wirst|wird', 'geworden', 's'], ['wissen', 'weißt|weiß', 'gewusst', 'h'], ['tun', 'tust|tut', 'getan', 'h'],
  ['gehen', '', 'gegangen', 's'], ['kommen', '', 'gekommen', 's'], ['an|kommen', '', 'angekommen', 's'], ['mit|kommen', '', 'mitgekommen', 's'],
  ['vorbei|kommen', '', 'vorbeigekommen', 's'], ['fahren', 'fährst|fährt', 'gefahren', 's'], ['laufen', 'läufst|läuft', 'gelaufen', 's'], ['bleiben', '', 'geblieben', 's'],
  ['passieren', '', 'passiert', 's'], ['sehen', 'siehst|sieht', 'gesehen', 'h'], ['geben', 'gibst|gibt', 'gegeben', 'h'], ['nehmen', 'nimmst|nimmt', 'genommen', 'h'],
  ['essen', 'isst|isst', 'gegessen', 'h'], ['helfen', 'hilfst|hilft', 'geholfen', 'h'], ['sprechen', 'sprichst|spricht', 'gesprochen', 'h'], ['treffen', 'triffst|trifft', 'getroffen', 'h'],
  ['lesen', 'liest|liest', 'gelesen', 'h'], ['schlafen', 'schläfst|schläft', 'geschlafen', 'h'], ['vergessen', 'vergisst|vergisst', 'vergessen', 'h'], ['halten', 'hältst|hält', 'gehalten', 'h'],
  ['tragen', 'trägst|trägt', 'getragen', 'h'], ['backen', '', 'gebacken', 'h'], ['finden', '', 'gefunden', 'h'], ['denken', '', 'gedacht', 'h'],
  ['bringen', '', 'gebracht', 'h'], ['singen', '', 'gesungen', 'h'], ['trinken', '', 'getrunken', 'h'], ['schreiben', '', 'geschrieben', 'h'],
  ['bekommen', '', 'bekommen', 'h'], ['verlieren', '', 'verloren', 'h'], ['gewinnen', '', 'gewonnen', 'h'], ['stehen', '', 'gestanden', 'h'],
  ['sitzen', '', 'gesessen', 'h'], ['liegen', '', 'gelegen', 'h'], ['rufen', '', 'gerufen', 'h'], ['schaffen', '', '', 'h'],
  ['glauben', '', '', 'h'], ['hoffen', '', '', 'h'], ['fragen', '', '', 'h'], ['sagen', '', '', 'h'],
  ['erzählen', '', '', 'h'], ['hören', '', '', 'h'], ['machen', '', '', 'h'], ['spielen', '', '', 'h'],
  ['arbeiten', '', '', 'h'], ['kochen', '', '', 'h'], ['malen', '', '', 'h'], ['zeichnen', '', '', 'h'],
  ['angeln', '', '', 'h'], ['gärtnern', '', '', 'h'], ['musizieren', '', '', 'h'], ['üben', '', '', 'h'],
  ['lernen', '', '', 'h'], ['warten', '', '', 'h'], ['zahlen', '', '', 'h'], ['leihen', '', 'geliehen', 'h'],
  ['danken', '', '', 'h'], ['lachen', '', '', 'h'], ['weinen', '', '', 'h'], ['regnen', '', '', 'h'],
  ['scheinen', '', 'geschienen', 'h'], ['schneien', '', '', 'h'], ['feiern', '', '', 'h'], ['reden', '', '', 'h'],
  ['plaudern', '', '', 'h'], ['streiten', '', 'gestritten', 'h'], ['verzeihen', '', 'verziehen', 'h'], ['vermissen', '', '', 'h'],
  ['lieben', '', '', 'h'], ['brauchen', '', '', 'h'], ['suchen', '', '', 'h'], ['kaufen', '', '', 'h'],
  ['verkaufen', '', '', 'h'], ['verdienen', '', '', 'h'], ['sparen', '', '', 'h'], ['pflanzen', '', '', 'h'],
  ['gießen', '', 'gegossen', 'h'], ['wachsen', 'wächst|wächst', 'gewachsen', 's'], ['auf|stehen', '', 'aufgestanden', 's'], ['ein|schlafen', 'schläfst|schläft', 'eingeschlafen', 's'],
  ['aus|ruhen', '', '', 'h'], ['auf|passen', '', '', 'h'], ['an|fangen', 'fängst|fängt', 'angefangen', 'h'], ['auf|hören', '', '', 'h'],
  ['mit|machen', '', '', 'h'], ['zu|hören', '', '', 'h'], ['ein|laden', 'lädst|lädt', 'eingeladen', 'h'], ['weiter|machen', '', '', 'h'],
  ['nach|denken', '', 'nachgedacht', 'h'], ['los|gehen', '', 'losgegangen', 's'], ['klappen', '', '', 'h'], ['stimmen', '', '', 'h'],
  ['meinen', '', '', 'h'], ['wünschen', '', '', 'h'], ['träumen', '', '', 'h'], ['kümmern', '', '', 'h'],
  ['besuchen', '', '', 'h'], ['erleben', '', '', 'h'], ['versprechen', 'versprichst|verspricht', 'versprochen', 'h'], ['schenken', '', '', 'h'],
  ['zurück|geben', 'gibst|gibt', 'zurückgegeben', 'h'], ['kennen', '', 'gekannt', 'h'], ['mögen', 'magst|mag', 'gemocht', 'h'], ['heißen', 'heißt|heißt', 'geheißen', 'h'],
];
// Präsens von sein und den Modalverben vollständig
export const VOLL = {
  sein: ['bin', 'bist', 'ist', 'sind', 'seid', 'sind'], haben: ['habe', 'hast', 'hat', 'haben', 'habt', 'haben'], werden: ['werde', 'wirst', 'wird', 'werden', 'werdet', 'werden'],
  können: ['kann', 'kannst', 'kann', 'können', 'könnt', 'können'], müssen: ['muss', 'musst', 'muss', 'müssen', 'müsst', 'müssen'], wollen: ['will', 'willst', 'will', 'wollen', 'wollt', 'wollen'],
  sollen: ['soll', 'sollst', 'soll', 'sollen', 'sollt', 'sollen'], dürfen: ['darf', 'darfst', 'darf', 'dürfen', 'dürft', 'dürfen'], mögen: ['mag', 'magst', 'mag', 'mögen', 'mögt', 'mögen'],
  möchten: ['möchte', 'möchtest', 'möchte', 'möchten', 'möchtet', 'möchten'], wissen: ['weiß', 'weißt', 'weiß', 'wissen', 'wisst', 'wissen'], tun: ['tue', 'tust', 'tut', 'tun', 'tut', 'tun'],
};
export const MODAL = ['können', 'müssen', 'wollen', 'sollen', 'dürfen', 'mögen', 'möchten'];
export const VERBEN = Object.fromEntries(VERB_ROH.map(([roh, duEr, pp, aux]) => {
  const [sep, basis] = roh.includes('|') ? roh.split('|') : [null, roh];
  return [roh.replace('|', ''), { inf: roh.replace('|', ''), basis, sep, duEr: duEr ? duEr.split('|') : null, pp: pp || null, aux: aux === 's' ? 'sein' : 'haben' }];
}));
VERBEN.sein = { inf: 'sein', basis: 'sein', sep: null, duEr: null, pp: 'gewesen', aux: 'sein' };

// Adjektive: [Grundform, Stamm für Endungen (null = Grundform), undeklinierbar?]
const ADJ_ROH = [
  ['gut'], ['schön'], ['nett'], ['lieb'], ['freundlich'], ['fleißig'], ['faul'], ['müde'], ['hungrig'], ['satt'], ['froh'], ['glücklich'],
  ['traurig'], ['wütend'], ['sauer', 'saur'], ['stolz'], ['dankbar'], ['einsam'], ['ängstlich'], ['eifersüchtig'], ['krank'], ['gesund'],
  ['schlapp'], ['warm'], ['kalt'], ['nass'], ['sonnig'], ['windig'], ['neblig'], ['grau'], ['ruhig'], ['laut'], ['still'], ['alt'],
  ['jung'], ['neu'], ['frisch'], ['lecker'], ['teuer', 'teur'], ['billig'], ['schwer'], ['leicht'], ['lang'], ['kurz'], ['klein'],
  ['groß'], ['dunkel', 'dunkl'], ['hell'], ['früh'], ['spät'], ['seltsam'], ['komisch'], ['lustig'], ['ernst'], ['richtig'], ['falsch'],
  ['wichtig'], ['schlimm'], ['toll'], ['herrlich'], ['gemütlich'], ['anstrengend'], ['ordentlich'], ['ehrlich'], ['prima', null, true], ['klasse', null, true],
];
export const ADJEKTIVE = Object.fromEntries(ADJ_ROH.map(([a, stamm, undekl]) => [a, { lemma: a, stamm: stamm ?? a, undekl: !!undekl }]));
export const ANZAHL_VERBEN = VERB_ROH.length + 1, ANZAHL_ADJEKTIVE = ADJ_ROH.length;
