// Device-only rendering test. All timing samples are actual rAF deltas.
// Keep only aggregates for export. No account data, URLs, network or browser IDs.
export const FROM=1800, TO=2222;
export const stops=[[1800,'Дворцовый мост'],[1823,'Зимний дворец'],[2041,'Малый Эрмитаж'],[2094,'Старый Эрмитаж'],[2211,'Эрмитажный мост']];
export const placeAt=s=>stops.filter(([at])=>at<=s).at(-1)?.[1]||stops[0][1];
export function field() {
  const order=[0,4,12,1,6,9,15,19];
  return order.map((car,i)=>({car,id:'preview'+i,name:'',s:FROM,x:0,steer:0,v:0,brake:false,boost:false,hp:100,leftDamage:0,rightDamage:0}));
}
export function runField(ps,t){
  // Identical 60-second route on each lap. All seven rivals stay in camera range.
  const s=FROM+(t%60)*(TO-FROM)/60;
  for(let i=0;i<ps.length;i++){
    const p=ps[i];
    p.s=s+[0,8,11,18,24,30,37,48][i]+(i?1.2*Math.sin(.51*t+i):0);
    p.x=[0,-2.8,2.7,.1,-3.3,3.8,1.3,-1.7][i]+.6*Math.sin(.71*t+.9*i);
    p.v=(TO-FROM)/60;p.steer=.21*Math.cos(.71*t+.9*i);
    p.brake=i>0&&((t+i)%14<1);p.boost=i>0&&((t+i)%14>12);
  }
  return ps;
}
function rnd(x){return Math.round(x*100)/100}
export function stats(times){
  if(!times.length)return null;
  const a=times.slice().sort((x,y)=>x-y), n=a.length;
  const med=(a[(n-1)>>1]+a[n>>1])*.5;
  const p95=a[Math.ceil(.95*n)-1];
  return {frames:n,medianFPS:rnd(1000/med),meanFPS:rnd(n*1000/a.reduce((s,x)=>s+x,0)),
    p95ms:rnd(p95),maxMs:rnd(a[n-1]),over50ms:a.filter(x=>x>50).length,
    withinTarget:1000/med>=55&&p95<=25};
}
export class Bench{
  constructor(seconds,backend){
    this.seconds=seconds;this.backend=backend;this.t0=null;this.last=null;this.intervals=[];this.drawing=[];
    this.secondsRun=0;this.history=[];this.peakCalls=0;
  }
  sample(now,width,height,calls){
    if(this.last===null)this.t0=now;
    else if(now>this.last)this.intervals.push(now-this.last);
    else return false;
    this.last=now;this.secondsRun=(now-this.t0)/1000;
    const px=width+'×'+height;
    if(this.history.at(-1)?.px!==px)this.history.push({s:rnd(this.secondsRun),px});
    this.peakCalls=Math.max(this.peakCalls,calls||0);
    return this.secondsRun>=this.seconds;
  }
  drawCost(ms){if(ms>=0&&this.last!==null)this.drawing.push(ms)}
  finish(reason=''){
    let sum=0;const head=[],tail=[];
    for(const d of this.intervals){
      if(sum<60000)head.push(d);
      sum+=d;
      if(sum>this.secondsRun*1000-60000)tail.push(d);
    }
    const total=stats(this.intervals),first=stats(head),last=stats(tail);
    const cost=this.drawing.slice().sort((x,y)=>x-y);
    const scriptMs=cost.length?{samples:cost.length,median:rnd(cost[(cost.length-1)>>1]),p95:rnd(cost[Math.ceil(.95*cost.length)-1])}:null;
    const complete=!reason&&this.secondsRun>=this.seconds;
    const eligible=complete&&this.seconds===900&&this.backend==='WebGL 2'&&!!total;
    return {build:'0.9',mode:'local-render',dateUTC:new Date().toISOString(),renderer:this.backend,
      cars:8,routeMetres:[FROM,TO],requestedSeconds:this.seconds,measuredSeconds:rnd(this.secondsRun),
      complete,reason,scriptMs,buffers:this.history,peakDrawCalls:this.backend==='WebGL 2'?this.peakCalls:null,
      total,first60s:first,last60s:last,frameBudgetMet:eligible?[first,last,total].every(a=>a?.withinTarget):null};
  }
}
