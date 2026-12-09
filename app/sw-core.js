/* MVYB Hoops service worker: offline shell + push alerts. Each app folder's sw.js loads this. */
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js','https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');
importScripts('../app/firebase-config.js');
try{if(self.FB_CONFIG&&self.FB_CONFIG.apiKey){firebase.initializeApp(self.FB_CONFIG);const m=firebase.messaging();
  m.onBackgroundMessage(p=>{if(p.notification)return;const d=p.data||{};if(!d.title)return;self.registration.showNotification(d.title,{body:d.body||'',icon:'icon-192.png',badge:'icon-192.png',data:{link:d.link||self.registration.scope},tag:d.tag||undefined})})}}catch(e){}
const CACHE='mvyb-hoops-v1';
// Each alert adds 1 to the home-screen icon number; opening the app resets it to the true count.
self.addEventListener('push',e=>e.waitUntil((async()=>{try{const c=await caches.open('mvyb-badge'),key=new URL('badge-n',self.registration.scope).href;
  const r=await c.match(key);const n=(r?+(await r.text())||0:0)+1;await c.put(key,new Response(String(n)));if(self.navigator.setAppBadge)await self.navigator.setAppBadge(n)}catch(x){}})()));
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{const ks=await caches.keys();await Promise.all(ks.filter(k=>k!==CACHE&&k!=='mvyb-badge').map(k=>caches.delete(k)));await self.clients.claim()})()));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  const mine=u.origin===location.origin,lib=/fonts\.(googleapis|gstatic)\.com|gstatic\.com\/firebasejs|cdnjs\.cloudflare\.com/.test(u.host+u.pathname);
  if(!mine&&!lib)return;
  e.respondWith((async()=>{const c=await caches.open(CACHE);
    if(lib){const hit=await c.match(r);if(hit)return hit;const res=await fetch(r);if(res.ok)c.put(r,res.clone());return res}
    try{const res=await fetch(r);if(res.ok)c.put(r,res.clone());return res}catch(err){const hit=await c.match(r);if(hit)return hit;throw err}})())});
self.addEventListener('notificationclick',e=>{e.notification.close();const link=(e.notification.data&&(e.notification.data.link||(e.notification.data.FCM_MSG&&e.notification.data.FCM_MSG.notification&&e.notification.data.FCM_MSG.notification.click_action)))||self.registration.scope;
  e.waitUntil((async()=>{const cs=await clients.matchAll({type:'window',includeUncontrolled:true});for(const c of cs){if(c.url.startsWith(self.registration.scope)){c.focus();return}}return clients.openWindow(link)})())});
