import { tr } from "../../../i18n.js";

const signs = ["●","▲","■","◆"];
export function mountSimon(root) {
  root.className="reward-surprise";
  root.innerHTML=`<p>${tr("rewards.simon.intro")}</p>
    <div class="reward-simon" role="group" aria-label="${tr("rewards.simon.title")}">
      ${signs.map((sign,i)=>`<button type="button" class="simon-pad" data-simon-pad="${i}" aria-label="${tr("rewards.simon.pad"+i)}" aria-disabled="true"><span aria-hidden="true">${sign}</span></button>`).join("")}
    </div>
    <p class="reward-surprise-status" role="status"></p>
    <button class="button button-outline" type="button" data-simon-start>${tr("rewards.simon.start")}</button>`;
  const events=new AbortController(), options={signal:events.signal};
  const pads=[...root.querySelectorAll("[data-simon-pad]")];
  const status=root.querySelector("[role=status]"), start=root.querySelector("[data-simon-start]");
  const say = (key,...args) => {status.textContent=tr("rewards.simon."+key,...args);};
  let timer, sequence=[], cursor=0;
  function setPhase(next) {
    for(const pad of pads)pad.setAttribute("aria-disabled",String(next!=="input"));
    start.textContent=tr(next==="idle"?"rewards.simon.start":"rewards.simon.restart");
  }
  function flash(index) { pads.forEach((pad,i)=>pad.classList.toggle("is-lit",index===i)); }
  function showStep(index) {
    if(index>=sequence.length) {
      setPhase("input");
      say("yourTurn",sequence.length);
      return;
    }
    const pad=sequence[index];
    flash(pad);
    say("cue",index+1,sequence.length,tr("rewards.simon.pad"+pad));
    timer=setTimeout(()=>{flash(-1);timer=setTimeout(()=>showStep(index+1),240);},700);
  }
  function round() {
    cursor=0;
    setPhase("watch");
    sequence.push(Math.floor(Math.random()*pads.length));
    say("watch",sequence.length);
    timer=setTimeout(()=>showStep(0),560);
  }
  start.addEventListener("click",()=>{clearTimeout(timer);flash(-1);sequence=[];round();},options);
  pads.forEach((pad,i)=>pad.addEventListener("click",()=>{
    if(pad.getAttribute("aria-disabled")==="true")return;
    if(sequence[cursor]!==i) {
      say("lost",sequence.length-1);
      setPhase("end");
      return;
    }
    cursor++;
    if(cursor===sequence.length) {
      setPhase("watch");
      say("wellDone",sequence.length);
      timer=setTimeout(round,850);
    } else say("position",cursor,sequence.length);
  },options));
  say("ready");
  return ()=>{clearTimeout(timer);events.abort();};
}

const size=5;
const starts=[[6,7,17,18],[2,5,12,16,24],[0,4,8,11,17,22]];

export function flipLights(board,index) {
  const x=index%size, y=Math.floor(index/size);
  for(const [dx,dy] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]) {
    const col=x+dx,row=y+dy;
    if(col>=0&&col<size&&row>=0&&row<size)board[row*size+col]=!board[row*size+col];
  }
}

export function lightsPuzzle(index) {
  const board=Array(size*size).fill(false);
  for(const tile of starts[index])flipLights(board,tile);
  return board;
}

export function mountLights(root) {
  root.className="reward-surprise";
  root.innerHTML=`<p>${tr("rewards.lights.intro")}</p>
    <div class="reward-lights" role="group" aria-label="${tr("rewards.lights.title")}">
      ${Array.from({length:size*size},(_,i)=>`<button type="button" class="lights-tile" data-lights-tile="${i}"><span aria-hidden="true"></span></button>`).join("")}
    </div>
    <p class="reward-surprise-status" role="status"></p>
    <div class="reward-play-actions">
      <button class="button button-outline" type="button" data-lights-reset>${tr("rewards.lights.reset")}</button>
      <button class="button button-outline" type="button" data-lights-next>${tr("rewards.lights.next")}</button>
    </div>`;
  const events=new AbortController(), options={signal:events.signal};
  const tiles=[...root.querySelectorAll("[data-lights-tile]")];
  const status=root.querySelector("[role=status]");
  let puzzle=0, board=lightsPuzzle(puzzle), moves=0;
  function draw() {
    const remaining=board.filter(Boolean).length;
    tiles.forEach((tile,i)=>{
      tile.setAttribute("aria-pressed",String(board[i]));
      tile.setAttribute("aria-disabled",String(!remaining));
      tile.setAttribute("aria-label",tr("rewards.lights.tile",Math.floor(i/size)+1,i%size+1));
      tile.firstElementChild.textContent=board[i]?"✦":"·";
    });
    status.textContent=remaining ? tr("rewards.lights.moves",moves,remaining) : tr("rewards.lights.done",moves);
  }
  tiles.forEach((tile,i)=>{
    tile.addEventListener("click",()=>{
      if(tile.getAttribute("aria-disabled")==="true")return;
      flipLights(board,i);moves++;draw();
    },options);
    tile.addEventListener("keydown",event=>{
      const delta={ArrowUp:-size,ArrowDown:size,ArrowLeft:-1,ArrowRight:1}[event.key];
      if(!delta)return;
      event.preventDefault();
      tiles[i+delta]?.focus();
    },options);
  });
  const reset=()=>{board=lightsPuzzle(puzzle);moves=0;draw();};
  root.querySelector("[data-lights-reset]").addEventListener("click",reset,options);
  root.querySelector("[data-lights-next]").addEventListener("click",()=>{puzzle=(puzzle+1)%starts.length;reset();},options);
  draw();
  return ()=>events.abort();
}
