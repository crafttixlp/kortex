// Ereignisprotokoll. Grundsatz des Projekts: Jedes Ereignis hat einen Urheber und einen Grund.
// "cause" verweist auf das Ereignis, das dieses ausgelöst hat, so entsteht die Ursachenkette.
const MAX_EVENTS = 2000;
// Beim Beschneiden gehen zuerst die ältesten handlung-Ereignisse, dann die ältesten gespraech-Ereignisse, erst danach andere
// (jeweils das älteste zuerst). So bleiben seltene Ereignisse deutlich länger als die rund 30 Tage, die das Protokoll sonst reicht.
const TRIM_ORDER = ['tief-deutung', 'tief-nachteulen', 'tief-anpassung', 'tief-einladung', 'tief-gespraech', 'tief-fragt-nach', 'tief-wortwandel', 'tief-wendung', 'handlung', 'gespraech', 'groll-vergangen', 'krise-phase', 'tagesbeginn', 'beistand', 'wiedersehen', 'frage', 'brief', 'aussenseiter', 'neugier', 'freundschaft', 'kreis-ende', 'werk', 'lied-vorgetragen', 'einbezogen', 'wandel', 'spitzname', 'charakterwandel', 'kreis', 'tagesform', 'langeweile', 'dinge-warten', 'dinge-probiert', 'koerper-dunkel', 'koerper-kaelte', 'koerper-rueckzug', 'koerper-schmerz', 'koerper-hilfe', 'dinge-lieblingsding', 'koerper-lieblingsort', 'dinge-streit', 'ding-welt', 'vorbild-naehe', 'unterricht', 'werk-urteil', 'werk-lob', 'werk-spott', 'buch-gelesen', 'reise', 'reise-zurueck', 'ernte', 'feuer', 'vorrat-verdorben', 'vorrat-bitte', 'vorrat-absage', 'bau-absage', 'bau-vorschlag', 'bau-mittel', 'bau-einsatz', 'bau-zusage', 'bau-streit', 'bau-aufgegeben', 'bau-start', 'vorrat-teilen', 'vorrat-sorge', 'feiertag-vorschlag', 'feiertag-vergessen', 'jahreszeit', 'erster-schnee', 'bau-wunsch', 'bau-gescheitert', 'feiertag-wieder', 'bau-fertig', 'feiertag-neu', 'nachbar-haltung', 'schule-eroeffnet', 'schule-ende', 'buch-geschrieben', 'kunstwerk', 'vorbild-bewundert', 'vorbild-enttaeuscht', 'gewohnheit-bemerkt', 'gewohnheit-vermisst', 'stammplatz', 'andenken-erinnert', 'wettbewerb-zusage', 'gast-begruessung', 'gewohnheit-aufgegeben', 'gewissen-verdraengt', 'gast-erzaehlt', 'andenken-neu', 'gewohnheit', 'schuld', 'wettbewerb-ausgerichtet', 'rivalitaet', 'gestaendnis-gewuerdigt', 'stress-abgebaut', 'angst', 'heimweh-vorbei', 'sitte-ermahnt', 'sitte-verletzt', 'erzaehlt', 'wert-verletzt', 'werte-gemeinsam', 'haus-streit', 'haus-hilft', 'gruppendruck', 'durchschaut', 'taktik', 'stille-wirkung', 'nimmt-nur', 'protzt', 'verbirgt-wohlstand', 'drueckt-sich', 'nicht-eingeladen', 'vermittlung-gescheitert', 'rat-einig', 'rat-gespalten', 'glaubensstreit', 'ort-missachtet', 'aberglaube', 'brauch-bewahrt', 'brauch-erneuert', 'entlastet', 'verdacht', 'erzaehler', 'zusage-erfuellt', 'zusage-gebrochen', 'aushandeln', 'sorge-bemerkt', 'stress-hoch', 'heimweh', 'vorurteil', 'vorurteil-abgebaut', 'angst-ueberwunden', 'mithoeren', 'gruppe', 'zettel-gelesen', 'mithoeren-missverstanden', 'mithoeren-betroffen', 'partei', 'zettel', 'zettel-da', 'zettel-antwort', 'lauschen', 'belauscht', 'selbstgespraech', 'gespraech-enttaeuscht', 'erinnerung-ausgeloest', 'kernerinnerung', 'erinnerung-falsch', 'vorsatz', 'vorsatz-gehalten', 'vorsatz-gebrochen', 'faustregel', 'faustregel-korrigiert', 'lehre-gehoert', 'selbsterkenntnis', 'lernphase', 'rueckmeldung', 'erster-eindruck', 'vernachlaessigt', 'ritual-fest', 'ritual-ausgefallen', 'versoehnung-stufe', 'freunde-eifersucht', 'ungleiche-beziehung', 'loyalitaetskonflikt', 'bester-freund-verloren', 'bester-freund', 'durststrecke-aufgegeben', 'ausruestung-gekauft', 'kombination', 'durchbruch', 'vorhaben-gegruendet', 'gemeinschaft-gescheitert', 'vorhaben-vollendet', 'erfindung-entdeckt', 'legende-entstanden', 'verein-treffen', 'verein-ausgefallen', 'hilfe-abgelehnt', 'hilfe-bitte', 'aushang-antwort', 'rivalitaet-stichelei', 'kreis-aufgelockert', 'kreis-zugehoert', 'kreis-vorschlag', 'stammtisch', 'dorfdienst-aufgefallen', 'einladung-abgelehnt', 'besuch-ausgefallen', 'generation-reibung', 'abschied-reise', 'willkommen-zurueck', 'museum-besuch', 'nachtrunde', 'nacht-anvertraut', 'trend-uebernimmt', 'ort-geschichte', 'ironie-woertlich', 'schweigt', 'dorfwort-gelernt', 'tagebuch-gelesen', 'unglueck-hilfe', 'missverstaendnis-geklaert', 'ausflug', 'museum-stueck', 'trend-vorbei', 'unglueck-gedrueckt', 'missverstaendnis-kraenkung', 'tagebuch-bemerkt', 'raetsel-vergessen', 'dorfsprache-angekommen', 'unglueck-ende', 'erw-weltfrage-gehoert', 'erw-weltfrage', 'erw-selbstfrage', 'erw-wunsch', 'erw-wundert', 'erw-anstoss', 'erw-erlebnis', 'routine-bruch', 'erw-ermutigt', 'erw-wagt', 'erw-stufe', 'trost-scheitern', 'spott-scheitern', 'neuer-anlauf', 'rueckzug-scheitern', 'neid-geschenk', 'neid-vorwurf', 'jahr-uneinig', 'ort-benannt', 'jahr-benannt', 'tief-haltung', 'tief-einsam-ende', 'tief-tabubruch', 'tief-einsam', 'tief-schule', 'tief-tabu-gebrochen', 'tief-tabu', 'wetter', null]; // Wetter und Tagesform sind flüchtig: sie gehen vor Ereignissen mit Folgen
const FRESH = 80; // die jüngsten Ereignisse bleiben unangetastet: ihre Folgen entstehen meist im selben Tick und brauchen sie als Ursache

export const URHEBER_NATUR = 'Natur';
export const URHEBER_SPIELER = 'Du';

export function emit(state, { type, actor, reason, text, cause = null, about = null }) {
  if (!actor) throw new Error(`Ereignis "${type}" ohne Urheber`);
  if (!reason) throw new Error(`Ereignis "${type}" ohne Grund`);
  // Eine Ursache, die schon beschnitten wurde, wird nicht als Verweis ins Leere gespeichert: die Kette endet dann hier.
  if (cause != null && state.events.length >= MAX_EVENTS && !findEvent(state, cause)) cause = null; // (voll heißt: es wird schon beschnitten)
  const ev = { id: state.nextEventId++, t: state.t, type, actor, reason, text, cause, about };
  state.events.push(ev);
  if (state.events.length > MAX_EVENTS) trim(state.events);
  return ev.id;
}

// Garantie: Ein Ereignis, auf das ein behaltenes Ereignis per cause zeigt, wird nie entfernt, auch nicht über mehrere Glieder.
// Jede Ursache eines behaltenen Ereignisses lässt sich daher auflösen. Fehlte die Ursache schon beim Entstehen (sie war früher
// beschnitten worden, weil damals noch niemand auf sie zeigte), speichert emit() keinen Verweis ins Leere, sondern null.
// Nur wenn alle Ereignisse gebraucht werden, geht das älteste; dann verlieren seine Nachfolger ihre Ursache (null).
function trim(events) {
  const needed = new Set();
  for (const e of events) { if (e.cause != null) needed.add(e.cause); if (e.keep) needed.add(e.id); } // keep: Gründungsereignisse lebender Glauben
  while (events.length > MAX_EVENTS) {
    let i = -1;
    for (const type of TRIM_ORDER) {
      i = events.findIndex((e, k) => k < events.length - FRESH && (type === null || e.type === type) && !needed.has(e.id));
      if (i >= 0) break;
    }
    if (i < 0) { // alles wird gebraucht: das älteste geht, Verweise darauf werden gelöst
      const [gone] = events.splice(Math.max(0, events.findIndex((e) => !e.keep)), 1);
      for (const e of events) if (e.cause === gone.id) e.cause = null;
    } else events.splice(i, 1);
  }
}

// Die Ereignisse liegen nach id aufsteigend; daher Halbierungssuche.
export function findEvent(state, id) {
  if (id == null) return null;
  const ev = state.events; let lo = 0, hi = ev.length - 1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (ev[m].id === id) return ev[m]; if (ev[m].id < id) lo = m + 1; else hi = m - 1; }
  return null;
}

// Verfolgt ein Ereignis über seine Ursachen zurück, jüngstes zuerst.
export function causeChain(state, id, maxDepth = 20) {
  const chain = [];
  let ev = findEvent(state, id);
  while (ev && chain.length < maxDepth) {
    chain.push(ev);
    ev = findEvent(state, ev.cause);
  }
  return chain;
}
