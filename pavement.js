import { LENGTH } from './sim.js';

export const skyVert=`
varying vec3 dir;
void main(){
  vec3 ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);
  dir=ray*mat3(viewMatrix);
  gl_Position=vec4(position.xy,1.,1.);
}`;
export const skyFrag=`
uniform sampler2D grain;
uniform sampler2D photo;
uniform float photoReady;
varying vec3 dir;
void main(){
  vec3 d=normalize(dir);
  float h=max(.0,d.y);
  vec3 c=mix(vec3(.79,.49,.45),vec3(.19,.33,.54),smoothstep(.015,.19,h));
  c=mix(c,vec3(.037,.074,.164),smoothstep(.09,.55,h));
  vec3 sun=normalize(vec3(-.325,.035,-1.));
  float dist=length(d-sun);
  c+=vec3(.38,.17,.025)*exp(-3.2*dist);
  vec2 p=vec2(d.x, d.z)*vec2(.11,.24)/(h+.066);
  float wide=texture2D(grain,p*.14).b;
  float detail=texture2D(grain,p*.62).g;
  float clouds=smoothstep(.40,.59,wide*.78+detail*.22);
  vec3 cloud=mix(vec3(.24,.27,.39),vec3(.047,.079,.17),smoothstep(.0,.28,h));
  cloud+=vec3(.43,.22,.15)*exp(-3.9*dist)*(1.-smoothstep(.15,.64,clouds));
  c=mix(c,cloud,clouds*.85*smoothstep(.01,.107,h));
  c+=vec3(.5,.31,.16)*exp(-27.*dist);
  c=mix(c,vec3(.98,.86,.72),1.-smoothstep(.010,.012,dist));
  vec2 dome=vec2(.5+atan(d.x,-d.z)*.555,.012+asin(clamp(h,0.,1.))*1.40);
  vec3 cloudsHF=texture2D(photo,vec2(dome.x,min(.97,dome.y))).rgb;
  cloudsHF=cloudsHF*vec3(.75,.85,1.04)+vec3(.012,.017,.041);
  c=mix(c,cloudsHF,photoReady*.92);
  c*=1.-.188*smoothstep(.03,.37,h);
  float stars=texture2D(grain,d.xy*4.).r;
  c+=smoothstep(.966,.999,stars)*smoothstep(.23,.36,h)*.54;
  gl_FragColor=vec4(pow(max(c,vec3(.0)),vec3(2.2)),1.);
  #include <colorspace_fragment>
}`;
export const roadVert=`
varying vec4 projected;
varying vec2 v;
varying float depth;
varying float worldX;
varying float surface;
void main(){
 v=uv;v.y-=modelMatrix[3].z;
 worldX=position.x;
 surface=position.y;
 vec4 mv=modelViewMatrix*vec4(position,1.);
 depth=-mv.z;
 gl_Position=projectionMatrix*mv;
 projected=gl_Position;
}`;
export const roadFrag=`
uniform sampler2D grain;
uniform sampler2D photo;
uniform float photoReady;
uniform sampler2D asphalt;
uniform float asphaltReady;
uniform float time;
uniform float course;
uniform float centerX;
uniform float speed;
uniform vec2 lampAxis[12];
uniform vec2 tail;
uniform sampler2D reflected;
uniform float wetMirror;
varying vec4 projected;
varying vec2 v;
varying float depth;
varying float worldX;
varying float surface;
float sq(float x){return x*x;}
float line(float dist,float width){
 float aa=clamp(fwidth(dist)*.7,.005,.16);
 return 1.-smoothstep(width-aa,width+aa,abs(dist));
}
void main(){
 float x=v.x,s=mod(v.y,${LENGTH.toFixed(1)}),a=abs(x);
 float bridge=smoothstep(0.,1.,clamp(1.-min(abs(s-1800.),abs(s-2980.))/65.,0.,1.));
 float palace=smoothstep(1750.,1820.,s)*(1.-smoothstep(2200.,2260.,s));
 float haze=smoothstep(80.,617.,depth);
 vec3 c;
 if(a<8.23){
   vec3 grit=texture2D(grain,v*vec2(.19,.084)).rgb;
   float wet=texture2D(grain,v*vec2(.045,.009)).b;
   float ripples=texture2D(grain,v*vec2(.037,.21)).g;
   vec2 atlasUV=vec2(worldX,v.y)*vec2(.143,.126);
   vec3 aggregate=texture2D(asphalt,atlasUV).rgb;
   float binding=texture2D(asphalt,atlasUV*.34+vec2(.247,.062)).g;
   float fine=1.-smoothstep(17.,55.,depth);
   float stoneGrit=texture2D(photo,v*vec2(.25,.25)).r;
   float micro=(stoneGrit-.30)*photoReady;
   micro=mix(micro,(aggregate.r-.48)*.3+(aggregate.b-.43)*.64,asphaltReady)*fine;
   float wave=grit.r*.48+grit.b*.52+micro*.67;
   wet=mix(wet,.38*wet+.62*binding,asphaltReady);
   float pool=smoothstep(.43,.64,wet)*(.67+.47*ripples);
   float lane=abs(mod(a,3.8)-1.9);
   float rubber=1.-smoothstep(.08,.31,abs(lane-.78));
   float fresnel=smoothstep(.0,49.,depth);
   c=mix(vec3(.109,.13,.166),vec3(.218,.258,.345),fresnel)+vec3(.032,.050,.072)*pool;
   c+=(wave-.49)*.088+grit.g*.016-rubber*.03;
   c+=smoothstep(68.,95.,speed)*.083*vec3(.2,.52,.9)*smoothstep(3.,7.,a);
   c+=micro*.37;
   float wheelGroove=(1.-smoothstep(.064,.30,abs(lane-1.08+micro*.12)))*(.4+.25*aggregate.b);
   c*=1.-wheelGroove*.16;
   float dash=smoothstep(.02,.22,mod(s+1.,10.))*(1.-smoothstep(3.65,3.85,mod(s+1.,10.)));
   float paint=line(lane-1.9,.083)*dash*step(a,6.6);
   paint+=line(a-7.45,.105);
   if(s>4200.){
     float block=min(min(abs(s-4940.),abs(s-6080.)),min(abs(s-6990.),abs(s-7680.)));
     if(block<2.1)paint+=step(.41,fract(x*.82))*step(a,6.9);
     paint+=line(a-.145,.046)*.66;
   }
   // Grates and manhole covers sit in the asphalt with the same mip-filtered
   // roughness as the road. Fade their engraving before it reaches subpixels.
   float drainZ=mod(s+12.,24.)-12.;
   float curbDrain=step(abs(drainZ),.52)*step(7.85,a)*step(a,8.15);
   float bars=step(.49,fract(drainZ*11.))*curbDrain*fine;
   c=mix(c,vec3(.077,.095,.123)+vec3(.073,.073,.06)*bars,curbDrain*.72);
   float lidPos=s>4200.?mod(s+17.,49.)-24.5:99.;
   float lidX=x-(fract(floor((s+17.)/49.)*.618)*8.-4.);
   float lid=length(vec2(lidX,lidPos));
   float castLid=(1.-smoothstep(.26,.39,lid))*fine;
   float hatch=step(.57,abs(fract(lidX*15.)+fract(lidPos*17.)-1.));
   c=mix(c,vec3(.105,.119,.133)+hatch*.029,castLid*.75);
   c+=vec3(.077,.073,.066)*line(lid-.35,.012)*fine*.80;
   float grid=step(.5,fract((floor(x*2.)+floor(s*2.))*.5));
   if((s>=-.5 && s<=1.)||(s>=${LENGTH.toFixed(1)}-1.5 && s<=${LENGTH.toFixed(1)})) paint+=grid;
   if(s>${LENGTH.toFixed(1)}-32.) {
      float stop=mod(${LENGTH.toFixed(1)}-s,7.);
      float stripe=abs(mod(x,4.)-2.);
      paint+=line(stop-1.2,.09)*step(stripe,1.35)+line(stripe-1.35,.07)*step(1.2,stop)*step(stop,2.4);
   }
   c=mix(c,vec3(.833,.880,.929),clamp(paint,0.,1.)*(.45+.50*wave));
   vec3 gold=vec3(1.,.55,.252),steel=vec3(.34,.52,.79);
   vec3 lamp=mix(gold,steel,bridge*.52);
   float phase=mod(s+12.,24.)-12.;
   float lampSpot=exp(-.039*sq(phase));
   float jitter=(grit.b-.51)*1.61+(ripples-.5)*1.2;
   float lx=a+jitter;
   float sheen=.51+pool*.34+ripples*.24;
   float glow=exp(-.30*sq(lx-6.38));
   float drop=exp(-.43*sq(lx-4.6))*(.17+lampSpot*.81);
   c+=lamp*(.31*glow*lampSpot+.19*drop)*sheen;
   float stretch=exp(-2.1*sq(lx-5.8))*(.16+1.6*pow(max(0.,ripples),2.));
   c+=lamp*stretch*(.09+.26*lampSpot)*sheen;
   // Intersect a ray to the mirrored lantern with the road plane. The
   // reflection follows both the spectator and each bend of the actual road.
   float t=cameraPosition.y/(cameraPosition.y+7.03);
   s=v.y;
   float lampS=(s+cameraPosition.z)/t-cameraPosition.z;
   float gleam=0.;
   // Blend both adjacent lights to avoid a visible seam between pools.
   for(int j=0;j<2;j++){
     float k=floor(lampS/24.)+float(j);
     float n=k-floor(course/24.);
     vec2 axis=lampAxis[int(clamp(n,0.,11.))];
     float span=abs(worldX-mix(cameraPosition.x,axis.x,t))-8.48*t;
     float broken=span+jitter*.55;
     float u=abs(lampS-24.*k);
     float along=exp(-.009*sq(u))*(1.-smoothstep(17.,24.,u));
     float spot=exp(-5.3*sq(broken))+.28*exp(-.68*sq(broken));
     float dist=24.*k-course;
     float mask=axis.y*smoothstep(-1.,0.,n)*(1.-smoothstep(170.,240.,dist));
     gleam+=mask*spot*along;
   }
   c+=vec3(1.,.61,.269)*gleam*(.29+pool*.53+ripples*.40);
   float tailSpot=abs(x-tail.x+jitter*.22)-.57;
   c+=vec3(.94,.048,.022)*exp(-6.*sq(tailSpot)-.85*sq(s-course+3.68))*tail.y*(.48+grit.r);
   c+=vec3(.06,.07,.10)*exp(-2.5*sq(lx-7.4));
   c+=vec3(.34,.207,.104)*palace*step(0.,x)*exp(-1.25*sq(lx-6.5))*pool*.39;
   float sunBand=exp(-sq((x+depth*.22+jitter)*.48));
   c+=vec3(.125,.104,.09)*sunBand*(pool+.12);
   float head=clamp((s-course)*.26,0.,1.)*(1.-smoothstep(7.,38.,s-course));
   float cx=cameraPosition.x - centerX;
   c+=vec3(.136,.172,.208)*head*exp(-.066*sq(x-cx))*(.78+wave*.58);
   if(wetMirror>.5&&depth<120.){
     vec2 uv=projected.xy/projected.w*.5+.5;
     uv.x=1.-uv.x;
     float rough=(.005+.016*(1.-pool))*(1.-smoothstep(8.,50.,depth));
     vec2 surfaceNormal=vec2(aggregate.r-aggregate.b,(aggregate.r-.5)*.64);
     uv+=((vec2(micro*1.3+(grit.r-.5)*.49,(ripples-.5)*.92+micro*.87))+
          surfaceNormal*.78*asphaltReady)*rough;
     vec3 env=texture2D(reflected,clamp(uv,.001,.999)).rgb;
     env=sqrt(max(env,vec3(.0)));
     float gloss=clamp(.127+.52*pool+fresnel*.12-micro*.86,0.,.77);
     gloss*=1.-smoothstep(56.,120.,depth);
     gloss*=1.-.75*min(1.,paint);
     gloss*=1.-.58*castLid;
     c=c*(1.-.58*gloss)+gloss*env*vec3(.74,.82,.98);
   }
   c=c*vec3(.78,.82,.88)+vec3(.235,.144,.069)*gleam;
   if(a>7.88) c=mix(c,vec3(.34,.405,.49),.43);
 }else if(surface>-1.52){
   vec3 stone=texture2D(grain,vec2(s*.46,a*1.3+surface*.85)).rgb;
   float raised=smoothstep(.18,.75,surface);
   float pavement=step(s<4200.?9.3:8.5,a)*(1.-smoothstep(.06,.19,abs(surface)));
   float seam=max(line(fract(s*.50+floor(surface*2.7)*.5)-.5,.017),
                   line(fract(surface*2.7)-.5,.016)*smoothstep(.3,.42,abs(surface)));
   float pavers=max(line(fract(s*1.8+floor(a*1.6)*.5)-.5,.024),line(fract(a*1.6)-.5,.026));
   float stagger=fract(floor(a*1.6)*.5);
   float blockVariation=texture2D(grain,vec2(floor(s*1.8+stagger)*.095,floor(a*1.6)*.12)).b;
   vec3 foot=mix(vec3(.17,.198,.23),vec3(.277,.257,.244)+(blockVariation-.5)*.11,pavement);
   c=mix(foot,vec3(.40,.333,.328),raised);
   float pool=exp(-.034*sq(mod(s+12.,24.)-12.));
   c+=vec3(.197,.117,.054)*pool*(.53+.34*palace)*exp(-.038*sq(a-9.6));
   float walls=s>4200.?exp(-.092*sq(a-14.4))*pavement:0.;
   c+=vec3(.061,.039,.017)*walls*(.45+.55*stone.b);
   c+=(stone.r-.5)*.09+(stone.g-.5)*.053;
   float slab=texture2D(asphalt,vec2(s*.22,surface*.84+x*.24)).b;
   c*=1.-mix(seam*.34,pavers*.25,pavement);
   c+=(slab-.48)*.20*asphaltReady*(1.-smoothstep(25.,73.,depth));
 }else{
   vec2 q=vec2(x,s);
   float f=texture2D(grain,vec2(q.x*.006+time*.003,q.y*.078),-2.6).b;
   float k=texture2D(grain,vec2(q.x*.011,q.y*.098+time*.024),-4.1).g;
   float ripple=(f-.5)*4.1+(k-.5);
   float quay=238.;
   float actual=max(abs(worldX-cameraPosition.x),.1);
   float across=(s+cameraPosition.z)/actual*quay-cameraPosition.z;
   float viewAngle=abs((s+cameraPosition.z)/actual);
   float lit=1.-smoothstep(1.05,3.8,viewAngle);
   float wetSteps=smoothstep(.285,.7,k*.75+.25*f);
   float nearLights=exp(-.51*sq(mod(across+ripple*4.+6.,12.)-6.));
   float nearHouses=exp(-.27*sq(mod(across+ripple*1.6+1.,4.)-2.));
   float fleck=smoothstep(.44,.71,k*.34+f*.66);
   c=vec3(.050,.099,.176)+f*.074+vec3(.11,.135,.171)*smoothstep(4.,160.,depth);
   float strip=abs(mod((x+ripple)+1.2,16.)-8.);
   c+=vec3(.88,.418,.15)*fleck*exp(-.143*sq(strip))*(.32-.16*bridge);
   c+=vec3(.096,.211,.342)*fleck*bridge;
   c+=vec3(.92,.47,.21)*nearLights*wetSteps*.46*lit;
   c+=vec3(.26,.205,.152)*nearHouses*wetSteps*step(a,quay)*lit;
   c+=(k-.5)*.12;
   // Highlights below the drawbridge and Palace Embankment landing.
   float lampQuay=exp(-0.15*sq(mod((s+cameraPosition.z)*114./actual-cameraPosition.z+ripple*4.8,21.)-10.5));
   c+=vec3(.92,.44,.126)*lampQuay*wetSteps*.61*exp(-.000020*sq(s-1810.));
   c+=vec3(.368,.17,.09)*exp(-.004*sq(x+depth*.33+ripple))*(.21+fleck);
 }
 c=mix(max(c,vec3(.0)),vec3(.257,.326,.44),haze);
 gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
 #include <colorspace_fragment>
}`;

// Instanced halos face the viewer independently of road heading.
export const haloVert=`
varying vec2 local;
varying vec3 halo;
void main(){
 vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
 local=uv-.5;
 float radius=length(instanceMatrix[0].xyz);
 p.xy+=position.xy*radius;
 halo=instanceColor*(1.-smoothstep(42.,385.,-p.z));
 gl_Position=projectionMatrix*p;
}`;
export const haloFrag=`
varying vec2 local;
varying vec3 halo;
void main(){
 float r=length(local);
 float ray=length(local*vec2(.43,6.));
 float alpha=(exp(-r*12.)*.31+exp(-r*48.)*.83+exp(-ray*20.)*.10)*(1.-smoothstep(.29,.5,r));
 gl_FragColor=vec4(halo,alpha);
 #include <colorspace_fragment>
}`;

