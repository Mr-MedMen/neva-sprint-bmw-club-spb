import * as T from './three.module.js';
import {makeCar} from './cars.js';

// Software fallback for WebViews without a WebGL2 context. Render the same geometry
// as the normal game. Retain the last mesh for rotating the garage camera.
let last;
function prepare(id,color,leftDamage,rightDamage) {
 if(last && id===last.id && color===last.color&&leftDamage===last.leftDamage&&rightDamage===last.rightDamage)return last;
 const car=makeCar(id,color),pos=[],normal=[],rgb=[],type=[],tri=[];
 car.userData.update(0,0,false,0,false,0,leftDamage,rightDamage);
 car.updateMatrixWorld(true);
 car.traverseVisible(mesh=>{
  if(!mesh.isMesh)return;
  const {geometry:g,material:m}=mesh;
  const kind=m.emissiveIntensity>1.5?(m.emissive.b<.5?5:4):
   m.emissive.r>0?3:m.roughness<.18?1:m.roughness<.3?0:m.roughness<.42?2:6;
  for(let k=0;k<(mesh.isInstancedMesh?mesh.count:1);k++){
   const xform=new T.Matrix4();
   if(mesh.isInstancedMesh)mesh.getMatrixAt(k,xform);
   xform.premultiply(mesh.matrixWorld);
   const p=g.attributes.position.clone();
   // Sample the same deformation as WebGL and use its current wear overlay.
   let normalAttribute=g.attributes.normal;
   if(leftDamage||rightDamage){
    let changed=false;
    for(let i=0;i<(mesh.morphTargetInfluences?.length||0);i++){
     const strength=mesh.morphTargetInfluences[i],target=g.morphAttributes.position[i];
     if(!strength)continue;
     changed=true;
     for(let q=0;q<p.array.length;q++)p.array[q]+=strength*(target.array[q]-g.attributes.position.array[q]);
    }
    if(changed){
     const pose=new T.BufferGeometry();
     pose.setAttribute('position',p);
     pose.setIndex(g.index);
     pose.computeVertexNormals();
     normalAttribute=pose.attributes.normal;
    }
   }
   p.applyMatrix4(xform);
   const n=normalAttribute.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(xform));
   // Filter the unevenly sampled longitudinal reflection, preserving hard creases.
   if(id===0&&mesh.name==='Body'){
    const a=n.array.slice();
    for(let j=0;j<n.count;j++){
     let x=a[j*3],y=a[j*3+1],z=a[j*3+2],weight=1;
     const px=p.getX(j),py=p.getY(j),pz=p.getZ(j);
     if(py<.73)continue;
     for(const k of [j-30,j-15,j+15,j+30]){
      if(k<0||k>=n.count||abs(p.getX(k)-px)>.047||abs(p.getY(k)-py)>.042||abs(p.getZ(k)-pz)>.218)continue;
      const nx=a[3*k],ny=a[3*k+1],nz=a[3*k+2];
      if(nx*a[3*j]+ny*a[3*j+1]+nz*a[3*j+2]<.971)continue;
      const w=abs(k-j)===15?.75:.385;
      x+=w*nx;y+=w*ny;z+=w*nz;weight+=w;
     }
     n.setXYZ(j,x/weight,y/weight,z/weight);
    }
   }
   const offset=pos.length/3;
   const first=g.drawRange.start, end=Math.min(g.index.count,first+g.drawRange.count);
   for(let i=first;i<end;i++)tri.push(offset+g.index.array[i]);
   for(let i=0;i<p.count;i++){
    pos.push(p.getX(i),p.getY(i),p.getZ(i));type.push(kind);
    normal.push(n.getX(i),n.getY(i),n.getZ(i));
    rgb.push(g.attributes.color.getX(i),g.attributes.color.getY(i),g.attributes.color.getZ(i));
   }
  }
 });
 return last={id,color,leftDamage,rightDamage,pos:new Float32Array(pos),normal:new Float32Array(normal),rgb:new Float32Array(rgb),type:new Uint8Array(type),tri:new Uint32Array(tri)};
}
const {sin,cos,min,max,ceil,floor,abs,sqrt}=Math;
const srgb=Uint8ClampedArray.from({length:8192},(_,i)=>{
 const f=i/2048, t=f<.581?f:.581+.419*(1-1/(1+(f-.581)/.419));
 return 255*(t<=.00313?t*12.92:1.055*t**(1/2.4)-.055);
});
const transfer=f=>srgb[max(0,min(8191,f*2048|0))];
function smooth(x) {
 const u=max(0,min(1,x));return u*u*(3-2*u);
}
function surfaceColor(data,offset,k,red,green,blue,nx,ny,nz,vx,vy,y,race){
 if(k===3||k===4||k===5) {
  data[offset]=255;data[offset+1]=k===3?39:k===4?252:215;
  data[offset+2]=k===3?53:k===4?255:82;data[offset+3]=255;
  return;
 }
 const invV=1/sqrt(1+vx*vx+vy*vy);vx*=invV;vy*=invV;
 let norm=nx*nx+ny*ny+nz*nz;
 if(norm<1e-8){nx=0;ny=0;nz=1;norm=1}
 const inv=(nx*vx+ny*vy+nz*invV<0?-1:1)/sqrt(norm);
 nx*=inv;ny*=inv;nz*=inv;
 const nv=max(0,min(1,nx*vx+ny*vy+nz*invV));
 const rx=2*nv*nx-vx,ry=2*nv*ny-vy,rz=2*nv*nz-invV;
 const clear=k===0,glass=k===1;
 // Analytic light boxes. As the car rotates, grazing reflections run across the flanks.
 const soft=glass?.053:clear?.083:.145;
 const horizon=ry-.049*rx+.075*rz;
 const window=smooth((.865-abs(rx+.106*rz))/soft);
 const panel=smooth((.102+soft-abs(horizon-.453))/(2*soft))*window;
 const ribbon=smooth((.017+soft-abs(horizon-.172))/(1.54*soft));
 const top=smooth((.079+soft-abs(rz+.236))/(1.9*soft))*smooth((ry-.57)/.15);
 const side=smooth((.061+soft-abs(rx-.615+.126*ry))/(2*soft))*smooth((.39-abs(ry-.262))/.106);
 const ambient=.025+.204*smooth((horizon+.146)/.35)+.083*smooth((ry-.4)/.48);
 const wall=smooth((.178-abs(ry+.56*rx-.246*rz+.326))/.21);
 const sky=ambient+panel*1.94+ribbon*1.86+top*2.51+side*1.67+wall*.45;
 const key=max(0,-.606*nx+.696*ny+.38*nz);
 const fill=max(0,.847*nx+.226*ny+.476*nz);
 const bounce=max(0,.361*nx+.797*ny-.476*nz);
 const ao=clear?.28+.72*smooth((y-.104)/.786):.42+.58*smooth((y-.036)/.38);
 const dif=(.177+.806*key+.426*fill+.294*bounce+.12*ny)*ao;
 const edge=(1-nv)*(1-nv)*(1-nv)*(1-nv);
 const spec=sky*(clear?.094+.407*edge:glass?.123+.637*edge:k===6?.024+.14*edge:.041+.235*edge)*ao;
 const reflection=sky*(glass?.096:clear?.367:.251)*ao;
 const factor=dif+reflection;
 const warm=key*.055;
 data[offset]=transfer(red*(factor+warm)* (race?.94:1)+spec*(glass?.55:.86));
 data[offset+1]=transfer(green*factor+spec*(glass?.763:.952));
 data[offset+2]=transfer(blue*(factor+.029)+spec*1.11);
 data[offset+3]=255;
}

export function sprite(id,color,yaw=0,garage=false,fast=false,leftDamage=0,rightDamage=0) {
 const {pos,normal,rgb,type,tri}=prepare(id,color,leftDamage,rightDamage);
 const w=garage?800:340,h=garage?400:300;
 const ss=fast?.625:garage?1.4:1.6,W=Math.round(w*ss),H=Math.round(h*ss);
 const ca=cos(yaw),sa=sin(yaw),pitch=garage?.167:.283,cp=cos(pitch),sp=sin(pitch);
 const dist=garage?8.78:6.42,focus=garage?.707:.75;
 const screen=new Float32Array(pos.length),norm=new Float32Array(pos.length);
 let xmin=1e6,xmax=-1e6,ymin=1e6,ymax=-1e6;
 for(let i=0;i<pos.length;i+=3) {
  const x=pos[i],y=pos[i+1]-focus,z=pos[i+2];
  const ax=ca*x+sa*z,az=-sa*x+ca*z;
  const iz=1/(dist-cp*az-sp*y),px=ax*iz,py=(sp*az-cp*y)*iz;
  screen[i]=px;screen[i+1]=py;screen[i+2]=iz;
  xmin=min(xmin,px);xmax=max(xmax,px);ymin=min(ymin,py);ymax=max(ymax,py);
  const a=normal[i],b=normal[i+1],c=normal[i+2],d=-sa*a+ca*c;
  norm[i]=ca*a+sa*c;norm[i+1]=cp*b-sp*d;norm[i+2]=sp*b+cp*d;
 }
 const scale=min((W-ss*10)/(xmax-xmin),(H-ss*10)/(ymax-ymin));
 const cx=(W-1)/2-(xmin+xmax)*scale*.5,cy=H-(garage?5:3)*ss-ymax*scale;
 for(let i=0;i<screen.length;i+=3){screen[i]=cx+scale*screen[i];screen[i+1]=cy+scale*screen[i+1]}
 // Pass one writes the nearest triangle index and reciprocal depth only.
 const zbuf=new Float32Array(W*H),face=new Int32Array(W*H),bary=new Float32Array(W*H*2);
 for(let t=0;t<tri.length;t+=3) {
  const a=tri[t]*3,b=tri[t+1]*3,c=tri[t+2]*3;
  const ax=screen[a],ay=screen[a+1],bx=screen[b],by=screen[b+1],dx=screen[c],dy=screen[c+1];
  const x0=ceil(min(ax,bx,dx)),x1=floor(max(ax,bx,dx)),y0=ceil(min(ay,by,dy)),y1=floor(max(ay,by,dy));
  if(x1<x0||y1<y0)continue;
  const det=(by-dy)*(ax-dx)+(dx-bx)*(ay-dy);
  if(abs(det)<1e-6)continue;
  const ux=(by-dy)/det,uy=(dx-bx)/det,vx=(dy-ay)/det,vy=(ax-dx)/det;
  const za=screen[a+2],zb=screen[b+2],zc=screen[c+2];
  for(let j=y0;j<=y1;j++){
   let u=(x0-dx)*ux+(j-dy)*uy,v=(x0-dx)*vx+(j-dy)*vy,index=j*W+x0;
   for(let i=x0;i<=x1;i++,u+=ux,v+=vx,index++){
    if(u<-.00001||v<-.00001||u+v>1.00001)continue;
    const z=u*za+v*zb+(1-u-v)*zc;
    if(z<=zbuf[index])continue;
    zbuf[index]=z;face[index]=t;
    bary[2*index]=u*za/z;bary[2*index+1]=v*zb/z;
   }
  }
 }
 const high=document.createElement('canvas');high.width=W;high.height=H;
 const ctx=high.getContext('2d'),img=ctx.createImageData(W,H);
 // Pass two shades only the visible surface using perspective-correct attributes.
 for(let j=0;j<H;j++)for(let i=0,k=j*W;i<W;i++,k++){
  if(zbuf[k]===0)continue;
  const t=face[k],a=tri[t]*3,b=tri[t+1]*3,c=tri[t+2]*3;
  const u=bary[2*k],v=bary[2*k+1],f=1-u-v;
  surfaceColor(img.data,k*4,type[tri[t]],rgb[a],rgb[a+1],rgb[a+2],
   u*norm[a]+v*norm[b]+f*norm[c],u*norm[a+1]+v*norm[b+1]+f*norm[c+1],
   u*norm[a+2]+v*norm[b+2]+f*norm[c+2],(cx-i)/scale,(j-cy)/scale,
   u*pos[a+1]+v*pos[b+1]+f*pos[c+1],!garage);
 }
 ctx.putImageData(img,0,0);
 const result=document.createElement('canvas');result.width=w;result.height=h;
 const output=result.getContext('2d');output.imageSmoothingQuality='high';
 output.drawImage(high,0,0,w,h);high.width=high.height=0;
 return result;
}
