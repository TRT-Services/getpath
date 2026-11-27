/* Only explicitly public library content can enter these caches. Never cache APIs,
   authentication responses, opaque cross-origin responses, or personal notebooks. */
const SHELL='getpath-library-shell-v1';
const shellURL=url=>url.origin===self.location.origin&&(url.pathname==='/learn/'||url.pathname==='/learn/read/'||url.pathname==='/learn/search/'||url.pathname==='/learn/books.json'||url.pathname==='/learn/offline-assets.json'||/^\/dsa\/app\/[a-z0-9-]+\.(?:js|css)$/.test(url.pathname)||/^\/dsa\/assets\/[a-z0-9-]+\.(?:svg|woff2)$/.test(url.pathname));
self.addEventListener('install',event=>event.waitUntil((async()=>{const response=await fetch('/learn/offline-assets.json',{cache:'no-cache'});if(!response.ok)throw new Error('Missing offline assets');const assets=await response.json(),cache=await caches.open(SHELL);for(const path of assets){const url=new URL(path,self.location.origin);if(!shellURL(url))throw new Error('Unsafe offline asset');await cache.add(new Request(url,{credentials:'omit'}));}await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith('getpath-library-shell-')&&name!==SHELL)await caches.delete(name);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);if(request.method!=='GET'||url.origin!==self.location.origin)return;
 const shell=shellURL(url),chapter=url.pathname.startsWith('/learn/')&&url.pathname.endsWith('/')&&!url.pathname.includes('/api/');if(!shell&&!chapter)return;
 const key=new Request(url.origin+url.pathname,{credentials:'omit'});
 event.respondWith((async()=>{
  try{const response=await fetch(request);if(shell&&response.ok&&response.type!=='opaque'){const cache=await caches.open(SHELL);await cache.put(key,response.clone());}return response;}
  catch{if(shell){const cached=await (await caches.open(SHELL)).match(key);if(cached)return cached;}else{for(const name of await caches.keys())if(name.startsWith('getpath-book-v1-')){const cached=await (await caches.open(name)).match(key);if(cached)return cached;}}
   return new Response('<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>Book not downloaded · Getpath</title><body><main><h1>This chapter is not downloaded yet.</h1><p>Reconnect and use Offline in the reader to keep a book on this device.</p><a href="/learn/">Return to your library</a></main></body></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}});
  }
 })());
});
