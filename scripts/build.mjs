import {catalogue} from './catalogues.mjs';
import {publicPage} from "./public-pages.mjs";
import "./locales.mjs";
import { readFile,writeFile,mkdir,readdir,copyFile,rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { build, transform } from 'esbuild';
import path from 'node:path';
const root=new URL('../',import.meta.url).pathname;
process.chdir(root);
const all=[];
async function collect(dir){for(const e of await readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())await collect(p);else all.push(p);}}
await import('./ambiances.mjs');
await collect('src');
await collect('styles');
await collect('assets');
await collect('docs/ia');
// Les fragments sont des sources ; seul le catalogue assemblé est nécessaire à la PWA publiée.
for(let i=all.length-1;i>=0;i--)if(/^src\/locales\/[a-z]{2,3}\/interface\/.+\.json$/.test(all[i]))all.splice(i,1);
try { await collect('screenshots'); } catch {}
for(const name of await readdir('.'))if(/\.(png|svg|css)$/.test(name)||name==='manifest.json'||['presentation.html','confidentialite.html'].includes(name))all.push(name);
function withPolicy(html) {
 const hashes=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([,body])=>"'sha256-"+createHash("sha256").update(body).digest("base64")+"'");
 const policy=["default-src 'self'","script-src 'self' "+hashes.join(" "),"style-src 'self' 'unsafe-inline'","img-src 'self' data: blob:","connect-src 'self' https://api.dropboxapi.com https://content.dropboxapi.com","object-src 'none'","base-uri 'none'","form-action 'self'"].join("; ");
 return html.replace(/<head>/i,'<head><meta http-equiv="Content-Security-Policy" content="'+policy+'">');
}
const virtual=new Map();
// Conserver les anciennes URL publiques des images pour les installations existantes.
const legacyPaths=JSON.parse(await readFile('assets/legacy-paths.json','utf8'));
for(const [legacy,source] of Object.entries(legacyPaths)){if(!/^[a-z0-9.-]+$/.test(legacy)||!source.startsWith('assets/'))throw Error('Alias de ressource invalide');virtual.set(legacy,await readFile(source));all.push(legacy);}
const bundled=await build({entryPoints:['src/app.js'],bundle:true,splitting:true,format:'esm',outdir:'src',chunkNames:'reward-[name]-[hash]',target:'es2022',platform:'browser',external:['node:*'],define:{__PACKED_LOCALES__:'true'},minify:true,write:false});
for(let i=all.length-1;i>=0;i--)if(all[i].startsWith('src/')&&all[i].endsWith('.js'))all.splice(i,1);
for(const file of bundled.outputFiles){
 const name=path.relative(root,file.path).split(path.sep).join('/');
 virtual.set(name,Buffer.from(file.contents));all.push(name);
}
const registry=JSON.parse(await readFile('src/locales/languages.json','utf8'));
const french=await catalogue('fr');
const frenchFile='src/locales/fr/interface.json';
virtual.set(frenchFile,Buffer.from(JSON.stringify(french)));all.push(frenchFile);
for(const [lang,meta] of Object.entries(registry)){
 if(lang==='fr'||!meta.available)continue;
 const file='src/locales/'+lang+'/interface.json';
 const messages={...french,...await catalogue(lang)};virtual.set(file,Buffer.from(JSON.stringify(messages)));all.push(file);
 if(lang==='en'){
  const manifest=JSON.parse(await readFile('manifest.json','utf8'));
  const shortcutLabels=['views.mes_habitudes','views.cap_hebdo','views.ma_vision_2','views.mes_victoires'];
  manifest.shortcuts.forEach((shortcut,i)=>{shortcut.name=messages[shortcutLabels[i]]||shortcut.name;});
  Object.assign(manifest,{lang,name:messages['views.un_pas_apres_l_autre'],short_name:'One Step',description:messages['presentation.description']});
  virtual.set('manifest.en.json',Buffer.from(JSON.stringify(manifest,null,2)+'\n'));all.push('manifest.en.json');
 }
 for(const name of ['presentation','confidentialite']){
  const file=name+'.'+lang+'.html';virtual.set(file,Buffer.from(publicPage(await readFile(name+'.html','utf8'),name,lang,messages)));all.push(file);
 }
}
const bytes=async f=>{
 const value=virtual.get(f)??await readFile(f);
 return f.endsWith('.html')?Buffer.from(withPolicy(value.toString())):value;
};
const hash=createHash('sha256');
for(const f of all.sort())hash.update(f).update(await bytes(f));
hash.update(await readFile('index.html')).update(await readFile('sw.js')).update(await readFile('scripts/build.mjs'));
const release=hash.digest('hex').slice(0,16), base=`releases/${release}`;
await rm('_site',{recursive:true,force:true});await mkdir(`_site/${base}`,{recursive:true});
const files=[];
for(const f of all){const data=await bytes(f);await mkdir(path.dirname(`_site/${base}/${f}`),{recursive:true});await writeFile(`_site/${base}/${f}`,data);files.push({url:`./${base}/${f}`,alias:`./${f}`,integrity:'sha256-'+createHash('sha256').update(data).digest('base64')});}
let html=await readFile('index.html','utf8');
const cssFiles=["01-base.css","02-composants.css","03-recompenses.css","04-ambiances.css"];
const sourceCSS=(await Promise.all(cssFiles.map(name=>readFile("styles/"+name,"utf8")))).join("\n").replaceAll("../src/fonts/",base+"/src/fonts/");
const awaitedCSS=(await transform(sourceCSS,{loader:"css",minify:true})).code;
html=html.replace('<link rel="stylesheet" href="styles.css" />',()=>'<style>'+(awaitedCSS)+'</style>').replace('src="src/app.js"',`src="${base}/src/app.js"`);
html=withPolicy(html);
await writeFile('_site/index.html',html);await writeFile(`_site/${base}/index.html`,html);
files.push({url:`./${base}/index.html`,integrity:'sha256-'+createHash('sha256').update(html).digest('base64')});
for(const f of all.filter(f=>!f.includes('/')||f.startsWith('screenshots/')||f.startsWith('assets/'))){await mkdir(path.dirname(`_site/${f}`),{recursive:true});await writeFile(`_site/${f}`,await bytes(f));}
let sw=await readFile('sw.js','utf8');
sw=sw.replace("const RELEASE = 'development';",`const RELEASE = '${release}';`).replace('const FILES = [];',`const FILES = ${JSON.stringify(files)};`).replace("const SHELL = './index.html';",`const SHELL = './${base}/index.html';`);
await writeFile('_site/sw.js',sw);
console.log(`Version ${release} : ${files.length} fichiers vérifiés, prêts dans _site/`);
