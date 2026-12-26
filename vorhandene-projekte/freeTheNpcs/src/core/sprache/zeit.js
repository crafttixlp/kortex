// Zeitangaben aus echten Zeitabständen: "vorhin", "gestern Abend", "vorgestern", "letzte Woche".
const DAY = 1440;
export const ZAHLWORT = ['null', 'einem', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
export const stundeVon = (t) => Math.floor((((t % DAY) + DAY) % DAY) / 60);
export const tagVon = (t) => Math.floor(t / DAY);
// Tageszeit für Grüße
export const tageszeit = (t) => { const h = stundeVon(t); return h < 5 ? 'nacht' : h < 11 ? 'morgen' : h < 14 ? 'mittag' : h < 18 ? 'tag' : h < 22 ? 'abend' : 'nacht'; };

// Wann war damals, von jetzt aus gesehen? Gibt eine Zeitangabe ohne Satzzeichen.
export function wann(jetzt, damals) {
  const d = tagVon(jetzt) - tagVon(damals), h = stundeVon(damals);
  if (d <= 0) return jetzt - damals < 100 ? 'vorhin' : h < 11 && stundeVon(jetzt) >= 12 ? 'heute Morgen' : 'heute';
  if (d === 1) return h >= 18 ? 'gestern Abend' : h < 10 ? 'gestern früh' : 'gestern';
  if (d === 2) return 'vorgestern';
  if (d <= 6) return `vor ${ZAHLWORT[d]} Tagen`;
  if (d <= 13) return 'letzte Woche';
  if (d <= 27) return 'vor ein paar Wochen';
  return 'vor langer Zeit';
}
// Wie lange schon nicht gesehen (für den Gruß): null, wenn es nicht auffällt
export function pause(jetzt, zuletzt) {
  if (zuletzt == null) return null;
  const d = (jetzt - zuletzt) / DAY;
  return d >= 7 ? 'eine Ewigkeit' : d >= 3 ? 'ein paar Tage' : d >= 1.5 ? 'zwei Tage' : null;
}
