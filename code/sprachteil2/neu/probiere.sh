#!/bin/bash
# bash probiere.sh <ordner> <name> <netz-json> [saaten...]: misst eine Fassung an gesammelten Leben (parallel über xargs aufrufen)
export PYTHONHASHSEED=0 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 WEIL=0
H="$PWD"; export NAME="$2" NETZ="$3" GEH="${GEH:-{\}}"; cd pruefen
exec "$H/../../.venv/bin/python" sprachteil_messen.py "$H/$1/$4.pkl" $4 300 > "$H/$1/$4-$2.log" 2>&1
