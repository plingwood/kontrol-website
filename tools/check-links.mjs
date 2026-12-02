// Static checks for generated public pages; no dependencies.
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const paths=[...read('sitemap.xml').matchAll(/<loc>https:\/\/www\.kontrolcore\.com(.*?)<\/loc>/g)].map(m=>m[1]);
const errors=[];
const fileFor=p=>p.endsWith('/')?p.slice(1)+'index.html':p.slice(1);
for(const p of [...paths,'/account/']){
 const file=fileFor(p);
 if(!existsSync(resolve(root,file))){errors.push('Missing page '+p);continue;}
 const html=read(file);
 if(!/<html\b[^>]*\blang=/.test(html))errors.push(p+' missing language');
 if(!/<h1\b/.test(html))errors.push(p+' missing h1');
 for(const m of html.matchAll(/\b(?:href|src)="(\/[^"?#]*)(?:\?[^"#]*)?(?:#([^"]*))?"/g)){
  if(m[1].startsWith('//'))continue;
  const target=fileFor(m[1]);
  const candidates=[target,target+'/index.html'];
  const found=candidates.find(x=>existsSync(resolve(root,x)));
  if(!found)errors.push(p+' missing '+m[1]);
 }
}
if(errors.length){console.error([...new Set(errors)].join('\n'));process.exitCode=1;}else console.log('Static checks passed for '+(paths.length+1)+' pages.');
