import test from "node:test";
import assert from "node:assert/strict";
import {createInitialState, getCurrentWeek} from "../src/data.js";
import {previousActions, searchRecords, archivePage} from "../src/journey.js";
import {identityIndex, identityDetail} from "../src/identity-views.js";

test("search handles accents and the week restart lists only unfinished past actions",()=>{
 const s=createInitialState(), current=getCurrentWeek(s).id;
 s.actions=[{id:"past",title:"Préparer le café",weekId:"2001-01-01",status:"weekly"},
   {id:"done",title:"Achever la scène",weekId:"2001-01-01",status:"done"},
   {id:"now",title:"Écrire",weekId:current,status:"weekly"}];
 s.goals=[{id:"goal",title:"Choisir un café"}];
 assert.deepEqual(previousActions(s).map(x=>x.id),["past"]);
 assert.deepEqual(searchRecords(s,"CAFE").map(x=>x.kind),["action","goal"]);
});
test("archiving hides portfolio elements without deleting their links",()=>{
 const s=createInitialState();
 s.stones=[{id:"one",title:"Encore actif"},{id:"two",title:"Ancien thème",archivedAt:"2026-12-08"}];
 s.pillars=[{id:"p",stoneId:"one",title:"Pilier actif"}];
 s.goals=[{id:"g",pillarId:"p",title:"Ancien objectif",archivedAt:"2026-12-08"}];
 s.steps=[{id:"step",stoneId:"one",pillarId:"p",goalId:"g",title:"Étape conservée"}];
 assert.doesNotMatch(identityIndex(s),/Ancien thème/);
 assert.doesNotMatch(identityDetail(s,"one"),/Ancien objectif|Étape conservée/);
 assert.match(archivePage(s),/Ancien thème/);
 delete s.goals[0].archivedAt;
 assert.match(identityDetail(s,"one"),/Étape conservée/);
});
