export function pairedDeck(symbols,random=Math.random){
  const cards=[...symbols,...symbols];
  for(let i=cards.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [cards[i],cards[j]]=[cards[j],cards[i]];
  }
  return cards;
}

const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
export function winningLine(cells){
  return lines.find(([a,b,c])=>cells[a]&&cells[a]===cells[b]&&cells[a]===cells[c])||null;
}
export function computerMove(cells,random=Math.random){
  const empty=cells.flatMap((cell,i)=>cell?[]:[i]);
  for(const sign of ["O","X"]){
    for(const i of empty){
      const copy=cells.slice();copy[i]=sign;
      if(winningLine(copy))return i;
    }
  }
  if(!cells[4])return 4;
  const corners=empty.filter(i=>i%2===0);
  const choices=corners.length?corners:empty;
  return choices[Math.floor(random()*choices.length)]??-1;
}

export const warehouseMaps=[
  ["#######","#     #","# @$. #","#     #","#######"],
  ["#######","#   . #","# $   #","#   @ #","#     #","#######"],
  ["########","# .   .#","# $  $ #","#  #   #","#   @  #","########"]
];
export const warehouseDirections={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
export function newWarehouse(map){
  const width=map[0].length,height=map.length,walls=new Set(),goals=new Set(),boxes=new Set();
  let player;
  map.forEach((row,y)=>[...row].forEach((tile,x)=>{
    const i=y*width+x;
    if(tile==="#")walls.add(i);
    if(tile==="."||tile==="*")goals.add(i);
    if(tile==="$"||tile==="*")boxes.add(i);
    if(tile==="@")player=i;
  }));
  return {width,height,walls,goals,boxes,player,moves:0,history:[]};
}
export function allBoxesPlaced(s){
  return s.goals.size>0 && s.boxes.size===s.goals.size && [...s.goals].every(i=>s.boxes.has(i));
}
export function warehouseMove(s,[dx,dy]){
  if(allBoxesPlaced(s))return false;
  function neighbor(i){
    const x=i%s.width+dx,y=Math.floor(i/s.width)+dy;
    if(x<0||x>=s.width||y<0||y>=s.height)return -1;
    return y*s.width+x;
  }
  const next=neighbor(s.player);
  if(next<0||s.walls.has(next))return false;
  let pushed=-1;
  if(s.boxes.has(next)){
    pushed=neighbor(next);
    if(pushed<0||s.walls.has(pushed)||s.boxes.has(pushed))return false;
    s.boxes.delete(next);s.boxes.add(pushed);
  }
  s.history.push({previous:s.player,next,pushed});
  s.player=next;s.moves++;
  return true;
}
export function undoWarehouseMove(s){
  const move=s.history.pop();
  if(!move)return false;
  if(move.pushed>=0){s.boxes.delete(move.pushed);s.boxes.add(move.next);}
  s.player=move.previous;s.moves--;
  return true;
}
