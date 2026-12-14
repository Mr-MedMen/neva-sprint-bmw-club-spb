/*
 * NEVA / native Web Audio, no network or samples.
 * Oscillator fundamental = one four-stroke cycle (two crank revolutions).
 * Cylinder-order harmonics describe the exhaust and the intake separately.
 */
// Garage order. These are sound design settings, in rpm, Hz and relative gains.
// Cylinders, idle, limiter, exhaust colour, intake resonance, boost, exhaust drive.
const powertrains = [
  [6,940,7530,480,1000,.94,1.04], // G82
  [8,790,7130,326,720,.90,1.15], // F90
  [6,860,7440,442,944,.88,.94], // G80
  [6,900,7370,543,1015,.82,1.08], // G87
  [6,873,7410,418,852,.77,.91], // G81
  [8,745,7200,305,735,.85,.93], // G99
  [8,815,7280,355,852,.96,1.05], // F92
  [8,807,7230,340,779,.86,.98], // F93
  [6,860,7480,515,1080,.85,1.05], // G83
  [8,755,7000,308,660,.67,1.09], // F13
  [6,910,8030,630,1260,0,1.01], // E46
  [8,904,8360,454,1035,0,1.20], // E92
  [4,980,7680,606,1160,0,.98], // E30
  [10,835,8240,518,1130,0,1.18], // E60
  [6,796,6980,479,896,.59,.79], // G29
  [3,920,6030,638,1010,.54,.67], // I12
  [6,833,7180,480,979,.72,.91], // E82
  [8,720,6940,283,683,.58,.97], // F95
  [8,765,7020,305,751,.74,1.02], // F96
  [6,900,7160,572,1128,0,1.08] // E26
];
const gearEnds = [65,106,150,194,238,282,348]; // arcade speed thresholds, km/h
const clamp = (x,lo=0,hi=1) => Math.min(hi,Math.max(lo,x));
let ctx, enabled=false, output, noise, voice, suspendTimer, effects;
let blocked=false;
let raceSound;
const waves = new Map();
const activeCues = new Set();
const bridges = [570,2222,3130,3460,4200,8320,8600,8900];

function smooth(param, value, now, tau=.038) {
  param.setTargetAtTime(value,now,tau);
}

function gain(parent,value=0) {
  const g=ctx.createGain();
  g.gain.value=value;
  g.connect(parent);
  return g;
}

function filter(parent,type,hz,q=.65) {
  const f=ctx.createBiquadFilter();
  f.type=type;
  f.frequency.value=hz;
  f.Q.value=q;
  f.connect(parent);
  return f;
}

function initContext() {
  const Context=globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Context) return false;
  ctx=new Context({latencyHint:'interactive'});
  const limiter=ctx.createDynamicsCompressor();
  limiter.threshold.value=-12;
  limiter.knee.value=9;
  limiter.ratio.value=5;
  limiter.attack.value=.005;
  limiter.release.value=.15;
  limiter.connect(ctx.destination);
  output=gain(limiter,.68);
  effects=gain(output,1);

  // A single short deterministic noise bed, shared by tyre, wind and turbo filters.
  noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*2.35),ctx.sampleRate);
  const a=noise.getChannelData(0);
  let seed=3419;
  for(let i=0;i<a.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    a[i]=seed/2147483648-1;
  }
  return true;
}

function fade() {
  if(!voice) return;
  const old=voice;
  voice=null;
  const t=ctx.currentTime;
  old.bus.gain.cancelScheduledValues(t);
  smooth(old.bus.gain,0,t,.017);
  for(const s of old.sources) s.stop(t+.12);
  old.sources.at(-1).onended=()=>old.bus.disconnect();
}

// Call from a tap. Keeping one context avoids running into per-device context limits.
export function toggleSound(on) {
  clearTimeout(suspendTimer);
  enabled=!!on;
  if(!enabled){
    fade();
    if(ctx){
      const t=ctx.currentTime;
      smooth(effects.gain,0,t,.015);
      // Discard scheduled phases of old cues so delayed sounds do not resume
      // when a player turns audio back on.
      for(const source of activeCues)source.stop(t+.036);
      activeCues.clear();
    }
    if(ctx) suspendTimer=setTimeout(()=>{
      if(!enabled && ctx.state==='running') ctx.suspend().catch(()=>{});
    },220);
    return false;
  }
  if(blocked) return false;
  try {
    if(!ctx && !initContext()){enabled=false; return false;}
    if(ctx.state!=='running') ctx.resume().catch(()=>{});
    smooth(effects.gain,1,ctx.currentTime,.02);
    // Start audio in the user gesture even if the race begins asynchronously.
    const unlock=ctx.createBufferSource();
    unlock.buffer=ctx.createBuffer(1,64,ctx.sampleRate);
    unlock.connect(output);
    unlock.onended=()=>unlock.disconnect();
    unlock.start();
    return true;
  } catch {
    blocked=true;
    enabled=false;
    return false;
  }
}

function motorWave(n,intake) {
  const key=n+'-'+intake;
  if(waves.has(key)) return waves.get(key);
  const re=new Float32Array(97), im=new Float32Array(97);
  // Two banks of uneven pulses give the V8 its deeper, less regular firing tone.
  for(let k=1;k<re.length;k++) {
    let x=0,y=0;
    for(let j=0;j<n;j++){
      const level=n===8 ? [1,.41,.41,1,.41,1,1,.41][j] : .88+.12*Math.cos(j*2.79);
      const phase=2*Math.PI*k*(j+.022*Math.sin(2.4*j))/n;
      x+=level*Math.cos(phase);
      y+=level*Math.sin(phase);
    }
    const a=k/n;
    const weight=(intake ? (.12+.9*Math.exp(-((a-2.8)**2)/3.2)) : 1)
                  * Math.exp(-a*.17)/Math.pow(a,.76);
    re[k]=x*weight/n;
    im[k]=y*weight/n;
  }
  // Crank and driveline orders, audible even on the V10 near its limiter.
  im[2]+=.40;
  im[4]+=.14;
  im[1]+=.08;
  const wave=ctx.createPeriodicWave(re,im);
  waves.set(key,wave);
  return wave;
}

function motor(parent,n,intake) {
  const src=ctx.createOscillator();
  src.setPeriodicWave(motorWave(n,intake));
  src.frequency.value=8;
  src.connect(parent);
  src.start();
  return src;
}

function makeVoice(id,hp) {
  const [n,idle,redline,exhaust,opening,turboWeight,drive]=powertrains[id]??powertrains[0];
  const bus=gain(output);
  const body=gain(bus), air=gain(bus), road=gain(bus), nitro=gain(bus), skid=gain(bus), turbo=gain(bus), tyres=gain(bus);
  const low=filter(body,'lowpass',exhaust), throat=filter(air,'bandpass',opening,1.45);
  const rumble=motor(low,n,false), intake=motor(throat,n,true);
  const bed=ctx.createBufferSource();
  bed.buffer=noise;
  bed.loop=true;
  const wind=filter(road,'highpass',850,.68), slip=filter(skid,'bandpass',1140,4);
  const surface=filter(tyres,'bandpass',190,.91), spool=filter(turbo,'bandpass',1600,8.5);
  bed.connect(wind);
  bed.connect(slip);
  bed.connect(surface);
  bed.connect(spool);
  bed.connect(filter(nitro,'bandpass',2550,1.1));
  bed.start();
  smooth(bus.gain,1,ctx.currentTime,.04);
  return {
    id,n,idle,redline,exhaust,opening,turboWeight,drive,bus,body,air,road,nitro,skid,low,throat,wind,slip,rumble,intake,
    tyres,spool,surface,turbo,
    sources:[rumble,intake,bed], hp, last:-100, elapsed:null, lastCue:-4, gear:0,
    prevSpeed:0,shiftEnd:-1,impactAt:-1,wasBraking:false
  };
}

function note(parent,t,hz,endHz,duration,level,kind='sine',attack=.009) {
  const vol=gain(parent), osc=ctx.createOscillator();
  osc.connect(vol);
  osc.type=kind;
  osc.frequency.setValueAtTime(hz,t);
  osc.frequency.exponentialRampToValueAtTime(endHz,t+duration);
  vol.gain.setValueAtTime(0,t);
  vol.gain.linearRampToValueAtTime(level,t+attack);
  vol.gain.exponentialRampToValueAtTime(.0001,t+duration);
  osc.start(t);
  osc.stop(t+duration+.01);
  if(parent===effects)activeCues.add(osc);
  osc.onended=()=>{activeCues.delete(osc);osc.disconnect();vol.disconnect()};
}

function burst(parent,t,width,hz,level,type='lowpass',q=.9) {
  const vol=gain(parent);
  const bang=ctx.createBufferSource();
  bang.buffer=noise;
  const tone=filter(vol,type,hz,q);
  bang.connect(tone);
  vol.gain.setValueAtTime(0,t);
  vol.gain.linearRampToValueAtTime(level,t+.007);
  vol.gain.exponentialRampToValueAtTime(.0001,t+width);
  bang.start(t,.32,width+.008);
  if(parent===effects)activeCues.add(bang);
  bang.onended=()=>{activeCues.delete(bang);bang.disconnect();tone.disconnect();vol.disconnect()};
}

function hit(parent,t,level) {
  burst(parent,t,.29,1390,level);
  burst(parent,t+.021,.18,2670,level*.27,'bandpass',1.9);
  note(parent,t,146,40,.26,level*.48);
}

// Timbral and rhythmic identities for the arcade modules. The existing note
// and burst envelopes disconnect their sources and filters on completion.
const moduleCues=new Map(Object.entries({
  pulse(bus,t){
    for(let i=0;i<3;i++){
      const start=t+i*.065;
      note(bus,start,520+i*43,176,.056,.125,'triangle',.005);
      note(bus,start,1050+i*70,415,.039,.037,'sine',.003);
    }
  },
  comet(bus,t){
    note(bus,t,270,1240,.43,.115,'triangle',.16);
    note(bus,t+.08,415,1980,.33,.045,'sine',.145);
    burst(bus,t+.37,.36,325,.31);
    note(bus,t+.43,145,38,.51,.22,'sine',.012);
    burst(bus,t+.46,.17,1700,.12,'bandpass',1.35);
  },
  scatter(bus,t){
    for(const [index,pitch] of [392,494,659,784,1047].entries()){
      const start=t+index*.024;
      note(bus,start,pitch,pitch*.89,.21,.091,'triangle',.007);
      note(bus,start+.016,pitch*2,pitch*1.52,.103,.025,'sine',.006);
    }
  },
  arc(bus,t){
    for(const [index,pitch] of [970,353,1550,480,1180,299].entries()){
      const start=t+index*.046;
      const endPitch=pitch*(index%2===0?.45:1.75);
      note(bus,start,pitch,endPitch,.084,.085,'square',.004);
      burst(bus,start,.073,pitch*2,.09,'bandpass',2.4);
    }
  },
  ray(bus,t){
    note(bus,t,1970,1970,.13,.115,'sine',.005);
    note(bus,t+.013,995,995,.13,.07,'triangle',.012);
    note(bus,t+.095,2090,2830,.14,.08,'sine',.006);
    burst(bus,t+.11,.12,2820,.083,'bandpass',3.3);
  },
  nova(bus,t){
    note(bus,t,171,45,.70,.25,'sine',.094);
    note(bus,t,345,88,.43,.07,'triangle',.078);
    burst(bus,t+.08,.62,384,.22);
    for(let i=0;i<3;i++){
      note(bus,t+.16+i*.14,138-i*18,64-i*8,.37,.075/(1+i*.36),'sine',.05);
    }
  },
  frost(bus,t){
    burst(bus,t,.39,3230,.14,'bandpass',1.6);
    for(const [index,pitch] of [2093,2637,1661,3136,2349,3520].entries()){
      const start=t+index*.057;
      note(bus,start,pitch,pitch*1.003,.24,.062,'sine',.004);
      note(bus,start,pitch*1.683,pitch*1.63,.09,.019,'sine',.004);
    }
  },
  drain(bus,t){
    note(bus,t,144,548,.55,.13,'triangle',.28);
    note(bus,t,198,815,.55,.07,'sine',.32);
    for(let i=0;i<5;i++){
      note(bus,t+.06+i*.088,93+i*35,128+i*106,.18,.081,'sine',.061);
    }
    note(bus,t+.51,663,252,.18,.12,'sine',.009);
  },
  echo(bus,t){
    for(let i=0;i<3;i++){
      const start=t+i*.104;
      note(bus,start,437,219,.21,.165/(1+i*.6),'sine',.015);
      note(bus,start+.006,656,329,.127,.059/(1+i*.4),'triangle',.016);
    }
  },
  echoHit(bus,t){
    burst(bus,t,.25,740,.24,'lowpass');
    note(bus,t,176,54,.43,.205,'triangle',.021);
    for(let i=0;i<3;i++){
      note(bus,t+.085+i*.11,532+i*74,291+i*20,.23,.093/(1+i*.42),'sine',.016);
    }
  }
}));

// Target-side signatures. Each layer starts when the car is hit.
const aftermathCues=new Map(Object.entries({
  'impact:pulse'(bus,t){
    for(let i=0;i<3;i++){
      const start=t+i*.056;
      note(bus,start,274-i*37,106-i*18,.108,.19,'triangle',.005);
      burst(bus,start,.065,1510-i*170,.12,'bandpass',1.8);
    }
  },
  'impact:comet'(bus,t){
    burst(bus,t,.43,620,.43);
    note(bus,t,161,39,.63,.24,'sine',.009);
    for(let i=0;i<5;i++){
      burst(bus,t+.082+i*.067,.065,2350-i*270,.12-i*.015,'bandpass',1.9);
    }
  },
  'impact:scatter'(bus,t){
    for(const [i,pitch] of [757,609,963,473,1181].entries()){
      const start=t+i*.031;
      note(bus,start,pitch,pitch*.68,.105,.094-i*.009,'triangle',.004);
      burst(bus,start,.049,pitch*3,.144-i*.012,'bandpass',2.4);
    }
  },
  'impact:arc'(bus,t){
    note(bus,t,111,70,.37,.11,'sawtooth',.012);
    for(const [i,pitch] of [1630,430,2080,710,1330].entries()){
      const start=t+i*.052;
      burst(bus,start,.077,pitch*1.6,.15-i*.013,'bandpass',3.3);
      note(bus,start,pitch,pitch*.41,.061,.10-i*.009,'square',.005);
    }
  },
  'impact:ray'(bus,t){
    note(bus,t,3700,2300,.17,.073,'sine',.003);
    burst(bus,t,.255,2790,.22,'bandpass',2.3);
    note(bus,t+.049,543,571,.36,.15,'triangle',.012);
    note(bus,t+.067,1805,1190,.32,.067,'sine',.008);
  },
  'impact:nova'(bus,t){
    burst(bus,t,.34,230,.38);
    note(bus,t,98,35,.64,.31,'sine',.011);
    note(bus,t+.098,176,49,.46,.17,'triangle',.059);
    burst(bus,t+.145,.37,310,.16,'bandpass',2.2);
  },
  'impact:frost'(bus,t){
    burst(bus,t,.115,4050,.23,'bandpass',1.7);
    for(const [i,pitch] of [2489,1661,3136,1976,2794].entries()){
      const start=t+.034+i*.058;
      note(bus,start,pitch,pitch*.98,.31,.095-i*.012,'sine',.006);
      note(bus,start+.015,pitch*.483,pitch*.479,.29,.036,'sine',.012);
    }
  },
  'impact:drain'(bus,t){
    note(bus,t,880,81,.50,.23,'triangle',.079);
    note(bus,t+.022,1334,99,.48,.12,'sine',.106);
    for(let i=0;i<4;i++){
      note(bus,t+.09+i*.084,470-i*83,78-i*8,.15,.10-i*.015,'sine',.021);
    }
  },
  'impact:echo'(bus,t){
    burst(bus,t,.17,485,.36);
    for(let i=0;i<4;i++){
      const start=t+i*.122;
      note(bus,start,224,78,.18,.24/(1+i*.82),'sine',.023);
      note(bus,start+.018,673,355,.154,.105/(1+i*.73),'triangle',.013);
    }
  },
  death(bus,t){
    burst(bus,t,.83,525,.60);
    note(bus,t,145,34,.86,.46,'sine',.009);
    burst(bus,t+.034,.29,1660,.25,'bandpass',1.1);
    for(const [i,pitch] of [1120,485,1440,660].entries()){
      const start=t+.12+i*.071;
      burst(bus,start,.14,pitch*1.8,.14-i*.018,'bandpass',2);
      note(bus,start,pitch,pitch*.62,.108,.09-i*.014,'triangle',.004);
    }
  },
  respawn(bus,t){
    burst(bus,t,.22,1270,.11,'bandpass',2.5);
    for(const [i,pitch] of [392,587,784].entries()){
      const start=t+i*.067;
      note(bus,start,pitch*.97,pitch,.32,.125,'sine',.026);
      note(bus,start+.015,pitch*2,pitch*2,.24,.048,'triangle',.023);
    }
  }
}));

// Counters come from the authoritative simulation. Consume them while muted
// as well, so switching audio on never replays old events.
function playRaceEvents(p,elapsed) {
  const impact=p.impactN||0,deaths=p.deaths||0,dead=p.dead>0;
  if(!raceSound || raceSound.id!==p.id || elapsed<raceSound.elapsed-.75 ||
     impact<raceSound.impact || deaths<raceSound.deaths){
    raceSound={id:p.id,elapsed,impact,deaths,dead};
    return false;
  }
  const added=impact-raceSound.impact,hitChanged=added>0;
  const destroyed=deaths>raceSound.deaths&&dead;
  const returned=!dead&&raceSound.dead&&deaths===raceSound.deaths&&p.invuln>0;
  raceSound.elapsed=elapsed;
  raceSound.impact=impact;
  raceSound.deaths=deaths;
  raceSound.dead=dead;
  if(hitChanged)for(const id of new Set(p.impactLog?.length?p.impactLog.slice(-added):[p.impact]))cue('impact:'+id);
  if(destroyed) cue('death');
  if(returned) cue('respawn');
  return hitChanged||destroyed||returned;
}

// Sounds attached to UI actions. Countdown and damage come from engine().
export function cue(name) {
  if(!enabled || !ctx || blocked || globalThis.document?.hidden) return;
  const t=ctx.currentTime;
  const moduleCue=moduleCues.get(name)??aftermathCues.get(name);
  if(moduleCue){
    moduleCue(effects,t);
  }else if(name==='select'){
    note(effects,t,580,735,.075,.05);
  }else if(name==='finish'){
    for(const [i,hz] of [392,494,659].entries()){
      const start=t+i*.105;
      note(effects,start,hz,hz,.34,.105);
      note(effects,start,hz*2,hz*2,.16,.026,'triangle');
    }
  }else if(name==='impact'){
    hit(effects,t,.26);
  }
}

export function engine(p,carId,elapsed,dt) {
  if(!p || globalThis.document?.hidden || !Number.isFinite(elapsed)){
    fade();
    return;
  }
  const aftermath=playRaceEvents(p,elapsed);
  if(!enabled || !ctx || blocked) return;
  if(p.dead>0){
    fade();
    return;
  }
  if(!voice || voice.id!==carId || (voice.elapsed!=null && elapsed<voice.elapsed-.75)){
    fade();
    voice=makeVoice(carId,p.hp);
  }
  const m=voice,t=ctx.currentTime;
  if(aftermath){m.hp=p.hp;m.contact=p.contact||0;}
  if(t-m.last<1/48) return;
  const seconds=clamp(t-m.last,1/120,.25);
  m.last=t;
  const prev=m.elapsed;
  m.elapsed=elapsed;
  const finished=p.finish!=null;
  const kph=finished?0:Math.max(0,p.v*3.6);
  const speed=clamp(kph/312), braking=!!p.brake;
  const pulling=!braking && kph>=m.prevSpeed-3*seconds;
  m.prevSpeed=kph;

  if(elapsed>=-3 && elapsed<.45 && Math.floor(elapsed)>m.lastCue){
    m.lastCue=Math.floor(elapsed);
    const launch=elapsed>=0;
    const tone=launch?985:554;
    note(m.bus,t,tone,tone,launch ? .4 : .19,.135);
    note(m.bus,t,tone*2,tone*2,launch ? .23 : .09,.035);
  }
  if((p.hp<m.hp-.01 || (p.contact||0)!==(m.contact||0)) && t-m.impactAt>.2){
    hit(m.bus,t,clamp((m.hp-p.hp)*.045,.16,.53));
    m.impactAt=t;
  }
  m.hp=p.hp;m.contact=p.contact||0;

  // Hysteresis prevents repetitive gear changes near each threshold.
  const oldGear=m.gear;
  while(m.gear<gearEnds.length-1 && kph>gearEnds[m.gear]) m.gear++;
  while(m.gear>0 && kph<gearEnds[m.gear-1]*.83) m.gear--;
  if(oldGear!==m.gear && prev!==null && !finished){
    m.shiftEnd=t+.132;
    if(m.gear>oldGear){
      burst(m.bus,t,.075,540,.092,'bandpass',1.15);
      if(m.turboWeight>.15) burst(m.bus,t+.018,.136,1960,.102*m.turboWeight,'bandpass',1.2);
      if(m.n>=8) note(m.bus,t+.006,135,61,.118,.043,'triangle');
    }
  }
  if(braking && !m.wasBraking && speed>.22){
    burst(m.bus,t,.18,1840,.055*speed,'bandpass',2.4);
  }
  m.wasBraking=braking;
  const shift=clamp((m.shiftEnd-t)/.11);
  const waiting=elapsed<0;
  let rpm=waiting ? m.idle+360+730*(1+Math.sin(elapsed*6.28-1.6)) :
      Math.max(m.idle,m.redline*clamp(kph/gearEnds[m.gear]));
  if(!finished && !waiting && !braking && elapsed<1.6) rpm=Math.max(rpm,2530);
  rpm*=1+.004*Math.sin(24*t)+.0023*Math.sin(41.3*t);
  const rev=clamp(rpm/m.redline);
  const load=(finished ? .05 : waiting ? .31 : pulling ? 1 : .27)*(1-.9*shift);
  const station=Number.isFinite(p.s)?p.s:0;
  const onBridge=bridges.reduce((amount,s)=>Math.max(amount,1-clamp(Math.abs(station-s)/12)),0);
  const lag=clamp(Number.isFinite(dt)?dt:.03,.018,.062);
  const motorHz=rpm/120;
  smooth(m.rumble.frequency,motorHz,t,lag+.02);
  smooth(m.intake.frequency,motorHz*(1.002+.0009*Math.sin(t*7)),t,lag+.025);
  smooth(m.low.frequency,m.exhaust+930*rev+570*load,t);
  smooth(m.throat.frequency,m.opening*.62+1020*rev,t);
  smooth(m.body.gain,m.drive*(.112+.166*load+.035*rev),t,.024);
  smooth(m.air.gain,m.drive*(.034+rev*load*.16),t);
  smooth(m.wind.frequency,350+speed*300,t);
  smooth(m.road.gain,.090*speed**1.45,t,.092);
  smooth(m.tyres.gain,speed**.84*(.105+onBridge*.065),t,.076);
  smooth(m.surface.frequency,180+speed*360+onBridge*140,t);
  smooth(m.spool.frequency,1050+rev*1680,t,.09);
  smooth(m.turbo.gain,m.turboWeight*rev**1.65*load*.165,t,.085);
  smooth(m.nitro.gain,p.boost && !finished ? .19 : 0,t,.075);
  smooth(m.slip.frequency,915+speed*370+24*Math.sin(t*17),t);
  const slide=clamp((Math.abs(p.steer)-.55)*2.65)*speed+(braking ? .68 : 0);
  smooth(m.skid.gain,.23*speed*clamp(slide),t,.062);
}

globalThis.document?.addEventListener('visibilitychange',()=>{
  if(document.hidden) fade();
  else if(enabled && ctx && ctx.state!=='running') ctx.resume().catch(()=>{});
});
