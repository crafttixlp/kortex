#!/bin/bash
# bash var.sh <name> <netz> <geh> <chor>  <ordner:saat ...>: eine Fassung an vielen Leben, Fertiges bleibt
cd "$(dirname "$0")"; export PYTHONHASHSEED=0 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 WEIL=0
export H="$PWD" NAME="-$1" NETZ="$2" GEH="$3" CHOR="$4"; shift 4
cd pruefen; for x in "$@"; do o=${x%:*} s=${x#*:}; [ -f "$H/$o/$s.pkl$NAME.json" ] || echo $o $s; done | taskset -c 16-27 nice -n 15 xargs -P 12 -L 1 bash -c '"$H/../../.venv/bin/python" sprachteil_messen.py "$H/$0/$1.pkl" $1 1 > "$H/$0/$1$NAME.log" 2>&1'
