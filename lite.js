import {timeline,paintImpact} from './impacts.js';
import {canvasEffects} from './effects.js';
import {nearLap} from './course.js';
import {nearby,decal} from './badges.js';
import {road} from './road.js';
import {sprite} from './raster.js';
import {damageStage} from './cars.js';
import {clamp} from './sim.js';
export function lite(canvas,cars) {
  const ctx=canvas.getContext('2d',{alpha:false});
  let w,h,scale,quality=1,current='',angle=2.28,drag=null,thumb;
  function size(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    scale=Math.min(2,window.devicePixelRatio||1,Math.sqrt(1820000/w/h))*quality;
    canvas.width=w*scale;canvas.height=h*scale;ctx.setTransform(scale,0,0,scale,0,0);current='';
  }
  size();window.addEventListener('resize',size);
  canvas.onpointerdown=e=>{drag=e.clientX;canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(drag!==null){angle+=(e.clientX-drag)*.011;drag=e.clientX}};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null;current=current.split('_')[0]+'_'};
  function garage(id){
    if(quality<1){quality=1;size()}
    if(current===id+'_'+angle)return;
    const mobile=w<h,short=h<=620&&!mobile;
    if(!current.startsWith(id+'_'))angle=2.28;
    current=id+'_'+angle;
    const horizon=h*(mobile?.422:short?.503:.472),cx=w*.5,cy=h*(mobile?.437:short?.51:.502);
    const r=ctx.createRadialGradient(cx,horizon,0,cx,horizon,w*.86);
    r.addColorStop(0,'#859cb9');r.addColorStop(.51,'#22344b');r.addColorStop(1,'#090d17');
    ctx.fillStyle=r;ctx.fillRect(0,0,w,h);
    for(let i=0;i<20;i++){
      ctx.fillStyle='#06132231';ctx.fillRect(i*w*.062,0,1.5,horizon);
    }
    const floor=ctx.createLinearGradient(0,horizon,0,h);
    floor.addColorStop(0,'#4e677e');floor.addColorStop(.2,'#303f52');floor.addColorStop(1,'#060b11');
    ctx.fillStyle=floor;ctx.fillRect(0,horizon,w,h-horizon);
    ctx.shadowColor='#69d1ff';ctx.shadowBlur=18;ctx.fillStyle='#cdf6ffb5';ctx.fillRect(0,horizon-6, w,2);
    ctx.fillRect(0,horizon-11,w,1);ctx.shadowBlur=0;
    ctx.beginPath();
    for(let i=-16;i<=16;i++){ctx.moveTo(cx+i*w*.028,horizon);ctx.lineTo(cx+i*w*.22,h)}
    for(let i=0;i<9;i++){let y=horizon+h*(i/12)**2;ctx.moveTo(0,y);ctx.lineTo(w,y)}
    ctx.strokeStyle='#090f202e';ctx.stroke();
    const rw=Math.min(w*(mobile?.936:short?.49:.575),h*(short?1.18:1.04)),rh=rw/2,bottom=cy+rh*.45;
    thumb=sprite(id,cars[id].color,angle,true,drag!==null);
    ctx.save();ctx.translate(cx,bottom);ctx.scale(1,-.62);ctx.globalAlpha=.12;ctx.drawImage(thumb,-rw/2,-rh,rw,rh);ctx.restore();
    ctx.save();ctx.translate(cx,cy+rh*.32);ctx.scale(rw*.56,rh*.26);
    const shadow=ctx.createRadialGradient(0,0,.2,0,0,1);shadow.addColorStop(0,'#020309e6');shadow.addColorStop(1,'#02030900');
    ctx.fillStyle=shadow;ctx.fillRect(-1,-1,2,2);ctx.restore();
    ctx.drawImage(thumb,cx-rw/2,bottom-rh,rw,rh);
  }
  const autos=new Map();
  // Keep the latest damaged sprite for each car in this race.
  const damaged=new Map(),sample=[0,25,55,96];
  function texture(p){
    const l=damageStage(p.leftDamage),r=damageStage(p.rightDamage);
    if(!(l||r))return autos.get(p.car);
    const key=l*4+r,old=damaged.get(p.car);
    if(old?.key===key)return old.image;
    const image=sprite(p.car,cars[p.car].color,0,false,false,sample[l],sample[r]);
    damaged.set(p.car,{key,image});
    return image;
  }
  const fx=canvasEffects(ctx),hits=timeline();
  function ready(players){
    fx.reset();hits.reset();
    current='';
    damaged.clear();
    for(const p of players)if(!autos.has(p.car)){
      const id=p.car,src=sprite(id,cars[id].color,0,false);
      autos.set(id,src);
      if(typeof createImageBitmap==='function'){
        try{createImageBitmap(src).then(img=>autos.set(id,img)).catch(()=>{})}catch{}
      }
    }
  }
  function draw(players,me,dt,t,elapsed=t){
    const lap=Math.max(0,Math.floor(me.s/10000));
    players=nearLap(players,me);me=players.find(p=>p.id===me.id);
    const project=road(ctx,w,h,me,t);
    nearby(me.s,180,(id,d,x,item)=>{
      if(d<me.s-.12&&item.slot!=='hazard')return;
      const pos=project(d,x);if(!pos.scale)return;
      ctx.save();ctx.translate(pos.x,pos.y);ctx.scale(pos.scale,pos.scale);
      if(item.slot==='hazard'){
        ctx.fillStyle=id==='ramp'?'#146e99':'#080a10';ctx.strokeStyle=item.color;ctx.lineWidth=.07;
        ctx.beginPath();ctx.ellipse(0,0,id==='ramp'?2.4:1.75,.45,0,0,Math.PI*2);ctx.fill();ctx.stroke();
      }
      ctx.translate(-.76,item.slot==='hazard'?-1.27:-2.1);ctx.scale(.063,.063);decal(ctx,id);ctx.restore();
    },lap);
    function paint(p){
      const effect=hits.sample(p,elapsed);
      if(p.s<me.s-3||p.s>me.s+290)return;
      const mine=p.id===me.id;
      const pos=project(p.s,p.x),rw=2.1*pos.scale,rh=rw*275/340;
      if(rw<2||rw>w*1.5)return;
      ctx.save();ctx.translate(pos.x,pos.y);
      if(!mine&&(p.finish!=null||p.status==="dnf"||p.status==="timeout")){ctx.restore();return}
      function vfx(){
        const pt=([x,y,z])=>[x*(1+.08*z),.3*z-y-.45];
        ctx.scale(pos.scale,pos.scale);
        const line=(a,b,r,col)=>{
          ctx.strokeStyle=col;ctx.lineWidth=r*2;ctx.beginPath();ctx.moveTo(...pt(a));ctx.lineTo(...pt(b));ctx.stroke();
        };
        paintImpact(effect,{line,shard:line,
          dot(a,r,col){ctx.fillStyle=col;ctx.beginPath();ctx.arc(...pt(a),r,0,7);ctx.fill()},
          puff(a,r,col,alpha,mode){
            if(r<=0||alpha<=0)return;
            const [x,y]=pt(a);ctx.save();ctx.globalAlpha=alpha;
            const g=ctx.createRadialGradient(x,y,0,x,y,r*.5);
            g.addColorStop(0,mode===1?'#ffffa0':col);g.addColorStop(.55,mode===1?'#ff602b':col+'82');g.addColorStop(1,col+'00');
            ctx.fillStyle=g;ctx.fillRect(x-r*.5,y-r*.5,r,r);ctx.restore();
          }
        },[0,0,0]);
      }
      if(p.dead>0){ctx.translate(0,-pos.scale*(p.air||0));vfx();ctx.restore();return}
      if(p.invuln>0)ctx.globalAlpha=.66+.32*Math.cos(p.invuln*5*Math.PI);
      ctx.fillStyle='#0009';ctx.beginPath();ctx.ellipse(0,-rh*.07,rw*.56,rh*.111,0,0,7);ctx.fill();
      ctx.translate(0,-pos.scale*(p.air||0));
      ctx.rotate(-p.steer*.064);
      if(p.boost&&!p.brake){
        ctx.save();
        ctx.scale(rw,rh);
        for(const side of [-1,1]){
          const x=side*.216,z=.14+.075*Math.sin(38*t+side);
          const glow=ctx.createRadialGradient(x,0,0,x,0,.2);
          glow.addColorStop(0,'#defaffef');glow.addColorStop(.24,'#009affb0');glow.addColorStop(1,'#488fff00');
          ctx.fillStyle=glow;ctx.fillRect(x-.2,-.2,.4,.4);
          const flame=ctx.createLinearGradient(0,-.074,0,z);
          flame.addColorStop(0,'white');flame.addColorStop(.5,'#38d9ffe0');flame.addColorStop(1,'#487cff00');
          ctx.fillStyle=flame;ctx.beginPath();ctx.moveTo(x-.056,-.08);
          ctx.lineTo(x+.056,-.08);ctx.lineTo(x+side*.033,z);ctx.fill();
        }
        ctx.restore();
      }
      ctx.drawImage(texture(p),-rw*.5,-rh,rw,rh);
      if(p.weapon&&rw>12){
        ctx.save();
        const r=rw*.28*(p.cooldown>0?1.13:1);
        ctx.translate(-r/2,-rh*.66-r*.5);ctx.scale(r/24,r/24);
        decal(ctx,p.weapon);ctx.restore();
      }
      if(p.brake){
        ctx.save();ctx.scale(rw,rh);
        for(const x of [-.32,.32]){
          const glow=ctx.createRadialGradient(x,-.38,0,x,-.38,.21);
          glow.addColorStop(0,'#ffbca8ba');glow.addColorStop(.18,'#ff0d0dac');glow.addColorStop(1,'#ff0d0d00');
          ctx.fillStyle=glow;ctx.fillRect(x-.21,-.59,.42,.42);
        }
        ctx.restore();
      }
      ctx.globalAlpha=1;
      if(effect){ctx.save();vfx();ctx.restore()}
      if(!mine&&rw>23){
        ctx.fillStyle='#060919';ctx.fillRect(-rw*.44,-rh-6,rw*.88,4);
        ctx.fillStyle=p.hp>40?'#6affe1':'#ff623f';ctx.fillRect(-rw*.44,-rh-6,rw*.88*p.hp/100,4);
        ctx.font='13px MR, sans-serif';ctx.textAlign='center';ctx.shadowBlur=4;ctx.shadowColor='#000';ctx.fillStyle='white';ctx.fillText(p.name,0,-rh-9);
      }
      ctx.restore();
    }
    for(const p of [...players].sort((a,b)=>b.s-a.s))if(p.id!==me.id)paint(p);
    paint(me);
    fx.draw(players,me,elapsed,project);
  }
  return {garage,ready,draw,
    resetQuality(){if(quality<1){quality=1;size()}},
    lower(){if(quality>.7){quality-=.16;size()}},report:()=>0};
}
