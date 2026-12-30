#!/bin/bash
cd "$(dirname "$0")"
while systemctl --user is-active -q kortex-runde2 || systemctl --user is-active -q kortex-farben; do sleep 20; done
seq 176500 176643 | taskset -c 16-27 nice -n 15 xargs -P 12 -I{} bash leben_sammeln.sh frisch4 {}
echo ENDE
