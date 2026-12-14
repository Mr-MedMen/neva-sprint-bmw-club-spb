import {arcadeMount} from './modules.js';
import {lightShow} from './lights.js';
import * as T from './three.module.js';
import {items} from './items.js';
import {nearby,decal} from './badges.js';
import {center} from './course.js';

// Mesh assets are shared by all cars, laps and rematches.
const cache=new Map();
function asset(key,make){if(!cache.has(key))cache.set(key,make());return cache.get(key)}
const solid=(color,lit=false)=>asset(color+':'+lit,()=>lit?
  new T.MeshBasicMaterial({color,toneMapped:false,side:T.DoubleSide}):
  new T.MeshStandardMaterial({color,roughness:.27,metalness:.59,side:T.DoubleSide}));
function add(g,geometry,mat,x=0,y=0,z=0){
  const m=new T.Mesh(geometry,mat);m.position.set(x,y,z);g.add(m);return m;
}
function box(g,mat,x,y,z,w,h,d){
  const m=add(g,asset('box',()=>new T.BoxGeometry()),mat,x,y,z);
  m.scale.set(w,h,d);return m;
}
function ring(g,mat,y,r,thin=.06){
  const m=add(g,asset('ring'+thin,()=>new T.RingGeometry(1-thin,1,44)),mat,0,y,0);
  m.rotation.x=-Math.PI*.5;m.scale.setScalar(r);return m;
}
function plate(id){
  return asset('plate'+id,()=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=192;
    const c=canvas.getContext('2d');c.scale(8,8);decal(c,id);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    return new T.MeshBasicMaterial({map,transparent:true,alphaTest:.2,side:T.DoubleSide,toneMapped:false});
  });
}
function terrain(g,id){
  const ramp=id==='ramp',color=items[id].color;
  const mat=asset('surface'+id,()=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=384;
    const c=canvas.getContext('2d');c.translate(192,192);
    if(ramp){
      c.fillStyle='#132230';c.fillRect(-192,-192,384,384);
      for(let j=-192;j<=192;j+=9){c.fillStyle='#40576a';c.fillRect(-192,j,384,2)}
      for(const x of [-185,157]){
        c.fillStyle='#ffae37';c.fillRect(x,-192,28,384);
        for(let j=-192;j<=192;j+=48){c.fillStyle='#1b1b1e';c.fillRect(x,j,28,26)}
      }
      c.lineWidth=24;c.strokeStyle=color;
      for(let i=0;i<3;i++){c.beginPath();c.moveTo(-124,103*i-73);c.lineTo(0,103*i-155);c.lineTo(124,103*i-73);c.stroke()}
    }else{
      const oil=id==='oil';
      for(let j=0;j<7;j++){
        c.beginPath();
        for(let k=0;k<88;k++){
          const a=k*Math.PI/44,r=161+12*Math.sin(a*7)+9*Math.cos(a*11)+(oil?2:11)*Math.cos(a*35)-j*(oil?7:10);
          c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
        }
        c.closePath();
        c.fillStyle=(oil?['#aa86fa','#3568bb','#0a1c31','#412782','#132c42','#163343','#09152b']:['#ffa870','#533e39','#11151e','#373239','#241b24','#160f14','#060708'])[j];c.fill();
      }
      c.strokeStyle=oil?'#49d4da':'#fb824c';c.lineWidth=4;
      for(const s of [-1,1]){c.beginPath();c.ellipse(0,0,85,110,-.5,s*1.6-.36,s*1.6+.47);c.stroke()}
      c.translate(-43,-43);c.scale(3.6,3.6);decal(c,id);
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return new T.MeshBasicMaterial({map,alphaTest:.5,side:T.DoubleSide,toneMapped:false});
  });
  const tile=add(g,asset('plane',()=>new T.PlaneGeometry()),mat);
  tile.scale.set(ramp?4.7:3.85,ramp?5.3:4.7,1);
  tile.rotation.x=-Math.PI/2+(ramp?.118:0);tile.position.set(0,ramp?.35:.044,ramp?2.54:0);
  if(ramp)box(g,solid(color,true),0,.317,0,4.7,.62,.1);
}
export function token(id){
  const g=new T.Group();
  if(items[id].slot==='hazard')terrain(g,id);
  else{
    const ink=solid(items[id].color,true);
    const gem=add(g,asset('plane',()=>new T.PlaneGeometry()),plate(id),0,1.3,0);
    gem.scale.setScalar(1.86);
    ring(g,ink,.055,1.09);
    ring(g,ink,.05,.79,.028);
  }
  return g;
}

export function mount(id,body=[2.4,.95,1.385,-.631,.56]){
  const [length,width,height,front,rear]=body;
  const spec=items[id],g=new T.Group(),chrome=solid('#566b80'),dark=solid('#182633'),light=solid(spec.color,true);
  const cone=asset('cone',()=>new T.ConeGeometry(1,1,8));
  if(spec.slot==='weapon')return arcadeMount(id,body);
  if(id==='shield'){
    const m=add(g,asset('orb',()=>new T.SphereGeometry(1,24,16)),asset('field',()=>new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:'varying float facing;void main(){vec4 p=modelViewMatrix*vec4(position,1.);facing=abs(dot(normalize(normalMatrix*normal),normalize(p.xyz)));gl_Position=projectionMatrix*p;}',
      fragmentShader:'varying float facing;void main(){gl_FragColor=vec4(.19,.81,1.,.026+.6*pow(1.-facing,3.));}'
    })),0,.66,0);
    m.scale.set(1.32,1.27,2.95);
  }else for(const side of [-1,1]){
    if(id==='heavy'||id==='repair'){
      box(g,dark,side*(width+.04),.49,0,.12,.43,2.03);
      box(g,light,side*(width+.112),.44,.03,.025,.048,1.94);
      box(g,light,side*.64,.38,length+.018,.51,.063,.078);
    }else if(id==='horns'||id==='fork'){
      const m=add(g,cone,light,side*.81,.65,-length-.22);m.scale.set(.15,.96,.15);
      m.rotation.x=id==='horns'?-.81:-1.55;m.rotation.z=-side*.19;
      box(g,chrome,side*.8,.45,-length+.15,.25,.25,.51);
      if(id==='fork')box(g,light,side*.48,.6,-length-.25,.055,.085,.96);
    }else if(id==='spikes'){
      for(const z of [length*front,length*rear]){
        const m=add(g,cone,light,side*(width+.09),.36,z);m.scale.set(.172,.405,.172);m.rotation.z=-side*Math.PI/2;
      }
    }else if(id==='jets'){
      g.position.z=length-2.4;
      box(g,dark,side*.86,.74,2.22,.35,.32,.6);
      const m=add(g,cone,light,side*.86,.74,2.72);m.scale.set(.14,.46,.14);m.rotation.x=1.57;
    }
  }
  return g;
}

export function equipment(scene){
  const pool=new Map(),used=new Map(),effects=lightShow(scene);
  function take(id){
    const i=used.get(id)||0;used.set(id,i+1);
    if(!pool.has(id))pool.set(id,[]);
    const a=pool.get(id);
    if(!a[i]){a[i]=token(id);scene.add(a[i])}
    a[i].visible=true;return a[i];
  }
  function draw(racers,players,s,time,hide,lap=0){
    used.clear();
    for(const a of pool.values())for(const g of a)g.visible=false;
    if(hide){effects.draw(racers,players,s,time,true);return}
    if(!players[0]?.showcase)nearby(s,208,(id,d,x,spec)=>{
      if(d<s-.12&&spec.slot!=='hazard')return;
      const g=take(id);g.position.set(center(d)+x,0,-d);
      g.rotation.y=-Math.atan((center(d+1)-center(d-1))*.5);
      if(spec.slot!=='hazard'){
        g.children[0].rotation.z=0;g.children[0].position.y=1.32+.14*Math.sin(time*3+x);
        g.children[0].rotation.y=.26*Math.sin(time*2.35+x);
      }
    },lap);
    for(const p of players){
      const a=racers.get(p.id);if(!a)continue;
      const slots=[p.weapon,p.armor==='shield'&&!p.shieldHp?'':p.armor,p.nose,p.wheels,p.jet];
      const key=slots.join('/');
      if(a.build!==key){
        if(a.gear)a.g.remove(a.gear);
        a.build=key;a.gear=new T.Group();a.g.add(a.gear);
        for(const id of slots)if(items[id])a.gear.add(mount(id,a.car.userData.bodySize));
      }
      a.gear.position.y=(p.air||0)+(p.wheels==='big'?.08:0);
      a.gear.rotation.x=a.car.rotation.x;
      if(p.shot&&a.shot!==p.shot){a.shot=p.shot;a.fired=time}
      if(p.weapon){
        const age=a.fired!=null&&p.shotKind===p.weapon?time-a.fired:Infinity;
        a.gear.children[0].userData.animate(time,age);
      }
      if(p.jet==='jets'){
        const pods=a.gear.children.at(-1);
        for(let i=1;i<pods.children.length;i+=2){
          const flame=pods.children[i];flame.scale.y=p.air>0?1.18:.25;
          flame.position.z=2.49+flame.scale.y*.5;
        }
      }
    }
    effects.draw(racers,players,s,time,hide);
  }
  function reset(){
    for(const a of pool.values())for(const g of a)g.visible=false;
    effects.reset();
  }
  return {draw,reset};
}
