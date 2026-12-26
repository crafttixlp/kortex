// Minecraft: der Tod eines Bewohners (Protokoll 4, Nachricht "tod"). Reine Funktionen, ohne Server getestet in ../tests/minecraft-tod.test.js.
// Der Bot des Verstorbenen soll vom Server verschwinden; die anderen Bewohner bleiben unberührt. Unbekannte Felder werden ignoriert.

// Nachricht { typ: 'tod', id, name, alter, ereignis, text } -> { id, name, alter, ereignis, text } oder null
export function deuteTod(m) {
  if (!m || m.typ !== 'tod' || !Number.isInteger(m.id) || typeof m.name !== 'string' || !m.name) return null;
  return { id: m.id, name: m.name.slice(0, 40), alter: Number.isInteger(m.alter) ? m.alter : null, ereignis: m.ereignis ?? null, text: typeof m.text === 'string' ? m.text.slice(0, 160) : null };
}
// Eine Zeile für den Chat: ruhig, ohne zu behaupten, was jemand empfindet
export function abschiedZeile(t) {
  return t.text ?? `${t.name} ist gestorben${t.alter != null ? ` (${t.alter} Jahre)` : ''}.`;
}
// Welche Figuren (Map id -> Figur) müssen abgemeldet werden, wenn diese Bewohner gestorben sind? Gibt die ids zurück.
export function zuEntfernen(figuren, toteIds) {
  return [...figuren.keys()].filter((id) => toteIds.includes(id));
}
