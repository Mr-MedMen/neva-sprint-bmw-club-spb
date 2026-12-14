// Per-car materials are shared with the garage. Clear transient light on every exit.
import {Color} from './three.module.js';
const cyan=new Color('#71f5ff'),white=new Color(),black=new Color(0);
export function bodyLight(car,player,coat){
  let mats=car.userData.panels;
  if(!mats){
    mats=car.userData.panels=['Body','Glass','Trim'].map(name=>car.getObjectByName(name).material);
    const paint=mats[0],compile=paint.onBeforeCompile;
    const rime=car.userData.rime={value:0};
    paint.onBeforeCompile=shader=>{
      compile.call(paint,shader);
      shader.uniforms.rime=rime;
      shader.fragmentShader='uniform float rime;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        if(rime>.001){
          vec2 pos=vec2(panelPosition.x+.37*panelPosition.z,panelPosition.y+.72*panelPosition.z);
          float seams=abs(fract(pos.x*3.1+sin(pos.y*5.)+.17*surfaceGrain.b)-.5);
          float ice=rime*(.17+.54*surfaceGrain.b+.41*(1.-smoothstep(.01,.08,seams)));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.91,1.),ice);
          totalEmissiveRadiance+=vec3(.22,.75,.91)*ice*ice;
        }`);
    };
  }
  car.userData.rime.value=coat?.id==='frost'?coat.weight:0;
  for(const mat of mats){
    mat.color.copy(white);mat.emissive.copy(black);
    if(!player||player.dead>0)continue;
    if(player.invuln>0){
      const flicker=.5+.5*Math.cos(player.invuln*Math.PI*5);
      mat.color.multiplyScalar(.24+.76*flicker);
      mat.emissive.copy(cyan).multiplyScalar(.03+.79*flicker**2);
    }else if(coat){
      const {id,color,weight}=coat;
      if(id==='frost')mat.color.lerp(cyan,weight*.83);
      if(id==='drain')mat.color.multiplyScalar(1-.93*weight);
      mat.emissive.set(color).multiplyScalar(weight*(id==='frost'?.24:id==='comet'?.105:.084));
    }
  }
}
