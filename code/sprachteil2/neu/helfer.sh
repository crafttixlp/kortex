#!/bin/bash
# Hilft der Abschlussmessung: die Saaten 176620-176643 auf 6 großen Kernen, mit genau demselben Befehl wie s3.sh (Ergebnis hängt nicht vom Kern ab).
# Sobald die Hauptmessung 176619 gestartet hat, startet sie nichts Neues mehr.
cd "$(dirname "$0")/pruefen"; export PYTHONHASHSEED=0 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 CHOR=3 DARF=3 NAME=-end GEH='{"WIE_GANZ":5,"WIE_TREFF":0.5,"WIE_NAH":0.35,"SICHER":0.35}'
H=$(pgrep -f "^xargs -P 12 -I\{\} sh -c ../../../.venv/bin/python zwei.py ../frisch4")
( until [ -f ../frisch4/176619-stufe2-end.log ]; do sleep 5; done; kill $H; echo "$(date +%T) Hauptmessung startet nichts Neues mehr" ) &
( while sleep 30; do t=$(sensors 2>/dev/null | grep -oP 'Package id 0:\s+\+\K[0-9]+'); [ "${t:-0}" -ge 93 ] && { echo "zu heiß: $t"; pkill -f "zwei.py ../frisch4 .* 800 h$"; }; done ) &
seq 176620 176643 | taskset -c 4,6,8,10,12,14 nice -n 15 xargs -P 6 -I{} sh -c "../../../.venv/bin/python zwei.py ../frisch4 {} 800 h > ../frisch4/{}-stufe2-end.log 2>&1"
wait -n 1 2>/dev/null; echo "$(date +%T) HELFER FERTIG"
