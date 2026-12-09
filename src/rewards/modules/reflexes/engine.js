export const fieldWidth=300;
export const fieldHeight=220;
export const towerGoal=12;
export const catchTime=30;
export const moleTime=20;
export const initialStack=()=>({layers:[{x:100,width:100}],moving:{x:0,width:100},direction:1,result:""});
export function moveStack(s,dt){
  if(s.result)return;
  const edge=fieldWidth-s.moving.width;
  s.moving.x+=s.direction*(95+(s.layers.length-1)*11)*dt;
  if(s.moving.x>=edge){s.moving.x=edge;s.direction=-1;}
  if(s.moving.x<=0){s.moving.x=0;s.direction=1;}
}
export function placeLayer(s){
  if(s.result)return;
  const previous=s.layers.at(-1),moving=s.moving;
  const x=Math.max(previous.x,moving.x);
  const width=Math.min(previous.x+previous.width,moving.x+moving.width)-x;
  if(width<3){s.result="lost";return;}
  s.layers.push({x,width});
  if(s.layers.length-1===towerGoal){s.result="won";return;}
  const fromLeft=s.layers.length%2===1;
  s.moving={x:fromLeft?0:fieldWidth-width,width};
  s.direction=fromLeft?1:-1;
}

export const initialCatch=()=>({time:0,lane:2,items:[{lane:2,y:0}],spawn:.9,caught:0,missed:0,result:""});
export function moveBasket(s,direction){s.lane=Math.max(0,Math.min(4,s.lane+direction));}
export function moveCatch(s,dt,random=Math.random){
  if(s.result)return;
  s.time+=dt;
  s.spawn-=dt;
  if(s.spawn<=0){
    s.items.push({lane:Math.floor(random()*5),y:0});
    s.spawn+=Math.max(.63,1.05-s.time*.015);
  }
  for(const item of s.items){
    item.y+=(104+s.time*1.7)*dt;
    if(item.y>=fieldHeight-22){
      if(item.lane===s.lane)s.caught++;
      else s.missed++;
    }
  }
  s.items=s.items.filter(i=>i.y<fieldHeight-22);
  if(s.missed>=3)s.result="lost";
  else if(s.time>=catchTime)s.result="won";
}

export const initialMoles=(random=Math.random)=>({time:0,target:Math.floor(random()*9),remaining:1,hits:0,result:""});
export function moveMoles(s,dt,random=Math.random){
  if(s.result)return;
  s.time+=dt;s.remaining-=dt;
  if(s.time>=moleTime){s.result="won";s.target=-1;return;}
  if(s.remaining>0)return;
  const next=Math.floor(random()*8);
  s.target=next>=s.target?next+1:next;
  s.remaining+=Math.max(.51,.96-s.hits*.021);
}
export function catchMole(s,index){
  if(s.result || s.remaining<=0 || index!==s.target)return false;
  s.hits++;
  // Keep the previous index as the exclusion for the next appearance.
  s.remaining=0;
  return true;
}
