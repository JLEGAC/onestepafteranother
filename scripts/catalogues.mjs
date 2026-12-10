import {readFile} from 'node:fs/promises';
import {rejectDuplicateKeys} from '../src/app/projet-ia-validation.js';
const root=new URL('../src/locales/',import.meta.url);
export async function catalogue(tag){
 const parts=JSON.parse(await readFile(new URL('catalogues.json',root),'utf8'));
 if(!Array.isArray(parts)||new Set(parts).size!==parts.length||parts.some(x=>!/^[-a-z]+$/.test(x)))throw Error('Liste des catalogues invalide');
 const result={};
 for(const part of parts){
  const raw=await readFile(new URL(tag+'/interface/'+part+'.json',root),'utf8');rejectDuplicateKeys(raw);
  const items=JSON.parse(raw);
  if(!items||Array.isArray(items)||typeof items!=='object')throw Error(tag+'/'+part+' : objet attendu');
  for(const [key,value] of Object.entries(items)){if(Object.hasOwn(result,key))throw Error(tag+': clé en double : '+key);result[key]=value;}
 }
 return result;
}
