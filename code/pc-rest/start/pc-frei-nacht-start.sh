#!/bin/bash
# wartet auf den Sicherheits-Lauf, dann 12 Leben, je eines fest auf einem kleinen Kern
cd "/home/thepepelex/Dokumente/AI Folder/Kortex/pc-frei-nacht"
while pgrep -f 'beduerfnis_messen.py|sicherheit/auftrag.sh' >/dev/null; do sleep 5; done
echo "$(date) Start"; k=16
for s in 150640 150641 150642 150643 150644 150645; do for v in 0 1; do
  taskset -c $k nice -n 15 ../.venv/bin/python frei-nacht/lauf.py $s $v ergebnis || echo "FEHLER $s v$v" &
  k=$((k+1))
done; done
wait; echo "$(date) ENDE"
