import {chromium} from 'playwright-core'; import http from 'http'; import fs from 'fs';
const T={html:'text/html',js:'text/javascript',wasm:'application/wasm',json:'application/json'};let dir=''+(process.argv[2]||'/root/seite/bau8')+'/';
http.createServer((q,a)=>{const f=dir+(q.url==='/'?'index.html':q.url.slice(1).split('?')[0]);if(!fs.existsSync(f)){a.writeHead(404);return a.end()}a.setHeader('content-type',T[f.split('.').pop()]||'text/plain');a.setHeader('cache-control','no-store');a.end(fs.readFileSync(f))}).listen(8124);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await (await b.newContext({viewport:{width:390,height:780},deviceScaleFactor:2,isMobile:true,hasTouch:true})).newPage();p.on('pageerror',e=>console.log('PE',e.message));p.on('console',m=>m.type()==='error'&&console.log('ERR',m.text()));
const fertig=async()=>{await p.waitForTimeout(100);await p.waitForFunction(()=>!document.getElementById('mache').disabled&&!document.getElementById('haus').hidden,null,{timeout:150000})};
const sag=async t=>{await p.fill('#text',t);await p.click('#senden');await fertig()};
await p.goto('http://localhost:8124/');await fertig();await p.click('#bringe');await fertig();
for(let i=0;i<2;i++){await p.locator('.ding[aria-label*="unbekannt"]').press('Enter');await sag('Das ist ein Wuppi')}
await sag('Ich habe dich gemacht');for(let i=0;i<2;i++)await sag('eins zwei drei vier fünf sechs sieben acht neun zehn elf');await p.waitForTimeout(500);dir='/root/seite10/bau10/';await p.reload();await fertig();
for(const t of ['Gib Mama den Wuppi','Wer hat dich gemacht?','zähl so weit wie du kannst'])await sag(t);await p.screenshot({path:'w1.png'});
for(const t of ['wie heißt du?','Ich heiße Zita','wie heiße ich?','Karl, komm her'])await sag(t);await p.screenshot({path:'x1.png'});
console.log(await p.locator('#leiste button').allTextContents());await p.locator('#leiste button').first().click();await fertig();
for(let v=0;v<3;v++){const n=await p.evaluate(()=>document.querySelector('.ding[data-du*="#"]')?.id);if(n){await p.locator('#'+n).press('Enter');await p.screenshot({path:'x2.png'});await p.locator('#leiste button',{hasText:'Wie heißt'}).click();await fertig();break}await p.click('#szene');await fertig()}
await p.click('#raus');await fertig();await p.screenshot({path:'x3.png'});await p.click('#szene');await fertig();await p.screenshot({path:'x4.png'});await p.reload();await fertig();await sag('wie heiße ich?');
console.log((await p.locator('#verlauf p').allTextContents()).slice(-40).map(x=>x.slice(0,200)));await b.close();process.exit()
