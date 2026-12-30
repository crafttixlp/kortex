#!/bin/bash
# bash leben_sammeln.sh <ordner> <saat>: ein Leben, 14000 Handlungen zuhören, farbig. Fertiges bleibt.
export PYTHONHASHSEED=0 WEIL=0 FARBIG=.7 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
H="$PWD"; PY="$H/bin/pypy3.11-v7.3.19-linux64/bin/pypy3"; L="$H/$1"; s=$2; cd pruefen
[ -f "$L/$s.pkl.leben" ] && exit 0
"$PY" basis.py $s "$L/$s-basis.pkl" && "$PY" sammle.py "$L/$s-basis.pkl" $s 14000 "$L/$s.pkl" && rm "$L/$s-basis.pkl" && echo "$(date +%T) $s fertig"
