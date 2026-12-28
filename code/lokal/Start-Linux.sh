#!/bin/sh
cd "$(dirname "$0")" || exit 1
if command -v python3 >/dev/null 2>&1; then
  python3 programm/start.py
else
  echo "Python fehlt noch. Auf dem Mac gibt es es kostenlos auf https://www.python.org/downloads/, unter Linux in der Paketverwaltung."
fi
echo "Mit der Eingabetaste schließen."
read -r _
