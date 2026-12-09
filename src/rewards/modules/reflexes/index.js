import { attrText,tr } from "../../../i18n.js";
import {
  fieldWidth,fieldHeight,towerGoal,catchTime,moleTime,
  initialStack,moveStack,placeLayer,
  initialCatch,moveBasket,moveCatch,initialMoles,moveMoles,catchMole
} from "./engine.js";

const tt=(id,key,...args)=>tr("rewards."+id+"."+key,...args);
const button=(id,key,attribute)=>`<button class="button button-outline" type="button" ${attribute}>${tt(id,key)}</button>`;

export function mountReaction(root){
  const t=(key,...args)=>tt("reaction",key,...args);
  root.className="reward-surprise";
  root.innerHTML=`<p>${t("intro")}</p>
    <button class="reaction-pad" data-reaction-pad type="button"></button>
    <p role="status" data-reflex-status></p>
    <p data-reaction-best></p>`;
  const events=new AbortController(), options={signal:events.signal};
  const pad=root.querySelector("[data-reaction-pad]"),status=root.querySelector("[role=status]"),record=root.querySelector("[data-reaction-best]");
  let phase,timer,signalAt=0,best=Infinity;
  function show(next,value){
    phase=next;pad.dataset.phase=next;
    pad.textContent=t(next==="waiting"?"waitButton":next==="signal"?"tapButton":next==="ready"?"start":"retry");
    status.textContent=next==="signal"?"":t(next,value);
    record.textContent=Number.isFinite(best)?t("best",best):"";
    record.hidden=!Number.isFinite(best);
  }
  pad.addEventListener("click",()=>{
    if(phase==="waiting"){clearTimeout(timer);show("early");return;}
    if(phase==="signal"){
      const ms=Math.round(performance.now()-signalAt);
      best=Math.min(best,ms);show("result",ms);return;
    }
    show("waiting");
    timer=setTimeout(()=>{show("signal");signalAt=performance.now();},1100+Math.random()*1800);
  },options);
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden&&(phase==="waiting"||phase==="signal")){clearTimeout(timer);show("ready");}
  },options);
  show("ready");
  return ()=>{clearTimeout(timer);events.abort();};
}

const palette=["#a6dac2","#ffe09b","#aec7f7","#e8bada"];
const rect=(ctx,color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
const dot=(ctx,color,x,y,r)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();};
const canvasMarkup=(id)=>`<canvas class="arcade-board" data-reflex-board tabindex="0" role="img" width="${fieldWidth*2}" height="${fieldHeight*2}" aria-label="${attrText("rewards."+id+".title")}"></canvas>`;
function drawStack(ctx,s){
  rect(ctx,"#162f35",0,0,fieldWidth,fieldHeight);
  const bottom=fieldHeight-7, h=15;
  s.layers.forEach(({x,width},i)=>rect(ctx,palette[i%4],x,bottom-(i+1)*h,width,h-2));
  if(!s.result)rect(ctx,palette[s.layers.length%4],s.moving.x,bottom-(s.layers.length+1)*h,s.moving.width,h-2);
}
function drawCatch(ctx,s){
  rect(ctx,"#162f35",0,0,fieldWidth,fieldHeight);
  for(let i=1;i<5;i++)rect(ctx,"#274951",i*60,0,1,fieldHeight);
  for(const item of s.items)dot(ctx,palette[item.lane%4],30+60*item.lane,item.y,8);
  rect(ctx,palette[0],s.lane*60+7,fieldHeight-19,46,12);
}

const games={
  stack:{
    create:initialStack, update:moveStack, score:s=>[s.layers.length-1,towerGoal],
    markup:()=>canvasMarkup("stack")+button("stack","place","data-place-layer"),
    bind(handle){
      const {root,options,command,play}=handle;
      root.querySelector("[data-place-layer]").addEventListener("click",()=>play(placeLayer),options);
      root.querySelector("canvas").addEventListener("pointerdown",()=>play(placeLayer),options);
      root.querySelector("canvas").addEventListener("keydown",event=>{
        if(event.key===" "||event.key==="Enter"){event.preventDefault();if(!event.repeat)command(placeLayer);}
      },options);
    },
    render(ctx){return s=>drawStack(ctx,s);}
  },
  catch:{
    create:initialCatch, update:moveCatch, score:s=>[s.caught,Math.min(s.missed,3),Math.max(0,Math.ceil(catchTime-s.time))],
    markup:()=>canvasMarkup("catch")+`<div class="arcade-direction">${button("arcade","ArrowLeft","data-catch-move=-1")}${button("arcade","ArrowRight","data-catch-move=1")}</div>`,
    bind({root,options,play}){
      const canvas=root.querySelector("canvas");
      root.addEventListener("keydown",event=>{
        if(event.key==="ArrowLeft"||event.key==="ArrowRight"){
          event.preventDefault();play(s=>moveBasket(s,event.key==="ArrowLeft"?-1:1));
        }
      },options);
      root.querySelectorAll("[data-catch-move]").forEach(b=>b.addEventListener("click",()=>play(s=>moveBasket(s,Number(b.dataset.catchMove))),options));
      function direct(event){
        const bounds=canvas.getBoundingClientRect();
        const lane=Math.max(0,Math.min(4,Math.floor((event.clientX-bounds.left)/bounds.width*5)));
        play(s=>{s.lane=lane;});
      }
      canvas.addEventListener("pointerdown",event=>{canvas.setPointerCapture?.(event.pointerId);direct(event);},options);
      canvas.addEventListener("pointermove",event=>{if(event.buttons)direct(event);},options);
    },
    render(ctx){return s=>drawCatch(ctx,s);}
  },
  moles:{
    create:initialMoles, update:moveMoles, score:s=>[s.hits,Math.max(0,Math.ceil(moleTime-s.time))],
    markup:()=>`<div class="reflection-grid reflection-morpion mole-grid" role="group" aria-label="${attrText("rewards.moles.title")}">${Array.from({length:9},(_,i)=>`<button type="button" data-mole="${i}"></button>`).join("")}</div>`,
    bind({root,options,play}){
      root.querySelectorAll("[data-mole]").forEach((b,i)=>b.addEventListener("click",()=>play(s=>catchMole(s,i)),options));
      root.addEventListener("keydown",event=>{
        if(!/^[1-9]$/.test(event.key)||event.repeat)return;
        event.preventDefault();play(s=>catchMole(s,Number(event.key)-1));
      },options);
    },
    render(_,root){
      const holes=[...root.querySelectorAll("[data-mole]")];
      let previous=null;
      return (s,phase)=>{
        const target=phase==="running"&&s.remaining>0?s.target:-1;
        if(target===previous)return;
        previous=target;
        holes.forEach((b,i)=>{
          const active=target===i;
          b.textContent=active?"🐹":String(i+1);
          b.dataset.active=String(active);
          b.setAttribute("aria-label",tt("moles",active?"target":"hole",i+1));
        });
      };
    }
  }
};

function mountReflex(root,id){
  const game=games[id], t=(key,...args)=>tt(id,key,...args), common=(key)=>tt("arcade",key);
  root.className="reward-surprise";
  root.innerHTML=`<p>${t("intro")}</p>${game.markup()}
    <p data-reflex-score></p><p role="status" data-reflex-status></p>
    ${button("arcade","start","data-reflex-action")}`;
  const board=root.querySelector("canvas"),ctx=board?.getContext("2d");
  const action=root.querySelector("[data-reflex-action]"),status=root.querySelector("[role=status]"),score=root.querySelector("[data-reflex-score]");
  if(board&&!ctx){status.textContent=common("unavailable");action.disabled=true;return;}
  ctx?.scale(2,2);
  const events=new AbortController(),options={signal:events.signal};
  const render=game.render(ctx,root);
  let s=game.create(),phase="ready",last=null,frame=0,lastScore="";
  function paint(){
    render(s,phase);
    const value=t("score",...game.score(s));
    if(lastScore!==value){lastScore=value;score.textContent=value;}
  }
  function display(next){
    phase=next;root.dataset.phase=next;
    action.textContent=common(next==="running"?"pause":next==="ready"?"start":next==="paused"?"resume":"retry");
    status.textContent=next==="running"?"":(t(next).startsWith("rewards.")?common(next):t(next));
    paint();
  }
  function stop(){cancelAnimationFrame(frame);frame=0;last=null;}
  function tick(now){
    if(phase!=="running")return;
    if(last!==null)game.update(s,Math.min(.045,(now-last)/1000));
    last=now;
    if(s.result){stop();display(s.result);return;}
    paint();frame=requestAnimationFrame(tick);
  }
  function start(focus=false){
    if(phase!=="paused")s=game.create();
    display("running");frame=requestAnimationFrame(tick);
    if(focus)board?.focus({preventScroll:true});
  }
  function pause(){if(phase==="running"){stop();display("paused");}}
  function play(fn){
    if(phase!=="running")return;
    fn(s);
    if(s.result){stop();display(s.result);}else paint();
  }
  function command(fn){if(phase==="running")play(fn);else start();}
  action.addEventListener("click",()=>phase==="running"?pause():start(true),options);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();},options);
  game.bind({root,options,play,command});
  display("ready");
  return ()=>{stop();events.abort();};
}

export const mountStack=root=>mountReflex(root,"stack");
export const mountMoles=root=>mountReflex(root,"moles");
export const mountCatch=root=>mountReflex(root,"catch");
