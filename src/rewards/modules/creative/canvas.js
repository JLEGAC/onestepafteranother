import { attrText,tr } from "../../../i18n.js";

export const W=320,H=224;
const t=(id,key)=>tr("rewards."+id+"."+key);
const colors=["#9ee3c3","#aed0fb","#f3abdc","#ffce92"];
const arrow={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
const clamp=(v,n)=>Math.max(0,Math.min(n-1,v));
const dot=(g,x,y,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();};
const stroke=(g,a,b,color,width)=>{
  g.strokeStyle=color;g.lineWidth=width;g.lineCap="round";
  g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
};

export function settleSand(grid,width,height,random=Math.random){
  let moved=false;
  for(let y=height-2;y>=0;y--){
    const side=random()<.5?1:-1;
    for(let i=0;i<width;i++){
      const x=side===1?i:width-1-i,from=y*width+x;
      if(!grid[from])continue;
      for(const dx of [0,side,-side]){
        if(x+dx<0||x+dx>=width)continue;
        const to=from+width+dx;
        if(!grid[to]){grid[to]=grid[from];grid[from]=0;moved=true;break;}
      }
    }
  }
  return moved;
}
export function radialPoint(x,y,angle,cx=W/2,cy=H/2){
  const u=x-cx,v=y-cy;
  return {x:cx+u*Math.cos(angle)-v*Math.sin(angle),y:cy+u*Math.sin(angle)+v*Math.cos(angle)};
}

function surface(root,id,extra=""){
  root.className="reward-surprise";
  root.innerHTML=`<p>${t(id,"intro")}</p>
   <canvas class="creative-board" width="${W*2}" height="${H*2}" tabindex="0" data-creative-board aria-label="${attrText("rewards."+id+".title")}"></canvas>
   ${extra}`;
  const board=root.querySelector("canvas");
  const ctx=board.getContext("2d");
  if(!ctx){board.replaceWith(tr("rewards.arcade.unavailable"));return;}
  ctx.scale(2,2);
  const events=new AbortController(), options={signal:events.signal};
  return {root,board,ctx,options,close:()=>events.abort()};
}
function control(id,key,attr){
  return `<button class="button button-outline" type="button" ${attr}>${t(id,key)}</button>`;
}
function position(board,event){
  const r=board.getBoundingClientRect();
  return {x:clamp((event.clientX-r.left)*W/r.width,W),y:clamp((event.clientY-r.top)*H/r.height,H)};
}
function gesture(s,apply){
  let point={x:W/2,y:H/2},last=null;
  s.board.addEventListener("pointerdown",e=>{
    s.board.setPointerCapture?.(e.pointerId);point=position(s.board,e);last=point;apply(point,point,true);
  },s.options);
  s.board.addEventListener("pointermove",e=>{
    if(!last||!e.buttons)return;
    point=position(s.board,e);apply(last,point,false);last=point;
  },s.options);
  for(const name of ["pointerup","pointercancel","lostpointercapture"])s.board.addEventListener(name,()=>{last=null;},s.options);
  s.board.addEventListener("keydown",e=>{
    const d=arrow[e.key];
    if(!d&&e.key!==" "&&e.key!=="Enter")return;
    e.preventDefault();
    const previous=point;
    if(d)point={x:clamp(point.x+d[0]*12,W),y:clamp(point.y+d[1]*12,H)};
    apply(previous,point,!d);
  },s.options);
}

export function mountSand(root){
  const s=surface(root,"sand",control("creative","clear","data-creative-clear"));
  if(!s)return;
  const unit=4,width=W/unit,height=H/unit,grid=new Uint8Array(width*height);
  let frame=0,stamp=0;
  function paint(){
    s.ctx.clearRect(0,0,W,H);
    grid.forEach((v,i)=>{if(v){s.ctx.fillStyle=colors[v-1];s.ctx.fillRect(i%width*unit,Math.floor(i/width)*unit,unit,unit);}});
  }
  function tick(now){
    if(now-stamp<30){frame=requestAnimationFrame(tick);return;}
    stamp=now;const changed=settleSand(grid,width,height);paint();
    frame=changed?requestAnimationFrame(tick):0;
  }
  gesture(s,(_,p)=>{
    const x=Math.floor(p.x/unit),y=Math.floor(p.y/unit),color=1+Math.floor(x%4);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const col=clamp(x+i,width),row=clamp(y+j,height),index=row*width+col;
      if(!grid[index])grid[index]=color;
    }
    paint();if(!frame)frame=requestAnimationFrame(tick);
  });
  const clear=()=>{grid.fill(0);cancelAnimationFrame(frame);frame=0;paint();};
  root.querySelector("[data-creative-clear]").addEventListener("click",clear,s.options);
  return ()=>{clear();s.close();};
}

export function mountWaves(root){
  const s=surface(root,"waves",control("creative","clear","data-creative-clear"));
  if(!s)return;
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  let points=[],frame=0,last=0;
  function paint(now){
    s.ctx.clearRect(0,0,W,H);
    for(const p of points){
      const age=reduce.matches ? .29 : (now-p.at)/1200;
      for(let i=0;i<3;i++){
        s.ctx.strokeStyle=p.color;s.ctx.globalAlpha=Math.max(0,(1-age)*(.95-i*.22));s.ctx.lineWidth=1.6;
        s.ctx.beginPath();s.ctx.arc(p.x,p.y,5+age*(72+i*19),0,Math.PI*2);s.ctx.stroke();
      }
    }
    s.ctx.globalAlpha=1;
  }
  function tick(now){
    points=points.filter(p=>now-p.at<1200);paint(now);
    frame=points.length?requestAnimationFrame(tick):0;
  }
  gesture(s,(_,p,instant)=>{
    const at=performance.now();
    if(!instant&&at-last<85)return;
    last=at;
    points.push({...p,at,color:colors[points.length%4]});points=points.slice(-14);
    if(reduce.matches)paint(at);else if(!frame)frame=requestAnimationFrame(tick);
  });
  const clear=()=>{points=[];cancelAnimationFrame(frame);frame=0;paint(0);};
  reduce.addEventListener("change",clear,s.options);
  root.querySelector("[data-creative-clear]").addEventListener("click",clear,s.options);
  return ()=>{clear();s.close();};
}

export function mountDrawing(root,mirrored=false){
  const id=mirrored?"mandala":"lightdraw";
  const variant=mirrored?`<label>${t(id,"symmetry")} <input data-creative-symmetry type="range" min="2" max="12" value="6"></label>`:"";
  const s=surface(root,id,`${variant}<div class="reward-play-actions">
    ${control("creative","color","data-creative-color")}
    ${control("creative","clear","data-creative-clear")}
  </div>`);
  if(!s)return;
  let color=0;
  const swatch=root.querySelector("[data-creative-color]");
  const shade=()=>{swatch.style.borderColor=colors[color];};
  gesture(s,(a,b,instant)=>{
    const n=mirrored?Number(root.querySelector("[data-creative-symmetry]").value):1;
    for(let i=0;i<n;i++){
      const angle=Math.PI*2*i/n, from=radialPoint(a.x,a.y,angle),to=radialPoint(b.x,b.y,angle);
      s.ctx.shadowColor=colors[color];s.ctx.shadowBlur=10;
      if(instant)dot(s.ctx,to.x,to.y,2.4,colors[color]);else stroke(s.ctx,from,to,colors[color],2.7);
    }
    s.ctx.shadowBlur=0;
  });
  swatch.addEventListener("click",()=>{color=(color+1)%colors.length;shade();},s.options);
  root.querySelector("[data-creative-clear]").addEventListener("click",()=>s.ctx.clearRect(0,0,W,H),s.options);
  shade();
  return s.close;
}

export function mountIllusions(root){
  const id="illusions";
  const s=surface(root,id,`<label>${t(id,"angle")} <input data-illusion-angle type="range" min="0" max="45" value="12"></label>
    ${control(id,"switch","data-illusion-switch")}`);
  if(!s)return;
  const angle=root.querySelector("[data-illusion-angle]");
  let radial=false;
  function paint(){
    const g=s.ctx;g.clearRect(0,0,W,H);
    g.strokeStyle=colors[0];g.lineWidth=1.5;
    for(let x=-270;x<600;x+=10){
      g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke();
    }
    g.save();g.translate(W/2,H/2);g.rotate(Number(angle.value)*Math.PI/180);
    g.strokeStyle=colors[1];
    if(radial){
      for(let r=9;r<215;r+=8){g.beginPath();g.arc(15,0,r,0,Math.PI*2);g.stroke();}
    }else{
      for(let x=-250;x<250;x+=10){g.beginPath();g.moveTo(x,-220);g.lineTo(x,220);g.stroke();}
    }
    g.restore();
  }
  angle.addEventListener("input",paint,s.options);
  root.querySelector("[data-illusion-switch]").addEventListener("click",()=>{radial=!radial;paint();},s.options);
  paint();return s.close;
}
