"""Baut den Ordner der Artefakt-Seite.   python seite/bauen.py <ordner des npm-Pakets pyodide 0.29.4> <ziel>

Kortex kommt unverändert als Text in kern.json, die nötigen Teile der Python-Bibliothek in bibliothek.json
(Liste: seite/bibliothek.txt, ermittelt mit pruefen/vergleich.mjs --module).
"""
import json
import shutil
import sys
import zipfile
from pathlib import Path

quelle, ziel, hier = Path(sys.argv[1]), Path(sys.argv[2]), Path(__file__).resolve().parent
ziel.mkdir(parents=True, exist_ok=True)
for n in ("pyodide.js", "pyodide.asm.js", "pyodide.asm.wasm", "pyodide-lock.json"):
    shutil.copyfile(quelle / n, ziel / n)
for p in (hier / "web").iterdir():
    shutil.copyfile(p, ziel / p.name)
kern = {f"{o}/{p.name}": p.read_text() for o in ("kortex", "chat") for p in sorted((hier.parent / o).glob("*.py"))}
kern["seite.py"] = (hier / "seite.py").read_text()
kern["uebungswelt.py"] = (hier.parent / "pruefen/uebungswelt.py").read_text()
(ziel / "kern.json").write_text(json.dumps(kern, ensure_ascii=False, indent=0))
with zipfile.ZipFile(quelle / "python_stdlib.zip") as z:
    liste = (hier / "bibliothek.txt").read_text().split() if (hier / "bibliothek.txt").exists() else [
        n for n in z.namelist() if n.endswith(".py")]
    (ziel / "bibliothek.json").write_text(json.dumps({n: z.read(n).decode() for n in liste}, ensure_ascii=False, indent=0))
