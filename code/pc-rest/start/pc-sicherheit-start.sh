#!/bin/bash
# startet oder setzt fort (nur kleine Kerne)
cd "/home/thepepelex/Dokumente/AI Folder/Kortex/pc-sicherheit"
PROZESSE=12 PYTHON=../../.venv/bin/python setsid nohup taskset -c 16-27 nice -n 15 bash sicherheit/auftrag.sh >> lauf.log 2>&1 < /dev/null &
