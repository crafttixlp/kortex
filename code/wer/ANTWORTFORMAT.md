# Antworten auf Rückfragen, beschriftet
Eine Person schreibt im Spielchat einen Satz. Das Programm vermutet einen Fakt [wer, beziehung, was] (Bedeutung siehe SATZFORMAT.md) und fragt "Stimmt das: ...?". Die Person antwortet. Eine JSON-Zeile je Fall:
{"satz": "mei bruder wohnt glaub i in graz", "vermutet": ["bruder","wohnt","graz"], "antwort": "jo", "art": "ja", "richtig": ["bruder","wohnt","graz"]}
- vermutet: wer (außer "ich") und was stehen als Wort im Satz, alles klein. Der Fakt ist richtig oder falsch, je nach Fall.
- art "ja": bestätigt, richtig = vermutet. Es darf noch etwas dranhängen ("jo und er hat a hund").
- art "berichtigt": die Antwort sagt, was stattdessen gilt: andere Person, anderes Ding, anderer Ort oder andere Zahl, selten beides. richtig = der richtige Fakt mit derselben Beziehung. Was neu ist, steht genau so (klein) als einzelnes Wort in der Antwort, "ich" auch als "i" oder "ich" gemeint.
- art "nein": nur abgelehnt, ohne zu sagen, was stimmt. richtig = null.
- art "anderes": geht nicht auf die Frage ein (neue Frage, Befehl im Spiel, neues Thema, Erzählung über etwas anderes). richtig = null.
Stil: Spielchat, klein, kurz, Tippfehler, manchmal österreichische Mundart.
