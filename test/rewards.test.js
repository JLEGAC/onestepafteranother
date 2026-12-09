import test from "node:test";
import assert from "node:assert/strict";
import config from "../src/data/recompenses.json" with {type:"json"};
import fr from "../src/locales/fr/interface.json" with {type:"json"};
import en from "../src/locales/en/interface.json" with {type:"json"};
import { createInitialState, exportObject, validateImport } from "../src/data.js";
import { achievementCards, collectAchievements, recordAchievementEvent, recordOpening } from "../src/rewards/achievements.js";
import { themeAvailable, themeRewards } from "../src/appearance.js";
import { rewardAvailability } from "../src/rewards/availability.js";
import { renderRewardsPage } from "../src/engagement-views.js";
import { mergeSnapshots } from "../src/cloud/restore.js";

test("reward settings reference translated badges with valid thresholds",()=>{
  assert.equal(config.ambiances.forest,1);
  assert.deepEqual(Object.keys(config.ambiances).sort(),themeRewards.map(t=>t.id).sort());
  for(const entry of [...Object.values(config.ambiances), ...Object.values(config.experiences)]){
    const n=typeof entry==="number"?entry:entry?.niveau;
    assert.ok(Number.isInteger(n)&&n>=1);
    if(typeof entry==="object"&&Object.hasOwn(entry,"actif"))assert.equal(typeof entry.actif,"boolean");
  }
  for(const [id,b] of Object.entries(config.badges)){
    for(const dict of [fr,en])for(const field of ["badge","desc"])assert.ok(dict[`rewards.${field}.${id}`]);
    assert.ok(b.icone && fr["rewards.family."+b.famille]);
    const c=b.condition;
    if(c.type==="heure")for(const key of ["debut","fin"])assert.match(c[key],/^(?:[01]\d|2[0-3]):[0-5]\d$/);
    else if(c.type==="espaces")assert.equal(new Set(c.valeurs).size,c.valeurs.length);
    else assert.ok(Number.isInteger(c.nombre??1)&&(c.nombre??1)>0);
  }
});

test("catalog entries may hide an experience without discarding its unlock threshold",()=>{
  assert.deepEqual(rewardAvailability(2),{level:2,enabled:true});
  assert.deepEqual(rewardAvailability({niveau:2,actif:false}),{level:2,enabled:false});
  assert.deepEqual(rewardAvailability({niveau:2,actif:true}),{level:2,enabled:true});
});

test("historical rewards survive removal of their source and backup without changing XP",()=>{
  const s=createInitialState();s.profile.vision="Avancer";s.xp.total=400;
  const ids=collectAchievements(s,{historical:true}).map(b=>b.id);
  assert.ok(ids.includes("niveau-1") && ids.includes("vision"));
  s.profile.vision="";
  const restored=validateImport(exportObject(s));
  assert.equal(restored.xp.total,400);
  assert.equal(achievementCards(restored).find(b=>b.id==="vision").date,null);
  assert.deepEqual(collectAchievements(restored),[]);
});

test("secrets handle midnight, distinct events, pause and previews",()=>{
  const s=createInitialState();
  const secret = achievementCards(s).find(b=>b.id==="curiosite-nocturne");
  const locked = renderRewardsPage(s);
  for (const badge of achievementCards(s).filter(b=>b.secret)) {
    assert.ok(locked.includes(badge.icon) && locked.includes(badge.title));
    assert.ok(!locked.includes(badge.description));
    assert.ok(!renderRewardsPage(s,true).includes(badge.description));
  }
  assert.match(locked,/0 \/ 7 découvertes/);
  recordOpening(s,new Date(2026,0,1,1));
  assert.ok(collectAchievements(s).some(b=>b.id==="curiosite-nocturne"));
  const unlocked = renderRewardsPage(s);
  assert.match(unlocked,/1 \/ 7 découvertes/);
  assert.ok(!unlocked.includes(secret.description));
  for(const id of ["a","b","a","c","d","e"])recordAchievementEvent(s,"definitions",id);
  recordOpening(s,new Date(2026,0,9,6));
  const gained=collectAchievements(s).map(b=>b.id);
  assert.ok(["mot-apres-mot","a-mon-rythme","nouveau-jour"].every(id=>gained.includes(id)));
});

test("saved appearance is retained and merging discoveries does not create conflicts",()=>{
  const a=createInitialState(), b=structuredClone(a);
  a.preferences.theme="soft-ink";
  assert.ok(themeAvailable(themeRewards.find(t=>t.id==="soft-ink"),a));
  assert.ok(!themeAvailable(themeRewards.find(t=>t.id==="soft-ink"),b));
  b.preferences.theme=a.preferences.theme;
  for(const [s,n] of [[a,1],[b,2]]) {
    recordAchievementEvent(s,"lexique");
    collectAchievements(s,{now:new Date(2026,1,n)});
  }
  const joined=mergeSnapshots(a,b);
  assert.deepEqual(joined.conflicts,[]);
  assert.deepEqual(joined.data.achievements.earned,a.achievements.earned);
});

test("Small steps awards 1, 10, 50 and 100 actions without remapping existing unlocks",()=>{
  const state=createInitialState();
  const series=()=>achievementCards(state).filter(b=>b.family==="actions");
  assert.deepEqual(series().map(b=>[b.title,b.icon,b.target]),[
    ["Petits pas I","🌱",1],["Petits pas II","🌿",10],["Petits pas III","🌳",50],["Petits pas IV","🏅",100]
  ]);
  assert.equal(collectAchievements(state).length,0);
  state.actions.push({id:"a",status:"done"});
  assert.deepEqual(collectAchievements(state).map(b=>b.id),["actions-first"]);

  const previous=createInitialState();
  previous.achievements.earned=[{id:"actions-3",at:"2026-01-01T10:00:00.000Z"}];
  const restored=validateImport(exportObject(previous));
  const saved=achievementCards(restored).find(b=>b.id==="actions-3");
  assert.equal(saved.target,100);
  assert.equal(saved.unlocked,true);
  assert.equal(saved.date,"2026-01-01T10:00:00.000Z");
});

test("creations are counted once and survive deletion and restoring a backup",()=>{
  const state=createInitialState();
  for (const id of ["one","two","three"]) {
    state.habits.push({id,title:"Habit"});
    collectAchievements(state);
    state.habits=[];
  }
  const reloaded=validateImport(exportObject(state));
  const badge=achievementCards(reloaded).find(x=>x.id==="habitudes-2");
  assert.equal(badge.progress,3);
  assert.equal(badge.unlocked,true);
  reloaded.habits.push({id:"three",title:"Habit"});
  collectAchievements(reloaded);
  assert.equal(achievementCards(reloaded).find(x=>x.id==="habitudes-2").progress,3);
});

test("weekly plan creation only counts weeks with activity and remembers them once",()=>{
  const state=createInitialState();
  state.weeks=[
    {id:"a",objective:"Passer à l’action"},
    {id:"b",objective:""},
    {id:"c",objective:""}
  ];
  state.actions.push({id:"one",weekId:"b"},{id:"two",weekId:"b"});
  collectAchievements(state);
  state.weeks[0].objective="";
  state.actions=[];
  assert.equal(achievementCards(state).find(b=>b.id==="caps-prepares-2").progress,2);
  state.weeks[2].retro={};
  assert.ok(collectAchievements(state).some(b=>b.id==="caps-prepares-2"));
});

test("overview counts only actual unlocks even during tester preview",()=>{
  const state=createInitialState();
  const html=renderRewardsPage(state,true);
  const overview=html.slice(html.indexOf('id="reward-overview"'), html.indexOf('id="reward-pauses"'));
  assert.match(overview,/1\/7/);
  assert.match(overview,/0\/1/);
  assert.match(overview,/Forêt/);
  assert.match(overview,/Spirographe/);
  assert.equal(overview.includes(achievementCards(state).find(b=>b.secret).description),false);
});
