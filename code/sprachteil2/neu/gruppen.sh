#!/bin/bash
# bash gruppen.sh <ordner> <erste> <letzte> [k]: Vierergruppen der Reihe nach
cd "$(dirname "$0")/pruefen"; export PYTHONHASHSEED=0 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
seq $2 $3 | xargs -n 4 | xargs -P ${P:-14} -L 1 sh -c '[ $# -eq 3 ] && ../../../.venv/bin/python gruppe.py ../'$1' $0 $1 $2 $3 '${4:-1}' > ../'$1'/gruppe-$0-k'${4:-1}'.log 2>&1'
