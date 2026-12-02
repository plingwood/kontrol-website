import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});
const base='http://127.0.0.1:8765';
const dir='/tmp/kontrol-review';
await mkdir(dir,{recursive:true});
let browser;
const errors=[];
try {
 for(let i=0;i<50;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch();
 const routes=['/','/products/','/products/kontrolcore/','/products/expert/','/products/server/','/products/hub/','/products/mobile/','/pricing/','/features/','/how-it-works/','/privacy-and-security/'];
 for(const colorScheme of ['light','dark'])for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},colorScheme});
  for(const route of routes){
   const page=await context.newPage();
   const label=route.replaceAll('/','-')+'-'+width+'-'+colorScheme;
   page.on('pageerror',e=>errors.push(label+': '+e.message));
   page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)errors.push(label+': '+r.status()+' '+r.url());});
   try{
    await page.goto(base+route,{waitUntil:'networkidle'});
    await page.evaluate(()=>document.fonts.ready);
    if(await page.locator('h1').count()!==1)errors.push(label+': expected one h1');
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2))errors.push(label+': horizontal overflow');
    await page.screenshot({path:dir+'/'+label+'.png',fullPage:true});
   }catch(e){errors.push(label+': '+e.message);}
   await page.close();
  }
  await context.close();
 }
}finally{await browser?.close();server.kill();await writeFile(dir+'/results.txt',errors.length?errors.join('\n'):'Browser smoke checks passed.');}
if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
