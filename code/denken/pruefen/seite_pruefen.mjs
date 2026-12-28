// Führt ein Gespräch im selben Python wie die Seite.   node pruefen/seite_pruefen.mjs <gebauter ordner> "Satz" ...
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { createRequire } from "node:module";
const ordner = path.resolve(process.argv[2]), lies = n => JSON.parse(fs.readFileSync(path.join(ordner, n), "utf8"));
const require = createRequire(import.meta.url);
(0, eval)(fs.readFileSync(path.join(ordner, "python.js"), "utf8"));
const zip = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "kortex-")), "python_stdlib.zip");
fs.writeFileSync(zip, Buffer.from(await KortexPython.packe(lies("bibliothek.json")).arrayBuffer()));
const { loadPyodide } = require(path.join(ordner, "pyodide.js"));
const py = await loadPyodide({ indexURL: ordner + "/", stdLibURL: zip, env: { PYTHONHASHSEED: "0", HOME: "/home/pyodide" }, stdout: () => {} });
const rufe = KortexPython.starteKortex(py, lies("kern.json"));
let t = Date.now(); rufe("start", "[]", 4711); console.log("Start ms", Date.now() - t);
t = Date.now(); console.log(rufe("lebe", 300), "300 Schritte ms", Date.now() - t);
for (const s of process.argv.slice(3)) { t = Date.now(); const a = rufe("schreibe", s); console.log(`Du: ${s}\nKortex: ${a.antwort}   (${Date.now() - t} ms)`); }
const vorher = JSON.stringify(rufe("stand")); rufe("start", JSON.stringify(rufe("zeilen")), 4711);
console.log("Nach Neustart gleich:", vorher === JSON.stringify(rufe("stand")), vorher);
