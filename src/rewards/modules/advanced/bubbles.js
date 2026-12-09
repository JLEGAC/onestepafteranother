import { clamp } from "./boards.js";
import { W,H } from "./air.js";
const R=10, rowStep=18, columns=15, rows=12;
export const bubblePoint=(col,row)=>({x:10+20*col+(row%2)*10,y:12+row*rowStep});
const key=(c,r)=>r*columns+c;
const valid=(c,r)=>c>=0&&c<columns&&r>=0&&r<rows;
const neighbors=(c,r)=>[[c-1,r],[c+1,r],[c,r-1],[c,r+1],[c+(r%2?1:-1),r-1],[c+(r%2?1:-1),r+1]]
  .filter(([a,b])=>valid(a,b));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function bubbleStart(random=Math.random){
  const grid=new Map();
  for(let r=0;r<5;r++)for(let c=0;c<columns;c++)grid.set(key(c,r),{c,r,color:Math.floor(random()*4)});
  return {grid,angle:0,color:Math.floor(random()*4),ball:null,score:0,result:""};
}
function component(grid,initial,allowed){
  const queue=initial.slice(), seen=new Set(queue.map(b=>key(b.c,b.r)));
  for(let i=0;i<queue.length;i++)for(const [c,r] of neighbors(queue[i].c,queue[i].r)){
    const id=key(c,r),b=grid.get(id);
    if(b&&allowed(b)&&!seen.has(id)){seen.add(id);queue.push(b);}
  }
  return seen;
}
export function attachBubble(s,c,r,random=Math.random){
  if(!valid(c,r)||s.grid.has(key(c,r)))return false;
  const shot={c,r,color:s.color};
  s.grid.set(key(c,r),shot);
  const together=component(s.grid,[shot],b=>b.color===shot.color);
  if(together.size>=3){
    for(const id of together){s.grid.delete(id);s.score++;}
    const floating=component(s.grid,[...s.grid.values()].filter(b=>b.r===0),()=>true);
    for(const id of s.grid.keys())if(!floating.has(id)){s.grid.delete(id);s.score++;}
  }
  s.ball=null;
  if(!s.grid.size)s.result="won";
  else if([...s.grid.values()].some(b=>b.r>=rows-1))s.result="lost";
  const colors=[...new Set([...s.grid.values()].map(b=>b.color))];
  s.color=colors[Math.floor(random()*colors.length)]??0;
  return true;
}
export function bubbleKey(s,key){
  if(key==="fire"&&!s.ball){
    s.ball={x:W/2,y:H-15,vx:Math.sin(s.angle)*230,vy:-Math.cos(s.angle)*230};
  }
}
export function bubbleTick(s,dt,held){
  s.angle=clamp(s.angle+(Number(held.has("right"))-Number(held.has("left")))*1.95*dt,-1.15,1.15);
  const ball=s.ball; if(!ball)return;
  ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;
  if(ball.x<R&&ball.vx<0){ball.x=R;ball.vx*=-1;}
  if(ball.x>W-R&&ball.vx>0){ball.x=W-R;ball.vx*=-1;}
  const touched=[...s.grid.values()].filter(b=>distance(ball,bubblePoint(b.c,b.r))<2*R);
  if(ball.y>12&&!touched.length)return;
  const slots=touched.length?touched.flatMap(b=>neighbors(b.c,b.r)):Array.from({length:columns},(_,c)=>[c,0]);
  const slot=slots.filter(([c,r])=>!s.grid.has(key(c,r)))
    .sort(([a,b],[c,d])=>distance(ball,bubblePoint(a,b))-distance(ball,bubblePoint(c,d)))[0];
  if(slot)attachBubble(s,...slot);
  else{s.ball=null;s.result="lost";}
}
export const bubbleAim=(s,x,y)=>{s.angle=clamp(Math.atan2(x-W/2,Math.max(1,H-15-y)),-1.15,1.15);};
