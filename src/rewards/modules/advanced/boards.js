const maze=[
  "#############","#.....#.....#","#.###.#.###.#","#...........#","#.##.###.##.#",
  "#...........#","#.##.#.#.##.#","#....#.#....#","###.........#","#...........#","#############"
];
export const directions={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
export const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
export const MW=maze[0].length,MH=maze.length;
const legal=(x,y)=>maze[y]?.[x]===".";
export const walls=maze.flatMap((row,y)=>[...row].flatMap((c,x)=>c==="#"?[[x,y]]:[]));
const openMaze=maze.flatMap((row,y)=>[...row].flatMap((c,x)=>c==="."?[y*MW+x]:[]));
export function mazeStart(){
  return {x:1,y:1,dir:null,want:null,food:new Set(openMaze.filter(i=>i!==MW+1)),enemies:[{x:11,y:9},{x:11,y:1}],clock:0,turn:0,score:0,result:""};
}
export function mazeKey(s,key){if(directions[key])s.want=directions[key];}
function chase(enemy,s,reverse){
  const q=[[enemy.x,enemy.y,null]],seen=new Set([enemy.y*MW+enemy.x]);
  const dirs=Object.values(directions);
  if(reverse)dirs.reverse();
  for(let i=0;i<q.length;i++){
    const [x,y,first]=q[i];
    if(x===s.x&&y===s.y&&first){[enemy.x,enemy.y]=first;return;}
    for(const [dx,dy] of dirs){
      const a=x+dx,b=y+dy,id=b*MW+a;
      if(legal(a,b)&&!seen.has(id)){seen.add(id);q.push([a,b,first||[a,b]]);}
    }
  }
}
export function mazeTick(s,dt){
  if(!s.want&&!s.dir)return;
  s.clock+=dt;if(s.clock<.15)return;s.clock-=.15;
  if(s.want&&legal(s.x+s.want[0],s.y+s.want[1]))s.dir=s.want;
  if(s.dir&&legal(s.x+s.dir[0],s.y+s.dir[1])){s.x+=s.dir[0];s.y+=s.dir[1];}
  if(s.food.delete(s.y*MW+s.x))s.score++;
  if(!s.enemies.some(e=>e.x===s.x&&e.y===s.y)&&++s.turn%2===0)s.enemies.forEach((e,i)=>chase(e,s,i===1));
  if(s.enemies.some(e=>e.x===s.x&&e.y===s.y))s.result="lost";
  else if(!s.food.size)s.result="won";
}

export const TW=10,TH=18;
const shapes=[[[0,1],[1,1],[2,1],[3,1]],[[0,0],[1,0],[0,1],[1,1]],[[0,1],[1,1],[2,1],[1,0]],
 [[0,0],[0,1],[1,1],[2,1]],[[2,0],[0,1],[1,1],[2,1]],[[1,0],[2,0],[0,1],[1,1]],[[0,0],[1,0],[1,1],[2,1]]];
export const pieceCells=(p)=>p.shape.map(([x,y])=>[x+p.x,y+p.y]);
const fits=(s,p)=>pieceCells(p).every(([x,y])=>x>=0&&x<TW&&y<TH&&(y<0||!s.grid[y][x]));
function spawn(s,random){
  if(!s.bag.length){
    s.bag=shapes.map((_,i)=>i);
    for(let i=s.bag.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[s.bag[i],s.bag[j]]=[s.bag[j],s.bag[i]];}
  }
  const i=s.bag.pop();s.piece={shape:shapes[i],x:3,y:0,id:i+1};
  if(!fits(s,s.piece))s.result="lost";
}
export function blocksStart(random=Math.random){
  const s={grid:Array.from({length:TH},()=>Array(TW).fill(0)),piece:null,bag:[],score:0,clock:0,result:""};
  spawn(s,random);return s;
}
export function clearLines(s){
  const kept=s.grid.filter(row=>row.some(cell=>!cell));
  const cleared=TH-kept.length;
  s.grid=[...Array.from({length:cleared},()=>Array(TW).fill(0)),...kept];s.score+=cleared;
  return cleared;
}
function fall(s,random){
  const p={...s.piece,y:s.piece.y+1};
  if(fits(s,p)){s.piece=p;return true;}
  for(const [x,y] of pieceCells(s.piece)){if(y<0){s.result="lost";return false;}s.grid[y][x]=s.piece.id;}
  clearLines(s);spawn(s,random);return false;
}
export function blocksKey(s,key,random=Math.random){
  if(s.result)return;
  if(key==="down"){fall(s,random);return;}
  if(key==="fire"){while(fall(s,random)){}s.clock=0;return;}
  if(key==="up"){
    if(s.piece.id===2)return;
    const h=Math.max(...s.piece.shape.map(([,y])=>y));
    const shape=s.piece.shape.map(([x,y])=>[h-y,x]);
    for(const offset of [0,-1,1,-2,2]){
      const p={...s.piece,shape,x:s.piece.x+offset};
      if(fits(s,p)){s.piece=p;break;}
    }
    return;
  }
  if(key==="left"||key==="right"){
    const p={...s.piece,x:s.piece.x+(key==="left"?-1:1)};
    if(fits(s,p))s.piece=p;
  }
}
export function blocksTick(s,dt){
  s.clock+=dt;const delay=Math.max(.16,.68-s.score*.025);
  if(s.clock>=delay){s.clock-=delay;fall(s,Math.random);}
}

export const RW=10,RH=9;
export function roadStart(){
  return {x:4,y:8,score:0,result:"",cars:Array.from({length:6},(_,i)=>[0,1,2].map(j=>({lane:i+1,
    x:(j*3.8+i*1.5)%11,width:1.32,speed:(i%2===0?1:-1)*(1.36+i*.24)}))).flat()};
}
export function roadKey(s,key){
  const d=directions[key];if(!d||s.result)return;
  s.x=clamp(s.x+d[0],0,RW-1);s.y=clamp(s.y+d[1],0,RH-1);
  if(s.y===0){s.score++;s.x=4;s.y=8;}
}
export function roadTick(s,dt){
  for(const c of s.cars){
    c.x+=dt*c.speed*(1+Math.min(s.score,.9*10)*.055);
    if(c.x>RW)c.x=-c.width;
    if(c.x<-c.width)c.x=RW;
    if(s.y===c.lane&&s.x+.78>c.x&&s.x+.22<c.x+c.width)s.result="lost";
  }
}
