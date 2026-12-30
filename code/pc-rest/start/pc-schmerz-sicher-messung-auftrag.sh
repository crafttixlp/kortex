#!/bin/bash
# Messung "Sicherheit, 3. Fassung". Aufruf: PROZESSE=12 bash auftrag.sh [erste saat] [anzahl]   (Standard: 52400 192)
# Schreibt nach ergebnis/. Fertige Welten werden beim nächsten Aufruf übersprungen, eine angefangene beginnt neu.
# Bricht beim ersten Fehler ab; FERTIG entsteht nur, wenn jede Datei vollständig ist.
set -e
cd "$(dirname "$0")"; mkdir -p ergebnis; rm -f ergebnis/FERTIG
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1 PROZESSE="${PROZESSE:-12}"
AB="${1:-52600}"; N="${2:-192}"; PY="${PYTHON:-python3}"
for x in jagd:4 hortjagd:8 hortkarg:8 tiefg:4 hortwerk:8; do
  w="${x%:*}"; t="${x#*:}"; z="ergebnis/2026-12-29-schmerzsicher-$w"
  if [ -s "$z.txt" ]; then continue; fi
  rm -f "$z.jsonl"; echo "$(date +%T) $w"
  "$PY" pruefen/beduerfnis_messen.py "$AB" "$N" "$t" "$z.jsonl" "$w" sicher2400,schmerz200+sicher2400 > "$z.tmp"
  [ "$(wc -l < "$z.jsonl")" -eq $((2 * N)) ]
  mv "$z.tmp" "$z.txt"
done
date +%T; echo FERTIG | tee ergebnis/FERTIG
