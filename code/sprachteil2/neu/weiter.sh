#!/bin/bash
cd "$(dirname "$0")"; T="$(for s in $(seq 176200 2 176271); do echo frisch:$s; done) $(for s in $(seq 176400 2 176471); do echo frisch3:$s; done)"
bash var.sh chor5s '{"GLEICH":1,"SCHLUSS":3,"PAAR":1,"FOLGE":1,"TRAUM":3}' '{"KLEINE":3,"LIEBER":0.85,"SICHER":0.35}' 5 $T; echo "FERTIG chor5s"
bash sammeln4.sh
