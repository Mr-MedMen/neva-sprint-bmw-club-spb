// An indivisible set of versioned assets. A live race keeps its current
// worker until the last window has closed.
const cacheName='neva-sprint-09-r1';
const files=['./','index.html','app.webmanifest','neva-192.png','neva-512.png',
 ...['pulse','comet','scatter','arc','ray','nova','frost','drain','echo'].flatMap(id=>['jpg','webp','mp4'].map(ext=>'cards/'+id+'.'+ext)),
 ...['pulse','comet','scatter','arc','ray','nova','frost','drain','echo','revive'].flatMap(id=>['webp','mp4'].map(ext=>'cards/in-'+id+'.'+ext)),
 'rock.mp3','oswald.ttf','manrope.ttf','style.css','garage.json','axis.json',
 'cloud.webp','grit.webp','facade.webp','liteyny.webp','nevsky.webp','fontanka.webp','garden.webp','gold.webp','river.webp','start.webp',
 ...['probes','cityArt','impacts','coating','clouds','passports','modules','effects','lights','arena','items','badges','gear','voice','main','bench','cars','course','cup','hermitage','lite','raster','render','road','pavement','weather','wake','sim','sound','three.core','three.module','tour','track'].map(name=>name+'.js')];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files.map(f=>new Request(f,{cache:'reload'})))));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key!==cacheName&&key.startsWith('neva-sprint-'))await caches.delete(key);
    await self.clients.claim();
  })());
});
const resources=new Set(files.map(f=>new URL(f,self.registration.scope).href));
self.addEventListener('fetch',event=>{
  const {request}=event;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==location.origin)return;
  url.search='';
  if(!resources.has(url.href))return;
  if((url.pathname.endsWith('/rock.mp3')||url.pathname.endsWith('.mp4'))&&request.headers.has('Range')){
    event.respondWith((async()=>{
      const match=/^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range'));
      if(!match||(!match[1]&&!match[2]))return fetch(request);
      const cached=await (await caches.open(cacheName)).match(url.href);
      if(!cached)return fetch(request);
      const data=await cached.arrayBuffer(),n=data.byteLength;
      const start=match[1]?Number(match[1]):Math.max(0,n-Number(match[2]));
      const end=match[1]&&match[2]?Math.min(n-1,Number(match[2])):n-1;
      if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+n}});
      return new Response(data.slice(start,end+1),{status:206,headers:{
        'Content-Range':'bytes '+start+'-'+end+'/'+n,'Accept-Ranges':'bytes',
        'Content-Length':String(end-start+1),'Content-Type':url.pathname.endsWith('.mp4')?'video/mp4':'audio/mpeg'
      }});
    })());return;
  }
  if(url.pathname.endsWith('/garage.json')){
    event.respondWith((async()=>{
      try{
        const live=await fetch(request,{cache:'no-store'});
        if(live.ok)return live;
      }catch{}
      const saved=await (await caches.open(cacheName)).match(url.href);
      return new Response(await saved.arrayBuffer(),{headers:{'Content-Type':'application/json','X-Neva-Cached':'yes'}});
    })());
    return;
  }
  event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(url.href))||fetch(request)));
});
