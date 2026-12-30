#!/bin/bash
# Abschlussprüfung: erst sammeln (sammeln4.sh in kortex-weiter), dann S1 und Gesamtfassung einmal an 176500-176643
cd "$(dirname "$0")"
while systemctl --user is-active -q kortex-weiter; do sleep 20; done
bash var.sh S1 '{"GLEICH":1,"SCHLUSS":3,"PAAR":1,"TRAUM":3,"FOLGE":1}' '{"KLEINE":3,"LIEBER":0.85}' "" $(seq 176500 176643 | sed 's/^/frisch4:/'); echo "FERTIG S1"
export CHOR=3 DARF=3 NAME=-end GEH='{"WIE_GANZ":5,"WIE_TREFF":0.5,"WIE_NAH":0.35,"SICHER":0.35}'
bash s3.sh frisch4 176500 176643; echo ENDE
