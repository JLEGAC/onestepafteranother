import {catalogue} from './catalogues.mjs';
import {readdir,readFile,writeFile} from 'node:fs/promises';
const dir=new URL('../src/locales/',import.meta.url),read=async p=>JSON.parse(await readFile(new URL(p,dir),'utf8'));
const fr=await catalogue('fr'),registry={fr:{label:'Français',available:true},en:{label:'English',available:false}};
try { for(const [tag,v] of Object.entries(await read('languages.json'))) if(tag!=='fr' && /^[a-z]{2,3}$/.test(tag) && v?.available===false && typeof v.label==='string') registry[tag]={label:v.label,available:false}; } catch(e) { if(e.code!=='ENOENT') throw e; }
for(const item of await readdir(dir,{withFileTypes:true})){
 if(!item.isDirectory())continue;
 const tag=item.name;if(!/^[a-z]{2,3}$/.test(tag))throw Error('Code de langue incorrect : '+tag);
 const dict=await catalogue(tag);
 const params=t=>[...t.matchAll(/\{\d+\}/g)].map(m=>m[0]).sort().join();
 for(const [k,v] of Object.entries(dict))if(!Object.hasOwn(fr,k)||typeof v!=='string'||params(fr[k])!==params(v))throw Error(tag+': clé ou paramètres invalides : '+k);
 const missing=Object.keys(fr).filter(k=>!(k in dict));
 if(missing.length)console.warn('::warning::'+tag+' : '+missing.length+' traductions absentes ; le français sera utilisé.');
 for(const file of ['exemples-visite','lexique']){try{const data=await read(tag+'/'+file+'.json');const ref=await read('fr/'+file+'.json');
 function compare(a,b){if(!Array.isArray(b))throw Error('Format incorrect : '+file);const ids=new Set();for(const obj of b){const orig=a.find(x=>x.id===obj.id);if(!orig||ids.has(obj.id))throw Error('Identifiant inconnu ou en double : '+obj.id);ids.add(obj.id);if(orig.termes)compare(orig.termes,obj.termes||[]);}}compare(ref,data);
 }catch(e){if(e.code!=='ENOENT'||tag==='fr')throw e;console.warn('::warning::'+tag+'/'+file+'.json absent : français utilisé.');}}
 const label=new Intl.DisplayNames([tag],{type:'language'}).of(tag);
 registry[tag]={label:registry[tag]?.label||label[0].toLocaleUpperCase(tag)+label.slice(1),available:true};
}
await writeFile(new URL('languages.json',dir),JSON.stringify(registry,null,2)+'\n');
