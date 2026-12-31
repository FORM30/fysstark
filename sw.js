const VERSION = "efe7d080c3";
const ASSETS = ["./","./apple-touch-icon.png","./assets/index-DAloivTU.js","./assets/index-DwIdPnH0.css","./assets/kor-Ce_M2XKN.mp3","./assets/lottie_light--7ZoVZKI.js","./assets/vila-ImkHEyo0.mp3","./genvag-lista.png","./genvag-pass.png","./genvag-steg.png","./icon-192.png","./icon-512.png","./icon-rund-512.png","./icon-rund.svg","./icon.svg","./index.html","./manifest-logga-in.webmanifest","./manifest-platta.webmanifest","./manifest.webmanifest"];
// Till och med versionen den 29 december 2026 kl. 15 stod versionen direkt efter form30-. Se hurry nedan.
const CACHE = `form30-v2-${VERSION}`;
const isEarly = (name) => /^form30-[0-9a-f]{10}$/.test(name);

/**
 * Den som öppnar en delad länk ska se den nya versionen direkt. De första versionerna visar annars sig själva tills
 * fliken stängs, och då hamnar appens gamla namn och ikon på hemskärmen. Appen på hemskärmen har inget tillägg i adressen
 * och berörs inte.
 */
const sharedLinks = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
  .filter((c) => c.visibilityState === 'visible' && /[?&](installera|fysstark|inbjudan)\b/.test(c.url));
let hurried = false;
async function hurry() {
  if (!(await caches.keys()).some(isEarly) || !(await sharedLinks()).length) return;
  hurried = true;
  self.skipWaiting();
}

// En ny version hämtas i bakgrunden och väntar tills appen ber om den.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' })))).then(() => hurry().catch(() => {})));
});

self.addEventListener('message', (event) => {
  if (event.data === 'uppdatera') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('form30-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(async () => {
        // Misslyckas det visas den nya versionen nästa gång sidan laddas.
        if (hurried) for (const client of await sharedLinks()) client.navigate(client.url).catch(() => {});
      }),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Databasanrop och strömmad media går alltid direkt till nätet.
  if (request.method !== 'GET' || request.headers.has('range') || new URL(request.url).origin !== location.origin) return;
  // Genvägarna på ikonen har ett tillägg i adressen, men är samma sida.
  event.respondWith(
    caches.match(request, { ignoreSearch: request.mode === 'navigate' }).then((hit) => hit || fetch(request).catch(() => (request.mode === 'navigate' ? caches.match('./') : Response.error()))),
  );
});

self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data.json();
  } catch { /* Tom notis: visa standardtexten. */ }
  // En etta på ikonen tills passet är gjort, på iPhone. Appen tar bort den. Se src/utils/badge.ts.
  const badge = message.tag === 'paminnelse' ? self.navigator.setAppBadge?.(1)?.catch(() => {}) : undefined;
  event.waitUntil(Promise.all([badge, self.registration.showNotification(message.title || 'Fysstark', {
    body: message.body || '', tag: message.tag, lang: 'sv', icon: './icon-192.png',
  })]));
});

// En notis om ny feedback öppnar inkorgen. Se src/utils/notice.ts.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const inbox = event.notification.tag.startsWith('feedback') ? '#feedback' : '';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
    if (!windows[0]) return self.clients.openWindow('./' + inbox);
    if (inbox) windows[0].postMessage(inbox);
    return windows[0].focus();
  }));
});
