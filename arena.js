import {items,lapItems} from './items.js';

// [charges, delay, distance, width, damage, speed factor]
export const tuning={
  pulse:[18,.28,48,2.1,5,.977],comet:[3,1.55,82,3.8,30,.76],
  scatter:[5,1.05,43,6.8,15,.90],arc:[5,1.1,58,5.5,14,.91],
  ray:[6,.8,105,1.35,21,.93],nova:[4,1.65,22,8,16,.85],
  frost:[5,1,52,3.2,5,.94],drain:[5,1.3,64,3.8,7,.96],echo:[4,1.4,0,0,22,.72]
};
const LAP=10000, cell=32;
function indexLap(layout){
  const cells=new Map();
  for(const entry of layout){
    const key=Math.floor(entry.s/cell);
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(entry);
  }
  return cells;
}
const byLap=Array.from({length:3},(_,lap)=>indexLap(lapItems(lap)));
const active=p=>p.finish==null&&!p.retired;
export const collidable=p=>active(p)&&!(p.dead>0)&&!(p.invuln>0);
const limit=(n,min,max)=>Math.min(max,Math.max(min,n));
export const nearGap=(s,d)=>s-d-LAP*Math.floor((s-d)/LAP+.5);
export const RESPAWN_DELAY=1, RESPAWN_PROTECTION=2;
const timerEpsilon=1e-8;

function absorb(p,damage){
  const shield=Math.min(p.shieldHp||0,damage);
  p.shieldHp=(p.shieldHp||0)-shield;
  return (damage-shield)*(p.armor==='heavy'?.8:1);
}
function heal(p,amount){
  const damage=p.leftDamage+p.rightDamage;
  if(damage<=0)return;
  const fraction=Math.max(0,1-amount/damage);
  p.leftDamage*=fraction;p.rightDamage*=fraction;
  p.hp=Math.max(0,100-(p.leftDamage+p.rightDamage));
}
export function damageBody(p,damage,side=0){
  if(p.dead>0||p.invuln>0)return;
  const amount=absorb(p,damage);
  if(side<=0)p.leftDamage=Math.min(100,(p.leftDamage??0)+amount*(side===0?.5:1));
  if(side>=0)p.rightDamage=Math.min(100,(p.rightDamage??0)+amount*(side===0?.5:1));
  p.hp=Math.max(0,100-((p.leftDamage??0)+(p.rightDamage??0)));
  if(p.hp>0)return;
  p.dead=RESPAWN_DELAY;
  p.deaths=(p.deaths||0)+1;
  p.v=p.steer=p.trap=p.slip=p.cold=p.sideKick=0;
  p.boost=p.brake=false;
}

// Return the part of this step for which the car is present.
export function stepLife(p,dt){
  if(p.dead>0){
    const remaining=p.dead-dt;
    p.dead=remaining>timerEpsilon?remaining:0;
    if(p.dead>0)return 0;
    p.invuln=RESPAWN_PROTECTION;
    p.rejoin=true;
    p.hp=100;
    p.leftDamage=p.rightDamage=p.contactCooldown=0;
    p.air=p.airFor=p.airLeft=p.airPeak=0;
    p.v=8;
    dt=remaining<-timerEpsilon?-remaining:0;
  }
  if(p.invuln>0)p.invuln=p.invuln-dt>timerEpsilon?p.invuln-dt:0;
  return dt;
}

function hit(p,damage,slow,key=''){
  p.hit=(p.hit||0)+1;
  if(key){
    p.impact=key;
    p.impactLog=[...(p.impactLog||[]),key].slice(-8);
    p.impactN=(p.impactN||0)+1;
  }
  damageBody(p,damage);
  p.v*=slow;
}
function launch(p,time,peak){
  p.airFor=time;p.airLeft=time;p.airPeak=peak;p.air=.01;
}
export function updateEffects(p,u,dt){
  for(const key of ['cooldown','jetCd','slip','cold','trap'])if(p[key]>0)p[key]=Math.max(0,p[key]-dt);
  if(p.armor==='repair')heal(p,dt*1.7);
  if(p.airLeft>0){
    p.airLeft=Math.max(0,p.airLeft-dt);
    const progress=p.airLeft/p.airFor;
    p.air=4*p.airPeak*progress*(1-progress);
  }
  if(u.jump&&p.jet==='jets'&&!(p.jetCd>0)&&!(p.air>.01)&&p.v>=9){
    p.jetCd=7;launch(p,1.25,2.2);
  }
}
function collect(p,key){
  const {slot}=items[key];
  p.loot=key;p.lootN=(p.lootN||0)+1;
  switch(key){
    case 'oil': p.slip=1.65;p.sideKick=(p.x<0?-1:1)*4.5;return;
    case 'pit': if(p.wheels==='big')p.v*=.92;else hit(p,13,.63);return;
    case 'ramp': launch(p,limit(p.v*.021,.42,1.15),limit(p.v*.033,.65,2.4));return;
    case 'boost': p.nitro=100;p.v=Math.min(p.v+10,100);return;
    case 'fix': heal(p,45);return;
  }
  p[slot]=key;
  if(slot==='weapon')p.ammo=tuning[key][0];
  if(slot==='armor')p.shieldHp=key==='shield'?42:key==='heavy'?21:0;
}
function collectAlong(p,end){
  const from=p.prevS??p.s;
  const to=Math.min(p.s,end-.001);
  if(to<from || to<0)return;
  for(let lap=Math.max(0,Math.floor(from/LAP));lap<=Math.floor(to/LAP);lap++){
    const offset=lap*LAP;
    const cells=byLap[lap];
    if(!cells)continue;
    const start=Math.floor(Math.max(0,from-offset)/cell);
    const last=Math.floor(Math.min(LAP-.001,to-offset)/cell);
    for(let i=start;i<=last;i++)for(const item of cells.get(i)||[]){
      const s=item.s+offset;
      if(s<=p.lastPickupS||s<from||s>to)continue;
      const t=to>from?(s-from)/(to-from):0;
      const x=(p.prevX??p.x)+t*(p.x-(p.prevX??p.x));
      if(Math.abs(x-item.x)>(item.id==='ramp'?2.4:1.65))continue;
      if(items[item.id].slot==='hazard'&&(p.airLeft>0||(p.invuln>0&&item.id!=='ramp')))continue;
      collect(p,item.id);
      p.lastPickupS=s;
      if(p.dead>0)return;
    }
  }
}

function fire(p,pilots,loop){
  const key=p.weapon;
  if(!tuning[key]||!p.ammo||p.cooldown>0)return;
  const [,delay,maxS,maxX,damage,slow]=tuning[key];
  p.shot=(p.shot||0)+1;p.shotKind=key;p.cooldown=delay;p.ammo--;
  p.target='';p.targets=[];
  if(key==='echo'){
    p.trapS=p.s-5;p.trapX=p.x;p.trap=7.5;
    return;
  }
  const gap=q=>loop?nearGap(q.s,p.s):q.s-p.s;
  const candidates=pilots.filter(q=>q!==p&&collidable(q)&&Math.abs((q.air||0)-(p.air||0))<1.6&&
    Math.abs(q.x-p.x)<=maxX&&(key==='nova'?Math.abs(gap(q))<=maxS:gap(q)>.5&&gap(q)<=maxS));
  candidates.sort((a,b)=>Math.abs(gap(a))-Math.abs(gap(b)));
  if(!candidates.length)return;
  p.target=candidates[0].id;
  for(const q of (key==='scatter'||key==='nova'?candidates:candidates.slice(0,1))){
    p.targets.push(q.id);
    hit(q,damage,slow,key);
    if(key==='nova'&&!q.dead)q.sideKick=limit((q.x-p.x)*1.75,-6,6);
    if(key==='frost'&&!q.dead)q.cold=2.2;
    if(key==='drain'){
      p.nitro=Math.min(100,p.nitro+Math.min(38,q.nitro));
      q.nitro=Math.max(0,q.nitro-38);
    }
    if(key==='arc'){
      const second=pilots.find(r=>r!==p&&r!==q&&collidable(r)&&Math.abs(gap(r)-gap(q))<17&&Math.abs(r.x-q.x)<4);
      if(second){
        p.targets.push(second.id);
        hit(second,8,.95,key);
      }
    }
  }
}

export function resolveItems(pilots,getControl,end){
  const loop=end>LAP;
  for(const p of pilots)if(active(p)&&!(p.dead>0))collectAlong(p,end);
  for(const p of pilots){
    if(!collidable(p))continue;
    if(getControl(p)?.fire)fire(p,pilots,loop);
    if(!(p.trap>0))continue;
    for(const q of pilots){
      if(q===p||!collidable(q)||q.air>.35||Math.abs(q.x-p.trapX)>1.65)continue;
      const at=loop?q.s-nearGap(q.s,p.trapS):p.trapS;
      if((q.prevS??q.s)<=at+1.5&&q.s>=at-1.5){
        hit(q,22,.72,'echo');
        if(!q.dead)q.slip=.8;
        p.trap=0;
        p.echoN=(p.echoN||0)+1;p.echoTarget=q.id;
        break;
      }
    }
  }
}

export function botActions(p,pilots){
  const fire=collidable(p)&&p.ammo>0&&pilots?.some(q=>q!==p&&collidable(q)&&Math.abs(q.x-p.x)<3.6&&
    (p.weapon==='nova'||p.weapon==='echo'?Math.abs(nearGap(q.s,p.s))<20:
      nearGap(q.s,p.s)>1&&nearGap(q.s,p.s)< (tuning[p.weapon]?.[2]||0)));
  const ahead=p.s+Math.max(8,p.v*.36);
  const jump=p.jet==='jets'&&!(p.jetCd>0)&&[ahead-7,ahead,ahead+7].some(probe=>{
    const lap=Math.floor(probe/LAP),offset=lap*LAP;
    const key=Math.floor((probe-offset)/cell);
    return byLap[lap]?.get(key)?.some(i=>items[i.id].slot==='hazard'&&i.id!=='ramp'&&
      Math.abs(i.s+offset-ahead)<7&&Math.abs(i.x-p.x)<2.4);
  });
  return {fire:!!fire,jump};
}
