#!/bin/bash
# wartet auf Sicherheit 3, macht die Probe und nur bei Erfolg den großen Lauf (setzt nach Abbruch fort)
cd "/home/thepepelex/Dokumente/AI Folder/Kortex/pc-sprachteil/sprachteil-nacht"
PY="../../.venv/bin/python"
while pgrep -f 'beduerfnis_messen.py|sicherheit3/auftrag.sh' >/dev/null; do sleep 5; done
echo "$(date) Probe"
"$PY" lauf.py --probe > probe.log 2>&1; r=$?
if [ $r -ne 0 ] || grep -q FEHLER probe.log || [ "$(grep -c fertig probe.log)" -lt 2 ]; then echo "$(date) PROBE GESCHEITERT ($r)"; exit 1; fi
echo "$(date) Probe gut, Lauf beginnt"
"$PY" lauf.py >> lauf.log 2>&1; echo "$(date) ENDE $?"
