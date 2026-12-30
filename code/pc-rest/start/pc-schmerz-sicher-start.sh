#!/bin/bash
cd "$(dirname "$0")"
while pgrep -f leben_sammeln.sh >/dev/null; do sleep 10; done
echo "$(date) Start"
PROZESSE=14 PYTHON=../../.venv/bin/python bash messung/auftrag.sh 52600 192; echo "$(date) ENDE $?"
