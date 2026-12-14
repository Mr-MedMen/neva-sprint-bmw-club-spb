import {passport,attach,media} from './passports.js';
import {items} from './items.js';
import {slots,icon} from './badges.js';
import {createVoice} from './voice.js';
import {tour} from './tour.js';
import {TO,FROM,placeAt,stats} from './bench.js';
import {center,corners,framePositions,stage} from './course.js';
import {lite} from './lite.js';
import {makeView} from './render.js';
import {stages,levels,newGrid,groupStep,medalRow,settle} from './cup.js';
import {engine,toggleSound,cue} from './sound.js';
import {step,LENGTH,RACE_LENGTH,RACE_LIMIT,clamp} from './sim.js';
const $=id=>document.getElementById(id);
const read=(k,d='',store='localStorage')=>{try{return window[store].getItem('neva.'+k)||d}catch{return d}};
const write=(k,v,store='localStorage')=>{try{window[store].setItem('neva.'+k,v)}catch{}};
const garageData=window.NEVA_CARS?null:await fetch('garage.json');
const cars=window.NEVA_CARS||await garageData.json();
const off=!!window.NEVA_OFFLINE||garageData?.headers.get('X-Neva-Cached')==='yes', query=new URLSearchParams(location.search);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const dot=id=>'<i class="dot" style="--car:'+cars[id].color+'"></i>';
const fmt=s=>Math.floor(Math.round(s*100)/6000)+':'+(Math.round(s*100)%6000/100).toFixed(2).padStart(5,'0');
function formatFinish(ms){
  const minutes=Math.floor(ms/60000);
  const seconds=(Math.floor(ms/1000)%60).toString().padStart(2,'0');
  return minutes+':'+seconds+'.'+String(ms%1000).padStart(3,'0');
}
const finishMs=p=>p.finishMs??(p.finish==null?null:Math.round(p.finish*1000));
function rank(players){
  return [...players].sort((a,b)=>{
    const first=finishMs(a),second=finishMs(b);
    if(first!=null&&second!=null)return first-second;
    if(first!=null)return -1;
    if(second!=null)return 1;
    const retired=p=>p.status==='dnf'||p.status==='timeout';
    return Number(retired(a))-Number(retired(b))||b.s-a.s;
  });
}
let view;
let light=!$('view').getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
try{view=light?lite($('view'),cars):makeView($('view'),cars)}catch(e){
  console.warn(e);light=true;const c=$('view').cloneNode();$('view').replaceWith(c);view=lite(c,cars)
}
let pick=cars[Number(read('car'))]?Number(read('car')):0, state=null,id=null,solo=false,mode='',ws=null,resume=null;
let priorFrame=null,frameInterval=66;
let toastTimer,aud=false,arrival=0,lastSent=0,stamp='',retryUntil=0,retryTimer,lagTimer,frameAt=performance.now(),lossTimer;
let sprint=false,eventIndex=-1,fromCup=false,pausedAt=null;
let difficulty=[0,1,2].includes(+read('cup8.level'))?+read('cup8.level'):0;
let cameraMode=!light&&[0,1,2].includes(+read('camera9'))?+read('camera9'):0;
const bounds=()=>eventIndex>=0?stages[eventIndex]:{a:sprint?FROM:0,b:sprint?TO:RACE_LENGTH};
let localTicks=0,baseTime=0,perfAt=0,frames=[],hiddenAt=null,lastHit=0,seenImpact=0,initialHp=100,perfOn=query.has('fps');
let measuringRace=false,slowWindows=0,previousFocus=null;
const modalBackground=['view','garage','hud','tour','stress'];
function toast(text,ms=3000){$('message').textContent=text;$('message').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('message').hidden=true,ms)}
function dialogControls(){
  return [...$('sheet').querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),a[href]')]
    .filter(el=>el.getClientRects().length);
}
function modal(name,body,canClose=true){
  const active=document.activeElement;
  if(!mode){
    previousFocus=active;
    for(const key of modalBackground)$(key).inert=true;
    resetKeys();
  }
  const focusId=name===mode&&$('sheet').contains(active)?active.id:null;
  const resetScroll=name!==mode;
  mode=name;$('dialog').hidden=false;$('sheet').classList.toggle('wide',name==='grid'||name==='cup'||name==='modules'||name==='passport');
  $('sheet').classList.toggle('cup',name==='cup');
  $('sheet').classList.toggle('finish',name==='results');
  $('close').hidden=!canClose;$('content').innerHTML=body;
  const controls=dialogControls();
  $('sheet').tabIndex=-1;
  const first=['route','brief','records'].includes(name)?$('close'):name==='quit'?$('stay'):controls.find(el=>el.id!=='close');
  const target=controls.find(el=>el.id===focusId)||first||controls[0]||$('sheet');
  target.focus({preventScroll:true});
  if(resetScroll)$('dialog').scrollTop=0;
}
function close(){
  if(!mode)return;
  if(mode==='passport')$('content').querySelector('video')?.pause();
  if(pausedAt!==null){baseTime+=performance.now()-pausedAt;pausedAt=null;frameAt=performance.now();soundtrack()}
  mode='';$('dialog').hidden=true;
  for(const key of modalBackground)$(key).inert=false;
  if(previousFocus?.isConnected&&!previousFocus.closest('[hidden]'))previousFocus.focus({preventScroll:true});
  previousFocus=null;
}
function back(){
  if(mode==='brief'||mode==='records'||(mode==='grid'&&fromCup)){fromCup=false;showCup();return}
  if(mode==='entry'&&!state)forgetRoom();
  if(mode==='grid'&&state?.phase==='lobby')lobby(true);
  else if(!$('close').hidden)close();
}
$('close').onclick=back;
function sound(){
  aud=toggleSound(!aud);
  for(const key of ['audio','sound']){
    $(key).classList.toggle('yes',aud);
    $(key).setAttribute('aria-pressed',String(aud));
    $(key).innerHTML='<svg viewBox="0 0 24 24"><path d="M2 9h4l6-5v16l-6-5H2z"/><path fill="none" stroke="currentColor" stroke-width="2" d="'+(aud?'M15 8q4 4 0 8M18 5q7 7 0 14':'M16 9l6 6M16 15l6-6')+'"/></svg>';
  }
}
$('audio').onclick=$('sound').onclick=sound;aud=true;sound();
const music=$('rock');
let radio=read('music7','1')==='1',inRace=false;
function soundtrack(){
  for(const key of ['music','raceMusic']){
    const b=$(key);if(!b)continue;
    b.setAttribute('aria-pressed',String(radio));b.classList.toggle('yes',radio);
    b.title=radio?'Выключить музыку':'Включить музыку';
    if(key==='raceMusic')b.textContent=radio?'♫ Рок включён':'♫ Рок выключен';
    b.onclick=()=>{radio=!radio;write('music7',radio?'1':'0');soundtrack()};
  }
  if(!radio||!inRace||document.hidden||pausedAt!==null)music.pause();
  else music.play().catch(()=>{});
}
const micRow='<div class="chatrow"><button id="chat"></button><span id="chatNote"></span></div>';
function micControls(){
  $('chat').onclick=()=>voice.toggle();renderVoice(voice.state());
}
function renderVoice(v){
  const b=$('chat');
  if(b){
    b.textContent=v.active?'Отключить голос':v.busy?'Отмена':'Включить голос';
    b.disabled=!v.secure||!v.supported;
    b.setAttribute('aria-pressed',String(v.active));
    $('chatNote').textContent=v.status;
  }
  $('mic').classList.toggle('yes',v.active);
  $('mic').title=v.status;$('mic').setAttribute('aria-pressed',String(v.active));
  music.volume=v.active?.22:.85;
}
const voice=createVoice(send,renderVoice);
$('mic').onclick=async()=>{await voice.toggle();toast(voice.state().status,2400)};
soundtrack();
function inspectModule(id){
  modal('passport',passport(id));
  $('dialog').scrollTop=0;
  attach($('content'),inspectModule,allModules);
}
function allModules(){
  modal('modules','<div class="over">Коллекция · 22 варианта</div><h2>Модули и трасса</h2><p>Выберите модуль и переключайте видео атаки, попадания и возврата машины. Новый предмет заменяет старый только в своей категории. На каждом круге предметы лежат в разных местах.</p><div id="atlas">'+
    Object.entries(items).map(([id,it])=>'<article style="--ink:'+it.color+'">'+(it.slot==='weapon'?
      '<button class="moduleCard" data-card="'+id+'"><img loading="lazy" src="'+media(id,'jpg')+'" alt=""><div><small>Попадание и атака ▶</small><strong>'+it.name+'</strong><span>'+it.desc+'</span></div></button>':
      icon(id)+'<div><small>'+slots[it.slot]+'</small><strong>'+it.name+'</strong><span>'+it.desc+'</span></div>')+'</article>').join('')+'</div>');
  $('content').querySelectorAll('[data-card]').forEach(b=>b.onclick=()=>inspectModule(b.dataset.card));
}
$('modules').onclick=allModules;
$('battle').onclick=()=>raceBrief(stages.length-1);
function help(){
  modal('help','<div class="over">КОЛЬЦО · 3 × 10 КМ</div><h2>Как играть</h2><p>От Английской набережной через Дворцовую на Литейный и Невский проспекты, затем к Фонтанке. Дорога закрыта для движения в игре.</p><p>Газ автоматический. Стрелка показывает направление следующего поворота и расстояние до его центра. Перед связкой сбросьте скорость и рулите короткими касаниями. Справа — тормоз и нитро. Ускорение работает с 29 км/ч и постепенно восстанавливается.</p><p>На клавиатуре используйте A и D или стрелки. S или ↓ — тормоз, пробел — нитро, F — атака, E — полёт с турбинами. Новый предмет заменяет прежний в своей категории. Трамплин срабатывает сам. Все 22 варианта есть в меню «Модули». Поворачивайте машину в гараже пальцем. В WebGL кнопка камеры или C меняет ракурс. Escape открывает меню заезда. В одиночной игре это пауза.</p><p>У машины 100 очков прочности. При нуле она взрывается и через секунду возвращается на трассу. Две секунды мигания защищают от урона. Число возвращений не ограничено.</p><p>Удары об ограждение снижают скорость и прочность. Боковой контакт сдвигает машины. Удар в корму отнимает скорость и повреждает кузов. После финиша лидера у остальных 60 секунд.</p><button id="fps">Счётчик кадров · '+(perfOn?'вкл':'выкл')+'</button><p class="note">NEVA SPRINT 0.9 · '+(light?'Облегчённая графика':'WebGL 2')+'. Характеристики и трасса игровые. Неофициальный проект.</p>');
  $('fps').onclick=()=>{perfOn=!perfOn;$('perf').hidden=!perfOn;help()};
}
$('help').onclick=help;
const sectors=[
  [0,570,'Английская'],[570,1350,'Сенатская площадь'],
  [1350,1800,'Адмиралтейство'],[FROM,TO,'Дворцовая'],
  [TO,2980,'Мраморный дворец'],[2980,3460,'Летний сад'],[3460,4200,'К Литейному'],
  [4200,6100,'Литейный проспект'],[6100,8150,'Невский проспект'],[8150,LENGTH,'Фонтанка']
];
function routeGuide(index=3){
  const [start,end,title]=sectors[index];
  const bends=corners.filter(c=>c.s>=start&&c.s<end);
  const x=s=>18+414*(s-start)/(end-start);
  const samples=Array.from({length:121},(_,i)=>start+(end-start)*i/120);
  // Remove the baseline heading of each sector. Positive lateral offsets
  // go to the right of a driver moving from left to right on the diagram.
  const offset=s=>center(s)-center(start)-(s-start)*(center(end)-center(start))/(end-start);
  const scale=43/Math.max(1,...samples.map(s=>Math.abs(offset(s))));
  const y=s=>62+offset(s)*scale;
  const path='M'+samples.map(s=>x(s).toFixed(2)+','+y(s).toFixed(2)).join(' ');
  const stroke='<path d="'+path+'" stroke-linecap="round" fill="none"';
  modal('route','<div id="routeScroll" tabindex="-1"><div class="over">10 КМ · '+corners.length+' '+plural(corners.length)+'</div><h2>'+title+'</h2>'+
    '<div class="map"><svg viewBox="0 0 450 124" role="img" aria-label="Схема поворотов участка">'+
    stroke+' stroke="#263949" stroke-width="14"/>'+stroke+' stroke="#ffdb9a" stroke-width="3"/>'+
    bends.map(c=>'<circle r="5" cx="'+x(c.s)+'" cy="'+y(c.s)+'"/>').join('')+'</svg>'+
    '<div><span>'+start+' м</span><span>Сектор '+String(index+1).padStart(2,'0')+' / '+sectors.length+'</span><span>'+end+' м</span></div></div>'+
    '<div id="turnList">'+bends.map(c=>'<div class="list"><b>'+(c.dir==='left'?'↰':'↱')+'</b>'+esc(c.name)+'<span class="state">'+Math.round(c.s)+' м</span></div>').join('')+'</div>'+
    '<p class="note">Игровая схема. Поперечные изгибы увеличены. Метры отсчитываются от старта.</p></div>'+
    '<div class="row"><button id="prevSector" aria-label="Предыдущий сектор">‹</button><button id="routeDrive" class="primary">'+(index===3?'За руль · 422 м':index>=7?'Гонка в городе':'Весь маршрут')+'</button><button id="nextSector" aria-label="Следующий сектор">›</button></div>');
  $('prevSector').onclick=()=>routeGuide((index+sectors.length-1)%sectors.length);
  $('nextSector').onclick=()=>routeGuide((index+1)%sectors.length);
  $('routeDrive').onclick=()=>index>=7?raceBrief(index-4):train(index===3);
}
function plural(n){
  if(n%100>=11&&n%100<=14)return 'поворотов';
  return n%10===1?'поворот':n%10>=2&&n%10<=4?'поворота':'поворотов';
}
$('route').onclick=()=>{forgetRoom();routeGuide()};
let lastBend=null,lastMetres=null;
function navigatorCue(p,end){
  const origin=end>LENGTH?Math.max(0,Math.floor(p.s/LENGTH)*LENGTH):0;
  let bend=corners.find(c=>c.s+origin>=p.s-8&&c.s+origin<end);
  let wrap=0;
  if(!bend&&origin+LENGTH<end){bend=corners[0];wrap=LENGTH}
  const distance=bend?Math.max(0,bend.s+origin+wrap-p.s):Infinity;
  const show=distance<=Math.max(110,p.v*2.7)&&p.finish==null;
  $('navigator').hidden=!show;
  if(!show)return;
  if(lastBend!==bend){
    const left=bend.dir==='left';
    $('turnTitle').textContent=left?'Налево':'Направо';
    $('turnArrow').style.transform=left?'scaleX(-1)':'';
    lastBend=bend;
  }
  const metres=Math.ceil(distance/5)*5;
  if(metres!==lastMetres){
    $('turnMeters').textContent=metres<=15?'Сейчас':metres+' м';
    $('navigator').classList.toggle('near',metres<=50);
    lastMetres=metres;
  }
}
function select(n){
  if(n!==pick)cue('select');
  pick=(n+cars.length)%cars.length;write('car',pick);
  const c=cars[pick];
  $('badge').textContent='BMW   /   '+c.code+'   /   '+c.year;
  $('model').textContent=c.model;$('model').className=c.model.length>12?'long':'';
  $('paint').innerHTML=dot(pick)+c.paint;
  $('counter').textContent=String(pick+1).padStart(2,'0')+' / 20';
  $('specs').innerHTML=[['Скорость',c.top+' км/ч',(c.top-260)*2],['Разгон',Math.round(c.acc*7.7),c.acc*7.7],['Сцепление',Math.round(c.grip*85),c.grip*85]].map(([k,v,b])=>'<div><div class="met">'+k+'<b>'+v+'</b></div><div class="bar"><i style="width:'+b+'%"></i></div></div>').join('');
}
function grid(forCup=false){
  fromCup=forCup===true;
  const unavailable=new Set((state?.players||[]).filter(p=>p.id!==id).map(p=>p.car));
  modal('grid','<div class="over">BMW CLUB SPB</div><h2>Гараж</h2><div id="grid">'+cars.map((c,i)=>'<button data-idx="'+i+'" class="'+(i===pick?'active':'')+'" '+(unavailable.has(i)?'disabled':'')+'>'+dot(i)+'<span>'+c.model+'<small>'+c.code+' · '+(unavailable.has(i)?'Занята':c.paint)+'</small></span></button>').join('')+'</div>');
  $('grid').onclick=e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    const i=+b.dataset.idx;
    if(state){if(pick!==i)send({t:'pick',car:i});lobby(true)}else{select(i);if(fromCup){fromCup=false;showCup()}else close()}
  };
}
$('all').onclick=grid;$('prev').onclick=()=>select(pick-1);$('next').onclick=()=>select(pick+1);
if(off){
  $('create').hidden=$('join').hidden=true;
  $('actions').classList.toggle('offline',true);
  $('recordOffline').hidden=false;
  $('recordOffline').onclick=records;
}
const medalText=['Без медали','Бронза','Серебро','Золото'];
const cupTimes=(level,index)=>'cup8.time.'+level+'.'+index;
function medals(level){return medalRow(read('cup8.medals.'+level))}
function levelButtons(l){
  return '<div class="switches">'+levels.map((x,i)=>'<button data-level="'+i+'" aria-pressed="'+(l===i)+'">'+x+'</button>').join('')+'</div>';
}
function showCup(level=difficulty){
  if(ws||resume||state)forgetRoom();
  difficulty=level;write('cup8.level',level);
  const wins=medals(level);
  const sum=wins.reduce((n,x)=>n+x,0);
  const done=wins.every(Boolean);
  modal('cup','<div class="over">Сезон 04 · '+cars[pick].model+'</div><h2>Кубок Невы</h2>'+
    '<div class="cupHead">'+levelButtons(level)+'<span>'+sum+' / '+(stages.length*3)+' очков</span></div>'+
    '<div id="stages">'+stages.map((s,i)=>{
      const record=+read(cupTimes(level,i));
      return '<button class="stageCard '+s.image+'" id="event'+i+'"><small>0'+(i+1)+' · '+(s.b-s.a).toLocaleString('ru')+' м</small>'+
        '<strong>'+s.name+'</strong><span class="rank'+wins[i]+'">'+(wins[i]?medalText[wins[i]]:'Старт')+(record?' · '+fmt(record):'')+'</span></button>';
    }).join('')+'</div><p class="note">'+(done?(sum===stages.length*3?'Все семь золотых медалей ваши.':'Кубок выигран! Улучшайте медали до золота.'):'Обойдите семерых соперников. Для кубка финишируйте в тройке на всех этапах одной сложности.')+'</p>'+
    '<div class="row"><button id="record">Рекорды</button><button id="pickCup">Выбрать BMW</button></div>');
  $('content').querySelectorAll('[data-level]').forEach(b=>b.onclick=()=>{cue('select');showCup(+b.dataset.level)});
  stages.forEach((s,i)=>$('event'+i).onclick=()=>raceBrief(i));
  $('record').onclick=records;$('pickCup').onclick=()=>grid(true);
}
function records(){
  const rows=cars.map((c,i)=>[i,+read('v09.best'+i)]).filter(x=>x[1]).sort((a,b)=>a[1]-b[1]);
  const short=+read('v04.palaceM4');
  modal('records','<div class="over">Личные результаты</div><h2>Рекорды</h2><p class="note">Кубок Невы · '+levels[difficulty]+'</p>'+
    stages.map((s,i)=>{const t=+read(cupTimes(difficulty,i));return '<div class="list">'+s.name+'<span class="state">'+(t?fmt(t):'—')+'</span></div>'}).join('')+
    '<p class="note">Дворцовая · M4 CSL · 422 м</p><div class="list">Спринт<span class="state">'+(short?fmt(short):'—')+'</span></div>'+
    '<p class="note">Тренировка · 3 × 10 км</p>'+(rows.map(([i,t])=>'<div class="list">'+dot(i)+cars[i].model+'<span class="state">'+fmt(t)+'</span></div>').join('')||'<p>Пройдите полную дистанцию.</p>')+
    '<div class="row"><button id="backCup">К этапам</button></div>');
  $('backCup').onclick=()=>showCup();
}
function raceBrief(i){
  const seg=stages[i];
  const count=seg.b===RACE_LENGTH?3*corners.length:corners.filter(c=>c.s>=seg.a&&c.s<seg.b).length;
  modal('brief','<div class="cover '+seg.image+'"><div class="over">Этап 0'+(i+1)+' · '+levels[difficulty]+'</div><h2>'+seg.name+'</h2></div>'+
    '<div class="list">'+dot(pick)+cars[pick].model+'<span class="state">'+(seg.b-seg.a).toLocaleString('ru')+' м</span></div>'+
    '<p>'+seg.hint+'</p><p class="note">Вы стартуете со второго ряда против семи компьютерных пилотов. Впереди '+count+' '+plural(count)+'. Газ автоматический. Слева руль, справа тормоз и нитро. Удерживайте «Атака» или F. Подберите турбины и нажмите «Полёт» или E для прыжка.</p>'+
    '<div class="row"><button id="backCup">Этапы</button><button id="launchCup" class="primary">На старт</button></div>');
  $('backCup').onclick=()=>showCup();$('launchCup').onclick=()=>train(false,i);
}
function competition(p,place){
  const points=place===null?0:Math.max(0,4-place);
  const wins=medals(difficulty),won=wins.every(Boolean);
  const best=+read(cupTimes(difficulty,eventIndex));
  const improved=p.finish!=null&&(!best||p.finish<best);
  if(improved)write(cupTimes(difficulty,eventIndex),p.finish);
  wins[eventIndex]=Math.max(wins[eventIndex],points);
  write('cup8.medals.'+difficulty,JSON.stringify(wins));
  const title=!won&&wins.every(Boolean)?'Кубок Невы выигран!':points?medalText[points]:'В тройку не вошли';
  return '<div class="podium rank'+points+'">'+title+(improved?' · Рекорд этапа':'')+'</div>';
}
$('cup').onclick=()=>showCup();
function camera(){
  cameraMode=(cameraMode+1)%3;write('camera9',cameraMode);
  toast(['За автомобилем','Дальний вид','От первого лица'][cameraMode],1100);
  $('camera').setAttribute('aria-label','Сменить вид камеры');
}
$('camera').hidden=light;$('camera').onclick=camera;

function entrance(create,code=''){
  if(resume||ws||state)forgetRoom();
  modal('entry','<div class="over">3 × 10 км · 2–8 игроков</div><h2>'+(create?'Создать комнату':'Войти в комнату')+'</h2><form id="enter"><label>Имя пилота<input id="nick" autocomplete="nickname" maxlength="18" placeholder="Например, Артём" value="'+esc(read('name'))+'"></label>'+(create?'':'<label>Код комнаты<input type="text" id="invite" autocapitalize="characters" maxlength="6" minlength="6" required value="'+esc(code)+'"></label>')+'<div class="note">Если BMW уже занята, получите свободную. До старта её можно сменить.</div><div class="row"><button id="connect" class="primary">'+(create?'Создать':'Войти')+'</button></div></form>');
  $('enter').onsubmit=e=>{
    e.preventDefault();const name=$('nick').value.trim()||'Пилот';write('name',name);
    $('connect').disabled=true;connect({t:create?'create':'join',name,car:pick,code:create?'':$('invite').value.trim().toUpperCase()})
  };
}
$('create').onclick=()=>entrance(true);$('join').onclick=()=>entrance(false);
function me(){return state?.players.find(p=>p.id===id)}
function lobby(force=false){
  if(!state||!me())return;
  const ps=state.players,all=ps.length>=2&&ps.every(p=>p.ready&&p.online);
  const stampNow=JSON.stringify([ps,state.host]);
  if(!force&&(stampNow===stamp||mode==='grid'))return;
  stamp=stampNow;
  const c=cars[me().car],host=state.host===id;
  modal('lobby','<div class="over">Комната · '+ps.length+' / 8</div><div class="row" style="margin-bottom:18px"><span id="code">'+state.code+'</span><button id="copy">Ссылка</button></div><button id="swap" class="entry">'+dot(me().car)+'<span>'+c.model+'<small>'+c.code+'</small></span><span class="yes">Сменить</span></button>'+
    ps.map(p=>'<div class="list">'+dot(p.car)+'<span>'+esc(p.name)+(p.id===id?' · вы':'')+(state.host===p.id?' ★':'')+'<small>'+cars[p.car].model+'</small></span><span class="state '+(p.ready?'yes':'')+'">'+(!p.online?'Нет связи':p.ready?'Готов':'В гараже')+'</span></div>').join('')+
    micRow+'<p class="note">'+(ps.length===1?'Скопируйте ссылку и пригласите друзей. Для старта нужны двое.':!all?'Каждый пилот должен нажать «Готов».':host?'Все готовы к старту.':'Ведущий запускает гонку.')+'</p><div class="row"><button id="leave">Выйти</button><button id="ready" class="'+(me().ready?'':'primary')+'">'+(me().ready?'Отмена':'Готов')+'</button>'+(host?'<button id="start" class="primary" '+(all?'':'disabled')+'>Старт</button>':'')+'</div>',false);
  micControls();
  $('swap').onclick=grid;$('ready').onclick=()=>{
    if(!me().ready&&radio){music.play().then(()=>{if(!inRace)music.pause()}).catch(()=>{})}
    send({t:'ready',ready:!me().ready});
  };
  if(host)$('start').onclick=()=>send({t:'start'});
  $('leave').onclick=exit;
  $('copy').onclick=async()=>{
    const code=state.code,target=new URL(location.pathname,location.origin);
    if(['localhost','127.0.0.1'].includes(location.hostname)){
      try{
        const r=await fetch('./local-link',{cache:'no-store'});
        const address=r.ok?await r.text():'';
        if(state?.code!==code||mode!=='lobby')return;
        if(/^\d{1,3}(?:\.\d{1,3}){3}$/.test(address))target.hostname=address;
      }catch{}
    }
    if(state?.code!==code||mode!=='lobby')return;
    target.searchParams.set('room',code);
    const url=target.href;
    const local=['localhost','127.0.0.1'].includes(target.hostname);
    const notice=local?'Ссылка только для ПК. Для телефона включите игру по Wi-Fi и скопируйте заново.':'';
    try{await navigator.clipboard.writeText(url);toast(notice||'Ссылка скопирована',4500)}
    catch{
      if(!$('url'))$('copy').parentElement.insertAdjacentHTML('afterend','<input id="url" readonly>');
      $('url').value=url;$('url').select();toast(notice||'Скопируйте выделенную ссылку',4500)
    }
  };
}
function send(x){if(ws?.readyState===1)ws.send(JSON.stringify(x))}
function disconnect(){
  voice.disconnect();
  clearTimeout(lagTimer);
  clearTimeout(retryTimer);
  if(ws){const s=ws;ws=null;s.close()}
}
function forgetRoom(){
  voice.leave();send({t:'leave'});
  disconnect();state=resume=id=null;solo=sprint=false;eventIndex=-1;pausedAt=null;fromCup=false;stamp='';retryUntil=0;
  write('return','','sessionStorage');
  const search=new URLSearchParams(location.search);
  if(search.has('room')){
    search.delete('room');
    history.replaceState(null,'',location.pathname+(search.size?'?'+search:'')+(location.hash||''));
  }
  $('message').hidden=true;
}
function exit(){
  forgetRoom();idle();close();resetKeys();
}
function idle(){inRace=false;soundtrack();$('garage').hidden=false;$('hud').hidden=true;engine(null)}
function reconnect(){
  if(!retryUntil)retryUntil=performance.now()+19000;
  const remaining=retryUntil-performance.now();
  if(remaining<=0){exit();toast('Связь потеряна. Войдите заново.');return}
  toast('Восстанавливаем соединение…',21000);
  const request=resume;
  retryTimer=setTimeout(()=>{
    if(ws||resume!==request)return;
    if(performance.now()>=retryUntil){exit();toast('Связь потеряна. Войдите заново.')}
    else connect(request);
  },Math.min(850,remaining));
}
function connect(req){
  disconnect();
  const socket=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws');
  let greeted=false,ready=false;
  const wait=retryUntil?Math.min(6500,Math.max(0,retryUntil-performance.now())):6500;
  lagTimer=setTimeout(()=>{if(socket===ws&&!ready)socket.close()},wait);
  socket.onopen=()=>{if(ws===socket)send(req)};
  socket.onmessage=e=>{
    if(socket!==ws)return;
    const msg=JSON.parse(e.data);
    if(msg.t==='voice'){voice.receive(msg);return}
    if(msg.t==='error'){
      if(!ready){if(req.t==='resume')exit();else disconnect();if($('connect'))$('connect').disabled=false}
      toast(msg.message);return;
    }
    if(msg.t==='welcome'){
      greeted=true;id=msg.id;voice.join(id);solo=sprint=false;
      resume={t:'resume',code:msg.code,token:msg.token};
      write('return',JSON.stringify(resume),'sessionStorage');history.replaceState(null,'','?room='+msg.code);
      stamp='';return;
    }
    if(!greeted||msg.t!=='state')return;
    const p=msg.players.find(p=>p.id===id);
    if(!p)return;
    if(!ready){
      ready=true;
      clearTimeout(lagTimer);retryUntil=0;$('message').hidden=true;
    }
    const prev=state?.phase,received=performance.now();
    priorFrame=prev==='race'&&msg.phase==='race'&&received-arrival<160?state.players:null;
    frameInterval=clamp(received-arrival,35,105);
    state=msg;arrival=received;
    if(p.car!==pick){select(p.car);if(!prev)toast('Выбрана свободная BMW · '+cars[p.car].model)}
    if(msg.phase==='lobby'){idle();lobby(prev!=='lobby')}
    else if(msg.phase==='results'){if(prev!=='results'||stamp!==msg.host)results()}
    else if(prev!=='race'&&prev!=='countdown')begin();
  };
  socket.onclose=()=>{
    if(socket!==ws)return;
    ws=null;voice.disconnect();clearTimeout(lagTimer);
    if(resume)reconnect();
    else{if($('connect'))$('connect').disabled=false;toast('Нет связи с игровым сервером')}
  };
}
const exhibit=tour({view,light,modal,close,idle,toast,sprint:()=>train(true)});
$('palace').onclick=()=>{forgetRoom();exhibit.open()};
function train(short=false,round=-1){
  forgetRoom();
  sprint=short;eventIndex=round;
  solo=true;id='offline';localTicks=0;
  state={phase:'countdown',elapsed:-3,players:[{id,name:'Вы',car:short?0:pick,s:short?FROM:0,x:0,v:0,steer:0,hp:100,leftDamage:0,rightDamage:0,nitro:100,finish:null,boost:false,brake:false}]};
  if(round>=0)state.players=newGrid(round,pick,difficulty);
  begin();baseTime=performance.now()+3000;
}
$('training').onclick=()=>train();
function begin(){
  inRace=true;$('mic').hidden=solo;
  lastEcho=me().echoN||0;lastShot=me().shot||0;lastGear='';lootSerial=me().lootN||0;lastLap=0;$('incoming').hidden=true;
  soundtrack();
  close();resetKeys();$('garage').hidden=true;
  $('quit').textContent=solo?'Ⅱ':'×';
  $('quit').setAttribute('aria-label',solo?'Пауза':'Выйти из заезда');
  $('hud').hidden=false;initialHp=me().hp;seenImpact=me().impactN||0;lastHit=me().contact||0;
  const frame=framePositions(state.players,0);view.ready(frame);view.draw(frame,frame.find(p=>p.id===id),.1,0,state.elapsed,0,cameraMode);hud(state.elapsed);frameAt=performance.now();
}
function results(){
  inRace=false;soundtrack();
  engine(null);if(mode!=='results')cue('finish');stamp=state.host;
  const p=me(),t=p.finish,standings=rank(state.players);
  const place=a=>finishMs(a)==null?null:a.place??standings.findIndex(b=>finishMs(a)===finishMs(b))+1;
  const time=a=>solo&&eventIndex<0?fmt(a.finish):formatFinish(finishMs(a));
  const reason=a=>a.status==='dnf'?'Сход':'Время вышло';
  let info='';
  if(eventIndex>=0)info=competition(p,place(p));
  else if(solo&&t!=null){
    const key=sprint?'v04.palaceM4':'v09.best'+p.car,best=+read(key);
    if(!best||t<best)write(key,t);
    info='<p>'+(best&&t>=best?'Личный рекорд · '+fmt(best):'Новый личный рекорд')+'</p>';
  }
  const result=place(p)==null?reason(p):(solo&&eventIndex<0?'Финиш':place(p)+' место')+' · '+time(p);
  const race=eventIndex>=0;
  const next=eventIndex+1;
  const trophy=race&&medals(difficulty).every(Boolean);
  modal('results',(race?'<div class="cover '+(trophy?'gold':stages[eventIndex].image)+'">':'')+'<div class="over">'+(race?stages[eventIndex].name+' · '+levels[difficulty]:sprint?'Дворцовая · 422 м':'Кольцо · 3 × 10 км')+'</div><h2>'+result+'</h2>'+(race?'</div>'+info:'')+
    standings.map(a=>'<div class="list '+(id===a.id?'mine':'')+'"><strong>'+(place(a)??'—')+'</strong>'+dot(a.car)+'<span>'+esc(a.name)+'<small>'+cars[a.car].model+(a.deaths?' · ↻ '+a.deaths:'')+'</small></span><span class="state">'+(place(a)==null?reason(a):time(a))+'</span></div>').join('')+
    (race?'':info+(!solo?micRow:''))+(!solo&&state.host!==id?'<p class="note">Реванш запускает ведущий.</p>':'')+'<div class="row"><button id="leave">В гараж</button>'+(race?'<button id="allCup">Этапы</button>':'')+(race&&next<stages.length?'<button class="primary" id="nextCup">Далее</button>':'')+(solo||state.host===id?'<button class="primary" id="again">Реванш</button>':'')+'</div>',false);
  if(!solo)micControls();
  if(race){
    $('allCup').onclick=()=>{exit();showCup()};
    if(next<stages.length)$('nextCup').onclick=()=>{exit();raceBrief(next)};
  }
  $('leave').onclick=exit;if($('again'))$('again').onclick=()=>solo?train(sprint,eventIndex):send({t:'reset'});
}
const keys=new Set(),mapped={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowDown:'brake',KeyS:'brake',Space:'boost',KeyF:'fire',KeyE:'jump'};
function inputs(){return {t:'input',steer:+keys.has('right')-Number(keys.has('left')),gas:!document.hidden,brake:keys.has('brake'),boost:keys.has('boost'),fire:keys.has('fire'),jump:keys.has('jump')}}
function renderKeys(){
  document.querySelectorAll('[data-key]').forEach(b=>b.classList.toggle('down',keys.has(b.dataset.key)));
  if(!solo&&['countdown','race'].includes(state?.phase)){send(inputs());lastSent=performance.now()}
}
// Rendering may stall when the scene first loads. Send control samples independently.
setInterval(()=>{
  if(!solo&&!document.hidden&&['countdown','race'].includes(state?.phase)&&performance.now()-lastSent>48){
    send(inputs());lastSent=performance.now();
  }
}, 1000/15);
function resetKeys(){keys.clear();renderKeys()}
for(const b of document.querySelectorAll('[data-key]')){
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);renderKeys()};
  b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>{if(keys.delete(b.dataset.key))renderKeys()};
  b.oncontextmenu=e=>e.preventDefault();
}
window.addEventListener('keydown',e=>{
  if(e.code==='Escape'&&e.repeat)return;
  if(e.code==='Escape'&&mode){back();return}
  if(mode){
    if(mode==='route'&&['ArrowUp','ArrowDown','PageUp','PageDown'].includes(e.code)){
      e.preventDefault();
      const scroller=$('routeScroll');
      scroller.scrollTop+=(e.code.endsWith('Up')?-1:1)*(e.code.startsWith('Page')?scroller.clientHeight*.8:60);
      return;
    }
    if(e.key==='Tab'){
      const controls=dialogControls(),index=controls.indexOf(document.activeElement);
      if(index===-1||(e.shiftKey?index===0:index===controls.length-1)){
        e.preventDefault();
        (controls[e.shiftKey?controls.length-1:0]||$('sheet')).focus();
      }
    }
    return;
  }
  if(exhibit.active){if(e.code==='Escape')exhibit.escape();return}
  if(!state&&e.code.startsWith('Arrow')){select(pick+(e.code==='ArrowLeft'?-1:1));return}
  if(state&&e.code==='Escape'){$('quit').onclick();return}
  if(state&&!light&&e.code==='KeyC'&&!e.repeat){camera();return}
  if(state&&mapped[e.code]){e.preventDefault();if(!e.repeat){keys.add(mapped[e.code]);renderKeys()}}
});
window.addEventListener('keyup',e=>{if(keys.delete(mapped[e.code]))renderKeys()});
window.addEventListener('blur',resetKeys);
document.addEventListener('visibilitychange',()=>{
  resetKeys();soundtrack();if(document.hidden){hiddenAt=performance.now();engine(null);frames=[];perfAt=hiddenAt;slowWindows=0}
  else{if(solo&&pausedAt===null&&hiddenAt!==null)baseTime+=performance.now()-hiddenAt;hiddenAt=null;frameAt=performance.now()}
});
$('quit').onclick=()=>{
  if(solo){pausedAt=performance.now();engine(null);soundtrack()}
  modal('quit','<div class="over">'+(solo?'Пауза':'Гонка продолжается')+'</div><h2>'+(solo?'Заезд приостановлен':'Завершить заезд?')+'</h2>'+(solo?'':micRow)+'<button id="raceMusic"></button><div class="row"><button id="out">Выйти</button><button class="primary" id="stay">Продолжить</button></div>');
  if(!solo)micControls();soundtrack();$('stay').onclick=close;$('out').onclick=exit;
};
let lastGear='',lootSerial=0,lastLap=0,lastShot=0,lastEcho=0,fade;
function announce(text,ink){
  const b=$('incoming');b.hidden=false;b.textContent=text;b.style.color=ink;
  clearTimeout(fade);fade=setTimeout(()=>b.hidden=true,1350);
}
function gearHUD(p,lap){
  if(p.shot&&lastShot!==p.shot){lastShot=p.shot;cue(p.shotKind)}
  if(p.echoN&&lastEcho!==p.echoN){lastEcho=p.echoN;cue('echoHit')}
  if(lap>lastLap&&lastLap)announce('Круг '+lap+' / 3','#ffdf99');
  lastLap=lap;
  if(p.lootN&&p.lootN!==lootSerial&&items[p.loot]){
    const i=items[p.loot];lootSerial=p.lootN;
    announce(slots[i.slot]+' · '+i.name,i.color);
    if(aud)cue('select');
  }
  const key=[p.weapon,p.ammo,p.armor,Math.ceil(p.shieldHp||0),p.wheels,p.nose,p.jet,Math.ceil(p.jetCd||0),p.cooldown>0,p.cold>0,p.slip>0,p.air>0,p.dead>0,p.invuln>0].join('/');
  if(key===lastGear)return;
  lastGear=key;
  for(const [button,name,id,info,dim] of [
    ['fire','Атака',p.weapon,p.ammo||0,p.dead>0||p.invuln>0||!p.ammo||p.cooldown>0],
    ['jump','Полёт',p.jet,p.jetCd>0?Math.ceil(p.jetCd)+' с':p.air>0?'В воздухе':'Полёт',!p.jet||p.jetCd>0]
  ]){
    const it=items[id],b=$(button);
    b.style.color=it?.color||'#e4e9f1';b.classList.toggle('empty',dim);
    b.innerHTML=icon(it?id:button==='fire'?'pulse':'jets')+'<span>'+(it?(button==='fire'?it.name+' · ':'')+info:name)+'</span>';
  }
  $('rack').innerHTML=[p.armor,p.nose,p.wheels,p.slip>0?'oil':'',p.cold>0?'frost':''].filter(id=>items[id]).map(id=>
    '<span style="color:'+items[id].color+'" title="'+items[id].name+'">'+icon(id)+(items[id].slot==='armor'&&id!=='repair'?Math.ceil(p.shieldHp||0):'')+'</span>').join('');
}
function hud(t){
  const p=me(),{a,b:end}=bounds();
  navigatorCue(p,end);
  $('place').textContent=sprint?'M4 CSL':solo&&eventIndex<0?'Тренировка':(p.place??rank(state.players).indexOf(p)+1)+' / '+state.players.length;
  $('street').textContent=sprint?placeAt(p.s):stage(p.s);$('speed').textContent=p.finish?'0':Math.round(p.v*3.6);$('boost').style.width=p.nitro+'%';
  $('clock').textContent=!solo&&finishMs(p)!=null?formatFinish(finishMs(p)):fmt(Math.max(0,p.finish??t));
  const loop=end===RACE_LENGTH,lap=loop?clamp(Math.floor(p.s/LENGTH)+1,1,3):1;
  $('distance').textContent=(loop?'Круг '+lap+'/3 · ':'')+Math.ceil(Math.max(0,(loop?lap*LENGTH:end)-p.s)).toLocaleString('ru')+' м';
  gearHUD(p,lap);
  $('progress').style.width=((p.s-a)/(end-a))*100+'%';const life=$('life'),hp=clamp(Math.ceil(p.hp),0,100);
  const recovering=p.dead>0||p.invuln>0;
  life.style.setProperty('--health',hp+'%');
  life.style.setProperty('--hpcolor',recovering?'#64eeff':hp>50?'#59ebb8':hp>22?'#ffc459':'#ff623f');
  life.textContent=hp+' / 100 HP';
  const notice=$('revival');
  notice.hidden=!recovering;
  if(recovering){
    notice.textContent=(p.dead>0?'Возврат · ':'Защита · ')+(Math.ceil((p.dead||p.invuln)*10)/10).toFixed(1).replace('.',',')+' с';
    notice.classList.toggle('ghost',p.invuln>0);
  }
  $('count').textContent=p.finish?'ФИНИШ':recovering?'':t<0?Math.ceil(-t):t<.65?'СТАРТ':'';
  const bump=(p.contact||0)!==lastHit;
  if((initialHp>p.hp&&!p.dead&&(p.impactN||0)===seenImpact)||bump){
    lastHit=p.contact||0;
    $('impact').style.opacity='.9';clearTimeout(lossTimer);lossTimer=setTimeout(()=>$('impact').style.opacity=0,120);
    if(document.createElement&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      for(let i=0;i<10;i++){
        const spark=document.createElement('i'),side=bump?(p.contactSide||((i%2)*2-1)):Math.sign(p.x)||1;
        spark.className='spark';
        spark.style.cssText='left:'+(50+side*(cameraMode===2?39:bump?11:19))+'%;top:'+(58+Math.random()*9)+'%;--dx:'+side*(6+Math.random()*17)+'vw;--dy:'+(Math.random()*34-14)+'vh';
        $('hud').appendChild(spark);setTimeout(()=>spark.remove(),510);
      }
    }
  }
  seenImpact=p.impactN||0;initialHp=p.hp;
}
function loop(now){
  const ms=now-frameAt,dt=clamp(ms/1000,.0001,.12);frameAt=now;
  if(!document.hidden){
    const active=state&&['race','countdown'].includes(state.phase);
    if(pausedAt!==null){requestAnimationFrame(loop);return}
    if(exhibit.active)exhibit.draw(dt,now);
    else if(active) {
      let t;
      if(solo){
        t=(now-baseTime)/1000;state.elapsed=t;
        if(t>=0)state.phase='race';
        const p=me(),u=inputs(),{a,b}=bounds();
        while(localTicks<Math.floor(Math.min(RACE_LIMIT,t)*30)&&p.s<b){
          groupStep(state.players,cars,p,u,localTicks,a,b);
          localTicks++;
        }
        if(p.finish!=null||t>=RACE_LIMIT){
          if(eventIndex>=0)settle(state.players,cars,localTicks,a,b);
          state.phase='results';results();
        }
      }else{
        t=state.elapsed+clamp((now-arrival)/1000,0,.2);
        
      }
      const frame=framePositions(state.players,0);
      // A shared interpolation factor preserves the server's contact ordering.
      if(!solo&&priorFrame&&state.phase==='race'){
        const f=clamp((now-arrival)/frameInterval,0,1);
        for(const p of frame){
          const q=priorFrame.find(o=>o.id===p.id);
          if(!q||p.finish!=null||p.dead>0||q.dead>0)continue;
          p.s=q.s+(p.s-q.s)*f;p.x=q.x+(p.x-q.x)*f;
        }
      }
      hud(t);view.draw(frame,frame.find(p=>p.id===id),dt,now*.001,t,0,cameraMode);
      if(state.phase!=='results')engine(me(),me().car,t,dt);
    }else if(!state||state.phase==='lobby')view.garage(pick,dt,now*.001);
    const shouldMeasure=Boolean(active||exhibit.testing);
    if(shouldMeasure!==measuringRace){
      measuringRace=shouldMeasure;slowWindows=0;frames=[];perfAt=now;
    }else if(ms>0)frames.push(ms);
    if(now-perfAt>1800&&frames.length){
      const sample=stats(frames);
      slowWindows=measuringRace&&!sample.withinTarget?slowWindows+1:0;
      if(slowWindows>=2){view.lower();slowWindows=0}
      $('perf').hidden=!perfOn;$('perf').textContent=sample.medianFPS.toFixed(0)+' FPS · p95 '+sample.p95ms.toFixed(1)+' мс · '+view.report()+' DC';
      frames=[];perfAt=now;
    }
  }
  requestAnimationFrame(loop);
}
select(pick);idle();if(light)$('badge').title='Облегчённая графика';view.garage(pick,0,0);$('load').hidden=true;
if(!window.NEVA_OFFLINE&&window.isSecureContext&&window.navigator?.serviceWorker){
  window.navigator.serviceWorker.register('./sw.js').catch(()=>toast('Автономный кэш недоступен. Игра открыта в браузере.'));
}
if(query.has('effects')&&!query.has('room'))inspectModule('frost');
else if(query.has('modules')&&!query.has('room'))allModules();
else if(query.has('battle')&&!query.has('room'))raceBrief(6);
else if(query.has('city')&&!query.has('room'))raceBrief(3);
else if(query.has('cup')&&!query.has('room')&&!query.has('palace'))showCup();
if(query.has('palace')&&!query.has('room'))exhibit.open();
if(!off&&query.get('room')){
  let old;try{old=JSON.parse(read('return','','sessionStorage'))}catch{}
  if(old?.code===query.get('room')){
    resume=old;retryUntil=performance.now()+19000;connect(old);
  }else entrance(false,query.get('room'));
}
requestAnimationFrame(loop);
