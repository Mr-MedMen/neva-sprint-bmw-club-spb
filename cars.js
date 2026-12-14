import * as T from './three.module.js';

// Original parametric bodywork, dimensions in metres. Stylistic approximations for the prototype.
// Name, half length, half width, roof height, front and rear axles (fraction of half length),
// cowl, roof start, roof end, tail of greenhouse, door division, wheel radius, wheel spokes.
const shapes = [
 ['M4 CSL',2.40,.951,1.385,-.631,.56,-.44,-.055,.282,.746,null,.349,10],
 ['M5 CS',2.50,.955,1.455,-.641,.556,-.505,-.14,.344,.713,.082,.355,10],
 ['M3 CS',2.40,.951,1.427,-.631,.56,-.486,-.12,.315,.701,.078,.351,5],
 ['M2 CS',2.29,.944,1.402,-.637,.57,-.433,-.051,.26,.68,null,.35,7],
 ['M3',2.40,.95,1.446,-.63,.559,-.486,-.12,.68,.911,.078,.351,5],
 ['M5',2.55,.986,1.508,-.66,.541,-.52,-.145,.708,.926,.073,.366,7],
 ['M8',2.433,.953,1.338,-.615,.54,-.411,-.04,.21,.763,null,.354,8],
 ['M8',2.55,.966,1.413,-.64,.548,-.48,-.104,.282,.745,.061,.356,8],
 ['M4',2.40,.951,1.387,-.631,.56,-.44,-.055,.282,.746,null,.349,5],
 ['M6',2.45,.951,1.36,-.61,.547,-.414,-.04,.25,.721,null,.352,10],
 ['M3 CSL',2.25,.904,1.382,-.656,.56,-.48,-.13,.275,.684,null,.334,8],
 ['M3 GTS',2.31,.91,1.374,-.636,.566,-.468,-.101,.252,.712,null,.34,9],
 ['M3',2.18,.87,1.369,-.636,.548,-.532,-.226,.306,.64,null,.319,12],
 ['M5',2.43,.929,1.465,-.625,.56,-.537,-.147,.306,.696,.05,.345,5],
 ['Z4',2.165,.935,1.307,-.59,.555,-.307,.104,.41,.628,null,.34,7],
 ['i8',2.346,.975,1.298,-.607,.59,-.555,-.127,.211,.786,null,.344,5],
 ['1 M',2.19,.906,1.415,-.654,.56,-.486,-.083,.318,.683,null,.34,10],
 ['X5 M',2.47,.998,1.735,-.646,.554,-.526,-.18,.677,.92,.061,.399,8],
 ['X6 M',2.47,.999,1.681,-.646,.554,-.51,-.137,.26,.861,.063,.399,10],
 ['M1',2.18,.913,1.147,-.632,.55,-.601,-.156,.205,.817,null,.317,10]
];
// Sheet-metal profiles in the same order as the garage. Hood fall, door
// scallop, rear haunch, roof crown, rear bumper curve and waist height.
// These shape the mesh independently of the wheelbase and greenhouse.
const panelProfiles = [
 [.132,.114,.098,.077,.272,.62], // M4 CSL G82
 [.099,.072,.062,.074,.221,.64], // M5 CS F90
 [.115,.104,.082,.075,.252,.62], // M3 CS G80
 [.108,.090,.116,.061,.282,.59], // M2 CS G87
 [.115,.092,.091,.073,.208,.62], // M3 CS Touring G81
 [.113,.076,.085,.070,.211,.61], // M5 Touring G99
 [.143,.127,.097,.072,.301,.59], // M8 F92
 [.138,.112,.087,.078,.274,.60], // M8 F93
 [.137,.103,.086,.051,.242,.62], // M4 cabrio G83
 [.153,.110,.077,.065,.258,.59], // M6 F13
 [.105,.072,.062,.069,.203,.64], // M3 CSL E46
 [.112,.096,.067,.067,.207,.61], // M3 GTS E92
 [.069,.039,.111,.036,.096,.68], // M3 Sport Evolution E30
 [.093,.076,.060,.074,.194,.62], // M5 E60
 [.137,.137,.086,.056,.283,.58], // Z4 G29
 [.155,.154,.124,.086,.324,.56], // i8 I12
 [.113,.087,.100,.062,.210,.61], // 1 Series M E82
 [.080,.065,.081,.099,.201,.69], // X5 M F95
 [.083,.087,.096,.087,.248,.67], // X6 M F96
 [.172,.069,.105,.039,.121,.68], // M1 E26
];
const lerp = (a,b,f) => a+(b-a)*f;
const sat = f => Math.min(1,Math.max(0,f));
const tau = Math.PI*2;
const {sin,cos,abs,pow} = Math;
export function damageStage(damage){
 return damage>66?3:damage>33?2:damage>5?1:0;
}
const black = 0x0b0c11, rubber = 0x18191f, carbon = 0x212329, alloy = 0x9197a2;
// RGBA from the Blender material source. Channels are twill, flake and lacquer.
const surfacePixels = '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';
let surfaceMap;
function surfaceDetail(material,painted){
 if(!surfaceMap){
  const bytes=Uint8Array.from(atob(surfacePixels),c=>c.charCodeAt(0));
  surfaceMap=new T.DataTexture(bytes,64,64,T.RGBAFormat);
  surfaceMap.wrapS=surfaceMap.wrapT=T.RepeatWrapping;
  surfaceMap.generateMipmaps=true;
  surfaceMap.minFilter=T.LinearMipmapLinearFilter;
  surfaceMap.magFilter=T.LinearFilter;
  surfaceMap.needsUpdate=true;
 }
 material.customProgramCacheKey=()=>painted?'neva-paint-09':'neva-trim-09';
 material.onBeforeCompile=shader=>{
  shader.uniforms.nevaSurface={value:surfaceMap};
  shader.vertexShader=shader.vertexShader
   .replace('#include <common>','#include <common>\nvarying vec3 panelPosition;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\npanelPosition=position;');
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <common>','#include <common>\nuniform sampler2D nevaSurface;\nvarying vec3 panelPosition;')
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    // The projected UVs follow the original panel through the damage morphs.
    vec2 weaveUV=vec2(panelPosition.x+0.58*panelPosition.y,panelPosition.z)*4.0;
    vec3 surfaceGrain=texture2D(nevaSurface,weaveUV).rgb;
    float carbonPanel=1.0-smoothstep(0.0015,0.008,length(vColor.rgb-vec3(0.01521,0.01681,0.02217)));
    float fiberColor=mix(0.60,1.42,surfaceGrain.r);
    float lacquerColor=mix(1.0,0.945+0.21*surfaceGrain.g,${painted?'0.9':'0.18'});
    diffuseColor.rgb*=mix(lacquerColor,fiberColor,carbonPanel);
   `)
   .replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=mix(roughnessFactor+(surfaceGrain.b-.5)*${painted?'0.17':'0.09'},0.29+0.28*surfaceGrain.r,carbonPanel);
   `);
 };
}

const palette = new Map();
function tint(c) {
 if (c?.isColor) return c;
 if(!palette.has(c))palette.set(c,new T.Color(c));
 return palette.get(c);
}

// Batch the static geometry by material, retaining a single indexed buffer per draw.
class Surface {
 constructor(){this.p=[];this.c=[];this.i=[]}
 point(p,c){
  const rgb=tint(c);
  this.c.push(rgb.r,rgb.g,rgb.b);
  return this.p.push(...p)/3-1;
 }
 quad(c,a,b,d,e) {
  const i=this.point(a,c);this.point(b,c);this.point(d,c);this.point(e,c);
  this.i.push(i,i+1,i+2,i,i+2,i+3);
 }
 patch(c,n,m,fn) {
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++) {
   let k=this.point(fn(i/n,j/m,i,j),c);
   if(i&&j)this.i.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
  }
 }
 // Flat ribbon with a vertical cross-section, or a wider strip along another axis.
 line(c,points,width,axis=1) {
  this.patch(c,points.length-1,1,(_,v,i)=>{
   const p=points[i].slice();
   p[axis]+=(v-.5)*width;
   return p;
  });
 }
 box(c,x,y,z,w,h,d){
  const a=x-w/2,b=x+w/2,l=y-h/2,r=y+h/2,u=z-d/2,v=z+d/2;
  this.quad(c,[a,l,u],[a,l,v],[a,r,v],[a,r,u]);this.quad(c,[b,l,v],[b,l,u],[b,r,u],[b,r,v]);
  this.quad(c,[a,r,u],[a,r,v],[b,r,v],[b,r,u]);this.quad(c,[a,l,v],[a,l,u],[b,l,u],[b,l,v]);
  this.quad(c,[a,l,v],[b,l,v],[b,r,v],[a,r,v]);this.quad(c,[b,l,u],[a,l,u],[a,r,u],[b,r,u]);
 }
 geometry(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
  g.setIndex(this.i);g.computeVertexNormals();
  return g;
 }
 build(parent,props={},count=0){
  const Material='clearcoat' in props?T.MeshPhysicalMaterial:T.MeshStandardMaterial;
  const mat=new Material({vertexColors:true,side:T.DoubleSide,...props});
  const geom=this.geometry();
  const mesh=count?new T.InstancedMesh(geom,mat,count):new T.Mesh(geom,mat);
  mesh.receiveShadow=true;
  parent.add(mesh);return mesh;
 }
}

// Pixel-cut metal badge and number plate lettering. No fonts or raster textures needed.
const glyphs={N:'9ddbb99',E:'f88e88f',V:'9999966',A:'699f999',M:'9ff9999','1':'2622227','2':'e11248f','3':'e11611e','4':'99f1111','5':'f88e11e','6':'688e996','8':'6996996',C:'7888887',S:'788611e',L:'888888f',G:'788b997',T:'f222222',Z:'f11248f',i:'2022222',X:'9996999'};
function letters(batch,word,scale,x,y,z,c) {
 let dx=x-(word.length*5-1)*scale/2;
 for (let char of word) {
  const mask=glyphs[char];
  if(mask)for(let k=0;k<7;k++){
   let start=-1;
   for(let j=0;j<=4;j++){
    const on=j<4&&(parseInt(mask[k],16)&(8>>j));
    if(on&&start<0) start=j;
    if(!on&&start>=0){
     const x1=dx+start*scale,x2=dx+scale*j,y1=y+(3.5-k)*scale;
     batch.quad(c,[x1,y1,z],[x2,y1,z],[x2,y1-scale,z],[x1,y1-scale,z]);start=-1;
    }
   }
  }
  dx+=5*scale;
 }
}

function wheel(r,spokes,rim,disk,id) {
 const b=new Surface(), w=.144;
 // Tyre, machined lip, rotor and centre lock, looking towards the hub along -X.
 const ring=(c,ax,ay,bx,by,n=24)=>b.patch(c,n,1,(u,t)=>[lerp(ax,bx,t),r*lerp(ay,by,t)*cos(u*tau),r*lerp(ay,by,t)*sin(u*tau)]);
 ring(rubber,-w,.79,-w,.906);
 ring(0x23242b,-w,.906,-w+.026,.994);
 // Circumferential rain channels. The same geometry is reused by all four wheels.
 let treadX=-w+.026,treadRadius=.994;
 for(const [x,radius] of [[-.062,1],[-.055,.987],[-.041,1],[-.009,1],[-.004,.987],
  [.005,.987],[.01,1],[.041,1],[.055,.987],[.062,1],[w-.026,.994]]){
  ring(radius<.99?0x101116:0x202126,treadX,treadRadius,x,radius);
  treadX=x;treadRadius=radius;
 }
 ring(rubber,w-.026,.994,w,.931);
 ring(0x1d1e23,w,.931,w+.003,.865);
 ring(rubber,w+.003,.865,w,.798);
 ring(rim,w,.798,w+.006,.78);
 ring(id===0?0x686973:0xc3bfb9,w+.006,.78,w+.006,.76);
 ring(rim,w+.006,.76,w-.002,.706);
 ring(black,w-.002,.706,w-.108,.706);
 const rotor=id===0||id===1||id===11?0x727078:disk;
 ring(rotor,w-.064,.648,w-.064,.34);
 ring(0x484b55,w-.063,.642,w-.063,.628,40);
 ring(0x5b616b,w-.063,.508,w-.063,.498,40);
 ring(0x303844,w-.063,.361,w-.063,.348,40);
 ring(0x33394c,w+.002,.865,w+.0035,.855,32);
 ring(carbon,w-.066,.34,w-.066,.05);
 ring(black,w-.105,.706,w-.105,.552);
 ring(0x545d6a,w+.006,.192,w+.006,.086,16);
 ring(0x919ba7,w+.01,.158,w+.01,.151,24);
 ring(black,w+.008,.1,w+.008,0,16);
 const radial=(l,a,x)=>[x,l*r*cos(a),l*r*sin(a)];
 const blade=(x0,x1,l0,l1,a0,a1,w0,w1,c)=>{
  const p=radial(l0,a0-w0,x0),q=radial(l1,a1-w1,x1),s=radial(l1,a1+w1,x1),t=radial(l0,a0+w0,x0);
  b.quad(c,p,q,s,t);
  b.quad(carbon,p,[x0-.024,p[1],p[2]],[x1-.024,q[1],q[2]],q);
  b.quad(carbon,s,[x1-.024,s[1],s[2]],[x0-.024,t[1],t[2]],t);
 };
 for(let i=0;i<spokes;i++){
  const a=tau*i/spokes;
  if(id===0){
   // Slim crossed spokes, brushed edges and drilled rotors.
   for(const sg of [-1,1]){
    const j=a+sg*.119,h=j+sg*.073;
    blade(w-.009,w-.018,.145,.465,a+sg*.054,j,.072,.036,rim);
    blade(w-.018,w+.004,.465,.765,j,h,.036,.021,rim);
    blade(w-.017,w+.005,.465,.755,j+.021,h+.013,.009,.006,0x93949a);
    blade(w-.018,w+.001,.465,.755,j,a-sg*.05,.021,.015,0x282932);
   }
   for(let q=0;q<6;q++){
    const t=a+q*.087,d=.564+.041*(q%2);
    blade(w-.064,w-.064,d-.015,d+.015,t,t,.021,.021,black);
   }
   if(i%2===0)blade(w+.009,w+.009,.112,.166,a,a,.148,.108,0x080a0d);
   continue;
  }
  if(id===19) {blade(w,w+.004,.14,.759,a,a,.25,.235,0xb4b8bf);continue}
  const split=spokes<9||id===1||id===11||id===14||id===17||id===18;
  const sweep=[.04,.018,-.069,.068,-.04,.14,.12,-.12,.15,-.095,-.038,.052,0,.03,.19,.23,.002,.071,-.06,.04][id];
  const mid=a+sweep;
  blade(w+.006,w-.011,.145,.436,a,mid,.13,split?.096:.064,rim);
  for (const dir of (split?[-1,1]:[1])) {
   const end=mid+(id===15?.065:0)+dir*(id===17||id===18?.089:.135);
   blade(w-.011,w+.006,.436,.758,mid+dir*.033,end,.054,.03,rim);
   if(id!==12)blade(w-.009,w+.009,.482,.752,mid+dir*.06,end+dir*.021,.012,.007,0xb0becb);
  }
  if([1,2,3,4,5,6,7,9,11,17,18].includes(id)){
   for(let q=0;q<3;q++){
    const theta=a+q*.067,depth=.539+.035*(q%2);
    blade(w-.065,w-.065,depth-.011,depth+.011,theta,theta,.020,.020,black);
   }
  }
 }
 for(let i=0;i<4;i++){
  b.patch(i%2?0x1397df:0xf0ffff,3,1,(u,v)=>radial(.078*v,tau*(u+i)/4,w+.01));
 }
 return b;
}

function shadeGlazing(material,halfWidth,ranges){
 material.onBeforeCompile=shader=>{
  shader.uniforms.nevaGlassHalfWidth={value:halfWidth};
  shader.uniforms.nevaGlassRanges={value:new T.Vector4(...ranges)};
  shader.vertexShader=shader.vertexShader.replace('#include <common>',
   '#include <common>\nvarying vec3 nevaGlassPosition;').replace('#include <begin_vertex>',
   '#include <begin_vertex>\nnevaGlassPosition = position;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   varying vec3 nevaGlassPosition;
   uniform float nevaGlassHalfWidth;
   uniform vec4 nevaGlassRanges;

   float glassEdge(float value,float thickness) {
    return smoothstep(0.0,thickness,value)*smoothstep(0.0,thickness,1.0-value);
   }
  `).replace('#include <color_fragment>',`#include <color_fragment>
   // Dark interior contours and fine rear defroster conductors beneath the reflected coat.
   float x = abs(nevaGlassPosition.x / nevaGlassHalfWidth);
   float z = nevaGlassPosition.z;
   float rear = (z - nevaGlassRanges.z) / (nevaGlassRanges.w - nevaGlassRanges.z);
   float front = (z - nevaGlassRanges.x) / (nevaGlassRanges.y - nevaGlassRanges.x);
   float inner = 1.0 - smoothstep(0.56,0.68,x);
   float headrest = 1.0 - smoothstep(0.77,1.17,
    length(vec2((x-0.325)*11.8,(rear-0.46)*6.2)));
   float seat = (1.0-smoothstep(0.65,1.17,length(vec2((x-0.338)*7.8,(rear-0.25)*5.1))))
     * smoothstep(0.08,0.18,rear);
   float parcelShelf = smoothstep(0.70,0.82,rear) * (1.0-smoothstep(0.84,0.94,rear));
   float darkGlassEdge = 1.0-smoothstep(0.78,1.0,x);
   float frequency = rear * 10.0;
   float pixel = fwidth(frequency);
   float wire = (1.0 - smoothstep(0.012,0.035+pixel,abs(fract(frequency)-0.5)))
     * (1.0-smoothstep(0.32,0.82,pixel));
   diffuseColor.rgb *= 1.0 - inner * (glassEdge(rear,0.13)*(headrest*0.61+seat*0.28) + glassEdge(front,0.18)*0.20);
   diffuseColor.rgb += glassEdge(rear,0.15)*darkGlassEdge*(0.6 - 0.36*headrest - 0.20*seat)*vec3(0.018,0.029,0.042);
   diffuseColor.rgb += inner*parcelShelf*vec3(0.016,0.019,0.021);
   diffuseColor.rgb += glassEdge(rear,0.12)*inner*wire*vec3(0.006,0.0039,0.0026);
  `);
 };
}

export function makeCar(id,color) {
 const [badge,L,W,H,F,R,A,B,C,D,split,r,spokes]=shapes[id] || shapes[0];
 const [hoodFall,scallop,haunch,crown,tailCurve,waist]=panelProfiles[id]||panelProfiles[0];
 const g82=id===0;
 const suv=id===17||id===18, e30=id===12, m1=id===19, i8=id===15,classic=e30||m1;
 const estate=id===4||id===5||id===17, cab=id===8||id===14;
 const g8=[0,2,4,8].includes(id), speedster=[6,7,9,14,15,19].includes(id), short=id===3||id===16;
 const shell=new Surface(),window=new Surface(),bits=new Surface(),stop=new Surface(),light=new Surface(),scratches=new Surface(),fire=new Surface();
 const basePaint=new T.Color(color??'#e94036');
 const {s:colorSaturation}=basePaint.getHSL({});
 const paint=basePaint.multiplyScalar(g82?.86:colorSaturation>.44?.96:.92);
 const carbonHood=g82||id===2||id===4||id===10;
 const shade=paint.clone().multiplyScalar(.58), dark=paint.clone().multiplyScalar(.24);
 const group=new T.Group(),chassis=new T.Group(),scuffL=new Surface();
 chassis.name="Chassis";
 group.name='BMW '+badge;group.add(chassis);
 const y0=suv?.209:m1?.103:g82?.109:.131;
 const h=suv?1.126:m1?.778:i8?.86:e30?.857:speedster?.901:.947;
 const arch=r+(g82?.038:.049);
 const bump=(s,where,spread)=>Math.exp(-(((s-where)/spread)**2));
 const rearWing=s=>bump(s,R+.045,.217);
 const frontWing=s=>bump(s,F-.012,.15);
 const shoulder=s=>h+(s>0?.038*s:.042*s)-hoodFall*sat((-s-.48)/.52)**2
  +.037*rearWing(s)-.038*sat((s-.83)/.17)**2;
 const flare=s=>frontWing(s)+rearWing(s);
 const width=s=>W*(.948+.037*frontWing(s)+haunch*.62*rearWing(s)
                    -(classic?.022:.078)*sat((abs(s)-.70)/.30)**2);
 const noseCurve=classic?.10:short?.191:speedster?.263:g82?.235:.203;
 const zAt=(s,x)=>L*s-Math.sign(s)*(s<0?noseCurve:tailCurve)*sat((abs(s)-.69)/.31)**2*(abs(x)/W)**2.4;
 const endZ=(end,x)=>zAt(end,x);
 const bottom=s=>{
  const d=L*Math.min(abs(s-F),abs(s-R));
  return d>=arch?y0:r+Math.sqrt(arch**2-d**2);
 };
 // Belt crease, rolled shoulders, hood flutes and rockers. Preserve the edge along the wheel cuts.
 function profile(s,t) {
  const w=width(s),b=shoulder(s),lo=bottom(s),f=flare(s),dy=b-lo;
  const door=bump(s,.008,suv?.44:.37);
  const tuck=scallop*door;
  const sideLift=.051*frontWing(s)+haunch*.49*rearWing(s);
  let x,y;
  switch(t){
   case 0:x=w*(.925+.04*f);y=lo;break;
   case 1:x=w*(.974+.022*f);y=lo+Math.min(.047,.23*dy);break;
   case 2:x=w*(.938+.049*f-.86*tuck);y=lo+dy*(.29+.082*sin(2.7*s));break;
   case 3:x=w*(.974+.024*f-.52*tuck);y=lo+dy*(waist-.027*s);break;
   case 4:x=w*(.993+.013*f-.27*tuck);y=b-Math.min(.153,dy*.32);break;
   case 5:x=w*(.995-.085*tuck);y=b-Math.min(.121,dy*.255);break;
   case 6:x=w*(.983-.14*tuck);y=b-Math.min(.081,dy*.191);break;
   case 7:x=w*.952;y=b+sideLift*.53-.043;break;
   case 8:x=w*.896;y=b+sideLift*.67-.018;break;
   case 9:x=w*.817;y=b+sideLift*.45+.004;break;
   case 10:x=w*.730;y=b+sideLift*.18+.019;break;
   case 11:x=w*.634;y=b+.022+.012*frontWing(s);break;
   case 12:x=w*.523;y=b+.031+.006*frontWing(s);break;
   case 13:x=w*.374;y=b+.043;break;
   default:x=0;y=b+.055;
  }
  return [x,y,zAt(s,x)];
 }
 // Hood inserts and detail strips use the same height as the loft.
 function deckHeight(s,x){
  const coordinate=abs(x);
  for(let t=8;t<14;t++){
   const a=profile(s,t),b=profile(s,t+1);
   if(coordinate>=b[0])return lerp(b[1],a[1],sat((coordinate-b[0])/(a[0]-b[0])));
  }
  return profile(s,14)[1];
 }
 const steps=new Set([-1,1,A,B,C,D]);
 for(let j=1;j<40;j++)steps.add(j/20-1);
 if(g82)for(let k=1;k<64;k+=2)steps.add(k/32-1);
 for(const axle of [F,R]){
  for(let j=0;j<=20;j++)steps.add(axle+arch/L*cos(j*Math.PI/20));
  for (const k of [-1,1]) {
   steps.add(axle+(arch+.001)*k/L);
   steps.add(axle+(arch-.001)*k/L);
  }
 }
 const knots=[...steps].sort((a,b)=>a-b).filter((s,i,array)=>!i||s-array[i-1]>.00008);
 const side=(sg,p)=>[sg*p[0],p[1],p[2]];
 const pair=[-1,1];
 function flank(s,t,sg,pad=0){
  const i=Math.floor(t),a=profile(s,i),b=profile(s,i+1),f=t-i;
  return [sg*(lerp(a[0],b[0],f)+pad),lerp(a[1],b[1],f),lerp(a[2],b[2],f)];
 }
 const loftStarts=[];
 for(const sg of pair){
  loftStarts.push(shell.p.length/3);
  shell.patch(paint,knots.length-1,14,(_,v,i,t)=>side(sg,profile(knots[i],t)));
  for(const z of [F,R]) {
   const arc=(a,radius)=>{
    const s=z+cos(a)*radius/L;
    const w=profile(s,0)[0]+.003+.013*sin(a);
    return [sg*w,r+radius*sin(a),L*z+radius*cos(a)];
   };
   shell.patch(paint,22,1,(u,v)=>arc(u*Math.PI,arch+.021*v));
   bits.patch(black,22,1,(u,v)=>{
    let [x,y,p]=arc(u*Math.PI,arch);return [x-sg*.298*v,y,p];
   });
   for(const k of pair){
    const zz=z*L+k*arch;
    bits.box(black,sg*(width(zz/L)-(g82?.179:.15)),(r+y0)/2,zz,.297,r-y0,.023);
   }
  }
  // Fixed motorsport calipers sit behind the spinning wheel spokes.
  const brakePaint=[0xff3120,0xccaa67,0x1e6acd,0xd6462b,0xb8ac6a,0xdc583c,0x455bff,0xdd9759,
    0x146e85,0xbd4a35,0x537186,0xebb949,0x882323,0x253775,0x2652af,0x25a3e6,
    0x2d65a6,0xe0312e,0xb9a069,0x8c4a31][id];
  for(const z of [F,R]){
   const forward=z===F?1:-1;
   const diskZ=z*L+forward*r*.495;
   const diskX=sg*(width(z)-.056);
   bits.box(0x22262b,diskX,r+.029,diskZ,.085,r*.485,r*.246);
   bits.box(brakePaint,diskX+sg*.047,r+.044,diskZ,.021,r*.403,r*.217);
   bits.box(brakePaint,diskX+sg*.047,r+.044+0.205*r,diskZ,.02,r*.115,r*.158);
   bits.box(0xceced2,diskX+sg*.058,r+.044,diskZ,.006,r*.230,.014);
  }
  const sillA=F*L+arch+.03,sillB=R*L-arch-.03;
  bits.box(carbon,sg*W*.938,y0,(sillA+sillB)/2,.136,.068,sillB-sillA+.045);
  shell.box(shade,sg*W*.987,y0+.041,(sillA+sillB)/2,.035,.038,sillB-sillA);
  if(!classic){
   const sill=(u,v)=>{
    const z=lerp(sillA,sillB,u);
    const x=sg*(width(z/L)*.965+.014+.033*sin(Math.PI*u)+.022*v);
    return [x,y0+.052-.054*v+.020*sin(Math.PI*u),z];
   };
   bits.patch(carbon,22,2,sill);
   if([1,2,3,4,8,11].includes(id))bits.patch(paint,22,1,(u,v)=>sill(u,.27+.115*v));
   bits.patch(0x4e5662,22,1,(u,v)=>sill(u,.82+.147*v));
  }
 }
 bits.box(black,0,y0+.015,0,W*1.5,.085,L*1.9);
 for(const e of pair) {
  // Keep the radiator face and the shoulder edge on exactly the same profile.
  for(const sg of pair){
   const sculpted=e>0&&!classic;
   shell.patch(paint,sculpted?(g82?28:20):12,sculpted?(g82?30:24):12,(u,v)=>{
    const p=profile(e,Math.floor(6*v)),q=profile(e,Math.floor(6*v)+1),f=6*v%1;
    const x=sg*lerp(p[0],q[0],f)*u;
    return [x,lerp(p[1],q[1],f),endZ(e,x)];
   });
   shell.patch(paint,8,1,(u,v,i)=>{
    const p=profile(e,14-i),rim=profile(e,6);
    const x=sg*lerp(rim[0]*u,p[0],v);
    return [x,lerp(rim[1],p[1],v),endZ(e,x)];
   });
  }
 }
 // Cabin. The pillars trace the curve where the glass meets the roof and the hood.
 const base=s=>deckHeight(s,width(s)*.868)+.009;
 const smooth=(u,k)=>u+k*u*(1-u)*(1+.45*u);
 function height(s){
  if(s<B)return lerp(base(A),H-crown,smooth(sat((s-A)/(B-A)),suv?.22:.45));
  if(s>C)return lerp(base(D),H-crown*.99,smooth(sat((D-s)/(D-C)),estate?.017:.46));
  const u=(s-B)/(C-B);
  return H-crown+(estate?.016:.024)*sin(Math.PI*u)**.9;
 }
 const level=s=>sat((height(s)-base(s))/(H-h));
 const glassX=(s,f)=>width(s)*(.868-(classic?.121:suv?.156:i8?.208:.18)*f*level(s)+.052*sin(f*Math.PI)*level(s));
 const rail=(s,f,sg)=>[sg*glassX(s,f),lerp(base(s),height(s),f),s*L];
 const pane=(s,u,yPad=0)=>{
  const fullness=(1-u*u);
  const wind=s<B?-1:s>C?1:0;
  const g=wind<0?sat((s-A)/(B-A)):wind>0?sat((D-s)/(D-C)):1;
  const curve=wind*.075*sin(g*Math.PI)*fullness;
  return [u*glassX(s,1),height(s)+crown*(.32+.68*g)*fullness+yPad,s*L+curve];
 };
 const roofPaint=g8||id===1||id===3||id===6||id===11||i8?carbon:paint;
 function insetWindow(a,b,rear=false){
  const first=rear?.032:.025,last=rear?.903:.964;
  const span=v=>{
   const taper=rear?(estate?.069:.113)*v: .067*(1-v);
   return .963-taper-.066*bump(v,first,.089)-.052*bump(v,last,.122);
  };
  window.patch(rear?0x152332:0x182535,20,16,(u,v)=>{
   const t=lerp(first,last,v);
   return pane(lerp(a,b,t),(2*u-1)*span(t),.003);
  });
  for(const [low,high] of [[0,first],[last,1]]){
   shell.patch(rear?paint:roofPaint,20,3,(u,v)=>pane(lerp(a,b,lerp(low,high,v)),2*u-1,.001));
  }
  for(const sg of pair){
   shell.patch(paint,5,16,(u,v)=>{
    const t=lerp(first,last,v);
    return pane(lerp(a,b,t),sg*lerp(span(t),1,u),.003);
   });
   bits.patch(0x161b23,3,16,(u,v)=>{
    const t=lerp(first,last,v);
    return pane(lerp(a,b,t),sg*(span(t)+lerp(-.016,.005,u)),.006);
   });
  }
  for(const t of [first,last]){
   bits.patch(0x171b21,20,2,(u,v)=>pane(lerp(a,b,t+lerp(-.011,.011,v)),(2*u-1)*span(t),.005));
  }
 }
 insetWindow(A,B);
 if(!cab){
  shell.patch(roofPaint,20,14,(u,v)=>pane(lerp(B,C,v),2*u-1));
  for(const sg of pair)shell.patch(paint,4,14,(u,v)=>pane(lerp(B,C,v),sg*(1-.058*u),.005));
  insetWindow(C,D,true);
 }
 for(const sg of pair){
  bits.patch(carbon,10,1,(u,v)=>pane(lerp(A+.019,A+.079,(u*(1-u)+.06*v)),sg*(.14+.67*u),.012));
 }
 if(!cab){
  for(const sg of pair){
   for(const [a,b] of [[A,B],[B,C],[C,D]]){
    window.patch(0x172233,7,3,(u,v)=>rail(lerp(a,b,u),v,sg));
    const accent=(f,scale)=>{
     bits.patch(black,7,1,(u,v)=>{
      const p=rail(lerp(a,b,u),f+scale*v,sg);p[0]+=.003*sg;return p;
     });
    };
    accent(0,.039);accent(.956,.044);
   }
   const pillar=(a,b,f,g,width,c,mat)=>{
    mat.patch(c,5,4,(u,v)=>{
     const p=rail(lerp(a,b,u)+width*v,lerp(f,g,u),sg);p[0]+=.008*sg;return p;
    });
   };
   if(split!==null) pillar(split,split-.008,0,1,.045,black,bits);
   else if(!m1)pillar(.191,.18,0,1,.026,black,bits);
   if(estate)pillar(.47,.445,0,1,.04,black,bits);
   // Rear cant rail and the reverse angle at the base of the C-pillar.
   const kink=estate?D-.12:C+(D-C)*.535;
   const rise=estate?.67:.41;
   const edge=u=>u<.22?lerp(kink-.045,kink,u/.22):lerp(kink,estate?C+.015:C-.016,(u-.22)/.78);
   const inner=u=>u<.22?u/.22*rise:lerp(rise,1,(u-.22)/.78);
   for (const [a,b] of [[0,.22],[.22,1]]) {
    shell.patch(paint,6,6,(u,v)=>{
     const f=lerp(a,b,u), s=lerp(edge(f),D,v);
     const p=rail(s,lerp(inner(f),1,v),sg);
     p[0]+=sg*(.011+.012*sin(Math.PI*v));return p;
    });
   }
   // Close the C pillar behind the kink with a smooth section to the rear window.
   shell.patch(paint,6,4,(u,v)=>{
    const s=lerp(kink-.045,D,u);
    const p=rail(s,v,sg);p[0]+=sg*.005;return p;
   });
   if(estate){
    const x=sg*glassX(C,1)*.84;
    bits.box(carbon,x,H+.026,(C+B+.065)*L/2,.042,.049,(C-B-.19)*L);
    for(const z of [C-.085,B+.15])bits.box(black,x,H-.008,z*L,.042,.072,.113);
   }
  }
 } else {
  const roundPoint=n=>Math.sign(n)*abs(n)**.62;
  function paddedSeat(mat,color,x,y,z,w,dy,d,tilt) {
   mat.patch(color,16,8,(u,v)=>{
    const elev=Math.PI*(v-.5),f=roundPoint(cos(elev));
    return [x+roundPoint(cos(u*tau))*w*f,y+roundPoint(sin(elev))*dy,z+roundPoint(sin(u*tau))*d*f+tilt*sin(elev)];
   });
  }
  bits.patch(rubber,14,9,(u,v)=>{
   const x=(u-.5)*1.532;
   return [x,h+.044+.019*(abs(x)/.762)**2,(B-.193+v*(C-B+.329))*L];
  });
  for (const sg of pair) {
   const x=.386*sg,z=C*L-.228;
   paddedSeat(bits,rubber,x,h+.097,z,.244,.154,.105,.038);
   paddedSeat(bits,carbon,x,h+.244,z+.029,.127,.089,.092,.018);
   paddedSeat(bits,0x15151a,x,h+.146,z+.146,.194,.085,.067,.017);
   paddedSeat(shell,paint,x,h+.104,z+.273,.196,.076,.184,-.031);
   bits.line(0x9ca5ac,[[-.219,0],[-.157,.159],[-.108,.178],[.101,.178],[.15,.151],[.21,0]].map(([dx,dy])=>[x+dx,h+.049+dy,z+.191]),.023);
   for(const k of pair)paddedSeat(bits,0x383435,x+k*.198,h+.117,z-.068,.049,.112,.058,.031);
  }
  bits.patch(black,18,6,(u,v)=>{
   const radius=.161+.019*sin(v*tau);
   return [-.364+radius*cos(u*tau),h+.037+radius*sin(u*tau),B*L+.182+.023*cos(v*tau)];
  });
 }
 for(const sg of pair) {
  // A-pillar lower corner, doors, handles and wing mirrors
  shell.patch(paint,8,2,(u,v)=>{
   const p=rail(lerp(A,B,u),1,sg);p[0]+=sg*.012*v;p[1]-=.028*v;return p;
  });
  const doorFront=Math.max(A+.037,F+arch/L+.025);
  const endDoor=split===null?Math.min(.248,R-arch/L-.04):R-.08;
  for(const s of split===null?[doorFront,endDoor]:[doorFront,split+.02,endDoor]){
   const cut=[];
   for(let t=1;t<=8;t++) {
    const p=profile(s+(t<5&&s===endDoor?-.012*(5-t):0),t);
    cut.push([sg*(p[0]+.003),p[1],p[2]]);
   }
   bits.line(dark,cut,.0055,2);
   if(s!==doorFront){
    const [x,y,z]=profile(s-.044,5);
    bits.box(dark,(x+.012)*sg,y+.006,z,.028,.034,.143);
    shell.box(paint,(x+.025)*sg,y+.011,z,.012,.023,.127);
   }
  }
  const ms=A+(B-A)*.305;
  const my=base(ms)+.084,mz=ms*L;
  bits.box(rubber,sg*(W-.05),my-.037,mz,.265,.039,.096);
  const bulb=(u,v)=>{
   let a=tau*u,b=Math.PI*.5*v;
   return [sg*(W+.053+.127*cos(a)*cos(b)),my+.074*sin(b),mz+.085*sin(a)*cos(b)];
  };
  bits.patch(carbon,12,3,(u,v)=>bulb(u,-v));
  shell.patch(g8?carbon:paint,12,3,bulb);
  bits.box(alloy,sg*(W+.056),my,mz+.065,.143,.055,.021);
  // Side vents / contrasting flying buttress
  if(g82){
   // An inset air extractor behind the wheel, and a rising rocker blade.
   const flank=(s,t,pad=0)=>{
    const i=Math.floor(t),a=profile(s,i),b=profile(s,i+1);
    return [sg*(lerp(a[0],b[0],t-i)+pad),lerp(a[1],b[1],t-i),s*L];
   };
   bits.patch(0x121418,10,3,(u,v)=>flank(lerp(F+.187,F+.187+.119*v+.011,u),3.395+v*.63,.007));
   bits.patch(carbon,8,2,(u,v)=>flank(lerp(F+.184,F+.327,u),3.883+v*.242,.017+.009*sin(v*3.14159)));
   for(const [j,col] of [0x60baff,0x2428a4,0xff2538].entries())
    bits.patch(col,1,1,(u,v)=>flank(F+.218+.008*(j+u)+.005*v,3.962+v*.136,.035));
   bits.patch(carbon,24,3,(u,v)=>{
    const s=lerp(F+.175,R-.17,u);
    const f=u*u;
    return [sg*(.935+.018*v-.018*f),y0-.019+v*(.07+.117*f),s*L];
   });
   bits.patch(0xff171e,24,1,(u,v)=>[sg*.954,y0+.022+v*.012+.016*u*u,lerp(F+.175,R-.17,u)*L]);
   shell.patch(shade,22,1,(u,v)=>flank(lerp(-.397,.374,u),1.986+v*.021+.013*u,.005));
   // Follow the hood surface so the painted borders stay clean at grazing angles.
   function hoodPoint(u,v,pad){
    const s=lerp(-.955,A-.014,u),w=width(s);
    const f=lerp(.108+.097*u,.267+.164*u,v);
    const y=deckHeight(s,w*f);
    return [sg*w*f,y+.005+pad,zAt(s,w*f)];
   }
   bits.patch(carbon,22,5,(u,v)=>hoodPoint(u,v,.003*sin(v*Math.PI)));
   bits.patch(0x292d35,22,2,(u,v)=>hoodPoint(u,.16+.52*v,.0035+.003*sin(Math.PI*v)));
   for(const d of [0,1]){
    bits.patch(0xa61b21,22,1,(u,v)=>hoodPoint(u,d+.043*(v-.5),.006));
   }
   for(const [off,c] of [[0,0x0d1117],[.022,0xff2033]]){
    bits.patch(c,16,2,(u,v)=>pane(lerp(B+.006,C-.005,u),sg*(.68+off+.021*v),.009+.004*sin(Math.PI*v)));
   }
   // The mirror cap meets the A-pillar with a short flying strut.
   bits.patch(carbon,8,2,(u,v)=>[sg*(W+.073-.139*u),my+.046+.047*sin(u*Math.PI*.618)+v*.02,mz-.018+.019*v]);
  }
  if(i8){
   // The floating quarter panel sweeps upward from the door to the rear haunch.
   const sideXs=[F+.26,.045,.214,.329];
   bits.line(black,sideXs.map((s,i)=>[sg*(width(s)+.005),shoulder(s)-[.47,.39,.245,.097][i],L*s]),.1);
   shell.patch(shade,13,3,(u,v)=>flank(lerp(F+.238,R-.177,u),2.13+u*u*1.3+.23*v,sg,.007));
  } else if(!g82){
   const first=F+arch/L+.025,last=R-arch/L-.025;
   // Bright trim on period cars, blue-grey carbon on more recent M designs.
   const metal=e30||m1||id===10?0xb7bbb9:0x303743;
   const line=e30?3.12:m1?3.85:suv?2.54:speedster?3.03:3.37;
   bits.patch(metal,18,1,(u,v)=>flank(lerp(first,last,u),line+.09*v+.12*sin(Math.PI*u),sg,.005));
   shell.patch(shade,17,1,(u,v)=>flank(lerp(first,last,u),line-.21+.12*v+.12*sin(Math.PI*u),sg,.003));
   if(!classic){
    const vent=id===10?.074:short?.146:suv?.187:id===5||id===4?.158:.125;
    const start=first+.014;
    bits.patch(0x12171d,10,3,(u,v)=>flank(start+vent*u+.022*v,3.54+.53*v-.20*u,sg,.009));
    for(let n=0;n<(id===9||suv?4:2);n++){
     bits.patch(metal,7,1,(u,v)=>flank(start+vent*.92*u+.02*v,3.64+.115*n+.052*v-.20*u,sg,.014));
    }
    bits.patch(carbon,17,2,(u,v)=>flank(lerp(first,last,u),1.04+v*(.22+.25*u*u),sg,.014));
   } else if(m1){
    for(let n=0;n<5;n++){
     bits.patch(0x121317,7,1,(u,v)=>flank(lerp(.193,.367,u),3.18+n*.22+.076*v+.20*u,sg,.009));
    }
   }
  }
  if(!classic){
   shell.line(shade,[-.971,-.905,-.756,-.64,A].map(s=>{let p=profile(s,11);return [sg*p[0],p[1]+.002,p[2]]}),.011,0);
  }
  if(carbonHood&&!g82){
   bits.patch(carbon,18,4,(u,v)=>{
    const s=lerp(-.89,A-.019,u);
    const x=sg*lerp(.174+.066*u,.335+.112*u,v);
    return [x,deckHeight(s,x)+.008,zAt(s,x)];
   });
   bits.patch(paint,18,1,(u,v)=>{
    const s=lerp(-.89,A-.019,u);
    const x=sg*(.335+.112*u+.007*v);
    return [x,deckHeight(s,x)+.01,zAt(s,x)];
   });
  }
  if(id===1||id===3||id===11||id===15){
   bits.patch(carbon,5,3,(u,v)=>{
    const s=lerp(-.803,-.622,u),x=sg*(.22+.122*v+.02*u);
    return [x,deckHeight(s,x)+.007-.003*v,s*L];
   });
  }
 }
 // Recesses, light units and badges follow the curvature of each bumper.
 function facet(e,mat,c,points,out=.009) {
  const pos=([x,y])=>[x,y,endZ(e,x)+out*e];
  // Subdivide long decals so their centres sit on the curvature of the nose.
  function tri(p,q,r) {
   const edges=[[p,q,r],[q,r,p],[r,p,q]];
   for(const [a,b,c] of edges) {
    const x=(a[0]+b[0])*.5,y=(a[1]+b[1])*.5;
    if(abs(a[0]-b[0])>.17||abs(a[1]-b[1])>.078||
       abs(endZ(e,x)-(endZ(e,a[0])+endZ(e,b[0]))*.5)>.003) {
     tri(a,[x,y],c);tri([x,y],b,c);return;
    }
   }
   const k=mat.point(pos(p),c);mat.point(pos(q),c);mat.point(pos(r),c);
   mat.i.push(k,k+1,k+2);
  }
  for(let i=1;i<points.length-1;i++)tri(points[0],points[i],points[i+1]);
 }
 function strip(e,mat,c,p,w,dist=.022,axis=1) {
  const points=[];
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i];
   const portions=Math.ceil(Math.max(1,abs(b[0]-a[0])/.075,abs(b[1]-a[1])/.055));
   for(let j=0;j<portions;j++)points.push([lerp(a[0],b[0],j/portions),lerp(a[1],b[1],j/portions)]);
  }
  points.push(p.at(-1));
  mat.patch(c,points.length-1,1,(_,v,i)=>{
   let [x,y]=points[i];
   if(axis===0)x+=(v-.5)*w;else y+=(v-.5)*w;
   return [x,y,endZ(e,x)+dist*e];
  });
 }
 function disc(e,x,y,radius,base,c,n=18,layer=0) {
  bits.patch(c,n,1,(u,v)=>[x+radius*v*cos(u*tau),y+radius*v*sin(u*tau),base+e*layer]);
 }
 function badgeAt(e,x,y,s=.043) {
  const base=endZ(e,x)+e*.017;
  disc(e,x,y,s*1.1,base,0xb6b8bf);
  disc(e,x,y,s,base,black,18,.002);
  for(let i=0;i<4;i++)bits.patch(i%2?0x0089ce:0xf8f8ff,5,1,(u,v)=>[x+s*.711*v*cos((i+u)*tau*.25),y+s*.711*v*sin((i+u)*tau*.25),base+.004*e]);
 }
 const fy=shoulder(-1)-.132,ry=shoulder(1)-.133;
 const plate=ry-(suv||estate?.225:.194);
 // The plate recess is shaped into the painted shell further below.
 if(!g82)facet(1,shell,shade,[[-.462,plate+.107],[.462,plate+.107],[.349,plate-.095],[-.349,plate-.095]],.01);
 if(g82){
  const paintLine=(low,high,x1,x2,color,depth=.009)=>shell.patch(color,3,24,(u,v)=>{
   const x=lerp(x1,x2,u),y=lerp(low,high,v);
   return [x,y,endZ(1,x)+depth];
  });
  // Two graphite bands from the race concept. The plate and badge sit above the bands.
  for(const sg of pair){
   paintLine(y0+.213,ry+.167,sg*.014,sg*.063,0x171820,.016);
   paintLine(y0+.213,ry+.167,sg*.062,sg*.067,0x551519,.018);
  }
 }
 const plateFrom=bits.p.length;
 bits.box(black,0,plate,L+.019,.474,.128,.018);
 bits.box(0xd6e0e5,0,plate,L+.03,.45,.108,.007);
 bits.box(0x1258ab,-.203,plate,L+.036,.031,.103,.005);
 letters(bits,'NEVA',.0115,.014,plate,L+.038,0x0c1521);
 const plateTo=bits.p.length;
 if(!m1)badgeAt(1,0,ry+.018);
 else for(const sg of pair)badgeAt(1,sg*.71,ry+.066,.039);
 const emblemX=.34;
 const markY=ry-.097;
 const dx=.011;
 for(let i=0;i<3;i++){
  const x=emblemX+(i-1)*dx;
  facet(1,bits,[0x40b8fc,0x1654cb,0xea183b][i],[[x,markY-.016],[x+.013,markY+.016],[x+.023,markY+.016],[x+.01,markY-.016]],.017);
 }
 letters(bits,badge,.005,emblemX+.041+badge.length*.0125,markY,endZ(1,emblemX)+.023,0xd4d8dc);
 const valance=y0+.186;
 // Trunk and liftgate gaps follow the rear skin. Distinct coupé, wagon and
 // wide upright openings carry the joint all the way around the lamps.
 const liftgate=estate||id===18;
 const seamLow=plate-(liftgate?.146:.131);
 const seamWidth=width(1)*(liftgate?.843:classic?.694:g82?.746:.769);
 for(const sg of pair){
  const seam=new T.CatmullRomCurve3([
   [0,seamLow],[.44*seamWidth,seamLow+.002],[.81*seamWidth,seamLow+.017],
   [.936*seamWidth,seamLow+.064], [seamWidth,ry-.063],
   [seamWidth+.005,ry+.067],[seamWidth-.007,ry+.137],
  ].map(([x,y])=>new T.Vector3(sg*x,y,0)));
  bits.patch(dark,24,1,(u,v)=>{
   const q=seam.getPoint(u),t=seam.getTangent(u),edge=(v-.5)*.006;
   const x=q.x-t.y*edge;
   return [x,q.y+t.x*edge,endZ(1,x)+.0075];
  });
  shell.patch(shade,22,1,(u,v)=>{
   const q=seam.getPoint(u*.985),t=seam.getTangent(u*.985),edge=(v-1.6)*.005;
   const x=q.x-t.y*edge;
   return [x,q.y+t.x*edge,endZ(1,x)+.009];
  });
 }
 for (const e of pair) {
  // Black chin and subtle pinstripe.
  bits.patch(black,20,1,(u,v)=>{
   const x=(u*2-1)*(width(e)*.974+.02*v);
   return [x,y0-.026+.022*v,endZ(e,x)+e*(.081-.039*v)];
  });
  bits.patch(carbon,20,1,(u,v)=>{
   const x=(u*2-1)*(width(e)*.974+.02);
   return [x,y0-.004+.044*v,endZ(e,x)+e*(.042-.044*v)];
  });
 }
 for(const sg of pair){
  const poly=(e,b,c,xy,d)=>facet(e,b,c,xy.map(([x,y])=>[x*sg,y]),d);
  const led=(e,b,c,xy,w,d,axis)=>strip(e,b,c,xy.map(([x,y])=>[x*sg,y]),w,d,axis);
  const tailX=g82?.19:classic?.328:id===3?.399:id===5?.124:i8?.151:id===13?.366:
   id===1||id===11||id===16?.304:id===17?.182:id===18?.134:id===14?.273:.224;
  const outer=width(1)*.984;
  const rise=g82?.033:classic?0:id===13?.057:id===14?.049:id===18?.053:id===11?-.022:id===1?-.012:.019;
  const thick=g82?.155:classic?.16:id===10||id===11||id===13?.145:id===3||id===1?.121:
   id===5||id===14||id===18?.064:id===6||id===7?.078:.098;
  const lamp=(u,y)=>[lerp(tailX,outer,u),ry+rise*u+y*thick];
  if(i8||m1)poly(1,bits,black,[[.001,ry+.094],[outer,ry+.086],[outer,ry-.088],[.001,ry-.082]],.015);
  poly(1,bits,0x240811,[lamp(0,.41),lamp(.45,.568),lamp(1,.58),lamp(1,-.54),lamp(.346,-.716),lamp(0,-.331)],.022);
  poly(1,bits,g82?0x420a14:0x701025,[lamp(.025,.328),lamp(.43,.412),lamp(.985,.49),lamp(.972,-.412),lamp(.432,-.55),lamp(.065,-.226)],.027);
  if(classic||id===10||id===16){
   led(1,stop,0xff2642,[lamp(.036,.235),lamp(.942,.235)],.035,.035);
   led(1,bits,0xb9b8b2,[lamp(.031,-.103),lamp(.34,-.103)],.029,.035);
   led(1,bits,0xd76612,[lamp(.603,-.143),lamp(.953,-.143)],.043,.035);
   led(1,stop,0xe9122e,[lamp(.044,-.386),lamp(.946,-.386)],.022,.035);
  } else {
   const mainLED=id===1||id===11?[lamp(.012,.19),lamp(.411,.18),lamp(.511,-.155),lamp(.693,-.168),lamp(.91,-.1)]:
    id===5||id===17?[lamp(.034,.12),lamp(.411,.108),lamp(.482,-.316),lamp(.654,-.324),lamp(.757,.17),lamp(.943,.212)]:
    id===13?[lamp(.052,-.188),lamp(.285,.034),lamp(.732,.093),lamp(.926,.291)]:
    id===14||id===18?[lamp(.024,.225),lamp(.342,.203),lamp(.455,-.156),lamp(.815,-.101),lamp(.939,.173)]:
    id===6||id===7||id===9?[lamp(.04,.081),lamp(.463,.096),lamp(.605,-.246),lamp(.954,-.192)]:
    id===0||id===8||i8 ?
    [lamp(.018,.19),lamp(.311,.34),lamp(.408,.21),lamp(.516,-.283),lamp(.811,-.227),lamp(.95,.245)]:
    [lamp(.036,-.1),lamp(.334,-.32),lamp(.702,-.302),lamp(.829,.16),lamp(.975,.19)];
   if(g82){
    // The light bar narrows on the trunk and turns upward at the outer lens.
    const points=[lamp(.038,.122),lamp(.273,.167),lamp(.425,.078),lamp(.515,-.225),
     lamp(.604,-.343),lamp(.754,-.332),lamp(.881,-.216),lamp(.943,-.076),lamp(.966,.239),lamp(.972,.408)];
    const trace=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,0)));
    const ribbon=(surface,color,width,depth)=>surface.patch(color,42,1,(u,v)=>{
     const point=trace.getPoint(u),tangent=trace.getTangent(u);
     const edge=(v-.5)*width*lerp(.68,1.14,u);
     const x=point.x-tangent.y*edge;
     return [sg*x,point.y+tangent.x*edge,endZ(1,x)+depth];
    });
    ribbon(bits,0x7d0a15,.055,.04);
    ribbon(stop,0xff311a,.028,.048);
    ribbon(stop,0xff8367,.010,.051);
    ribbon(stop,0xff8858,.009,.049);
    led(1,bits,0xa62938,[lamp(.134,-.087),lamp(.326,-.107),lamp(.472,-.216)],.009,.041);
   } else led(1,stop,0xff2137,mainLED,.022,.038);
   if([1,9,11,13].includes(id)){
    led(1,stop,0xe21025,[lamp(.162,-.197),lamp(.46,-.356),lamp(.953,-.372)],.017,.041);
    led(1,bits,0x9398a1,[lamp(.079,.302),lamp(.374,.313)],.014,.042);
   } else if(!g82)led(1,stop,0xe21025,[lamp(.323,.306),lamp(.691,.339),lamp(.941,.312)],.012,.037);
   if(id===8||id===3)for(let k=0;k<4;k++){
    const u=.499+.091*k;
    led(1,stop,0xff3948,[lamp(u,.306),lamp(u+.084,-.217)],.011,.036);
   }
   const wrap=(u,t,pad)=>{
    const s=lerp(1,classic?.904:.856,u);
    return flank(s,lerp(4.23+.46*u,7.53+.22*u,t),sg,pad);
   };
   bits.patch(0x370915,14,6,(u,v)=>wrap(u,lerp(v,.52,.78*u*u),.005));
   bits.patch(0x790d23,14,3,(u,v)=>wrap(u,lerp(.29,.83,v)-.35*u*v,.008));
   stop.patch(g82?0xff3d35:0xe81638,14,2,(u,v)=>wrap(u,.54+.167*(v-.5)+.08*sin(Math.PI*u),.01));
  }
  const endDiffuser=outer*(classic?.96:g82?.888:i8?.85:.914);
  const upperValance=x=>{
   const span=x/endDiffuser;
   return classic?y0+.124:g82?valance+.055-.093*span**4:valance+.025-.071*span**4;
  };
  const lowerValance=x=>y0-.01+.049*(x/endDiffuser)**3;
  bits.patch(0x0b0c11,28,12,(u,v)=>{
   const x=u*endDiffuser,y=lerp(lowerValance(x),upperValance(x),v);
   return [sg*x,y,endZ(1,x)+.032+.023*sin(Math.PI*v)];
  });
  bits.patch(classic?rubber:carbon,28,3,(u,v)=>{
   const x=u*endDiffuser,y=upperValance(x)+.034*v;
   return [sg*x,y,endZ(1,x)+.035+.017*sin(Math.PI*v)];
  });
  if(!classic)bits.patch(0x33363d,28,1,(u,v)=>{
   const x=u*endDiffuser,y=upperValance(x)+.022+.004*v;
   return [sg*x,y,endZ(1,x)+.044];
  });
  led(1,bits,0x990c26,[[.623,valance+.063],[outer*.95,valance+.089]],.023,.022);
  if(e30||m1){
   for(const e of pair){
    const y=e<0?fy-.133:plate-.126;
    bits.patch(black,8,1,(u,v)=>{
     const x=sg*u*width(e)*.98;
     return [x,y+v*.046,endZ(e,x)+e*.046];
    });
    bits.line(rubber,[[sg*width(e)*.97,y+.02,endZ(e,width(e)*.97)+e*.046],[sg*width(.925*e),y+.02,L*.925*e],[sg*width(.83*e),y+.02,L*.83*e]],.043);
   }
  }
  if(g82){
   poly(1,bits,black,[[outer-.073,ry-.097],[outer-.028,ry-.078],[outer-.042,valance+.12],[outer-.096,valance+.144]],.013);
  } else if(g8||id===3||id===5||id===17||id===18){
   poly(1,bits,black,[[outer-.037,ry-.111],[outer-.002,ry-.088],[outer-.026,valance+.121],[outer-.068,valance+.15]],.023);
  }
  for(const x of (classic?[]:g82?[.061,.174,.306]:id===3||i8?[.111,.258]:[.154,.283])){
   bits.patch(carbon,8,2,(u,v)=>{
    const side=sg*(x+.011*(v*2-1));
    const y=lerp(lowerValance(x)+.015,upperValance(x)-.038,u);
    return [side,y,endZ(1,x)+.049+.034*sin(u*Math.PI*.85)*(1-.32*v)];
   });
  }
  if(!i8){
   for(const offset of classic?[0]:[-.064,.064]){
    if(classic&&sg>0)continue;
    const x=(classic?.59:id===3?.403:.473)*sg+offset,z=endZ(1,x)+.082,y=y0+.097;
    for(const [rad1,rad2,d,c] of [[.055,.052,-.118,alloy],[.053,.046,.006,0xd7d8d9],[.046,.044,-.056,black]]){
     bits.patch(g82?(d>0?0x6a6d74:0x1e2025):c,g82?24:16,1,(u,v)=>{
      const r=lerp(rad1,rad2,v);
      return [x+r*cos(tau*u),y+r*sin(tau*u),z+d*v];
     });
    }
    disc(1,x,y,.045,z-.05,black,12);
    for(const [rad,len,c] of [[.041,.414,0x309eff],[.029,.465,0xd6fdff]]){
     fire.patch(c,8,1,(u,v)=>[x+rad*(1-v)*cos(tau*u),y+rad*(1-v)*sin(tau*u),z+len*v]);
    }
   }
  }
  // Twin grilles. Deep, vertical openings on the current M3/M4, narrower on older generations.
  const kw=g82?.327:m1?.108:e30?.097:g8?.283:id===5?.369:suv?.402:id===3?.296:id===10||id===16?.226:
   id===13?.276:id===6||id===7||id===14?.351:.315;
  const top=fy+(classic?.076:.088),btm=g82?y0+.059:g8?y0+.087:classic?fy-.072:fy-(suv?.144:.089);
  const frame=(pad)=>[[.015+pad,top-.026-pad],[.044+pad,top-pad],[kw-.045,top-.01-pad],[kw-pad,top-.046-pad],[kw-(g8?.053:.018)-pad,btm+.023+pad],[kw-.074-pad,btm+pad],[.041+pad,btm+pad],[.015+pad,btm+.028+pad]];
  if(g82){
   poly(-1,bits,0x121219,frame(-.008),.021);
   poly(-1,bits,0xfc1b25,frame(.001),.025);
  } else poly(-1,bits,id===1?0xaf8a4f:classic?alloy:carbon,frame(0),.024);
  poly(-1,bits,0x020303,frame(.012),.027);
  if(g82){
   // Paired horizontal spars with the central bumper bar.
   for(const [f,d] of [[.18,.012],[.303,.011],[.426,.011],[.54,.034],[.669,.011],[.791,.011],[.873,.011]]){
    const y=lerp(btm,top,f);
    led(-1,bits,0x1e2026,[[.019,y],[.158,y+.003],[kw-.044,y+.006]],d,.053);
    led(-1,bits,0x616668,[[.019,y+d*.47],[.158,y+d*.47+.003],[kw-.044,y+d*.47+.006]],.0028,.054);
   }
   for(let j=0;j<9;j++){
    const x=.037+j*.026;
    led(-1,bits,0x13181e,[[x,btm+.025],[x,top-.036]],.004,.033,0);
   }
   if(sg<0)for(let j=0;j<3;j++){
    const x=.242-j*.012;
    poly(-1,bits,[0x45b2ff,0x202abe,0xe4172a][j],[[x,top-.123],[x-.014,top-.087],[x-.025,top-.087],[x-.011,top-.123]],.066);
   }
  } else if(g8||id===3||suv||id===5){
   for(let y=btm+.054;y<top-.031;y+=.051)led(-1,bits,0x30333a,[[.03,y],[kw-(g8?.065:.025),y]],.012,.034);
  }else{
   for(let x=.046;x<kw-.038;x+=.029)led(-1,bits,0x242429,[[x,top-.024],[x,btm+.023]],.009,.033,0);
  }
  const frontEdge=width(-1)*.974,inner=Math.max(.278,kw+.045),hl=fy+.012;
  const beam=(u,v)=>[lerp(inner,frontEdge,u),hl+v+(classic?0:.044*u)];
  if(g82){
   const brow=[beam(0,.039),beam(.105,.056),beam(.47,.067),beam(.804,.073),beam(1,.052),beam(.972,-.012),beam(.919,-.064),
    beam(.694,-.074),beam(.322,-.089),beam(.081,-.061),beam(.016,-.022)];
   poly(-1,bits,0x06080e,brow,.018);
   poly(-1,bits,0x131e2c,brow.map(([x,y])=>[lerp(.667,x,.94),lerp(hl,y,.86)]),.031);
   led(-1,bits,0x48515d,[beam(.064,.037),beam(.43,.061),beam(.875,.049)],.014,.043);
   for(const u of [.067,.458]){
    const [x,y]=beam(u+.153,.001);
    disc(-1,sg*x,y,.041,endZ(-1,x)-.047,0x384554);
    disc(-1,sg*x,y,.034,endZ(-1,x)-.051,0x090d14);
    disc(-1,sg*x,y+.003,.018,endZ(-1,x)-.054,0x44597e);
    led(-1,bits,0x697b8c,[beam(u+.081,.019),beam(u+.206,.024)],.018,.066);
    led(-1,bits,0x29354a,[beam(u+.081,.007),beam(u+.206,.012)],.014,.066);
    led(-1,bits,0x8e6116,[beam(u,.016),beam(u+.038,-.022),beam(u+.102,-.043),beam(u+.246,-.039),beam(u+.327,.024)],.028,.057);
    led(-1,light,0xffca18,[beam(u,.016),beam(u+.038,-.022),beam(u+.102,-.043),beam(u+.246,-.039),beam(u+.327,.024)],.014,.060);
    led(-1,bits,0xb7881c,[beam(u+.038,-.044),beam(u+.184,-.061),beam(u+.283,-.044)],.01,.066);
   }
   bits.patch(0x0d1522,12,4,(u,v)=>{
    const s=lerp(-1,-.887,u);
    return flank(s,lerp(4.31+2.35*u,7.45+.4*u,v),sg,.005);
   });
   bits.patch(0x404d60,12,1,(u,v)=>flank(lerp(-1,-.887,u),7.2+.63*u+.13*v,sg,.007));
  } else if(e30){
   poly(-1,bits,black,[[.101,fy+.096],[.816,fy+.096],[.816,fy-.097],[.101,fy-.097]],.025);
   for(const x of [.501,.689]){
    disc(-1,sg*x,fy,.089,endZ(-1,x)-.038,alloy);
    light.patch(0xffffd6,16,1,(u,v)=>[x*sg+.068*v*cos(tau*u),fy+.068*v*sin(tau*u),endZ(-1,x)-.076]);
   }
  } else if([10,11,13,16].includes(id)) {
   poly(-1,bits,black,[beam(0,.068),beam(.62,.096),beam(1,.092),beam(.907,-.044),beam(.371,-.082),beam(.064,-.074)],.026);
   for(const u of [.243,.59]){
    const [x,y]=beam(u,.002);
    light.patch(0xe4f6ff,16,1,(a,v)=>{
     const px=sg*(x+(.051+.009*v)*cos(a*tau));
     return [px,y+(.051+.009*v)*sin(a*tau),endZ(-1,px)-.049];
    });
   }
   led(-1,bits,0x934115,[beam(.764,.006),beam(.933,.012)],.064,.047);
  } else if(!m1) {
   poly(-1,bits,black,[beam(0,.038),beam(.72,.063),beam(1,.061),beam(.946,-.032),beam(.417,-.074),beam(.055,-.05)],.021);
   const ledTint=id===0||id===1||id===2?0xffbe29:0xc2ecff;
   for(const u of [.112,.481]){
    const shape=id===3?[beam(u,.01),beam(u+.115,-.04),beam(u+.237,-.019)]:
     [beam(u,.005),beam(u+.073,-.032),beam(u+.204,-.036),beam(u+.305,.015)];
    led(-1,light,ledTint,shape,.019,.038);
    led(-1,bits,0x778497,[beam(u+.058,.014),beam(u+.209,.016)],.023,.029);
   }
   bits.line(black,[[sg*frontEdge,hl+.058,endZ(-1,frontEdge)-.017],[sg*width(-.87),hl+.091,-.87*L]],.062);
  } else {
   bits.box(rubber,sg*.614,fy-.166,-L-.004,.316,.101,.047);
   light.box(0xfdf6c9,sg*.614,fy-.166,-L-.033,.289,.076,.02);
  }
  const baseIntake=fy-(suv?.18:.139);
  const inX=g8?.286:classic?.462:.479;
  if(!g8)poly(-1,bits,black,[[0,y0+.04],[0,baseIntake],[.316,baseIntake],[.432,y0+.065]],.013);
  if(e30) {
   bits.box(carbon,.598*sg,fy-.226,-L+.008,.255,.118,.074);
   bits.box(0xc3b99f,.598*sg,fy-.226,-L-.033,.208,.082,.021);
  }
  if(g82){
   const x=frontEdge;
   poly(-1,bits,black,[[.294,y0+.037],[.346,baseIntake+.013],[x-.123,baseIntake+.054],[x-.071,baseIntake-.061],[x-.177,y0+.039]],.03);
   poly(-1,bits,0x191c21,[[x-.143,y0+.039],[x-.062,baseIntake+.051],[x-.007,baseIntake+.094],[x-.018,y0+.084]],.046);
   for(let i=0;i<8;i++){
    const y=y0+.08+i*.033;
    led(-1,bits,0x252731,[[.367,y],[.572,y+.008],[x-.17,y+.008]],.006,.039);
   }
   led(-1,bits,0x34383e,[[.332,y0+.057],[.431,y0+.101],[x-.128,baseIntake+.027]],.035,.051);
   bits.patch(carbon,13,3,(u,v)=>{
    const px=sg*lerp(.282,x+.011,u);
    return [px,y0-.012+.076*v+.041*u**3,endZ(-1,px)-.131+.062*v];
   });
   bits.patch(0x191c21,13,1,(u,v)=>{
    const px=sg*lerp(.282,x+.011,u);
    return [px,y0+.064+.041*u**3,endZ(-1,px)-.069+.086*v];
   });
   led(-1,bits,0xff1a27,[[.29,y0+.012],[.591,y0+.012],[x-.022,y0+.039]],.012,.136);
   bits.patch(0x0d1117,8,2,(u,v)=>{
    const s=lerp(-1,-.923,u);
    return [sg*(width(s)+.006),y0+.059+v*.082*(1-u)+.079*u,zAt(s,width(s))-.046*(1-u)];
   });
  } else if(!classic){
   shell.patch(shade,7,2,(u,v)=>{
    const x=sg*lerp(inX-.013,frontEdge-.026,u),y=baseIntake+.061*u+.052*v;
    return [x,y,endZ(-1,x)-.019*sin(v*Math.PI)-.008];
   });
   poly(-1,bits,black,[[inX,y0+.053],[inX+.043,baseIntake],[frontEdge-.055,baseIntake+.052],[frontEdge-.01,y0+.118],[.651,y0+.037]],.026);
   for(let k=0;k<3;k++){
    const y=lerp(y0+.084,baseIntake-.032,k*.5);
    led(-1,bits,carbon,[[inX+.039,y],[frontEdge-.053,y+.011]],.014,.035);
   }
  }
 }
 if(!m1)badgeAt(-1,0,fy+.127,.039);
 // High brake light, spoiler options, louvres.
 if(!cab&&!m1){
  const s=estate?C+.032:D-.061;
  stop.line(0xff1736,[-.216,0,.216].map(u=>pane(s,u,.012)),.019,2);
 }
 if(id===11||e30){
  for(const sg of pair)bits.box(black,sg*.496,h+.137,L-.21,.044,.216,.162);
  const spoiler=e30?shell:bits;
  spoiler.box(e30?paint:carbon,0,h+.25,L-.176,1.601,.045,.244);
  for(const sg of pair)spoiler.box(e30?paint:carbon,sg*.793,h+.236,L-.173,.034,.141,.29);
 }else if(estate||id===18){
  bits.box(carbon,0,H-.035,L*(C+.028),1.436,.058,.298);
  stop.box(0xff2140,0,H-.046,L*(C+.028)+.152,.455,.021,.009);
 }else if(m1){
  for(let k=0;k<9;k++){
   const s=lerp(C+.032,D-.042,k/8);
   bits.box(black,0,height(s)+.055,L*s,1.281,.034,.156);
  }
 }else{
  const csl=id===0||id===3||id===10;
  const lip=g82?.062:csl?.081:.040;
  const lipPoint=(x,t)=>{
   const across=abs(x)/(W*(g82?.901:.853));
   const s=[.909,.989,1][t];
   return [x,deckHeight(s,x)+.015+lip*(1-abs(t-1))*(1-across**5),
    zAt(s,x)+[0,.045,.006][t]];
  };
  for(const [a,b] of [[0,1],[1,2]]){
   (csl?shell:bits).patch(csl?paint:carbon,22,1,(u,v)=>lipPoint((u*2-1)*W*(g82?.901:.853),lerp(a,b,v)));
   if(g82)for(const sg of pair)shell.patch(0x171820,3,1,(u,v)=>{
    const p=lipPoint(sg*lerp(.014,.063,u),lerp(a,b,v));
    p[1]+=.004;
    return p;
   });
  }
 }
 // Impact targets remain disjoint. Keep the wheel opening clear at full compression.
 function sideDent(x,y,z,sg){
  if(x*sg<=0)return [x,y,z];
  const nearestAxle=L*(abs(z-L*F)<abs(z-L*R)?F:R);
  const wheelDistance=Math.hypot(y-r,z-nearestAxle);
  const clearance=sat((wheelDistance-arch-.015)/.19);
  const side=sat((sg*x-.23)/.325)*clearance;
  const nose=Math.exp(-((y-(suv?.748:.576))**2/.08+(z+L-.07)**2/.184));
  const tail=Math.exp(-((y-ry+.112)**2/.069+(z-L+.025)**2/.132));
  const panel=Math.exp(-((y-(suv?.681:.525))**2/.079+(z-.148)**2/.511));
  const crease=Math.sin(23*y+3*z)*.025;
  return [x-sg*side*(.136*nose+.099*tail+(.103+crease)*panel),
   y+side*(.084*nose-tail*.052+panel*.021),
   z+side*(.164*nose-.158*tail+.044*panel)];
 }
 // Each higher stage exposes more marks using the same two overlay meshes.
 const scuffIndices=[];
 for(const sg of pair){
  const marks=sg===1?scratches:scuffL;
  const stages=[];
  for(let i=0;i<12;i++){
   const k=i*.31, x=(.47+(k*.301)%.28)*W,y=ry-.186+(k*.421)%.195;
   const c=i%4===0?0xb5b3b0:i%3===1?0x242022:0x53463f;
   const edge=i<4?.005:i<8?.010:.018;
   for(const e of (i<4?[1]:pair)){
    const yf=e<0?y+fy-ry-.033:y;
    marks.line(c,Array.from({length:5},(_,j)=>{
     const px=sg*(x+j*.025);
     return [px,yf+(j*.014+.009*sin(j*1.5+i))*sg,endZ(e,px)+e*.062];
    }),edge);
   }
   const start=-.358+i*.034;
   const end=start+.215+.016*i;
   marks.line(c,Array.from({length:12},(_,j)=>{
    const u=j/11;
    return flank(lerp(start,end,u),2.72+i*.119-.13*sin(j*.7+i),sg,.013);
   }),edge);
   if(i%4===3)stages.push(marks.i.length);
  }
  scuffIndices.push(stages);
 }
 for (const [axle,sg] of [[F,-1],[F,1],[R,-1],[R,1]]) {
  bits.box(id===1?0xe8a425:0xb51325,sg*(width(axle)-.063),r,axle*L+.151,.042,.183,.076);
 }
 // Draw the rear bumper out into the arches and roll it under the diffuser.
 // The aperture under the deck and the plate pocket are true profile changes.
 function fasciaDepth(x,y,e){
  const u=sat((y-y0)/(shoulder(e)-y0));
  const across=abs(x)/W;
  let lift=e<0?.054-.142*u**3:.014-.116*u*u;
  if(e>0){
   const bumper=Math.exp(-(((y-y0-.242)/.168)**2))*(.071+.058*across-.025*across**4);
   const upperLip=Math.exp(-(((y-ry-.108)/.096)**2))*(liftgate?.041:.066);
   const pocket=Math.exp(-(((y-plate+.025)/(liftgate?.133:.128))**4+(across/.486)**4))*(g82?.10:.093);
   const taillightShelf=Math.exp(-(((y-ry+.023)/.068)**2))*.038*(1-.64*across);
   lift+=(bumper+upperLip-pocket-taillightShelf)*(g82?1:classic?.42:.8)-.052*across**2.8;
  }else if(!classic){
   lift+=.045*Math.exp(-(((u-.48)/.25)**2))*across**2-.044*across**3;
  }
  if(classic) lift*=.67;
  if(m1&&e<0)lift=.063-.252*u*u;
  return lift-.069*(1-sat((y-y0)/.24))**2;
 }
 function fasciaWarp(x,y,z){
  const progress=sat((abs(z)/L-.74)/.185);
  const edge=progress*progress*(3-2*progress);
  if(edge<=0)return [x,y,z];
  const direction=Math.sign(z),lower=sat((y-y0)/.2);
  return [x*(1-.017*edge*(1-lower)),y,z+direction*edge*fasciaDepth(x,y,direction)];
 }
 // Keep the plate and lettering rigid inside the recessed panel.
 const plateDepth=fasciaDepth(.238,plate+.063,1)+.009;
 for(const batch of [shell,window,bits,stop,light,fire,scratches,scuffL].filter(Boolean)){
  for(let i=0;i<batch.p.length;i+=3){
   if(batch===bits&&i>=plateFrom&&i<plateTo){
    batch.p[i+2]+=plateDepth;
    continue;
   }
   const [x,y,z]=fasciaWarp(batch.p[i],batch.p[i+1],batch.p[i+2]);
   batch.p[i]=x;batch.p[i+1]=y;batch.p[i+2]=z;
  }
 }
 const bareMetal=[0,1,3,5,6,9,10,14,16,19].includes(id);
 const body=shell.build(chassis,{roughness:bareMetal?.257:.292,metalness:bareMetal?.51:.43,
  clearcoat:1,clearcoatRoughness:g82?.115:.132,envMapIntensity:g82?1.45:1.27});
 surfaceDetail(body.material,true);
 // Use tangents on the loft for the long panels. Averaging the triangles
 // would favor the longest intervals around the much denser wheel cuts.
 const normals=body.geometry.attributes.normal;
 const tangent=new T.Vector3(),across=new T.Vector3(),normal=new T.Vector3();
 const rowSpan=knots.length;
 const sidePoint=(s,t,sg)=>fasciaWarp(...side(sg,profile(s,t)));
 for(const [sideIndex,sg] of pair.entries()){
  // The left and right lofts are the first two shell patches. Trim and
  // narrow lip geometry between them has its own normals.
  const sideStart=loftStarts[sideIndex];
  for(let i=0;i<rowSpan;i++){
   const s=knots[i];
   const s0=Math.max(-1,s-.003),s1=Math.min(1,s+.003);
   for(let row=0;row<15;row++){
    const t0=Math.max(0,row-1),t1=Math.min(14,row+1);
    const [xa,ya,za]=sidePoint(s0,row,sg),[xb,yb,zb]=sidePoint(s1,row,sg);
    const [xc,yc,zc]=sidePoint(s,t0,sg),[xd,yd,zd]=sidePoint(s,t1,sg);
    tangent.set(xb-xa,yb-ya,zb-za);across.set(xd-xc,yd-yc,zd-zc);
    normal.crossVectors(tangent,across).normalize();
    if(row===14){normal.x=0;normal.normalize()}
    normals.setXYZ(sideStart+i+row*rowSpan,normal.x,normal.y,normal.z);
   }
  }
 }
 body.castShadow=true;
 const glass=window.build(chassis,{roughness:.26,metalness:.04,clearcoat:.63,clearcoatRoughness:.18,
  specularIntensity:.77,ior:1.49,envMapIntensity:.7});
 shadeGlazing(glass.material,W,[L*A,L*B,L*C,L*D]);
 const detail=bits.build(chassis,{roughness:.347,metalness:.40,envMapIntensity:.88});
 surfaceDetail(detail.material,false);
 const runningLights=g82?1.49:classic?.83:1.19;
 const red=stop.build(chassis,{emissive:g82?0xff482e:0xf8122a,emissiveIntensity:runningLights,roughness:.26,metalness:.18});
 const lamps=light.build(chassis,{emissive:id===1||id===0||id===2?0xffcf45:0xc2ecff,emissiveIntensity:2.33,roughness:.23,metalness:.17});
 const scuff=scratches.build(chassis,{transparent:true,opacity:.87,depthWrite:false,roughness:.82});
 const left=scuffL.build(chassis,{transparent:true,opacity:.87,depthWrite:false,roughness:.82});
 const exhaust=i8?null:fire.build(chassis,{emissive:0x1289ff,emissiveIntensity:1.8});
 const rim=[0x343b49,0xb38a5d,0x535f70,0xb7bac4,0x57433d,0x626677,0x748389,0x978688,
            0x384353,0x9295a3,0xadb2bc,0x4f535d,0xb5b7bc,0xa6a6af,0x6d7585,0xb9c7cd,
            0x6e778a,0x545e62,0x51474a,0xb8bbbf][id];
 const wheelGeo=wheel(r,spokes,rim,0x82858b,id);
 const wheels=wheelGeo.build(group,{roughness:.33,metalness:.47,envMapIntensity:.99},4);
 for(const [name,node] of Object.entries({Body:body,Glass:glass,Trim:detail,RearLights:red,Headlights:lamps,
    ScuffsLeft:left,ScuffsRight:scuff,Boost:exhaust,Wheels:wheels}))if(node)node.name=name;
 const deform=[body,detail,red,lamps,left,scuff,exhaust].filter(Boolean);
 for(const mesh of deform){
  const pos=mesh.geometry.attributes.position;
  mesh.geometry.morphAttributes.position=pair.map(sg=>{
   const warp=new T.BufferAttribute(new Float32Array(pos.array.length),3);
   warp.name=sg<0?'DamageLeft':'DamageRight';
   for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    warp.setXYZ(i,...sideDent(x,y,z,sg));
   }
   return warp;
  });
  mesh.updateMorphTargets();
 }
 // Discard the authoring buffers once their typed copies belong to Three.
 for(const batch of [shell,window,bits,stop,light,fire,scratches,scuffL,wheelGeo].filter(Boolean)){
  batch.p=batch.c=batch.i=null;
 }
 wheels.instanceMatrix.setUsage(T.DynamicDrawUsage);
 const scratch=new T.Object3D();
 let angle=0,time=0,rideScale=1;
 group.userData.bodySize=shapes[id].slice(1,6);
 group.userData.wheelScale=factor=>{
  rideScale=Number.isFinite(factor)?lerp(1,1.31,sat((factor-1)/.31)):1;
 };
 group.userData.update=(speed=0,steer=0,braking=false,damage=0,boost=false,dt=0,leftDamage=damage,rightDamage=damage)=>{
  const leftWear=sat(leftDamage/100),rightWear=sat(rightDamage/100);
  time+=dt;
  for(const mesh of deform){
   mesh.morphTargetInfluences[0]=leftWear;
   mesh.morphTargetInfluences[1]=rightWear;
  }
  for(const [i,mark] of [left,scuff].entries()){
   const wear=i===0?leftWear:rightWear;
   const stage=damageStage(wear*100);
   mark.visible=stage>0;
   mark.geometry.setDrawRange(0,scuffIndices[i][stage-1]??0);
   mark.material.opacity=Math.min(.91,.18+wear);
  }
  red.material.emissiveIntensity=braking?3.8:runningLights;
  if(exhaust){
   exhaust.visible=!!boost;
   exhaust.material.emissiveIntensity=2.2+.65*sin(49*time);
  }
  angle=(angle-dt*speed/(r*rideScale))%tau;
  const wheelLift=r*(rideScale-1);
  let index=0;
  for(const axle of [F,R])for(const sg of pair){
   scratch.position.set(sg*(width(axle)-.153+(rideScale-1)*.36),r+wheelLift,axle*L);
   scratch.scale.set(1+(rideScale-1)*.48,rideScale,rideScale);
   const yaw=axle===F?-steer*.171:0;
   scratch.rotation.set(angle*sg,yaw+(sg<0?Math.PI:0),0,'YXZ');
   scratch.updateMatrix();
   wheels.setMatrixAt(index++,scratch.matrix);
  }
  wheels.instanceMatrix.needsUpdate=true;
  const load=sat(abs(speed)*.043);
  chassis.rotation.z=-steer*load*.032;
  chassis.rotation.x=(braking?-.023:boost?.013:0)*load;
  chassis.position.y=wheelLift*1.78+.003*sin(time*21)*load;
 };
 group.userData.update();
 return group;
}
