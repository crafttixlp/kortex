#!/bin/bash
# bash s2.sh <ordner> <erste> <letzte> [saetze]
cd "$(dirname "$0")/pruefen"; export PYTHONHASHSEED=0 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
seq $2 $3 | taskset -c 16-27 nice -n 15 xargs -P 12 -I{} sh -c "../../../.venv/bin/python stufe2.py ../$1 {} ${4:-800} > ../$1/{}-stufe2$NAME.log 2>&1"
