import * as T from './three.module.js';
import { riverfront,tiles,makeElevationAtlas } from './hermitage.js';
import { center, LENGTH } from './sim.js';
import { cityStart,cityCanal,cityCrossing } from './course.js';
import { skyVert,skyFrag,roadVert,roadFrag,haloVert,haloFrag } from './pavement.js';
import { castLantern } from './cityArt.js';

import { arches,crossings,channel,garden,square,frontage,turnBoards } from './road.js';
// Artistic interpretation of four historic embankments. All textures are drawn locally.
// Track coordinates: u = metres across the street, v = race progress.
const lampSpacing = 24;
const tint = '#435471';
const pi=Math.PI;
function randomSource(seed) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
}

function noiseMap(random) {
  const N=256, data=new Uint8Array(N*N*4);
  for (let i=0; i<data.length; i+=4) {
    data[i]=255*random(); data[i+3]=255;
  }
  // Seamless low frequency values for clouds, puddles and river ripples.
  for (let y=0;y<N;y++) for (let x=0;x<N;x++) {
    let v=0;
    for (let j=0;j<=4;j++) {
      const k=1<<j, u=x/k, w=y/k, a=u%1, b=w%1;
      const at=(i,l)=>data[4*(((Math.floor(w)+l)%N)*N+(Math.floor(u)+i)%N)];
      v+=((at(0,0)*(1-a)+at(1,0)*a)*(1-b)+(at(0,1)*(1-a)+at(1,1)*a)*b);
      if (j===2) data[(y*N+x)*4+1]=Math.round(v/3);
      if (j===4) data[(y*N+x)*4+2]=Math.round(v/5);
    }
  }
  const map=new T.DataTexture(data,N,N);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter; map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

function painted(w,h,draw) {
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  const ctx=canvas.getContext('2d');
  draw(ctx);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

// The banks share an atlas and one draw per sector. Streets use different
// bay widths, trims, and sill rhythms even when viewed under the same lamps.
function facades(random) {
  const palettes=[
    ['#756070','#b59c92','#4c3a47'], ['#848d96','#c0b9ab','#4a5260'],
    ['#a47b70','#d8b7a3','#5a4647'], ['#5b756d','#adb0a0','#3d4952'],
    ['#4b9383','#eee3c5','#6a696c'], ['#96a39d','#f1dcbe','#655857'],
    ['#806868','#a69791','#58484a'], ['#b6935c','#e4d7bf','#594e55']
  ];
  return painted(1024,2048,c=>{
    function fill(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
    palettes.forEach(([stucco,ivory,stone],i)=>{
      c.save(); c.translate(0,i*256); c.beginPath(); c.rect(0,0,1024,256); c.clip();
      const palace=i>=4;
      fill(stucco,0,0,1024,256);
      const shade=c.createLinearGradient(0,24,0,256);
      shade.addColorStop(0,'rgba(188,190,228,.12)');
      shade.addColorStop(.58,'rgba(38,36,55,0)');
      shade.addColorStop(1,'rgba(22,18,30,.40)');
      c.fillStyle=shade;c.fillRect(0,0,1024,256);
      const bays=[12,10,14,9,13,13,11,15], n=bays[i], dx=1024/n;
      const floors=i===1||i===3||palace?3:4, dy=floors===3?76:58;
      const pane=[29,41,23,34,32,32,37,29][i];
      fill(stone,0,232,1024,24);
      for(let j=0;j<floors;j++){
        const y=21+j*dy;
        fill(stone,0,y-7,1024,4);
        fill(ivory,0,y-3,1024,palace?5:3);
        {
          fill('rgba(26,24,41,.63)',0,y,1024,3);
          if(j===floors-1) for(let k=0;k<6;k++){
            const b=y+7+k*9;
            fill(stone,0,b,1024,1);
            for(let a=(k%2)*19;a<1024;a+=38)fill(stone,a,b,1,9);
          }
        }
        for(let l=0;l<n;l++) {
          const x=(l+.5)*dx-pane/2, by=y+10, h=floors===3?48:34;
          const lit=random(), gold=random()>.36;
          const entry=j===floors-1&&!palace&&(l===Math.floor(n/2)||(i===2&&l===2));
          if(entry){
            const b=y+19,w=pane+16,L=x-8;
            fill(ivory,L-3,b-3,w+6,256-b+3);
            fill('#33262c',L,b,w,256-b);
            fill('#a98873',L+3,b+9,w-6,9);
            fill('#5e4944',L+w*.5-.8,b+18,1.6,256-b-18);
            continue;
          }
          {
            fill(stone,x-4,by-1,pane+12,h+8);
            fill(ivory,x-4,by-3,pane+8,h+5);
            if(l%5===0 || l%5===4){
              const off=(l%5===0?-10:pane+5);
              fill(stone,x+off,by-8,6,h+18); fill(ivory,x+off,by-8,4,h+18);
            }
            if((i%3===0&&j===1)||(i>=4&&(j===1||j===2))){
              c.fillStyle=ivory; c.beginPath();c.moveTo(x-7,by-3);c.lineTo(x+pane/2,by-10);
              c.lineTo(x+pane+7,by-3);c.fill();
            }
            if(i%3===1&&j===1){
              fill(stone,x-8,by-8,pane+17,4);
              fill(ivory,x-6,by-9,pane+12,3);
            }
            fill(ivory,x-5,by+h+1,pane+10,3);
          }
          fill('#181f32',x,by,pane,h);
          const light=lit<(palace?.65:.48);
          const grad=c.createLinearGradient(x,by,x,by+h);
          grad.addColorStop(0,light?(gold?'#b97f55':'#717f9f'):'#25344c');
          grad.addColorStop(1,light?(gold?(lit<.2?'#ffe9b2':'#cfac84'):'#a4cfe4'):'#14182c');
          c.fillStyle=grad;c.fillRect(x+2,by+3,pane-3,h-4);
          fill(stone,x+pane/2-1,by,2,h);
          fill(stone,x,by+h*.4,pane,2);
          if(palace) {
            fill(ivory,x-10,by-5,4,h+10);fill(ivory,x+pane+6,by-5,4,h+10);
            fill('#dcb772',x-11,by-6,6,5);fill('#dcb772',x+pane+5,by-6,6,5);
            fill(stone,x,by+h*.7,pane,1);
          }
          if(random()<.37) fill('#212538',x+2,by+2,pane-3,random()*h*.7);
          if(light&&random()<.4) fill('#5e4641',x+3,by+h-7,pane/3,7);
          if(!palace&&j===1&&(l+i)%4===1){
            fill('#393745',x-11,by+h-6,pane+22,2);
            for(let a=x-9;a<x+pane+9;a+=5)fill('#423940',a,by+h-6,1.4,11);
            fill(stone,x-13,by+h+5,pane+26,5);
            fill(ivory,x-13,by+h+4,pane+26,2);
          }
        }
      }
      {
        for(let j=0;j<20;j+=5){
          const x=(j+2.5)*dx;
          const wash=c.createRadialGradient(x,248,3,x,248,132);
          wash.addColorStop(0,'rgba(255,176,77,.53)');wash.addColorStop(1,'rgba(253,171,93,0)');
          c.fillStyle=wash;c.fillRect(x-132,106,264,150);
        }
        fill(stone,0,0,1024,12);fill(ivory,0,5,1024,6);
      }
      c.restore();
    });
  });
}

function storefronts(){
  return painted(640,1024,c=>{
    const labels=['КОФЕ','КНИГИ','АТЕЛЬЕ','','ЦВЕТЫ','','',''];
    const paint=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
    const rng=randomSource(0xe4abc18);
    for(let i=0;i<8;i++){
      c.save();c.translate(0,i*128);c.beginPath();c.rect(0,0,640,128);c.clip();
      const closed=i>=6;
      const base=['#65505a','#434a59','#545760','#454855','#5b5055','#5f5653','#39465b','#474c60'][i];
      paint(base,0,0,640,128);
      paint('#272633',0,2,640,24);
      paint('#968169',0,25,640,3);
      paint('#878084',0,118,640,4);
      if(labels[i]){
        c.fillStyle='#ddc49f';
        c.font='600 17px sans-serif';c.textAlign='center';c.textBaseline='middle';
        c.fillText(labels[i],320,13);
      }
      for(let j=0;j<3;j++){
        const x=17+j*207,w=192;
        paint('#25232e',x-4,32,w+8,83);
        const glass=c.createLinearGradient(x,33,x+55,113);
        glass.addColorStop(0,closed?'#2d4056':'#51424a');
        glass.addColorStop(.51,closed?'#334654':i===4?'#a78d6d':'#b1835b');
        glass.addColorStop(1,closed?'#213045':'#6c534d');
        paint(glass,x,35,w,75);
        if(!closed){
          const light=x+w*(.23+rng()*.54);
          const pool=c.createRadialGradient(light,60,1,light,66,47);
          pool.addColorStop(0,'rgba(255,222,154,.75)');
          pool.addColorStop(1,'rgba(255,188,113,0)');
          paint(pool,x,35,w,75);
          paint('#655559',light,35,2,24);paint('#f5d69c',light-7,59,15,4);
          if(i===1||i===5){
            for(let k=0;k<12;k++){
              const tall=9+rng()*18,carved=x+11+k*11;
              paint(k%3===0?'#89685c':k%3===1?'#594b50':'#a27554',carved,96-tall,7+rng()*3,tall);
              paint('#967965',carved,97-tall,6+rng()*2,1.3);
            }
            paint('#57454a',x+4,95,w-11,4);
          }else{
            for(let k=0;k<4;k++){
              const height=11+rng()*15;
              paint('#6e5852',x+15+k*41,107-height,32,height);
              paint('#4b4147',x+10+k*43,108-height,36,3);
              paint('#a48265',x+17+k*41,111-height,22,1);
            }
          }
        }else for(let k=0;k<6;k++)paint('rgba(186,179,164,.09)',x,39+k*7,w,1);
        const sheen=c.createLinearGradient(x,38,x+w,107);
        sheen.addColorStop(0,'rgba(189,215,242,.23)');
        sheen.addColorStop(.42,'rgba(184,198,219,0)');
        sheen.addColorStop(.73,'rgba(127,159,199,.19)');
        sheen.addColorStop(1,'rgba(141,168,195,.05)');
        paint(sheen,x,35,w,75);
        for(const z of [0,.5,1])paint('#403941',x+w*z-1,33,3,80);
        paint('#544348',x,75,w,2);
      }
      c.restore();
    }
  });
}

// Painted ironwork is opaque only on the bars. Use an alpha-tested strip
// following the same station grid as the stone, so it remains one batch.
function ironwork(){
  return painted(256,64,c=>{
    c.lineJoin='round';
    const stroke=(color,width,draw)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();draw();c.stroke()};
    stroke('#262833',4,()=>{
      c.moveTo(0,7);c.lineTo(256,7);c.moveTo(0,57);c.lineTo(256,57);
      for(let x=0;x<=256;x+=32){
        c.moveTo(x,7);c.lineTo(x,57);
        c.moveTo(x+2,32);c.quadraticCurveTo(x+16,4,x+30,32);
        c.quadraticCurveTo(x+16,60,x+2,32);
      }
    });
    stroke('#776d70',1.25,()=>{
      c.moveTo(0,5);c.lineTo(256,5);
      for(let x=0;x<=256;x+=32){c.moveTo(x-1,8);c.lineTo(x-1,54)}
    });
  });
}

function signs(){
  const titles=arches.map(a=>a[1]);
  return painted(1024,1024,c=>{
    titles.forEach((title,i)=>{
      const y=i*192;
      c.fillStyle='#111c33';c.fillRect(0,y,1024,192);
      c.fillStyle='#58e2fc';c.fillRect(0,y+4,1024,6);
      c.fillStyle='#f6fafc';c.font='italic 900 106px Arial, sans-serif';
      c.textAlign='center'; c.textBaseline='middle';
      c.fillText(title,512,y+104,754);
      for(const sign of [-1,1]) for(let n=0;n<3;n++) {
        const x=(sign<0?98:926)+n*sign*26;
        c.fillStyle=['#e04457','#2760ed','#4fd6f4'][n];
        c.beginPath();
        c.moveTo(x-13,y+145);c.lineTo(x+12,y+52);
        c.lineTo(x+30,y+52);c.lineTo(x+5,y+145);c.fill();
      }
    });
  });
}

export function makeTrack(scene) {
  const rng=randomSource(0x7819322);
  const noise=noiseMap(rng);
  scene.fog=new T.Fog(tint,65,612);
  scene.background=new T.Color(tint);
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{grain:{value:noise}}, vertexShader:skyVert,fragmentShader:skyFrag,depthWrite:false
  }));
  sky.frustumCulled=false; sky.renderOrder=1000;scene.add(sky);
  const lampAxis=new Float32Array(24);
  const roadMat=new T.ShaderMaterial({
    uniforms:{grain:{value:noise},asphalt:{value:noise},asphaltReady:{value:0},time:{value:0},course:{value:0},centerX:{value:0},speed:{value:0},lampAxis:{value:lampAxis},tail:{value:new T.Vector2()}},
    vertexShader:roadVert,fragmentShader:roadFrag,side:T.DoubleSide
  });
  const lampMat = new T.ShaderMaterial({
    vertexShader:haloVert,fragmentShader:haloFrag,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending
  });
  const solidMat=new T.MeshBasicMaterial({toneMapped:false,vertexColors:true});
  const facadeMat=new T.MeshBasicMaterial({map:facades(rng),color:0xaebee2,toneMapped:false,side:T.DoubleSide});
  const shopMat=new T.MeshBasicMaterial({map:storefronts(),color:0xe9e0db,toneMapped:false,side:T.DoubleSide});
  const ironMat=new T.MeshBasicMaterial({map:ironwork(),alphaTest:.32,toneMapped:false,side:T.DoubleSide});
  const signMat=new T.MeshBasicMaterial({map:signs(),toneMapped:false,side:T.DoubleSide});
  const elevation=new T.CanvasTexture(makeElevationAtlas());
  elevation.colorSpace=T.SRGBColorSpace;elevation.anisotropy=8;
  const hMat=new T.MeshBasicMaterial({map:elevation,color:0xb2b9cb,toneMapped:false,side:T.DoubleSide});
  const plane=new T.PlaneGeometry(1,1);
  const box=new T.BoxGeometry(1,1,1);
  const cylinder=new T.CylinderGeometry(.5,.5,1,14);
  const lantern=castLantern();
  const spire=new T.CylinderGeometry(.02,.5,1,10);
  const dome=new T.SphereGeometry(.5,24,12,0,2*pi,0,.5*pi);
  // Small clusters on intersecting cutouts break up the tree silhouette.
  const sprig=new T.PlaneGeometry(1,1);
  const leavesMap=painted(512,512,c=>{
    let seed=327;
    const random=()=>((seed=seed*16807%2147483647)/2147483647);
    for(let i=0;i<130;i++){
      const a=i*2.4,r=Math.sqrt(random());
      const x=256+180*Math.cos(a)*r,y=256+179*Math.sin(a)*r;
      c.strokeStyle='#2c282c';c.lineWidth=2+random()*3;
      c.beginPath();c.moveTo(256,458);c.quadraticCurveTo(256,286,x,y);c.stroke();
      for(let j=0;j<90;j++){
        const theta=random()*6.28,rad=64*Math.sqrt(random());
        const u=x+rad*Math.sin(theta),v=y+rad*Math.cos(theta);
        const lum=12+random()*18+9*(1-v/512)+(u<154&&v>216?10:0);
        c.fillStyle='hsl('+(u<154&&v>216?85:151+random()*34)+',22%,'+lum+'%)';
        c.beginPath();c.ellipse(u,v,random()*7+4,3+random()*4,theta,0,2*pi);c.fill();
      }
    }
  });
  const leafMat=new T.MeshBasicMaterial({map:leavesMap,alphaTest:.31,side:T.DoubleSide,toneMapped:false});
  const canopy=new T.IcosahedronGeometry(.5,1);
  const leaves=canopy.attributes.position;
  for(let i=0;i<leaves.count;i++){
    const x=leaves.getX(i), y=leaves.getY(i), z=leaves.getZ(i);
    const scatter=1+.09*Math.sin(x*25+y*26+z*13);
    leaves.setXYZ(i,x*scatter,y*scatter,z*scatter);
  }
  function paintGeometry(g) {
    const n=g.getAttribute('normal'),colors=[];
    for (let i=0;i<n.count;i++) {
      const d=Math.min(1,.79+n.getX(i)*.19+n.getY(i)*.21+n.getZ(i)*.16);
      colors.push(d,d,d);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3)); return g;
  }
  [box,cylinder,spire,dome,canopy].forEach(paintGeometry);
  // An amber uplight fades into cool sky fill up each palace shaft.
  const shaft=new T.CylinderGeometry(.46,.5,1,14,7);
  const shaftRGB=[];
  for(let i=0;i<shaft.attributes.position.count;i++){
    const a=shaft.attributes.normal,h=shaft.attributes.position.getY(i)+.5;
    const front=Math.max(0,-a.getX(i)),light=Math.exp(-3.2*h)*front;
    const v=.14+.25*front+.12*a.getZ(i);
    shaftRGB.push(v+1.6*light,v*1.04+.79*light,v*1.22+.32*light);
  }
  shaft.setAttribute('color',new T.Float32BufferAttribute(shaftRGB,3));
  const tmp=new T.Object3D(),scratch=new T.Vector3(),up=new T.Vector3(0,1,0);
  const buckets=[];
  function geometry(v,u,idx,mat,group) {
    if(!idx.length) return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(u,2));
    g.setIndex(idx);group.add(new T.Mesh(g,mat));
  }
  for(let start=0;start<LENGTH;start+=192){
    const end=Math.min(start+192,LENGTH);
    const group=new T.Group();
    group.visible=false;
    scene.add(group);
    buckets.push({start,end,group,built:false});
  }
  function populate(bucket){
    if(bucket.built)return;
    const {start,end,group}=bucket;
    bucket.built=true;
    const v=[],u=[],idx=[],vF=[],uF=[],iF=[],vS=[],uS=[],iS=[],vIron=[],uIron=[],iIron=[];
    const instances=new Map(),vH=[],uH=[],iH=[],vShop=[],uShop=[],iShop=[];
    function add(geo,x,y,z,w,h,d,r,color){
      tmp.position.set(x,y,z);
      tmp.scale.set(w,h,d);
      if(typeof r==='number')tmp.rotation.set(0,r,0);
      else tmp.quaternion.setFromUnitVectors(up,r);
      tmp.updateMatrix();
      if(!instances.has(geo))instances.set(geo,[]);
      instances.get(geo).push([tmp.matrix.clone(),new T.Color(color)]);
    }
    function cube(x,y,s,w,h,d,color,r=0){add(box,x,y,-s,w,h,d,r,color)}
    function disk(x,y,s,w,h,color,geo=cylinder){
      add(geo,x,y,-s,w,h,w,0,color);
    }
    function glow(x,y,s,w,color){add(plane,x,y,-s,w,w,w,0,color)}
    function beam(x0,y0,s0,x1,y1,s1,w,color){
      scratch.set(x1-x0,y1-y0,s0-s1);
      const len=scratch.length();
      if(len>0)add(box,(x0+x1)/2,(y0+y1)/2,-(s0+s1)/2,w,len,w,scratch.normalize(),color);
    }
    function rail(s0,s1,dx,y,w,h,color){
      const x0=center(s0)+dx,x1=center(s1)+dx;
      const angle=Math.atan2(x0-x1,s1-s0);
      cube((x0+x1)/2,y,(s0+s1)/2,w*Math.cos(angle),h,Math.hypot(s1-s0,x1-x0)+.03,color,angle);
    }
    function fence(s0,s1,offset,base,height){
      for(let s=s0;s<=s1;s+=2){
        const x=center(s)+offset,t=(s-s0)/(s1-s0),i=vIron.length/3;
        vIron.push(x,base,-s,x,base+height,-s);
        uIron.push(t,0,t,1);
        if(s<s1)iIron.push(i,i+1,i+2,i+2,i+1,i+3);
      }
    }
    function wall(ax,as,bx,bs,y0,y1,tile,post=false,top=[bx,bs,ax,as]){
      const pos=post?vS:vF,uv=post?uS:uF,index=post?iS:iF;
      const i=pos.length/3,hi=post?1-(tile*192+2)/1024:1-(tile*256+2)/2048;
      const lo=post?hi-188/1024:hi-252/2048;
      pos.push(ax,y0,-as,bx,y0,-bs,top[0],y1,-top[1],top[2],y1,-top[3]);
      uv.push(0,lo,1,lo,1,hi,0,hi);
      index.push(i,i+1,i+2,i,i+2,i+3);
    }
    function storefront(a,b,q,side,tile){
      const i=vShop.length/3,hi=1-(tile*128+1)/1024,lo=hi-126/1024;
      const x0=center(a)+q-side*.42,x1=center(b)+q-side*.42;
      vShop.push(x0,.34,-a,x1,.34,-b,x1,4.52,-b,x0,4.52,-a);
      const left=side>0?0:1,right=1-left;
      uShop.push(left,lo,right,lo,right,hi,left,hi);
      iShop.push(i,i+1,i+2,i,i+2,i+3);
    }
    // Sample all roadside surfaces at the same stations as the tarmac.
    // The shared profile joins bend to bend and across 192 m sectors.
    function ribbon(s0,s1,a,b,y0,y1){
      for(let s=s0;s<=s1;s+=2){
        const x=center(s),i=v.length/3;
        v.push(x+a,y0,-s,x+b,y1,-s);u.push(a,s,b,s);
        if(s<s1)idx.push(i,i+1,i+2,i+2,i+1,i+3);
      }
    }
    for(const [a,b,y] of [[-8.28,8.28,0],[-400,-8.28,-1.8],[8.28,400,-1.8]]){
      ribbon(start,end,a,b,y,y);
    }
    for(let s=start;s<end;s+=8){
      for(const side of [-1,1]){
        // The curb, guard base and cap use the same cross section at joints.
        const curb=[[8.28,0],[8.46,.17],[8.76,.17],[9.33,-.09]];
        for(let i=1;i<curb.length;i++){
          const [[a,y0],[b,y1]]=curb.slice(i-1,i+1);
          ribbon(s,s+8,side*a,side*b,y0,y1);
        }
        const station=s+4,city=station>=cityStart;
        const wet=channel(station),nearBridge=crossings.some(([d])=>Math.abs(station-d)<15);
        const quayAt=(a)=>channel(a)||(!city&&side<0&&!crossings.some(([d])=>Math.abs(a-d)<15))||
          (a>=cityStart&&((side<0&&cityCanal(a))||cityCrossing(a)));
        if(quayAt(station)){
          const quay=[[8.83,-1.49],[8.83,.77],[8.76,.81],[8.76,.9],[9.2,.9],[9.2,.80],[9.16,.76],[9.16,-1.49]];
          for(let i=1;i<quay.length;i++){
            const [[a,y0],[b,y1]]=quay.slice(i-1,i+1);
            ribbon(s,s+8,side*a,side*b,y0,y1);
          }
          // Close the stone profile at its exposed bridge ends.
          for(const [at,step] of [[s,-8],[s+8,8]]){
            const next=s+4+step;
            if(quayAt(next))continue;
            const x=center(at),a=side*8.83,b=side*9.16,i=v.length/3;
            v.push(x+a,-1.49,-at,x+b,-1.49,-at,x+a,.8,-at,x+b,.8,-at);
            u.push(a,at,b,at,a,at,b,at);idx.push(i,i+1,i+2,i+2,i+1,i+3);
          }
        }else if(!city||nearBridge||cityCrossing(station)){
          for(const y of [.39,.63])ribbon(s,s+8,side*8.88,side*8.88,y-.031,y+.031);
        }
        if(city){
          const waterSide=(side<0&&cityCanal(station))||cityCrossing(station);
          const endAt=waterSide?10.3:120;
          ribbon(s,s+8,side*8.76,side*endAt,.17,.17);
          if(waterSide&&side<0)ribbon(s,s+8,-120,-47,.04,.04);
        }
      }
      if(s+4<cityStart&&!channel(s+4))ribbon(s,s+8,8.71,35.8,.032,.032);
    }
    geometry(v,u,idx,roadMat,group);
    const light='#ffac61',steel='#212332';
    const inSector=d=>d>=start&&d<end;
    const opposite=s=>s<1795?258:s<2225?272:s<2870?325:365;
    function lamp(x,s,side,ornate=false){
      const scale=ornate?1:.86;
      add(lantern,x,0,-s,scale,1,scale,side>0?Math.PI:0,'#fff');
      glow(x-side*1.015*scale,6.96,s+.07,5.1,'#ffb561');
    }
    function tree(s,offset,scale){
      const x=center(s)+offset,h=scale*(7.6+Math.sin(s*.42));
      cube(x,h*.39,s,.3,h*.75,.3,'#242333');
      for(const yaw of [0,1.04,-1.04]){
        add(sprig,x,h*.94,-s,7.5*scale,h*1.38,1,yaw+Math.sin(s)*.22,'#d7e5ea');
      }
      glow(x-.74,.42,s-.6,3,'#ffc076');
    }
    function bench(s,side,offset){
      const x=center(s)+side*offset,wood='#6e4a3e',edge='#a9774d';
      for(const z of [-.79,.79]){
        cube(x,.24,s+z,.59,.47,.088,steel);
        cube(x+side*.24,.68,s+z,.07,.87,.09,steel);
      }
      for(const k of [-1,0,1])cube(x+k*.155,.49,s,.145,.076,1.93,k===1?edge:wood);
      for(const y of [.72,.85,.98])cube(x+side*.24,y,s,.095,.108,1.93,wood);
      const binX=x-side*.14;
      disk(binX,.37,s+1.91,.37,.74,'#343c46');
      disk(binX,.72,s+1.91,.41,.13,'#9b7955');
      disk(binX,.80,s+1.91,.29,.03,'#1c1d28');
    }
    for(let s=start;s<end;s+=8){
      const wet=channel(s+4),park=garden(s+4),plaza=square(s+4);
      const nearBridge=crossings.some(([d])=>Math.abs(s+4-d)<15);
      if(s>=cityStart){
        const along=cityCanal(s+4),bridge=cityCrossing(s+4);
        for(const side of [-1,1]){
          const shore=side<0&&along||bridge;
          if(shore)fence(s,s+8,side*9.12,.88,.55);
          // Lamp centres match the analytic light pools in the road shader.
          if(s%lampSpacing===0&&!nearBridge)lamp(center(s)+side*9.39,s,side,s>=6100&&s<8150);
          if(s%16===0)cube(center(s)+side*8.43,.178,s,.078,.032,.28,'#ddb278');
          if(s%16===0&&!shore&&!nearBridge){
            cube(center(s)+side*8.96,.52,s,.19,.76,.19,'#303a45');
            disk(center(s)+side*8.96,.93,s,.21,.15,'#505363',dome);
          }
          if(s%96===32&&!shore&&!nearBridge)bench(s,side,12.25);
        }
        if(!along&&s%48===0&&s>4320&&s<6100)tree(s,14.4,.74);
        if(s>=5312&&s<5450&&s%16===0){
          tree(s,-14.5,1.05);tree(s+4,-28.5,1.28);
          rail(s,s+8,-27,.22,29,.19,'#304448');
        }
        continue;
      }
      for(const side of [-1,1]){
        const granite=(side<0&&!nearBridge)||wet;
        if(granite)cube(center(s)+side*8.97,.45,s,.32,.88,.18,'#746875');
        else cube(center(s)+side*8.88,.34,s,.12,.65,.13,steel);
        cube(center(s)+side*8.43,.178,s,.078,.032,.28,s%16===0?'#e4ad62':'#e0e4eb');
        if(s%lampSpacing===0&&!nearBridge)lamp(center(s)+side*9.39,s,side,s>=1200&&s<3439);
      }
      if(s>=0&&s<LENGTH&&!wet&&!nearBridge){
        const x=center(s)-9.08;
        const protectedFront=s<3439;
        if(protectedFront){
          fence(s,s+8,-9.08,.88,.57);
          cube(x,.72,s,.46,1.44,.64,'#78656a');
          cube(x,1.49,s,.53,.11,.71,'#a58782');
        }
      }
      if(!wet){
        if(park||plaza)rail(s,s+8,66,-.83,96,1.55,park?'#142d2d':'#3e3f49');
      }
      if(park){
        const x=center(s)+13.23;
        cube(x,2.1,s,.62,4.2,.62,'#83726d');
        disk(x,4.32,s,.87,.57,'#ad957d',dome);
        for(let i=1;i<13;i++){
          const a=s+i*8/13;
          cube(center(a)+13.23,1.92,a,.065,3.8,.065,steel);
          cube(center(a)+13.23,3.77,a,.09,.15,.09,'#f2ca78');
        }
        for(const y of [.5,2.86,3.42])rail(s,s+8,13.23,y,.13,.1,steel);
        tree(s,17.8+1.2*Math.sin(s*.077),1.14+.24*Math.cos(s*.11));
        tree(s+2,24+.82*Math.sin(s*.19),1.31+.25*Math.sin(s*.13));
        if(s%16===8)tree(s+5,31,1.23);
        if(s%32===8)bench(s+4,1,11.67);
      
      }else if(!wet&&!plaza&&!nearBridge&&s%40===0&&(s<1170||s>3468)){
        tree(s,12.4,.74);
      }
    }
    for(let s=start;s<end;s+=48){
      if(s>=cityStart)continue;
      // The palace side view looks past the ends of the façades. Cover the
      // lower water plane inland, leaving the Winter Canal opening clear.
      if(s>=1728&&s<2208){
        const x0=center(s)+142,x1=center(s+48)+142;
        const roof=14+2*Math.cos(s/27);
        cube(center(s+24)+95,-.31,s+24,148,.42,48,'#323442');
        wall(x0,s,x1,s+48,0,roof,Math.abs(s/48)%4);
        rail(s,s+48,142,roof,.6,.55,'#767886');
      }
      for(const side of [-1,1]){
        const far=side<0;
        if(!far && (garden(s+24)||square(s+24)||channel(s+24)||(s+24>1770&&s+24<2232)))continue;
        if(far&&s>=2330&&s<2880)continue;
        const [type,roof,dx]=frontage(s+24);
        const tile=far?(s>1130&&s<1450?4:Math.abs(s/48)%4):type;
        const palace=!far&&type>=4;
        const q=far?-opposite(s):dx;
        const w=far?48:palace?47.94:46.4;
        const x0=center(s)+q,x1=center(s+w)+q;
        const top=far?16+7*rng():roof;
        const back=side*16;
        wall(x0,s,x1,s+w,0,top,tile);
        wall(x0+back,s,x0,s,0,top,tile);
        wall(x1,s+w,x1+back,s+w,0,top,tile);
        rail(s,s+w,q+back*.5,top*.5-1,15.4,top+1.94,'#232e41');
        const iv=palace?(type===6?'#aaa19f':'#c5b69a'):'#9a8277';
        rail(s,s+w,q,top,.97,.48,iv);
        rail(s,s+w,q,.4,.5,.75,'#53434b');
        rail(s,s+w,q+side*1.1,top+.9,2.3,1.3,'#313346');
        if(!far&&!palace){
          const ridge=top+1.5+(Math.round(s/48)%5)*.38;
          rail(s+.25,s+w-.25,q+7.75,ridge-.65,13.8,1.9,'#292d3d');
          rail(s+.46,s+w-.46,q+8,ridge+.36,9.3,.74,'#343a48');
          for(const d of [.3,.74]){
            const roofStation=s+w*d;
            cube(center(roofStation)+q+7.6,ridge+1.9,roofStation,1.2,2.2,1.18,'#383541');
          }
        }
        if(far) {
          rail(s,s+48,q+4,-1,8,2.4,'#423f4c');
          for(let l=0;l<4;l++){
            const st=s+l*12,px=center(st)+q+7;
            cube(px,2.4,st,.22,4.8,.22,'#1c2541');
            glow(px,4.61,st,6,light);
          }
        }else{
          const n=palace?(type===6?8:11):6;
          for(let k=0;k<n;k++){
            const st=s+w*k/n,X=x0+(x1-x0)*k/n;
            const base=palace&&type>=6?top*.22:.08;
            cube(X-.09,(top+base)*.5,st,.47,top-base-.12,.62,iv);
            if(k%2===0)glow(X-.3,.63,st,4.6,'#ffc467');
            if(palace) {
              cube(X-.19,top-.69,st,.91,.86,1.0,iv);
              cube(X-.27,top-1.23,st,.8,.21,.9,'#dab978');
              cube(X-.09,base+.24,st,.64,.53,.9,iv);
              if(type===4){
                disk(X,top+1.06,st,.76,1.27,'#ada28d');
                disk(X,top+1.79,st,.47,.42,'#d7c8ac');
              }
            }else if(k%2===0){
              cube(X+2,top+1.9,st,.85,2.1,1.3,'#3a3541');
              cube(X-.16,top*.595,st+w/n*.5,.92,.16,2.72,iv);
              cube(X-.54,top*.627,st+w/n*.5,.06,.47,2.58,steel);
            }
          }
          if(!palace)rail(s,s+w,q-.15,top*.281,.77,.26,iv);
          if(palace)for(const y of [top*.244,top*.301,top-.5]){
            rail(s,s+w,q-.28,y,.95,.31,iv);
          }
          if(type===6){
            // Pink stone plinth and the dark attic distinguish the Marble Palace.
            rail(s,s+w,q-.27,top*.115,.54,top*.23,'#806362');
            rail(s,s+w,q-.70,top*.22,.91,.36,'#a7a5a7');
            rail(s+.4,s+w-.4,q+6.6,top+1.9,10,1.7,'#3a3b4a');
            for(let k=0;k<5;k++){
              const st=s+w*(k+.5)/5;
              const X=center(st)+q+1.37;
              cube(X,top+1.06,st,1.1,1.5,1.67,'#6d685f');
              disk(X,top+1.86,st,.8,1.45,'#aaa094',dome);
            }
          }
        }
      }
    }
    // Blocks are batched with the existing façades and solid props. The same
    // station samples describe the sidewalk and frontage around compound bends.
    for(let s=start;s<end;s+=32){
      if(s<4224||s>LENGTH+84)continue;
      const block=Math.round(s/32);
      for(const side of [-1,1]){
        const waterSide=side<0&&cityCanal(s+16);
        const park=side<0&&s>=5312&&s<5450;
        const civic=side>0&&s>=6976&&s<7136;
        const circus=side>0&&s>=9152&&s<9248;
        const wide=s>=6100&&s<8150;
        const junction=(block+(side===1?2:0))%9===0&&!civic&&!circus;
        if(park||cityCrossing(s+16))continue;
        const tile=civic?7:circus?2:(block+(side<0?3:0))%8;
        const photoFront=tile===1||tile===3||tile===7;
        const q=side*(waterSide?49+block%3:wide?18.7+(block%3)*1.25:14.5+(block%4)*1.2);
        const a=s+.8,b=s+(junction?19:31.2),mid=(a+b)*.5;
        const h=civic?19:circus?17:15+(block%6)*1.93+(wide?2.45:0);
        const depth=waterSide?12:13+(block%3)*2.1;
        for(const [lo,hi] of [[a,mid],[mid,b]]){
          const x0=center(lo)+q,x1=center(hi)+q;
          wall(x0,lo,x1,hi,.18,h,tile);
          rail(lo,hi,q+side*depth*.5,h*.5-.01,depth-1.42,h-.3,'#33405a');
          for(const [y,w,ht,tone] of [
            [.73,.59,1.1,'#71666f'],[4.65,.91,.26,'#a39486'],
            [h*.68,.48,.19,'#978d88'],[h-.57,.92,.35,'#c9b694'],[h-.16,1.17,.23,'#b3a28f']
          ])rail(lo,hi,q,y,w,ht,tone);
          rail(lo,hi,q+side*depth*.53,h+.62,depth-2.1,1.27,'#403a4c');
          rail(lo,hi,q+side*depth*.57,h+1.62,depth*.72,.80,'#394052');
        }
        const x0=center(a)+q,x1=center(b)+q;
        wall(x0+side*depth,a,x0,a,.18,h,tile);
        wall(x1,b,x1+side*depth,b,.18,h,tile);
        const shopCount=junction?3:(wide?6:5);
        if(!waterSide){
          for(let j=0;j<shopCount;j++){
            const u=a+(j+.50)*(b-a)/shopCount;
            const x=center(u)+q;
            const span=(b-a)/shopCount*(.67+.12*((j+block)%3));
            const warm=(j+block)%4!==0,shopTile=warm?(j+block)%6:6+(j%2);
            const yaw=Math.atan((center(u-1)-center(u+1))*.5);
            const keepFront=photoFront?(j+block)%3!==0:((!wide||circus)&&j%3===1);
            if(!keepFront){
              storefront(u-span*.5,u+span*.5,q,side,shopTile);
              cube(x-side*.69,4.58,u,.63,.18,span+.16,'#4e4149',yaw);
              cube(x-side*.49,.57,u,.47,.44,span+.16,'#5d535c',yaw);
              if(warm&&j%2===0)glow(x-side*.94,2.53,u-.15,2.28,'#ffc289');
              if(wide&&j%3===0)cube(x-side*1.12,3.95,u,1.36,.18,span*.69,'#715e55',yaw);
            }
            if(civic){
              const v=u-(b-a)/shopCount*.40;
              disk(center(v)+q-side*1.41,6.61,v,.83,12.72,'#e0c49f');
              disk(center(v)+q-side*1.41,12.76,v,1.12,.57,'#eed0a6');
            }
          }
        }
        if((block+(side<0?0:4))%7===0||circus&&block%3===2){
          const x=center(mid)+q+side*depth*.25;
          const domeWidth=circus?10.2:6.5;
          disk(x,h+1.85,mid,domeWidth,4.8,circus?'#a38d83':'#8d7773');
          disk(x,h+4.18,mid,domeWidth+1.2,.39,'#c4a982');
          disk(x,h+4.27,mid,domeWidth,domeWidth,circus?'#aa947d':'#576f74',dome);
          disk(x,h+4.25+domeWidth*.5,mid,.22,2.5,'#dfba6a',spire);
        }
        if(junction&&!waterSide){
          const j=b+4.3;
          cube(center(j)+side*11.05,2.24,j,.12,4.45,.12,steel);
          cube(center(j)+side*11.05,4.17,j,.37,.77,.36,steel);
          disk(center(j)+side*11.05,4.29,j-.20,.15,.12,'#ca574d',lantern);
          glow(center(j)+side*11.05,4.29,j-.28,1.25,'#f77a50');
        }
      }
    }
    // The historic ensemble is continuous despite the 192 m culling sectors.
    // Front bays and side returns are textured individually, with 3-D caps,
    // porticos, balconies and the arch to the theatre over the Winter Canal.
    function face(x0,s0,x1,s1,lo,hi,tile,t1=0,t2=1,u0=.008,u1=.992){
      const i=vH.length/3, a=(tile+u0)/tiles,b=(tile+u1)/tiles;
      vH.push(x0,lo,-s0,x1,lo,-s1,x1,hi,-s1,x0,hi,-s0);
      uH.push(a,t1,b,t1,b,t2,a,t2);iH.push(i,i+1,i+2,i,i+2,i+3);
    }
    const relief='#c2b9ae',shadow='#665954',gilding='#efad4a';
    function column(s,q,base,top,w){
      const x=center(s)+q;
      disk(x,(base+top)/2,s,w,top-base,'#ede1cf',shaft);
      cube(x,base+.47,s,w*1.52,.94,w*1.52,'#ba9375');
      glow(x-w*.7,base+1.32,s,6.3,'#ffb765');
      cube(x,top-.24,s,w*1.6,.48,w*1.6,relief);
      for(const [y,h,scale,color] of [[base+.9,.2,1.56,shadow],[base+1.12,.22,1.3,relief],
              [top-1.1,.17,1.18,gilding],[top-.76,.52,1.36,relief],[top-.5,.112,1.52,gilding]]){
        cube(x,y,s,w*scale,h,w*scale,color);
      }
    }
    function ornament(s,q,y){
      const x=center(s)+q;
      cube(x,y+.31,s,.81,.62,.86,relief);
      disk(x,y+1.24,s,.69,1.55,'#acaa99',spire);
      disk(x,y+2.03,s,.39,.39,'#c7c1af');
    }
    for(const bay of riverfront){
      const {id,i,s,end,width,front:q,height:h,tile,feature}=bay;
      if(!inSector(s))continue;
      const x0=center(s)+q,x1=center(end)+q;
      const mid=s+width*.5;
      // Split each axial bay at its midpoint so the façade follows the road
      // through the compound bends without restarting the bay's texture.
      const xm=center(mid)+q;
      face(x0,s,xm,mid,0,h,tile,0,1,.008,.5);
      face(xm,mid,x1,end,0,h,tile,0,1,.5,.992);
      rail(s+1.12,end-1.12,q+5.48,h*.494,9.88,h*.968,'#425252');
      for(const [y,w,ht,color] of [[.5,.36,.91,'#795d58'],[h*.315,.41,.19,relief],
        [h-.89,.47,.23,shadow],[h-.65,.77,.31,relief],[h-.16,.86,.27,relief],
        [h+.21,.4,.51,'#99897a'],[h+.56,.61,.18,relief]]){
        rail(s,end,q-.04,y,w,ht,color);
      }
      if(!i||i===bay.axes-1){
        const a=i===0?s:end,x=center(a)+q;
        for(let l=0;l<14;l++){
          const xi=x+l*width;
          face(xi,a,xi+width,a,0,h,tile);
          cube(xi+width*.5,h-.32,a,width+.01,.47,.74,relief);
          if(id===0) {
            disk(xi,h*.5,a-.16,.85,h-.4,relief);
            cube(xi,h+.38,a,.84,.83,.8,'#c7b49c');
          }
        }
      } else {
        const previous=riverfront.find(f=>f.id===id&&f.i===i-1);
        if(previous.front!==q)face(center(s)+previous.front,s,x0,s,0,h,tile);
      }
      if(id===0){
        const portico=feature||[1,7,11,14,22,25,29,35].includes(i);
        const code=portico?.94:.69;
        const a=q-(portico?.86:.33);
        if(portico||i%2===0)column(s+.53,a,.45,h-1.12,code);
        if(portico)column(end-.53,a,.45,h-1.12,code);
        if(portico||i%2===0)ornament(mid,q+.15,h+.57);
        if(!portico)for(let k=0;k<4;k++){
          cube(center(s)+q,h+.97,s+k*width/4,.24,.84,.24,relief);
        }
        rail(s,end,q,h+1.46,.46,.24,relief);
        if(feature){
          for(const d of [-1,1]){
            const u=mid+d*(width+1.95);
            beam(center(u)+q-.72,h+.34,u,center(mid)+q-.72,h+3.46,mid,.62,relief);
            column(mid+d*3.1,q-1.62,.45,h-1.12,.91);
          }
          rail(mid-width*1.32,mid+width*1.32,q-.64,h+.22,1.63,.65,relief);
          for(let k=0;k<12;k++){
            const st=mid+(.5+k-6)*1.13;
            cube(center(st)+q-.51,h+1.20-Math.abs(k-5.5)*.177,st,.48,2.38-Math.abs(k-5.5)*.387,1.21,'#b3a78c');
          }
          rail(s,end,q-1.25,7.36,2.58,.5,relief);
          rail(s,end,q-2.53,8.52,.12,.17,steel);
          for(let j=0;j<=13;j++){
            const z=s+j*width/13;
            cube(center(z)+q-2.51,7.98,z,.06,1.07,.06,steel);
          }
          for(let k=0;k<5;k++)rail(s,end,q-.43-k*.36,1-k*.19,1.54,.21,'#9b7368');
        }
      }else if(id===1){
        // Six columns of the north pavilion rise from the rusticated ground floor.
        if(i>=2&&i<=7)column(s,q-1.37,7.24,h-1.09,1.05);
        if(i>=1&&i<=7){
          rail(s,end,q-.95,7.22,2.25,.57,relief);
          rail(s,end,q-1.92,8.38,.35,.17,relief);
          for(let j=0;j<7;j++){
            const v=s+j*width/7;
            cube(center(v)+q-1.95,7.91,v,.18,.91,.18,relief);
          }
        }
        if(i===1||i===7)ornament(mid,q-1.57,7.34);
        if(i>=3&&i<=5)ornament(mid,q,h+.61);
      }else{
        if(i>=11&&i<16)rail(s,end,q+.26,h+.82,.83,1.1,'#b7b1a2');
        if(feature){
          rail(s+.53,end-.53,q-.45,h*.4,.92,.19,relief);
          rail(s+.53,end-.53,q-.91,h*.44,.083,.1,steel);
        }
      }
      glow(x0-.64,.72,s,3.8,'#ffb869');
    }
    if(inSector(2222)){
      // Open arch is landward of the road. It never spans the racing lane.
      const s=2222,q=23.2;
      for(let j=0;j<8;j++){
        const a=2210+3*j,b=a+3;
        const y=5.1+Math.sqrt(1-((j-3.5)/4)**2)*5.5;
        const x=center(a)+q;
        face(x,a,center(b)+q,b,y,18,6,y/21,.86);
        cube(x+3,(y+18)/2,a+1.5,5.7,18-y,3.1,'#71867e');
        rail(a,b,q,18.14,.76,.53,relief);
        beam(x,y,a,center(b)+q,5.1+Math.sqrt(Math.max(0,1-((j-3)/4)**2))*5.5,b,.57,relief);
      }
      for(const d of [-1,1]){
        const v=s+d*11.4;
        const x=center(v);
        cube(x+33,-.74,v,31,2.52,1.29,'#77655b');
        cube(x+32,.66,v,30.5,.34,1.51,relief);
        cube(x+34,4.2,v,4.7,7.6,1.52,'#837266');
        for(let l=0;l<8;l++)face(x+17.1+l*5,v,x+22.1+l*5,v,0,20,6);
        glow(x+24,6.41,v,8,'#ffc177');
      }
    }
    for(let st=start;st<end;st+=4){
      if(st<1744||st>=2264)continue;
      const channelBanks=channel(st+2);
      if(!channelBanks)for(let k=0;k<4;k++){
        const a=st+k;
        cube(center(a)+12.94,.035,a,8.11,.007,.023,'#4c4652');
      }
    }
    geometry(vH,uH,iH,hMat,group);

    // Mount paired reflective boards outside the paved lanes on each approach.
    for(const {at,side} of turnBoards){
      if(!inSector(at))continue;
      const yaw=-Math.atan((center(at+2)-center(at-2))/4);
      const sn=Math.sin(yaw),cs=Math.cos(yaw),x=center(at)+side*8.98;
      const local=(u,y,d)=>[x+cs*u-sn*d,y,at+sn*u+cs*d];
      cube(...local(0,.84,0),.095,1.68,.112,'#394859',yaw);
      cube(...local(0,1.76,0),1.46,.91,.106,'#93805e',yaw);
      cube(...local(0,1.76,-.063),1.38,.83,.038,'#192438',yaw);
      for(const off of [-.24,.24])for(const d of [-1,1]){
        beam(...local(off+side*.13,1.76+d*.264,-.09),...local(off-side*.11,1.76,-.09),.077,'#f9c266');
      }
    }
    for(const [tile,[s]] of arches.entries()){
      if(s<start||s>=end)continue;
      // Build the truss perpendicular to the local path instead of global Z.
      const yaw=-Math.atan((center(s+2)-center(s-2))/4);
      const sn=Math.sin(yaw),cs=Math.cos(yaw);
      const xy=(u,d)=>[center(s)+cs*cs*u-sn*d,s+sn*cs*u+cs*d];
      const local=(u,h,d)=>{const [x,v]=xy(u,d);return [x,h,v]};
      function post(u,h,d,w,height,depth,color){
        cube(...local(u,h,d),w*cs,height,depth,color,yaw);
      }
      for(const side of [-1,1]){
        const a=side*8.46;
        post(a,3.98,0,.52,8.1,.94,'#253140');
        post(a,3.55,-.49,.17,7.3,.14,'#60d7ff');
        beam(...local(a,4.5,0),...local(side*5.45,7,0),.36,'#37445b');
        glow(...local(a,4.66,-.77),3.8,'#48ceff');
      }
      post(0,7.02,0,17.4,1.34,.73,'#151f32');
      post(0,6.34,0,16.9,.11,.83,'#50dafa');
      wall(...xy(-5.8,-.5),...xy(5.8,-.5),6.15,8.33,tile,true);
      for(const side of [-1,1]) for(let j=0;j<4;j++) {
        const a=side*(6.37+j*.42);
        post(a,7.04,-.4,.3,.28,.14,'#fff0c1');
        glow(...local(a,7.04,-.63),2.68,'#ffe7bd');
      }
    }
    // Distant city landmarks are intentionally condensed along the route.
    for (const s of [1372,2570]) {
      if(s<start||s>=end)continue;
      const x=center(s)+(s===1372?123:-276);
      if(s===1372){
        cube(x,10,s,48,21,34,'#635660');
        cube(x,21,s,46,2,34,'#a8927a');
        for(let j=0;j<10;j++) {
          const a=x-20+j*4.45;
          disk(a,11,s-18,1.9,19,'#c7a582');
          glow(a,5,s-19,7,'#ffb256');
        }
        for(const side of [-1,1]){
          for(let j=0;j<8;j++){
            const st=s-15+j*4.29;
            disk(x+side*24.6,11,st,1.6,19,'#c7a582');
            glow(x+side*25,3,st,9,'#ffb256');
          }
          for(let dir of [-1,1]){
            const u=x+side*19,z=s+dir*13;
            cube(u,23,z,7,5,7,'#937971');
            disk(u,27,z,5.1,4.9,'#745751');
            disk(u,29.3,z,6.1,1.15,'#cb9a5b');
            disk(u,29.6,z,5.77,6.8,'#f3c051',dome);
            disk(u,33,z,.48,2.3,'#f1cb73');
          }
          for(let j=0;j<6;j++){
            cube(x,21+j*.66,s+side*18,44-j*7.2,.72,3,'#8e7266');
          }
          for(let k of [-1,1]){
            beam(x,25,s+side*19.5,x+22*k,21,s+side*19.5,.75,'#e1ad75');
          }
        }
        disk(x,24.3,s,32,5,'#6c5960');
        disk(x,32,s,25,14,'#685058');
        for(let j=0;j<26;j++){
          const a=j*2*pi/26;
          disk(x+13*Math.cos(a),32,s+13*Math.sin(a),1.25,12.5,'#d7ad77');
        }
        disk(x,38.8,s,29,1.7,'#d8ac68');
        disk(x,39,s,27.7,27,'#f4bc60',dome);
        for(let j=0;j<16;j++){
          const a=j*2*pi/16;
          for(let b=0;b<6;b++){
            const h=b*pi/12,n=h+pi/12;
            const r=14*Math.cos(h),t=14*Math.cos(n);
            beam(x+r*Math.sin(a),39+13.55*Math.sin(h),s+r*Math.cos(a),
                 x+t*Math.sin(a),39+13.55*Math.sin(n),s+t*Math.cos(a),.25,'#cb8546');
          }
        }
        disk(x,52.8,s,5,3.3,'#a48357');
        disk(x,54,s,4.9,6.3,'#f3bf52',dome);
        disk(x,58.4,s,.48,5,'#fce391');
        cube(x,59.7,s,2.8,.3,.3,'#ffe59c');
        glow(x,60,s,13,'#ffc66d');
      }else{
        cube(x,9,s,34,18,20,'#936f5a');
        for (let j=0;j<4;j++) {
          cube(x,19+j*8,s,13-j*2,8,13-j*2,'#907966');
          cube(x,23+j*8,s,14-j*2,1.3,14-j*2,'#d8af76');
        }
        disk(x,79,s,5.7,66,'#ffcf68',spire);
        glow(x,112,s,12,'#ffc77a');
      }
    }
    // Each river bridge runs across the field of view, to the driver's left.
    for(const [s,n,len] of crossings){
      if(!inSector(s))continue;
      const x=center(s)-12.8;
      const width=len/n;
      const trinity=s===2980,liteyny=s===4200,stone=s===570;
      const deck=trinity?'#384d45':liteyny?'#4b5969':'#3b3d4d';
      const girder=trinity?'#719077':liteyny?'#8c9ca3':stone?'#a98879':'#ffbf6e';
      for(let j=0;j<n;j++){
        const a=x-j*width;
        const open=s===1800&&j===2;
        const y=.32+(trinity?5.7:liteyny?4.6:3.46)*Math.sin(pi*(j+.5)/n);
        if(open){
          for(const d of [0,1]){
            const u=a-d*width,side=d===0?-1:1;
            for(let k=0;k<21;k++){
              const dz=-9+.9*k;
              beam(u,3,s+dz,u+side*13.8,28.8,s+dz,.94,'#4c4550');
            }
            for(const z of [-9.6,9.6]){
              beam(u,3,s+z,u+side*13.8,28.8,s+z,.63,'#eebc77');
              beam(u-side*.72,3.8,s+z,u+side*13.08,29.6,s+z,.19,'#d3b480');
              for(let k=0;k<10;k++){
                const c=u+side*k*1.38;
                beam(c,3+k*2.58,s+z,c-side*.72,3.8+k*2.58,s+z,.15,'#92846b');
                if(k%2===0)glow(c,3+k*2.58,s+z-.3,4,'#ffcc7b');
              }
            }
            glow(u+side*13,28,s-10,7,'#ff5949');
          }
        }else{
          cube(a-width*.5,y,s,width+.12,1,18,deck);
          cube(a-width*.5,y+.81,s-8.68,width,.15,.25,girder);
          const support=trinity?2.45:liteyny?1.35:1.86;
          for(let k=0;k<8;k++){
            const u=a-width*k/8,b=a-width*(k+1)/8;
            const h=y-2.8+support*Math.sin(k*pi/8);
            const next=y-2.8+support*Math.sin((k+1)*pi/8);
            beam(u,h,s-8.93,b,next,s-8.93,trinity?.32:.46,girder);
            if(trinity||liteyny){
              beam(u,y-.45,s-8.88,b,next,s-8.88,.18,deck);
              beam(u,h,s-8.87,u,y-.45,s-8.87,.15,girder);
            }else{
              const mid=y-2.1+(h+next-2*y+5.6)*.23;
              cube((u+b)*.5,mid,s-8.44,width/8,.66,.54,stone?'#6a5a58':'#564a4e');
            }
          }
          for(let k=0;k<3;k++){
            const b=a-width*(k+.5)/3;
            const h=stone?3.9:4.7;
            add(lantern,b,y+.48,-s+8.50,.65,h/6.96,.65,0,'#fff');
            glow(b+.66,y+h+.48,s-8.57,3.8,light);
          }
        }
        cube(a,-.08,s,4.2,2*y+.8,19.5,'#62515b');
        cube(a,y-.98,s,5,.67,20,'#967567');
        glow(a,y-.19,s-10.2,7,'#ffc276');
      }
      if(stone){
        const a=x-32;
        // A small waterside chapel marks this crossing without covering the road.
        cube(a,4.6,s+14,6.6,8.2,6,'#a98272');
        cube(a,8.8,s+14,7,.54,6.6,'#ccad88');
        disk(a,10.1,s+14,5.6,2.4,'#927358');
        disk(a,11.9,s+14,5.4,4.8,'#c7a466',dome);
        disk(a,14.4,s+14,.34,1.8,'#edd191');
        glow(a,13.2,s+10.9,5.1,'#e7b271');
      }
      if(s===2980)for(const d of [-1,1]){
        const v=s+d*16,X=center(v)-14;
        cube(X,1.95,v,2.49,3.91,2.49,'#755c5e');
        disk(X,8.35,v,2.7,9,'#a4796d',spire);
        cube(X,12.75,v,1.16,.47,1.16,'#a68246');
        disk(X,13.43,v,.8,1.1,'#b49553');
        for(const z of [-1,1])beam(X,13.2,v,X+z*.91,13.91,v,.32,'#d7a762');
      }
    }
    // Bronze Horseman silhouette in the open square, and the ship over the Admiralty.
    if(inSector(1320)){
      const s=1320,x=center(s)+45;
      add(canopy,x,2.6,-s,10,5.9,13,1.2,'#907569');
      add(canopy,x,7.3,-s,5.3,2.6,2.3,.22,'#345452');
      beam(x-1.6,7.41,s,x-2.77,9.55,s,.92,'#395c59');
      beam(x-2.56,9.58,s,x-3.74,9.27,s,.61,'#345452');
      beam(x,8.19,s,x-.31,10.38,s,.8,'#315453');
      disk(x-.33,10.88,s,.77,.83,'#375451');
      for(const d of [-1,1]){
        beam(x+1.44,7.4,s+d*.56,x+1.76,4.48,s+d*.56,.53,'#395c59');
        beam(x-1.5,7,s+d*.54,x-3.23,7.61,s+d*.54,.42,'#395c59');
      }
      beam(x-.2,10,s,x-2,10.51,s,.27,'#425c57');
      glow(x-4,2.3,s,14,'#ffc277');
    }
    if(inSector(1590)){
      const s=1590,x=center(s)+77;
      cube(x,12,s,27,24,36,'#d8af74');cube(x,25,s,30,3,38,'#f9d093');
      cube(x,33,s,15,16,15,'#97724e');
      for(let j=0;j<=6;j++)disk(x-8,34,s-7.5+2.5*j,1.06,15.7,'#ffe9c3');
      cube(x,42,s,19,3,19,'#dad0ba');disk(x,47,s,12,8,'#cb9e65');
      disk(x,61,s,3.8,25,'#f7c879',spire);
      cube(x,74,s,1.2,.72,4.7,'#ffd56d');cube(x,75,s,.34,2.7,.34,'#ffd56d');
      glow(x,74,s,10,'#ffc974');
    }
    // Turquoise Kunstkamera tower and the Stock Exchange on the opposite bank.
    if(inSector(1490)){
      const s=1490,x=center(s)-228;
      cube(x,11,s,24,22,82,'#497d7a');
      for(let i=0;i<17;i++)cube(x+12,11,s-40+i*5,.63,22,1.51,'#ded4b3');
      for(let j=0;j<3;j++){
        disk(x,24+j*7,s,20-5*j,8,'#658e8d');
        disk(x,28+j*7,s,22-5*j,1,'#f1d0ac');
      }
      disk(x,43,s,11,8,'#324356',dome);
      disk(x,49,s,.55,5,'#d0b988');
    }
    if(inSector(1956)){
      const s=1956,x=center(s)-248;
      cube(x,10,s,34,21,68,'#b9a17f');
      for(let j=0;j<15;j++)disk(x+18,12,s-32+j*4.58,2,21,'#ead2ad');
      for(let k=0;k<8;k++)cube(x,23+k*.91,s,42,.92,72-8*k,'#ecd3af');
    }
    // Peter and Paul Fortress walls below the cathedral spire.
    if(inSector(2550)){
      const s=2550,x=center(s)-277;
      cube(x,6,s,72,13,384,'#906f62');
      cube(x+36,12.6,s,3,.8,386,'#534753');
      for(let j=-10;j<=10;j++){
        cube(x+36,7.4,s+18*j,.52,1.8,3.9,'#362f38');
        glow(x+37,3,s+18*j,12,'#ffbf63');
      }
      for(const sign of [-1,1]){
        add(box,x+19,7,-s+sign*168,54,15,58,.68,'#896855');
        cube(x+14,21,s+sign*165,15,13,15,'#d5a878');
        disk(x+14,31,s+sign*165,18,11,'#484950',spire);
      }
    }
    {
      for(const s of [1882,2028]){
        if(!inSector(s))continue;
        const x=center(s)-206;
        cube(x,1,s,9,6,9,'#5e535d');
        disk(x,5,s,6,2,'#907672');
        disk(x,14,s,4.9,19,'#ad534a');
        for(let n=0;n<4;n++){
          const y=8+n*4.2;
          disk(x,y,s,5.1,.4,'#e0a067');
          for(const d of [-1,1]){
            beam(x+d*2,y+1,s,x+d*4.8,y+1.6,s,.78,'#464654');
            beam(x,y+1,s+d*2,x,y+1.6,s+d*4.8,.78,'#464654');
          }
        }
        disk(x,24,s,6.4,1.2,'#d7a065');
        disk(x,25,s,4,.86,'#575464');
        glow(x,26,s,9,'#f99642');
      }
    }
    geometry(vF,uF,iF,facadeMat,group);
    geometry(vShop,uShop,iShop,shopMat,group);
    geometry(vS,uS,iS,signMat,group);
    geometry(vIron,uIron,iIron,ironMat,group);
    for(const [geo,list] of instances){
      const layer=new T.InstancedMesh(geo,geo===plane?lampMat:geo===sprig?leafMat:solidMat,list.length);
      for(let i=0;i<list.length;i++){
        layer.setMatrixAt(i,list[i][0]);
        layer.setColorAt(i,list[i][1]);
      }
      layer.computeBoundingSphere();group.add(layer);
    }
  }
  // Keep the accepted river section warmed. Build city sectors before they
  // exceed the fog range, so the first garage load does not prepare all 10 km.
  for(const bucket of buckets)if(bucket.start<cityStart)populate(bucket);
  let firstLamp=-Infinity;
  const move=(s,timeSeconds,speedMps,offset=0,brake=false,sideView=false)=>{
    roadMat.uniforms.tail.value.set(offset,sideView?0:brake?.56:.19);
    const first=Math.floor(s/lampSpacing);
    if(first!==firstLamp){
      firstLamp=first;
      for(let i=0;i<12;i++){
        const pos=(first+i)*lampSpacing;
        lampAxis[i*2]=center(pos);
        lampAxis[i*2+1]=crossings.some(([d])=>Math.abs(pos+4-d)<15)?0:1;
      }
    }
    roadMat.uniforms.time.value=timeSeconds;
    roadMat.uniforms.course.value=s;
    roadMat.uniforms.centerX.value=center(s);
    roadMat.uniforms.speed.value=speedMps;
    for(const item of buckets){
      item.offset=Math.round((s-(item.start+item.end)*.5)/LENGTH)*LENGTH;
      item.group.position.z=-item.offset;
      const visible=item.start+item.offset<s+646&&item.end+item.offset>s-62;
      if(visible)populate(item);
      item.group.visible=visible;
    }
  };
  scene.userData.street={sky,roadMat,facadeMat,shopMat,buckets};
  move(0,0,0);
  return move;
}
