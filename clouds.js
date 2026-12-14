import * as T from './three.module.js';

// Camera-facing billows. Lit cores, turbulent smoke and soft light in one batch.
export function clouds(scene){
 const count=580,geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
 const points=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
 const values=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
 geo.setAttribute('anchor',points);geo.setAttribute('tone',values);
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,toneMapped:false,
  uniforms:{clock:{value:0}},
  vertexShader:`
    attribute vec4 anchor,tone;
    varying vec2 v; varying vec4 c; varying float mode,seed;
    void main(){
      mode=floor(tone.w*.5);c=vec4(tone.xyz,tone.w-mode*2.);
      seed=fract(float(gl_InstanceID)*.618)*20.;
      v=position.xy*2.;
      vec4 p=viewMatrix*vec4(anchor.xyz,1.);
      p.xy+=position.xy*anchor.w;
      gl_Position=projectionMatrix*p;
    }`,
  fragmentShader:`
    varying vec2 v; varying vec4 c; varying float mode,seed;uniform float clock;
    float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    void main(){
      float r=dot(v,v);if(r>=1.)discard;
      vec3 col=c.rgb; float alpha=c.a;
      if(mode<.5){alpha*=pow(1.-sqrt(r),2.);}
      else{
        vec2 q=v*3.+vec2(seed,-clock*(mode<1.5?4.:1.2));
        float n=noise(q)*.55+.27*noise(q*2.7)+.13*noise(q*6.)+.05*noise(q*13.);
        float d=1.-r+n-.86;
        if(mode<1.5){
          float heat=clamp(d-v.y*.28,0.,1.);
          col=mix(vec3(.84,.055,.012),vec3(1.,.51,.028),smoothstep(.06,.57,heat));
          col=mix(col,vec3(1.,.98,.72),smoothstep(.54,.91,heat));
          alpha*=smoothstep(.01,.43,heat)*smoothstep(0.,.43,1.-r);
        }else{col*=.57+.91*n+.21*v.y;alpha*=smoothstep(.0,.63,d);}
      }
      gl_FragColor=vec4(col,alpha);
    }`
 });
 const mesh=new T.Mesh(geo,material);mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=19;scene.add(mesh);
 const rgb=new T.Color();let n=0;
 function puff(a,r,col,alpha,mode=0){
   if(n>=count||alpha<=.001||r<.01)return;
   rgb.set(col).convertLinearToSRGB();
   points.setXYZW(n,...a,r);values.setXYZW(n++,rgb.r,rgb.g,rgb.b,mode*2+Math.min(1,alpha));
 }
 return {puff,flush(t){
   material.uniforms.clock.value=t;mesh.visible=!!n;geo.instanceCount=n;
   if(n)for(const attr of [points,values]){attr.clearUpdateRanges();attr.addUpdateRange(0,n*4);attr.needsUpdate=true}
   n=0;
 }};
}
