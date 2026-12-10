import { attrText, tr } from "../../../i18n.js";


const colors=["#9ff4ce","#a9c5ff","#ebbbff","#ffd596"];
const clamp=(value,max)=>Math.min(max-8,Math.max(8,value));

export function mountParticles(root) {
  let width=360,height=250;
  root.className="reward-surprise reward-particles-layout";
  root.innerHTML=`<p>${tr("rewards.particles.intro")}</p>
    <canvas class="reward-particles" width="${width*2}" height="${height*2}" tabindex="0" aria-label="${attrText("rewards.particles.canvas")}"></canvas>
    <button class="button button-outline" type="button" data-particles-clear>${tr("rewards.particles.clear")}</button>`;
  const canvas=root.querySelector("canvas");
  const ctx=canvas.getContext("2d");
  if(!ctx)return;

  const events=new AbortController(), options={signal:events.signal};
  const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
  let points=[], frame=0, previous=0, x=width/2, y=height/2, last=null;
  function resize() {
    const rect=canvas.getBoundingClientRect();
    const nextWidth=Math.max(1,Math.round(rect.width)), nextHeight=Math.max(1,Math.round(rect.height));
    const ratio=Math.min(window.devicePixelRatio || 1,2);
    if(nextWidth===width && nextHeight===height && canvas.width===Math.round(width*ratio))return;
    width=nextWidth;height=nextHeight;
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    x=clamp(x,width);y=clamp(y,height);
    paint();
  }
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
  if(observer)observer.observe(canvas);else window.addEventListener('resize',resize,options);
  function paint() {
    ctx.clearRect(0,0,width,height);
    for(const p of points) {
      ctx.globalAlpha=Math.max(0,Math.min(1,p.life/.32));
      ctx.fillStyle=p.color;
      ctx.beginPath();
      ctx.arc(p.x,p.y,p.radius,0,Math.PI*2);
      ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  function animate(now) {
    const elapsed=previous ? Math.min((now-previous)/1000,.05) : 0;
    previous=now;
    for(const p of points) {p.x+=p.dx*elapsed;p.y+=p.dy*elapsed;p.life-=elapsed;}
    points=points.filter(p=>p.life>0);
    paint();
    frame=points.length ? requestAnimationFrame(animate) : 0;
    if(!frame)previous=0;
  }
  function spark(cx,cy) {
    x=clamp(cx,width);y=clamp(cy,height);
    for(let i=0;i<8;i++){
      const angle=Math.random()*Math.PI*2, drift=20+Math.random()*26;
      points.push({x:x+Math.cos(angle)*9,y:y+Math.sin(angle)*9,dx:Math.cos(angle)*drift,dy:Math.sin(angle)*drift,
        radius:1+Math.random()*3,life:.45+Math.random()*.4,color:colors[i%colors.length]});
    }
    points=points.slice(motion.matches?-88:-240);
    if(motion.matches){cancelAnimationFrame(frame);frame=0;previous=0;paint();}
    else if(!frame)frame=requestAnimationFrame(animate);
  }
  function pointer(event, force=false) {
    const rect=canvas.getBoundingClientRect();
    const nx=(event.clientX-rect.left)*width/rect.width,ny=(event.clientY-rect.top)*height/rect.height;
    if(!force&&last&&Math.hypot(nx-last.x,ny-last.y)<5)return;
    last={x:nx,y:ny};
    spark(nx,ny);
  }
  canvas.addEventListener("pointerdown",event=>pointer(event,true),options);
  canvas.addEventListener("pointermove",event=>{if(event.pointerType==="mouse"||event.buttons)pointer(event);},options);
  canvas.addEventListener("pointerleave",()=>{last=null;},options);
  canvas.addEventListener("keydown",event=>{
    const delta={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16],Enter:[0,0]," ":[0,0]}[event.key];
    if(delta){event.preventDefault();spark(x+delta[0],y+delta[1]);}
  },options);
  function clear(){cancelAnimationFrame(frame);frame=0;previous=0;last=null;points=[];paint();}
  root.querySelector("[data-particles-clear]").addEventListener("click",clear,options);
  motion.addEventListener("change",clear,options);
  resize();
  return ()=>{observer?.disconnect();clear();events.abort();};
}
