const pw=require("playwright");const [,,port,modus]=process.argv;
(async()=>{const b=await pw.chromium.launch({executablePath:"/usr/bin/google-chrome"});const p=await b.newPage({viewport:{width:900,height:760},colorScheme:"light"});
p.on("pageerror",e=>console.log("FEHLER",e.message));p.on("console",m=>m.type()=="error"&&console.log("konsole",m.text()));
await p.goto(`http://127.0.0.1:${port}/`);await p.waitForTimeout(900);
const er=async t=>{const n=await p.locator(".er").count();await p.fill("#text",t);await p.press("#text","Enter");await p.waitForFunction(n=>document.querySelectorAll(".er").length>n,n);console.log(t,"=>",(await p.locator(".er").last().textContent()).split("Seine Gedanken")[0])};
if(modus==="alt"){for(const t of ["Ich spiele gern Gitarre","hab nen wolpertinger","ein tier","ich wohne in linz"])await er(t);
 await p.click('[data-zu=ueben]');await p.fill("#satz","komm grad ausm Bouldern");await p.press("#satz","Enter");await p.waitForSelector("#deutung:not([hidden])");await p.click("#stimmt");await p.waitForTimeout(500);console.log(await p.textContent("#zahl"))}
if(modus==="neu"){console.log("Verlauf",await p.locator(".er").count(),"|",await p.textContent("#wissen"),"|",await p.textContent("#zahl"));
 for(const t of ["ohne kaffee geht bei mir gar nix","ich meine, ich mag kaffee","ohne tee geht bei mir gar nix","was weißt du über mich?","ohne regen geht bei mir gar nix","nein, das stimmt nicht"])await er(t);
 await p.click('[data-zu=texte]');await p.setInputFiles("#datei",["/tmp/arbeit/text/quelle/zitate.txt","/tmp/arbeit/text/quelle/hauptgericht.txt","/tmp/arbeit/latin.txt","/tmp/arbeit/kurz.txt"]);
 for(let i=0;i<20;i++){await p.waitForTimeout(3000);const s=await p.textContent("#lesestand");if(s.startsWith("Von"))break}
 console.log(await p.textContent("#textmeldung"),"|",await p.textContent("#lesestand"),"|",await p.textContent("#textliste"));await p.screenshot({path:"/tmp/arbeit/t1.png"});
 await p.setViewportSize({width:390,height:760});await p.waitForTimeout(300);await p.screenshot({path:"/tmp/arbeit/t2.png"});await p.setViewportSize({width:900,height:760});
 await p.click('[data-zu=reden]');for(const t of ["was hast du heute erlebt?","was weißt du über mich?","ich hab hund und katze"])await er(t);console.log(await p.textContent("#wissen"));}
if(modus==="nochmal"){await er("ohne schokolade geht bei mir gar nix");await p.click('[data-zu=texte]');console.log(await p.textContent("#lesestand"));for(let i=0;i<3;i++){await p.locator("#textliste button").first().click();await p.waitForTimeout(700)}await p.waitForTimeout(9000);console.log("nach Löschen:",await p.textContent("#lesestand"),await p.textContent("#textliste"))}
await p.click("#beende");await p.waitForTimeout(1200);await b.close();})();
