// Startet Python im Browser (Pyodide) und lädt Kortex hinein. Klassisches Skript, auch von pruefen/vergleich.mjs benutzt.
(function (g) {
  const enc = new TextEncoder();
  const TAB = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
  const crc = b => { let c = -1; for (const x of b) c = TAB[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };

  // Python erwartet seine Standardbibliothek als ZIP. Sie liegt hier als lesbarer Text vor und wird unverdichtet verpackt.
  function packe(dateien) {
    const teile = [], ende = []; let ort = 0, laenge = 0, n = 0;
    const kopf = (sig, f) => { const b = new Uint8Array(f.reduce((s, x) => s + x[0], 4)), v = new DataView(b.buffer); v.setUint32(0, sig, true); let i = 4; for (const [w, x] of f) { w === 2 ? v.setUint16(i, x, true) : v.setUint32(i, x, true); i += w; } return b; };
    for (const [name, text] of Object.entries(dateien)) {
      const nb = enc.encode(name), d = enc.encode(text), c = crc(d);
      const gleich = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x5a21], [4, c], [4, d.length], [4, d.length], [2, nb.length], [2, 0]];
      const z = kopf(0x02014b50, [[2, 20], ...gleich, [2, 0], [2, 0], [2, 0], [4, 0], [4, ort]]);
      teile.push(kopf(0x04034b50, gleich), nb, d); ende.push(z, nb);
      ort += 30 + nb.length + d.length; laenge += z.length + nb.length; n++;
    }
    return new Blob([...teile, ...ende, kopf(0x06054b50, [[2, 0], [2, 0], [2, n], [2, n], [4, laenge], [4, ort], [2, 0]])], { type: "application/zip" });
  }

  // -> rufe(name, ...werte): ruft stube.py auf und gibt das Ergebnis als Objekt zurück
  function starteKortex(py, kern, numpy) {
    py.FS.writeFile("/tmp/numpy.b64", numpy);
    py.runPython("import base64, io, site, sys, zipfile; d = site.getsitepackages()[0]; zipfile.ZipFile(io.BytesIO(base64.b64decode(open('/tmp/numpy.b64').read()))).extractall(d); sys.path.append(d); import importlib; importlib.invalidate_caches(); import numpy");
    for (const [pfad, text] of Object.entries(kern)) {
      const teile = ("/kortex/" + pfad).split("/"); let ordner = "";
      for (const t of teile.slice(1, -1)) { ordner += "/" + t; if (!py.FS.analyzePath(ordner).exists) py.FS.mkdir(ordner); }
      py.FS.writeFile("/kortex/" + pfad, text);
    }
    py.runPython("import sys; sys.path.insert(0, '/kortex'); import stube");
    const f = py.runPython("stube.rufe");
    const rufe = (...a) => JSON.parse(f(...a)); rufe.roh = f; return rufe;
  }
  g.KortexPython = { packe, starteKortex };
})(globalThis);
