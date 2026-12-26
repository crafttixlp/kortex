// Satzbau für das Zusammenleben 14a (wie bau-fein.js: Listen von Fassungen je Satz). Keine Zufallszahlen, keine Pronomen für Bewohner.
export function zusTeile(f) {
  switch (f.art) {
    case 'zverein': {
      const vors = f.rolle === 'ich' ? ['Ich führe den Vorsitz.', 'Den Vorsitz habe ich.'] : f.rolle === 'du' ? ['Du führst ja den Vorsitz.', 'Bei dir liegt der Vorsitz.'] : [`${f.vors} führt den Vorsitz.`, `Den Vorsitz hat ${f.vors}.`];
      return f.sub === 'einladung'
        ? [[`Ich bin beim ${f.name} und hätte dich gern dabei.`, `Beim ${f.name} ist noch Platz für dich.`], [`Wir treffen uns ${f.termin} ${f.ort}.`, `Jede Woche ${f.termin} ${f.ort}.`], ['Komm doch einfach mal vorbei.', 'Ich glaube, es würde dir gefallen.']]
        : [[`Ich bin beim ${f.name}.`, `Beim ${f.name} bin ich schon eine Weile dabei.`], [`Wir treffen uns ${f.termin} ${f.ort}.`, `Jede Woche ${f.termin} ${f.ort}.`], vors];
    }
    case 'zhilfe': return [[`Danke, dass du mir ${f.was} geholfen hast.`, 'Ohne dich hätte ich es nicht geschafft.'], ['Das vergesse ich dir nicht.', 'Ich schulde dir einen Gefallen.']];
    case 'zbrett': {
      const schluss = { gesuch: ['Vielleicht kannst du helfen.', 'Wer Zeit hat, sollte mal hinschauen.'], einladung: ['Das wäre doch etwas für dich.', 'Schau doch mal vorbei.'], angebot: ['Das kann nützlich sein.', 'Merk dir das.'], ankuendigung: ['Das solltest du wissen.', 'Es geht uns alle an.'] }[f.ba] ?? ['Schau selbst mal nach.'];
      return [[`Am Schwarzen Brett hängt etwas von ${f.von}.`, `${f.von} hat am Marktplatz etwas ausgehängt.`], [`Da steht: „${f.text}“.`, `Es heißt dort: „${f.text}“.`], schluss];
    }
    case 'zbesuch': {
      const was = f.bart === 'essen' ? ['Das Essen war wunderbar.', 'Es gab gutes Essen.'] : ['Das Spielen hat Spaß gemacht.', 'Wir haben viel gelacht beim Spielen.'];
      if (f.sub === 'schade') return [['Schade, dass du nicht kommen konntest.', 'Ich hätte dich gern bei mir gehabt.'], ['Vielleicht klappt es ein andermal.', 'Wir holen das nach.']];
      if (f.sub === 'freu') return f.rolle === 'gastgeber' ? [['Ich freue mich auf deinen Besuch.', 'Ich freue mich, dass du bei mir vorbeikommst.'], ['Ich habe alles vorbereitet.', 'Es wird ein schöner Abend.']] : [['Ich freue mich auf den Abend bei dir.', 'Ich freue mich, dass du mich eingeladen hast.'], ['Ich bin gespannt.', 'Danke für die Einladung.']];
      return f.rolle === 'gastgeber' ? [['Schön, dass du bei mir warst.', 'Es war schön, dich zu Hause zu haben.'], was] : [['Danke für die Einladung, es war ein schöner Abend.', 'Der Abend bei dir war sehr schön.'], was];
    }
    case 'zrivale':
      return f.ton === 'freundlich'
        ? [[`Beim ${f.hobby} bist du mir dicht auf den Fersen.`, `Beim ${f.hobby} kann ich mich auf dich als Gegner verlassen.`], ['Das spornt mich an.', 'Ich gönne dir jeden Erfolg, will aber besser werden.']]
        : [[`Beim ${f.hobby} tust du dich ganz schön wichtig.`, `Deine Erfolge beim ${f.hobby} sind mir nicht entgangen.`], ['Gönnen kann ich dir das nicht ganz.', 'Wir werden sehen, wer am Ende besser ist.']];
    case 'zrolle': {
      const s = { anfuehrer: ['In unserer Runde mache ich meist die Vorschläge.', 'Wenn wir etwas unternehmen, kommt der Vorschlag oft von mir.'], vermittler: ['Wenn es in unserer Runde Streit gibt, rede ich mit allen.', 'In unserer Runde bin ich der, der schlichtet.'], spassvogel: ['In unserer Runde bringe ich die anderen zum Lachen.', 'Bei uns muss jemand für gute Laune sorgen, und das bin ich.'], zuhoerer: ['In unserer Runde höre ich lieber zu.', 'Bei uns bin ich der, dem man alles erzählen kann.'] }[f.rolle] ?? ['In unserer Runde gehe ich gern mit.'];
      return [s, ['Das passt zu mir.', 'So hat es sich ergeben.']];
    }
    case 'zdienst': return [[`Diese Woche bin ich mit dem Dorfdienst dran, ich soll ${f.was}.`, `Ich muss diese Woche ${f.was}.`], ['Jeder kommt mal an die Reihe.', 'Das gehört dazu.']];
    default: return null;
  }
}
const R = (art, s) => (s ? { art, s: [s] } : null);
// Reaktion des Zuhörers; undefined, wenn das Thema nicht von hier ist
export function zusReaktion(prev, K) {
  const f = prev?.fakten?.[0]; if (!f || !['zverein', 'zhilfe', 'zbrett', 'zbesuch', 'zrivale', 'zrolle', 'zdienst'].includes(f.art)) return undefined;
  const w = (slot, l) => K.w(slot, l, K.g?.reakt ?? null);
  switch (f.art) {
    case 'zverein': return f.sub === 'einladung' ? R('erwidern', w('re-zv-e', ['Das klingt gut, ich überlege es mir.', 'Vielleicht komme ich mal vorbei.', 'Danke für die Einladung.'])) : R('freuen', w('re-zv-m', ['Schön, dass es dir dort gefällt.', 'Das klingt nach einer guten Runde.', 'Das freut mich für dich.']));
    case 'zhilfe': return R('erwidern', w('re-zh', ['Das habe ich gern gemacht.', 'Dafür sind Nachbarn da.', 'Keine Ursache.']));
    case 'zbrett': return R('erwidern', w('re-zb', ['Danke, das wusste ich nicht.', 'Gut, dass du es sagst.', 'Dann schaue ich mal vorbei.']));
    case 'zbesuch': return f.sub === 'schade' ? R('beistehen', w('re-zbe-s', ['Das tut mir leid, ein andermal gern.', 'Ich wäre gern gekommen.', 'Wir holen das nach.'])) : R('freuen', w('re-zbe', ['Ich freue mich auch.', 'Das war ein schöner Abend.', 'Das machen wir bald wieder.']));
    case 'zrivale': return f.ton === 'freundlich' ? R('erwidern', w('re-zr-f', ['Dann streng dich an.', 'Ich lasse mir nichts schenken.', 'Das macht es spannend.'])) : R('nachdenken', w('re-zr-m', ['Das sehe ich anders.', 'Reden wir lieber nicht darüber.', 'Wir werden sehen.']));
    case 'zrolle': return R('erwidern', w('re-zro', ['Ja, so kenne ich dich.', 'Das passt zu dir.', 'Das merkt man.']));
    default: return R('erwidern', w('re-zd', ['Viel Erfolg dabei.', 'Ich helfe gern, wenn du magst.', 'Jeder ist mal dran.']));
  }
}
