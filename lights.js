import * as T from './three.module.js';
import {clouds} from './clouds.js';
import {timeline,paintImpact} from './impacts.js';
import {sequencer} from './effects.js';

// A shared core and a translucent halo. Geometry stays allocated across rematches.
export function lightShow(scene){
  const smoke=clouds(scene),hits=timeline(),seq=sequencer(),up=new T.Vector3(0,1,0),dir=new T.Vector3(),tmp=new T.Object3D();
  const colors=new Map(),white=new T.Color('#fff');
  const colored=key=>{
    if(!colors.has(key))colors.set(key,new T.Color(key));
    return colors.get(key);
  };
  function stream(geometry,capacity){
    const layers=[1,2.1].map((scale,i)=>{
      const material=new T.MeshBasicMaterial({transparent:true,opacity:i?.11:.97,
        depthWrite:false,blending:i?T.AdditiveBlending:T.NormalBlending,toneMapped:false});
      const mesh=new T.InstancedMesh(geometry,material,capacity);
      mesh.name='VFX '+(i?'halo':'core');
      mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;
      mesh.setColorAt(0,white);mesh.renderOrder=21+i;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
      scene.add(mesh);return {mesh,scale};
    });
    let count=0;
    return {
      write(radius,height,color){
        if(count>=capacity||radius<.001||!Number.isFinite(radius))return;
        for(const {mesh,scale} of layers){
          tmp.scale.set(radius*scale,height||radius*scale,radius*scale);
          tmp.updateMatrix();mesh.setMatrixAt(count,tmp.matrix);mesh.setColorAt(count,colored(color));
        }
        count++;
      },
      flush(){
        for(const {mesh} of layers){
          mesh.visible=count>0;mesh.count=count;
          if(!count)continue;
          for(const [attr,stride] of [[mesh.instanceMatrix,16],[mesh.instanceColor,3]]){
            attr.clearUpdateRanges();attr.addUpdateRange(0,count*stride);attr.needsUpdate=true;
          }
        }
        count=0;
      }
    };
  }
  const lines=stream(new T.CylinderGeometry(1,1,1,5,1,true),3600);
  const beads=stream(new T.IcosahedronGeometry(1,1),480);
  const cuts=stream(new T.OctahedronGeometry(1),450);
  const out={
    puff:smoke.puff,
    shard(a,b,r,color){
      dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const length=dir.length();
      if(length<.0001)return;
      tmp.position.fromArray(a).addScaledVector(dir,.5);
      tmp.quaternion.setFromUnitVectors(up,dir.normalize());
      cuts.write(r,length*.61,color);
    },
    line(a,b,r,color){
      dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const length=dir.length();
      if(length<.0001)return;
      tmp.position.fromArray(a).addScaledVector(dir,.5);
      tmp.quaternion.setFromUnitVectors(up,dir.normalize());
      lines.write(r,length+r*.52,color);
    },
    dot(p,r,color){tmp.position.fromArray(p);tmp.quaternion.identity();beads.write(r,0,color)}
  };
  function flush(time=0){lines.flush();beads.flush();cuts.flush();smoke.flush(time)}
  const source=new T.Vector3();
  return {reset(){seq.reset();hits.reset();flush()},draw(racers,players,s,time,hide){
    if(!hide)seq.draw(out,players,s,time,p=>{
      const emitter=racers.get(p.id)?.gear?.children[0]?.userData.emitter;
      return emitter?.getWorldPosition(source).toArray();
    });
    if(!hide)for(const p of players){
      const car=racers.get(p.id);if(!car)continue;
      const f=hits.sample(p,time);car.coat=f;
      if(!f||p.finish!=null||p.retired||p.s-s>137||p.s-s< -5)continue;
      const pos=car.g.position;
      paintImpact(f,out,[pos.x,p.air||0,pos.z],car.g.rotation.y,car.car.userData.bodySize);
    }
    flush(time);
  }};
}
