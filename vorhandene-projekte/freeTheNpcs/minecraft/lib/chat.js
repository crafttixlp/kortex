// Chat zwischen Minecraft und Kern: Absicht erkennen, Bot-Namen bilden, Sprechblasen bremsen. Reine Funktionen.

export const MAX_CHAT = 250; // Minecraft erlaubt 256 Zeichen je Nachricht

// Befehle mit Ausrufezeichen am Anfang legen die Absicht fest, sonst wird sie aus dem Text geraten.
const BEFEHLE = { hallo: 'gruss', gruss: 'gruss', plaudern: 'plaudern', lob: 'kompliment', kompliment: 'kompliment', frage: 'frage', sorry: 'entschuldigung', entschuldigung: 'entschuldigung', spott: 'spott' };
const MUSTER = [
  ['entschuldigung', /\b(sorry|entschuldig\w*|verzeih\w*|tut mir leid)\b/i],
  ['gruss', /^\s*(hallo|hi|hey|moin|servus|guten (morgen|tag|abend)|grüß dich|gruezi|na)\b/i],
  ['kompliment', /\b(toll|schön|super|klasse|gut gemacht|danke|nett|mag dich|lieb)\w*/i],
  ['frage', /\?\s*$|^\s*(wer|wie|was|wo|wann|warum|wieso|weshalb|hast|bist|kannst|magst|willst)\b/i],
];

// Text des Spielers → { absicht, text } oder ein Befehl { befehl, wert }.
export function deuteChat(nachricht) {
  const roh = String(nachricht ?? '').trim();
  if (!roh) return null;
  const m = roh.match(/^!(\w+)\s*(.*)$/s);
  if (m) {
    const wort = m[1].toLowerCase();
    if (BEFEHLE[wort]) return { absicht: BEFEHLE[wort], text: m[2].trim() || null };
    if (wort === 'tempo') return { befehl: 'tempo', wert: /^\d+([.,]\d+)?$/.test(m[2].trim()) ? Number(m[2].trim().replace(',', '.')) : null }; // ohne gültige Zahl: null (nicht 0 = Pause)
    if (wort === 'info') return { befehl: 'info' };
    if (wort === 'hilfe') return { befehl: 'hilfe' };
    if (['zeig', 'fertig', 'das', 'mlg'].includes(wort)) return { befehl: wort, wert: m[2].trim() }; // Entdecken: lernen.js
    return { befehl: 'unbekannt', wert: wort };
  }
  for (const [absicht, re] of MUSTER) if (re.test(roh)) return { absicht, text: roh };
  return { absicht: 'plaudern', text: roh };
}

export const HILFE = 'Schreib einfach in den Chat, wenn ein Bewohner nah ist. Vorne angestellt geht auch: !hallo, !plaudern, !lob, !frage, !sorry, !spott. Dazu !info (über den Nächsten) und !tempo 0/1/4/12/60. Beibringen: !das <Name>, !zeig <Name> … !fertig, !mlg.';

const UMLAUT = { ä: 'ae', ö: 'oe', ü: 'ue', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ß: 'ss' };
// Minecraft-Namen: 3 bis 16 Zeichen aus A-Z, a-z, 0-9 und _. Doppelte bekommen eine Nummer.
export function botName(name, vergeben = new Set(), vorsilbe = '') {
  let n = (vorsilbe + String(name ?? '')).replace(/[äöüÄÖÜß]/g, (c) => UMLAUT[c]).normalize('NFD').replace(/[^A-Za-z0-9_]/g, '');
  if (!n) n = 'Bewohner';
  n = n.slice(0, 16);
  while (n.length < 3) n += '_';
  let kandidat = n, i = 2;
  while (vergeben.has(kandidat.toLowerCase())) { const s = String(i++); kandidat = n.slice(0, 16 - s.length) + s; }
  vergeben.add(kandidat.toLowerCase());
  return kandidat;
}

// Kürzt auf eine Chatzeile und entfernt Steuerzeichen und Minecraft-Farbcodes; ein führender "/" würde als Befehl gelten.
export function chatZeile(text) {
  let t = String(text ?? '').replace(/§.?/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  while (t.startsWith('/')) t = t.slice(1).trimStart();
  return t.length > MAX_CHAT ? `${t.slice(0, MAX_CHAT - 1)}…` : t;
}

// Bremse gegen Chat-Flut (Minecraft wirft Vielschreiber hinaus): je Schlüssel höchstens eine Nachricht je abstandMs.
export function erzeugeBremse(abstandMs) {
  const zuletzt = new Map();
  return (schluessel, jetzt) => {
    const t = zuletzt.get(schluessel);
    if (t != null && jetzt - t < abstandMs) return false;
    zuletzt.set(schluessel, jetzt); return true;
  };
}
