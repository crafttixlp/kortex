const pw=require("playwright");const [,, port, modus]=process.argv;
(async()=>{const b=await pw.chromium.launch({executablePath:"/usr/bin/google-chrome"});const p=await b.newPage({viewport:{width:900,height:760},colorScheme:"light"});
p.on("pageerror",e=>console.log("FEHLER",e.message));p.on("console",m=>m.type()=="error"&&console.log("konsole",m.text()));
await p.goto(`http://127.0.0.1:${port}/`);await p.waitForTimeout(800);
const er=async t=>{const n=await p.locator(".er").count();await p.fill("#text",t);await p.press("#text","Enter");await p.waitForFunction(n=>document.querySelectorAll(".er").length>n,n);console.log(t,"=>",(await p.locator(".er").last().textContent()).split("Seine Gedanken")[0])};
if(modus==="1"){for(const t of ["hab nen wolpertinger","ein tier","Ich spiele gern Gitarre","was hast du dabei?","komm grad ausm Bouldern"])await er(t);
 await p.screenshot({path:"/tmp/arbeit/l1.png"});await p.click('[data-zu=ueben]');
 await p.fill("#satz","komm grad ausm Bouldern");await p.press("#satz","Enter");await p.waitForSelector("#deutung:not([hidden])");console.log(await p.textContent("#sinn"));
 await p.click("#falsch");for(let i=await p.locator("#fakten .zeile").count();i>0;i--)await p.locator("#fakten .zeile button").first().click();
 await p.click("#mehr");await p.locator("#fakten select").selectOption("macht");await p.locator("#fakten input").fill("bouldern");await p.selectOption("#art","aussage");await p.selectOption("#thema","sport");await p.screenshot({path:"/tmp/arbeit/l2.png"});await p.click("#merke");await p.waitForTimeout(500);
 console.log(await p.textContent("#zahl"),"|",await p.textContent("#saetze"),"|",await p.textContent("#stand"),"| los aus:",await p.isDisabled("#los"));
 await p.click('[data-zu=reden]');await er("komm grad ausm Bouldern");}
if(modus==="2"){console.log("Verlauf",await p.locator(".er").count(),"|",await p.textContent("#wissen"));await er("was ist ein wolpertinger?");
 await p.click('[data-zu=ueben]');await p.click("#los");const t=Date.now();while(1){await p.waitForTimeout(5000);const s=await p.textContent("#stand");if(!s.startsWith("Er übt")){console.log((Date.now()-t)/1000|0,"s",s);break}}
 await p.waitForTimeout(5000);await p.click('[data-zu=reden]');await er("war gestern beim Bouldern");await er("wie geht es dir?");
 await p.click("#weg");await p.click("#weg");await p.waitForTimeout(500);console.log("nach Löschen",await p.locator(".er").count(),await p.textContent("#wissen"));}
await p.click("#beende");await p.waitForTimeout(1200);console.log(await p.textContent("main"));await b.close();})();
