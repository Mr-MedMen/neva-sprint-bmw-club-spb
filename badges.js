import {items,lapItems} from './items.js';
import {courseLength} from './course.js';
export const slots={weapon:'Атака',armor:'Броня',nose:'Бампер',wheels:'Колёса',jet:'Полёт',instant:'Бонус',hazard:'Трасса'};
export const paths={
  pulse:'M2 12h5l3-9 4 18 3-9h5',
  comet:'M4 13L16 2M11 19L22 8M7 17l13-13M13 16a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
  scatter:'M12 20V4m-3 3 3-3 3 3M9 19 3 9v5M3 9l5 2m7 8 6-10v5m0-5-5 2',
  arc:'M14 2 4 14h7l-1 8 10-13h-7z',
  ray:'M2 17 22 7M3 11l9-5m0 12 9-5',
  nova:'M12 2l2 7 7-2-5 5 5 5-7-2-2 7-2-7-7 2 5-5-5-5 7 2z',
  frost:'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M4 11l3-1-1-4m14 7-3 1 1 4',
  drain:'M4 5l2 13 4-9 2 11 2-11 4 9 2-13-8 3z',
  echo:'M5 4Q-1 12 5 20M19 4q6 8 0 16M8 8q-3 4 0 8m8-8q3 4 0 8m-4-5v2',
  shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8 12l3 3 5-6',
  heavy:'M3 4h6l3 3 3-3h6l-2 8v7l-7 3-7-3v-7zM6 11l6 3 6-3M12 14v6',
  repair:'M4 10a8 8 0 1 1 1 7M3 5v6h6M12 9v6m-3-3h6',
  horns:'M3 3q2 11 9 9 7 2 9-9 1 12-6 14l-3 4-3-4Q2 15 3 3z',
  fork:'M12 21V3M4 4v7q0 4 8 4t8-4V4M2 7l2-3 2 3m12 0 2-3 2 3',
  spikes:'M3 20 6 6l4 14 2-17 3 17 3-14 3 14z',
  big:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M5 6l3 2m11-2-3 2M5 18l3-2m11 2-3-2',
  jets:'M3 6l9 4 9-4-2 6-7 5-7-5zM12 10V2M7 17l5 5 5-5',
  oil:'M12 2C10 6 5 11 5 15a7 7 0 0 0 14 0c0-4-5-9-7-13zM9 14q-1 3 3 4',
  pit:'M2 9h4l4 9h5l4-9h3M12 3v10m-3-3 3 3 3-3',
  ramp:'M2 20 21 9v11zM5 11l10-7h-5m5 0v5',
  boost:'M4 15l8-8 8 8M4 21l8-8 8 8M7 6l5-4 5 4',
  fix:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'
};
export const icon=id=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[id]+'"/></svg>';
export function nearby(s,limit,visit,lap=0){
  // Absolute race progress selects the layout. Draw the next lap through the gate.
  for(let n=0;n<=(s+limit>=courseLength?1:0);n++){
    for(const entry of lapItems(lap+n)){
      const d=entry.s+n*courseLength;
      if(d>=s+limit)break;
      if(d>s-6)visit(entry.id,d,entry.x,items[entry.id]);
    }
  }
}
export function decal(c,id){
  const color=items[id].color;
  c.save();
  c.lineCap=c.lineJoin='round';
  for(let n=0;n<3;n++){
    c.fillStyle=['#121d2b','#071019',color+'26'][n];c.strokeStyle=[color,'#ffffffaa',color+'44'][n];c.lineWidth=[.85,.25,.1][n];
    c.beginPath();
    for(let i=0;i<6;i++)c.lineTo(12+Math.sin(i*Math.PI/3)*(11.45-n),12+Math.cos(i*Math.PI/3)*(11.45-n));
    c.closePath();c.fill();c.stroke();
  }
  c.translate(4.5,4.5);c.scale(.625,.625);c.strokeStyle='#fff';c.lineWidth=2.3;c.shadowBlur=6;c.shadowColor=color;
  if(typeof Path2D==='function')c.stroke(new Path2D(paths[id]));
  c.restore();
}
