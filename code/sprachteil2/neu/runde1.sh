#!/bin/bash
cd "$(dirname "$0")"; T="$(for s in $(seq 176200 2 176271); do echo frisch:$s; done) $(for s in $(seq 176400 2 176471); do echo frisch3:$s; done)"
S='"GLEICH":1,"SCHLUSS":3,"PAAR":1,"FOLGE":1'; A='"KLEINE":3,"LIEBER":0.85'
v() { bash var.sh "$1" "$2" "$3" "$4" $T; echo "$(date +%T) $1"; }
v sicher "{$S,\"TRAUM\":3}" "{$A,\"SICHER\":0.35}" ""
v tat "{$S,\"TRAUM\":3}" "{$A,\"TATSUMME\":1}" ""
v breit "{$S,\"TRAUM\":4,\"BREIT\":120}" "{$A}" ""
v traum8 "{$S,\"TRAUM\":8,\"BREIT\":120}" "{$A}" ""
v langsam "{$S,\"TRAUM\":3,\"TEMPO\":0.025,\"BREIT\":120,\"NOCHMAL\":[1,9]}" "{$A}" ""
v chor3 "{$S,\"TRAUM\":3}" "{$A}" 3
v chor3st "{$S,\"TRAUM\":3}" "{$A,\"SICHER\":0.35,\"TATSUMME\":1}" 3
v chor5b "{$S,\"TRAUM\":4,\"BREIT\":120}" "{$A,\"SICHER\":0.35,\"TATSUMME\":1}" 5
echo ENDE
