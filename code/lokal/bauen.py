"""Baut das Paket für zu Hause.   python lokal/bauen.py <ziel.zip>

Der gemeinsame Kern kommt unverändert hinein, dazu die Übungssätze und Kontrollsätze zum Üben der Netze.
"""
import sys
import zipfile
from pathlib import Path

hier = Path(__file__).resolve().parent
code = hier.parent
G, D = code / "gemeinsam", code / "denken"
dateien = {n: hier / n for n in ("Start-Windows.bat", "Start-Mac.command", "Start-Linux.sh", "ANLEITUNG.txt")}
for p in sorted((hier / "programm").rglob("*")):
    if p.is_file() and "__pycache__" not in p.parts:
        dateien[str(p.relative_to(hier))] = p
for wurzel, ordner in ((G, ("kortex", "chat", "sprechen")), (code / "uebersetzer", ("uebersetzer", "woerter"))):
    for o in ordner:
        for p in sorted((wurzel / o).iterdir()):
            if p.suffix in (".py", ".json", ".txt") and p.name != "steuerung.py":
                dateien[f"programm/{o}/{p.name}"] = p
dateien["programm/uebungswelt.py"] = G / "pruefen/uebungswelt.py"
dateien["programm/verstehen_messen.py"] = G / "pruefen/verstehen_messen.py"
dateien["programm/leben.py"] = D / "seite/leben.py"
for n in ("alt", "neu", "ein", "fragen_als_art"):
    dateien[f"programm/daten/{n}.jsonl"] = D / f"sprache2/daten/{n}.jsonl"
dateien["programm/daten/kontrolle.jsonl"] = D / "sprache2/saetze/g/aussagen.jsonl"

with zipfile.ZipFile(sys.argv[1], "w", zipfile.ZIP_DEFLATED) as z:
    for name, p in dateien.items():
        i = zipfile.ZipInfo("Kortex-zu-Hause/" + name, (2026, 12, 27, 0, 0, 0))
        i.create_system, i.compress_type = 3, zipfile.ZIP_DEFLATED
        i.external_attr = (0o100755 if name.startswith("Start-") else 0o100644) << 16
        z.writestr(i, p.read_bytes())
print(len(dateien), "Dateien")
