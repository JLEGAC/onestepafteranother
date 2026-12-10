import { tr } from "../../../i18n.js";
import { advanceRun, distanceScore, jump, newRun, playerX, trackWidth } from "./engine.js";

const height=185;
const trail=143;
function drawTrack(ctx,run) {
  ctx.clearRect(0,0,trackWidth,height);
  ctx.fillStyle="#233850";
  ctx.fillRect(0,0,trackWidth,height);
  ctx.fillStyle="#ffe0a2";
  ctx.beginPath();ctx.arc(362,39,19,0,Math.PI*2);ctx.fill();
  for(const [color,top,slope,stride] of [["#355669",78,.13,146],["#406b6c",102,.28,106]]){
    const start=-(run.distance*slope)%stride;
    ctx.fillStyle=color;
    ctx.beginPath();ctx.moveTo(start-stride,trail);
    for(let i=start-stride;i<=trackWidth+stride;i+=stride){
      ctx.quadraticCurveTo(i+stride*.54,top-28,i+stride,trail);
    }
    ctx.lineTo(trackWidth+stride,height);ctx.lineTo(start-stride,height);ctx.closePath();ctx.fill();
  }
  ctx.fillStyle="#163233";ctx.fillRect(0,trail,trackWidth,height-trail);
  ctx.fillStyle="#a5d6bc";ctx.fillRect(0,trail,trackWidth,2);
  ctx.fillStyle="#376a62";
  for(let i=-(run.distance%41);i<trackWidth;i+=41)ctx.fillRect(i,trail+12,14,2);
  for(const {x,width,height:rise} of run.obstacles){
    ctx.fillStyle="#baa691";
    ctx.beginPath();ctx.moveTo(x,trail);ctx.lineTo(x+width*.24,trail-rise*.84);
    ctx.lineTo(x+width*.75,trail-rise);ctx.lineTo(x+width,trail);ctx.closePath();ctx.fill();
    ctx.fillStyle="#6b625d";ctx.fillRect(x+width*.5,trail-7,width*.31,2);
  }
  const y=trail-run.lift;
  ctx.fillStyle="#a7e8ad";
  ctx.beginPath();ctx.ellipse(playerX+10,y-13,12,11,-.23,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.ellipse(playerX+7,y-25,5,11,-.7,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#19383a";ctx.fillRect(playerX+15,y-16,3,3);
  ctx.fillStyle="#d6f7ce";
  const pace=run.lift ? 0 : Math.sin(run.distance/5)*2;
  ctx.fillRect(playerX+4,y-4,5,4+Math.round(pace));
  ctx.fillRect(playerX+14,y-4,5,4-Math.round(pace));
}

export function mountRunner(root) {
  const title=tr("rewards.runner.title");
  const t=(key,...args)=>tr("rewards.runner."+key,...args);
  root.className="reward-surprise";
  root.innerHTML=`<p>${t("intro")}</p><p class="runner-orientation-hint">${t("landscapeHint")}</p><button type="button" class="button button-outline" data-run-landscape>${t("landscapeButton")}</button>
    <div class="reward-runner-score"><span data-run-score></span><span data-run-best></span></div>
    <button class="reward-runner-stage" type="button" data-run-stage aria-describedby="runner-status">
      <canvas width="${trackWidth*2}" height="${height*2}" aria-hidden="true"></canvas>
      <span data-run-command></span>
    </button>
    <p class="reward-surprise-status" id="runner-status" role="status"></p>
    <button type="button" class="button button-outline" data-run-pause hidden>${t("pause")}</button>`;
  const stage=root.querySelector("[data-run-stage]"), canvas=stage.querySelector("canvas");
  const ctx=canvas.getContext("2d");
  const status=root.querySelector("[role=status]");
  if(!ctx){status.textContent=t("unavailable");stage.disabled=true;return;}
  ctx.scale(2,2);
  canvas.setAttribute("title",title);
  const events=new AbortController(), options={signal:events.signal};
  const command=root.querySelector("[data-run-command]"), pause=root.querySelector("[data-run-pause]");
  const score=root.querySelector("[data-run-score]"), bestScore=root.querySelector("[data-run-best]");
  let run=newRun(), best=0, phase="ready", frame=0, previous=null, shownScore=-1;
  function paint() {
    drawTrack(ctx,run);
    const current=distanceScore(run);
    if(current!==shownScore){shownScore=current;score.textContent=t("score",current);}
  }
  function display(next) {
    phase=next;stage.dataset.phase=next;
    const label=next==="running"?"jump":next==="ready"?"start":next==="paused"?"resume":"retry";
    command.textContent=t(label);
    pause.hidden=next!=="running";
    if(next!=="running")status.textContent=t(next,distanceScore(run));
    else status.textContent="";
    bestScore.textContent=t("best",best);
    paint();
  }
  function stop() {cancelAnimationFrame(frame);frame=0;previous=null;}
  function tick(now) {
    if(phase!=="running")return;
    if(previous!==null)advanceRun(run,Math.min(.032,(now-previous)/1000));
    previous=now;
    if(run.lost){stop();best=Math.max(best,distanceScore(run));display("end");return;}
    paint();frame=requestAnimationFrame(tick);
  }
  function act() {
    if(phase==="running"){jump(run);return;}
    if(phase!=="paused")run=newRun();
    display("running");frame=requestAnimationFrame(tick);
  }
  function suspend() {
    if(phase!=="running")return;
    const recoverFocus=document.activeElement===pause;
    stop();display("paused");
    if(recoverFocus)stage.focus();
  }
  const landscape=root.querySelector("[data-run-landscape]");
  let ownsFullscreen=false, ownsOrientation=false;
  landscape.addEventListener("click",async()=>{
    try {
      if(!screen.orientation?.lock) throw new Error("unsupported");
      if(!document.fullscreenElement) {
        if(!document.documentElement.requestFullscreen) throw new Error("unsupported");
        await document.documentElement.requestFullscreen();
        ownsFullscreen=true;
      }
      await screen.orientation.lock("landscape");
      ownsOrientation=true;
      status.textContent="";
    } catch {
      if(ownsFullscreen && document.fullscreenElement) { await document.exitFullscreen().catch(()=>{}); ownsFullscreen=false; }
      status.textContent=t("landscapeUnavailable");
    }
  },options);
  stage.addEventListener("click",act,options);
  stage.addEventListener("keydown",event=>{
    if(event.key!=="ArrowUp")return;
    event.preventDefault();
    if(!event.repeat)act();
  },options);
  pause.addEventListener("click",suspend,options);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)suspend();},options);
  display("ready");
  return ()=>{stop();events.abort();if(ownsOrientation)screen.orientation?.unlock?.();if(ownsFullscreen && document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});};
}
