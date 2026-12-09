import { attrText,tr } from "../../../i18n.js";
import { MW,MH,walls,TW,TH,RW,RH,pieceCells,mazeStart,mazeKey,mazeTick,blocksStart,blocksKey,blocksTick,roadStart,roadKey,roadTick } from "./boards.js";
import { W,H,jumpStart,jumpTick,flapStart,flapKey,flapTick,invaderStart,invaderTick,asteroidStart,asteroidTick } from "./air.js";
import { bubbleStart,bubbleTick,bubbleKey,bubbleAim,bubblePoint } from "./bubbles.js";

const palette=["#a6dac2","#ffe09b","#aec7f7","#e8bada","#eab489","#d1b3fc","#b1df8d"];
const arrows={left:"←",right:"→",up:"↑",down:"↓",fire:"●"};
const keys={ArrowLeft:"left",ArrowRight:"right",ArrowUp:"up",ArrowDown:"down"," ":"fire",Enter:"fire"};
const four=["left","up","down","right"];
const fill=(g,c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
const dot=(g,c,x,y,r)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();};
const poly=(g,c,points)=>{
  g.fillStyle=c;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();
};
const games={
  pacman:{create:mazeStart,press:mazeKey,update:mazeTick,keys:four,draw(g,s){
    const u=W/MW,v=H/MH;
    for(const [x,y] of walls)fill(g,"#385c87",x*u+1,y*v+1,u-2,v-2);
    for(const i of s.food)dot(g,palette[1],(i%MW+.5)*u,(Math.floor(i/MW)+.5)*v,2);
    s.enemies.forEach((e,i)=>{
      dot(g,palette[i+2],(e.x+.5)*u,(e.y+.5)*v,7);
      dot(g,"#193039",(e.x+.5)*u+2,(e.y+.5)*v-1,2);
    });
    const [dx,dy]=s.dir||[1,0],angle=Math.atan2(dy,dx);
    g.fillStyle=palette[1];g.beginPath();g.moveTo((s.x+.5)*u,(s.y+.5)*v);
    g.arc((s.x+.5)*u,(s.y+.5)*v,8,angle+.36,angle+Math.PI*2-.36);g.closePath();g.fill();
  }},
  tetris:{create:blocksStart,press:blocksKey,update:blocksTick,keys:four.concat("fire"),draw(g,s){
    const u=14,left=(W-TW*u)/2;
    fill(g,"#193d43",left-3,1,TW*u+6,TH*u+6);
    const cell=(x,y,n)=>{if(y>=0)fill(g,palette[n-1],left+x*u+1,4+y*u,u-2,u-2);};
    s.grid.forEach((row,y)=>row.forEach((n,x)=>{if(n)cell(x,y,n);}));
    if(!s.result)for(const [x,y] of pieceCells(s.piece))cell(x,y,s.piece.id);
  }},
  frogger:{create:roadStart,press:roadKey,update:roadTick,keys:four,draw(g,s){
    const u=W/RW,v=H/RH;
    for(let i=0;i<RH;i++)fill(g,i===0||i>6?"#295344":i%2?"#394551":"#333f4a",0,i*v+1,W,v-2);
    for(const c of s.cars){
      fill(g,palette[c.lane%palette.length],c.x*u,c.lane*v+6,c.width*u,v-12);
      fill(g,"#294552",c.x*u+c.width*u*.35,c.lane*v+8,9,v-16);
    }
    const x=(s.x+.5)*u,y=(s.y+.5)*v;
    dot(g,palette[0],x,y,9);dot(g,"#1b4438",x-3,y-3,2);dot(g,"#1b4438",x+3,y-3,2);
  }},
  doodle:{create:jumpStart,update:jumpTick,keys:["left","right"],draw(g,s){
    for(const p of s.pads)fill(g,palette[0],p.x,p.y,p.w,5);
    dot(g,palette[1],s.x,s.y,9);dot(g,"#36414e",s.x+2,s.y-2,2);
  }},
  flappy:{create:flapStart,press:flapKey,update:flapTick,keys:["fire"],tap:"fire",draw(g,s){
    for(const p of s.pipes){
      fill(g,"#72ad8c",p.x,0,37,p.mid-52);fill(g,"#72ad8c",p.x,p.mid+52,37,H-p.mid-52);
    }
    dot(g,palette[1],s.x,s.y,9);dot(g,"#304044",s.x+4,s.y-2,2);
  }},
  invaders:{create:invaderStart,update:invaderTick,keys:["left","right","fire"],draw(g,s){
    poly(g,palette[0],[[s.x,H-26],[s.x+12,H-9],[s.x-12,H-9]]);
    s.foes.forEach(e=>{
      const x=e.x+s.offset,y=e.y+s.drop;
      fill(g,palette[2],x-9,y-5,18,10);fill(g,palette[2],x-12,y,24,3);
      fill(g,"#213a45",x-4,y-2,2,2);fill(g,"#213a45",x+2,y-2,2,2);
    });
    s.bullets.forEach(b=>fill(g,palette[1],b.x-1,b.y,3,7));
    s.bombs.forEach(b=>fill(g,palette[3],b.x-2,b.y,4,7));
  }},
  bubbles:{create:bubbleStart,press:bubbleKey,update:bubbleTick,keys:["left","right","fire"],aim:bubbleAim,draw(g,s){
    for(const b of s.grid.values()){const p=bubblePoint(b.c,b.r);dot(g,palette[b.color],p.x,p.y,9);}
    const p=s.ball||{x:W/2,y:H-15};
    dot(g,palette[s.color],p.x,p.y,8);
    if(!s.ball){
      g.strokeStyle="#f1e4ce";g.beginPath();g.moveTo(W/2,H-15);
      g.lineTo(W/2+Math.sin(s.angle)*39,H-15-Math.cos(s.angle)*39);g.stroke();
    }
  }},
  asteroids:{create:asteroidStart,update:asteroidTick,keys:["left","up","right","fire"],draw(g,s){
    g.save();g.translate(s.x,s.y);g.rotate(s.angle);poly(g,palette[0],[[11,0],[-8,-7],[-4,0],[-8,7]]);g.restore();
    for(const a of s.rocks){
      const shape=Array.from({length:7},(_,i)=>{
        const angle=i*Math.PI*2/7,r=a.r*(i%2?.81:1);
        return [a.x+Math.cos(angle)*r,a.y+Math.sin(angle)*r];
      });
      poly(g,"#8295a1",shape);
    }
    s.shots.forEach(b=>dot(g,palette[1],b.x,b.y,2));
  }}
};

function mount(root,id){
  const game=games[id], text=(key,...args)=>tr("rewards."+id+"."+key,...args), common=key=>tr("rewards.arcade."+key);
  root.className="reward-surprise";
  root.innerHTML=`<p>${text("intro")}</p>
    <p data-advanced-score></p>
    <canvas class="arcade-board" data-advanced-board tabindex="0" role="img" width="${W*2}" height="${H*2}" aria-label="${attrText("rewards."+id+".title")}"></canvas>
    <div class="arcade-direction" role="group" aria-label="${attrText("rewards.arcade.controls")}">
    ${game.keys.map(key=>`<button class="button button-outline" data-advanced-key="${key}" aria-label="${attrText("rewards."+id+".key."+key)}" type="button">${arrows[key]}</button>`).join("")}</div>
    <p role="status" data-advanced-status></p>
    <button class="button button-outline" type="button" data-advanced-action></button>`;
  const board=root.querySelector("canvas"),action=root.querySelector("[data-advanced-action]"),status=root.querySelector("[role=status]"),score=root.querySelector("[data-advanced-score]");
  const g=board.getContext("2d");
  if(!g){status.textContent=common("unavailable");action.disabled=true;return;}
  g.scale(2,2);
  const events=new AbortController(), options={signal:events.signal},held=new Set(),pulse=new Set();
  let s=game.create(),phase="ready",last=null,frame=0,displayed="";
  function paint(){
    fill(g,"#142c36",0,0,W,H);game.draw(g,s);
    const values=text("score",s.score,s.wave??s.food?.size??0);
    if(displayed!==values){score.textContent=values;displayed=values;}
  }
  function show(next){
    phase=next;board.dataset.phase=next;
    action.textContent=common(({ready:"start",running:"pause",paused:"resume",won:"retry",lost:"retry"})[next]);
    status.textContent=next==="running"?"":common(next);paint();
  }
  function stop(){cancelAnimationFrame(frame);frame=0;last=null;held.clear();pulse.clear();}
  function step(now){
    if(phase!=="running")return;
    if(last!==null){
      let dt=Math.min(.045,(now-last)/1000);
      const input=new Set([...held,...pulse]);pulse.clear();
      while(dt>0&&!s.result){const used=Math.min(dt,1/120);game.update(s,used,input);dt-=used;}
    }
    last=now;
    if(s.result){stop();show(s.result);return;}
    paint();frame=requestAnimationFrame(step);
  }
  function start(){
    if(phase!=="paused")s=game.create();
    show("running");frame=requestAnimationFrame(step);board.focus({preventScroll:true});
  }
  function pause(){if(phase==="running"){stop();show("paused");}}
  function press(key,hold=false){
    if(phase!=="running")return;
    game.press?.(s,key);
    if(hold)held.add(key);
    pulse.add(key);
  }
  action.addEventListener("click",()=>phase==="running"?pause():start(),options);
  root.addEventListener("keydown",event=>{
    const key=keys[event.key];
    if(!key||!game.keys.includes(key)||event.target.tagName==="BUTTON"&&key==="fire")return;
    event.preventDefault();
    if(!event.repeat||id==="tetris"&&["left","right","down"].includes(key))press(key,true);
  },options);
  window.addEventListener("keyup",event=>held.delete(keys[event.key]),options);
  window.addEventListener("blur",()=>held.clear(),options);
  root.addEventListener("focusout",event=>{if(!root.contains(event.relatedTarget))held.clear();},options);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();},options);
  for(const b of root.querySelectorAll("[data-advanced-key]")){
    const key=b.dataset.advancedKey;
    b.addEventListener("pointerdown",event=>{b.setPointerCapture?.(event.pointerId);press(key,true);},options);
    for(const type of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(type,()=>held.delete(key),options);
    b.addEventListener("click",event=>{if(!event.detail)press(key);},options);
  }
  board.addEventListener("pointerdown",event=>{
    if(phase!=="running")return;
    if(game.aim){
      const r=board.getBoundingClientRect();
      game.aim(s,(event.clientX-r.left)*W/r.width,(event.clientY-r.top)*H/r.height);press("fire");
    }else if(game.tap)press(game.tap);
  },options);
  show("ready");
  return ()=>{stop();events.abort();};
}
export const advancedMounts=Object.fromEntries(Object.keys(games).map(id=>[id,root=>mount(root,id)]));
