import {chromium} from 'playwright-core'; import http from 'http'; import fs from 'fs';
const T={html:'text/html',js:'text/javascript',wasm:'application/wasm',json:'application/json'};let dir=''+(process.argv[2]||'/root/seite/bau6')+'/';
http.createServer((q,a)=>{const f=dir+(q.url==='/'?'index.html':q.url.slice(1).split('?')[0]);if(!fs.existsSync(f)){a.writeHead(404);return a.end()}a.setHeader('content-type',T[f.split('.').pop()]||'text/plain');a.setHeader('cache-control','no-store');a.end(fs.readFileSync(f))}).listen(8124);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await (await b.newContext({viewport:{width:390,height:780},deviceScaleFactor:2,isMobile:true,hasTouch:true})).newPage();p.on('pageerror',e=>console.log('PE',e.message));p.on('console',m=>m.type()==='error'&&console.log('ERR',m.text()));
const fertig=async()=>{await p.waitForTimeout(100);await p.waitForFunction(()=>!document.getElementById('mache').disabled&&!document.getElementById('haus').hidden,null,{timeout:150000})};
const sag=async t=>{await p.fill('#text',t);await p.click('#senden');await fertig()};
await p.goto('http://localhost:8124/');await fertig();await p.click('#bringe');await fertig();
for(let i=0;i<2;i++){await p.locator('.ding[aria-label*="unbekannt"]').click();await sag('Das ist ein Wuppi')}
await sag('Ich habe dich gemacht');await p.waitForTimeout(500);dir='/root/seite/bau7/';await p.reload();await fertig();
let n=0;const bild=async()=>{await p.waitForTimeout(700);await p.screenshot({path:'w'+(++n)+'.png'})};
await sag('Gib Mama den Wuppi');await sag('Wer hat dich gemacht?');
const garten=()=>p.evaluate(()=>document.getElementById('zimmer').classList.contains('garten'));
if(await garten()){await p.click('#raus');await fertig()}await bild();await p.click('#raus');await fertig();await bild();
for(const t of ['Komm zu mir','komm her','bau denn stein ab','hack den baum','Wirf den Ball','schieb das boot','Pflanz die blume','iss das brot','Streichel die Kuh','Bau dich nachoben']){await sag(t);if(/hack|Pflanz|nachoben/.test(t))await bild()}
await p.evaluate(()=>document.documentElement.dataset.theme='dark');await bild();
console.log((await p.locator('#verlauf p').allTextContents()).slice(-60).map(x=>x.slice(0,140)));await b.close();process.exit()
