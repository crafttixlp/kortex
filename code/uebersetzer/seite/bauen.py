"""Baut den Ordner der Mitlese-Seite.   python seite/bauen.py <ordner des npm-Pakets pyodide 0.29.4> <ziel>

Nutzt Kern und Übungswelt mit Gedankenstrom (../gedankenstrom) und den Python-Start der Seite "Kortex ausprobieren" (../ausprobieren).
"""
import json
import shutil
import sys
import zipfile
from pathlib import Path

quelle, ziel, hier = Path(sys.argv[1]), Path(sys.argv[2]), Path(__file__).resolve().parent
probe = Path(sys.argv[3]) if len(sys.argv) > 3 else hier.parent.parent / "ausprobieren"
strom = hier.parent.parent / "gedankenstrom"
if not strom.exists():
    strom = probe.parent / "gedankenstrom"
ziel.mkdir(parents=True, exist_ok=True)
for n in ("pyodide.js", "pyodide.asm.js", "pyodide.asm.wasm", "pyodide-lock.json"):
    shutil.copyfile(quelle / n, ziel / n)
for p in (*(hier / "web").iterdir(), probe / "seite/web/python.js"):
    shutil.copyfile(p, ziel / p.name)
kern = {f"kortex/{p.name}": p.read_text("utf-8") for p in sorted((strom / "kortex").glob("*.py"))}
kern.update({f"uebersetzer/{p.name}": p.read_text("utf-8") for p in sorted((hier.parent / "uebersetzer").glob("*.py"))})
kern.update({f"woerter/{p.name}": p.read_text("utf-8") for p in sorted((hier.parent / "woerter").glob("*.json"))})
kern["seite.py"] = (hier / "seite.py").read_text("utf-8")
kern["uebungswelt.py"] = (strom / "pruefen/uebungswelt.py").read_text("utf-8")
(ziel / "kern.json").write_text(json.dumps(kern, ensure_ascii=False, indent=0), "utf-8")
with zipfile.ZipFile(quelle / "python_stdlib.zip") as z:
    liste = (probe / "seite/bibliothek.txt").read_text().split()
    (ziel / "bibliothek.json").write_text(json.dumps({n: z.read(n).decode() for n in liste}, ensure_ascii=False, indent=0), "utf-8")
