/* عامل الخدمة لموقع «معاً نقرأ» — شبكة أولًا للصفحات وتحديث ذكي للملفات */
const CACHE = 'qiraat-kids-v4';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/data.js',
  './js/audio-map.js',
  './js/app.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/favicon.svg',
  './fonts/fonts.css',
];

/* استخراج معرّفات ملفات الصوت من خريطة النصوص */
async function audioIds() {
  try {
    const res = await fetch('js/audio-map.js');
    const txt = await res.text();
    const set = new Set();
    const re = /'((?:n|k|w|s|p)[a-z0-9-]+)'\s*:\s*'((?:seq:)?[a-z0-9-]+)'/gi;
    let m;
    while ((m = re.exec(txt)) !== null) {
      set.add(m[1]);
      const target = m[2].replace('seq:', '');
      if (m[2].indexOf('seq:') === 0) set.add(target);
    }
    /* السلاسل */
    const re2 = /\[([^\]]*)\]/g;
    let m2;
    while ((m2 = re2.exec(txt)) !== null) {
      m2[1].split(',').forEach((x) => {
        const id = x.trim().replace(/'/g, '');
        if (/^[a-z0-9-]+$/i.test(id)) set.add(id);
      });
    }
    return [...set].filter((x) => x && x !== 'seq');
  } catch (e) { return []; }
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const c = await caches.open(CACHE);
      await c.addAll(CORE).catch(() => c.addAll(['./', './index.html']));
      const ids = await audioIds();
      await Promise.all(ids.map((id) => c.add('audio/' + id + '.mp3').catch(() => { })));
    })().then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  /* استثناء مسارات تسجيل الدخول وروابط OAuth من معالجة عامل الخدمة */
  const swPath = url.pathname || '/';
  if (/\/(?:login|signin|signup|register|auth|oauth|logout|session|api)\b/i.test(swPath)) return;

  /* الصفحات: الشبكة أولًا ثم الكاش */
  if (req.mode === 'navigate' || req.destination === 'document') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  /* الملفات: من الكاش فورًا مع تحديثها في الخلفية (stale-while-revalidate) */
  e.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
