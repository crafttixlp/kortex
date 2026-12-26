// Berufe im Dorf als Daten (Lohnfaktor je Stufe, Arbeitsort, hilfreiche Hobbys) und das Karriereziel für inner.js.
// Reine Daten und kleine Rechnungen, ohne Zufall; importiert nichts.
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// Wie die Zuzüge (ZUZUG_START) kommen Krankheit, Aufstieg und Tierhaltung erst, wenn sich das Dorf eingelebt hat: davor läuft der Alltag wie zuvor
export const EINLEBEN_TAGE = 60;
export const eingelebt = (state) => state.t >= EINLEBEN_TAGE * 1440;

// ort = Ort der Handlung "arbeiten"; platz = wie viele Stellen es dort gibt; helfer = Hobbys, die für den Beruf nützlich sind
export const BERUFE = {
  buero: { ort: 'buero', arbeitgeber: 'Büro', titel: ['Aushilfe im Büro', 'Bürokraft', 'Sachbearbeitung', 'Büroleitung'], lohn: [1, 1.1, 1.2, 1.3], helfer: ['lesen', 'schach'], platz: 99 },
  baeckerei: { ort: 'baeckerei', arbeitgeber: 'Bäckerei', titel: ['Backhilfe', 'Backkraft', 'Backprofi', 'Backleitung'], lohn: [0.95, 1.05, 1.15, 1.25], helfer: ['backen'], platz: 2 },
  garten: { ort: 'park', arbeitgeber: 'Gemeindegarten', titel: ['Gartenhilfe', 'Gartenkraft', 'Gartenpflege', 'Gartenleitung'], lohn: [0.95, 1.05, 1.15, 1.25], helfer: ['gaertnern'], platz: 2 },
};
// Eigene Stände auf dem Marktplatz: Hobby → Name und Ware (die Waren kennt auch der Handel, siehe economy.js)
export const STAENDE = {
  angeln: { name: 'Fischstand', ware: 'Fisch' }, gaertnern: { name: 'Blumenstand', ware: 'Blumen' },
  backen: { name: 'Backstand', ware: 'Kuchen' }, zeichnen: { name: 'Zeichenstand', ware: 'Zeichnung' },
};
export const NEED_STUNDEN = [90, 200, 340]; // Arbeitsstunden bis zur nächsten Stufe
export const STAND_LOHN = 0.7, OHNE_STELLE_LOHN = 0.45; // Anteil des Stundenlohns; den Rest verdient ein Stand an Kunden
export const STELLEN_CAP = [99, 3, 2, 1]; // wie viele je Arbeitgeber auf Stufe 0, 1, 2, 3 sein dürfen

export const titelOf = (b) => (b.eigenes || !b.art ? b.name : BERUFE[b.art].titel[b.stufe]);
export const ortOf = (n) => n.beruf?.ort ?? 'buero';
// Lohnfaktor des Berufs (ohne Gesundheit)
export const berufLohn = (b) => (!b ? 1 : b.eigenes ? STAND_LOHN : !b.art ? OHNE_STELLE_LOHN : BERUFE[b.art].lohn[b.stufe]);
// Können für den Beruf, 0..100, aus den passenden Hobbys
export const helferKoennen = (n, b) => {
  const ids = b?.eigenes ? [b.hobby] : b?.art ? BERUFE[b.art].helfer : [];
  return Math.max(0, ...ids.map((id) => n.hobbies?.[id]?.skill ?? 0));
};
export const naechsteStufe = (b) => (b && b.art && !b.eigenes && b.stufe < 3 ? NEED_STUNDEN[b.stufe] : null);

// Karriereziel (siehe GOALS in inner.js): beruflich aufsteigen, aus Fleiß, Zufriedenheit und Stolz
export const KARRIERE = {
  days: 28, text: () => 'im Beruf aufsteigen',
  desire: (state, n) => {
    const b = n.beruf;
    if (!b || !b.art || b.eigenes || b.stufe >= 3 || (n.age ?? 30) < 18 || !eingelebt(state)) return null;
    return { v: 0.08 + (n.w.work - 1) * 0.3 + ((n.attitudes?.arbeit ?? 0) / 100) * 0.25 + ((b.zufrieden ?? 50) - 50) / 300 + (n.feelings.stolz / 100) * 0.2 + (b.stunden / NEED_STUNDEN[b.stufe]) * 0.4, target: null, value: b.stufe + 1,
      reason: `arbeitet als ${titelOf(b)} gern und will beruflich weiterkommen` };
  },
  prog: (state, n, g) => { const b = n.beruf; return !b || !b.art ? 0 : b.stufe >= g.value ? 1 : clamp((b.stunden ?? 0) / NEED_STUNDEN[Math.min(2, b.stufe)], 0, 1); },
  done: (state, n, g) => (n.beruf?.stufe ?? 0) >= g.value && !!n.beruf?.art, won: (state, n) => `ist jetzt ${titelOf(n.beruf)}`,
};

// Fester Streuwert 0..1 aus Name und Salz (ohne Zufallsstrom, damit der Start unverändert bleibt)
export const streu = (name, salz) => { let h = 2166136261; for (const c of `${name}|${salz}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000; };
