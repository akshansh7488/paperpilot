import {mkdir,readFile,writeFile} from 'node:fs/promises';
const assets={};
for(const [path,file,type] of [
  ['/','index.html','text/html'],['/app.js','app.js','text/javascript'],['/styles.css','styles.css','text/css'],
  ['/account','account.html','text/html'],['/account.css','account.css','text/css'],['/cloud.js','cloud.js','text/javascript'],
  ['/books.js','books.js','text/javascript'],
  ['/sample-transactions.csv','sample-transactions.csv','text/csv']
]) assets[path]=[type,await readFile(file,'utf8')];
const worker=await readFile('worker.mjs','utf8');
await mkdir('dist/server',{recursive:true});
await writeFile('dist/server/index.js',worker+'\nconst assets='+JSON.stringify(assets)+';\n'+`
export default {async fetch(request,env) {
  const path=new URL(request.url).pathname;
  if(path==='/api/workspace') return workspace(request,env.DB);
  const asset=Object.hasOwn(assets,path)?assets[path]:null;
  if(!asset) return new Response('Missing page',{status:404});
  return new Response(asset[1],{headers:{'Content-Type':asset[0]+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'}});
}};
`);
