// North elevations on the Palace Embankment. Architectural rhythm is based on
// Russian Ministry of Culture orders 1920, 1919 and 1918 of 09.12.2019.
// Station limits, colours, proportions and illumination are art direction.
export const buildings=[
  {id:0,at:1823,to:2033,axes:37,height:23.5,name:'Зимний дворец'},
  {id:1,at:2041,to:2086,axes:9,height:22.3,name:'Малый Эрмитаж'},
  {id:2,at:2094,to:2211,axes:27,height:21.3,name:'Старый Эрмитаж'}
];
export const riverfront=buildings.flatMap(b=>Array.from({length:b.axes},(_,i)=>{
  const width=(b.to-b.at)/b.axes,s=b.at+width*i,end=s+width;
  const winter=b.id===0,small=b.id===1;
  const wing=winter?(i<9||i>=28):small?(i>0&&i<8):(i<3||i>=24);
  const mid=Math.abs(i-(b.axes-1)/2);
  const front=winter?(wing?16.8:mid<2?19.1:20.64):small?(wing?17.95:19.1):((wing||mid<3)?17.2:17.81);
  const feature=winter?[4,18,32].includes(i):small?i===4:mid<3||i===1||i===25;
  const tile=winter?(feature?3:i%3):small?(4+i%2):(feature?7:6);
  return {...b,i,s,end,width,front,tile,feature,wing};
}));
export const cellW=192,cellH=768,tiles=10;

// Draw each repeating architectural bay at full resolution, then reuse the
// atlas for WebGL and the software view. No external photos are embedded.
export function makeElevationAtlas(){
  const canvas=document.createElement('canvas');
  canvas.width=cellW*tiles;canvas.height=cellH;
  const c=canvas.getContext('2d');
  function rng(n){const k=Math.sin(n*36.46+41.66)*12345.87;return k-Math.floor(k)}
  function rect(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function ring(color,x,y,w,h){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
  }
  function grad(x,y,a,b,colors){
    const g=c.createLinearGradient(x,y,a,b);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  }
  function arch(x,y,w,h,curved) {
    c.beginPath();c.moveTo(x,y+h);c.lineTo(x,y+(curved?w/2:0));
    if(curved)c.arc(x+w/2,y+w/2,w/2,Math.PI,2*Math.PI);
    else c.lineTo(x+w,y);
    c.lineTo(x+w,y+h);c.closePath();
  }
  const ivory='#d9cdb6',white='#ffefc9',ochre='#c7a263',shade='#665d60';
  function relief(y,top=false){
    rect('#25253865',0,y,192,top?24:13);
    rect(grad(0,y-9,0,y+7,[ivory,white,'#8e7967','#ebcfad',shade]),0,y-9,192,16);
    if(top)for(let k=0;k<12;k++){
      rect('#665754',k*16+3,y+7,10,9);rect(ivory,k*16+1,y+6,10,7);
    }
  }
  for(let n=0;n<tiles;n++){
    c.save();c.translate(n*cellW,0);c.beginPath();c.rect(0,0,192,768);c.clip();
    if(n>=8){
      // Granite slabs and iron lantern base.
      rect(grad(0,0,0,768,['#b1a096','#695e68','#3d4052']),0,0,192,768);
      for(let j=0;j<8000;j++){
        rect(rng(j+13)>.55?'#61424959':'#dbbd985b',rng(j)*192,rng(j+4)*768,1+rng(j+5)*2,2);
      }
      rect('#413339',0,0,1.4,768);rect('#9b8578',1.4,0,1.2,768);
      c.restore();continue;
    }
    const baroque=n<4,small=n===4||n===5,old=n>=6;
    const base=baroque?'#348578':small?'#749e99':'#778f8c';
    const dark=baroque?'#245a57':small?'#437174':'#455c61';
    const pale=baroque?'#68a995':small?'#a5c1bb':'#a3b8b2';
    rect(grad(0,0,192,0,[dark,base,pale,base,dark]),0,0,192,768);
    rect(grad(0,0,0,768,['#1a273f9f','#211f3a00','#ffe0a710','#fdce7c38']),0,0,192,768);
    // Entablature with dentils. Rusticated ground storey over a stone plinth.
    rect(grad(0,0,0,44,['#8d877d','#cbbca7','#a18f77']),0,0,192,44);
    relief(41,true);relief(496);relief(518);
    for(let i=0;i<10;i++){
      const y=532+i*19;
      rect(old?'#67877c':'#60897a',0,y,192,2.4);
      rect('#ecdcb992',0,y+2,192,1.7);
      rect('#36414738',i%2?34:155,y,1.7,19);
    }
    rect(grad(0,722,0,768,['#927263','#76605d','#423b46']),0,722,192,46);
    rect('#b49c83',0,722,192,4);rect('#282537',0,756,192,4);
    if(baroque||small){
      for(const x of [3,172]){
        rect(grad(x,0,x+17,0,['#a89a87','#eae4cc','#b5a58e','#76685c']),x,71,17,413);
        for(const y of [65,80,463,477])rect(ivory,x-4,y,25,9);
        rect(ochre,x-4,75,25,3);
      }
    }
    if(small){
      for(let k=0;k<12;k++){
        const a=k*16;
        rect(ivory,a,221,15,3);rect(ivory,a,221,3,14);rect(ivory,a,232,11,3);rect(ivory,a+8,226,3,8);
      }
    }
    for(let j=0;j<3;j++){
      const h=[93,161,142][j], y=[102,285,558][j],w=[77,87,96][j],x=96-w/2;
      const curved=j===2||j===1&&(n===7||baroque&&n!==2);
      c.shadowColor='#233043a6';c.shadowBlur=9;c.shadowOffsetX=4;c.shadowOffsetY=7;
      arch(x-10,y-11,w+20,h+23,curved);c.fillStyle=j===2&&old?pale:ivory;c.fill();
      c.shadowColor='transparent';
      arch(x-4,y-4,w+8,h+9,curved);c.fillStyle=shade;c.fill();
      c.save();arch(x,y,w,h,curved);c.clip();
      const lit=((n*17+j*7+6)%11)<6;
      rect(grad(x,y,x,y+h,lit?['#5c4344','#bf8b60','#f2ca89','#8b593a']:['#52658a','#334861','#202d48','#526886']),x,y,w,h);
      if(lit){
        const inner=c.createRadialGradient(96,y+h*.68,2,96,y+h*.67,w*.64);
        inner.addColorStop(0,'#ffeab7db');
        inner.addColorStop(.24,'#ed98465e');
        inner.addColorStop(1,'#da9a5600');
        c.fillStyle=inner;c.fillRect(x,y,w,h);
        for(const d of [-1,1]){
          c.fillStyle='#6b433d63';c.beginPath();c.moveTo(96+d*7,y);
          c.quadraticCurveTo(96+d*24,y+h*.32,96+d*w*.43,y+h*.67);
          c.lineTo(96+d*23,y+h);c.lineTo(96+d*w,y+h);c.lineTo(96+d*w,y);c.fill();
        }
      }
      if(!lit){
        c.fillStyle='#b9ccf232';
        c.beginPath();c.moveTo(x,y+h*.32);c.lineTo(x+w,y+h*.17);
        c.lineTo(x+w,y+h*.33);c.lineTo(x,y+h*.5);c.closePath();c.fill();
      }
      for(let k=0;k<4;k++)rect('#45393a',x+w*k/4,y,k===2?3:1.55,h);
      const repeat=j===0?3:5;
      for(let k=0;k<repeat;k++){
        rect('#40363b',x,y+h*k/repeat,w,k===2?4:1.64);
        rect('#ffebc87a',x,y+3+h*k/repeat,w,1.03);
      }
      if(curved)for(let i=-2;i<=2;i++){
        c.strokeStyle='#514039';c.lineWidth=1.94;c.beginPath();c.moveTo(96,y+w*.5);
        c.lineTo(96+Math.sin(.57*i)*w*.5,y+w*.5-Math.cos(.57*i)*w*.5);c.stroke();
      }
      rect(grad(x,y,x+12,y,['#140f299e','#18152a00']),x,y,12,h);
      c.restore();
      rect('#3d314093',x-11,y+h+16,w+26,6);
      rect(grad(x,y+h+5,x,y+h+18,[white,'#aa8d70',ivory,shade]),x-15,y+h+6,w+30,12);
      if(j===1&&(!curved||baroque)){
        const high=baroque?37:23;
        c.fillStyle=ivory;c.beginPath();c.moveTo(33,y-14);c.lineTo(96,y-high);
        c.lineTo(159,y-14);c.closePath();c.fill();
        c.fillStyle=base;c.beginPath();c.moveTo(50,y-17);c.lineTo(96,y-high+6);
        c.lineTo(142,y-17);c.closePath();c.fill();
      }
      if(j===2||baroque){
        ring('#a67a4d',96,y-9,10,11);
        ring('#ead4a6',96,y-12,7,9);
        if(baroque)for(let k=0;k<6;k++)for(const d of [-1,1]){
          ring(k%2===0?ivory:ochre,96+d*(10+k*6),y-6+Math.sin(k*1.3)*3,5,4);
        }
      }
      if(n===7&&j===1||n===3&&j===1){
        rect('#2b3237',x-14,413,w+28,4);
        for(let l=0;l<=11;l++){
          rect('#2c3237',x-12+l*10,415,2,37);ring('#8b7554',x-12+l*10,431,3,7);
        }
      }
    }
    for(const x of [3,189]){
      const g=c.createRadialGradient(x,724,1,x,724,275);
      g.addColorStop(0,'#f8cb907c');g.addColorStop(.4,'#edb68138');g.addColorStop(1,'#ffd18200');
      rect(g,0,300,192,468);
    }
    c.restore();
  }
  return canvas;
}
