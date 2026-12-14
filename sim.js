import {collidable,damageBody,nearGap,stepLife,updateEffects} from './arena.js';
import {center,turn} from './course.js';
export {center,turn};
export const LENGTH=10000;
export const RACE_LENGTH=LENGTH*3;
export const RACE_LIMIT=1200;
export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));

// Half-length and half-width of the twenty cars in garage order, in metres.
// Match the body dimensions in cars.js and the server's collision table.
const bodies=[
  [2.4,.951],[2.5,.955],[2.4,.951],[2.29,.944],[2.4,.95],[2.55,.986],
  [2.433,.953],[2.55,.966],[2.4,.951],[2.45,.951],[2.25,.904],[2.31,.91],
  [2.18,.87],[2.43,.929],[2.165,.935],[2.346,.975],[2.19,.906],
  [2.47,.998],[2.47,.999],[2.18,.913]
];
const contactEdge=7;

export function step(p,u,g,dt,deferFinish=false) {
  p.leftDamage??=0; p.rightDamage??=0;
  if(p.finish!=null) return;
  p.prevS=p.s; p.prevX=p.x;
  dt=stepLife(p,dt);
  if(!dt)return;
  p.contactCooldown=Math.max(0,(p.contactCooldown??0)-dt);
  p.sideKick=(p.sideKick??0)*Math.max(0,1-7*dt);
  updateEffects(p,u,dt);
  const grip=g.grip*(p.wheels==='spikes'?1.055:p.wheels==='big'?.96:1);
  const steering=p.slip>0?(p.wheels==='spikes'?.64:.40):p.air>.35?.74:1;
  p.steer+=(u.steer-p.steer)*Math.min(1,dt*7);
  p.brake=u.brake;
  p.boost=!!(u.boost && !p.brake && p.nitro>0 && p.v>8);
  p.nitro=clamp(p.nitro+(p.boost?-22:2.1)*dt,0,100);
  const max=g.top/3.6*(.87+.0013*p.hp)*(p.cold>0?.81:1);
  const a=(p.brake?-21:u.gas?(p.armor==='heavy'?.91:1)*g.acc*(1-.76*(p.v/max)**2):-4.8)+(p.boost?8:0);
  p.v=clamp(p.v+dt*a,0,Math.max(max+(p.boost?12:0),p.v-5*dt));
  const k=turn(p.s+8);
  p.x+=dt*(p.steer*Math.min(p.v*.45,10.8)*grip*steering-k*p.v**2*.42/grip+p.sideKick);
  if(Math.abs(p.x)>7) {
    p.x=Math.sign(p.x)*6.38;
    damageBody(p,3+p.v*.115,Math.sign(p.x));
    p.v*=.69; p.steer*=.2; p.sideKick=0;
  }
  const next=p.s+dt*p.v*(1-.018*p.steer**2);
  p.s=deferFinish?next:Math.min(RACE_LENGTH,next);
}

function impact(p,side,severity){
  if(p.contactCooldown>0)return;
  p.contact=(p.contact??0)+1;
  p.contactSide=side;
  p.contactCooldown=.32;
  damageBody(p,clamp(severity,1.5,31),side);
}

// Return the time interval where one component of the swept boxes overlaps.
function sweptAxis(start,end,extent){
  if(start===end)return Math.abs(start)<extent?[-Infinity,Infinity]:null;
  const low=(-extent-start)/(end-start),high=(extent-start)/(end-start);
  return low<high?[low,high]:[high,low];
}

function collision(a,b,length,width,sweep,offset){
  const ds=b.s-a.s-offset,dx=b.x-a.x;
  const fromS=(b.prevS??b.s)-(a.prevS??a.s)-offset;
  const fromX=(b.prevX??b.x)-(a.prevX??a.x);
  if(sweep&&(Math.abs(fromS)>=length||Math.abs(fromX)>=width)){
    if((Math.min(fromS,ds)>=length||Math.max(fromS,ds)<=-length)||
       (Math.min(fromX,dx)>=width||Math.max(fromX,dx)<=-width))return null;
    const along=sweptAxis(fromS,ds,length),across=sweptAxis(fromX,dx,width);
    if(!along||!across)return null;
    const enter=Math.max(0,along[0],across[0]);
    if(enter>=Math.min(1,along[1],across[1]))return null;
    const rear=along[0]>=across[0];
    return [rear,(rear?fromS:fromX)<0?-1:1,enter];
  }
  if(Math.abs(ds)>=length||Math.abs(dx)>=width)return null;
  const rear=length-Math.abs(ds)<width-Math.abs(dx);
  return [rear,(rear?ds:dx)<0?-1:1,0];
}

export function resolveContacts(players,dt=1/30,end=RACE_LENGTH,deferFinish=false){
  const solid=players.filter(collidable);
  // Give an overlapping pair time to separate as a car's protection expires.
  for(const p of solid){
    if(!p.rejoin)continue;
    const [length,width]=bodies[p.car]??bodies[0];
    const s=p.prevS??p.s,x=p.prevX??p.x;
    p.rejoin=solid.some(q=>{
      if(q===p||Math.abs((q.air||0)-(p.air||0))>1.3)return false;
      const [otherLength,otherWidth]=bodies[q.car]??bodies[0];
      const qs=q.prevS??q.s,qx=q.prevX??q.x;
      const gap=end>LENGTH?nearGap(qs,s):qs-s;
      return Math.abs(gap)<length+otherLength&&
        Math.abs(qx-x)<width+otherWidth+(length*Math.abs(p.steer)+otherLength*Math.abs(q.steer))*.085;
    });
  }
  const active=solid.some(p=>p.rejoin)?solid.filter(p=>!p.rejoin):solid;
  if(active.length<2)return;
  const dimensions=active.map(p=>bodies[p.car]??bodies[0]);
  // Compare contact and crossing along the uncorrected segment of this tick.
  const finishTimes=deferFinish?active.map(p=>p.s>=end&&p.s>p.prevS?(end-p.prevS)/(p.s-p.prevS):Infinity):null;
  // Extra passes resolve groups pressed against the edge of the road.
  for(let pass=0;pass<6;pass++){
    let changed=false;
    for(let i=0;i<active.length-1;i++)for(let j=i+1;j<active.length;j++){
      const a=active[i],b=active[j];
      if(a.dead>0||b.dead>0)continue;
      if(Math.abs((a.air||0)-(b.air||0))>1.3)continue;
      const offset=end>LENGTH?b.s-a.s-nearGap(b.s,a.s):0;
      if(Math.abs(b.s-a.s-offset)>9)continue;
      const [la,wa]=dimensions[i],[lb,wb]=dimensions[j];
      const length=la+lb,width=wa+wb+(la*Math.abs(a.steer)+lb*Math.abs(b.steer))*.085;
      const result=collision(a,b,length,width,pass===0,offset);
      if(!result)continue;
      const [rear,sign,enter]=result;
      const exits=finishTimes?Math.min(finishTimes[i],finishTimes[j]):Infinity;
      if(exits<Infinity&&(pass>0||enter>=exits))continue;
      const low=sign>0?a:b,high=sign>0?b:a;
      if(rear){
        const span=high.s-low.s-offset*sign;
        const penetration=length+.003-span;
        // Correct this step's movement without taking away completed race distance.
        const back=Math.min(penetration*.5,Math.max(0,low.s-(low.prevS??-Infinity)));
        const forward=Math.min(penetration-back,Math.max(0,end-.001-high.s));
        high.s+=forward;
        low.s-=Math.min(penetration-forward,Math.max(0,low.s-(low.prevS??-Infinity)));
        const closing=low.v-high.v;
        if(closing>.05){
          const nose=low.nose==='horns'?1.52:low.nose==='fork'?1.3:1;
          const impulse=Math.min(closing,(low.nose==='fork'?.67:.525)*closing);
          low.v-=impulse; high.v+=impulse;
          if(closing>.85){
            impact(low,0,closing*.80);
            impact(high,0,closing*.63*nose);
          }
        }
      }else{
        const penetration=width+.003-(high.x-low.x);
        const moveLeft=Math.min(penetration*.5,Math.max(0,low.x+contactEdge));
        const moveRight=Math.min(penetration-moveLeft,Math.max(0,contactEdge-high.x));
        const closing=((low.x-(low.prevX??low.x))-(high.x-(high.prevX??high.x)))/dt;
        low.x-=Math.min(penetration-moveRight,Math.max(0,low.x+contactEdge));
        high.x+=moveRight;
        if(pass===0&&closing>.4){
          const kick=Math.min(8,closing*.51);
          low.sideKick=clamp((low.sideKick??0)-kick,-8,8);
          high.sideKick=clamp((high.sideKick??0)+kick,-8,8);
          if(closing>.85){
            low.v*=1-Math.min(.085,closing*.005);
            high.v*=1-Math.min(.085,closing*.005);
            impact(low,1,closing*1.5*(high.wheels==='spikes'?1.28:1));
            impact(high,-1,closing*1.5*(low.wheels==='spikes'?1.28:1));
          }
        }
      }
      // The swept contact can destroy a car before its proposed line crossing.
      if(a.dead>0&&a.s>=end)a.s=Math.max(a.prevS??0,end-.001);
      if(b.dead>0&&b.s>=end)b.s=Math.max(b.prevS??0,end-.001);
      changed=true;
    }
    if(!changed)break;
  }
}
