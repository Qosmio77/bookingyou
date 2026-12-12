'use strict';
// Only this app's static files are cacheable. Never intercept API, account or external traffic.
const version='stillboard-static-abc28b79ba2647';
const urls=[
  "index.html",
  "styles.css?v=20261213c",
  "themes.css?v=20261213c",
  "calendar.css?v=20261213a",
  "pace.css",
  "modules.css?v=20261213a",
  "hk-weather.js",
  "scenes.css?v=20261213a",
  "news.css?v=20261213b",
  "card-sizes.css?v=20261213d",
  "studio.css?v=72c9748a8f",
  "markets.css?v=8d7b29cbe1",
  "hk-live.css?v=4701c0ba65",
  "designer.css?v=bc04328ea0",
  "liquid.css?v=866c8adc33",
  "app.js?v=2dee0aa851",
  "calendar.js?v=e5ba7ba01a",
  "news.js?v=3148b70e7b",
  "lib/qrcode.js?v=18ae399f81",
  "lib/lunar.js?v=2b4bc19872",
  "lib/suncalc.js?v=bf012f22c3",
  "studio.js?v=0aee7e2d0a",
  "modules.js?v=964712c7da",
  "life.js?v=c0a81631c4",
  "gallery.js?v=2362a0ffa3",
  "markets.js?v=ee1e5f5ba4",
  "hk-live.js?v=eb46e1c336",
  "liquid.js?v=f2341522c6",
  "designer.js?v=e1e55872f7",
  "controls.js?v=33f62c9dcb",
  "assets/claude-color.svg",
  "assets/clear-day.svg",
  "assets/clear-night.svg",
  "assets/cloudy.svg",
  "assets/drizzle.svg",
  "assets/fog.svg",
  "assets/fuji-photo.jpg",
  "assets/fuji.svg",
  "assets/gemini-color.svg",
  "assets/golden-photo.jpg",
  "assets/harbour-photo.jpg",
  "assets/harbour.svg",
  "assets/icons.svg",
  "assets/manrope.woff2",
  "assets/mark.png",
  "assets/mark.svg",
  "assets/openai.svg",
  "assets/overcast.svg",
  "assets/partly-cloudy-day-drizzle.svg",
  "assets/partly-cloudy-day-rain.svg",
  "assets/partly-cloudy-day.svg",
  "assets/partly-cloudy-night-drizzle.svg",
  "assets/partly-cloudy-night-rain.svg",
  "assets/partly-cloudy-night.svg",
  "assets/rain.svg",
  "assets/sleet.svg",
  "assets/snow.svg",
  "assets/sunset-photo.jpg",
  "assets/sunset.svg",
  "assets/thunderstorms-rain.svg",
  "assets/twilight-photo.jpg",
  "assets/twilight.svg",
  "assets/weather-clouds.jpg",
  "assets/weather-fog.jpg",
  "assets/weather-night.jpg",
  "assets/weather-overcast.jpg",
  "assets/weather-rain.jpg",
  "assets/weather-snow.jpg",
  "assets/weather-storm.jpg",
  "assets/weather-sun.jpg",
  "holidays.json",
  "manifest.webmanifest"
];
const home=new URL('./',self.location.href);
const allowed=new Map(urls.map(u=>[new URL(u,home).pathname,u]));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version);
 await cache.addAll(urls.map(u=>new Request(new URL(u,home),{cache:'reload',credentials:'omit'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('stillboard-static-')&&key!==version)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==home.origin||req.headers.has('X-Dashboard-Key'))return;
 const path=u.pathname===home.pathname?'index.html':allowed.get(u.pathname);
 if(!path)return;
 event.respondWith((async()=>{
   const cache=await caches.open(version);
   const saved=await cache.match(new URL(path,home));
   // Network first on navigations and version changes, local first for immutable app assets.
   if(saved&&path!=='index.html'&&path!=='holidays.json'&&(!path.includes('?')||new URL(path,home).search===u.search))return saved;
   try{return await fetch(req);}catch{return saved||Response.error();}
 })());
});
