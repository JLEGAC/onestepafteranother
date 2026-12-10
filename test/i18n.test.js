import test from 'node:test';
import assert from 'node:assert/strict';
import {languages,resolveLanguage,readPreference,setPreference,overlayContent,languageSelect,tr,localizedData} from '../src/i18n.js';
test('available languages and unsupported languages fall back correctly',()=>{
 assert.equal(resolveLanguage('auto',['pt-BR','en-GB']),'en');
 assert.equal(resolveLanguage('en',['en-US']),'en');
 assert.equal(resolveLanguage('fr',['en-GB']),'fr');
 assert.equal(resolveLanguage('pt',['pt-PT']),'fr');
 globalThis.location={reload(){}};
 assert.equal(tr('profile.language.auto'),'Automatique (langue du navigateur)');
 const map=new Map();globalThis.localStorage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 setPreference('en');assert.equal(readPreference(),'en');assert.match(languageSelect(),/value="en" selected>English/);
 assert.equal(map.size,1);setPreference('fr');assert.equal(readPreference(),'fr');setPreference('auto');assert.equal(readPreference(),'auto');delete globalThis.localStorage;
});
test('available catalogs follow browser priority and explicit choice',()=>{
 const registry={...languages,en:{available:true}};
 assert.equal(resolveLanguage('auto',['pt-PT','en-US','fr-FR'],registry),'en');
 assert.equal(resolveLanguage('fr',['en-US'],registry),'fr');
 assert.equal(resolveLanguage('en\" onmouseover=\"alert(1)',['fr'],{'en\" onmouseover=\"alert(1)':{available:true}}),'fr');
 assert.equal(resolveLanguage('constructor',['fr'],registry),'fr');
 assert.equal(resolveLanguage('auto',['EN-us'],registry),'en');
});
test('localized examples retain IDs, filters, cross-references and missing French fields',async()=>{
 const base=await localizedData('exemples-visite'),one=base[0],local=overlayContent(base,[{id:one.id,titre:'TEST',usages:['different']}]);
 assert.equal(local[0].titre,'TEST');assert.deepEqual(local[0].usages,one.usages);assert.deepEqual(local[0].microAction,one.microAction);assert.deepEqual(local.map(v=>v.id),base.map(v=>v.id));assert.notEqual(one.titre,'TEST');
});
