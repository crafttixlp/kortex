// Zusammenleben 14a: Brücke. Nachricht zusammen streng geprüft, Protokollfassung bleibt 4, hallo.zusammen und einstellung zusammen, der Spieler hängt aus, tritt bei und gründet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { erzeugeWelt, anwenden, hallo, PROTOKOLL_VERSION } from '../src/bruecke/protokoll.js';
import { advance } from '../src/core/sim.js';
import { VEREIN_ARTEN, anhaenger } from '../src/core/zus-verein.js';
import { causeChain } from '../src/core/events.js';

const DAY = 1440;

test('Protokollfassung bleibt 4; hallo.zusammen und einstellung zusammen; vor der Eingewöhnung und bei aus gibt es klare Fehler', () => {
  assert.equal(PROTOKOLL_VERSION, 4);
  const w = erzeugeWelt({ seed: 3 });
  assert.equal(hallo(w.state).zusammen, 'an');
  const jung = anwenden(w, { typ: 'zusammen', art: 'aushaengen', aushang: 'einladung', text: 'Fest am Marktplatz' });
  assert.equal(jung.typ, 'fehler');
  const e = anwenden(w, { typ: 'einstellung', zusammen: 'aus' }); assert.equal(e.zusammen, 'aus'); assert.equal(hallo(w.state).zusammen, 'aus');
  assert.equal(anwenden(w, { typ: 'zusammen', art: 'liste' }).typ, 'fehler');
  assert.equal(anwenden(w, { typ: 'einstellung', zusammen: 'vielleicht' }).typ, 'fehler');
  assert.equal(anwenden(w, { typ: 'einstellung', zusammen: 'an' }).zusammen, 'an');
});

test('zusammen: Liste, Aushang, Beitreten, Austreten, Gründen; Fehler ändern nichts; der Aushang ist ein Ereignis des Spielers mit Grund', () => {
  const w = erzeugeWelt({ seed: 3 }); advance(w.state, 100 * DAY);
  const l = anwenden(w, { typ: 'zusammen', art: 'liste' });
  assert.equal(l.typ, 'zusammen'); assert.ok(Array.isArray(l.vereine) && Array.isArray(l.aushaenge));
  const vor = JSON.stringify(w.state);
  for (const m of [
    { typ: 'zusammen', art: 'quatsch' }, { typ: 'zusammen' }, { typ: 'zusammen', art: 'liste', fremd: 1 }, { typ: 'zusammen', art: 'beitreten' }, { typ: 'zusammen', art: 'beitreten', id: 1.5 },
    { typ: 'zusammen', art: 'beitreten', id: 99999 }, { typ: 'zusammen', art: 'austreten', id: 99999 }, { typ: 'zusammen', art: 'gruenden' }, { typ: 'zusammen', art: 'gruenden', hobby: 'unfug' },
    { typ: 'zusammen', art: 'aushaengen' }, { typ: 'zusammen', art: 'aushaengen', aushang: 'unfug', text: 'x' }, { typ: 'zusammen', art: 'aushaengen', aushang: 'gesuch' }, { typ: 'zusammen', art: 'aushaengen', aushang: 'gesuch', text: '   ' },
  ]) assert.equal(anwenden(w, m).typ, 'fehler', JSON.stringify(m));
  assert.equal(JSON.stringify(w.state), vor);
  const a = anwenden(w, { typ: 'zusammen', art: 'aushaengen', aushang: 'einladung', text: 'Spieleabend am Marktplatz, alle sind eingeladen' });
  assert.equal(a.typ, 'zusammen'); assert.ok(a.ereignis != null && a.aushaenge.some((x) => x.von === 'Du'));
  const ev = w.state.events.find((x) => x.id === a.ereignis); assert.equal(ev.actor, 'Du'); assert.ok(ev.reason);
  anwenden(w, { typ: 'zusammen', art: 'aushaengen', aushang: 'angebot', text: 'Ich helfe beim Tragen' });
  assert.equal(anwenden(w, { typ: 'zusammen', art: 'aushaengen', aushang: 'gesuch', text: 'Zu viele' }).typ, 'fehler', 'höchstens zwei Aushänge des Spielers');
  const v = w.state.zus.vereine.find((x) => !x.m.includes('Du'));
  if (v) {
    const b = anwenden(w, { typ: 'zusammen', art: 'beitreten', id: v.id }); assert.equal(b.typ, 'zusammen'); assert.ok(v.m.includes('Du'));
    assert.equal(anwenden(w, { typ: 'zusammen', art: 'beitreten', id: v.id }).typ, 'fehler');
    assert.equal(causeChain(w.state, b.id).length >= 1, true);
    assert.equal(anwenden(w, { typ: 'zusammen', art: 'austreten', id: v.id }).typ, 'zusammen'); assert.ok(!v.m.includes('Du'));
  }
  const frei = Object.keys(VEREIN_ARTEN).find((art) => !w.state.zus.vereine.some((x) => x.art === art) && w.state.npcs.filter((n) => anhaenger(n, art)).length >= 3);
  if (frei && w.state.zus.vereine.length < 4) {
    const g = anwenden(w, { typ: 'zusammen', art: 'gruenden', hobby: frei });
    if (g.typ === 'zusammen') { const nv = w.state.zus.vereine.find((x) => x.id === g.verein); assert.equal(nv.vors, 'Du'); assert.ok(nv.m.length >= 3 && nv.m.includes('Du')); }
  }
});
