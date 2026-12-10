import { readFile,writeFile } from 'node:fs/promises';
import { rejectDuplicateKeys } from '../src/app/projet-ia-validation.js';
const filename='styles/ambiances.json',output='styles/04-ambiances.css';
const source=await readFile(filename,'utf8');
rejectDuplicateKeys(source);
const data=JSON.parse(source);
const levels=JSON.parse(await readFile('src/data/recompenses.json','utf8')).ambiances;
const expected=Object.fromEntries(Object.entries(data).map(([id,entry])=>[id,['light','dark'].filter(mode=>entry[mode])]));
if(!data.forest?.light||!data.forest?.dark)throw Error('La palette Forêt doit exister en clair et sombre.');
for(const [id,entry] of Object.entries(data)) {
 if(!/^[a-z][a-z0-9-]{0,40}$/.test(id))throw Error('Identifiant invalide : '+id);
 if(typeof entry.nom!=='string'||!entry.nom.trim())throw Error(id+' : nom manquant');
 if(entry.traduction!==undefined && typeof entry.traduction!=='string')throw Error(id+' : traduction invalide');
 if(Object.keys(entry).some(k=>!['nom','traduction','light','dark'].includes(k)))throw Error(id+' : champ inconnu');
 if(!expected[id].includes('dark'))throw Error(id+' : palette sombre manquante');
 if(!Object.hasOwn(levels,id))throw Error(id+' : niveau absent de recompenses.json');
}
for(const id of Object.keys(levels))if(!data[id])throw Error(id+' : palette absente.');
const keys=['fond-page','fond-carte','fond-accentue','texte-principal','texte-secondaire','texte-lien','fond-bouton','texte-bouton','texte-danger','contour',...['0','1','50','100'].flatMap(n=>['fond-calendrier-'+n,'texte-calendrier-'+n]),...['matin','midi','apres-midi','soir','journee'].map(n=>'fond-creneau-'+n),...['gold','green','blue','purple','rose'].map(n=>'icone-'+n),...['s','m','l','xl','xxl'].map(n=>'fond-effort-'+n)];
const pairs=[['texte-principal','fond-page',4.5],['texte-principal','fond-carte',4.5],['texte-principal','fond-accentue',4.5],['texte-secondaire','fond-carte',4.5],['texte-secondaire','fond-page',4.5],['texte-secondaire','fond-accentue',4.5],['texte-lien','fond-page',4.5],['texte-lien','fond-accentue',4.5],['texte-lien','fond-carte',4.5],['texte-bouton','fond-bouton',4.5],...['fond-page','fond-carte','fond-accentue'].map(bg=>['texte-danger',bg,4.5]),['contour','fond-carte',3],['contour','fond-page',3],['contour','fond-accentue',3],...['matin','midi','apres-midi','soir','journee'].map(n=>['contour','fond-creneau-'+n,3]),...['s','m','l','xl','xxl'].map(n=>['contour','fond-effort-'+n,3]),...['0','1','50','100'].map(n=>['texte-calendrier-'+n,'fond-calendrier-'+n,4.5]),...['matin','midi','apres-midi','soir','journee'].flatMap(n=>['texte-principal','texte-secondaire','texte-lien'].map(text=>[text,'fond-creneau-'+n,4.5])),...['gold','green','blue','purple','rose'].flatMap(n=>['fond-page','fond-carte','fond-accentue'].map(bg=>['icone-'+n,bg,4.5])),...['s','m','l','xl','xxl'].flatMap(n=>['texte-principal','texte-secondaire','texte-lien'].map(text=>[text,'fond-effort-'+n,4.5]))];
function luminance(hex) {
 const values=hex.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
 return .2126*values[0]+.7152*values[1]+.0722*values[2];
}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
let css='/* Généré par scripts/ambiances.mjs depuis styles/ambiances.json. */\n';
for(const [theme,modes] of Object.entries(expected)) for(const mode of modes){
 const v=data[theme]?.[mode];
 if(!v || Object.keys(v).sort().join()!==keys.slice().sort().join())throw Error(theme+'/'+mode+' : variables manquantes ou inconnues');
 for(const k of keys)if(!/^#[0-9a-f]{6}$/i.test(v[k]))throw Error(theme+'/'+mode+'/'+k+' : couleur invalide');
 for(const [a,b,min] of pairs){const n=contrast(v[a],v[b]);if(n<min)throw Error(theme+'/'+mode+' : '+a+' sur '+b+' = '+n.toFixed(2)+' < '+min);}
 const aliases='--paper:var(--fond-page);--white:var(--fond-carte);--green-pale:var(--fond-accentue);--ink:var(--texte-principal);--muted:var(--texte-secondaire);--green:var(--texte-lien);--line:var(--contour);';
 css+=`:root[data-theme="${theme}"][data-mode="${mode}"]{${keys.map(k=>`--${k}:${v[k]};`).join('')}${aliases}}\n`;
}
for(const [id,modes] of Object.entries(expected)){const v=data[id][modes.includes('light')?'light':'dark'];css+=`.theme-swatch.theme-${id}{background:${v['fond-bouton']};color:${v['texte-bouton']}}\n`;}
css+=`
/* Les composants utilisent les mêmes rôles pour toutes les ambiances. */
:root[data-theme][data-mode] .reward-theme-sample{background:var(--fond-accentue);color:var(--texte-principal)}
:root[data-theme][data-mode] .modal-head{background:var(--fond-carte);color:var(--texte-principal);border-color:var(--contour)}
:root[data-theme][data-mode] .modal-head .text-button{color:var(--texte-lien)}
:root[data-theme][data-mode] :is(.button-primary,.round-add){background:var(--fond-bouton);color:var(--texte-bouton)}
:root[data-theme][data-mode] :is(.habit-today-card,.habit-calendar-section){background:var(--fond-carte);color:var(--texte-principal);border-color:var(--contour)}
:root[data-theme][data-mode] .habit-today-card>small{color:var(--texte-secondaire)}
:root[data-theme][data-mode] .habit-today-card>strong{color:var(--texte-lien)}

:root[data-theme][data-mode] .modal-card:has(.vision-lightbox) .modal-head{background:#171717;color:#fff;border-color:#3b3b3b}
:root[data-theme][data-mode] .modal-card:has(.vision-lightbox) .modal-head .text-button{color:#fff}
`;
if(process.argv.includes('--write'))await writeFile(output,css);
else if(await readFile(output,'utf8')!==css)throw Error('Palette CSS périmée : lancer node scripts/ambiances.mjs --write');
console.log('Palettes WCAG vérifiées : '+Object.values(expected).flat().length+' combinaisons.');
