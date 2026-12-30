"""Übernimmt Les Sätze von der Seite in ueben.jsonl oder geheim.jsonl.

Aufruf: python3 -I uebernehmen.py ueben|geheim DATEI [DATEI ...]
DATEI: Ausgabe von db_list mit as_file=true, alle Seiten einer Sammlung zusammen.
Die Sätze der Seite (mit "id") werden ganz ersetzt, so wirken Ändern und Löschen.
Zeilen ohne "id" bleiben. Zeigt nur Zahlen, nie Sätze.
"""
import json
import pathlib
import sys
from collections import Counter

FELDER = ("situation", "satz", "von", "am", "thema")


def main():
    fach, dateien = sys.argv[1], sys.argv[2:]
    if fach not in ("ueben", "geheim") or not dateien:
        sys.exit(__doc__)
    ziel = pathlib.Path(__file__).resolve().parent / f"{fach}.jsonl"
    alt = [json.loads(z) for z in ziel.read_text("utf-8").splitlines() if z.strip()]
    neu = {}
    for datei in dateien:
        for zeile in pathlib.Path(datei).read_text("utf-8").splitlines():
            if not zeile.strip():
                continue
            dok = json.loads(zeile)
            if "id" in dok and "data" in dok:
                neu[dok["id"]] = dok["data"]
    if any(d.get("fach") != fach for d in neu.values()):
        sys.exit(f"Abbruch: Die Datei gehört nicht zu {fach}. Nichts geändert.")
    seite = [{**{f: d[f] for f in FELDER}, "art": d.get("art", "getippt"), "id": i}
             for i, d in sorted(neu.items(), key=lambda p: p[1]["zeit"])]
    vorher = sum("id" in z for z in alt)
    if len(seite) < vorher:
        print(f"Achtung: {vorher - len(seite)} weniger als zuletzt. Fehlt eine Seite, oder hat Le gelöscht?")
    alles = [z for z in alt if "id" not in z] + seite
    ziel.write_text("".join(json.dumps(z, ensure_ascii=False) + "\n" for z in alles), "utf-8")
    print(fach, len(alles), "Sätze, davon von der Seite", dict(Counter(z["thema"] for z in seite)))


main()
