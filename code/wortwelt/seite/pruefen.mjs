import {chromium} from 'playwright-core'; import http from 'http'; import fs from 'fs';
const T={html:'text/html',js:'text/javascript',wasm:'application/wasm',json:'application/json'};
http.createServer((q,a)=>{const f='/root/seite/bau/'+(q.url==='/'?'index.html':q.url.slice(1).split('?')[0]);if(!fs.existsSync(f)){a.writeHead(404);return a.end()}a.setHeader('content-type',T[f.split('.').pop()]||'text/plain');a.end(fs.readFileSync(f))}).listen(8123);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const fertig=p=>p.waitForFunction(()=>!document.getElementById('mache').disabled&&!document.getElementById('haus').hidden,null,{timeout:90000});
const c=await b.newContext({viewport:{width:390,height:780},deviceScaleFactor:2,isMobile:true,hasTouch:true});
const p=await c.newPage();p.on('console',m=>m.type()==='error'&&console.log('ERR',m.text()));p.on('pageerror',e=>console.log('PE',e.message));
let t=Date.now();await p.goto('http://localhost:8123/');await fertig(p);console.log('start ms',Date.now()-t);await p.waitForTimeout(700);await p.screenshot({path:'a.png'});
await p.click('#leiste button');await p.waitForTimeout(100);await fertig(p);await p.waitForTimeout(700);await p.screenshot({path:'b.png'});
await p.click('#leiste button');await fertig(p);
await p.click('#bringe');await fertig(p);await p.locator('.ding[aria-label*="unbekannt"]').click();await p.fill('#text','Das ist ein Wuppi');await p.click('#senden');await p.waitForTimeout(100);await fertig(p);
await p.fill('#text','Gib mir den Wuppi');await p.click('#senden');await p.waitForTimeout(100);await fertig(p);await p.waitForTimeout(700);await p.screenshot({path:'c.png'});
for(let i=0;i<12;i++){await p.click('#mache');await p.waitForTimeout(100);await fertig(p);if(await p.locator('#frage').isVisible()&&(await p.textContent('#frage')).startsWith('Was will'))break;if(i%3==2){await p.click('#szene');await p.waitForTimeout(100);await fertig(p)}}
await p.waitForTimeout(700);await p.screenshot({path:'d.png'});
await p.waitForTimeout(500);const v=await p.textContent('#verlauf');t=Date.now();await p.reload();await fertig(p);console.log('neu geladen ms',Date.now()-t,'Verlauf gleich',v===await p.textContent('#verlauf'),await p.textContent('#frage'));
console.log(v);console.log('quer',await p.evaluate(()=>document.documentElement.scrollWidth));
await p.setViewportSize({width:390,height:420});await p.waitForTimeout(300);await p.screenshot({path:'k.png'});
const c2=await b.newContext({viewport:{width:1100,height:720},colorScheme:'dark'});const q=await c2.newPage();await q.goto('http://localhost:8123/');await fertig(q);await q.waitForTimeout(700);await q.screenshot({path:'e.png'});
await b.close();process.exit()
