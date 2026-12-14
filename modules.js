import * as T from './three.module.js';
import {items} from './items.js';

const graphite = new T.MeshStandardMaterial({color:0x17232f,metalness:.57,roughness:.31});
const titanium = new T.MeshStandardMaterial({color:0x8292a8,metalness:.71,roughness:.25});
const edge = new T.MeshStandardMaterial({color:0x293d53,metalness:.54,roughness:.34});
const ceramic = new T.MeshBasicMaterial({color:0xfff4e3,toneMapped:false});
const palette = new Map(), models = new Map(), geometry = new Map();
const pi = Math.PI;
const v = (x,y,z=0) => new T.Vector3(x,y,z);

function cached(key, create){
  if(!geometry.has(key))geometry.set(key,create());
  return geometry.get(key);
}
function paletteFor(id){
  if(!palette.has(id)){
    const color=new T.Color(items[id].color);
    palette.set(id,{
      shell:new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.31,metalness:.54,roughness:.22}),
      light:new T.MeshBasicMaterial({color:color.clone().lerp(new T.Color(0xffffff),.17),toneMapped:false})
    });
  }
  return palette.get(id);
}
function polygon(key,points,depth,bevel=.014){
  return cached(key,()=>{
    const shape=new T.Shape();
    points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));
    shape.closePath();
    return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,steps:1})
      .translate(0,0,-depth*.5);
  });
}
function tube(key,points,r,count=18){
  return cached(key,()=>new T.TubeGeometry(new T.CatmullRomCurve3(points.map(([x,y,z])=>v(x,y,z))),count,r,6,false));
}
function box(material,x,y,z,w,h,d){
  return part(cached('cube',()=>new T.BoxGeometry()),material,x,y,z,w,h,d);
}
function knot(key,r,t,p,q){
  return cached(key,()=>new T.TorusKnotGeometry(r,t,48,6,p,q));
}
function band(key,r,t,span=2*pi){
  return cached(key,()=>new T.TorusGeometry(r,t,6,36,span));
}
function part(geometry,material,x=0,y=0,z=0,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
  return {geometry,material,position:v(x,y,z),scale:v(sx,sy,sz),quaternion:new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz))};
}
function rod(material,from,to,r){
  const start=v(...from),delta=v(...to).sub(start);
  return {
    geometry:cached('rod',()=>new T.CylinderGeometry(1,1,1,7)),material,
    position:start.addScaledVector(delta,.5),scale:v(r,delta.length(),r),
    quaternion:new T.Quaternion().setFromUnitVectors(v(0,1),delta.normalize())
  };
}
function batch(key,parts){
  if(!models.has(key)){
    const positions=[],normals=[],indexes=[],groups=new Map();
    const transform=new T.Matrix4(), normalMatrix=new T.Matrix3(),sample=v(0,0),direction=v(0,0);
    for(const entry of parts){
      const base=positions.length/3, p=entry.geometry.getAttribute('position'),n=entry.geometry.getAttribute('normal');
      transform.compose(entry.position,entry.quaternion,entry.scale);
      normalMatrix.getNormalMatrix(transform);
      for(let index=0;index<p.count;index++){
        const point=sample.fromBufferAttribute(p,index).applyMatrix4(transform);
        const normal=direction.fromBufferAttribute(n,index).applyNormalMatrix(normalMatrix);
        positions.push(point.x,point.y,point.z);normals.push(normal.x,normal.y,normal.z);
      }
      if(!groups.has(entry.material))groups.set(entry.material,[]);
      const target=groups.get(entry.material), src=entry.geometry.index;
      for(let index=0;index<(src?.count??p.count);index++)target.push(base+(src?src.getX(index):index));
    }
    const model=new T.BufferGeometry(), materials=[];
    model.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    model.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    for(const [material,indices] of groups){
      model.addGroup(indexes.length,indices.length,materials.length);materials.push(material);
      indexes.push(...indices);
    }
    model.setIndex(indexes);
    model.computeBoundingSphere();
    models.set(key,{model,materials});
  }
  const {model,materials}=models.get(key);
  return new T.Mesh(model,materials);
}

const chassisProfile=[[-.49,-.13],[-.35,-.23],[.35,-.23],[.49,-.13],[.49,.12],[.34,.25],[-.34,.25],[-.49,.12]];
const chassis=polygon('chassis',chassisProfile,.072,.018);
const face=polygon('face',chassisProfile,.031,.009);
const slots=polygon('slots',[[-.3,-.02],[.3,-.02],[.255,.02],[-.255,.02]],.01,.003);
function base(id,light){
  return batch(id+'/base',[
    part(chassis,graphite,0,.03,0,1,1,1,-pi/2),
    part(face,titanium,0,.07,0,.9,.76,1,-pi/2),
    part(face,edge,0,.09,0,.85,.66,1,-pi/2),
    part(slots,light,0,.037,.247),
    box(titanium,-.30,-.024,-.024,.108,.103,.17),
    box(titanium,.30,-.024,-.024,.108,.103,.17)
  ]);
}

// The model templates return only visual articulation. The game decides hits and cooldowns.
const build={
  pulse(g,{shell,light}){
    const touch=[];
    for(const [index,x] of [-.235,0,.235].entries()){
      const height=[.38,.54,.30][index];
      const fork=polygon('fork',[[-.108,0],[-.10,.92],[-.042,1],[-.029,.30],[.029,.30],[.042,1],[.10,.92],[.108,0]],.102,.008);
      const m=batch('pulse/fork'+index,[
        part(fork,shell,0,0,0,1,height,1),
        box(light,-.071,height*.60,.060,.032,height*.49,.01),
        box(light,.071,height*.60,.060,.032,height*.49,.01),
        box(ceramic,0,.072,.062,.105,.016,.018),
        box(titanium,0,.026,0,.232,.082,.132)
      ]);
      m.position.set(x,.104,0);g.add(m);touch.push(m);
    }
    return (time,charge)=>touch.forEach((m,index)=>{
      m.scale.y=1+.031*Math.sin(time*(4+index)+index*1.6)+charge*(.22+index*.034);
      m.rotation.z=(index-1)*(.034+charge*.17);
      m.position.z=.044*charge;
    });
  },
  comet(g,{shell,light}){
    const shape=cached('comet-core',()=>new T.IcosahedronGeometry(.196,1));
    const petal=band('comet-orbit',.30,.036,pi*1.46);
    const m=batch('comet/orbit',[
      part(petal,titanium,0,0,0,1,1,1,0,0,.37),
      part(band('comet-track',.312,.013,pi*1.42),light,0,0,.03,1,1,1,0,0,.42),
      part(band('comet-track-2',.36,.018,pi*.71),shell,0,0,-.015,1,1,1,0,0,2.1)
    ]);
    const core=batch('comet/core',[part(shape,shell,.017,0),part(shape,light,-.032,0,.016,.74,.78,.74)]);
    m.position.y=core.position.y=.38;
    g.add(m,core,batch('comet/pedestal',[
      rod(titanium,[-.27,.09,0],[-.20,.275,-.012],.049),
      rod(titanium,[.27,.09,0],[.20,.275,-.012],.049)
    ]));
    return (time,charge,age)=>{
      m.rotation.set(.53+Math.cos(time*2)*.13,.46*Math.sin(time*1.7),-.29+time*.96+charge*.55);
      core.rotation.set(time*2.7,time*1.8,time*.5);
      core.position.y=.379+.04*Math.sin(time*3)+charge*.16;
      core.scale.setScalar(1+charge*.23+Math.max(0,1-Math.abs(age-.17)*9)*.09);
    };
  },
  scatter(g,{shell,light}){
    const foil=polygon('scatter-foil',[[-.085,0],[.087,0],[.101,.36],[.01,.51],[-.074,.34]],.048,.013);
    const leaves=[];
    for(let i=0;i<5;i++){
      const m=batch('scatter/leaf',[
        part(foil,shell),
        part(foil,titanium,0,.014,-.014,.86,.92,1),
        rod(light,[0,.081,.043],[.008,.430,.043],.023),
        part(foil,edge,0,.025,.02,.71,.47,1)
      ]);
      m.position.set((i-2)*.055,.111,.038);
      m.scale.setScalar(1-Math.abs(i-2)*.059);g.add(m);leaves.push(m);
    }
    return (time,charge,age)=>leaves.forEach((m,i)=>{
      const side=i-2,widen=Math.max(0,1-Math.abs(age-.132-i*.017)*8);
      m.rotation.set(-.35-.13*Math.abs(side)-charge*.36,.08*side,-side*(.385+widen*.245));
      m.position.y=.117+.045*widen+.007*Math.sin(time*4+i);
    });
  },
  arc(g,{shell,light}){
    const horns=[];
    for(const side of [-1,1]){
      const points=[[side*.21,.02,0],[side*.31,.115,.008],[side*.39,.27,-.015],[side*.33,.415,-.052],[side*.22,.50,-.08]];
      const grip=points.slice(0,4);
      const m=batch('arc/horn'+side,[
        part(tube('arc-outer'+side,grip,.065),titanium),
        part(tube('arc-inner'+side,points,.043),shell,0,.012,.014),
        part(tube('arc-lit'+side,points,.019),light,-side*.009,.019,.053),
        box(edge,side*.205,.05,.009,.138,.07,.155)
      ]);
      m.position.y=.102;g.add(m);horns.push(m);
    }
    const zaps=Array.from({length:3},(_,i)=>batch('arc/zap'+i,[
      part(tube('zap'+i,[[-.210,.47,.022],[-.15,.42+i*.028,.043],[-.074,.50-i*.015,.039],
        [.018,.397+i*.024,.057],[.071,.526-i*.012,.029],[.167,.419+i*.025,.058],[.21,.47,.022]],.013,17),light)
    ]));
    zaps.forEach(zap=>{zap.position.y=.102;g.add(zap)});
    return (time,charge,age)=>{
      const phase=Math.floor((charge>.1?age*23:time*7)%3);
      for(const [i,m] of horns.entries())m.rotation.z=(i===0?1:-1)*(.081*charge);
      zaps.forEach((m,i)=>{m.visible=i===phase||(charge>.71&&i===(phase+1)%3);m.scale.y=1+.19*charge});
    };
  },
  ray(g,{shell,light}){
    const shape=polygon('ray-prism',[[0,0],[.125,.177],[.095,.49],[0,.65],[-.095,.49],[-.125,.177]],.117,.021);
    const slot=polygon('ray-slot',[[0,.089],[.021,.17],[.014,.49],[0,.578],[-.014,.49],[-.021,.17]],.012,.003);
    const tower=batch('ray/tower',[
      part(shape,titanium,0,0,-.013,1.05,.95,1.25),
      part(shape,shell,0,.022,.034),
      part(slot,ceramic,0,.021,.111),
      part(slot,light,0,.021,-.088),
      box(graphite,0,.02,0,.30,.15,.23)
    ]);
    tower.position.y=.104;g.add(tower);
    return (time,charge)=>{
      tower.rotation.x=Math.sin(time*2)*.075-charge*.35;
      tower.position.y=.108+.058*charge;
      tower.scale.x=1-charge*.21;
      tower.scale.y=1+.068*charge;
    };
  },
  nova(g,{shell,light}){
    const segment=band('nova-segment',.331,.069,pi*.226);
    const strip=band('nova-strip',.367,.018,pi*.201);
    const sample=batch('nova/segment',[
      part(segment,shell),
      part(strip,light,0,0,.045,1,1,1,0,0,.043),
      part(segment,titanium,0,0,-.019,.90,.90,.47)
    ]);
    const cluster=new T.InstancedMesh(sample.geometry,sample.material,6),matrix=new T.Object3D();
    cluster.instanceMatrix.setUsage(T.DynamicDrawUsage);
    cluster.boundingSphere=new T.Sphere(v(0,.35),.66);
    const inner=batch('nova/inner',[
      part(cached('nova-core',()=>new T.DodecahedronGeometry(.139)),shell,0,.28,0),
      part(band('nova-inner',.193,.022),light,0,.165,0,1,1,1,pi/2),
      box(graphite,0,.12,0,.26,.12,.19)
    ]);
    g.add(inner,cluster);
    return (time,charge)=>{
      for(let i=0;i<6;i++){
        const a=i*pi/3+time*.83;
        matrix.position.set(Math.cos(a)*charge*.117,.35+.027*Math.sin(time*4+i)+charge*.18,Math.sin(a)*charge*.117);
        matrix.rotation.set(pi/2,0,a);
        matrix.updateMatrix();
        cluster.setMatrixAt(i,matrix.matrix);
      }
      cluster.instanceMatrix.needsUpdate=true;
    };
  },
  frost(g,{shell,light}){
    const gem=polygon('frost-gem',[[0,0],[.092,.147],[.059,.292],[0,.408],[-.059,.292],[-.092,.147]],.058,.014);
    const plates=[];
    for(let i=0;i<6;i++){
      const branch=batch('frost/branch',[
        part(gem,shell),
        rod(light,[0,.081,.047],[0,.337,.048],.021),
        rod(shell,[0,.199,0],[.114,.291,.002],.035),
        rod(shell,[0,.199,0],[-.114,.291,.002],.035),
        rod(light,[0,.197,.028],[.105,.278,.029],.014),
        rod(light,[0,.197,.028],[-.105,.278,.029],.014)
      ]);
      plates.push(branch);
    }
    const spin=new T.Group();
    spin.position.y=.464;
    const heart=batch('frost/heart',[
      part(cached('ice',()=>new T.OctahedronGeometry(.11)),light),
      part(band('frost-heart',.159,.030),titanium)
    ]);
    spin.add(heart,...plates);
    g.add(spin,batch('frost/prongs',[
      rod(titanium,[-.31,.09,0],[-.25,.25,0],.047),
      rod(titanium,[.31,.09,0],[.25,.25,0],.047)
    ]));
    return (time,charge)=>{
      spin.rotation.set(.24+.27*charge,.32*Math.sin(time*2),time*.48-charge*.76);
      plates.forEach((m,i)=>{
        const angle=i*pi/3;
        m.rotation.z=angle;
        m.position.set(-Math.sin(angle)*charge*.080,Math.cos(angle)*charge*.080,0);
        m.scale.setScalar(1-.12*charge);
      });
    };
  },
  drain(g,{shell,light}){
    const twists=[];
    for(const direction of [-1,1]){
      const helix=Array.from({length:26},(_,i)=>{
        const t=i/25,angle=t*2.73*pi+(direction>0?pi:0),r=.155+.067*Math.sin(t*pi);
        return [r*Math.cos(angle),t*.54,r*Math.sin(angle)];
      });
      const m=batch('drain/strand'+direction,[
        part(tube('drain-twist'+direction,helix,.065,32),shell,0,0,0,1,1,.59),
        part(tube('drain-inset'+direction,helix,.022,32),light,0,.012,.025,1,1,.67),
        part(knot('drain-anchor',.083,.021,1,2),titanium,0,0,0,1,1,.62,pi/2)
      ]);
      m.position.y=.14;twists.push(m);g.add(m);
    }
    return (time,charge,age)=>twists.forEach((m,i)=>{
      const close=Math.sin(Math.min(1,age/.265)*pi)*charge;
      m.rotation.y=time*2.1+close*(i===0?1.8:-1.8);
      m.scale.set(1+.26*charge,1-.21*charge,1+.12*charge);
      m.position.x=(i===0?-1:1)*.063*charge;
    });
  },
  echo(g,{shell,light}){
    const arcs=[];
    for(const [index,r] of [.168,.271,.385].entries()){
      const m=batch('echo/arc'+index,[
        part(band('echo-rim'+index,r,.041,pi*.77),shell,0,0,0,1,.81,1,0,0,pi*.115),
        part(band('echo-light'+index,r,.016,pi*.75),light,0,0,.037,1,.81,1,0,0,pi*.125),
        part(band('echo-frame'+index,r,.026,pi*.79),titanium,0,0,-.034,1,.81,1,0,0,pi*.105)
      ]);
      g.add(m);arcs.push(m);
    }
    g.add(batch('echo/panel',[
      box(graphite,0,.127,.067,.78,.104,.119),
      box(titanium,0,.175,.064,.62,.018,.116),
      box(light,0,.128,.139,.24,.029,.018)
    ]));
    return (time,charge,age)=>arcs.forEach((m,i)=>{
      const ripple=Math.max(0,1-Math.abs(age-i*.072-.078)*11);
      m.position.set(0,.177+.031*i+.031*ripple,.043+.018*i+.14*ripple);
      m.rotation.x=.16+.045*Math.sin(time*3+i)-.29*ripple;
      m.scale.setScalar(1+.145*ripple);
    });
  }
};

function deckHeight(length,width,height){
  // On the GTS and E30, the bracket mounts above the existing rear aerofoil.
  if(width<.88&&length<2.2)return 1.143;
  if(length>2.30&&length<2.32&&height<1.38)return 1.235;
  if(height>1.61)return 1.195;
  if(height<1.2)return .844;
  if(height<1.33)return .979;
  if(height<1.35||length>=2.44&&height<1.42)return .993;
  if(length>=2.54&&height>1.49)return 1.020;
  return 1.058;
}

export function arcadeMount(id,body=[2.4,.951,1.385,-.631,.56]){
  if(!Object.hasOwn(build,id))throw new Error('Unknown arcade module '+id);
  const [length,width,height]=body;
  const g=new T.Group(), motion=new T.Group(), floating=new T.Object3D();
  g.name='Arcade module '+id;
  g.position.set(0,deckHeight(length,width,height),length*.897);
  g.scale.x=width/.95;
  // The projected effect originates clear of the roof. Echo moves towards the tail.
  floating.position.set(0,id==='echo'?.36:Math.max(height+.17-g.position.y,.47),id==='echo'?.43:-.09);
  g.userData.emitter=floating;
  const accents=paletteFor(id);
  g.add(base(id,accents.light),motion,floating);
  const animate=build[id](motion,accents);
  g.userData.animate=(time,age=Infinity)=>{
    const t=Math.max(0,age);
    const charge=Math.max(0,1-t/.40);
    animate(time,charge,t);
  };
  g.userData.animate(0);
  return g;
}
