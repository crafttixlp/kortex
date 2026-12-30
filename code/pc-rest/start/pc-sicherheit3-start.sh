#!/bin/bash
# wartet auf den Lauf "ungewohnte Bitten", startet dann (oder setzt fort)
cd "/home/thepepelex/Dokumente/AI Folder/Kortex/pc-sicherheit3"
while pgrep -f 'frei_dazu.py|pc-frei-nacht/start.sh' >/dev/null; do sleep 5; done
echo "$(date) Start"
PROZESSE=12 PYTHON="/home/thepepelex/Dokumente/AI Folder/Kortex/.venv/bin/python" taskset -c 16-27 nice -n 15 bash sicherheit3/auftrag.sh
echo "$(date) ENDE $?"
