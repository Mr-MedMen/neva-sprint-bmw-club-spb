import {center,LENGTH} from './sim.js';
import {riverfront,cellH,cellW,makeElevationAtlas} from './hermitage.js';
import {corners,cityStart,cityCanal,cityCrossing} from './course.js';

// Scenic anchors follow the left bank in the direction of Liteyny Bridge.
// Race distances are adapted to the game's course, not cadastral coordinates.
export const arches=[[0,'СТАРТ / ФИНИШ'],[1350,'АДМИРАЛТЕЙСКАЯ'],[1800,'ДВОРЦОВАЯ'],[3470,'КУТУЗОВА']];
export const crossings=[[570,8,232],[1800,5,268],[2980,10,366],[4200,6,310]];
export const canals=[[2222,12],[3130,12],[3460,21]];
export const channel=s=>canals.some(([at,r])=>Math.abs(s-at)<r);
export const garden=s=>s>=3142&&s<3439;
export const square=s=>s>=1190&&s<=1395;
export const turnBoards=corners.flatMap(({s,dir})=>{
  const side=dir==='right'?-1:1;
  return [s-47,s-26].map(at=>{
    // Stagger the signs against the 24 m lamp spacing.
    if(Math.abs(at-Math.round(at/24)*24)<1.9)return at+2.6;
    return at;
  }).filter(at=>at>48&&!channel(at)).map(at=>({at,side}));
});
export function frontage(s) {
  if(s>=1815&&s<2030)return [4,23.5,20]; // Зимний дворец
  if(s>=2030&&s<2300)return [5,20,17]; // Малый, Большой Эрмитаж и театр
  if(s>=2690&&s<2815)return [6,21,21]; // Мраморный дворец
  if(s>=1395&&s<1776)return [7,18,21]; // Адмиралтейская
  return [Math.floor(Math.abs(Math.cos(s*4.68))*3.99),14+5*Math.abs(Math.sin(s*9.27)),16+2*Math.cos(s*1.32)];
}

// Software-friendly projection for browsers where a WebGL context is unavailable.
let atlas;
const tau=Math.PI*2;
function scenery(){
  let seed=1329;
  const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  function layer(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    draw(c.getContext('2d'));return c;
  }
  const sky=layer(2112,520,c=>{
    const g=c.createLinearGradient(0,0,0,520);
    for(const [t,col] of [[0,'#0b1936'],[.47,'#2c4268'],[.78,'#53627d'],[.96,'#b7877e'],[1,'#e8b183']])g.addColorStop(t,col);
    c.fillStyle=g;c.fillRect(0,0,2112,520);
    for(let i=0;i<220;i++){
      c.fillStyle='rgba(212,228,255,'+rand()*.45+')';c.fillRect(rand()*2112,rand()*270,1.8,1.8);
    }
    const glow=c.createRadialGradient(721,425,0,721,425,280);
    glow.addColorStop(0,'#fff6b8');glow.addColorStop(.15,'#ffb37c');glow.addColorStop(1,'#fc846400');
    c.fillStyle=glow;c.fillRect(410,125,604,395);
    c.fillStyle='#ffedb9';c.beginPath();c.arc(721,425,19,0,tau);c.fill();
    for(let i=0;i<99;i++){
      const x=rand()*2112,y=rand()*429,sw=70+rand()*265;
      c.fillStyle='rgba(15,24,52,'+(.03+rand()*.19)+')';
      c.beginPath();c.ellipse(x,y,sw,rand()*9+2,(y/520-.7)*.09,0,tau);c.fill();
    }
    for(let x=0;x<2112;){
      const w=15+rand()*41,h=rand()*32+13;
      c.fillStyle='#4b4c69';c.fillRect(x,520-h,w,h);
      c.fillRect(x+4,514-h,w*.27,8);
      c.fillStyle='#e7b687';for(let j=0;j<w-5;j+=7) if(rand()<.7)c.fillRect(x+4+j,530-h,3,2);
      x+=w;
    }
  });
  const city=layer(2048,320,c=>{
    for(let i=0;i<24;i++){
      const x=i*86,y=126+rand()*41;
      c.fillStyle=['#534458','#39425a','#54454e','#33415e'][i%4];
      c.fillRect(x,y,87,320-y);c.fillRect(x+12,y-11,6,12);
      c.fillStyle='#b38d78';c.fillRect(x,y,87,4);c.fillRect(x,305,87,3);
      c.fillStyle='#494254';c.fillRect(x,y-5,87,5);
      for(let j=0;j<5;j++)for(let k=0;k<8;k++){
        const a=x+5+j*16,b=y+10+k*20;
        c.fillStyle=rand()<.52?'#fdc883':'#17263d';c.fillRect(a,b,8,11);
      }
    }
    c.fillStyle='#31334a';c.fillRect(0,312,2048,8);
  });
  const wall=layer(4096,256,c=>{
    for(let i=0;i<8;i++){
      const ox=i*512;
      c.fillStyle=['#605761','#575269','#734f53','#324154','#479680','#87a49f','#8a6e68','#b78e58'][i];c.fillRect(ox,0,512,256);
      const n=i>=4?11:13,levels=i>=4?3:4,pitch=512/n,step=234/levels;
      for(let y=0;y<levels;y++){
        const by=11+step*y;
        c.fillStyle='#333248';c.fillRect(ox,by-5,512,7);
        c.fillStyle='#a2887e';c.fillRect(ox,by-5,512,2);
        for(let x=0;x<n;x++){
          const a=ox+pitch*x+pitch*.17,b=by+step*.18,ww=pitch*.6,wh=step*.68;
          c.fillStyle=i>=4?'#ede2c6':'#96838a';
          c.fillRect(a-3,b-3,ww+6,wh+5);
          c.fillStyle='#16233a';c.fillRect(a,b,ww,wh);
          if(rand()<.56) {
            c.fillStyle=rand()<.6?'#ebaf75':'#aac1d9';c.fillRect(a+2,b+2,ww-3,wh-3);
          }
          if(i>=4){
            c.fillStyle='#dfd0bc';c.fillRect(a-7,b-8,3,wh+21);c.fillRect(a+ww+4,b-8,3,wh+21);
            c.fillStyle='#e7ae56';c.fillRect(a-8,b-8,5,4);c.fillRect(a+ww+3,b-8,5,4);
          }
          c.fillStyle='#2e3145';c.fillRect(a+.48*ww,b,2,wh);c.fillRect(a,b+wh*.43,ww,1.8);
        }
      }
      const g=c.createLinearGradient(0,151,0,256);
      g.addColorStop(0,'#ffbd6500');g.addColorStop(1,i===2?'#4470a957':'#ffb15488');
      c.fillStyle=g;c.fillRect(ox,151,512,106);
    }
  });
  const wash=layer(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    for(const [t,v] of [[0,'#fffdeb'],[.09,'#ffe9b6c4'],[.3,'#ffcf914f'],[1,'#ffc07900']])g.addColorStop(t,v);
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const water=layer(512,128,c=>{
    const g=c.createLinearGradient(0,0,0,128);g.addColorStop(0,'#68637a');g.addColorStop(1,'#16263d');
    c.fillStyle=g;c.fillRect(0,0,512,128);
    for(let i=0;i<2100;i++){
      const x=rand()*512;
      c.fillStyle=(x%43<10)?'#ffd49b89':'#afc9df39';c.fillRect(x,rand()*128,2+rand()*8,.7);
    }
  });
  const asphalt=layer(512,256,c=>{
    for(let i=0;i<19000;i++){
      c.fillStyle=i%2?'#090e229c':'#d0d5f849';
      c.fillRect(rand()*512,rand()*256,rand()*2.2,rand()*1.8);
    }
  });
  // Freeze once. The repeated perspective strips otherwise read back a large
  // source canvas hundreds of times per frame on some software renderers.
  const layers={sky,city,wall,wash,water,asphalt,palaces:makeElevationAtlas()};
  if(typeof createImageBitmap==='function'){
    for(const [key,source] of Object.entries(layers)){
      try{createImageBitmap(source).then(bitmap=>{layers[key]=bitmap}).catch(()=>{})}catch{}
    }
  }
  return layers;
}
function fract(n){return n-Math.floor(n)}
export function road(ctx,w,h,me,t){
  const A=atlas||(atlas=scenery()),s=me.s,x=me.x||0;
  const tall=h>w;
  const hz=h*(tall?.34:.29),base=h*(tall?.68:.73);
  const own=w*(tall?.35:.162)/1.9;
  // Scale at the rear wheels is fixed independently of viewport aspect ratio.
  const back=9.15;
  const y0=center(s),dir=(center(s+14)-center(s-6))/20;
  const focal=back*own;
  function project(distance,off=0){
    const dz=distance-s,z=back+dz;
    if(z<=.025)return {x:-1e4,y:1e4,scale:0};
    const scale=focal/z;
    return {x:w*.5+(center(distance)-y0-dz*dir+off-x)*scale,
      y:hz+(base-hz)*back/z,scale};
  }
  function poly(color,...xy){
    ctx.beginPath();ctx.moveTo(xy[0],xy[1]);
    for(let k=2;k<xy.length;k+=2)ctx.lineTo(xy[k],xy[k+1]);
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  function line(color,width,x1,y1,x2,y2){
    ctx.lineWidth=Math.max(.56,width);ctx.strokeStyle=color;
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
  }
  function strip(a,b,left,right,color){
    poly(color,a.x+left*a.scale,a.y,a.x+right*a.scale,a.y,b.x+right*b.scale,b.y,b.x+left*b.scale,b.y);
  }
  ctx.save();
  ctx.lineJoin='round';
  const sw=Math.max(w*1.52,hz*2.9),sx=(w-sw)*.5-dir*w*.37;
  ctx.drawImage(A.sky,sx,0,sw,hz+1);
  const dome=document.getElementById?.('cloud');
  if(dome?.naturalWidth)ctx.drawImage(dome,sx,0,sw,hz+1);
  ctx.drawImage(A.water,0,hz-1,w,h-hz+2);
  const skyline=Math.max(w*1.14,h*.97),offset=-fract(.381+s*.00088+dir*.39)*skyline;
  const ch=Math.min(hz*.47,skyline*.094);
  ctx.save();ctx.globalAlpha=.83;
  for(let px=offset-skyline;px<w;px+=skyline) {
    ctx.drawImage(A.city,px,hz-ch,skyline+1,ch);
    ctx.save();ctx.translate(px,hz);ctx.scale(1,-1);ctx.globalAlpha=.13;
    ctx.drawImage(A.city,0,-ch,skyline+1,ch);ctx.restore();
  }
  ctx.restore();
  // Stone quays and sidewalks on the landward side.
  for(let dz=300;dz>=-4;dz-=4){
    const a=project(s+dz,7.99),b=project(s+dz+4,7.99);
    if(s+dz>=cityStart&&!cityCanal(s+dz)){
      const l=project(s+dz,-7.99),r=project(s+dz+4,-7.99);
      poly('#43444c',0,l.y,l.x,l.y,r.x,r.y-1,0,r.y-1);
    }
    const color=garden(s+dz)?'#243139':'#3e4050';
    if(!channel(s+dz))poly(color,a.x,a.y,w+1,a.y,w+1,b.y-1,b.x,b.y-1);
  }
  // Opposite embankment, close stone buildings, then the bridge crossing.
  const far=330,near=-3.96;
  // Backdrops are projected once at their own route station, never tiled.
  function monument(d,side,kind) {
    if(d<s+6||d>s+740)return;
    const p=project(d,side);
    if(p.x<-p.scale*90||p.x>w+90*p.scale)return;
    ctx.save();ctx.translate(p.x,p.y);ctx.scale(p.scale,-p.scale);
    ctx.globalAlpha=Math.min(1,Math.max(0,(s+740-d)/240));
    function block(col,a,b,c,d){ctx.fillStyle=col;ctx.fillRect(a,b,c,d)}
    function circle(col,x,y,r){ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()}
    const gold='#f5c46e',stone='#605565',pale='#e6c399';
    if(kind==='dome'){
      block(stone,-29,0,58,28);
      for(let j=-5;j<=5;j++)block(pale,j*5-1.1,2,2.2,25);
      block(pale,-30,27,60,2);
      for(const q of [-1,1]){
        block(stone,q*22-4,29,8,7);circle(gold,q*22,36,3.8);
      }
      circle('#e6ac50',0,48,17);
      block('#765a53',-17,29,34,19);
      for(let j=-5;j<=5;j++)block(pale,j*3-1,29,2.1,18);
      block(gold,-18,46,36,2);
      block('#d3a758',-2.8,64,5.6,4);circle(gold,0,68,2.55);
      block(gold,-.3,69,.6,6);block(gold,-1.7,72,3.4,.51);
    }else if(kind==='ship'||kind==='spire'){
      const ship=kind==='ship',v=ship?74:112;
      block('#bc915e',-17,0,34,25);
      for(let j=0;j<3;j++){
        block('#8d6654',-10+j*2,24+j*7,20-j*4,7);
        block(pale,-11+j*2,30+j*7,22-j*4,1.3);
      }
      poly(gold,-3,44,0,v,3,44);
      if(ship){block(gold,-2,v-1,4,1);block(gold,-.25,v,.5,2)}
      else{block('#786356',-145,0,290,13);circle(gold,0,v,1.1)}
    }else if(kind==='museum'){
      block('#42938d',-34,0,68,23);
      for(let i=0;i<14;i++)block('#f9e3ca',-34+i*5,0,1.35,23);
      for(let j=0;j<3;j++){
        block('#5a9692',-12+j*2,23+j*7,24-j*4,7);
        block(pale,-12+j*2,29+j*7,24-j*4,1);
      }
      circle('#394055',0,45,5);block(gold,-.5,50,1,6);
    }else if(kind==='column'){
      block('#67545c',-4,0,8,5);block('#b85545',-2.5,5,5,22);
      for(let j=0;j<4;j++)for(const q of [-1,1])line('#2a434e',1.22,0,7+j*5,q*5.6,9+j*5);
      block(gold,-3.3,27,6.6,1.45);circle('#ed9c4a',0,29,1.37);
    }else{
      block('#83716b',-5,0,10,5);
      for(const q of [-1,1])line('#2b4146',.72,1,8,1+q,4);
      line('#2b4146',2.4,-3,9,3,7.6);line('#2b4146',1.16,-2,9,-3,11);
      line('#2b4146',1,-3,11,-4.5,10.3);line('#2b4146',1,-.38,8,.35,11.8);
      circle('#2b4146',.35,12.3,.65);
    }
    ctx.restore();
  }
  monument(1372,123,'dome');monument(1320,45,'horse');monument(1590,77,'ship');
  monument(1490,-228,'museum');monument(1882,-206,'column');monument(2028,-206,'column');
  monument(2570,-276,'spire');
  // Bridges cross the Neva to the left. The Palace Bridge centre span is open.
  for(const [d,n,len] of crossings){
    if(d<s+3||d>s+520)continue;
    const p=project(d,-11),z=p.scale,b=len/n*z;
    ctx.save();ctx.translate(p.x,p.y);
    for(let j=0;j<n;j++){
      const a=-j*b;
      const y=-(.32+3.46*Math.sin(Math.PI*(j+.5)/n))*z;
      if(d===1800&&j===2){
        for(const q of [0,1]){
          const ax=a-q*b;
          line('#414051',2.7*z,ax,y,ax+(q*2-1)*13*z,y-26*z);
          line('#fcc477',1.15*z,ax,y,ax+(q*2-1)*13*z,y-26*z);
        }
      } else {
        line('#3f4658',1.17*z,a,y,a-b,y);
        line('#ffd493',.39*z,a,y-z,a-b,y-z);
        ctx.strokeStyle='#e2a56d';ctx.lineWidth=Math.max(.56,z*.58);
        ctx.beginPath();ctx.moveTo(a,y+3*z);ctx.quadraticCurveTo(a-b*.5,y-1.36*z,a-b,y+3*z);ctx.stroke();
        for(let l=0;l<3;l++){
          const tx=a-(l+.5)*b/3;
          line('#344056',.23*z,tx,y,tx,y-5.3*z);
          ctx.drawImage(A.wash,tx-2.7*z,y-8*z,5.4*z,5.4*z);
        }
      }
      line('#685a64',4*z,a,y-z,a,3*z);
      if(d===1800){
        ctx.globalAlpha=.34;
        ctx.drawImage(A.wash,a-z*4,y-z*2,8*z,12*z);
        for(let i=0;i<13;i++){
          const sway=Math.sin(i*15+t*2.7+j*81)*z*.7,py=3*z+i*z*.46;
          line('#e1a468',.24*z,a+sway-z*.9,py,a+sway+1.4*z,py);
        }
        ctx.globalAlpha=1;
      }
      if(d===2980&&j===0)poly('#bd8d6e',-3*z,y,0,y-z*14,2*z,y);
    }
    ctx.restore();
  }

  for(let j=Math.floor((s+far)/44);j>=Math.floor((s+near)/44);j--){
    const d=j*44;
    if(channel(d+22)||square(d+22)||garden(d+22)||(d+22>1770&&d+22<2235))continue;
    const hi=d+43;
    if(hi<s+near)continue;
    const [tile,height,front]=frontage(d+22);
    if(d+22>=cityStart&&!cityCanal(d+22)&&!cityCrossing(d+22)){
      for(let z=20;z>=0;z--){
        const d0=Math.max(s+near,d+z*43/21),d1=d+(z+1)*43/21;
        if(d0>=d1)continue;
        const a=project(d0,-front),b=project(d1,-front),size=(a.scale+b.scale)*.5*height;
        if(a.x>=b.x||b.x<0||a.x>w)continue;
        ctx.save();ctx.transform(b.x-a.x+.7,b.y-a.y-(b.scale-a.scale)*height*.5,0,size,a.x,a.y-height*a.scale*.5);
        ctx.drawImage(A.wall,tile*512+z*512/21,0,512/21,256,0,-.5,1,1);ctx.restore();
      }
    }
    const count=d-s<50?60:d-s<120?14:3;
    for(let i=count-1;i>=0;i--){
      const d0=Math.max(s+near,d+i*43/count),d1=d+(i+1)*43/count;
      if(d1<=d0)continue;
      const a=project(d0,front),b=project(d1,front);
      if(Math.min(a.x,b.x)>w||Math.max(a.x,b.x)<0||a.x<=b.x)continue;
      const bot=a.y+2*a.scale,bot2=b.y+2*b.scale;
      const ha=a.scale*height,hb=b.scale*height,dx=a.x-b.x+.75;
      const mid=(ha+hb)*.5;
      ctx.save();
      ctx.transform(dx,bot-bot2-(ha-hb)*.48,0,mid,b.x,bot2-.48*hb);
      ctx.drawImage(A.wall,tile*512+(count-i-1)*512/count,0,512/count,256,0,-.52,1,1);
      ctx.restore();
    }
  }
  // The Palace Embankment ensemble uses the very same elevations as WebGL.
  if(s>1390&&s<2235){
    const atlas=A.palaces;
    const port=(station,q,h,width,bottom=0)=>{
      const p=project(station,q),z=p.scale;
      if(p.x>w+40||p.x<-40||z===0)return;
      const top=p.y-z*h,foot=p.y-bottom*z;
      const cw=Math.max(.55,z*width);
      const grad=ctx.createLinearGradient(p.x-cw*.5,0,p.x+cw*.5,0);
      for(const [k,col] of [[0,'#7f7069'],[.27,'#ffe8be'],[.75,'#d0bfa5'],[1,'#6e6468']])grad.addColorStop(k,col);
      ctx.fillStyle=grad;ctx.fillRect(p.x-cw*.5,top,cw,foot-top);
      ctx.fillStyle='#f7d8aa';ctx.fillRect(p.x-cw*.73,top,cw*1.46,z*.43);
      ctx.fillRect(p.x-cw*.78,foot-z*.73,cw*1.56,z*.73);
      ctx.fillStyle='#b19065';ctx.fillRect(p.x-cw*.66,top+z*.48,cw*1.32,z*.21);
    };
    for(let n=riverfront.length-1;n>=0;n--){
      const {id,i,s:d,end,front:q,width,height:h,feature,tile,axes}=riverfront[n];
      if(end<s+near||d>s+397)continue;
      const a=project(Math.max(d,s+near),q),b=project(end,q);
      if(Math.min(a.x,b.x)>w+130)continue;
      const mid=d+width*.5,ma=project(mid,q);
      const count=Math.max(2,Math.min(38,Math.ceil(Math.abs(a.x-b.x)/4.3)));
      for(let j=count-1;j>=0;j--){
        const z=project(d+j*width/count,q),v=project(d+(j+1)*width/count,q);
        const dx=z.x-v.x;
        if(!z.scale||!v.scale||dx<=0||v.x>w+9)continue;
        const top0=h*z.scale,top1=h*v.scale;
        ctx.save();
        ctx.transform(dx+.87,z.y-v.y-(top0-top1)*.52,0,(top0+top1)*.5,v.x,v.y-top1*.52);
        ctx.drawImage(atlas,tile*cellW+(count-j-1)*cellW/count,0,cellW/count,cellH,0,-.48,1,1);
        ctx.restore();
      }
      const prev=riverfront[n-1];
      if(i===0||prev.front>q){
        const edge=i===0?width*8:prev.front-q;
        const pa=project(d,q+edge);
        const slices=i===0?8:1;
        for(let l=0;l<slices;l++){
          ctx.drawImage(atlas,tile*cellW,0,cellW,cellH,a.x-.5+l*(pa.x-a.x)/slices,a.y-h*a.scale,Math.max(1,(pa.x-a.x)/slices+.7),h*a.scale);
        }
      }
      for(const [v,col,r] of [[h-.25,'#ede3c8',.52],[.5,'#805e54',.55],[h*.315,'#edd3b6',.18]]){
        line(col,(a.scale+b.scale)*.5*r,a.x,a.y-a.scale*v,b.x,b.y-b.scale*v);
      }
      if(id===0){
        const classic=feature||[1,7,11,14,22,25,29,35].includes(i);
        if(classic||i%2===0)port(d+.53,q-.68,h-.73,classic?.95:.64);
        if(classic)port(end-.53,q-.87,h-.73,.94);
        if(feature){
          for(const j of [-1,1])port(mid+j*3.1,q-1.6,h-1.1,.94);
          const u=project(mid-7.5,q-.7),v=project(mid+7.5,q-.7);
          poly('#d6c6a9',u.x,u.y-h*u.scale,v.x,v.y-h*v.scale,ma.x,ma.y-(h+3.45)*ma.scale);
        }
        line('#f3d9b8',a.scale*.24,a.x,a.y-a.scale*(h+1.41),b.x,b.y-b.scale*(h+1.41));
        if(i%2===0)line('#c9b99c',ma.scale*.61,ma.x,ma.y-(h+.8)*ma.scale,ma.x,ma.y-(h+2.7)*ma.scale);
      }else if(id===1){
        if(i>=2&&i<=7)port(d,q-1.37,h-1.09,1.05,7.24);
        if(i>=1&&i<=7)line('#efddbc',a.scale*.77,a.x,a.y-a.scale*7.24,b.x,b.y-b.scale*7.24);
      }else if(feature){
        line('#473c38',a.scale*.12,a.x,a.y-.44*h*a.scale,b.x,b.y-.44*h*b.scale);
      }
    }
    const l=project(2210,23.2),r=project(2235,23.2);
    if(l.scale>0&&r.scale>0){
      ctx.beginPath();ctx.moveTo(l.x,l.y-18*l.scale);ctx.lineTo(r.x,r.y-18*r.scale);ctx.lineTo(r.x,r.y-4.9*r.scale);
      ctx.quadraticCurveTo((l.x+r.x)/2,r.y-(l.scale+r.scale)*7.4,l.x,l.y-4.9*l.scale);
      ctx.closePath();ctx.fillStyle='#7d978b';ctx.fill();ctx.strokeStyle='#e7d5b7';ctx.lineWidth=Math.max(.55,r.scale*.42);ctx.stroke();
    }
  }

  const fog=ctx.createLinearGradient(0,hz-h*.105,0,hz+h*.105);
  fog.addColorStop(0,'#ccb5c500');fog.addColorStop(.52,'#cab0bfaa');fog.addColorStop(1,'#c8afba00');
  ctx.fillStyle=fog;ctx.fillRect(0,hz-h*.105,w,h*.21);
  const path=[];
  for(let dz=near;dz<far;dz+=dz<22?1:dz<74?3:7)path.push(project(s+dz));
  ctx.beginPath();
  path.forEach((p,i)=>{const a=p.x-p.scale*8.15;if(!i)ctx.moveTo(a,p.y);else ctx.lineTo(a,p.y)});
  for(let i=path.length-1;i>=0;i--){const p=path[i];ctx.lineTo(p.x+p.scale*8.15,p.y)}
  ctx.closePath();ctx.save();ctx.clip();
  const asphalt=ctx.createLinearGradient(0,hz,0,h);
  asphalt.addColorStop(0,'#827887');asphalt.addColorStop(.13,'#505264');
  asphalt.addColorStop(.47,'#303447');asphalt.addColorStop(1,'#151826');
  ctx.fillStyle=asphalt;ctx.fillRect(0,hz,w,h);
  ctx.globalAlpha=.26;
  const scroll=fract(s*.08)*h*.44;
  for(let i=-1;i<2;i++)ctx.drawImage(A.asphalt,0,hz+scroll+i*h*.44,w,h*.44+1);
  ctx.globalAlpha=1;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];
    for(const side of [-1,1]) {
      strip(a,b,7.3*side,7.48*side,'#d4d7df');
      strip(a,b,7.73*side,8.15*side,'#5b7496');
      strip(a,b,4.62*side,5*side,'#19213834');
      strip(a,b,2.52*side,2.85*side,'#20253838');
    }
  }
  for(let d=Math.floor((s+near)/10)*10;d<s+185;d+=10){
    if(d+3.7<s+near)continue;
    const a=project(Math.max(s+near,d)),b=project(d+3.7);
    for(const v of [-3.8,0,3.8])strip(a,b,v-.076,v+.076,'#d8deef');
  }
  for(const d of [0,LENGTH-1.5]){
    if(d<s+near-2||d>s+96)continue;
    for(let n=0;n<3;n++)for(let j=-15;j<15;j++){
      if((j+n)%2||d+n*.5<s+near)continue;
      strip(project(d+n*.5),project(d+n*.5+.5),j*.5,(j+1)*.5,'#e0e0df');
    }
  }
  ctx.globalCompositeOperation='lighter';
  for(let d=Math.ceil((s-3)/24)*24;d<s+130;d+=24){
    const p=project(d);
    for(const side of [-1,1]){
      const r=p.scale;
      ctx.globalAlpha=.41+.038*Math.cos(t*2.3+d);
      ctx.drawImage(A.wash,p.x+(5.95*side-1.8)*r,p.y-2.8*r,3.6*r,6.7*r);
    }
  }
  ctx.restore();
  // Roadside elements use painter ordering, independent of the vehicle renderer.
  const copy=at=>at+Math.round((s-at)/LENGTH)*LENGTH;
  const gates=arches.map(([at,label])=>[copy(at),label]);
  const markers=turnBoards.map(({at,side})=>({at:copy(at),side})).filter(({at})=>at>=s+near&&at<s+far);
  for(let d=Math.floor((s+far)/8)*8;d>s+near-8;d-=8){
    const ds=Math.max(d,s+near);
    const a=project(ds),b=project(d+8);
    const bridge=channel(d+4);
    ctx.globalAlpha=Math.min(1,Math.max(0,(s+far-d)/177));
    for(const side of [-1,1]){
      const ax=a.x+side*8.05*a.scale,bx=b.x+side*8.05*b.scale;
      poly(side<0||bridge?'#70616a':'#43485d',ax,a.y,bx,b.y,bx,b.y-b.scale*.63,ax,a.y-a.scale*.63);
      line('#add6f8',a.scale*.065,ax,a.y-.57*a.scale,bx,b.y-.57*b.scale);
      line('#384050',a.scale*.11,ax,a.y-.91*a.scale,bx,b.y-.91*b.scale);
      line('#ff9867',a.scale*.1,ax,a.y-.36*a.scale,ax,a.y-.64*a.scale);
      if(side<0&&d>=1816&&d<2222){
        line('#ad8c79',a.scale*.18,ax,a.y-.87*a.scale,bx,b.y-.87*b.scale);
        line('#514654',a.scale*.056,ax,a.y-.25*a.scale,ax,a.y-.78*a.scale);
        const c0=project(d+4,-8.05);
        line('#59454a',c0.scale*.046,c0.x,c0.y-.24*c0.scale,c0.x,c0.y-.78*c0.scale);
      }
      if(d<s+near)continue;
      if(side===1&&garden(d)){
        const q=project(d,14),z=q.scale;
        line('#41403f',z*.72,q.x,q.y,q.x,q.y-7*z);
        for(let j=0;j<3;j++){
          ctx.beginPath();ctx.fillStyle=['#203432','#304641','#192e2a'][j];
          ctx.ellipse(q.x+(j-1)*z*1.65,q.y-(8+j)*z,z*3.4,z*4.6,0,0,tau);ctx.fill();
        }
        const u=project(d,12.6),v=project(d+8,12.6);
        for(let j=0;j<8;j++){
          const a0=project(d+j,12.6);
          line(j?'#202933':'#8c766a',a0.scale*(j?.085:.53),a0.x,a0.y,a0.x,a0.y-a0.scale*4);
        }
        for(const y of [.5,3.54])line('#2a3444',.16*z,u.x,u.y-y*u.scale,v.x,v.y-y*v.scale);
      }
      if(d%24===0){
        const z=a.scale,y=a.y-z*6.75,l=ax+side*z*.92;
        line('#263040',z*.124,l,a.y,l,y);
        line('#3f3539',z*.34,l,a.y,l,a.y-z*1.81);
        for(const i of d>=1200&&d<3439?[-1,0,1]:[0]){
          const tx=l+z*i*.81,ty=y+.39*z*Math.abs(i);
          line('#222e40',z*.119,l,y+1.12*z,tx,ty);
          line('#fff0c1',z*.43,tx,ty-.64*z,tx,ty);
          poly('#121929',tx-.41*z,ty-.64*z,tx,ty-1.11*z,tx+.41*z,ty-.64*z);
          const size=z*3.1;
          ctx.drawImage(A.wash,tx-size/2,ty-size/2-z*.31,size,size);
        }
      }
    }
    for(const {at,side} of markers)if(at>=d&&at<d+8){
      const {x:bx,y:by,scale:z}=project(at,side*9.72),mid=by-1.76*z;
      line('#334351',z*.1,bx,by,bx,mid);
      ctx.fillStyle='#9d8353';ctx.fillRect(bx-.72*z,mid-.46*z,1.44*z,.92*z);
      ctx.fillStyle='#172334';ctx.fillRect(bx-.68*z,mid-.42*z,1.36*z,.84*z);
      for(const bias of [-.24,.24])for(const j of [-1,1]){
        line('#f8c064',z*.11,bx+(bias+side*.11)*z,mid+j*.263*z,bx+(bias-side*.10)*z,mid);
      }
    }
    for(const [at,label] of gates)if(at>=d&&at<d+8&&at>s+near){
      const p=project(at),z=p.scale,y=p.y-Math.min(7,11.3*h/w)*z;
      ctx.fillStyle='#142033';ctx.fillRect(p.x-z*8.45,y-1.07*z,z*16.9,z*2.14);
      ctx.fillStyle='#60dbf6';ctx.fillRect(p.x-z*8.47,y+z,z*16.94,z*.115);
      for(const side of [-1,1]){
        const px=p.x+side*z*8.23;
        line('#182338',.5*z,px,p.y,px,y-.75*z);
        line('#64d5fa',.19*z,px,p.y,px,y);
        for(let j=0;j<3;j++){
          const ox=p.x+side*(4.88+j*.45)*z;
          line(['#ff4566','#315ff1','#7be3ff'][j],.29*z,ox,y+.62*z,ox+.31*z,y-.62*z);
        }
      }
      ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='italic 900 '+Math.max(1,z*1.29)+'px Arial, sans-serif';
      ctx.fillText(label,p.x,y+.035*z,z*8.84);
    }
  }
  ctx.restore();
  return project;
}
