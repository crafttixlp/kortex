#!/bin/bash
cd "$(dirname "$0")"; while ! grep -q ENDE mess_frisch.log; do sleep 10; done
P=14 bash gruppen.sh frisch 176200 176271; python3 auswerten_gruppen.py frisch | tee frisch/ERGEBNIS-GRUPPEN.txt; echo "$(date +%T) GRUPPEN ENDE"
