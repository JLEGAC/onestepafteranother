export const directions={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export const cells=14;
export function newSnake(){
  return {body:[[5,7],[4,7],[3,7]],direction:directions.ArrowRight,queued:null,food:[7,7],score:0,round:0,result:""};
}
export function turnSnake(s,d){
  if(!s.queued && d[0]*s.direction[0]+d[1]*s.direction[1]===0)s.queued=d;
}
export function stepSnake(s,random=Math.random){
  if(s.result)return;
  s.direction=s.queued||s.direction;s.queued=null;
  const [x,y]=s.body[0],[dx,dy]=s.direction;
  const nx=x+dx,ny=y+dy;
  const eats=nx===s.food[0]&&ny===s.food[1];
  const occupied=eats?s.body:s.body.slice(0,-1);
  if(nx<0||nx>=cells||ny<0||ny>=cells||occupied.some(([a,b])=>a===nx&&b===ny)){s.result="lost";return;}
  s.body.unshift([nx,ny]);
  if(!eats){s.body.pop();return;}
  s.score++;
  const open=[];
  const set=new Set(s.body.map(([a,b])=>b*cells+a));
  for(let i=0;i<cells*cells;i++)if(!set.has(i))open.push(i);
  if(!open.length){s.result="won";return;}
  const index=open[Math.floor(random()*open.length)];
  s.food=[index%cells,Math.floor(index/cells)];
}
export const W=360,H=230,R=5;
const paddleHalf=23, paddleInset=19;
const move=(n,target,max)=>n+clamp(target-n,-max,max);
function pongBall(direction,up){
  return {x:W/2,y:H/2,vx:direction*164,vy:up?73:-73};
}
export function newPong(){
  return {you:0,cpu:0,player:H/2,opponent:H/2,ball:pongBall(-1,true),serve:.5,result:""};
}
export function stepPong(s,dt,axis=0,target=null){
  if(s.result)return;
  s.player=clamp(target??s.player+axis*265*dt,paddleHalf,H-paddleHalf);
  const ball=s.ball;
  s.opponent=clamp(move(s.opponent,ball.vx>0?ball.y:H/2,120*dt),paddleHalf,H-paddleHalf);
  if(s.serve>0){s.serve-=dt;return;}
  const px=ball.x;
  ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;
  if(ball.y<R){ball.y=R;ball.vy=Math.abs(ball.vy);}
  if(ball.y>H-R){ball.y=H-R;ball.vy=-Math.abs(ball.vy);}
  const left=paddleInset+5+R,right=W-left;
  const player=ball.vx<0&&px>=left&&ball.x<=left&&Math.abs(ball.y-s.player)<paddleHalf+R;
  const cpu=ball.vx>0&&px<=right&&ball.x>=right&&Math.abs(ball.y-s.opponent)<paddleHalf+R;
  if(player||cpu){
    const offset=clamp((ball.y-(player?s.player:s.opponent))/paddleHalf,-1,1);
    ball.x=player?left:right;
    ball.vx=(player?1:-1)*Math.min(320,Math.abs(ball.vx)+11);
    ball.vy=offset*154;
  }
  if(ball.x<-R||ball.x>W+R){
    if(ball.x<-R)s.cpu++;else s.you++;
    if(s.you===5||s.cpu===5)s.result=s.you===5?"won":"lost";
    else {s.ball=pongBall(ball.x<-R?-1:1,(s.cpu+s.you)%2===0);s.serve=.6;}
  }
}
export const bricksWidth=46;
export const bricksHeight=10;
const barY=H-22,barHalf=30;
function brickBall(x){return {x,y:barY-R,vx:99,vy:-142};}
export function newBreakout(){
  const bricks=Array.from({length:28},(_,i)=>({x:8+(i%7)*50,y:21+Math.floor(i/7)*15,row:Math.floor(i/7)}));
  return {bricks,lives:3,score:0,player:W/2,ball:brickBall(W/2),serve:.65,result:""};
}
export function stepBreakout(s,dt,axis=0,target=null){
  if(s.result)return;
  s.player=clamp(target??s.player+axis*280*dt,barHalf,W-barHalf);
  const ball=s.ball;
  if(s.serve>0){s.serve-=dt;ball.x=s.player;return;}
  const x=ball.x,y=ball.y;
  ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;
  if(ball.x<R){ball.x=R;ball.vx=Math.abs(ball.vx);}
  if(ball.x>W-R){ball.x=W-R;ball.vx=-Math.abs(ball.vx);}
  if(ball.y<R){ball.y=R;ball.vy=Math.abs(ball.vy);}
  if(ball.vy>0&&y<=barY-R&&ball.y>=barY-R&&Math.abs(ball.x-s.player)<barHalf+R){
    ball.y=barY-R;ball.vy=-Math.min(247,Math.abs(ball.vy)+4);
    ball.vx=clamp((ball.x-s.player)/barHalf,-1,1)*165;
  }
  const i=s.bricks.findIndex(b=>ball.x+R>b.x&&ball.x-R<b.x+bricksWidth&&ball.y+R>b.y&&ball.y-R<b.y+bricksHeight);
  if(i>=0){
    const [b]=s.bricks.splice(i,1);
    s.score++;
    if(x+R<=b.x||x-R>=b.x+bricksWidth){ball.x=x;ball.vx*=-1;}
    else {ball.y=y;ball.vy*=-1;}
    if(!s.bricks.length)s.result="won";
  }
  if(!s.result&&ball.y>H+R){
    s.lives--;
    if(!s.lives)s.result="lost";
    else {s.ball=brickBall(s.player);s.serve=.65;}
  }
}
