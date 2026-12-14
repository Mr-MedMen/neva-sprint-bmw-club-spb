// Choreography in the local coordinates of the struck car. The simulation owns HP.
import {items} from './items.js';
const {sin,cos,PI}=Math,tau=PI*2,clamp=x=>Math.min(1,Math.max(0,x));
const rnd=i=>.5+.5*sin(i*2.3478+78.47+i*i*.137);
export const reactions={
 pulse:[.13,.46,'Три оранжевые волны расходятся по крышке багажника.'],
 comet:[.41,1.85,'По корме бегут языки огня. За машиной тянется дым и летят угли.'],
 scatter:[.22,.84,'В обе стороны из-под крыльев разлетаются золотые пластины.'],
 arc:[.04,.87,'Синие разряды бегут с крыши к колёсам обеих задетых машин.'],
 ray:[.05,.71,'Розовая вспышка оставляет диагональный след на кузове.'],
 nova:[.21,1.05,'Розовые кольца подхватывают машину снизу и расходятся по высоте.'],
 frost:[.39,1.81,'Кузов покрывается ледяной коркой. Из неё вырастают кристаллы и рассыпаются в снег.'],
 drain:[0,1.13,'Окраска темнеет. Две спирали вытягивают фиолетовые частицы энергии.'],
 echo:[0,1.21,'За машиной остаются три световых контура и вертикальные волны.']
};
export function timeline(){
  const cars=new Map();
  return {reset:()=>cars.clear(),sample(p,now){
    let state=cars.get(p.id);
    if(!state){state={serial:p.impactN||0,live:new Map()};cars.set(p.id,state)}
    if(p.dead>0||p.invuln>0){
      state.serial=p.impactN||0;state.live.clear();
      return p.dead>0?{id:'death',t:1-p.dead,color:'#ff6327',weight:1}:{id:'revive',t:2-p.invuln,color:'#65f6ff',weight:1};
    }
    if(p.impactN&&p.impactN!==state.serial){
      // Preserve mixed hits that arrive together in one server snapshot.
      const added=p.impactN-state.serial;state.serial=p.impactN;
      for(const id of (p.impactLog?.length?p.impactLog.slice(-added):[p.impact])){
        if(!reactions[id])continue;
        state.live.delete(id);
        state.live.set(id,now);
      }
    }
    let top;
    for(const [id,start] of state.live){
      const def=reactions[id],t=now-start-def[0],u=t/def[1];
      if(u>=1){state.live.delete(id);continue}
      if(u<0)continue;
      top={id,t,u,color:items[id].color,weight:Math.min(1,.32+u*7,(1-u)*4),under:top};
    }
    return top;
  }};
}
export function paintImpact(f,out,origin,yaw=0,size=[2.4,.95,1.4]){
  if(f.under)paintImpact(f.under,out,origin,yaw,size);
  const [L,W,H]=size,[x,y,z]=origin,cs=cos(yaw),sn=sin(yaw);
  const {id,t,u,color:c,weight:w}=f;
  const white='#fffcef',ice='#d7ffff',hot='#ffb526';
  const at=(a,b,d)=>[x+a*cs+d*sn,y+b,z+d*cs-a*sn];
  const line=(a,b,r,col=c)=>out.line(at(...a),at(...b),r,col);
  const shard=(a,b,r,col=c)=>out.shard(at(...a),at(...b),r,col);
  const puff=(a,r,col,alpha,mode=0)=>out.puff(at(...a),r,col,alpha,mode);
  function ring(a,b,d,r,thick,col,vertical=false,start=0,len=tau,n=28){
    const p=v=>[a+r*cos(v),b+(vertical?r*sin(v):0),d+(vertical?0:r*sin(v))];
    for(let i=0;i<n;i++)line(p(start+len*i/n),p(start+len*(i+1)/n),thick,col);
  }
  function sparks(n,age,reach,col){
    for(let i=0;i<n;i++){
      const a=i*2.4,s=reach*(.42+.69*rnd(i)),h=rnd(i+7)*reach;
      const pos=q=>[s*q*cos(a),Math.max(.09,.8+h*q-4*q*q),s*q*sin(a)+1.2];
      line(pos(age*.94),pos(age+.046),.027*(1-age),i%4?col:white);
    }
  }
  if(id==='death'){
    const a=clamp(t),r=Math.sqrt(a);
    ring(0,.15,0,.7+5*r,.14*(1-a)**3,'#ffb553');
    puff([0,.84,0],7*(1-a),'#fff3af',clamp(1-4*a));
    for(let i=0;i<27;i++){
      const angle=i*2.4,b=rnd(i),d=r*(.4+2.6*b),q=[d*cos(angle),.47+r*(1.1+2.2*rnd(i+6)),d*sin(angle)];
      puff(q,(1.5+2*r)*(.69+.65*b),'#342e39',clamp(a*6)*(1-a)*.96,2);
      puff([q[0],q[1]-.3,q[2]+.35],(2+2*r)*(.49+.76*b),hot,clamp(1-a*(1.25+b)),1);
      const h=Math.max(.08,.7+(4+3*b)*a-7*a*a),v=(2+4*b)*a;
      shard([v*cos(angle),h,v*sin(angle)],[v*cos(angle)+.35*sin(16*a+i),h+.36*cos(28*a+i),v*sin(angle)+.28],.16*(1-a),i%3?'#392d3a':hot);
    }
    sparks(66,a,6.6,hot);return;
  }
  if(id==='revive'){
    const lum=.5+.5*cos(t*5*PI);
    ring(0,.095,0,2.64,.019+.032*lum,c,false,t*4,5.3);
    for(let j=0;j<2;j++){
      const f=(t*1.35+.5*j)%1;
      ring(0,.08+f*2.22,0,2.54-f*.93,.04*(1-f),j?ice:c,false,t*4+j*PI,4.4);
    }
    for(let i=0;i<14;i++){
      const a=i*2.4,b=(t+rnd(i))%1;
      line([1.32*cos(a),b*1.5,2.6*sin(a)],[1.32*cos(a),b*1.5+.26,2.6*sin(a)],.022*(1-b),ice);
    }
    return;
  }
  puff([0,.84,L],2.65,c,.24*w);
  switch(id){
    case 'pulse':
      for(let j=0;j<3;j++){
        const a=clamp((u-.17*j)*1.5);
        ring((j-1)*.52,.8+.17*(j%2),L+.23*a,.1+.93*a,.052*(1-a),j===1?white:c,true);
      }
      sparks(14,u,2.4,hot);break;
    case 'comet':
      for(let i=0;i<24;i++){
        const a=(t*(1.65+rnd(i))+.613*i)%1,b=rnd(i+7);
        const dx=(b-.5)*1.96+.12*sin(16*a+i);
        const q=[dx, .79+a*(1.65+b*1.04),L-.62+a*1.66];
        if(i%2)puff([dx,1.4+a*1.76,L+a*2.2],.85+a*1.15,'#413b48',.65*w*(1-a),2);
        puff(q,(.95+.97*b)*(1-.66*a)*w,hot,w*(1-a*a),1);
        line([dx,q[1],q[2]],[dx+.055,q[1]+.19,q[2]+.15],.018*w,hot);
      }
      break;
    case 'scatter':
      for(let i=0;i<38;i++){
        const s=i%2?-1:1,b=rnd(i+4),v=u*(.9+2.5*b),h=Math.max(.12,.6+u*(2+5*rnd(i))-5.5*u*u);
        const x=s*(.76+v),z=L-.77+2*u*rnd(i+12),a=t*12+i;
        shard([x,h,z],[x+s*.62*cos(a),h+.62*sin(a),z+.23],.13*w,i%3?c:white);
      }
      break;
    case 'arc':
      for(let i=0;i<7;i++){
        let last=[0,H+.05,.3];
        for(let j=1;j<=10;j++){
          const a=j/10,k=34*i+j+Math.floor(t*22)*71;
          const q=[(i%2?1:-1)*Math.min(1.16,2.1*a)+.52*(rnd(k)-.5),H+.25-1.42*a**2+.48*(rnd(k+8)-.5),.35+((i%3?L:-L)+.22)*a+.33*rnd(k+9)];
          line(last,q,.034*w,i%3?c:ice);last=q;
        }
        puff(last,.97,c,w);
      }
      break;
    case 'ray': {
      const q=[.32,.93,L+.1];
      line([-.95,.19,L+.1],[.96,1.32,L+.1],.052*w,c);
      line([.96,1.32,L+.1],[-.73,H+.07,-.72],.043*w,c);
      for(let i=0;i<8;i++){
        const a=i*PI/4,v=(i%2?.63:i%4?1.37:2.55)*w;
        shard(q,[q[0]+v*cos(a),q[1]+v*sin(a),q[2]+.04],.069*w,i%2?c:white);
      }
      puff(q,2.16,c,.86*w);sparks(20,u,2.95,c);break;
    }
    case 'nova':
      for(let i=0;i<4;i++){
        const b=clamp((u-i*.11)*1.49);
        if(b===0||b===1)continue;
        for(let j=0;j<6;j++)ring(0,.13+2.3*b,0,2.38+1.31*b,.077*(1-b),i===2?'#ffd0ed':c,false,j*PI/3+u*3,.89,5);
      }
      break;
    case 'frost':
      for(let i=0;i<34;i++){
        const b=rnd(i),a=i*2.4,r=Math.min(1,t*3),fall=clamp((u-.75)*4);
        const x=W*cos(a)*(.72+.32*b),z=L*sin(a)*.936,h=(Math.abs(z)<1?H:.89)-.17;
        const height=(.35+.69*b)*r;
        const q=[x*(1+fall),h+fall*(.87-1.27*fall),z+fall];
        shard(q,[q[0]+x*.31,q[1]+height,q[2]+.15],(.085+.102*b)*w,i%3===0?ice:i%2?'#51acff':c);
        out.dot(at(1.62*cos(a+t),2.86*((b+t*.65)%1),2.91*sin(a+t)),.044*w,ice);
        if(i%4===0)puff([x,.31+.19*b,z],1.74,ice,.29*w,2);
      }
      break;
    case 'drain':
      for(let j=0;j<2;j++)for(let i=0;i<30;i++){
        const b=(i/30+t*1.16)%1,a=b*9+t*6+j*PI,r=1.48-.86*b;
        out.dot(at(r*cos(a),.62+2.54*b,1.45+r*sin(a)),(.04+.09*(1-b))*w,i%5?c:ice);
      }
      break;
    case 'echo':
      for(let i=0;i<3;i++){
        const a=(u+.33*i)%1,d=L+2.78*a,r=1.09+a*.87;
        ring(0,.69,d,r,.055*(1-a)*w,c,true);
        const outline=[[-1,.11],[-1,.95],[-.79,1.04],[-.54,H],[.54,H],[.79,1.04],[1,.95],[1,.11],[-1,.11]];
        for(let j=1;j<outline.length;j++)line([...outline[j-1],d],[...outline[j],d],.027*(1-a)*w,'#d7c4ff');
      }
      break;
  }
}
