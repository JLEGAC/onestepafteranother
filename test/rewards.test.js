import { collectionItems, normalizeCollection, spinCollection, collectionPauses } from "../src/rewards/collection.js";
import { settleSand,radialPoint } from "../src/rewards/modules/creative/canvas.js";
import { MW, MH, walls, mazeStart, mazeKey, mazeTick, blocksStart, clearLines, blocksKey, roadStart, roadKey, roadTick } from "../src/rewards/modules/advanced/boards.js";
import { jumpStart, jumpTick, flapStart, flapKey, flapTick, invaderStart, invaderTick, asteroidStart, asteroidTick } from "../src/rewards/modules/advanced/air.js";
import { bubbleStart, attachBubble, bubbleKey, bubbleTick } from "../src/rewards/modules/advanced/bubbles.js";
import { initialStack,placeLayer,initialCatch,moveBasket,moveCatch,initialMoles,moveMoles,catchMole } from "../src/rewards/modules/reflexes/engine.js";
import { pairedDeck, winningLine, computerMove, warehouseMaps, warehouseDirections, newWarehouse, warehouseMove, undoWarehouseMove, allBoxesPlaced } from "../src/rewards/modules/reflection/engine.js";
import { directions, newSnake, turnSnake, stepSnake, newPong, stepPong, newBreakout, stepBreakout } from "../src/rewards/modules/arcade/engine.js";
import { advanceRun, distanceScore, jump, newRun, playerX } from "../src/rewards/modules/runner/engine.js";
import { flipLights } from "../src/rewards/modules/play/puzzles.js";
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
  assert.match(overview,/0\/33/);
  assert.match(overview,/Forêt/);
  assert.match(overview,/Spirographe/);
  assert.equal(overview.includes(achievementCards(state).find(b=>b.secret).description),false);
});

test("new pauses appear at their own levels; preview can open them all",()=>{
  const state=createInitialState(), ids=["spirograph","grid","message","memory","simon","lights","particles","runner","snake","pong","breakout","pairs","morpion","sokoban","reaction","stack","moles","catch","pacman","tetris","frogger","doodle","flappy","invaders","bubbles","asteroids","sand","waves","lightdraw","mandala","illusions","sequencer","spectrum"];
  for(let i=0;i<=ids.length;i++){
    state.xp.total=i*100;
    const html=renderRewardsPage(state);
    ids.forEach((id,index)=>assert.equal(html.includes('data-open-reward="'+id+'"'), i>index, id+" at "+state.xp.total));
  }
  state.xp.total=0;
  ids.forEach(id=>assert.ok(renderRewardsPage(state,true).includes('data-open-reward="'+id+'"')));
});

test("Lights Out toggles only the tile and its orthogonal neighbors",()=>{
  const board=Array(25).fill(false);
  const lit=()=>board.flatMap((on,i)=>on?[i]:[]);
  flipLights(board,4);
  assert.deepEqual(lit(),[3,4,9]);
  flipLights(board,4);
  assert.deepEqual(lit(),[]);
  flipLights(board,12);
  assert.deepEqual(lit(),[7,11,12,13,17]);
});

test("the runner detects a collision and a well-timed jump clears the first stone",()=>{
  const waitFor=(run,predicate)=>{
    for(let i=0;i<600&&!predicate();i++)advanceRun(run,1/120,()=>.5);
    assert.ok(predicate());
  };
  const still=newRun();
  waitFor(still,()=>still.lost);
  const running=newRun();
  waitFor(running,()=>running.obstacles[0].x<=playerX+78);
  jump(running);
  advanceRun(running,1/120,()=>.5);
  const velocity=running.velocity;
  jump(running);
  assert.equal(running.velocity,velocity);
  waitFor(running,()=>running.lift===0 || running.lost);
  assert.equal(running.lost,false);
  assert.ok(distanceScore(running)>distanceScore(still));
});

test("Snake grows with an apple, rejects reversals, and ends at the wall",()=>{
  const snake=newSnake();
  turnSnake(snake,directions.ArrowLeft);
  stepSnake(snake);stepSnake(snake,()=>0);
  assert.deepEqual(snake.body[0],[7,7]);
  assert.deepEqual(snake.food,[0,0]);
  assert.equal(snake.body.length,4);
  for(let i=0;i<7;i++)stepSnake(snake);
  assert.equal(snake.result,"lost");
});

test("Pong reflects against the paddle and stops when the fifth point is scored",()=>{
  const game=newPong();
  game.serve=0;
  Object.assign(game.ball,{x:30,y:game.player,vx:-250,vy:0});
  stepPong(game,.01);
  assert.ok(game.ball.vx>0);
  game.you=4;
  Object.assign(game.ball,{x:366,y:30,vx:250,vy:0});
  stepPong(game,.01);
  assert.equal(game.you,5);
  assert.equal(game.result,"won");
});

test("Breakout removes a hit brick, wins on the last brick and loses a life on a miss",()=>{
  const game=newBreakout();
  game.serve=0;
  game.bricks=game.bricks.slice(0,1);
  Object.assign(game.ball,{x:20,y:37,vx:0,vy:-180});
  stepBreakout(game,.01);
  assert.equal(game.score,1);
  assert.equal(game.result,"won");

  const newGame=newBreakout();
  newGame.serve=0;
  Object.assign(newGame.ball,{x:10,y:237,vx:0,vy:180});
  stepBreakout(newGame,.01);
  assert.equal(newGame.lives,2);
  assert.ok(newGame.serve>0);
});

test("the memory deck has exactly two cards per symbol, and the computer wins or blocks when possible",()=>{
  const deck=pairedDeck([0,1,2,3,4,5],()=>.4);
  for(let i=0;i<6;i++)assert.equal(deck.filter(x=>x===i).length,2);
  assert.deepEqual(winningLine(["X","","","","X","","","","X"]),[0,4,8]);
  assert.equal(computerMove(["O","O","","X","X","","","",""]),2);
  assert.equal(computerMove(["X","X","","","O","","","",""]),2);
});

test("Sokoban levels are solvable and undo restores a pushed box",()=>{
  const s=newWarehouse(warehouseMaps[0]);
  const start=s.player, boxes=[...s.boxes];
  warehouseMove(s,warehouseDirections.ArrowRight);
  assert.equal(allBoxesPlaced(s),true);
  assert.equal(undoWarehouseMove(s),true);
  assert.deepEqual([...s.boxes],boxes);
  assert.equal(s.player,start);
  assert.equal(s.moves,0);

  const dirs=Object.values(warehouseDirections);
  for(const map of warehouseMaps){
    const initial=newWarehouse(map);
    const queue=[initial], seen=new Set();
    let found=false;
    for(let i=0;i<queue.length&&!found;i++){
      const state=queue[i];
      if(allBoxesPlaced(state)){found=true;break;}
      for(const dir of dirs){
        const next={...state,boxes:new Set(state.boxes),history:[]};
        if(!warehouseMove(next,dir))continue;
        const key=next.player+":"+[...next.boxes].sort((a,b)=>a-b).join(",");
        if(seen.has(key))continue;
        seen.add(key);queue.push(next);
      }
    }
    assert.equal(found,true,map.join("\n"));
  }
});

test("Stack crops the overhang and stops when the tower is missed",()=>{
  const s=initialStack();
  s.moving.x=124;
  placeLayer(s);
  assert.deepEqual(s.layers.at(-1),{x:124,width:76});
  s.moving.x=0;placeLayer(s);
  assert.equal(s.result,"lost");
});

test("Moles score once per appearance and move to a different hole",()=>{
  const s=initialMoles(()=>0);
  assert.equal(catchMole(s,1),false);
  assert.equal(catchMole(s,0),true);
  assert.equal(catchMole(s,0),false);
  moveMoles(s,.02,()=>0);
  assert.equal(s.target,1);
  assert.equal(s.hits,1);
});

test("The basket catches in its lane and the round stops on the third miss",()=>{
  const s=initialCatch();
  s.items[0].y=197;
  moveCatch(s,.02);
  assert.equal(s.caught,1);
  moveBasket(s,1);
  s.items=Array.from({length:3},()=>({lane:0,y:197}));
  moveCatch(s,.02);
  assert.equal(s.missed,3);
  assert.equal(s.result,"lost");
});

test("the maze dots are reachable, and a turn collects a dot",()=>{
  const s=mazeStart(), solid=new Set(walls.map(([x,y])=>y*MW+x));
  const queue=[[s.x,s.y]], seen=new Set([s.y*MW+s.x]);
  for(let i=0;i<queue.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const x=queue[i][0]+dx,y=queue[i][1]+dy,id=y*MW+x;
    if(x>=0&&x<MW&&y>=0&&y<MH&&!seen.has(id)&&!solid.has(id)){seen.add(id);queue.push([x,y]);}
  }
  assert.ok([...s.food].every(i=>seen.has(i)));
  mazeKey(s,"right");mazeTick(s,.17);
  assert.equal(s.score,1);
});

test("falling blocks lock into the well and complete lines clear",()=>{
  const s=blocksStart(()=>.4);
  blocksKey(s,"fire",()=>.4);
  assert.equal(s.grid.flat().filter(Boolean).length,4);
  s.grid.at(-1).fill(1);
  assert.equal(clearLines(s),1);
  assert.equal(s.score,1);
});

test("Frogger scores on crossing and detects a vehicle collision",()=>{
  const s=roadStart();s.y=1;roadKey(s,"up");
  assert.equal(s.score,1);
  s.y=1;s.x=0;roadTick(s,0);
  assert.equal(s.result,"lost");
});

test("the platform jumper bounces and Flappy can pass a pipe",()=>{
  const jumper=jumpStart();jumper.y=215;jumper.vy=60;jumpTick(jumper,.045,new Set());
  assert.equal(jumper.vy,-310);
  const bird=flapStart();flapKey(bird,"fire");flapTick(bird,.05);
  assert.ok(bird.y<128);
  bird.pipes[0].x=0;flapTick(bird,.05);
  assert.equal(bird.score,1);
});

test("invader hits and asteroid hits change their waves and scores",()=>{
  const aliens=invaderStart();aliens.foes=[{x:160,y:31}];
  aliens.bullets.push({x:160,y:32});invaderTick(aliens,.01,new Set());
  assert.equal(aliens.score,1);
  assert.equal(aliens.wave,2);
  const ship=asteroidStart();ship.rocks=[{x:70,y:50,vx:0,vy:0,r:18}];
  ship.shots=[{x:70,y:50,vx:0,vy:0,life:1}];
  asteroidTick(ship,.01,new Set());
  assert.equal(ship.score,1);
  assert.deepEqual(ship.rocks.map(x=>x.r),[8,8]);
});

test("bubbles attach on contact and same-color clusters clear",()=>{
  const s=bubbleStart(()=>0);bubbleKey(s,"fire");
  for(let i=0;i<120&&!s.result;i++)bubbleTick(s,1/120,new Set());
  assert.equal(s.result,"won");
  assert.equal(s.score,76);
  const mixed=bubbleStart(()=>.8);
  mixed.color=0;assert.equal(attachBubble(mixed,1,5),true);
  assert.equal(mixed.score,0);
});

test("sand falls once per step, moves around obstacles and preserves the grains",()=>{
  const grid=Uint8Array.from([0,2,0,0,1,0,0,0,0]);
  assert.equal(settleSand(grid,3,3,()=>0),true);
  assert.deepEqual([...grid],[0,0,0,0,2,0,0,1,0]);
  settleSand(grid,3,3,()=>0);
  assert.deepEqual([...grid.slice(6)],[0,1,2]);
  assert.equal(settleSand(grid,3,3,()=>0),false);
});

test("mandala copies rotate around the chosen center",()=>{
  const p=radialPoint(14,8,Math.PI/2,10,8);
  assert.ok(Math.abs(p.x-10)<.00001);
  assert.ok(Math.abs(p.y-12)<.00001);
});

test("the collection wheel draws unique items with one real spin per local day",()=>{
  const day="2026-04-04";
  const first=spinCollection(undefined,day,{random:()=>0});
  assert.equal(first.collection.spunOn,day);
  assert.deepEqual(first.collection.owned,[first.item.id]);
  assert.equal(spinCollection(first.collection,day),null);
  const next=spinCollection(first.collection,"2026-04-05",{random:()=>0});
  assert.notEqual(next.item.id,first.item.id);
  assert.equal(spinCollection({owned:collectionItems.map(x=>x.id)},day),null);
  const preview=spinCollection(first.collection,day,{preview:true,random:()=>0});
  assert.equal(first.collection.owned.length,1);
  assert.equal(preview.collection.spunOn,day);
  assert.equal(preview.collection.owned.length,2);
});

test("collection restore keeps known items and forbids equipping an unowned decoration",()=>{
  const s=createInitialState();
  s.collection={owned:["dawn","fern","fern","prohibited"],decoration:"lantern",companion:true,spunOn:"x"};
  assert.deepEqual(validateImport(exportObject(s)).collection,{owned:["dawn","fern"],decoration:"",companion:true,spunOn:""});
  assert.equal(normalizeCollection({...s.collection,decoration:"fern"}).decoration,"fern");
});

test("the pause picker observes level and category except in tester mode",()=>{
  const rewards=[{id:"spirograph",level:2},{id:"sequencer",level:33},{id:"frogger",level:22}];
  assert.deepEqual(collectionPauses(rewards,2,false,"create").map(r=>r.id),["spirograph"]);
  assert.deepEqual(collectionPauses(rewards,2,false,"play"),[]);
  assert.deepEqual(collectionPauses(rewards,2,true,"play").map(r=>r.id),["frogger"]);
});

test("merging a backup retains the collection union and the latest spin day",()=>{
  const local=createInitialState(),remote=structuredClone(local);
  local.collection={...local.collection,owned:["fern"],spunOn:"2026-04-04"};
  remote.collection={...remote.collection,owned:["orbit"],spunOn:"2026-04-05"};
  const result=mergeSnapshots(local,remote);
  assert.deepEqual(result.conflicts,[]);
  assert.deepEqual(result.data.collection.owned,["fern","orbit"]);
  assert.equal(result.data.collection.spunOn,"2026-04-05");
});
