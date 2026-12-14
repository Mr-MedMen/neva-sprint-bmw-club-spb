import * as T from './three.module.js';
import { asphaltAtlas } from './cityArt.js';

// All photographic material is mapped to geometry, in world space.
// The same DOM sources work from the self-contained HTML and the web server.
function whenLoaded(id,apply){
  const img=document.getElementById(id);
  if(!img?.addEventListener)return;
  if(img.complete&&img.naturalWidth)apply(img);
  else img.addEventListener('load',()=>apply(img),{once:true});
}
export function wetStreet(scene,renderer){
  const {sky,roadMat,facadeMat,buckets}=scene.userData.street;
  if(typeof Image!=='undefined'){
    const asphalt=new Image();
    asphalt.addEventListener('load',()=>{
      const texture=new T.Texture(asphalt);
      texture.wrapS=texture.wrapT=T.RepeatWrapping;
      texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      texture.needsUpdate=true;
      roadMat.uniforms.asphalt.value=texture;
      roadMat.uniforms.asphaltReady.value=1;
    },{once:true});
    asphalt.src=asphaltAtlas;
  }
  for(const [id,mat] of [['cloud',sky.material],['grit',roadMat]]){
    const u=mat.uniforms;
    u.photo={value:u.grain.value};u.photoReady={value:0};
    whenLoaded(id,img=>{
      const tex=new T.Texture(img);
      tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;
      tex.anisotropy=id==='grit'?4:1;tex.needsUpdate=true;
      u.photo.value=tex;u.photoReady.value=1;
    });
  }
  whenLoaded('facade',img=>{
    const atlas=facadeMat.map,c=atlas.image.getContext('2d');
    c.save();
    // Four five-window bays per strip. Keep the palace atlas independent.
    for(const i of [1,3,7]){
      for(let j=0;j<4;j++)c.drawImage(img,256*j,256*i,256,256);
      c.fillStyle=i===1?'#7a5a3f44':i===3?'#15405636':'#62898b32';
      c.fillRect(0,i*256,1024,256);
    }
    c.restore();atlas.needsUpdate=true;
  });
  const mirror=new T.PerspectiveCamera(),buffer=new T.WebGLRenderTarget(1,1,{depthBuffer:true});
  const scaleY=new T.Matrix4().makeScale(1,-1,1),scaleX=new T.Matrix4().makeScale(-1,1,1);
  mirror.matrixAutoUpdate=false;
  const u=roadMat.uniforms;
  u.reflected={value:buffer.texture};u.wetMirror={value:0};
  const hide=[];
  return (cam,s,w,h,quality,skip)=>{
    u.wetMirror.value=0;
    if(skip||quality<.86)return 0;
    const k=Math.min(.44,704/Math.max(w,h));
    buffer.setSize(Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)));
    // A mirrored camera needs a second reflection for right-handed projection.
    mirror.projectionMatrix.copy(cam.projectionMatrix);
    mirror.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    mirror.matrix.multiplyMatrices(scaleY,cam.matrixWorld).multiply(scaleX);
    mirror.matrixWorldNeedsUpdate=true;
    for(const b of buckets)if(b.group.visible&&b.start+b.offset>s+154){hide.push(b.group);b.group.visible=false}
    const previous=renderer.getRenderTarget();
    roadMat.visible=false;
    try{
      renderer.setRenderTarget(buffer);
      renderer.render(scene,mirror);
      u.wetMirror.value=1;
      return renderer.info.render.calls;
    }finally{
      renderer.setRenderTarget(previous);roadMat.visible=true;
      for(const g of hide)g.visible=true;
      hide.length=0;
    }
  };
}
