const pw=require("playwright");const [,,port,...ts]=process.argv;
(async()=>{const b=await pw.chromium.launch({executablePath:"/usr/bin/google-chrome"});const p=await b.newPage();p.on("pageerror",e=>console.log("FEHLER",e.message));
await p.goto(`http://127.0.0.1:${port}/`);await p.waitForTimeout(900);console.log("Verlauf",await p.locator(".er").count());
for(const t of ts){const n=await p.locator(".er").count();await p.fill("#text",t);await p.press("#text","Enter");await p.waitForFunction(n=>document.querySelectorAll(".er").length>n,n);console.log(t,"=>",(await p.locator(".er").last().textContent()).split("Seine Gedanken")[0])}
await p.click("#beende");await p.waitForTimeout(1200);await b.close()})().catch(e=>{console.log(e);process.exit(1)});
