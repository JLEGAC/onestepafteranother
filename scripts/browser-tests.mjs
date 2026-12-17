import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,writeFile,cp,mkdtemp,rm,readdir,rename,mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const temporary=await mkdtemp(path.join(tmpdir(),'pasapas-browser-'));
await cp('_site',path.join(temporary,'a'),{recursive:true});
await cp('_site',path.join(temporary,'b'),{recursive:true});
const old=(await readdir(path.join(temporary,'a/releases')))[0],next=old+'b';
await rename(path.join(temporary,'b/releases',old),path.join(temporary,'b/releases',next));
let shell=(await readFile(path.join(temporary,'b/index.html'),'utf8')).replaceAll(old,next);
await writeFile(path.join(temporary,'b/index.html'),shell);
await writeFile(path.join(temporary,'b/releases',next,'index.html'),shell);
let sw=(await readFile(path.join(temporary,'b/sw.js'),'utf8')).replaceAll(old,next);
const match=sw.match(/const FILES = (\[.*\]);/);
const files=JSON.parse(match[1]);
for(const f of files)if(f.url.endsWith('/index.html'))f.integrity='sha256-'+createHash('sha256').update(shell).digest('base64');
sw=sw.replace(match[0],`const FILES = ${JSON.stringify(files)};`);
await writeFile(path.join(temporary,'b/sw.js'),sw);
let version='a';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 try {
 const url=new URL(req.url,'http://localhost');
 const relative=decodeURIComponent(url.pathname).replace(/^\//,'')||'index.html';
 const file=path.resolve(temporary,version,relative);
 if(!file.startsWith(path.join(temporary,version)+path.sep))throw Error('path');
 res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');
 res.end(await readFile(file));
 }catch{res.statusCode=404;res.end('not found');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url=`http://127.0.0.1:${server.address().port}/`;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{} )});
const context=await browser.newContext({locale:'fr-FR',viewport:{width:390,height:844}});
const errors=[];context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
let stage='initialisation';
const events=[];
function mark(message){stage=message;console.log(message);}
function observe(ctx){
 ctx.on('page',p=>{
  p.on('console',m=>{if(m.type()==='error')events.push({type:'console',message:m.text()});});
  p.on('pageerror',e=>events.push({type:'pageerror',message:e.stack}));
  p.on('requestfailed',r=>events.push({type:'requestfailed',url:r.url(),message:r.failure()?.errorText}));
  p.on('response',r=>{if(r.status()>=400)events.push({type:'http',status:r.status(),url:r.url()});});
 });
}
observe(context);
async function diagnostics(error){
 const report={stage,error:error.stack||String(error),servedVersion:version,events:events.slice(-60),pages:[]};
 for(const ctx of browser.contexts())for(const p of ctx.pages()) {
  try{report.pages.push(await p.evaluate(async()=>{
   const reg=await navigator.serviceWorker.getRegistration();
   const describe=w=>w?{state:w.state,script:w.scriptURL}:null;
   return {url:location.href,scriptAttribute:document.querySelector('script[type=module]')?.getAttribute('src'),
    scriptURL:document.querySelector('script[type=module]')?.src,appLoaded:!!document.querySelector('#page-content'),
    bannerVisible:!!document.querySelector('.update-banner:not([hidden])'),
    controller:describe(navigator.serviceWorker.controller),active:describe(reg?.active),waiting:describe(reg?.waiting),installing:describe(reg?.installing),
    caches:await caches.keys(),text:document.body.innerText.slice(0,800)};
  }));}catch(e){report.pages.push({url:p.url(),diagnosticError:e.message});}
 }
 console.error('PWA DEBUG '+JSON.stringify(report,null,2));
 await mkdir('test-results',{recursive:true});
 await writeFile('test-results/browser-debug.json',JSON.stringify(report,null,2));
}
let page=await context.newPage();
const ready=async p=>{await p.waitForSelector('#page-content');};
const rewardTab=async id=>page.locator('#tab-reward-'+id).click();
const activityReady=(p,id)=>p.locator('[data-activity-mounted="'+id+'"]').waitFor();
const launchReward=async(p,id)=>{
 await p.locator('[data-open-reward="'+id+'"]').click();
 await activityReady(p,id);
};
try {
 await page.goto(url+'?installer=1');await page.getByRole('dialog').waitFor();
 await page.getByRole('button',{name:'Fermer',exact:true}).click();
 await page.goto(url);await page.getByRole('button',{name:'Me guider',exact:true}).click();
 await page.getByRole('button',{name:'Personnel',exact:true}).click();
 await page.getByRole('button',{name:'Choisir pour moi'}).click();
 await page.locator('.tour-card [data-guide="next"]').click();
 await page.locator('.tour-card [data-guide="prev"]').click();
 await page.locator('.tour-card [data-guide="pause"]').click();
 await page.locator('[data-action="edit-vision"]').first().click();
 await page.locator('#vision-form input').fill('Avancer sereinement');
 await page.locator('button[form="vision-form"]').click();
 await page.waitForFunction(()=>!document.querySelector('#vision-form'));
 const achievementNotice=page.locator('#achievement-notice');
 await achievementNotice.getByText('Ma boussole',{exact:false}).waitFor();
 await achievementNotice.locator('.achievement-xp').waitFor();
 assert.equal(await achievementNotice.locator('.achievement-xp').textContent(),'+10 XP');
 assert.equal(await page.locator('.confetti-reveal i').count(),56);
 await achievementNotice.getByRole('button',{name:'Voir mes réussites'}).click();
 await page.waitForURL(/#rewards$/);
 assert.equal(await achievementNotice.isVisible(),false);
 await page.goto(url);await ready(page);
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.locator('[data-energy]').first().click();
 await page.locator('.xp-earned').waitFor();
 assert.equal(await page.locator('.confetti-layer').count(),0);
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.locator('[data-mood]').first().click();
 await page.waitForFunction(()=>document.querySelectorAll('.confetti-xp i').length===24);
 await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await page.goto(url);await ready(page);
 assert.match(await page.locator('#app').innerText(),/Avancer sereinement/);
 mark('✓ première installation, saisie et conservation de la vision');
 mark('Vérification des identités, étapes et dépendances');
 await page.locator('.bottom-nav [data-page="cible"]').click();
 await page.locator('.page-title-row [data-action="new-stone"]').click();
 await page.locator('#stone-form [name="title"]').fill('Je suis une super maman');
 await page.locator('#stone-form [name="description"]').fill('Présente et attentive');
 await page.locator('button[form="stone-form"]').click();
 await page.locator('[data-identity-panel-toggle="pillars"]').click();
 await page.locator('[data-identity-panel="pillars"] [data-action="new-pillar"]').click();
 await page.locator('#pillar-form [name="title"]').fill('Transmission');
 await page.locator('#pillar-form [data-symbol-open]').click();
 await page.locator('#pillar-form [data-symbol-type]').selectOption('mono');
 await page.locator('#pillar-form [data-symbol-search]').fill('coeur');
 await page.locator('#pillar-form [data-choice="♡"]').click();
 await page.locator('#pillar-form [data-symbol-color] select').selectOption('purple');
 await page.locator('button[form="pillar-form"]').click();
 await page.locator('[data-action="new-goal"]').click();
 assert.notEqual(await page.locator('#goal-form [name="pillar"]').inputValue(),'');
 await page.locator('#goal-form [name="title"]').fill('Partager un moment');
 await page.locator('button[form="goal-form"]').click();
 await page.locator('.board-goal[open]').waitFor();
 await page.locator('[data-action="edit-goal"]').click();
 await page.locator('[data-add-row="step"]').click();
 await page.locator('[data-title]').fill('Organiser les papiers');
 await page.locator('button[form="goal-form"]').click();
 await page.locator('[data-action="edit-step"]').click();
 const iconPanel=page.locator('#step-form details:has([data-symbol-open]) > summary');
 if(await iconPanel.count())await iconPanel.click();
 await page.locator('#step-form [data-symbol-open]').click();
 await page.locator('#step-form [data-symbol-search]').fill('lecture');
 await page.locator('#step-form [data-choice="📖"]').click();
 await page.locator('[data-add-row="action"]').click();
 await page.locator('[data-title]').fill('Rassembler la corbeille');
 await page.locator('[data-title]').press('Enter');
 await page.locator('[data-title]').last().fill('Classer les factures');
 await page.locator('[data-row-deps] summary').last().click();
 await page.locator('[data-row-deps] input').last().check();
 await page.locator('button[form="step-form"]').click();
 await page.locator('.identity-step [data-action="edit-action"]').first().click();
 await page.locator('details:has([name="cue"]) > summary').last().click();
 await page.locator('#action-form [name="cue"]').fill('Après le café, ouvrir le tiroir.');
 await page.locator('button[form="action-form"]').click();
 const dependent=page.locator('.action-card').filter({has:page.getByRole('heading',{name:'Classer les factures',exact:true})});
 assert.equal(await dependent.locator('[data-action="complete-action"]').isDisabled(),true);
 await dependent.locator('[data-action="plan-action"]').click();
 await page.getByRole('button',{name:'Planifier d’abord l’action préalable',exact:true}).click();
 const dates=await page.locator('#schedule-action-form [name="date"] option').evaluateAll(options=>options.map(o=>o.value).filter(Boolean));
 await page.locator('#schedule-action-form [name="date"]').selectOption(dates[0]);
 await page.locator('#schedule-action-form [name="slot"]').selectOption('morning');
 await page.locator('button[form="schedule-action-form"]').click();
 await dependent.locator('[data-action="plan-action"]').click();
 await page.locator('#schedule-action-form [name="date"]').selectOption(dates[0]);
 await page.locator('#schedule-action-form [name="slot"]').selectOption('morning');
 await page.locator('button[form="schedule-action-form"]').click();
 await page.locator('.bottom-nav [data-page="week"]').click();
 const firstFocus=page.locator('.action-card').filter({has:page.getByRole('heading',{name:'Rassembler la corbeille',exact:true})});
 await firstFocus.locator('[data-action="pin-today"]').click();
 await page.locator('.bottom-nav [data-page="home"]').click();
 await page.locator('.is-daily-focus').getByText('Après le café, ouvrir le tiroir.',{exact:false}).waitFor();
 const previous=page.locator('.action-card').filter({has:page.getByRole('heading',{name:'Rassembler la corbeille',exact:true})});
 await previous.locator('[data-action="complete-action"]').click();
 await page.getByText('Petits pas II : 1/10',{exact:true}).waitFor();
 assert.equal(await page.locator('.xp-earned progress, #achievement-notice:not([hidden]) .achievement-xp progress').evaluate(p=>p.value),1);
 await previous.locator('.done-ribbon').getByText('Ton pas du jour est fait : Rassembler la corbeille',{exact:true}).waitFor();
 await page.locator('.bottom-nav [data-page="cible"]').click();
 await page.locator('[data-action="stone-detail"]').click();
 await page.waitForFunction(()=>{const cards=[...document.querySelectorAll('.action-card')];return cards.find(c=>c.querySelector('h3')?.textContent==='Classer les factures')?.querySelector('[data-action="complete-action"]')?.disabled===false;});
 await dependent.locator('[data-action="complete-action"]').click();
 await page.locator('[data-action="edit-step"]').click();
 await page.locator('#step-form [name="title"]').fill('Les papiers sont organisés');
 await page.locator('button[form="step-form"]').click();
 await page.locator('.identity-step summary strong').filter({hasText:'Les papiers sont organisés'}).first().waitFor();
 await page.locator('[data-action="edit-step"]').click();
 await page.locator('[data-add-row="step"]').click();
 await page.locator('[data-title]').fill('Préparer le dossier bébé');
 await page.locator('button[form="step-form"]').click();
 await page.locator('.identity-step .identity-step').filter({hasText:'Préparer le dossier bébé'}).waitFor();
 assert.equal(await page.locator('.identity-step .identity-step').count(),1);
 await page.locator('.identity-step .identity-step [data-action="edit-step"]').click();
 const editStep=page.locator('#step-form');
 await editStep.locator('details:has([data-new-step-goal]) > summary').click();
 await editStep.locator('[data-new-step-goal]').click();
 await editStep.locator('[data-detached-step-hint]').waitFor();
 await editStep.locator('[name="newGoalTitle"]').fill('Projet abandonné');
 await page.locator('dialog[open] [data-action="close-modal"]').click();
 assert.equal(await page.locator('.board-goal').filter({hasText:'Projet abandonné'}).count(),0);
 await page.locator('.identity-step .identity-step [data-action="edit-step"]').click();
 await editStep.locator('details:has([data-new-step-goal]) > summary').click();
 await editStep.locator('[data-new-step-goal]').click();
 await editStep.locator('[name="newGoalTitle"]').fill('Dossier prêt');
 await editStep.locator('[name="description"]').fill('Le formulaire conserve cette précision');
 await page.locator('button[form="step-form"]').click();
 const inlineGoal=page.locator('.board-goal').filter({hasText:'Dossier prêt'});
 await inlineGoal.getByText('Préparer le dossier bébé',{exact:true}).waitFor();
 mark('✓ création d’un objectif depuis une étape, annulation et rattachement');
 await mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/identites-mobile.png',fullPage:true});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'test-results/identites-desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await page.locator('.bottom-nav [data-page="home"]').click();
 await page.locator('#win-form [name="win"]').fill('J’ai organisé les papiers');
 await page.locator('#win-form [name="related"]').selectOption({label:'🎯 Je suis une super maman'});
 await page.getByRole('button',{name:'Enregistrer ma victoire',exact:true}).click();
 await page.locator('.win-item').filter({hasText:'J’ai organisé les papiers'}).waitFor();
 assert.equal(await page.locator('#win-form [name="win"]').inputValue(),'');
 assert.match(await page.locator('.win-item').first().innerText(),/Je suis une super maman/);
 await page.locator('.bottom-nav [data-page="cible"]').click();
 await page.locator('[data-action="stone-detail"]').click();
 await page.locator('.pillar-chip .symbol-ink-purple').first().waitFor();
 assert.equal(await page.locator('.pillar-chip .symbol-ink-purple').first().innerText(),'♡');
 assert.equal(await page.locator('.identity-step summary .chosen-symbol').first().innerText(),'📖');
 await page.locator('[data-action="edit-stone"]').click();
 await page.locator('#stone-form [data-symbol-remove]').click();
 await page.locator('button[form="stone-form"]').click();
 await page.locator('#stone-form').waitFor({state:'detached'});
 await page.reload(); await ready(page);
 assert.equal(await page.locator('.identity-intro h1 .chosen-symbol').count(),0);
 assert.equal(await page.locator('.pillar-chip .symbol-ink-purple').first().innerText(),'♡');
 await page.locator('[data-action="edit-stone"]').click();
 await page.locator('#modal-root [data-action="new-habit"]').click();
 await page.locator('#habit-form [name="title"]').fill('Lire ensemble');
 await page.locator('#habit-form [data-symbol-open]').click();
 await page.locator('#habit-form [data-symbol-category] select').selectOption('Récents');
 await page.locator('#habit-form [data-choice="📖"]').click();
 await page.locator('button[form="habit-form"]').click();
 await page.locator('.identity-habits .chosen-symbol').waitFor();
 assert.equal(await page.locator('.identity-habits .chosen-symbol').innerText(),'📖');
 await page.locator('.bottom-nav [data-page="habits"]').click();
 const habit=page.locator('.habit-row').filter({hasText:'Lire ensemble'});
 await habit.locator('[data-action="edit-habit"]').click();
 await page.locator('#habit-form [name="weeklyTarget"]').fill('4');
 await page.locator('button[form="habit-form"]').click();
 await habit.getByText('Cette semaine : 0/4 jours').waitFor();
 await habit.locator('[data-action="edit-habit"]').click();
 await page.locator('[data-action="pause-habit"]').click();
 await habit.getByText('En pause',{exact:false}).waitFor();
 assert.equal(await habit.locator('[data-action="toggle-habit"]').isDisabled(),true);
 await habit.locator('[data-action="edit-habit"]').click();
 await page.locator('[data-action="pause-habit"]').click();
 await habit.locator('[data-action="toggle-habit"]:enabled').waitFor();
 mark('✓ pas du jour, repère facultatif, objectif hebdomadaire et pause');
 mark('✓ icônes sur les identités, piliers, étapes et habitudes : choix, couleur, retrait et conservation');
 mark('Vérification des colonnes compactes, de Vision et de l’avatar');
 const profileLink=page.locator('.header-icon[data-page="profile"]');
 const settingsLink=page.locator('.header-icon[data-page="settings"]');
 await profileLink.click();
 assert.match(page.url(),/#profile$/);
 await page.locator('.xp-profile-card [data-page="rewards"]').click();
 const overview=page.locator('#reward-overview');
 await overview.waitFor();
 assert.equal(await page.locator('#tab-reward-overview').getAttribute('aria-selected'),'true');
 assert.equal(await overview.locator('.reward-overview-tile').count(),3);
 await overview.getByRole('button',{name:/Spirographe.*Niveau 2/}).waitFor();
 await overview.locator('[data-overview-jump="reward-pauses"]').first().click();
 await page.locator('#reward-pauses').waitFor();
 const badgeTab=page.locator('#tab-reward-badges');
 await badgeTab.focus();
 await page.keyboard.press('End');
 assert.equal(await page.locator('#tab-reward-journal').getAttribute('aria-selected'),'true');
 await page.locator('#reward-journal').getByText('Ma boussole',{exact:false}).waitFor();
 await badgeTab.click();
 await page.locator('[data-badge-family-filter]').selectOption('actions');
 assert.equal(await page.locator('[data-badge-family="secrets"]').isVisible(),false);
 await page.locator('[data-badge-family-filter]').selectOption('');
 await rewardTab('pauses');
 await page.locator('.reward-experience').first().waitFor();
 await page.goBack();
 await page.locator('.xp-profile-card').waitFor();
 await page.locator('[data-action="avatar"]').click();
 await page.locator('#avatar-form [data-symbol-open]').click();
 await page.locator('#avatar-form [data-symbol-custom] summary').click();
 await page.locator('#avatar-form [data-symbol-input]').fill('AB');
 assert.equal(await page.locator('#avatar-form [data-symbol-apply]').isDisabled(),true);
 await page.locator('#avatar-form [data-symbol-input]').fill('👩🏽‍🔧');
 assert.equal(await page.locator('#avatar-form [data-symbol-custom-preview]').textContent(),'👩🏽‍🔧');
 await page.locator('#avatar-form [data-symbol-apply]').click();
 await page.locator('[form="avatar-form"]').click();
 await profileLink.filter({hasText:'👩🏽‍🔧'}).waitFor();
 await page.locator('[data-action="avatar"]').click();
 await page.locator('#avatar-form [data-symbol-default]').click();
 assert.equal(await page.locator('#avatar-form [name="avatar"]').inputValue(),'👤');
 await page.keyboard.press('Escape');
 await page.locator('.xp-pill').click();
 await page.getByRole('heading',{name:'Progression',exact:true}).waitFor();
 assert.equal(await page.locator('[data-setting="darkMode"]').count(),0);
 await page.locator('.bottom-nav [data-page="cible"]').click();
 await page.locator('[data-action="new-admin-stone"]').click();
 await page.locator('.identity-board > article.identity-admin').waitFor();
 assert.equal(await page.locator('.identity-board > article').last().evaluate(el=>el.classList.contains('identity-admin')),true);
 const firstIdentity=page.locator('.identity-board > article').first();
 const info=firstIdentity.locator('[data-identity-panel="info"]');
 const pillarsPanel=firstIdentity.locator('[data-identity-panel="pillars"]');
 const pillarToggle=firstIdentity.locator('[data-identity-panel-toggle="pillars"]');
 const infoToggle=firstIdentity.locator('[data-identity-panel-toggle="info"]');
 assert.equal(await info.isVisible(),false);
 await infoToggle.click();
 await info.getByText('Présente et attentive').waitFor();
 await pillarToggle.click();
 await pillarsPanel.waitFor();
 assert.equal(await info.isVisible(),false);
 await firstIdentity.locator('[data-action="edit-stone"]').click();
 await page.locator('#stone-form').waitFor();
 assert.equal(await pillarsPanel.isVisible(),false);
 await page.keyboard.press('Escape');
 await pillarToggle.click();
 for (const [title, symbol] of [['Lecture','Ω'],['Repos','🪷']]) {
  await pillarsPanel.locator('[data-action="new-pillar"]').click();
  await page.locator('#pillar-form [name="title"]').fill(title);
  await page.locator('#pillar-form [data-symbol-open]').click();
  await page.locator('#pillar-form [data-symbol-custom] summary').click();
  await page.locator('#pillar-form [data-symbol-input]').fill(symbol);
  await page.locator('#pillar-form [data-symbol-input]').press('Enter');
  await page.locator('button[form="pillar-form"]').click();
  const chip=firstIdentity.locator('.pillar-chip').filter({hasText:symbol});
  await chip.waitFor();
  assert.equal(await chip.getAttribute('aria-label'),title);
 }
 assert.equal(await pillarsPanel.locator('.pillar-management').count(),3);
 for (const width of [390,1280]) {
  await page.setViewportSize({width,height:844});
  assert.ok(await pillarsPanel.locator('.pillar-management').evaluateAll(rows=>rows.every(r=>Math.abs(r.querySelector('b').getBoundingClientRect().top + r.querySelector('b').getBoundingClientRect().height/2 - (r.querySelector('[data-action="edit-pillar"]').getBoundingClientRect().top + r.querySelector('[data-action="edit-pillar"]').getBoundingClientRect().height/2))<2)));
 }
 await page.setViewportSize({width:390,height:844});
 await pillarToggle.click();
 const row=firstIdentity.locator('.pillar-chips');
 assert.ok(await row.locator('.pillar-chip').evaluateAll(chips=>new Set(chips.map(c=>c.offsetTop)).size===1));
 assert.equal(await row.evaluate(el=>el.scrollWidth>el.clientWidth),false);
 await row.getByRole('button',{name:'Lecture',exact:true}).hover();
 assert.equal(await firstIdentity.locator('[data-pillar-caption]').textContent(),'Lecture');
 await firstIdentity.locator('[data-action="new-goal"]').click();
 const pillarSelect=page.locator('#goal-form [name="pillar"]');
 assert.equal(await pillarSelect.inputValue(),'');
 await pillarSelect.selectOption({label:'Lecture'});
 await page.locator('#goal-form [name="title"]').fill('Lire ensemble');
 await page.locator('button[form="goal-form"]').click();
 const reading=firstIdentity.locator('.board-goal').filter({hasText:'Lire ensemble'});
 assert.equal(await reading.locator('.pillar-number').getAttribute('title'),'Lecture');
 assert.match(await reading.locator('.pillar-number').innerText(),/2$/);
 assert.equal(await firstIdentity.locator('.identity-goals .board-goal').count(),3);
 const expand=firstIdentity.locator('[data-expand-tree]');
 await expand.click();
 if(await firstIdentity.locator('.board-goal[open]').count())await expand.click();
 assert.equal(await firstIdentity.locator('.board-goal[open]').count(),0);
 await expand.click();
 assert.equal(await firstIdentity.locator('.board-goal[open]').count(),3);
 await reading.locator('[data-action="edit-goal"]').click();
 await page.locator('[data-add-row="step"]').click();
 await page.locator('[data-title]').fill('Ouvrir un livre');
 await page.locator('[name=finish]').check();
 await page.locator('button[form="goal-form"]').click();
 await page.locator('[data-confirm] button').last().click();
 assert.equal(await reading.locator('.identity-step').count(),0);
 await page.locator('[name=finish]').check();
 await page.locator('button[form="goal-form"]').click();
 await page.locator('[data-confirm] button').first().click();
 await reading.getByText('1/1',{exact:true}).waitFor();
 const pillar=page.locator('.pillar-chip[data-id]:not([data-id=""])').first();
 await pillar.click();
 assert.equal(await pillar.getAttribute('aria-pressed'),'true');
 assert.equal(await reading.count(),0);
 await pillar.click();
 assert.equal(await reading.count(),1);
 assert.equal(await pillar.getAttribute('aria-pressed'),'false');
 await page.locator('.bottom-nav [data-page="vision"]').click();
 assert.equal(await page.locator('.vision-description').first().isVisible(),false);
 await page.locator('.vision-overview summary').click();
 await page.locator('.vision-description').first().getByText('Présente et attentive').waitFor();
 assert.equal(await page.locator('.vision-identities > article').last().evaluate(el=>el.classList.contains('identity-admin')),true);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.reload();await ready(page);
 await profileLink.filter({hasText:'👩🏽‍🔧'}).waitFor();
 mark('✓ colonnes compactes, filtres, descriptions, progression et avatar persistant');

 await page.locator('.header-icon[data-page="settings"]').click();
 await page.locator('.dropbox-privacy summary').click();
 assert.match(await page.locator('.dropbox-privacy').innerText(),/ni ton adresse e-mail Dropbox ni le contenu de tes sauvegardes/);
 assert.equal(await page.locator('[data-language], [data-theme-select]').count(),0);
 await profileLink.click();
 const languageControl=page.locator('[data-language]');
 await languageControl.selectOption('en');
 await page.waitForFunction(()=>document.documentElement.lang==='en');await ready(page);
 assert.equal(await languageControl.inputValue(),'en');
 assert.match(await page.locator('#page-content').innerText(),/Profile/);
 await languageControl.selectOption('auto');
 await page.waitForFunction(()=>document.documentElement.lang==='fr');await ready(page);
 assert.equal(await page.locator('[data-theme-select] option[value="quiet-paper"]').count(),0);
 await page.reload();await ready(page);
 assert.equal(await page.locator('[data-theme-select]').inputValue(),'forest');
 await settingsLink.click();
 await page.locator('[data-setting="autoUpdates"]').uncheck();
 await page.waitForFunction(()=>new Promise(resolve=>{
  const request=indexedDB.open('un-pas-apres-lautre',4);
  request.onerror=()=>resolve(false);
  request.onsuccess=()=>{
   const db=request.result;
   if(!db.objectStoreNames.contains('workspace')){db.close();resolve(false);return;}
   const read=db.transaction('workspace').objectStore('workspace').get('workspace');
   read.onsuccess=()=>{resolve(read.result?.state?.preferences?.autoUpdates===false);db.close();};
   read.onerror=()=>{resolve(false);db.close();};
  };
 }),null,{timeout:10000});
 await page.reload();await ready(page);
 assert.equal(await page.locator('[data-setting="autoUpdates"]').isChecked(),false);
 await page.getByRole('button',{name:'Vérifier les mises à jour',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#update-check-status')?.textContent.includes('à jour'));
 await page.locator('[data-setting="autoUpdates"]').check();
 await page.locator('.bottom-nav [data-page="home"]').click();
 mark('✓ création et modification, sous-étape, dépendance, planification, victoire et préférences');

 await context.setOffline(true);await page.reload();await ready(page);
 assert.match(await page.locator('#app').innerText(),/Avancer sereinement/);
 await page.evaluate(()=>{location.hash='settings';window.dispatchEvent(new PopStateEvent('popstate'));});
 await page.locator('[data-provider="local"]').waitFor();
 assert.equal(await page.locator('[data-provider="supabase"]').count(),0);
 mark('Récompenses hors ligne, progression réelle et accès testeur temporaire');
 await profileLink.click();
 await page.locator('.xp-profile-card [data-page="rewards"]').click();
 const forest=page.locator('[data-theme-setting][value="forest"]');
 const tester=page.locator('[data-reward-preview]');
 const spirograph=page.locator('[data-open-reward="spirograph"]');
 const tapForest=async count=>{await rewardTab('themes');for(let i=0;i<count;i++)await forest.click();};
 const snapshot=()=>page.evaluate(async()=>{
  const db=await new Promise((resolve,reject)=>{
   const req=indexedDB.open('un-pas-apres-lautre',4);
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  const workspace=await new Promise((resolve,reject)=>{
   const req=db.transaction('workspace').objectStore('workspace').get('workspace');
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  db.close();
  if (workspace?.state?.achievements) delete workspace.state.achievements.lastOpen;
  if (workspace?.state) delete workspace.state.updatedAt;
  // Versions and dates may advance after a reload; compare the actual workspace data.
  return {workspace:workspace?.state, local:{...localStorage}, session:{...sessionStorage}};
 });
 await page.waitForFunction(()=>new Promise(resolve=>{
  const req=indexedDB.open('un-pas-apres-lautre',4);
  req.onerror=()=>resolve(false);
  req.onsuccess=()=>{const db=req.result;const read=db.transaction('workspace').objectStore('workspace').get('workspace');read.onsuccess=()=>{resolve(!!read.result?.state?.achievements?.events?.espaces?.includes('rewards'));db.close();};read.onerror=()=>{db.close();resolve(false);};};
 }));
 const beforeRewards=await snapshot();
 const originalTheme=await page.locator('html').getAttribute('data-theme');
 await tapForest(19);
 assert.match(page.url(),/#rewards$/);
 assert.equal(await tester.count(),0);
 await forest.click();
 await tester.waitFor();
 assert.match(page.url(),/#rewards$/);
 assert.ok(await page.locator('.reward-badge-preview').count());
 await page.locator('[data-preview-theme="lavender"]').click();
 await page.waitForFunction(()=>document.documentElement.dataset.theme==='lavender');
 assert.deepEqual(await snapshot(),beforeRewards);
 await page.keyboard.press('Escape');
 assert.equal(await page.locator('html').getAttribute('data-theme'),originalTheme);
 assert.equal(await page.locator('[data-preview-theme="lavender"]').evaluate(el=>el===document.activeElement),true);
 // Chaque aperçu d’ambiance est vérifié sur ses couleurs CSS calculées.
 for(const theme of ['forest','dawn','lavender','night-grove','quiet-paper','blue-horizon','soft-ink']){
  await page.locator('[data-preview-theme="'+theme+'"]').click();
  for(const mode of (['night-grove','soft-ink'].includes(theme)?['dark']:['light','dark'])){
   await page.evaluate(mode=>{document.documentElement.dataset.mode=mode;},mode);
   const report=await page.evaluate(()=>{
    const luminance=color=>{
     const m=color.match(/^rgba?\(([^)]+)\)$/);if(!m)throw Error('Couleur non analysable : '+color);
     const x=m[1].split(',').map(Number);if(x.length===4 && x[3]!==1)throw Error('Fond transparent : '+color);
     const rgb=x.slice(0,3).map(n=>n/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
     return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
    };
    return [['.reward-theme-sample p','.reward-theme-sample'],['.reward-theme-sample b','.reward-theme-sample'],['.modal-head .text-button','.modal-head']].map(([fg,bg])=>{
     const foreground=getComputedStyle(document.querySelector(fg)).color;
     const background=getComputedStyle(document.querySelector(bg)).backgroundColor;
     const a=luminance(foreground),b=luminance(background);
     return {fg,bg,foreground,background,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
    });
   });
   for(const item of report)assert.ok(item.ratio>=4.5,theme+'/'+mode+' '+JSON.stringify(item));
  }
  await page.keyboard.press('Escape');
 }
 await rewardTab('pauses');
 await launchReward(page,'grid');
 const tiles=page.locator('[data-reveal-tile]');
 assert.equal(await tiles.count(),9);
 assert.equal(await page.locator('[data-reveal-reset]').isVisible(),false);
 await tiles.first().press('Enter');
 assert.equal(await tiles.first().getAttribute('aria-disabled'),'true');
 for(let i=1;i<9;i++)await tiles.nth(i).click();
 assert.match(await page.locator('.reward-surprise-status').textContent(),/Paysage révélé/);
 await page.locator('[data-reveal-reset]').click();
 assert.equal(await tiles.first().getAttribute('aria-disabled'),null);
 await page.keyboard.press('Escape');
 await launchReward(page,'message');
 const card=page.locator('.reward-surprise-card');
 const initialMessage=await card.innerText();
 await page.locator('[data-next-surprise]').click();
 assert.notEqual(await card.innerText(),initialMessage);
 await page.keyboard.press('Escape');
 await launchReward(page,'memory');
 assert.match(await card.innerText(),/J’ai pris un moment pour moi aujourd’hui/);
 assert.equal(await card.getByText('J’ai organisé les papiers').count(),0);
 await page.keyboard.press('Escape');
 assert.deepEqual(await snapshot(),beforeRewards);
 mark('✓ grille, message et souvenir de démonstration hors connexion');
 await launchReward(page,'simon');
 const pads=page.locator('[data-simon-pad]');
 await page.locator('[data-simon-start]').click();
 const lit=page.locator('.simon-pad.is-lit');
 const firstPad=Number(await lit.getAttribute('data-simon-pad'));
 await page.waitForFunction(()=>document.querySelector('[data-simon-pad]')?.getAttribute('aria-disabled')==='false');
 await pads.nth(firstPad).click();
 assert.match(await page.locator('.reward-surprise-status').textContent(),/Manche 1 réussie/);
 await page.keyboard.press('Escape');
 await launchReward(page,'lights');
 const lights=page.locator('[data-lights-tile]');
 assert.equal(await lights.count(),25);
 for(const tile of [6,7,17,18])await lights.nth(tile).click();
 assert.match(await page.locator('.reward-surprise-status').textContent(),/Grille résolue en 4/);
 await page.locator('[data-lights-next]').click();
 assert.ok(await page.locator('[data-lights-tile][aria-pressed="true"]').count()>0);
 await page.keyboard.press('Escape');
 await page.emulateMedia({reducedMotion:'reduce'});
 await launchReward(page,'particles');
 const trail=page.locator('canvas.reward-particles');
 const emptyTrail=await trail.evaluate(c=>c.toDataURL());
 await trail.press('ArrowRight');
 assert.notEqual(await trail.evaluate(c=>c.toDataURL()),emptyTrail);
 await page.locator('[data-particles-clear]').click();
 assert.equal(await trail.evaluate(c=>c.toDataURL()),emptyTrail);
 const box=await trail.boundingBox();
 await trail.dispatchEvent('pointerdown',{clientX:box.x+25,clientY:box.y+25,pointerType:'touch',buttons:1});
 assert.notEqual(await trail.evaluate(c=>c.toDataURL()),emptyTrail);
 await page.keyboard.press('Escape');
 await page.emulateMedia({reducedMotion:'no-preference'});
 assert.deepEqual(await snapshot(),beforeRewards);
 mark('✓ Simon, Lights Out et particules hors connexion ; progression inchangée');
 await launchReward(page,'runner');
 const runway=page.locator('[data-run-stage]');
 await runway.press('Space');
 await page.locator('[data-run-stage][data-phase="running"]').waitFor();
 await runway.press('ArrowUp');
 await page.locator('[data-run-pause]').click();
 await page.locator('[data-run-stage][data-phase="paused"]').waitFor();
 const pausedScore=await page.locator('[data-run-score]').textContent();
 await runway.click();
 await page.locator('[data-run-stage][data-phase="end"]').waitFor();
 const finishedScore=await page.locator('[data-run-score]').textContent();
 assert.notEqual(finishedScore,pausedScore);
 const resetScore=await runway.evaluate(button=>{
  button.click();
  return button.closest('[data-reward-content]').querySelector('[data-run-score]').textContent;
 });
 assert.match(resetScore,/0 pas/);
 await page.locator('[data-run-stage][data-phase="running"]').waitFor();
 await page.keyboard.press('Escape');
 assert.equal(await runway.count(),0);
 assert.deepEqual(await snapshot(),beforeRewards);
 mark('✓ runner hors connexion : clavier, pause, collision, relance et sauvegarde intacte');
 await launchReward(page,'snake');
 const arcadeBoard=page.locator('[data-arcade-board]');
 const arcadeAction=page.locator('[data-arcade-action]');
 await arcadeAction.click();
 await page.locator('[data-arcade-score]').filter({hasText:'Fruits : 1'}).waitFor();
 await arcadeBoard.press('ArrowDown');
 await arcadeAction.click();
 await page.locator('[data-arcade-board][data-phase="paused"]').waitFor();
 await page.keyboard.press('Escape');
 for(const [id,score] of [['pong','Ordinateur : 0'],['breakout','Balles restantes : 3']]){
  await launchReward(page,id);
  await page.locator('[data-arcade-score]').filter({hasText:score}).waitFor();
  await arcadeAction.click();
  const surface=await arcadeBoard.boundingBox();
  await page.mouse.move(surface.x+10,surface.y+20);
  await page.mouse.down();
  await page.mouse.move(surface.x+60,surface.y+50,{steps:4});
  await page.mouse.up();
  await arcadeAction.click();
  await page.locator('[data-arcade-board][data-phase="paused"]').waitFor();
  await page.keyboard.press('Escape');
 }
 assert.deepEqual(await snapshot(),beforeRewards);
 mark('✓ Snake, Pong et Breakout hors connexion, sans modifier la progression');
 await launchReward(page,'pairs');
 const cards=page.locator('[data-pair-card]');
 assert.equal(await cards.count(),12);
 await cards.first().press('Enter');
 assert.equal(await cards.first().getAttribute('data-face'),'open');
 await cards.nth(1).click();
 assert.match(await page.locator('[data-reflection-status]').textContent(),/Essais : 1/);
 await page.locator('[data-pairs-reset]').click();
 assert.equal(await page.locator('[data-pair-card][data-face="closed"]').count(),12);
 await page.keyboard.press('Escape');
 await launchReward(page,'morpion');
 await page.locator('[data-morpion-cell]').first().click();
 await page.locator('[data-morpion-cell="4"][data-mark="O"]').waitFor();
 await page.locator('[data-morpion-reset]').click();
 assert.equal(await page.locator('[data-morpion-cell][data-mark=""]').count(),9);
 await page.keyboard.press('Escape');
 await launchReward(page,'sokoban');
 const warehouse=page.locator('[data-warehouse-board]');
 const playerStart=await warehouse.getAttribute('data-player');
 await warehouse.press('ArrowRight');
 assert.match(await page.locator('[data-reflection-status]').textContent(),/Toutes les caisses sont en place/);
 await page.locator('[data-warehouse-undo]').click();
 assert.equal(await warehouse.getAttribute('data-player'),playerStart);
 await page.locator('[data-warehouse-next]').click();
 assert.match(await page.locator('[data-reflection-status]').textContent(),/Tableau 2\/3/);
 await page.keyboard.press('Escape');
 assert.deepEqual(await snapshot(),beforeRewards);
 mark('✓ Mémoire, Morpion et Sokoban hors connexion, sans modifier la progression');
 await launchReward(page,'reaction');
 const pad=page.locator('[data-reaction-pad]');
 await pad.evaluate(b=>{b.click();b.click();});
 assert.equal(await pad.getAttribute('data-phase'),'early');
 await pad.press('Space');
 await page.locator('[data-reaction-pad][data-phase="signal"]').waitFor();
 await pad.click();
 assert.match(await page.locator('[data-reflex-status]').textContent(),/Ton temps : [0-9]+ ms/);
 await page.keyboard.press('Escape');
 await launchReward(page,'stack');
 const reflexAction=page.locator('[data-reflex-action]');
 await reflexAction.evaluate(b=>{b.click();b.closest('[data-reward-content]').querySelector('[data-place-layer]').click();});
 assert.match(await page.locator('[data-reflex-status]').textContent(),/raté la tour/);
 await reflexAction.click();
 await reflexAction.click();
 assert.match(await page.locator('[data-reflex-status]').textContent(),/pause/);
 await page.keyboard.press('Escape');
 await launchReward(page,'moles');
 await reflexAction.evaluate(b=>{b.click();b.closest('[data-reward-content]').querySelector('[data-mole][data-active=true]').click();});
 assert.match(await page.locator('[data-reflex-score]').textContent(),/Taupes : 1/);
 await page.keyboard.press('Escape');
 await launchReward(page,'catch');
 await reflexAction.click();
 await page.locator('[data-reflex-score]').filter({hasText:'Attrapés : 1'}).waitFor();
 await page.locator('[data-reflex-board]').press('ArrowRight');
 await reflexAction.click();
 assert.match(await page.locator('[data-reflex-status]').textContent(),/pause/);
 await page.keyboard.press('Escape');
 assert.deepEqual(await snapshot(),beforeRewards);
 mark('✓ Quatre jeux de réflexes hors connexion, sans modifier la progression');
 for(const [id,key] of [['pacman','ArrowRight'],['tetris','Space'],['frogger','ArrowUp'],['doodle','ArrowRight'],['flappy','Space'],['invaders','Space'],['bubbles','Space'],['asteroids','Space']]){
  await launchReward(page,id);
  const action=page.locator('[data-advanced-action]');
  const board=page.locator('[data-advanced-board]');
  await action.evaluate(button=>button.click());
  const before=await board.evaluate(c=>c.toDataURL());
  await board.press(key);
  await page.waitForFunction(previous=>document.querySelector('[data-advanced-board]').toDataURL()!==previous,before);
  await page.keyboard.press('Escape');
  assert.equal(await board.count(),0);
 }
 assert.deepEqual(await snapshot(),beforeRewards);
 mark('✓ Huit jeux d’arcade avancée hors connexion, sans modifier la progression');
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const id of ['sand','waves','lightdraw','mandala','illusions']){
  await launchReward(page,id);
  const drawing=page.locator('[data-creative-board]');
  const before=await drawing.evaluate(c=>c.toDataURL());
  if(id==='illusions'){
   await page.locator('[data-illusion-angle]').press('ArrowRight');
   await page.locator('[data-illusion-switch]').click();
  } else await drawing.press('Space');
  assert.notEqual(await drawing.evaluate(c=>c.toDataURL()),before,id);
  await page.keyboard.press('Escape');
 }
 for(const id of ['sequencer','spectrum']){
  await launchReward(page,id);
  const play=page.locator('[data-creative-play]');
  if(id==='sequencer'){
   const note=page.locator('[data-note="0"][data-step="0"]');
   await note.press('Space');assert.equal(await note.getAttribute('aria-pressed'),'false');
   await note.click();assert.equal(await note.getAttribute('aria-pressed'),'true');
  }
  await play.click();
  await page.getByText('Lecture en cours.',{exact:true}).waitFor();
  if(id==='sequencer')await page.locator('.sequencer-grid .current').first().waitFor();
  else {
   await page.locator('[data-spectrum-pitch]').press('ArrowRight');
   await page.waitForFunction(()=>document.querySelector('[data-reward-content] canvas').getContext('2d').getImageData(0,0,640,350).data.some((v,i)=>i%4===3&&v>0));
  }
  await play.click();
  assert.equal(await play.textContent(),'Lancer le son');
  await page.keyboard.press('Escape');
 }
 await page.emulateMedia({reducedMotion:'no-preference'});
 assert.deepEqual(await snapshot(),beforeRewards);
 mark('✓ Sept ateliers créatifs hors connexion, sans modifier la progression');
 await rewardTab('collection');
 const collection=page.locator('#reward-collection');
 await collection.locator('[data-collection-spin]').click();
 assert.match(await collection.locator('[data-collection-result]').textContent(),/Tu as trouvé/);
 assert.equal(await collection.locator('[data-collection-spin]').isEnabled(),true);
 await collection.locator('[data-decoration="fern"]').click();
 assert.equal(await collection.locator('[data-decoration="fern"]').getAttribute('aria-pressed'),'true');
 await collection.locator('[data-companion-toggle]').click();
 await collection.locator('[data-collection-group]').selectOption('create');
 await collection.locator('[data-collection-choice]').selectOption('sequencer');
 await collection.locator('[data-collection-pause]').click();
 await page.locator('[data-activity-mounted]').waitFor();
 await page.locator('.sequencer-grid').waitFor();
 await page.keyboard.press('Escape');
 assert.deepEqual(await snapshot(),beforeRewards);
 await rewardTab('pauses');
 mark('✓ Collection en mode test : roue, décoration, compagnon et pause sans écriture');








 await launchReward(page,"spirograph");
 const canvas=page.locator('.reward-spirograph canvas');
 const immersive=page.locator('dialog.reward-immersive[open] .modal-card');
 assert.equal(await immersive.evaluate(el=>Math.round(el.getBoundingClientRect().height)),844);
 assert.equal(await immersive.locator('[data-action="close-modal"]').isVisible(),true);
 const image=await canvas.evaluate(c=>c.toDataURL());
 await page.locator('[data-petals]').press('ArrowRight');
 assert.notEqual(await canvas.evaluate(c=>c.toDataURL()),image);
 await page.locator('[data-surprise]').click();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(await snapshot(),beforeRewards);
 await page.goBack();
 await page.locator('.xp-profile-card').waitFor();
 assert.equal(await canvas.count(),0);
 await page.goForward();
 await rewardTab('pauses');
 await page.locator('.reward-experience').first().waitFor();
 assert.equal(await tester.count(),0);
 assert.equal(await spirograph.count(),0);
 await tapForest(20);
 await tester.waitFor();
 await rewardTab('pauses');
 await launchReward(page,"spirograph");
 await page.evaluate(()=>{
  Object.defineProperty(document,'hidden',{value:true,configurable:true});
  document.dispatchEvent(new Event('visibilitychange'));
  delete document.hidden;
 });
 assert.equal(await canvas.count(),0);
 assert.equal(await tester.count(),0);
 await tapForest(20);
 await tester.waitFor();
 await page.locator('.bottom-nav [data-page="home"]').click();
 await page.goBack();
 await rewardTab('pauses');
 await page.locator('.reward-experience').first().waitFor();
 assert.equal(await tester.count(),0);
 await tapForest(20);
 await tester.waitFor();
 await page.reload();
 await rewardTab('pauses');
 await page.locator('.reward-experience').first().waitFor();
 assert.equal(await tester.count(),0);
 assert.deepEqual(await snapshot(),beforeRewards);
 mark('✓ ouverture hors connexion, testeur éphémère et sauvegarde inchangée');
 await rewardTab('collection');
 await collection.locator('[data-collection-spin]').evaluate(button=>{
  const original=Math.random;Math.random=()=>.55;
  try{button.click();}finally{Math.random=original;}
 });
 assert.equal(await collection.locator('[data-collection-spin]').isDisabled(),true);
 assert.equal(await collection.locator('[data-collection-item="fern"]').getAttribute('data-owned'),'true');
 await collection.locator('[data-decoration="fern"]').click();
 await collection.locator('[data-companion-toggle]').click();
 await page.waitForFunction(()=>new Promise(resolve=>{
  const r=indexedDB.open('un-pas-apres-lautre',4);
  r.onsuccess=()=>{const db=r.result;const q=db.transaction('workspace').objectStore('workspace').get('workspace');q.onsuccess=()=>{
   const state=q.result?.state;
   db.close();resolve(state?.collection?.decoration==='fern'&&state.collection.companion===true);
  };q.onerror=()=>{db.close();resolve(false);};};
  r.onerror=()=>resolve(false);
 }));
 await page.reload();
 await rewardTab('collection');
 assert.equal(await collection.locator('[data-collection-spin]').isDisabled(),true);
 assert.equal(await collection.locator('[data-decoration="fern"]').getAttribute('aria-pressed'),'true');
 await page.locator('.bottom-nav [data-page="home"]').click();
 assert.match(await page.locator('.collection-home-note').innerText(),/Mousse/);
 assert.equal((await snapshot()).workspace.xp.total,beforeRewards.workspace.xp.total);
 mark('✓ Collection réelle hors connexion : tirage quotidien, choix conservés et progression inchangée');
 await context.setOffline(false);

 version='b';
 await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update();});
 await page.locator('.update-banner:not([hidden])').waitFor();
 await page.locator('.update-banner').getByRole('button',{name:'Plus tard',exact:true}).click();
 assert.equal(await page.locator('.update-banner').isVisible(),false);
 // Keep one old-version client alive: otherwise the browser may legitimately
 // activate the waiting worker when the last window closes.
 const keeper=await context.newPage();await keeper.goto(url);await ready(keeper);
 await page.close();page=await context.newPage();await page.goto(url);await ready(page);
 await page.locator('.update-banner:not([hidden])').waitFor();
 await keeper.close();
 mark('✓ report puis reproposition à la réouverture tant que la version attend');
 // An unsaved input exercises the application's actual draft detector.
 await page.evaluate(()=>{const i=document.createElement('input');i.id='test-draft';i.value='saisie non enregistrée';document.querySelector('#app').append(i);});
 page.once('dialog',d=>d.dismiss());
 await page.locator('.update-banner').getByRole('button',{name:'Mettre à jour',exact:true}).click();
 assert.equal(await page.locator('#test-draft').inputValue(),'saisie non enregistrée');
 await page.locator('#test-draft').evaluate(el=>el.remove());
 const second=await context.newPage();await second.goto(url);await ready(second);
 let alertText='';page.once('dialog',d=>{alertText=d.message();d.accept();});
 await page.locator('.update-banner').getByRole('button',{name:'Mettre à jour',exact:true}).click();
 await page.waitForFunction(()=>!document.querySelector('[data-update]').disabled);
 assert.match(alertText,/autres fenêtres/);await second.close();
 await Promise.all([page.waitForEvent('load'),page.locator('.update-banner').getByRole('button',{name:'Mettre à jour',exact:true}).click()]);
 await page.waitForFunction(expected=>document.querySelector('script[type=module]')?.src.includes(expected),next);
 await page.waitForSelector('#page-content');
 assert.match(await page.locator('#app').innerText(),/Avancer sereinement/);
 mark('✓ protection de saisie et autres fenêtres ; activation, rechargement, données préservées');
 await context.setOffline(true);await page.close();page=await context.newPage();await page.goto(url);
 await page.waitForSelector('#page-content');
 assert.match(await page.locator('#app').innerText(),/Avancer sereinement/);
 const caches=await page.evaluate(()=>window.caches.keys());assert.ok(caches.some(c=>c.endsWith(next)));
 await mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/pwa-mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);
 mark('✓ réouverture hors connexion après mise à jour ; aucune erreur JavaScript');
 mark('Vérification de l’aperçu d’une ambiance fraîchement débloquée');
 const themeContext=await browser.newContext({locale:'fr-FR',viewport:{width:390,height:844}});
 try {
  const themePage=await themeContext.newPage();
  themePage.on('pageerror',e=>errors.push(e.message));
  await themePage.goto(url+'#vision');await ready(themePage);
  function workspaceXP(page, total) {
   return page.evaluate(total=>new Promise((resolve,reject)=>{
    const request=indexedDB.open('un-pas-apres-lautre',4);
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
     const db=request.result;
     const tx=db.transaction('workspace',total===null?'readonly':'readwrite');
     const store=tx.objectStore('workspace');
     const read=store.get('workspace');
     let theme;
     read.onsuccess=()=>{
      const record=read.result;
      if(!record){reject(Error('Workspace not saved'));return;}
      theme=record.state.preferences.theme;
      if(total!==null){record.state.xp.total=total;store.put(record);}
     };
     tx.oncomplete=()=>{db.close();resolve(theme);};
     tx.onerror=()=>{db.close();reject(tx.error);};
    };
   }),total);
  }
  await themePage.waitForFunction(()=>new Promise(resolve=>{
   const request=indexedDB.open('un-pas-apres-lautre',4);
   request.onerror=()=>resolve(false);
   request.onsuccess=()=>{
    const db=request.result;const read=db.transaction('workspace').objectStore('workspace').get('workspace');
    read.onsuccess=()=>{db.close();resolve(Boolean(read.result));};
    read.onerror=()=>{db.close();resolve(false);};
   };
  }));
  await workspaceXP(themePage,195);
  await themePage.reload();await ready(themePage);
  assert.equal(await themePage.getByRole('button',{name:'Essayer Aurore',exact:true}).count(),0);
  await themePage.locator('[data-action="edit-vision"]').first().click();
  await themePage.locator('#vision-form input').fill('Nouveau cap');
  await themePage.locator('button[form="vision-form"]').click();
  await themePage.getByRole('button',{name:'Essayer Aurore',exact:true}).click();
  await themePage.waitForFunction(()=>document.documentElement.dataset.theme==='dawn');
  assert.equal(await workspaceXP(themePage,null),'forest');
  await themePage.getByRole('button',{name:'Garder cette ambiance',exact:true}).click();
  await themePage.waitForFunction(()=>!document.querySelector('[data-keep-unlocked-theme]'));
  await themePage.waitForFunction(()=>new Promise(resolve=>{
   const request=indexedDB.open('un-pas-apres-lautre',4);
   request.onerror=()=>resolve(false);
   request.onsuccess=()=>{
    const db=request.result;const read=db.transaction('workspace').objectStore('workspace').get('workspace');
    read.onsuccess=()=>{db.close();resolve(read.result?.state?.preferences?.theme==='dawn');};
    read.onerror=()=>{db.close();resolve(false);};
   };
  }));
  await themePage.reload();await ready(themePage);
  await themePage.waitForFunction(()=>document.documentElement.dataset.theme==='dawn');
  assert.deepEqual(errors,[]);
  mark('✓ Aurore essayée sans écriture, puis conservée sur confirmation');
  await themePage.evaluate(()=>new Promise((resolve,reject)=>{
    const request=indexedDB.open('un-pas-apres-lautre',4);
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result, tx=db.transaction('workspace','readwrite'), store=tx.objectStore('workspace');
      const read=store.get('workspace');
      read.onsuccess=()=>{
        const record=read.result;
        record.state.achievements.lastOpen=new Date(Date.now()-4*86400000).toISOString();
        record.state.xp.total=400;
        record.state.weeks.push({id:'2025-01-06',start:'2025-01-06',end:'2025-01-12',retro:null});
        store.put(record);
      };
      tx.oncomplete=()=>{db.close();resolve();};
      tx.onerror=()=>{db.close();reject(tx.error);};
    };
  }));
  await themePage.reload();await ready(themePage);
  await themePage.locator('.bottom-nav [data-page="home"]').click();
  await themePage.getByRole('heading',{name:'Content de te retrouver'}).waitFor();
  await themePage.locator('[data-action="dismiss-return"]').click();
  assert.equal(await themePage.locator('.rhythm-return').count(),0);
  await themePage.locator('[data-action="retro"][data-week="2025-01-06"]').click();
  await themePage.locator('#retro-form [name="win"]').fill('J’ai pris un moment pour écrire');
  await themePage.locator('#retro-form [name="saveSouvenir"]').check();
  await themePage.locator('button[form="retro-form"]').click();
  await themePage.locator('.bottom-nav [data-page="home"]').click();
  await themePage.locator('.win-section [data-page="wins"]').click();
  await themePage.locator('.rhythm-souvenir').getByText('J’ai pris un moment pour écrire',{exact:false}).waitFor();
  mark('✓ retour après une pause et souvenir du Cap dans les victoires');
  await themePage.locator('.header-icon[data-page="profile"]').click();
  await themePage.locator('.xp-profile-card [data-page="rewards"]').click();
  await themePage.locator('#tab-reward-pauses').click();
  await launchReward(themePage,'memory');
  await themePage.locator('.reward-surprise-card').getByText('J’ai pris un moment pour écrire').waitFor();
  assert.equal(await themePage.locator('[data-reward-preview]').count(),0);
  await themePage.keyboard.press('Escape');
  mark('✓ souvenir réel disponible au niveau 5 dans le parcours normal');


 } finally {await themeContext.close();}
 // Independently test closing ALL clients after deferring an update. Both
 // browser outcomes are valid: automatic activation, or a still-waiting worker.
 await context.setOffline(false);
 version='a';
 const reopening=await browser.newContext({locale:'fr-FR',viewport:{width:390,height:844}});
 observe(reopening);
 let reopened=await reopening.newPage();
 try {
  mark('DEBUG : installation du contexte indépendant en version A');
  await reopened.goto(url);await ready(reopened);
  await reopened.keyboard.press('Escape');
  await reopened.evaluate(()=>navigator.serviceWorker.ready);
  await reopened.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await reopened.reload();await ready(reopened);
  // Headless Chromium can deny native notifications even with permission granted
  // through CDP. Mock the two platform calls and inspect requests from the real UI.
  await reopened.evaluate(()=>{
   window.testVictoryNotifications=[];
   let permission="default";
   Object.defineProperty(Notification,"permission",{get:()=>permission,configurable:true});
   Notification.requestPermission=async()=>permission="granted";
   ServiceWorkerRegistration.prototype.showNotification=async function(title,options){
    window.testVictoryNotifications.push({title,options});
   };
  });
  await reopened.locator('.topbar [data-page="profile"]').click();
  await reopened.locator('[data-victory-notify]').check();
  await reopened.locator('[data-victory-notify-test]').click();
  await reopened.waitForFunction(()=>window.testVictoryNotifications.some(n=>n.title==='Pas à Pas · Notification de test'&&n.options.tag==='upa-victory-test'));
  await reopened.goto(url+'#home');await ready(reopened);
  await reopened.locator('#win-form [name="win"]').fill('Une victoire de test');
  await reopened.getByRole('button',{name:'Enregistrer ma victoire',exact:true}).click();
  await reopened.waitForFunction(()=>window.testVictoryNotifications.some(n=>n.title==='Une victoire de plus !'&&n.options.tag==='upa-victory'));
  await reopened.locator('.topbar [data-page="profile"]').click();
  await reopened.locator('[data-language]').selectOption('en');
  await reopened.waitForFunction(()=>document.title==='One Step at a Time');
  const manifests=await reopened.evaluate(async()=>{
    const read=path=>fetch(path).then(r=>r.json());
    const [active,fr]=await Promise.all([read(document.querySelector('link[rel=manifest]').href),read('manifest.json')]);
    return [active.name,active.id,fr.name,fr.id];
  });
  assert.deepEqual(manifests,['One Step at a Time','./','Un pas après l’autre','./']);
  await reopening.setOffline(true);
  await reopened.reload();await ready(reopened);
  assert.equal(await reopened.title(),'One Step at a Time');
  await reopening.setOffline(false);
  await reopened.locator('[data-language]').selectOption('fr');
  await reopened.waitForFunction(()=>document.title==='Un pas après l’autre');
  mark('✓ appel de l’API de notification et nom d’installation selon la langue, y compris hors connexion');

  mark('DEBUG : recherche de la version B dans le contexte indépendant');
  version='b';
  await reopened.evaluate(async()=>{await (await navigator.serviceWorker.ready).update();});
  await reopened.locator('.update-banner:not([hidden])').waitFor();
  await reopened.locator('.update-banner').getByRole('button',{name:'Plus tard',exact:true}).click();
  mark('DEBUG : fermeture de toutes les fenêtres après Plus tard');
  await reopened.close();
  reopened=await reopening.newPage();await reopened.goto(url);await ready(reopened);
  await reopened.waitForFunction(expected=>
   document.querySelector('script[type=module]')?.src.includes('/releases/'+expected+'/') ||
   !!document.querySelector('.update-banner:not([hidden])'),next);
  const current=await reopened.locator('script[type=module]').getAttribute('src');
  // getAttribute returns the relative HTML spelling (releases/...), whereas
  // element.src is absolute. Normalize before deciding whether activation is needed.
  const currentPath=new URL(current,reopened.url()).pathname;
  console.log('DEBUG : version après réouverture',JSON.stringify({current,currentPath,expected:next}));
  if(!currentPath.includes('/releases/'+next+'/')) {
   mark('DEBUG : version encore en attente, activation explicite');
   await Promise.all([reopened.waitForEvent('load'),reopened.locator('.update-banner').getByRole('button',{name:'Mettre à jour',exact:true}).click()]);
   await ready(reopened);
  }
  await reopened.waitForFunction(expected=>document.querySelector('script[type=module]')?.src.includes('/releases/'+expected+'/'),next);
  mark('✓ fermeture complète après report : version activée ou mise à jour proposée');
 } catch(error){await diagnostics(error);throw error;} finally {await reopening.close();}

} catch(error){await diagnostics(error);throw error;} finally {
 await browser.close();await new Promise(r=>server.close(r));await rm(temporary,{recursive:true,force:true});
}
