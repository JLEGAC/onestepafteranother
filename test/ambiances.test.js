import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, cp, readFile, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';

test('le contrôle des palettes refuse une couleur illisible et un mode incomplet',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'pa-ambiances-'));
 try {
  await mkdir(join(dir,'scripts'));await mkdir(join(dir,'styles'));await mkdir(join(dir,'src','data'),{recursive:true});await mkdir(join(dir,'src','app'),{recursive:true});
  await cp('scripts/ambiances.mjs',join(dir,'scripts/ambiances.mjs'));
  await cp('src/app/projet-ia-validation.js',join(dir,'src/app/projet-ia-validation.js'));
  await writeFile(join(dir,'package.json'),JSON.stringify({type:'module'}));
  await cp('styles/ambiances.json',join(dir,'styles/ambiances.json'));
  await cp('styles/04-ambiances.css',join(dir,'styles/04-ambiances.css'));
  await cp('src/data/recompenses.json',join(dir,'src/data/recompenses.json'));
  const run=()=>spawnSync(process.execPath,['scripts/ambiances.mjs'],{cwd:dir,encoding:'utf8'});
  assert.equal(run().status,0);
  const path=join(dir,'styles/ambiances.json'), palette=JSON.parse(await readFile(path,'utf8'));
  palette.lavender.dark['texte-principal']=palette.lavender.dark['fond-carte'];
  await writeFile(path,JSON.stringify(palette));const fail=run();
  assert.notEqual(fail.status,0);assert.match(fail.stderr,/lavender\/dark.*texte-principal/);
  delete palette.lavender.dark['texte-principal'];await writeFile(path,JSON.stringify(palette));
  assert.match(run().stderr,/variables manquantes/);
  const initial=JSON.parse(await readFile('styles/ambiances.json','utf8'));
  for(const [text,background] of [['texte-calendrier-50','fond-calendrier-50'],['icone-blue','fond-page'],['texte-secondaire','fond-creneau-midi'],['texte-danger','fond-carte']]){
    const sample=structuredClone(initial);sample.lavender.dark[text]=sample.lavender.dark[background];
    await writeFile(path,JSON.stringify(sample));assert.notEqual(run().status,0,text+' : contraste trop faible doit être refusé');
  }
  const original=await readFile('styles/ambiances.json','utf8');
  await writeFile(path,original.replace('"forest": {','"forest": {}, "forest": {'));
  assert.match(run().stderr,/Clé répétée/);
 } finally {await rm(dir,{recursive:true,force:true});}
});
