#!/bin/bash
# Holt die Texte. Jede Quelle mit Lizenz in QUELLEN.md. Nichts davon ist ein Prüfsatz von Kortex.
cd "$(dirname "$0")/roh"
curl -sSLf -o deu_sentences.tsv.bz2 https://downloads.tatoeba.org/exports/per_language/deu/deu_sentences.tsv.bz2 && echo tatoeba ok
curl -sSLf -o grimm.txt https://www.gutenberg.org/cache/epub/2591/pg2591.txt && echo grimm-en-test
git clone -q --depth 1 --filter=blob:none --sparse https://github.com/common-voice/common-voice.git cv && (cd cv && git sparse-checkout set server/data/de) && echo commonvoice ok
echo ENDE
