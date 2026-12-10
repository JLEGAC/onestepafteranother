// Device preference is intentionally separate from exportable workspace data.
const base = new URL('./locales/', import.meta.url);
const key = 'upa-language';
async function json(name) {
  const url = new URL(name, base);
  if (url.protocol === 'file:' && typeof process !== 'undefined') {
    const {readFile}=await import('node:fs/promises');
    return JSON.parse(await readFile(url,'utf8'));
  }
  const response=await fetch(url);
  if(!response.ok)throw Error('Catalogue indisponible : '+name);
  return response.json();
}
export const languages=await json('languages.json');
export function readPreference(){try{return localStorage.getItem(key)||'auto';}catch{return 'auto';}}
export function resolveLanguage(choice,preferred,registry=languages){
  for(const tag of choice==='auto'?preferred:[choice]){
    const code=String(tag).toLowerCase().split('-')[0];
    if(/^[a-z]{2,3}$/.test(code) && Object.hasOwn(registry,code) && registry[code]?.available)return code;
  }
  return 'fr';
}
const preferred=()=>globalThis.navigator?.languages||[globalThis.navigator?.language||'fr'];
export let language=resolveLanguage(readPreference(),preferred());
async function loadMessages(tag) {
 if(typeof __PACKED_LOCALES__!=='undefined')return json(tag+'/interface.json');
 const parts=await json('catalogues.json'), results=await Promise.all(parts.map(part=>json(tag+'/interface/'+part+'.json')));
 return Object.assign({},...results);
}
let messages;
try{messages=await loadMessages(language);}catch(error){if(language==='fr')throw error;language='fr';messages=await loadMessages('fr');}
if(language!=='fr' && typeof __PACKED_LOCALES__==='undefined')messages={...await loadMessages('fr'),...messages};
export const formatLocale=language==='fr'?'fr-FR':language;
if(globalThis.document?.documentElement)document.documentElement.lang=language;
export function tr(id,...values){return (messages[id]??id).replace(/\{(\d+)\}/g,(_,n)=>String(values[Number(n)-1]));}
// The French manifest is the default until the active app language is known.
const appManifest=globalThis.document?.querySelector?.('link[rel="manifest"]');
if(appManifest && language==="en"){
  document.title=tr('views.un_pas_apres_l_autre');
  const description=document.querySelector('meta[name="description"]');
  if(description)description.content=tr('presentation.description');
  if(typeof __PACKED_LOCALES__!=='undefined')appManifest.href='manifest.en.json';
}
export function attrText(id,...values){return tr(id,...values).replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');}
export function setPreference(value){
  if(value!=='auto' && (typeof value !== 'string' || !/^[a-z]{2,3}$/.test(value) || !Object.hasOwn(languages,value) || !languages[value]?.available))return;
  try{localStorage.setItem(key,value);}catch{return;}
  if(resolveLanguage(value,preferred())!==language)location.reload();
}
export function languageSelect(){
 const current=readPreference(),opts=[['auto',tr('profile.language.auto')],...Object.entries(languages).filter(([,v])=>v.available).map(([id,v])=>[id,v.label])];
 const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 return `<label class="preference-row"><span><b>${esc(tr('profile.language.label'))}</b></span><select data-language>${opts.map(([id,text])=>`<option value="${id}"${id===current?' selected':''}>${esc(text)}</option>`).join('')}</select></label>`;
}
// IDs, filters, cross-references and scenario membership come from the French source.
export function overlayContent(base,translation){
 if(Array.isArray(base)){if(base.every(v=>v&&typeof v==='object'&&v.id))return base.map(v=>overlayContent(v,translation?.find?.(x=>x.id===v.id)));return Array.isArray(translation)?translation:base;}
 if(base&&typeof base==='object')return Object.fromEntries(Object.entries(base).map(([k,v])=>[k,['id','usages','voirAussi'].includes(k)?v:overlayContent(v,translation?.[k])]));
 return typeof translation===typeof base?translation:base;
}
export async function localizedData(name){
 const data=await json('fr/'+name+'.json');if(language==='fr')return data;
 try{return overlayContent(data,await json(language+'/'+name+'.json'));}catch{return data;}
}
