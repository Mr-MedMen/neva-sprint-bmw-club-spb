import {reactions} from './impacts.js';
import {items,lapItems} from './items.js';
import {tuning} from './arena.js';
import {durations} from './effects.js';
const specs={
 pulse:['Три камертона','Стойки расходятся и поочерёдно вытягиваются.','Три оранжевых кольца идут короткой серией.','На корме первой машины вспыхивает россыпь искр. Серия расходует один заряд и даёт одно попадание.','Три короткие ноты'],
 comet:['Орбитальное ядро','Коралловое ядро поднимается внутри наклонной орбиты.','Светящийся шар описывает высокую дугу. За ним тянутся затухающие угольки.','Под ближайшим соперником раскрывается огненный круг с искрами.','Восходящий свист и низкий удар'],
 scatter:['Золотой веер','Пять лепестков по очереди раскрываются в стороны.','Пять золотых дуг расходятся по ширине дороги.','Каждая машина в зоне действия получает отдельную вспышку. Число попаданий зависит от числа соперников в зоне.','Расходящийся аккорд'],
 arc:['Две дуги','Изогнутые контакты раздвигаются. Между ними вспыхивает синий зигзаг.','Ветвистая молния меняет изгибы и перескакивает на вторую машину рядом с первой.','Первая цель получает 14 очков урона, вторая — 8 и теряет 5% скорости. Вторая машина должна быть ближе 17 м по ходу трассы и 4 м поперёк от первой.','Двойной электрический треск'],
 ray:['Рубиновая призма','Узкая ромбовидная призма поднимается и наклоняется.','Одна прямая розовая линия с белой сердцевиной мгновенно вытягивается вперёд.','В точке попадания вспыхивает четырёхлучевая звезда, от неё разлетаются осколки.','Чистый высокий тон'],
 nova:['Кольцевая корона','Шесть розовых сегментов приподнимаются и расходятся.','Три кольца последовательно расширяются во все стороны от машины.','Задевает и тех, кто позади. Помимо снижения скорости соперники получают боковой толчок.','Низкая волна с длинным затуханием'],
 frost:['Ледяная звезда','В стороны выдвигаются шесть гранёных лучей.','К цели по спирали летят снежинки и голубые кристаллы.','Кристаллы кружат вокруг кузова. На 2,2 с максимальная скорость соперника снижается на 19%.','Звон рассыпающегося льда'],
 drain:['Двойная спираль','Лиловые ленты сходятся с поворотом.','Светящиеся частицы идут от соперника обратно к вашей машине.','Модуль забирает до 38 единиц нитро. Ваш запас не может превысить 100. Если рядом нет цели, спираль схлопывается на месте.','Обратное нарастание тона'],
 echo:['Три арки','Фиолетовая волна проходит по дугам к корме.','На асфальте в 5 м позади появляются три пульсирующих кольца. Ловушка действует 7,5 с. Новая заменяет предыдущую.','Первый наехавший соперник вызывает вертикальный вихрь и на 0,8 с теряет сцепление. В ролике камера следует за преследователем.','Два звука — установка и срабатывание']
};
export const keys=Object.keys(specs);
export function details(id){
 const [shape,windup,flight,hit,audio]=specs[id];
 const [charges,delay,range,width,damage,multiplier]=tuning[id];
 const rows=[0,1,2].map(n=>lapItems(n).filter(p=>p.id===id).map(({s,x})=>({s,x})));
 return {id,...items[id],shape,windup,flight,hit,audio,reaction:reactions[id][2],impactDuration:reactions[id][1],charges,delay,range,width,damage,slow:+((1-multiplier)*100).toFixed(1),animation:durations[id],rows};
}
const number=n=>String(n).replace('.',',');
export const media=(id,ext)=>window.NEVA_CARDS?.[id+'.'+ext]||'cards/'+id+'.'+ext;
export function passport(id){
 const p=details(id),i=keys.indexOf(id);
 const stat=(caption,value)=>'<div><small>'+caption+'</small><b>'+value+'</b></div>';
 const figure=(ext,label)=>'<figure><img alt="'+label+' · '+p.name+'" src="'+media(id,ext)+'"><figcaption>'+label+'</figcaption></figure>';
 return '<section class="passport" style="--ink:'+p.color+'"><div class="over">Модуль 0'+(i+1)+' / 09 · '+p.shape+'</div><h2>'+p.name+'</h2>'+
 '<div class="phases">'+[['in-'+id,'Попадание'],[id,'Атака'],['in-revive','Возврат']].map(([key,title],n)=>'<button data-clip="'+key+'" aria-pressed="'+(n===0)+'">'+title+'</button>').join('')+'</div>'+
 '<div class="ppMedia"><div><video loop muted autoplay controls playsinline preload="metadata" poster="'+media(id,'jpg')+'" src="'+media('in-'+id,'mp4')+'" aria-label="Анимация в игре"></video><div class="ppSpeed"><span>В игре</span><button data-slow aria-pressed="false">Замедлить</button><button data-hear aria-pressed="false">Включить звук</button></div></div>'+
 '<figure><img data-ref src="'+media('in-'+id,'webp')+'" alt="Стадии попадания"><figcaption data-caption>Попадание · Higgsfield</figcaption></figure></div>'+
 '<p class="reactionNote">'+p.reaction+'</p>'+
 '<div class="ppStats">'+stat('Запас',p.charges)+stat('Повтор',number(p.delay)+' с')+stat(id==='echo'?'За кормой':'Дальность',(id==='echo'?5:p.range)+' м')+stat('Урон',p.damage)+stat('Скорость','−'+number(p.slow)+'%')+'</div>'+
 '<div class="ppBody"><div><p><b>Активация</b> '+p.windup+'</p><p><b>Движение</b> '+p.flight+'</p><p><b>Попадание</b> '+p.hit+'</p><p><b>Звук</b> '+p.audio+'.</p></div>'+
 '<div>'+figure('jpg','Крепление на M4 CSL')+figure('webp','Атака · Higgsfield')+'</div>'+'</div>'+
 '<p class="note">Значения указаны для игры до защиты. '+(id==='echo'?'Отклонение от центра ловушки до 1,65 м.':(id==='nova'?'В обе стороны по ходу трассы. ':'Впереди по ходу трассы. ')+'Поперечное отклонение до '+number(p.width)+' м.')+' Фаза движения и попадания длится '+number(p.animation)+' с.'+(id==='echo'?' Всплеск ловушки длится ещё 0,68 с.':'')+'</p>'+
 '<details><summary>Где подобрать на трёх кругах</summary><p class="note">Метры от старта круга и положение относительно середины дороги.</p>'+
 p.rows.map((arr,i)=>'<div class="ppPoints"><b>Круг '+(i+1)+'</b>'+arr.map(q=>'<span>'+q.s+' м · '+(q.x===0?'центр':(q.x<0?'← ':'→ ')+number(Math.abs(q.x))+' м')+'</span>').join('')+'</div>').join('')+'</details>'+
 '<div class="ppFoot"><button data-card="'+keys[(i+8)%9]+'">‹ '+items[keys[(i+8)%9]].name+'</button><button data-all>Все</button><button data-card="'+keys[(i+1)%9]+'">'+items[keys[(i+1)%9]].name+' ›</button></div></section>';
}
export function attach(root,open,list){
 const movie=root.querySelector('video');
 root.querySelectorAll('[data-card]').forEach(b=>b.onclick=()=>open(b.dataset.card));
 root.querySelector('[data-all]').onclick=list;
 const buttons=root.querySelectorAll('[data-clip]');
 const id=buttons[1].dataset.clip;
 for(const button of buttons)button.onclick=()=>{
   const clip=button.dataset.clip,respawn=clip==='in-revive',attack=clip===id;
   for(const b of buttons)b.setAttribute('aria-pressed',String(b===button));
   const rate=movie.playbackRate;
   movie.src=media(clip,'mp4');movie.defaultPlaybackRate=rate;movie.playbackRate=rate;
   const picture=root.querySelector('[data-ref]');
   picture.src=media(clip,'webp');picture.alt=button.textContent;
   root.querySelector('[data-caption]').textContent=button.textContent+' · Higgsfield';
   root.querySelector('.reactionNote').textContent=respawn?
     'При 0 HP машина взрывается и исчезает. Через секунду она возвращается со 100 HP. Две секунды мигания дают защиту от урона. В этот момент атаковать нельзя.':
     attack?specs[id][2]:reactions[id][2];
   movie.play().catch(()=>{});
 };
 const slow=root.querySelector('[data-slow]'),sound=root.querySelector('[data-hear]');
 slow.onclick=()=>{
   movie.playbackRate=movie.playbackRate===1?.4:1;
   slow.setAttribute('aria-pressed',String(movie.playbackRate<1));
   slow.textContent=movie.playbackRate===1?'Замедлить':'Скорость ×1';
   movie.play().catch(()=>{});
 };
 movie.onvolumechange=()=>{sound.textContent=movie.muted?'Включить звук':'Выключить звук';sound.setAttribute('aria-pressed',String(!movie.muted))};
 sound.onclick=()=>{movie.muted=!movie.muted;if(!movie.muted)movie.currentTime=0;movie.play().catch(()=>{})};
}
