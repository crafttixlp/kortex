// Aufträge des Kerns in der Ansicht (Minimum aus Etappe H1 des Konzepts docs/KONZEPT-MINECRAFT-HANDELN.md, Abschnitt 3.1 und 3.2).
// Rein: kein Mineflayer, keine Uhr außer jetzt(). Gleicht je Figur `stand.bewohner[].auftrag` mit dem ab, was gerade läuft:
//   neu → starten, gleich → weiterlaufen lassen, weg (oder anderer Auftrag) → abbrechen, länger als 3 echte Minuten → abbrechen (Grund `zeit`).
// Ein Auftrag je Bot. Heute führt die Ansicht nur `bauen` aus; jede andere Art ergibt `unmoeglich` mit Grund `noch_nicht`.
// Das Ergebnis (`getan`, Konzept 3.2) wird hier nur angelegt und an melde() gegeben. TODO H1: als `getan` an den Kern senden.
export const ZEITLIMIT_MS = 180_000; // ein Auftrag dauert höchstens 3 echte Minuten
export const MAX_GLEICHZEITIG = 4; // höchstens so viele Aufträge laufen gleichzeitig in der Ansicht (Server-Last, Konzept 3.1)
export const WIEDER_MS = 30_000; // ein nicht geglückter Auftrag mit derselben id wird frühestens nach so langer Pause noch einmal versucht
export const AUSGEFUEHRT = new Set(['bauen']);
export const AUSGAENGE = ['erfolg', 'teil', 'fehlschlag', 'unmoeglich', 'abgebrochen'];

const text = (v) => typeof v === 'string' && v.length > 0 && v.length <= 80;
export const gueltig = (a) => (a && typeof a === 'object' && text(a.id) && text(a.art) ? a : null);

// Reiner Vergleich: was läuft (l = { id } oder null) gegen das, was der Kern jetzt will (a oder null)
export function vergleiche(l, a) {
  const g = gueltig(a);
  if (!l) return g ? 'neu' : 'nichts';
  if (!g) return 'weg';
  return l.id === g.id ? 'gleich' : 'wechsel';
}

// Ergebnis nach Konzept 3.2 (ohne `typ`-Zwang an den Absender): unbekannte Ausgänge werden zu `fehlschlag`, Listen gekürzt.
export function getanVon(auftrag, r, { wer = null, dauer = 0 } = {}) {
  const liste = (l) => (Array.isArray(l) ? l.filter((x) => x && text(x.name) && Number.isFinite(x.anzahl)).slice(0, 36).map((x) => ({ name: x.name, anzahl: x.anzahl })) : []);
  return {
    typ: 'getan', id: auftrag.id, wer, art: auftrag.art,
    ausgang: AUSGAENGE.includes(r?.ausgang) ? r.ausgang : 'fehlschlag',
    menge: Number.isFinite(r?.menge) ? r.menge : 0, verbraucht: liste(r?.verbraucht),
    gruende: [...new Set((Array.isArray(r?.gruende) ? r.gruende : []).filter(text))].slice(0, 8), dauer: Math.max(0, Math.round(dauer)),
  };
}

export function erzeugeAuftraege({ jetzt = () => Date.now(), melde = () => {}, zeitlimitMs = ZEITLIMIT_MS, maxGleichzeitig = MAX_GLEICHZEITIG, wiederMs = WIEDER_MS } = {}) {
  const laufend = new Map(); // Figur-id → { id, art, start, stoppt, grund }
  const fertig = new Map(); // Figur-id → { id, bis } (zuletzt erledigter Auftrag; nicht gleich noch einmal starten)

  function stoppe(f, l, grund) {
    l.stoppt = true; l.grund = grund;
    try { f.bot?.abbrechen?.(); } catch { /* egal */ }
  }
  function abschluss(f, l, auftrag, r) {
    if (laufend.get(f.id) === l) laufend.delete(f.id);
    f.beschaeftigt = false; f.ziel = null;
    const g = getanVon(auftrag, l.stoppt ? { ...r, ausgang: 'abgebrochen', gruende: [l.grund, ...(r?.gruende ?? [])] } : r, { wer: f.id, dauer: jetzt() - l.start });
    fertig.set(f.id, { id: auftrag.id, bis: g.ausgang === 'erfolg' ? Infinity : jetzt() + wiederMs });
    melde(g, f);
  }

  // Ein Abgleich für eine Figur (bei jedem Stand). Gibt zurück, was geschah: 'nichts' | 'neu' | 'gleich' | 'weg' | 'wechsel' | 'zeit' | 'wartet' | 'fertig' | 'unmoeglich' | 'besetzt'.
  // optionen wird dem Bot beim Start gegeben (z. B. { karte }).
  function abgleich(f, auftrag, optionen = {}) {
    const t = jetzt(), l = laufend.get(f.id), a = gueltig(auftrag), was = vergleiche(l, a);
    if (!a) fertig.delete(f.id); // derselbe Auftrag darf nach dem Verschwinden wieder kommen
    if (l) {
      if (was === 'weg' || was === 'wechsel') { if (!l.stoppt) stoppe(f, l, was === 'weg' ? 'weg' : 'ersetzt'); return was === 'wechsel' ? 'wartet' : 'weg'; }
      if (!l.stoppt && t - l.start > zeitlimitMs) { stoppe(f, l, 'zeit'); return 'zeit'; }
      return 'gleich';
    }
    if (!a) return 'nichts';
    const letzt = fertig.get(f.id);
    if (letzt && letzt.id === a.id && t < letzt.bis) return 'fertig';
    if (!AUSGEFUEHRT.has(a.art)) { // andere Arten kann die Ansicht noch nicht
      fertig.set(f.id, { id: a.id, bis: Infinity });
      melde(getanVon(a, { ausgang: 'unmoeglich', gruende: ['noch_nicht'] }, { wer: f.id }), f);
      return 'unmoeglich';
    }
    if (!f.bot?.fuehreAuftrag || f.beschaeftigt || laufend.size >= maxGleichzeitig) return 'besetzt'; // übt der Bot gerade o. ä.
    const neu = { id: a.id, art: a.art, start: t, stoppt: false, grund: null };
    laufend.set(f.id, neu); f.beschaeftigt = true; f.ziel = null;
    let p;
    try { p = Promise.resolve(f.bot.fuehreAuftrag(a, { ...optionen, zeitlimitMs })); } catch (err) { p = Promise.reject(err); }
    p.then((r) => r, () => ({ ausgang: 'fehlschlag', gruende: ['fehler'] })).then((r) => abschluss(f, neu, a, r));
    return 'neu';
  }
  const laeuft = (figurId) => laufend.get(figurId)?.id ?? null;
  return { abgleich, laeuft, anzahl: () => laufend.size };
}
