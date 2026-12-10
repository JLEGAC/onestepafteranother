import { attrText,tr } from "../../../i18n.js";
import {
  pairedDeck, winningLine, computerMove, warehouseMaps, warehouseDirections,
  newWarehouse, allBoxesPlaced, warehouseMove, undoWarehouseMove
} from "./engine.js";

const glyphs=["🍃","🌙","💧","🌸","🍄","🪨"];
const arrows={ArrowUp:"↑",ArrowDown:"↓",ArrowLeft:"←",ArrowRight:"→"};
const gameText=(id,key,...args)=>tr("rewards."+id+"."+key,...args);
const arrowButton=(key)=>`<button class="button button-outline" data-warehouse-direction="${key}" aria-label="${attrText("rewards.arcade."+key)}" type="button">${arrows[key]}</button>`;
const action=(id,key,attribute)=>`<button class="button button-outline" type="button" ${attribute}>${gameText(id,key)}</button>`;

function connectGridKeys(grid,buttons,columns,options){
  grid.addEventListener("keydown",event=>{
    if(!Object.hasOwn(warehouseDirections,event.key))return;
    const i=buttons.indexOf(event.target);
    if(i<0)return;
    const [dx,dy]=warehouseDirections[event.key];
    const x=i%columns+dx,y=Math.floor(i/columns)+dy;
    event.preventDefault();
    if(x>=0&&x<columns&&y>=0)buttons[y*columns+x]?.focus();
  },options);
}

export function mountPairs(root){
  const t=(key,...args)=>gameText("pairs",key,...args);
  root.className="reward-surprise";
  root.innerHTML=`<p>${t("intro")}</p>
    <div class="reflection-grid reflection-pairs" role="group" aria-label="${attrText("rewards.pairs.title")}">
    ${Array.from({length:12},(_,i)=>`<button type="button" data-pair-card="${i}"></button>`).join("")}</div>
    <p role="status" data-reflection-status></p>
    ${action("pairs","restart","data-pairs-reset")}`;
  const events=new AbortController(), options={signal:events.signal};
  const cards=[...root.querySelectorAll("[data-pair-card]")];
  const status=root.querySelector("[role=status]");
  connectGridKeys(root.querySelector("[role=group]"),cards,4,options);
  let deck,open,matched,moves,timer;
  function draw(){
    const total=deck.length/2, score=matched.size/2;
    cards.forEach((card,i)=>{
      const picked=open.includes(i),found=matched.has(i),show=picked||found;
      card.textContent=show?glyphs[deck[i]]:"?";
      card.dataset.face=found?"matched":picked?"open":"closed";
      card.setAttribute("aria-label",t(show?(found?"matched":"up"):"down",i+1,t("symbol"+deck[i])));
      card.setAttribute("aria-disabled",String(found||picked||open.length===2));
    });
    status.textContent=score===total?t("won",moves):t("score",score,total,moves);
  }
  function reset(){
    clearTimeout(timer);
    deck=pairedDeck(glyphs.map((_,i)=>i));open=[];matched=new Set();moves=0;draw();
  }
  cards.forEach((card,i)=>card.addEventListener("click",()=>{
    if(card.getAttribute("aria-disabled")==="true")return;
    open.push(i);
    if(open.length===2){
      moves++;
      const [a,b]=open;
      if(deck[a]===deck[b]){matched.add(a);matched.add(b);open=[];}
      else timer=setTimeout(()=>{open=[];draw();},850);
    }
    draw();
  },options));
  root.querySelector("[data-pairs-reset]").addEventListener("click",reset,options);
  reset();
  return ()=>{clearTimeout(timer);events.abort();};
}

export function mountMorpion(root){
  const t=(key,...args)=>gameText("morpion",key,...args);
  root.className="reward-surprise";
  root.innerHTML=`<p>${t("intro")}</p>
    <div class="reflection-grid reflection-morpion" role="group" aria-label="${attrText("rewards.morpion.title")}">
    ${Array.from({length:9},(_,i)=>`<button type="button" data-morpion-cell="${i}"></button>`).join("")}</div>
    <p role="status" data-reflection-status></p>
    ${action("morpion","restart","data-morpion-reset")}`;
  const events=new AbortController(), options={signal:events.signal};
  const buttons=[...root.querySelectorAll("[data-morpion-cell]")];
  const status=root.querySelector("[role=status]");
  connectGridKeys(root.querySelector("[role=group]"),buttons,3,options);
  let board,timer,pending;
  function draw(){
    const line=winningLine(board);
    buttons.forEach((cell,i)=>{
      cell.textContent=board[i]||"·";
      cell.dataset.mark=board[i]||"";
      cell.classList.toggle("winning",Boolean(line?.includes(i)));
      cell.setAttribute("aria-label",t("cell",i+1,board[i]||t("empty")));
      cell.setAttribute("aria-disabled",String(Boolean(line||pending||board[i])));
    });
    status.textContent=t(line?(board[line[0]]==="X"?"won":"lost"):board.every(Boolean)?"draw":pending?"cpu":"turn");
  }
  function reset(){clearTimeout(timer);board=Array(9).fill("");pending=false;draw();}
  buttons.forEach((button,i)=>button.addEventListener("click",()=>{
    if(button.getAttribute("aria-disabled")==="true")return;
    board[i]="X";
    if(!winningLine(board)&&board.some(x=>!x)){
      pending=true;
      timer=setTimeout(()=>{board[computerMove(board)]="O";pending=false;draw();},330);
    }
    draw();
  },options));
  root.querySelector("[data-morpion-reset]").addEventListener("click",reset,options);
  reset();
  return ()=>{clearTimeout(timer);events.abort();};
}

export function mountWarehouse(root){
  const t=(key,...args)=>gameText("sokoban",key,...args);
  root.className="reward-surprise";
  root.innerHTML=`<p>${t("intro")}</p>
    <div class="warehouse-board" data-warehouse-board tabindex="0" role="img"></div>
    <div class="arcade-direction" role="group" aria-label="${attrText("rewards.arcade.controls")}">${Object.keys(arrows).map(arrowButton).join("")}</div>
    <p role="status" data-reflection-status></p>
    <div class="reward-play-actions">
      ${action("sokoban","undo","data-warehouse-undo")}
      ${action("sokoban","restart","data-warehouse-reset")}
      ${action("sokoban","next","data-warehouse-next")}
    </div>`;
  const events=new AbortController(), options={signal:events.signal};
  const board=root.querySelector("[data-warehouse-board]");
  const undo=root.querySelector("[data-warehouse-undo]"),next=root.querySelector("[data-warehouse-next]");
  const status=root.querySelector("[role=status]");
  let level=0,s;
  function draw(){
    const won=allBoxesPlaced(s), placed=[...s.boxes].filter(i=>s.goals.has(i)).length;
    board.style.setProperty("--warehouse-columns",s.width);
    board.dataset.player=String(s.player);
    board.setAttribute("aria-label",t("position",Math.floor(s.player/s.width)+1,s.player%s.width+1));
    board.innerHTML=Array.from({length:s.width*s.height},(_,i)=>{
      const kind=s.walls.has(i)?"wall":s.player===i?"player":s.boxes.has(i)?(s.goals.has(i)?"placed":"box"):s.goals.has(i)?"goal":"floor";
      return `<span aria-hidden="true" class="warehouse-${kind}">${{player:"●",goal:"◌",placed:"✓",box:"■"}[kind]||""}</span>`;
    }).join("");
    status.textContent=won?t("won",s.moves):t("score",level+1,warehouseMaps.length,s.moves,placed,s.goals.size);
    undo.disabled=!s.history.length;
  }
  function reset(){s=newWarehouse(warehouseMaps[level]);draw();}
  function press(key){if(warehouseMove(s,warehouseDirections[key]))draw();}
  board.addEventListener("keydown",event=>{
    if(!Object.hasOwn(warehouseDirections,event.key))return;
    event.preventDefault();press(event.key);
  },options);
  let swipeStart=null;
  board.addEventListener("pointerdown",event=>{swipeStart={x:event.clientX,y:event.clientY};board.setPointerCapture?.(event.pointerId);},options);
  board.addEventListener("pointerup",event=>{
    if(!swipeStart)return;
    const dx=event.clientX-swipeStart.x,dy=event.clientY-swipeStart.y;swipeStart=null;
    if(Math.hypot(dx,dy)<20)return;
    press(Math.abs(dx)>Math.abs(dy)?(dx>0?"ArrowRight":"ArrowLeft"):(dy>0?"ArrowDown":"ArrowUp"));
  },options);
  board.addEventListener("pointercancel",()=>{swipeStart=null;},options);
  root.querySelectorAll("[data-warehouse-direction]").forEach(b=>b.addEventListener("click",()=>press(b.dataset.warehouseDirection),options));
  undo.addEventListener("click",()=>{undoWarehouseMove(s);draw();if(undo.disabled)board.focus({preventScroll:true});},options);
  root.querySelector("[data-warehouse-reset]").addEventListener("click",reset,options);
  next.addEventListener("click",()=>{level=(level+1)%warehouseMaps.length;reset();},options);
  reset();
  return ()=>events.abort();
}
