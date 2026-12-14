import {clamp,step,turn,LENGTH,RACE_LENGTH,resolveContacts,RACE_LIMIT} from './sim.js';
import {botActions,collidable,resolveItems,nearGap} from './arena.js';

// Solo competition. The network engine never imports this module.
export const stages=[
  {name:'Английская',a:0,b:1350,image:'river',hint:'За мостом начинается связка. На выходе к площади не спешите включать нитро.'},
  {name:'Дворцовая',a:1350,b:2222,image:'start',hint:'После первых двух дуг идут ещё шесть поворотов. Рулите короткими движениями.'},
  {name:'Летний сад',a:2222,b:4200,image:'garden',hint:'Берегите ускорение до последней левой дуги. До финиша останется около 300 м.'},
  {name:'Литейный',a:4200,b:6100,image:'liteyny',hint:'С набережной выезжаем в город. На подходе к связке оставьте место для обгона.'},
  {name:'Невский',a:6100,b:8150,image:'nevsky',hint:'Не задерживайтесь за бампером лидера. Выйдите в свободный ряд до ускорения.'},
  {name:'Фонтанка',a:8150,b:LENGTH,image:'fontanka',hint:'На выходе к воде ждите смены направления. Используйте прямые после мостов для обгона.'},
  {name:'Большой финал',a:0,b:RACE_LENGTH,image:'gold',hint:'Три круга по 10 км. Обгоняйте соперников и собирайте предметы на каждом круге.'}
];
export const levels=['Любитель','Спорт','Эксперт'];
const pilots=['Лина','Макс','Саша','Илья','Мира','Алекс','Ника'];
const lanes=[-1.6,-4.8,1.6,4.8,-4.8,-1.6,1.6,4.8];
export function newGrid(stageIndex,car,level){
  const seg=stages[stageIndex];
  const order=[car];
  for(let i=1;i<8;i++)order.push((car+i*7)%20);
  return order.map((model,i)=>({
    id:i?'cpu'+i:'offline',name:i?pilots[(i+stageIndex)%7]:'Вы',car:model,
    // Two rows of four. The human starts in the second row in every round.
    s:seg.a+(i>=4?8:0),x:lanes[i],v:0,steer:0,hp:100,leftDamage:0,rightDamage:0,boost:false,brake:false,finish:null,nitro:100,
    weapon:'',armor:'',nose:'',wheels:'',jet:'',air:0,ammo:0,lootN:0,shot:0,hit:0,
    dead:0,invuln:0,deaths:0,impact:'',impactN:0,lastPickupS:-1,
    skill:level,slot:i,buffer:0,control:{gas:false,steer:0,brake:false,boost:false}
  }));
}
// A pilot can only use the same digital inputs as a human. No speed or
// position overrides, catch-up multipliers, or hidden grip bonuses.
function decide(p,g,tick,origin,pack){
  const {slot:i,skill:l,s,v,x}=p;
  const gapTo=q=>nearGap(q.s,s);
  const interval=[10,7,5][l];
  if(tick<[4,2,0][l]+i%4)return p.control;
  if((tick+i)%interval)return p.control;
  const blend=clamp((s-origin-38)/110,0,1);
  const lane=lanes[i];
  let target=lane*(1-blend)+([0,-3.3,1.9,-1.7,3.8,0,-4.4,2.7][i]+Math.sin(.007*s+i)*.78)*blend;
  // Choose a clear passing side before closing the last car length.
  let blocked=false;
  if(pack&&v>6){
    let lead=null,gap=10+Math.max(0,v*.18);
    for(const q of pack)if(q!==p&&collidable(q)&&gapTo(q)>0&&gapTo(q)<gap&&Math.abs(q.x-x)<2.33){
      lead=q; gap=gapTo(q);
    }
    if(lead&&lead.v<v+1.6){
      const first=x>=lead.x?1:-1;
      const room=side=>{
        const tx=lead.x+side*2.83;
        return Math.abs(tx)<6.16&&!pack.some(q=>q!==p&&collidable(q)&&Math.abs(gapTo(q))<7&&Math.abs(tx-q.x)<2.16);
      };
      const side=room(first)?first:room(-first)?-first:0;
      if(side)target=lead.x+side*2.83;
      else blocked=gap<6.4&&v>lead.v+2;
    }
  }
  const ahead=turn(s+[12,17,22][l]);
  p.buffer+=clamp(ahead*v*v*.42/(10.8*g.grip*g.grip)+(target-x)*.24,-1,1);
  const steer=p.buffer>.49?1:p.buffer<-.49?-1:0;
  p.buffer-=steer;
  let limit=[70,76,88][l]-i*[1.15,1.05,.75][l]+Math.sin(s*.015+i)*2;
  for(let d=0;d<150;d+=12){
    const k=Math.abs(turn(s+d+14));
    if(k>.0055)limit=Math.min(limit,Math.sqrt((7.3+.36*l)/(.42*k)+38*Math.max(0,d-6)));
  }
  const brake=blocked||v>limit+1.6;
  const boost=!brake&&Math.abs(ahead)<.0026&&v<limit-4&&p.nitro>12&&v>[44,26,10][l];
  p.control={steer,gas:true,brake,boost,...botActions(p,pack)};
  return p.control;
}
function finishLocalStep(p,tick,b,travel){
  if(p.dead>0||p.s<b-1e-9||travel<=0)return;
  p.finish=tick/30+clamp((b-p.prevS)/travel,0,1)/30;
  p.s=b;p.v=0;p.steer=0;p.boost=false;p.brake=false;
}

export function localStep(p,input,g,tick,a,b,pack,deferFinish=false){
  if(p.finish!=null)return;
  step(p,input||decide(p,g,tick,a,pack),g,1/30,true);
  if(!deferFinish)finishLocalStep(p,tick,b,p.s-p.prevS);
}
export function groupStep(players,cars,driver,input,tick,a,b){
  const unfinished=players.filter(p=>p.finish==null);
  for(const p of unfinished)localStep(p,p===driver?input:null,cars[p.car],tick,a,b,players,true);
  const proposals=unfinished.map(p=>p.s-p.prevS);
  resolveContacts(unfinished,1/30,b,true);
  unfinished.forEach((p,i)=>finishLocalStep(p,tick,b,proposals[i]));
  resolveItems(unfinished,p=>p===driver?input:p.control,b);
}
export function settle(players,cars,tick,a,b){
  // Finish the simulation for the remaining pilots after the human crosses.
  for(let n=tick;n<RACE_LIMIT*30&&players.some(p=>p.slot&&p.finish==null);n++){
    groupStep(players,cars,null,null,n,a,b);
  }
}
export function medalRow(saved){
  try{
    const rows=JSON.parse(saved);
    if(Array.isArray(rows)&&rows.length===stages.length&&rows.every(n=>Number.isInteger(n)&&n>=0&&n<=3))return rows;
  }catch{}
  return stages.map(()=>0);
}
