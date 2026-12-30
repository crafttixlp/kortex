"""Baut den Ordner der Seite.   python bauen.py <ordner des npm-Pakets pyodide 0.29.4> <kortex.pkl aus trainiere.py> <ziel>"""
import base64, json, os, shutil, sys, zipfile
from pathlib import Path
quelle, pkl, ziel, hier = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]), Path(__file__).resolve().parent
stand = hier.parent / os.environ.get("HEIM", "namen")
ziel.mkdir(parents=True, exist_ok=True)
for n in ("pyodide.js", "pyodide.asm.js", "pyodide.asm.wasm", "pyodide-lock.json"):
    shutil.copyfile(quelle / n, ziel / n)
kern = {f"kortex/{p.name}": p.read_text() for p in sorted((stand / "kortex").iterdir()) if p.suffix in (".py", ".json", ".txt")}
for n in ("zuhause.py", "wege.py", "familie.py", "daheim.py", "plaudern.py", "plauderheim.py", "hoehe.py", "draussen.py", "viele.py", "zahlen.py", "saetze_ueben.json", "saetze_echt.json"):
    kern[n] = (stand / "welt" / n).read_text()
kern["stube.py"] = (hier / "stube.py").read_text()
for n in ("alt1.b64", "alt2.b64", "alt3.b64", "alt4.b64", "alt5.b64", "alt6.b64", "alt7.b64", "alt8.b64"):
    kern[n] = (hier / n).read_text()                        # Worte früherer Fassungen, damit Beigebrachtes herausgerechnet werden kann
kern["kortex.b64"] = base64.b64encode(pkl.read_bytes()).decode()
(ziel / "kern.json").write_text(json.dumps(kern, ensure_ascii=False, indent=0))
with zipfile.ZipFile(quelle / "python_stdlib.zip") as z:
    (ziel / "bibliothek.json").write_text(json.dumps({n: z.read(n).decode() for n in z.namelist() if n.endswith(".py") and not n.startswith(("test/", "idlelib/", "tkinter/", "pydoc_data/", "turtle"))}, ensure_ascii=False, indent=0))
(ziel / "numpy.json").write_text(json.dumps(base64.b64encode(Path(os.environ["NUMPY"]).read_bytes()).decode()))
for p in (hier / "web").iterdir():
    shutil.copyfile(p, ziel / p.name)
gross = json.dumps({n: (ziel / n).stat().st_size for n in ("pyodide.asm.wasm", "bibliothek.json", "kern.json", "numpy.json")})
(ziel / "seite.js").write_text((hier / "web/seite.js").read_text().replace("/*GROSS*/{}", gross))
