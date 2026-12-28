// Lässt vergleich_browser.py in demselben Python laufen wie die Seite.   node pruefen/vergleich.mjs <gebauter ordner> > b
// Mit --module: schreibt stattdessen die Liste der gebrauchten Bibliotheksdateien.
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { createRequire } from "node:module";
const ordner = path.resolve(process.argv[2]), hier = import.meta.dirname, lies = n => JSON.parse(fs.readFileSync(path.join(ordner, n), "utf8"));
const require = createRequire(import.meta.url);
(0, eval)(fs.readFileSync(path.join(ordner, "python.js"), "utf8"));
const zip = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "kortex-")), "python_stdlib.zip");
fs.writeFileSync(zip, Buffer.from(await KortexPython.packe(lies("bibliothek.json")).arrayBuffer()));
const { loadPyodide } = require(path.join(ordner, "pyodide.js"));
const py = await loadPyodide({ indexURL: ordner + "/", stdLibURL: zip, stdout: () => {} });
const rufe = KortexPython.starteKortex(py, lies("kern.json"));
rufe("chat_start", "[]"); rufe("schreibe", "Hallo"); rufe("stand"); rufe("leben_start", 1); rufe("schritt");
py.FS.writeFile("/kortex/vergleich_browser.py", fs.readFileSync(path.join(hier, "vergleich_browser.py"), "utf8"));
const t = Date.now();
const text = py.runPython(`
import seite, vergleich_browser as v
def neu(alt, uhr):
    return seite.Chat(alt.k.tagebuch.zeilen if alt else [], uhr)
"\\n".join(v.alles(neu, seite.Leben))`);
console.error("ms", Date.now() - t);
console.log(process.argv[3] === "--module" ? py.runPython(`
import sys
"\\n".join(sorted({f.split(".zip/")[1] for m in list(sys.modules.values()) if ".zip/" in (f := getattr(m, "__file__", None) or "")}))`) : text);
