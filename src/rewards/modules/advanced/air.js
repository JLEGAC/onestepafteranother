import { clamp } from "./boards.js";
export const W=320,H=260;
const randomBetween=(a,b)=>a+Math.random()*(b-a);
const hit=(a,b,r)=>Math.hypot(a.x-b.x,a.y-b.y)<r;
const wrap=(v,max)=>(v%max+max)%max;
const axis=(held,negative,positive)=>Number(held.has(positive))-Number(held.has(negative));

export function jumpStart(){
  const pads=[{x:120,y:226,w:80}];
  for(let i=1;i<7;i++)pads.push({x:clamp(pads.at(-1).x+randomBetween(-101,101),0,W-63),y:226-43*i,w:63});
  return {x:160,y:210,vy:-245,pads,height:0,score:0,result:""};
}
export function jumpTick(s,dt,held){
  const prev=s.y;s.x=wrap(s.x+axis(held,"left","right")*170*dt,W);
  s.vy+=680*dt;s.y+=s.vy*dt;
  if(s.vy>0){
    const p=s.pads.find(p=>prev+9<=p.y&&s.y+9>=p.y&&s.x+7>p.x&&s.x-7<p.x+p.w);
    if(p){s.y=p.y-9;s.vy=-310;}
  }
  if(s.y<104){
    const by=104-s.y;s.y=104;s.height+=by;s.score=Math.floor(s.height/10);
    for(const p of s.pads)p.y+=by;
  }
  s.pads=s.pads.filter(p=>p.y<H+20);
  while(s.pads.at(-1)?.y> -55){
    const p=s.pads.at(-1);
    s.pads.push({x:clamp(p.x+randomBetween(-108,108),0,W-56),y:p.y-randomBetween(38,51),w:56});
  }
  if(s.y>H+18)s.result="lost";
}

export function flapStart(){return {x:74,y:128,vy:0,pipes:[{x:W+16,mid:130}],score:0,result:""};}
export function flapKey(s,key){if(key==="fire"||key==="up")s.vy=-215;}
export function flapTick(s,dt){
  s.vy+=570*dt;s.y+=s.vy*dt;
  if(s.y<8||s.y>H-8){s.result="lost";return;}
  for(const p of s.pipes){
    p.x-=100*dt;
    if(s.x+7>p.x&&s.x-7<p.x+37&&Math.abs(s.y-p.mid)>45){s.result="lost";return;}
    if(!p.scored&&p.x+37<s.x-7){p.scored=true;s.score++;}
  }
  s.pipes=s.pipes.filter(p=>p.x>-42);
  if(s.pipes.at(-1).x<151)s.pipes.push({x:W+8,mid:randomBetween(72,188)});
}

export function invaderStart(){
  return {x:160,offset:0,drop:0,dir:1,shot:0,enemyShot:1.1,bullets:[],bombs:[],wave:1,score:0,result:"",
    foes:Array.from({length:24},(_,i)=>({x:49+(i%8)*30,y:31+Math.floor(i/8)*23}))};
}
export function invaderTick(s,dt,held){
  s.x=clamp(s.x+axis(held,"left","right")*190*dt,12,W-12);
  s.offset+=s.dir*(22+s.wave*5+(24-s.foes.length)*1.6)*dt;
  if(s.foes.some(e=>e.x+s.offset<13&&s.dir<0||e.x+s.offset>W-13&&s.dir>0)){s.dir*=-1;s.drop+=10;}
  s.shot-=dt;s.enemyShot-=dt;
  if(held.has("fire")&&s.shot<=0){s.shot=.23;s.bullets.push({x:s.x,y:H-27});}
  if(s.enemyShot<=0&&s.foes.length){
    const e=s.foes[Math.floor(Math.random()*s.foes.length)];
    s.bombs.push({x:e.x+s.offset,y:e.y+s.drop});s.enemyShot=randomBetween(.63,1.15);
  }
  for(const b of s.bullets){
    b.y-=280*dt;
    const i=s.foes.findIndex(e=>Math.abs(e.x+s.offset-b.x)<11&&Math.abs(e.y+s.drop-b.y)<8);
    if(i>=0){s.foes.splice(i,1);s.score++;b.y=-10;}
  }
  for(const b of s.bombs){
    b.y+=137*dt;
    if(Math.abs(b.x-s.x)<11&&Math.abs(b.y-(H-16))<9)s.result="lost";
  }
  s.bullets=s.bullets.filter(b=>b.y>0);s.bombs=s.bombs.filter(b=>b.y<H+3);
  if(s.foes.some(e=>e.y+s.drop>H-33))s.result="lost";
  if(!s.foes.length&&!s.result){const score=s.score,wave=s.wave+1;Object.assign(s,invaderStart(),{score,wave});}
}

function rocks(wave){
  return Array.from({length:Math.min(3+wave,8)},(_,i)=>({x:i%2?W-20:20,y:25+i*29,r:18,
    vx:randomBetween(-51,51),vy:randomBetween(-47,47)}));
}
export function asteroidStart(){
  return {x:W/2,y:H/2,vx:0,vy:0,angle:-Math.PI/2,rocks:rocks(1),shots:[],shot:0,score:0,wave:1,result:""};
}
export function asteroidTick(s,dt,held){
  s.angle+=axis(held,"left","right")*4.1*dt;
  if(held.has("up")){s.vx+=Math.cos(s.angle)*155*dt;s.vy+=Math.sin(s.angle)*155*dt;}
  s.vx*=Math.pow(.53,dt);s.vy*=Math.pow(.53,dt);
  s.x=wrap(s.x+s.vx*dt,W);s.y=wrap(s.y+s.vy*dt,H);
  s.shot-=dt;
  if(held.has("fire")&&s.shot<=0){
    s.shot=.21;
    const dx=Math.cos(s.angle),dy=Math.sin(s.angle);
    s.shots.push({x:wrap(s.x+dx*13,W),y:wrap(s.y+dy*13,H),vx:dx*263+s.vx,vy:dy*263+s.vy,life:.82});
  }
  for(const a of s.rocks){a.x=wrap(a.x+a.vx*dt,W);a.y=wrap(a.y+a.vy*dt,H);}
  for(const b of s.shots){
    b.x=wrap(b.x+b.vx*dt,W);b.y=wrap(b.y+b.vy*dt,H);b.life-=dt;
    if(b.life<=0)continue;
    const i=s.rocks.findIndex(a=>hit(a,b,a.r+2));
    if(i>=0){
      const [a]=s.rocks.splice(i,1);b.life=0;s.score++;
      if(a.r>10)for(const d of [-1,1])s.rocks.push({...a,r:8,vx:a.vx+38*d,vy:a.vy-32*d});
    }
  }
  s.shots=s.shots.filter(b=>b.life>0);
  if(s.rocks.some(a=>hit(a,s,a.r+7)))s.result="lost";
  if(!s.rocks.length&&!s.result){s.wave++;s.rocks=rocks(s.wave);}
}
