# ganz.sh <"-" oder "zip sha12 name NAME=WERT ...">: Gruppe 2 steht schon; Gruppe 1 anhalten, sichern, evtl. Paket, ganzer Server Stop+Start
cd /tmp/arbeit; . ./panel.sh
if [ "$1" != - ]; then bash g1ein_ohne.sh $1 || exit 1; fi
halt || exit 1
[ "$1" = - ] && { hol ka_ende.log; bash stat.sh > stat_ende.txt; sichere 2026-12-28-r10-ende; }
los
