// World-space choreography shared between WebGL, the portable canvas and the catalogue.
// A target list is a snapshot from the match. The visual layer never applies damage.
import {center,courseLength} from './course.js';
import {items} from './items.js';
const tau=2*Math.PI,pi=Math.PI,clamp=x=>Math.max(0,Math.min(x,1));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const shift=([x,y,z],i,j,k)=>[x+i,y+j,z+k];
const noise=n=>Math.sin(731.73*n+1.93)*.5+.5;
const ivory='#fff4db',ice='#d6feff';
export const durations={pulse:.27,comet:.82,scatter:.54,arc:.51,ray:.38,nova:.81,frost:1.04,drain:.86,echo:.46,echoHit:.68};

function circle(out,p,r,color,w,vertical=false,start=0,arc=tau,steps=22){
  const pos=a=>shift(p,r*Math.cos(a),vertical?r*Math.sin(a):0,vertical?0:r*Math.sin(a));
  let prev=pos(start);
  for(let i=1;i<=steps;i++){
    const v=pos(start+i*arc/steps);
    out.line(prev,v,w,color);prev=v;
  }
}
function sparks(out,p,age,color,n=13,r=1.65){
  if(age<0||age>=1)return;
  for(let i=0;i<n;i++){
    const a=2.4*i,spread=r*(.53+noise(i)*.78);
    const pos=u=>shift(p,Math.cos(a)*spread*u,(noise(i+9)*2-.4)*u-u*u*.72,Math.sin(a)*spread*u);
    out.line(pos(age*.78),pos(age+.07),.044*(1-age),i%4?color:ivory);
  }
}
function bolt(out,a,b,t,color,seed){
  const tick=Math.floor(t*27)+seed;
  let v=a;
  for(let i=1;i<=13;i++){
    const k=i===13?0:1;
    const q=shift(mix(a,b,i/13),k*(noise(37*i+tick)-.5)*1.45,k*(noise(17*i+tick)-.35)*1.4,0);
    out.line(v,q,.09,color);out.line(v,q,.032,ice);
    if(k&&i%3===0){
      const f=shift(q,noise(i+tick)*1.7-.85,.46,-.68);
      out.line(q,f,.046,color);out.line(f,shift(f,i%2?-.74:.74,.31,-.42),.023,ice);
    }
    v=q;
  }
}
function crystal(out,p,size,color){
  for(let i=0;i<6;i++){
    const a=i*pi/3;
    out.line(p,shift(p,size*Math.cos(a),size*Math.sin(a),0),size*.104,i%2?color:ice);
  }
}
function orbit(out,p,t,color){
  for(let i=0;i<3;i++)circle(out,shift(p,0,.026+i*.019,0),.55+i*.43+Math.sin(3*t+i)*.13,
    i===1?ivory:color,.039+i*.009,false,t*1.7+i*2,5.4,24);
}
function play(out,k,t,a,targets,end){
  const b=targets[0]||end,c=items[k==='echoHit'?'echo':k].color;
  const u=t/durations[k];
  if(u>=1||t<0)return;
  switch(k){
    case 'pulse': {
      for(let j=0;j<3;j++){
        const f=(t-.036*j)/.155;
        if(f>=0&&f<1){
          const q=shift(mix(a,b,f),0,.57*Math.sin(pi*f),0);
          circle(out,q,.28+f*.23,c,.057,true,0,tau,13);out.dot(q,.13,ivory);
        }
      }
      if(targets.length)sparks(out,b,(t-.15)/.12,c,9,1.3);
      break;
    }
    case 'comet': {
      const f=t/.45;
      for(let i=0;i<19;i++){
        const h=f-i*.014;
        if(h<0||h>1)continue;
        const q=shift(mix(a,b,h),.55*Math.sin(pi*h),2.84*4*h*(1-h),0);
        out.dot(q,.40*(1-i/20),i===0?'#ffe09f':i<5?'#ff9b35':c);
        if(i>0)out.dot(shift(q,.65*(noise(i)-.5),noise(i+3)-.56,0),.085,c);
      }
      const v=(t-.45)/.37;
      if(v>=0){
        circle(out,[b[0],.22,b[2]],.4+3.1*Math.sqrt(v),c,.13*(1-v));
        sparks(out,b,v,'#ffb045',27,3.55);
        out.dot(b,.74*(1-v),c);
      }
      break;
    }
    case 'scatter': {
      const f=t/.29;
      // Independent petals diverge even on a miss. Actual hits have their own glints.
      const ranked=targets.slice().sort((x,y)=>x[0]-y[0]);
      for(let i=-2;i<=2;i++){
        const dst=ranked.length&&Math.abs(i)<=1?(ranked.length===1?(i===0?b:shift(b,i*3,0,0)):ranked[i+1]||shift(b,4.6,0,0)):shift(end,i*3.65,0,0);
        const h=f-.04*Math.abs(i);
        if(h<0||h>1)continue;
        const q=shift(mix(a,dst,h),i*1.25*Math.sin(pi*h),.7*Math.sin(pi*h),0);
        const l=shift(q,-.64,.26,.56),r=shift(q,.64,.26,.56);
        out.line(l,q,.105,c);out.line(q,r,.105,c);out.dot(q,.14,ivory);
        out.line(q,mix(a,q,.89),.047,c);
      }
      for(const q of targets)sparks(out,q,(t-.24)/.3,c,11,2.1);
      break;
    }
    case 'arc': {
      if(t<.28)bolt(out,a,b,t,c,0);
      if(t>.12&&t<.42&&targets[1])bolt(out,b,targets[1],t,c,15);
      for(const [i,q] of targets.entries())sparks(out,q,(t-.09-.1*i)/.31,c,10);
      break;
    }
    case 'ray': {
      const f=clamp(t/.065),width=.078*(1-u),dst=mix(a,b,f);
      if(t<.29){
        out.line(a,dst,width*1.75,c);out.line(a,dst,width*.52,ivory);
        out.dot(a,width*3.6,c);
      }
      if(targets.length&&t>.065){
        const l=(1-u)*1.6;
        out.line(shift(b,-l,0,0),shift(b,l,0,0),width,c);
        out.line(shift(b,0,-l,0),shift(b,0,l,0),width,ivory);
        sparks(out,b,(t-.065)/.31,c,12);
      }
      break;
    }
    case 'nova': {
      const q=shift(a,0,-.8,0);
      for(let j=0;j<3;j++){
        const f=clamp((t-j*.063)/.68);
        if(f>0&&f<1)circle(out,shift(q,0,.12*j,0),.4+22*f,j===1?'#ffcaff':c,.14*(1-f),false,0,tau,48);
      }
      for(let i=0;i<12;i++){
        const v=shift(q,18*u*Math.sin(tau*i/12),.05,18*u*Math.cos(tau*i/12));
        out.line(v,shift(v,0,(1-u)*1.25,0),.068*(1-u),c);
      }
      for(const target of targets)sparks(out,target,(t-.29)/.49,c,8);
      break;
    }
    case 'frost': {
      for(let i=0;i<16;i++){
        const f=t/.51-i*.024;
        if(f<0||f>1)continue;
        const angle=i*1.19+t*7;
        const q=shift(mix(a,b,f),.76*Math.sin(angle),.64+.57*Math.cos(angle),0);
        if(i%3===0)crystal(out,q,.37,c);else out.dot(q,.1,ice);
      }
      if(targets.length&&t>.47){
        for(let i=0;i<7;i++){
          const a=t*3+i*tau/7;
          crystal(out,shift(b,1.46*Math.cos(a),.3+.67*Math.sin(i*3),1.8*Math.sin(a)),.52*Math.sin((u-.45)*5.7),c);
        }
      }
      break;
    }
    case 'drain': {
      if(!targets.length){
        for(let j=0;j<2;j++)circle(out,a,.84*(1-u),c,.04,true,5*t+pi*j,2.48,10);
        break;
      }
      for(let i=0;i<24;i++){
        const f=t/.56-.022*i;
        if(f<0||f>1)continue;
        const theta=f*13+pi*(i%2),r=.95*Math.sin(pi*f);
        const q=shift(mix(b,a,f),r*Math.sin(theta),r*Math.cos(theta)+.4,0);
        out.dot(q,i%4?.092:.15,i%4?c:'#f9ceff');
      }
      if(t>.5)circle(out,a,.16+(1-u)*2,c,.085,true);
      break;
    }
    case 'echo': {
      const q=mix(a,b,clamp(u*2));
      if(u<.5)circle(out,q,.25+.65*u,c,.08,true);
      else circle(out,b,1.9*(u-.5),c,.086);
      break;
    }
    case 'echoHit': {
      for(let i=0;i<4;i++){
        const f=clamp(u*1.42-.13*i);
        if(f>0&&f<1)circle(out,[b[0],.1+f*3.2,b[2]],1+1.34*f,c,.106*(1-f),false,t*8+i,5.8);
      }
      sparks(out,b,u,c,21,2.58);
      break;
    }
  }
}

export function sequencer(){
  const last=new Map(),events=[];
  const point=p=>[center(p.s)+p.x,(p.air||0)+1.04,-p.s];
  function draw(out,players,s,time,emitter){
    const read=id=>players.find(p=>p.id===id);
    function pad(d,x){
      d-=Math.round((d-s)/courseLength)*courseLength;
      return [center(d)+x,.087,-d];
    }
    for(const p of players){
      const prev=last.get(p.id);
      if(p.trap>0){
        const q=pad(p.trapS,p.trapX);
        if(Math.abs(q[2]+s)<136)orbit(out,q,time,items.echo.color);
      }
      if(prev&&p.shot&&prev.shot!==p.shot&&durations[p.shotKind]){
        events.push({id:p.id,k:p.shotKind,start:time,ids:p.targets?.slice()||[p.target].filter(Boolean),
          padS:p.trapS,padX:p.trapX});
      }
      if(prev&&p.echoN&&prev.echo!==p.echoN)events.push({id:p.id,k:'echoHit',start:time,ids:[p.echoTarget],
        padS:p.trap>0?prev?.padS:p.trapS,padX:p.trap>0?prev?.padX:p.trapX});
      last.set(p.id,{shot:p.shot,echo:p.echoN,padS:p.trapS,padX:p.trapX});
    }
    for(let i=events.length-1;i>=0;i--){
      const e=events[i],t=time-e.start,p=read(e.id);
      if(!p||t>=durations[e.k]||t<0){events.splice(i,1);continue}
      const targets=e.ids.map(read).filter(Boolean).map(point);
      if((e.k==='echo'||e.k==='echoHit')&&Number.isFinite(e.padS))targets[0]=pad(e.padS,e.padX);
      if(e.k==='echoHit'&&!targets.length)continue;
      if(Math.abs(p.s-s)>165&&e.k!=='echoHit')continue;
      if(e.k==='echoHit'&&Math.abs(targets[0][2]+s)>165)continue;
      const a=emitter?.(p)||shift(point(p),0,.61,1.85);
      const d=p.s+({arc:16,scatter:28,ray:72,comet:38}[e.k]||26);
      play(out,e.k,t,a,targets,[center(d)+p.x,1.05,-d]);
    }
  }
  return {draw,reset(){events.length=0;last.clear()}};
}

// One portable projection of the same rings, petals, lightning and crystal paths.
export function canvasEffects(ctx){
  const seq=sequencer();
  return {reset:seq.reset,draw(players,me,time,project){
    const toScreen=([x,y,z])=>{
      const q=project(-z,x-center(-z));q.y-=y*q.scale;return q;
    };
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
    seq.draw({
      line(a,b,r,color){
        const u=toScreen(a),v=toScreen(b);if(!u.scale||!v.scale)return;
        ctx.strokeStyle=color;ctx.lineWidth=Math.max(.6,Math.min(14,r*(u.scale+v.scale)));
        ctx.beginPath();ctx.moveTo(u.x,u.y);ctx.lineTo(v.x,v.y);ctx.stroke();
      },
      dot(p,r,color){
        const q=toScreen(p);if(!q.scale)return;
        ctx.fillStyle=color;ctx.beginPath();ctx.arc(q.x,q.y,Math.max(.5,r*q.scale),0,tau);ctx.fill();
      }
    },players,me.s,time);
    ctx.restore();
  }};
}
