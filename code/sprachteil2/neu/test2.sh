#!/bin/bash
cd "$(dirname "$0")"
seq 176300 176371 | xargs -P 12 -n 1 bash leben_sammeln.sh frisch2; echo "$(date +%T) gesammelt $(ls frisch2/*.leben | wc -l)"
NETZ='{"HIER":5,"EIGEN":1,"NOCHMAL":[1,6,3],"BREIT":120,"TRAUM":4}' NAME= bash s2.sh frisch2 176300 176371
python3 auswerten_s2.py frisch2 | tee frisch2/ERGEBNIS-STUFE2.txt; echo "$(date +%T) ENDE"
