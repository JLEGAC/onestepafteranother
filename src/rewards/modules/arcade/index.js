import { tr } from "../../../i18n.js";
import {
  directions,cells,W,H,R,bricksWidth,bricksHeight,
  newSnake,turnSnake,stepSnake,newPong,stepPong,newBreakout,stepBreakout
} from "./engine.js";

const colors=["#aedacc","#a9c5ff","#ffe0a2","#f2beda"];
const arrow={ArrowUp:"↑",ArrowDown:"↓",ArrowLeft:"←",ArrowRight:"→"};
const rect=(ctx,color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
function dot(ctx,x,y,r,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}
const games={
  snake:{
    create:newSnake, keys:Object.keys(directions),height:W, gesture:"swipe",
    update(s,dt){
      s.round+=dt;
      const interval=Math.max(.083,.175-s.score*.005);
      if(s.round<interval)return;
      s.round-=interval;stepSnake(s);
    },
    draw(ctx,s){
      const size=W/cells;
      for(let i=1;i<cells;i++){
        rect(ctx,"#254449",i*size,0,1,W);
        rect(ctx,"#254449",0,i*size,W,1);
      }
      dot(ctx,(s.food[0]+.5)*size,(s.food[1]+.5)*size,size*.3,colors[2]);
      s.body.forEach(([x,y],i)=>rect(ctx,i?"#8bcbab":"#dcf6cf",x*size+3,y*size+3,size-6,size-6));
    },
    score:s=>[s.score]
  },
  pong:{
    create:newPong,keys:["ArrowUp","ArrowDown"],height:H,gesture:"y",
    update:stepPong,
    draw(ctx,s){
      for(let y=7;y<H;y+=16)rect(ctx,"#436267",W/2-1,y,2,7);
      rect(ctx,colors[0],14,s.player-23,10,46);
      rect(ctx,colors[3],W-24,s.opponent-23,10,46);
      dot(ctx,s.ball.x,s.ball.y,R,"#fff4d4");
    },
    score:s=>[s.you,s.cpu]
  },
  breakout:{
    create:newBreakout,keys:["ArrowLeft","ArrowRight"],height:H,gesture:"x",
    update:stepBreakout,
    draw(ctx,s){
      for(const b of s.bricks)rect(ctx,colors[b.row],b.x,b.y,bricksWidth,bricksHeight);
      rect(ctx,colors[0],s.player-30,H-22,60,8);
      dot(ctx,s.ball.x,s.ball.y,R,"#fff4d4");
    },
    score:s=>[s.score,s.lives]
  }
};

function mountArcade(root,id){
  const game=games[id], text=(key,...args)=>tr("rewards.arcade."+key,...args);
  const label=(key,...args)=>tr("rewards."+id+"."+key,...args);
  root.className="reward-surprise";
  root.innerHTML=`<p>${label("intro")}</p>
    <p class="arcade-score" data-arcade-score></p>
    <canvas class="arcade-board" data-arcade-board tabindex="0" role="img" width="${W*2}" height="${game.height*2}" aria-label="${label("title")}"></canvas>
    <div class="arcade-direction" role="group" aria-label="${text("controls")}">
      ${game.keys.map(k=>`<button class="button button-outline" type="button" data-arcade-arrow="${k}" aria-label="${text(k)}">${arrow[k]}</button>`).join("")}
    </div>
    <p class="reward-surprise-status" role="status" data-arcade-status></p>
    <button class="button button-outline" type="button" data-arcade-action></button>`;
  const board=root.querySelector("canvas"),action=root.querySelector("[data-arcade-action]");
  const status=root.querySelector("[data-arcade-status]"),score=root.querySelector("[data-arcade-score]");
  const ctx=board.getContext("2d");
  if(!ctx){status.textContent=text("unavailable");action.disabled=true;return;}
  ctx.scale(2,2);
  const events=new AbortController(), options={signal:events.signal};
  const held=new Set();
  let s=game.create(),phase="ready",last=null,frame=0,target=null,gesture=null,shownScore="";
  function draw(){
    rect(ctx,"#162f35",0,0,W,game.height);
    game.draw(ctx,s);
    const value=label("score",...game.score(s));
    if(shownScore!==value){score.textContent=value;shownScore=value;}
  }
  function display(next){
    phase=next;board.dataset.phase=next;
    action.textContent=text(next==="running"?"pause":next==="ready"?"start":next==="paused"?"resume":"retry");
    status.textContent=next==="running"?"":text(next);
    draw();
  }
  function stop(){
    cancelAnimationFrame(frame);frame=0;last=null;held.clear();gesture=null;target=null;
  }
  function tick(now){
    if(phase!=="running")return;
    if(last!==null){
      const axis=Number(held.has(game.keys[1]))-Number(held.has(game.keys[0]));
      let dt=Math.min(.05,(now-last)/1000);
      // Small substeps prevent the ball from passing through a paddle at low frame rates.
      while(dt>0&&!s.result){const used=Math.min(dt,1/120);game.update(s,used,axis,target);dt-=used;}
    }
    last=now;
    if(s.result){stop();display(s.result);return;}
    draw();frame=requestAnimationFrame(tick);
  }
  function resume(focus=false){
    if(phase==="running")return;
    if(phase!=="paused")s=game.create();
    display("running");frame=requestAnimationFrame(tick);
    if(focus)board.focus({preventScroll:true});
  }
  function pause(){if(phase==="running"){stop();display("paused");}}
  action.addEventListener("click",()=>phase==="running"?pause():resume(true),options);
  function steer(key,nudge=false){
    if(phase!=="running")return;
    if(id==="snake")turnSnake(s,directions[key]);
    else {
      target=null;
      if(nudge)s.player+=key===game.keys[1]?15:-15;
      held.add(key);
    }
  }
  root.addEventListener("keydown",event=>{
    if(game.keys.includes(event.key)){
      event.preventDefault();steer(event.key);
    }else if(event.target===board&&(event.key===" "||event.key==="Enter")){
      event.preventDefault();
      if(!event.repeat){if(phase==="running")pause();else resume();}
    }
  },options);
  window.addEventListener("keyup",event=>held.delete(event.key),options);
  root.addEventListener("focusout",event=>{if(!root.contains(event.relatedTarget))held.clear();},options);
  window.addEventListener("blur",()=>held.clear(),options);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();},options);
  for(const button of root.querySelectorAll("[data-arcade-arrow]")){
    const key=button.dataset.arcadeArrow;
    button.addEventListener("pointerdown",event=>{
      button.setPointerCapture?.(event.pointerId);steer(key,true);
    },options);
    for(const type of ["pointerup","pointercancel","lostpointercapture"])button.addEventListener(type,()=>held.delete(key),options);
    button.addEventListener("click",event=>{if(!event.detail){steer(key,true);held.delete(key);}},options);
  }
  function pointer(event){
    if(phase!=="running")return;
    const rect=board.getBoundingClientRect();
    if(game.gesture==="y")target=(event.clientY-rect.top)*H/rect.height;
    if(game.gesture==="x")target=(event.clientX-rect.left)*W/rect.width;
    if(game.gesture==="swipe"&&gesture){
      const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
      if(Math.max(Math.abs(dx),Math.abs(dy))>=14){
        steer(Math.abs(dx)>Math.abs(dy)?(dx>0?"ArrowRight":"ArrowLeft"):(dy>0?"ArrowDown":"ArrowUp"));
        gesture={x:event.clientX,y:event.clientY};
      }
    }
  }
  board.addEventListener("pointerdown",event=>{
    board.setPointerCapture?.(event.pointerId);
    gesture={x:event.clientX,y:event.clientY};
    pointer(event);
  },options);
  board.addEventListener("pointermove",pointer,options);
  for(const type of ["pointerup","pointercancel","lostpointercapture"])board.addEventListener(type,()=>{gesture=null;},options);
  display("ready");
  return ()=>{stop();events.abort();};
}
export const mountSnake=root=>mountArcade(root,"snake");
export const mountPong=root=>mountArcade(root,"pong");
export const mountBreakout=root=>mountArcade(root,"breakout");
