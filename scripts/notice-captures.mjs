import {chromium} from 'playwright';
import {createInitialState,todayISO} from '../src/data.js';
import {mkdir} from 'node:fs/promises';
const out=process.env.CAPTURE_DIR||'screenshots/notice',origin=process.env.APP_URL||'http://127.0.0.1:8765/';
const state=createInitialState(),week=state.weeks[0],today=todayISO();
Object.assign(state.profile,{vision:'Faire de la place à la créativité et aux moments partagés.',resonance:['Créativité','Partage','Simplicité'],qualities:'Curiosité, patience'});
state.stones=[['écrire','Autrice','✍️','Je donne vie à mes histoires.'],['famille','Parent présent','🌱','Je prends du temps pour les miens.'],['admin','Gestion et obligations','📁','Je garde mes démarches en ordre.']].map(([id,title,icon,description])=>({id,title,icon,description}));
state.pillars=[['p','écrire','Écriture'],['q','écrire','Lecture'],['r','famille','Temps ensemble'],['t','admin','Papiers']].map(([id,stoneId,title])=>({id,stoneId,title}));
state.goals=[['g','p','Écrire une première scène'],['h','r','Partager un repas sans écran'],['i','t','Classer les documents du mois']].map(([id,pillarId,title])=>({id,pillarId,title}));
state.steps=[{id:'s',stoneId:'écrire',pillarId:'p',goalId:'g',title:'Trouver le début de mon histoire'}];
state.actions=[{id:'a',stoneId:'écrire',stepId:'s',title:'Noter trois idées de scènes',status:'weekly',weekId:week.id,plannedDate:today,slot:'',effort:'S'}];
state.habits=[{id:'b',linkedStoneId:'écrire',title:'Ouvrir mon carnet',active:true}];
if(process.env.DARK==='1')state.preferences.darkMode=true;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
try{
 await mkdir(out,{recursive:true});const page=await browser.newPage({locale:'fr-FR',viewport:{width:Number(process.env.CAPTURE_WIDTH)||1280,height:840},reducedMotion:'reduce'});
 await page.addInitScript(s=>{localStorage.setItem('upa-fallback',JSON.stringify(s));localStorage.setItem('upa-guide-v1:local',JSON.stringify({seen:true}));},state);
 for(const [route,name] of [['vision','vision'],['cible','identites'],['home','accueil'],['week','cap-hebdo'],['settings','mes-donnees'],['settings','dropbox']]){
  await page.goto(origin+'#'+route);await page.locator('#page-content').waitFor();
  if(route==='cible'){await page.locator('.board-goal summary').first().click();await page.locator('.identity-step summary').first().click();}
  const region=name==='mes-donnees'?page.locator('section').filter({has:page.locator('[data-action="export"]')}).last():name==='dropbox'?page.locator('#provider-settings'):null;
  if(region)await region.screenshot({path:out+'/'+name+'.png'});else await page.screenshot({path:out+'/'+name+'.png'});
  if(process.env.AXE_PATH){await page.addScriptTag({path:process.env.AXE_PATH});const result=await page.evaluate(async()=>{let r=await axe.run(document,{runOnly:['color-contrast']});return r.violations.flatMap(v=>v.nodes.map(n=>[n.target,n.any[0]?.data]));});console.log(route,JSON.stringify(result));}
 }
}finally{await browser.close();}
