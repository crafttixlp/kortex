#!/bin/bash
cd "$(dirname "$0")/pruefen"; export PYTHONHASHSEED=0 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
seq $2 $3 | taskset -c 16-27 nice -n 15 xargs -P 12 -I{} sh -c "../../../.venv/bin/python vonselbst.py ../$1 {} > ../$1/{}-selbst.log 2>&1"
