import test from 'node:test';
import assert from 'node:assert/strict';
import {indexedDB} from 'fake-indexeddb';
import {createInitialState,exportObject} from '../src/data.js';
import {addXP} from '../src/gamification.js';
import {finishBranch} from '../src/app/project-editor.js';
import {stepDone,dependencyError,blockers} from '../src/identity.js';
import {initDropboxUI} from '../src/cloud/dropbox-ui.js';
import {acceptRevision,baseRevision} from '../src/cloud/dropbox.js';
import {writeWorkspace,readRecord,flushWrites,backupRecord,listBackups} from '../src/local-store.js';

test('Dropbox : vision PC + objectif mobile, retour du réseau et conflit sans écrasement',async()=>{
  const keys=new Map();
  globalThis.indexedDB=indexedDB;
  globalThis.localStorage={getItem:k=>keys.get(k)||null,setItem:(k,v)=>keys.set(k,v)};
  globalThis.window=new EventTarget();
  globalThis.document=Object.assign(new EventTarget(),{querySelector:()=>null});
  globalThis.location={search:''};
  localStorage.setItem('upa-cloud-provider','dropbox');
  localStorage.setItem('upa-dropbox-token',JSON.stringify({account_id:'mock',access_token:'test',expires_at:Date.now()+999999}));
  const base=createInitialState();
  base.stones.push({id:'i',title:'Maison',description:'',icon:'🎯'});
  base.pillars.push({id:'p',stoneId:'i',title:'Jardin'});
  let local=structuredClone(base);
  local.profile.vision='PC';addXP(local,10,'vision','first');
  await writeWorkspace(local);
  acceptRevision('initial');
  let head='mobile',uploads=0;
  const remote=structuredClone(base);
  remote.goals.push({id:'g',pillarId:'p',title:'Potager'});
  const versions={initial:base,mobile:remote};
  globalThis.fetch=async(url,options)=>{
    const arg=JSON.parse(options.headers['Dropbox-API-Arg']||'null');
    if(url.endsWith('get_metadata'))return Response.json({rev:head});
    if(url.endsWith('/download'))return Response.json(exportObject(versions[arg.path.slice(4)]));
    if(url.endsWith('list_folder'))return Response.json({entries:[]});
    if(url.endsWith('/upload')){
      if(arg.path.startsWith('/Backups/'))return Response.json({});
      assert.equal(arg.mode.update,head);
      head='merged'+(++uploads);
      versions[head]=JSON.parse(new TextDecoder().decode(options.body)).data;
      return Response.json({rev:head});
    }
    throw Error(url);
  };
  const ui=await initDropboxUI({getState:()=>local,busy:()=>false,flush:flushWrites,
    backup:()=>backupRecord('',local),replace:async value=>{local=value;await writeWorkspace(value);}});
  await ui.ready;
  assert.equal(uploads,1,ui.error);
  assert.equal(local.goals[0].title,'Potager');
  assert.equal(versions[head].profile.vision,'PC');
  assert.equal(versions[head].xp.total,10);
  assert.equal((await listBackups()).length,1);
  assert.equal((await readRecord()).revision,head);
  versions.phone=structuredClone(local);versions.phone.goals[0].title='Arbre';head='phone';
  await ui.request();assert.equal(local.goals[0].title,'Arbre');
  versions.both=structuredClone(local);versions.both.goals[0].title='Eau';head='both';
  local.goals[0].title='Terre';await writeWorkspace(local);
  await ui.request();assert.equal(local.goals[0].title,'Terre');
  assert.equal(uploads,1,ui.error);assert.equal(baseRevision(),'phone');
  assert.equal(versions.both.goals[0].title,'Eau');
});
test('Prérequis multiples et clôture en lot avec ou sans XP',()=>{
  const s=createInitialState();
  s.steps=[{id:'s',goalId:'g'},{id:'t',parentStepId:'s',goalId:'g'}];
  s.actions=['a','b','c'].map(id=>({id,stepId:id==='a'?'s':'t',status:'reserve',effort:'S'}));
  s.actions[2].dependsOnActionIds=['a','b'];
  assert.equal(blockers(s,s.actions[2]).length,2);
  s.actions[0].dependsOnActionIds=['c'];assert.match(dependencyError(s),/boucle/);
  delete s.actions[0].dependsOnActionIds;
  assert.throws(()=>finishBranch(s,s.steps[1],false,'1'));
  const other=structuredClone(s);
  finishBranch(s,{id:'g'},true,'2');
  assert.equal(s.xp.total,0);assert.ok(stepDone(s,'s'));
  finishBranch(other,other.steps[0],false,'1');
  finishBranch(other,other.steps[0],false,'1');
  assert.equal(other.xp.total,45);assert.ok(stepDone(other,'s'));
});
