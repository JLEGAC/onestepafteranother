export const trackWidth=480;
export const playerX=70;
const playerWidth=21;
const gravity=970;
export function newRun() {
  return {distance:0,lift:0,velocity:0,obstacles:[{x:trackWidth+35,width:20,height:20}],lost:false};
}
export function jump(run) {
  if(run.lift!==0 || run.lost)return;
  run.velocity=355;
}

const speedAt=distance=>Math.min(345,168+distance/28);
export const distanceScore=run=>Math.floor(run.distance/10);

export function advanceRun(run,dt,random=Math.random) {
  if(run.lost || dt<=0)return;
  const speed=speedAt(run.distance);
  run.distance+=dt*speed;
  if(run.lift>0 || run.velocity>0) {
    run.lift+=run.velocity*dt-.5*gravity*dt*dt;
    run.velocity-=gravity*dt;
    if(run.lift<=0){run.lift=0;run.velocity=0;}
  }
  for(const obstacle of run.obstacles) {
    obstacle.x-=speed*dt;
    if(obstacle.x<playerX+playerWidth && obstacle.x+obstacle.width>playerX+3 && obstacle.height>run.lift+4){
      run.lost=true;
      return;
    }
  }
  run.obstacles=run.obstacles.filter(o=>o.x+o.width>=0);
  const last=run.obstacles.at(-1);
  if(!last || last.x<trackWidth-40){
    const gap=speed*(1.12+random()*.5);
    run.obstacles.push({x:last?last.x+last.width+gap:trackWidth+60,width:18+random()*12,height:16+random()*15});
  }
}
