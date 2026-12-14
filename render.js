import {probes} from './probes.js';
import {bodyLight} from './coating.js';
import {nearLap} from './course.js';
import {equipment} from './gear.js';
import {makeWake} from './wake.js';
import {wetStreet} from './weather.js';
import * as T from './three.module.js';
import {makeCar} from './cars.js';
import {makeTrack} from './track.js';
import {center,clamp} from './sim.js';

function environment(road=false){
  // Unpack a small, prefiltered HDR light probe baked locally in Blender Cycles.
  const w=256,h=128,src=atob(probes[Number(road)]);
  const data=new Uint16Array(w*h*4);
  for(let i=0;i<src.length;i+=4){
    const scale=2**(src.charCodeAt(i+3)-136);
    for(let k=0;k<3;k++)data[i+k]=T.DataUtils.toHalfFloat(src.charCodeAt(i+k)*scale);
    data[i+3]=T.DataUtils.toHalfFloat(1);
  }
  const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType);
  tex.flipY=true;
  tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true;
  return tex;
}
function lights(scene,env,race=false){
  scene.environment=env;scene.environmentIntensity=race?.46:.58;
  const hemi=new T.HemisphereLight(0xd2e3ff,0x51566a,race?.36:.45);
  const a=new T.DirectionalLight(race?0xffc48d:0xffefe3,race?1.58:2.1);
  a.position.set(-5,7,-4);
  const b=new T.DirectionalLight(race?0x99bfff:0xc9dcff,race?.59:.97);
  b.position.set(6,4,2);
  scene.add(hemi,a,b);
  if(!race){
    const fill=new T.DirectionalLight(0xffe6c6,.64);
    fill.position.set(-5,2,7);
    scene.add(fill);
  }
}
function studio(scene){
  scene.background=new T.Color(0x111726);
  const planeVertex=`
    varying vec2 point;
    varying vec3 worldPoint;
    void main(){
      point=position.xy;
      worldPoint=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.);
    }`;
  // The same coved wall drives the diffuse wash and its soft floor reflection.
  const wallLight=`
    float squared(float a) { return a*a; }
    float softbox(float x,float y,float a,float b) {
      float panel=abs(x-2.2*sin(y*.074));
      return (1.-smoothstep(a,b,panel))*exp(-squared((y-1.6)*.53));
    }
    vec3 wall(vec2 p,float softness){
      float x=p.x,y=max(p.y,0.);
      float seam=abs(abs(x)-9.8);
      float wash=softbox(x,y,3.8,11.);
      vec3 col=vec3(.047,.065,.096)+vec3(.092,.132,.179)*wash;
      col+=vec3(.11,.145,.20)*exp(-squared((x+4.4)*.22)-squared((y-4.1)*.43));
      col+=vec3(.15,.102,.056)*exp(-squared((x-8.5)*.24)-squared((y-2.)*.55));
      col+=vec3(.205,.251,.29)*exp(-seam*1.25)*exp(-squared((y-3.5)*.32));
      col-=vec3(.024,.031,.044)*smoothstep(9.8,10.05,abs(x));
      float strip=(1.-smoothstep(.035,.075+softness,seam))*smoothstep(.24,.57,y)*
        (1.-smoothstep(7.7,8.2,y));
      col+=vec3(.43,.45,.46)*strip;
      float base=1.-smoothstep(.04,.31+softness,abs(y-.08));
      col+=vec3(.14,.20,.27)*base*exp(-abs(x)*.082);
      // Concrete bays, inset amber rails and a continuous rim of studio light.
      float rib=abs(fract(x*.57)-.5);
      col*=.82+.14*smoothstep(.02,.08,rib);
      col+=vec3(.24,.34,.52)*exp(-abs(y-1.42)*2.5);
      float side=abs(abs(x)-5.8);
      col+=vec3(.68,.85,1.)*exp(-side*2.7);
      float blade=abs(abs(x)-5.8+.28*(y-2.));
      col+=vec3(.84,.9,1.)*(1.-smoothstep(.04,.085+softness,blade))*smoothstep(.38,.48,y);
      col+=vec3(.98,.58,.21)*exp(-abs(y-.55)*26.)*smoothstep(.3,1.7,abs(x));
      return col;
    }`;
  const backWall=new T.Mesh(new T.PlaneGeometry(120,40),new T.ShaderMaterial({
    vertexShader:planeVertex,
    fragmentShader:`
      varying vec2 point;
      ${wallLight}
      void main(){
        gl_FragColor=vec4(wall(vec2(point.x,point.y+18.),0.),1.);
      }`
  }));
  backWall.position.set(0,18,-15);
  const floor=new T.Mesh(new T.PlaneGeometry(140,32),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{carAngle:{value:0}},
    vertexShader:planeVertex,
    fragmentShader:`
      uniform float carAngle;
      varying vec3 worldPoint;
      ${wallLight}
      void main(){
        vec2 p=worldPoint.xz;
        vec3 look=normalize(worldPoint-cameraPosition);
        float wallDepth=max(-look.z,.01);
        float t=clamp((p.y+15.)/wallDepth,0.,95.);
        vec2 reflected=vec2(p.x+look.x*t,-look.y*t);
        float r2=dot(p,p);
        vec2 keyDistance=(p-vec2(-1.6,-.7))*vec2(.16,.15);
        vec2 rimDistance=(p-vec2(4.,-4.3))*vec2(.21,.22);
        float key=exp(-dot(keyDistance,keyDistance));
        float rim=exp(-dot(rimDistance,rimDistance));
        vec3 col=vec3(.051,.065,.087)+vec3(.13,.159,.186)*key+vec3(.068,.056,.041)*rim;
        col+=wall(reflected,.48)*(.08+.27*pow(1.-abs(look.y),3.))*exp(-t*.015);
        vec2 local=mat2(cos(carAngle),sin(carAngle),-sin(carAngle),cos(carAngle))*p;
        float contact=exp(-dot(local*vec2(.88,.52),local*vec2(.88,.52)));
        float grain=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
        float radius=length(p);
        col+=vec3(.095,.128,.16)*exp(-abs(radius-3.49)*3.);
        col+=vec3(.45,.64,.87)*(1.-smoothstep(.008,.025,abs(radius-3.49)));
        col+=vec3(.89,.42,.14)*(1.-smoothstep(.01,.04,abs(radius-3.62)))*step(.26,sin(atan(p.y,p.x)*8.));
        col*=1.-.66*contact;
        col+=(grain-.5)*.018;
        col=mix(col,wall(vec2(p.x,0.),0.),1.-smoothstep(0.,2.8,p.y+15.));
        float mirror=.31*exp(-r2*.037)*(.63+.37*pow(1.-abs(look.y),2.));
        gl_FragColor=vec4(col,1.-mirror);
      }`
  }));
  floor.rotation.x=-Math.PI/2;floor.position.z=1;floor.renderOrder=10;
  scene.add(backWall,floor);
  return floor.material.uniforms.carAngle;
}

function spill(){
  const m=new T.Mesh(new T.PlaneGeometry(6.6,9.5),new T.ShaderMaterial({
    uniforms:{ink:{value:new T.Color()},intensity:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec2 v;uniform vec3 ink;uniform float intensity;
      void main(){
        vec2 p=(v-.5)*2.;
        float glints=fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
        float d=dot(p,p);
        float r=.57+.28*cos(p.x*11.)+.18*sin(p.y*137.+glints*7.);
        gl_FragColor=vec4(ink,(1.-smoothstep(.06,1.,d))*intensity*r);
      }`
  }));
  m.rotation.x=-Math.PI*.5;m.position.set(0,.039,1);m.renderOrder=12;return m;
}
function contact(){
  const m=new T.Mesh(new T.PlaneGeometry(3.35,6.45),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){vec2 a=abs(2.*v-1.);gl_FragColor=vec4(.001,.003,.009,.87*(1.-smoothstep(.24,1.,pow(pow(a.x,4.)+pow(a.y,4.),.25))));}'
  }));m.rotation.x=-Math.PI/2;m.position.y=.018;m.renderOrder=11;return m;
}
export function makeView(canvas,cars) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  const showroom=new T.Scene(),race=new T.Scene(),cam=new T.PerspectiveCamera(45,1,.08,1000);
  const env=environment();lights(showroom,env);lights(race,environment(true),true);
  const floorAngle=studio(showroom);
  let move=null,angle=2.28,drag=null,spin=0,id=-1,stand=null,mirror=null,quality=1;
  let aspect,portrait,w,h;
  const models=new Map(),racers=new Map();
  function model(n){
    if(!models.has(n)){
      const car=makeCar(n,cars[n].color);bodyLight(car);models.set(n,car);
    }
    return models.get(n);
  }
  function size(){
    w=canvas.clientWidth;h=canvas.clientHeight;aspect=w/h;portrait=aspect<1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2,Math.sqrt(1760000/(w*h)))*quality);
    renderer.setSize(w,h,false);cam.aspect=aspect;
  }
  size();window.addEventListener('resize',size);
  canvas.onpointerdown=e=>{drag=e.clientX;canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(drag!==null){spin=(e.clientX-drag)*.009;angle+=spin;drag=e.clientX}};
  canvas.onpointercancel=canvas.onlostpointercapture=canvas.onpointerup=()=>drag=null;
  function show(n){
    if(n===id)return;
    if(stand){showroom.remove(stand,mirror);stand.clear();mirror.traverse(o=>{if(o.isInstancedMesh)o.dispose()});mirror.clear()}
    id=n;angle=2.28;spin=0;stand=new T.Group();mirror=new T.Group();
    const auto=model(n);bodyLight(auto);auto.userData.wheelScale?.(1);auto.position.set(0,0,0);auto.rotation.set(0,0,0);
    auto.userData.update(0,0,false,0,false,0);
    stand.add(auto);mirror.add(auto.clone());mirror.scale.y=-1;showroom.add(stand,mirror);
  }
  function garage(n,dt,time){
    if(quality<1){quality=1;size()}
    show(n);
    if(drag===null){angle+=spin;spin*=Math.exp(-dt*5.2)}
    stand.rotation.y=mirror.rotation.y=floorAngle.value=angle+.045*Math.sin(time*.52);
    const shortLandscape=!portrait&&h<=620;
    cam.fov=portrait?40:32;cam.updateProjectionMatrix();
    const span=portrait?(2.58*model(n).userData.bodySize[0]+.72)/aspect:Math.max(shortLandscape?5.55:4.85,10.2/aspect);
    const dist=span/(2*Math.tan(cam.fov*Math.PI/360));
    cam.position.set(0,1.56+(dist-6)*.064,dist);
    const target=portrait?.14:shortLandscape?.22:.81;
    cam.lookAt(0,target,0);renderer.render(showroom,cam);
  }
  function ready(players){
    if(!move){move=makeTrack(race);mirrorPass=wetStreet(race,renderer)}
    emit(null,null,null,0,1,true,1);
    gear.reset();lastHit=0;kick=0;tilt=0;
    for(const a of racers.values()){race.remove(a.g);for(const sh of [a.g.children[1],a.spill]){sh.material.dispose();sh.geometry.dispose()}a.label.remove()}
    racers.clear();id=-1;
    for(const p of players){
      const car=model(p.car),g=new T.Group(),label=document.createElement('span');
      label.className='flag';label.textContent=p.name;label.hidden=true;
      label.style.setProperty('--car',cars[p.car].color);document.getElementById('names').appendChild(label);
      const glow=spill();g.add(car,contact(),glow);race.add(g);
      racers.set(p.id,{g,car,spill:glow,label,s:p.s,x:p.x,shot:p.shot});
    }
  }
  const emit=makeWake(race),gear=equipment(race);
  let fov=56,lastHit=0,kick=0,tilt=0,mirrorPass=null,extra=0;
  function draw(players,me,dt,time,elapsed,dir=0,camera=0){
    const lap=Math.max(0,Math.floor(me.s/10000));
    players=nearLap(players,me);
    me=players.find(p=>p.id===me.id);
    let target=racers.get(me.id);
    for(const p of players){
      const a=racers.get(p.id);if(!a)continue;
      const weight=1-Math.exp(-dt*30);
      a.s+=Math.abs(p.s-a.s)>14?p.s-a.s:(p.s-a.s)*weight;
      a.x+=(p.x-a.x)*weight;
      const s=a.s;
      a.g.position.set(center(s)+a.x,0,-s);
      a.g.rotation.y=-Math.atan((center(s+2)-center(s-2))/4)-p.steer*.097;
      a.car.rotation.z+=(clamp(p.v*.00048*p.steer,-.047,.047)-a.car.rotation.z)*Math.min(1,dt*10);
      const rise=(p.air||0)-a.car.position.y;
      a.car.position.y=p.air||0;
      a.g.children[1].scale.setScalar(1+Math.min(.3,a.car.position.y*.07));
      a.car.userData.wheelScale?.(p.wheels==='big'?1.24:1);
      a.car.rotation.x+=((p.air>0?clamp(rise/Math.max(.01,dt)*.027,-.17,.23):p.brake&&p.v>5?-.019:p.boost?.012:0)-a.car.rotation.x)*Math.min(1,dt*10);
      a.car.userData.update(p.v,p.steer,p.brake,100-p.hp,p.boost,dt,p.leftDamage,p.rightDamage);
    }
    const s=target.s, speed=me.v, lift=me.air||0;
    gear.draw(racers,players,s,elapsed,dir!==0,lap);
    move(s,time,speed,target.x,me.brake,dir!==0);
    fov+=((portrait?70:52)+speed*.065+(me.boost?5:0)-fov)*(1-Math.exp(-dt*6));
    cam.fov=fov;cam.updateProjectionMatrix();
    // Keep portrait thumb clearance. Bring the car forward on wider screens.
    const back=portrait?10.3:8.95,dx=target.g.position.x-center(s);
    cam.position.set(center(s-back)+dx*.91,(portrait?4.95:4.34)+lift*.67,-s+back);
    cam.lookAt(center(s+14)+dx*.71,(portrait?-1.55:-2.32)+lift*.19,-s-14);
    if(camera===1){
      cam.position.set(center(s-12.5)+dx*.83,6.85+lift*.5,-s+12.5);
      cam.lookAt(center(s+17)+dx*.6,-2.8,-s-17);
    }else if(camera===2&&!(me.dead>0||me.invuln>0)){
      cam.position.set(center(s+1)+dx,lift+1.31,-s-1);
      cam.lookAt(center(s+21)+dx,lift+1.01,-s-21);
    }
    if(dir){
      cam.fov=portrait?82:68;cam.updateProjectionMatrix();
      cam.position.set(center(s)-4,2.7,-s+5);
      const right=dir===1;
      cam.lookAt(center(s+11)+(right?22:-29),right?8:2,-s-11);
    }
    if((me.contact||0)+(me.hit||0)!==lastHit){
      lastHit=(me.contact||0)+(me.hit||0);
      if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){kick=.108;tilt=me.contactSide||0}
    }
    if(kick>.001&&!dir){
      cam.position.y+=Math.sin(time*71)*kick;
      cam.rotateZ(.24*kick*tilt);kick*=Math.exp(-dt*11);
    }
    cam.updateMatrixWorld();
    const placed=[];
    for(const p of players){
      const a=racers.get(p.id);if(!a)continue;
      const delta=a.s-s;
      const active=p.finish==null&&p.status!=='dnf'&&p.status!=='timeout';
      const mine=p.id===me.id;
      // Do not fade side-by-side cars. Cull retired pilots and cars behind the camera.
      a.g.visible=!(p.dead>0)&&!dir&&(mine?(camera!==2||p.invuln>0):active&&delta>(camera===2?-1.35:-4.3)&&delta<335);
      bodyLight(a.car,p,a.coat);
      a.spill.visible=!!a.coat;
      if(a.coat){
        const u=a.spill.material.uniforms;
        u.ink.value.set(a.coat.color).convertLinearToSRGB();
        u.intensity.value=.59*a.coat.weight;
      }
      const pt=a.g.position.clone();pt.y=2.04+(p.air||0);pt.project(cam);
      a.label.hidden=!!p.showcase||!(a.g.visible && p.id!==me.id && Math.abs(pt.x)<.94 && pt.z<1 && delta<125);
      if(a.label.hidden)continue;
      a.label.style.setProperty('--health',Math.ceil(p.hp)+'%');
      a.label.style.setProperty('--hpcolor',p.invuln>0?'#64eeff':p.hp>45?'#59ebb8':'#ff623f');
      // Three short rows around the car. Avoid synchronous DOM measurements.
      // The label box in style.css is at most 94 by 24 CSS pixels.
      let found=false;
      for(let row=0;row<3&&!found;row++){
        const y=(1-pt.y)*h/2-27*row;
        if(y<85)break;
        for(const offset of [0,-98,98]){
          const x=clamp((pt.x+1)*w/2+offset,50,w-50);
          if(placed.some(q=>Math.abs(q.x-x)<97&&Math.abs(q.y-y)<26))continue;
          a.label.style.left=x+'px';a.label.style.top=y+'px';
          placed.push({x,y});found=true;break;
        }
      }
      a.label.hidden=!found;
    }
    extra=mirrorPass(cam,s,w,h,quality,dir!==0);
    emit(racers,players,me,dt,canvas.height/(2*Math.tan(cam.fov*Math.PI/360)),dir!==0,quality);
    renderer.render(race,cam);
  }
  return {garage,ready,draw,resetQuality(){if(quality<1){quality=1;size()}},lower(){if(quality>.68){quality-=.12;size()}},report:()=>renderer.info.render.calls+extra};
}
