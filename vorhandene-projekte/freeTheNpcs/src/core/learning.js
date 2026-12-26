// Lernen: Bewohner ziehen aus eigenen Erfahrungen Lehren, die spätere Entscheidungen leicht verschieben.
// Rein und ohne Zufall; verändert nur n.lessons (+ Zähler und Gerüchte am Bewohner). Importiert weder sim.js noch talk.js.
const STEP = 0.25, BACK = 0.3, FADE = 0.015, MIN = 0.05, MAX_LESSONS = 24, HEARSAY_KEEP = 8, HEARSAY_AGE = 7 * 1440;
const who = (k) => (k === 'Du' ? 'Der Neue im Dorf' : k);
const WO = { relax: 'Im Park', social: 'Am Marktplatz' };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Katalog: text(key, negativ) = der Satz, factor = wie stark die Lehre eine Zahl verschiebt (siehe scoreBias und die Helfer unten)
export const LESSONS = {
  verlass: { factor: 0.25, text: (k, neg) => (neg ? `Auf ${k} ist bei Verabredungen kein Verlass.` : `Auf ${k} ist bei Verabredungen Verlass.`) },
  korb: { factor: 0.2, text: (k, neg) => (neg ? `Bei ${k} hole ich mir leicht einen Korb.` : `${k} sagt gern zu, wenn ich frage.`) },
  ort: { factor: 0.06, text: (k, neg) => (neg ? `${WO[k]} fühle ich mich nicht wohl.` : `${WO[k]} fühle ich mich wohl.`) },
  'vorsorge-essen': { factor: 0.12, text: () => 'Ich sollte früher essen, sonst werde ich zu hungrig.' },
  'vorsorge-schlaf': { factor: 0.12, text: () => 'Ich sollte abends früher ins Bett gehen.' },
  'vorsorge-geld': { factor: 0.1, text: () => 'Ich sollte mehr arbeiten, damit das Geld reicht.' },
  fremder: { factor: 0.1, text: (k, neg) => (neg ? `${who(k)} ist rüde, ich gehe lieber auf Abstand.` : `${who(k)} ist freundlich, ich suche gern das Gespräch.`) },
  handel: { factor: 0.3, text: (k, neg) => (neg ? `${k} ist mir zu teuer.` : `Mit ${k} macht man gute Geschäfte.`) },
  schulden: { factor: 0.5, text: (k, neg) => (neg ? `${k} zahlt Geliehenes nicht zurück.` : `${k} zahlt Geliehenes zuverlässig zurück.`) },
  versprechen: { factor: 0.3, text: (k, neg) => (neg ? `${k} hält Versprechen nicht.` : `${k} hält, was versprochen wird.`) },
  verschwiegen: { factor: 0.4, text: (k, neg) => (neg ? `${k} kann nichts für sich behalten.` : `Auf ${k.endsWith('s') || k.endsWith('x') || k.endsWith('z') ? `${k}'` : `${k}s`} Verschwiegenheit ist Verlass.`) },
  ehrlich: { factor: 0.4, text: (k, neg) => (neg ? `${k} sagt nicht immer die Wahrheit.` : `${k} sagt, was stimmt.`) },
  ueberarbeitung: { factor: 0.25, text: () => 'Ich sollte mich nicht überarbeiten, sonst werde ich krank.' },
  tratsch: { factor: 0.5, text: (k, neg) => (neg ? `${k} erzählt Dinge, die nicht stimmen.` : `${k} erzählt verlässliche Dinge.`) },
};

export const initLearnFields = (n) => { n.lessons ??= []; n.lessonSeq ??= 0; n.lessonCool ??= {}; n.hearsay ??= []; n.kindCount ??= 0; };
export const findLesson = (n, kind, key) => n.lessons?.find((l) => l.kind === kind && l.key === key) ?? null;
export const lessonWeight = (n, kind, key) => findLesson(n, kind, key)?.weight ?? 0;
export const lessonText = (l) => LESSONS[l.kind].text(l.key, l.weight < 0);
export const strongest = (n, k = 6) => [...(n.lessons ?? [])].sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight)).slice(0, k);
export const strengthDots = (l) => { const c = Math.min(3, Math.ceil(Math.abs(l.weight) * 3 - 1e-9)); return '●'.repeat(c) + '○'.repeat(3 - c); };

// Erfahrung → Lehre anlegen oder verstärken (kleiner werdende Schritte) bzw. abschwächen/umkehren
export function learn(n, { kind, key, good, t, source = null }) {
  initLearnFields(n);
  const dir = good ? 1 : -1;
  let l = findLesson(n, kind, key), isNew = !l, flipped = false;
  if (!l) {
    l = { id: ++n.lessonSeq, kind, key, text: '', weight: dir * STEP, count: 1, t, since: t, source };
    n.lessons.push(l);
  } else if (Math.sign(l.weight) === dir) {
    l.weight = clamp(l.weight + dir * (1 - Math.abs(l.weight)) * STEP, -1, 1); l.count++; l.t = t; l.source = source;
  } else {
    const before = Math.sign(l.weight);
    l.weight = clamp(l.weight + dir * BACK, -1, 1);
    if (Math.sign(l.weight) === dir) { flipped = before !== 0; l.count = 1; l.since = t; l.t = t; l.source = source; }
  }
  l.text = lessonText(l);
  if (n.lessons.length > MAX_LESSONS) { // die schwächste (außer der neuen) vergessen
    const weakest = n.lessons.filter((x) => x !== l).sort((a, b) => Math.abs(a.weight) - Math.abs(b.weight) || a.t - b.t)[0];
    n.lessons.splice(n.lessons.indexOf(weakest), 1);
  }
  return { lesson: l, isNew, flipped };
}

// Jede Nacht verblasst Gelerntes ein wenig (nachtragende Bewohner behalten länger); Schwaches fällt weg.
export function fadeLessons(n, days = 1) {
  const f = (1 - (FADE * (1 - clamp(((n.age ?? 30) - 30) / 80, 0, 0.5))) / (n.grudge || 1)) ** days; // mit dem Alter verblasst Gelerntes langsamer
  for (const l of n.lessons ?? []) { l.weight *= f; l.text = lessonText(l); }
  if (n.lessons) n.lessons = n.lessons.filter((l) => Math.abs(l.weight) >= MIN);
}

// ---------- Wirkung auf Entscheidungen ----------
// Verschiebung des Nutzenwerts einer Handlung: { v, lesson } (lesson = die wichtigste beteiligte Lehre).
// ctx: { hour, hunger, working }
export function scoreBias(n, action, ctx = {}) {
  const out = [], add = (kind, key, ok = true) => { const l = ok && findLesson(n, kind, key); if (l) out.push({ lesson: l, v: l.weight * LESSONS[kind].factor }); };
  if (action === 'relax' || action === 'social') add('ort', action);
  if (action === 'eat') add('vorsorge-essen', 'eat', ctx.hunger < 55);
  if (action === 'sleep') add('vorsorge-schlaf', 'sleep', ctx.hour >= 21);
  if (action === 'work') add('vorsorge-geld', 'work', !!ctx.working);
  if (action === 'greet') add('fremder', 'Du', lessonWeight(n, 'fremder', 'Du') > 0);
  const top = out.sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0];
  return { v: out.reduce((s, x) => s + x.v, 0), lesson: top?.lesson ?? null };
}
export const wishBias = (n, who) => lessonWeight(n, 'verlass', who) * LESSONS.verlass.factor + lessonWeight(n, 'korb', who) * LESSONS.korb.factor; // Lust, jemanden einzuladen
export const acceptBias = (n, who) => lessonWeight(n, 'verlass', who) * LESSONS.verlass.factor; // Bereitschaft, die Einladung anzunehmen
export const avoidDistance = (n) => 110 + 60 * Math.max(0, -lessonWeight(n, 'fremder', 'Du')); // ab wann man dem Spieler ausweicht
export const gossipTrust = (n, teller) => 1 - LESSONS.tratsch.factor * Math.max(0, -lessonWeight(n, 'tratsch', teller)); // Faktor auf Gerüchte von teller

// ---------- Gerüchte prüfen ----------
// Wer etwas über x gehört hat, merkt es sich. Erlebt er x später selbst anders, war der Erzähler unzuverlässig.
export function hear(n, { from, about, sign, t }) {
  initLearnFields(n);
  n.hearsay = n.hearsay.filter((h) => !(h.from === from && h.about === about));
  n.hearsay.push({ from, about, sign, t });
  if (n.hearsay.length > HEARSAY_KEEP) n.hearsay.shift();
}
// Gibt die Erzähler zurück, deren Gerücht über `about` dem eigenen Erlebnis widerspricht; die Gerüchte über about sind danach erledigt.
export function wrongTellers(n, about, good, t) {
  const wrong = (n.hearsay ?? []).filter((h) => h.about === about && h.sign === (good ? -1 : 1) && t - h.t < HEARSAY_AGE).map((h) => h.from);
  if (n.hearsay) n.hearsay = n.hearsay.filter((h) => h.about !== about);
  return [...new Set(wrong)];
}
