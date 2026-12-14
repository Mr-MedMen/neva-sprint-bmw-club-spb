import * as T from './three.module.js';

// Spray is emitted at each tyre and remains in world space as the car turns.
// Keep it off the reflected layer and cap the number of particles per draw.
export function makeWake(scene){
  const count=384,vertices=new T.BufferGeometry();
  const positions=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  const props=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  vertices.setAttribute('position',positions);
  vertices.setAttribute('glow',props);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{lens:{value:340}},
    vertexShader:'attribute vec3 glow; varying vec2 fade; uniform float lens; void main(){vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p;gl_PointSize=clamp(glow.x*lens/max(1.,-p.z),1.,122.);fade=glow.yz;}',
    fragmentShader:'varying vec2 fade;void main(){vec2 uv=gl_PointCoord*2.-1.;float r2=dot(uv,uv);float alpha=max(0.,1.-r2);vec3 c=mix(vec3(.64,.74,.93),vec3(1.,.026,.004),fade.y);gl_FragColor=vec4(c,fade.x*alpha*alpha);}'
  });
  const point=new T.Points(vertices,material);
  point.frustumCulled=false;point.renderOrder=14;point.visible=false;scene.add(point);
  const particles=[],offset=new T.Vector3();
  let seed=8731;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  return function emit(racers,players,me,dt,lens,clear,quality){
    material.uniforms.lens.value=lens;
    if(clear){particles.length=0;point.visible=false;return}
    let n=0;
    for(const p of players){
      const car=racers.get(p.id);
      if(!car?.g.visible||car.s-me.s>65)continue;
      for(const side of [-1,1]){
        offset.set(side*.69,.82,2.41).applyQuaternion(car.g.quaternion).add(car.g.position);
        if(p.car===0){
          positions.setXYZ(n,offset.x,offset.y,offset.z);
          props.setXYZ(n++,p.brake?1.06:.84,p.brake?.55:.31,1);
        }
        if(quality<.86||p.v<14||p.finish!=null)continue;
        const chance=Math.min(1,dt*34*p.v/52);
        if(rand()>chance||particles.length>=count-18)continue;
        particles.push({x:offset.x+side*.17,z:offset.z,dx:side*(1+rand()*2.2),dy:.62+rand()*1.75,
          age:0,duration:.19+rand()*.16,strength:Math.min(1,p.v/62)*(.055+rand()*.07),red:p.brake?.72:.09});
      }
    }
    for(let i=particles.length-1;i>=0;i--){
      const a=particles[i],t=a.age;
      if(t>=a.duration){particles[i]=particles[particles.length-1];particles.pop();continue}
      const u=t/a.duration;
      positions.setXYZ(n,a.x+t*a.dx,.116+a.dy*t-.8*t*t,a.z+1.6*t);
      props.setXYZ(n++,.34+1.35*u,a.strength*(1-u),a.red);
      a.age+=dt;
    }
    vertices.setDrawRange(0,n);positions.needsUpdate=props.needsUpdate=true;point.visible=n>0;
  };
}
