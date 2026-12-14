import {Bench,field,runField,placeAt,FROM,TO} from './bench.js';
const $=id=>document.getElementById(id);
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
export function tour({view,light,modal,close,idle,sprint,toast}){
  let active=null,latest=null;
  const canvas=$('view'),backend=light?'Canvas 2D':'WebGL 2';
  const car=field()[0];
  const pos=$('routePos');
  function label(){
    $('scName').textContent=placeAt(car.s);
    $('scMetres').textContent=Math.round(car.s-FROM)+' / 422 м';
    $('scGo').textContent=active.play?'Пауза':car.s===TO?'С начала':'Обзор';
    pos.value=Math.round(car.s-FROM);
  }
  function stop(){
    active=null;$('tour').hidden=$('stress').hidden=true;
    idle();close();
  }
  function open(){
    close();$('garage').hidden=true;$('tour').hidden=false;
    car.s=FROM;car.v=0;car.x=-1.95;
    active={play:true,dir:0,last:0};
    $('perspective').hidden=light;$('perspective').textContent='К дворцам';
    view.ready([car]);label();
  }
  $('palace').onclick=open;
  $('tourClose').onclick=stop;
  $('scGo').onclick=()=>{
    if(!active)return;
    if(car.s===TO)car.s=FROM;
    active.play=!active.play;label();
  };
  $('perspective').onclick=()=>{
    if(!active)return;
    active.dir=(active.dir+1)%3;
    $('perspective').textContent=['К дворцам','К Неве','На дорогу'][active.dir];
  };
  pos.oninput=()=>{if(active){active.play=false;car.s=FROM+Number(pos.value);label()}};
  $('ride').onclick=()=>{stop();sprint()};
  function info(){
    if(active)active.play=false;
    if(active)label();
    modal('devices','<div class="over">8 BMW · '+backend+'</div><h2>Проверка графики</h2><p>Автоматический проезд по Дворцовой. Семь соперников движутся по сценарию. Сетевую задержку этот тест не измеряет.</p><p>Держите игру открытой и не меняйте ориентацию. После финиша можно сохранить отчёт на устройстве.</p><div class="row"><button id="shortRun">1 минута</button><button id="fullRun" class="primary">15 минут</button></div>'+(latest?'<div class="row"><button id="prevTest">Последний результат</button></div>':''));
    $('shortRun').onclick=()=>start(60);$('fullRun').onclick=()=>start(900);
    if(latest)$('prevTest').onclick=()=>{stop();report(latest)};
  }
  $('check').onclick=info;
  function start(seconds){
    close();$('tour').hidden=true;$('stress').hidden=false;
    const ps=runField(field(),0);
    active={ps,bench:new Bench(seconds,backend),warm:null,last:0,dim:innerWidth>=innerHeight};
    $('stat').textContent='Подготовка машин…';$('gTime').textContent=clock(seconds);
    $('gLine').style.width='0%';
    view.resetQuality?.();view.ready(ps);
  }
  function finish(reason=''){
    if(!active?.bench)return;
    const data=active.bench.finish(reason);
    data.viewport=[innerWidth,innerHeight];data.devicePixelRatio=window.devicePixelRatio||1;
    latest=data;stop();report(data);
  }
  function report(data){
    const row=(name,a)=>a?'<div class="list">'+name+'<span class="state">'+a.medianFPS+' FPS · '+a.p95ms+' мс</span></div>':'';
    const label=data.reason||(!data.complete?'Тест прерван':data.frameBudgetMet===null?'Пробный замер':data.frameBudgetMet?'Цель по кадрам достигнута':'Ниже цели по кадрам');
    modal('report','<div class="over">'+data.renderer+' · 8 авто · '+clock(data.measuredSeconds)+'</div><h2>'+label+'</h2>'+
      '<p class="note">Медиана FPS и время кадра p95</p>'+row('Весь тест',data.total)+(data.requestedSeconds>60&&data.measuredSeconds>60?row('Первая минута',data.first60s)+row('Последняя минута',data.last60s):'')+
      (data.scriptMs?'<div class="list">Код отрисовки · p95<span class="state">'+data.scriptMs.p95+' мс</span></div>':'')+
      '<p>'+(data.total?'Буфер '+data.buffers[0].px+' → '+data.buffers.at(-1).px+' · свыше 50 мс — '+data.total.over50ms+' кадр(ов). ':'')+'Цель для WebGL 2 за 15 минут — от 55 FPS и до 25 мс. Нагрев оценивается отдельно.</p>'+
      '<div class="row"><button id="readout">Текст</button><button id="download" class="primary">Скачать JSON</button></div><textarea hidden readonly id="raw" aria-label="Данные теста"></textarea><div class="row"><button id="return">На Дворцовую</button></div>');
    const raw=JSON.stringify(data,null,2);
    $('readout').onclick=()=>{$('raw').hidden=false;$('raw').value=raw;$('raw').select()};
    $('download').onclick=()=>{
      const a=document.createElement('a'),url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
      a.download='NEVA-'+data.dateUTC.replace(/[:.]/g,'-')+'.json';a.href=url;
      document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    };
    $('return').onclick=open;
  }
  $('halt').onclick=()=>finish('Остановлено вручную');
  document.addEventListener('visibilitychange',()=>{if(document.hidden)finish('Вкладка была скрыта')});
  const rotated=()=>finish('Изменилась ориентация');
  window.screen?.orientation?.addEventListener?.('change',rotated);
  window.addEventListener('orientationchange',rotated);
  canvas.addEventListener('webglcontextlost',()=>{finish('Потерян контекст WebGL');toast('Потерян контекст WebGL. Перезагрузите игру.')});
  function draw(dt,now){
    const a=active;
    if(!a)return;
    if(!a.bench){
      car.v=a.play?10:0;
      car.s=Math.min(TO,car.s+dt*car.v);
      if(car.s>=TO)a.play=false;
      if(now-a.last>=80){label();a.last=now}
      view.draw([car],car,dt,now*.001,0,a.dir);
      return;
    }
    if((innerWidth>=innerHeight)!==a.dim){finish('Изменилась ориентация');return}
    const b=a.bench;
    // Allow time for the very first shader compilation and buffer allocation.
    if(a.warm===null)a.warm=now;
    const ready=now-a.warm>2500;
    if(ready&&b.sample(now,canvas.width,canvas.height,view.report())){finish();return}
    const t=b.secondsRun;
    const t0=performance.now();
    runField(a.ps,t);view.draw(a.ps,a.ps[0],dt,now*.001,t);
    b.drawCost(performance.now()-t0);
    if(now-a.last>=400){
      const samples=b.intervals.slice(-60);
      const fps=samples.length?Math.round(1000*samples.length/samples.reduce((x,y)=>x+y,0)):0;
      $('stat').textContent=backend+' · '+(fps?fps+' FPS':'Прогрев');
      $('gTime').textContent=clock(Math.ceil(b.seconds-t));
      $('gLine').style.width=(100*t/b.seconds)+'%';a.last=now;
    }
  }
  return {draw,open,get active(){return !!active},get testing(){return !!active?.bench},escape(){if(active?.bench)finish('Остановлено вручную');else stop()}};
}
