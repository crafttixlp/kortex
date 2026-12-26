// Freitext → Absicht ohne Sprachmodell: einfache Stichwortregeln (reihenfolge zählt).
const RULES = [
  ['entschuldigung', /tut mir leid|entschuldig|sorry|verzeih/],
  ['spott', /blöd|dumm|idiot|hau ab|nerv|doof|trottel/],
  ['gruss', /\b(hallo|moin|hi|hey|servus)\b|guten (tag|morgen|abend)/],
  ['kompliment', /toll|nett|schön|super|mag dich|danke|klasse|prima/],
  ['frage', /\?|wie geht|was machst|warum|\bwo\b|\bwer\b|\bwas\b/],
];

export function understand(text) {
  const t = String(text ?? '').toLowerCase();
  for (const [intent, re] of RULES) if (re.test(t)) return { intent, sure: true };
  return { intent: 'plaudern', sure: false };
}

// Stichworte im freien Text: genannte Bewohner und Themen (für die Antwort im Sprachkern). Ändert understand() nicht.
const THEMEN = [
  ['arbeit', /arbeit|job|büro|beruf|stelle|chef/], ['wetter', /wetter|regen|sonne|kalt|warm|schnee/], ['dorffrage', /dorffrage|abstimm|markttag|beitr|vergrößer/],
  ['familie', /familie|kinder?\b|eltern|partner|verheirat|hochzeit/], ['tier', /hund|katze|tier/], ['gesundheit', /krank|gesund|erkält|grippe|fieber/],
  ['angeln', /angel|fisch|teich/], ['gaertnern', /garten|gärtner|blume|beet/], ['zeichnen', /zeichn|malen|bild/], ['spazieren', /spazier|wander/],
  ['backen', /back|kuchen|brot/], ['musizieren', /musik|musizier|lied|sing|gitarre/], ['schach', /schach/], ['lesen', /lesen|liest|buch|bücher/],
];
export function stichworte(text, namen = []) {
  const t = String(text ?? '').toLowerCase();
  return { namen: namen.filter((n) => new RegExp(`(^|[^a-zäöüß])${n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-zäöüß])`).test(t)), themen: THEMEN.filter(([, re]) => re.test(t)).map(([k]) => k) };
}
