// Bauwerke des Jahreslaufs in Minecraft: reine Abbildung Bauwerk (Schlüssel aus src/core/bau-werk-katalog.js) → Blockliste.
// Hier wird nichts gebaut und kein Server gebraucht: die Funktion sagt nur, welche Blöcke wo (relativ zur Ecke) stünden.
// Der Kern meldet Bauwerk und Fortschritt (0..1) über die Dinge-Meldung (`bauwerk`, `fortschritt`); ein Bot kann später die Liste abarbeiten.

const rechteck = (block, x0, z0, x1, z1, y = 0) => { const l = []; for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) l.push({ dx: x, dy: y, dz: z, block }); return l; };
const saeule = (block, x, z, h, y0 = 0) => Array.from({ length: h }, (_, i) => ({ dx: x, dy: y0 + i, dz: z, block }));

const VORLAGEN = {
  bank: () => [{ dx: 0, dy: 0, dz: 0, block: 'oak_stairs' }, { dx: 1, dy: 0, dz: 0, block: 'oak_slab' }, { dx: 2, dy: 0, dz: 0, block: 'oak_stairs' }],
  brunnendach: () => [...saeule('oak_fence', 0, 0, 3), ...saeule('oak_fence', 2, 0, 3), ...saeule('oak_fence', 0, 2, 3), ...saeule('oak_fence', 2, 2, 3), ...rechteck('oak_slab', 0, 0, 2, 2, 3)],
  backofen: () => [...rechteck('bricks', 0, 0, 2, 1), ...rechteck('bricks', 0, 0, 2, 0, 1), { dx: 1, dy: 1, dz: 1, block: 'furnace' }, { dx: 1, dy: 2, dz: 1, block: 'bricks' }, { dx: 1, dy: 3, dz: 1, block: 'brick_wall' }],
  steg: () => [...rechteck('oak_planks', 0, 0, 0, 5), ...saeule('oak_fence', 0, 5, 2, -2), ...saeule('oak_fence', 0, 2, 2, -2)],
  spielgeraet: () => [...saeule('oak_log', 0, 0, 3), ...saeule('oak_log', 3, 0, 3), ...rechteck('oak_slab', 0, 0, 3, 0, 3), { dx: 1, dy: 2, dz: 0, block: 'chain' }, { dx: 1, dy: 1, dz: 0, block: 'oak_slab' }],
  schuppen: () => [...rechteck('oak_planks', 0, 0, 3, 3), ...rechteck('spruce_planks', 0, 0, 3, 0, 1), ...rechteck('spruce_planks', 0, 3, 3, 3, 1), ...saeule('barrel', 1, 1, 1, 1), ...saeule('chest', 2, 2, 1, 1), ...rechteck('spruce_slab', 0, 0, 3, 3, 3)],
};

export const BAUWERK_SCHLUESSEL = Object.keys(VORLAGEN);

// Eigene Bauwerke der Bewohner (src/core/bau-eigen.js, nur mit Eigensinn): der Kern meldet Grundform (`bauArt`) und Größe 1..3 (`bauGroesse`);
// die Vorlage hängt nur von beiden ab (kein Zufall). Gleiche Reihenfolge der Grundformen wie GRUNDFORMEN im Kern.
const ring = (block, w, y = 0) => { const l = []; for (let x = 0; x < w; x++) for (let z = 0; z < w; z++) if (x === 0 || z === 0 || x === w - 1 || z === w - 1) l.push({ dx: x, dy: y, dz: z, block }); return l; };
const EIGENE = {
  sitzplatz: (g) => [{ dx: 0, dy: 0, dz: 0, block: 'oak_stairs' }, ...Array.from({ length: g }, (_, i) => ({ dx: 1 + i, dy: 0, dz: 0, block: 'oak_slab' })), { dx: g + 1, dy: 0, dz: 0, block: 'oak_stairs' }],
  unterstand: (g) => { const w = g + 2; return [...[[0, 0], [w, 0], [0, w], [w, w]].flatMap(([x, z]) => saeule('oak_fence', x, z, 3)), ...rechteck('oak_slab', 0, 0, w, w, 3)]; },
  feuerstelle: (g) => { const w = 2 * g + 1; return [...ring('cobblestone', w), { dx: g, dy: 0, dz: g, block: 'campfire' }]; },
  werkplatz: (g) => { const w = g + 2; return [...rechteck('oak_planks', 0, 0, w - 1, 2), { dx: 0, dy: 1, dz: 1, block: 'crafting_table' }, ...(g >= 2 ? [{ dx: 1, dy: 1, dz: 1, block: 'anvil' }] : []), { dx: w - 1, dy: 1, dz: 1, block: 'barrel' }, { dx: 0, dy: 1, dz: 0, block: 'oak_fence' }, { dx: w - 1, dy: 1, dz: 0, block: 'oak_fence' }]; },
  spielplatz: (g) => { const w = g + 2; return [...rechteck('sand', 0, 0, w - 1, 2), ...saeule('oak_log', 0, 0, 3, 1), ...saeule('oak_log', w - 1, 0, 3, 1), ...rechteck('oak_slab', 1, 0, w - 2, 0, 3), { dx: 1, dy: 2, dz: 0, block: 'chain' }, { dx: 1, dy: 1, dz: 0, block: 'oak_slab' }]; },
  lager: (g) => { const w = g + 2; return [...rechteck('spruce_planks', 0, 0, w - 1, w - 1), ...[[0, 0], [w - 1, 0], [0, w - 1], [w - 1, w - 1]].flatMap(([x, z]) => saeule('oak_fence', x, z, 2, 1)), ...Array.from({ length: g }, (_, i) => ({ dx: 1 + i, dy: 1, dz: 1, block: i % 2 ? 'chest' : 'barrel' })), ...rechteck('spruce_slab', 0, 0, w - 1, w - 1, 3)]; },
  garten: (g) => { const w = g + 2, l = [...rechteck('dirt', 0, 0, w - 1, w - 1), ...ring('oak_fence', w, 1)]; for (let x = 1; x < w - 1; x++) for (let z = 1; z < w - 1; z++) l.push({ dx: x, dy: 1, dz: z, block: (x + z) % 2 ? 'poppy' : 'dandelion' }); return l; },
  turm: (g) => { const h = 3 + g, l = []; for (let y = 0; y < h; y++) for (const b of ring('cobblestone', 3, y)) if (!(y < 2 && b.dx === 1 && b.dz === 0)) l.push(b); return [...l, ...rechteck('cobblestone_slab', 0, 0, 2, 2, h), { dx: 1, dy: h + 1, dz: 1, block: 'torch' }]; },
};
export const EIGENE_ARTEN = Object.keys(EIGENE);
const eigeneVorlage = (info) => { const f = info && typeof info.art === 'string' && Object.hasOwn(EIGENE, info.art) ? EIGENE[info.art] : null; if (!f) return null; const g = Number.isFinite(info.groesse) ? Math.min(3, Math.max(1, Math.round(info.groesse))) : 1; return () => f(g); };

// Blöcke eines Bauwerks, in Baureihenfolge (unten zuerst). fortschritt 0..1 (Standard 1): nur der entsprechende Anfang der Liste.
// Unbekannte Bauwerke: leere Liste. Liefert immer neue Objekte, die Vorlagen bleiben unverändert.
// Eigene Bauwerke: key ist ihr Schlüssel (kein fester), info = { art, groesse } aus der Dinge-Meldung (`bauArt`, `bauGroesse`); für feste wird info ignoriert.
export function bauwerkBloecke(key, fortschritt = 1, info = null) {
  const v = VORLAGEN[key] ?? eigeneVorlage(info); if (!v) return [];
  const alle = v().sort((a, b) => a.dy - b.dy || a.dx - b.dx || a.dz - b.dz);
  const f = Number.isFinite(fortschritt) ? Math.min(1, Math.max(0, fortschritt)) : 1;
  return alle.slice(0, Math.floor(alle.length * f + 1e-9));
}

// Welche Blöcke das Bauwerk braucht, zusammengezählt (zum Prüfen, ob der Bot Material hat): { oak_planks: 16, … }
export function bauwerkMaterial(key, info = null) {
  const m = {}; for (const b of bauwerkBloecke(key, 1, info)) m[b.block] = (m[b.block] ?? 0) + 1; return m;
}
