#!/bin/bash
# Kerne im laufenden Betrieb ändern: bash kerne.sh 16-27
for p in $(pgrep -f 'lauf.py --kerne'); do taskset -acp "$1" $p >/dev/null; for q in $(pgrep -P $p); do taskset -acp "$1" $q >/dev/null; done; done
