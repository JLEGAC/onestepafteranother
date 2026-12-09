import { attrText,tr } from "../../../i18n.js";

const notes=[261.63,329.63,392,523.25], steps=8;
const tempoMs=bpm=>60000/bpm/2;
const t=(id,key)=>tr("rewards."+id+"."+key);
function btn(id,key,attr){
  return `<button class="button button-outline" type="button" ${attr}>${t(id,key)}</button>`;
}

function audioSession(root,id,{started,stopped}){
  const events=new AbortController(), options={signal:events.signal};
  const action=root.querySelector("[data-creative-play]"),status=root.querySelector("[role=status]");
  let context=null,active=false,generation=0,closed=false;
  async function toggle(){
    if(active||context){stop();return;}
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio){status.textContent=t("creative","unavailable");return;}
    const version=++generation;
    try{
      const ctx=context=new Audio();
      await ctx.resume();
      if(closed||version!==generation)return;
      active=true;action.textContent=t("creative","stop");
      status.textContent=t("creative","playing");
      started(ctx,options);
    }catch{
      if(!closed&&version===generation){stop();status.textContent=t("creative","unavailable");}
    }
  }
  function stop(){
    ++generation;active=false;
    const prev=context;context=null;
    stopped();
    if(prev&&prev.state!=="closed")prev.close().catch(()=>{});
    action.textContent=t("creative","play");
    status.textContent=t(id,"ready");
  }
  action.addEventListener("click",toggle,options);
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&(context||active))stop();},options);
  return {options,dispose:()=>{closed=true;stop();events.abort();}};
}

export function mountSequencer(root){
  const id="sequencer";
  root.className="reward-surprise";
  root.innerHTML=`<p>${t(id,"intro")}</p>
   <div class="sequencer-grid" role="group" aria-label="${attrText("rewards.sequencer.title")}">
    ${notes.map((_,row)=>Array.from({length:steps},(_,col)=>`<button type="button" data-note="${row}" data-step="${col}" aria-label="${attrText("rewards.sequencer.cell",t(id,"note"+row),col+1)}" aria-pressed="false">${col+1}</button>`).join("")).join("")}
   </div>
   <label>${t(id,"tempo")} <input data-creative-tempo type="range" min="65" max="140" value="90"><output data-tempo-value>90</output></label>
   <p role="status">${t(id,"ready")}</p>
   <div class="reward-play-actions">
    ${btn("creative","play","data-creative-play")}
    ${btn("creative","clear","data-creative-clear")}
   </div>`;
  const cells=[...root.querySelectorAll("[data-note]")];
  const grid=root.querySelector(".sequencer-grid"),tempo=root.querySelector("[data-creative-tempo]");
  let timer=0,step=0;
  function paintStep(column){cells.forEach(b=>b.classList.toggle("current",Number(b.dataset.step)===column));}
  function tone(ctx,frequency){
    const osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
    osc.type="sine";osc.frequency.value=frequency;
    gain.gain.setValueAtTime(.001,now);gain.gain.exponentialRampToValueAtTime(.065,now+.017);
    gain.gain.exponentialRampToValueAtTime(.001,now+.19);
    osc.connect(gain);gain.connect(ctx.destination);
    osc.onended=()=>{osc.disconnect();gain.disconnect();};
    osc.start(now);osc.stop(now+.2);
  }
  const session=audioSession(root,id,{
    started(ctx){
      step=0;
      const tick=()=>{
        paintStep(step);
        cells.forEach(b=>{if(Number(b.dataset.step)===step&&b.getAttribute("aria-pressed")==="true")tone(ctx,notes[b.dataset.note]);});
        step=(step+1)%steps;
        timer=setTimeout(tick,tempoMs(Number(tempo.value)));
      };
      tick();
    },
    stopped(){clearTimeout(timer);paintStep(-1);}
  });
  const seed=[0,5,10,19,23,28];
  for(const [i,b] of cells.entries()){
    if(seed.includes(i))b.setAttribute("aria-pressed","true");
    b.addEventListener("click",()=>b.setAttribute("aria-pressed",String(b.getAttribute("aria-pressed")!=="true")),session.options);
  }
  grid.addEventListener("keydown",event=>{
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
    const index=cells.indexOf(event.target);if(!d||index<0)return;
    event.preventDefault();
    const x=index%steps+d[0],y=Math.floor(index/steps)+d[1];
    if(x>=0&&x<steps&&y>=0)cells[y*steps+x]?.focus();
  },session.options);
  tempo.addEventListener("input",()=>{root.querySelector("[data-tempo-value]").value=tempo.value;},session.options);
  root.querySelector("[data-creative-clear]").addEventListener("click",()=>cells.forEach(b=>b.setAttribute("aria-pressed","false")),session.options);
  return session.dispose;
}

export function mountSpectrum(root){
  const id="spectrum";
  root.className="reward-surprise";
  root.innerHTML=`<p>${t(id,"intro")}</p>
    <canvas class="creative-board" width="640" height="448" role="img" aria-label="${attrText("rewards.spectrum.title")}"></canvas>
    <label>${t(id,"pitch")} <input data-spectrum-pitch type="range" min="100" max="420" value="180"></label>
    <p role="status">${t(id,"ready")}</p>
    ${btn("creative","play","data-creative-play")}`;
  const g=root.querySelector("canvas").getContext("2d");
  if(!g){root.querySelector("[role=status]").textContent=t("creative","unavailable");root.querySelector("button").disabled=true;return;}
  g.scale(2,2);
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const pitch=root.querySelector("[data-spectrum-pitch]");
  let frame=0,timer=0,draw=null,voices=[];
  const cancel=()=>{cancelAnimationFrame(frame);clearTimeout(timer);frame=0;timer=0;};
  function render(){
    cancel();if(!draw)return;
    if(reduce.matches)timer=setTimeout(()=>{if(draw)draw();},110);
    else {
      const loop=()=>{if(draw){draw();frame=requestAnimationFrame(loop);}};
      frame=requestAnimationFrame(loop);
    }
  }
  const session=audioSession(root,id,{
    started(ctx){
      const analyser=ctx.createAnalyser(),volume=ctx.createGain();
      volume.gain.value=.085;analyser.fftSize=1024;
      analyser.connect(volume);volume.connect(ctx.destination);
      voices=[1,1.5,2].map((multiple,i)=>{
        const osc=ctx.createOscillator(),mix=ctx.createGain();
        osc.type=["sine","triangle","sine"][i];osc.frequency.value=Number(pitch.value)*multiple;
        mix.gain.value=.4-i*.1;osc.connect(mix);mix.connect(analyser);osc.start();
        return {osc,multiple};
      });
      const spectrum=new Uint8Array(analyser.frequencyBinCount);
      draw=()=>{
        analyser.getByteFrequencyData(spectrum);
        g.clearRect(0,0,320,224);
        for(let i=0;i<32;i++){
          const strength=Math.max(...spectrum.slice(i*2,i*2+2))/255, height=Math.max(2,strength*171);
          g.fillStyle=`hsl(${155+4*i} 66% 69%)`;g.fillRect(i*10+1,196-height,8,height);
        }
      };
      render();
    },
    stopped(){cancel();draw=null;voices=[];g.clearRect(0,0,320,224);}
  });
  pitch.addEventListener("input",()=>{
    for(const {osc,multiple} of voices)osc.frequency.value=Number(pitch.value)*multiple;
    if(draw&&reduce.matches)render();
  },session.options);
  reduce.addEventListener("change",render,session.options);
  return session.dispose;
}
