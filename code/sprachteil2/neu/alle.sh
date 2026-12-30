#!/bin/bash
# alle Fassungen an allen fertigen Übungsleben
o=$1; shift
{ while [ $# -gt 0 ]; do for f in $o/*.pkl.leben; do s=$(basename $f .pkl.leben); [ -f "$o/$s.pkl$1.json" ] || printf '%s\0%s\0%s\0%s\0' "$o" "$1" "$2" "$s"; done; shift 2; done; } | taskset -c 8,10,16-27 nice -n 15 xargs -0 -P ${P:-14} -n 4 bash probiere.sh
