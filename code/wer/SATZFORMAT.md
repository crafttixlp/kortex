# Format der beschrifteten Sätze
Eine Zeile JSON je Satz: {"text": "Mein Bruder wohnt in Graz.", "teil": "andere", "fakten": [["bruder", "wohnt", "graz"]]}

- teil: "ich" (nur über den Sprecher), "andere" (nur über andere), "gemischt" (beides), "keine" (enthält keinen Fakt über einen Menschen: Fragen, Grüße, Wetter, Bemerkungen; fakten ist dann [])
- fakten: Liste aus [wer, beziehung, was], alles klein geschrieben.
- wer: "ich" für den Sprecher. Sonst genau EIN Wort, das im Satz für diese Person steht: der Vorname, wenn einer dasteht ("mein freund tom" -> "tom"), sonst das Verwandtschafts- oder Personenwort ("bruder", "oma", "chefin", "nachbar"). Steht nur ein Fürwort da ("er", "sie"), das sich auf jemanden im selben Satz oder Text bezieht, dann das Wort dieser Person.
- beziehung, nur diese: mag, macht (Hobby oder regelmäßiges Tun, auch spielen), hat (Besitz, Tier, Verwandte), ist (Beruf, Eigenschaft wie "vegetarier", "student"), will (Wunsch, Plan), wohnt, heisst, alter.
  Verneint mit angehängtem _nicht: mag_nicht (auch hassen), macht_nicht, hat_nicht, ist_nicht, will_nicht, wohnt_nicht, heisst_nicht.
- was: genau EIN Wort aus dem Text, so geschrieben wie dort, aber klein: das Hauptwort oder Tunwort, um das es geht ("einen alten dackel" -> "dackel"; "spielt gern gitarre" -> "gitarre"; "geht gern schwimmen" -> "schwimmen"; alter: "80"). Bei Aufzählungen je Ding ein Fakt.
- Dass jemand einen Bruder hat, ist KEIN eigener Fakt, wenn der Satz nur etwas über den Bruder erzählt. "Ich habe einen Bruder" ist einer: ["ich","hat","bruder"].
- Vergangenes, das nicht mehr gilt ("früher wohnte sie in Wien"), ist kein Fakt. Gefühle des Augenblicks ("ich bin müde") auch nicht.
