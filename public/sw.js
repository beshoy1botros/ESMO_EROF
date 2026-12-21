/**
 * ESMO_EROF Service Worker — Offline-First Edition
 *
 * التطبيق بقى صوتي: مفيش فيديو، فمفيش معالجة range ولا كاش فيديو.
 *
 * ✅ اللي بيدعمه الـ worker:
 * ─────────────────────────────────────────────────────────────────────────────
 * 1. كاشات البناء (static/fonts) اسمها بيتغيّر مع كل إصدار، وبتتمسح عند التحديث
 *    عشان الزائر اللي عنده نسخة قديمة يوصله الجديد.
 * 2. كاش الصور الدائم (صور الهزات) — بيفضل عبر الإصدارات.
 * 3. تحميل مسبق للصور عبر Min-Heap بأولويات.
 * 4. الصفحات: الشبكة أولاً مع Fallback للكاش (عشان العمل أوفلاين).
 * 5. تنظيف LRU لكاش الصور عشان مايكبرش بلا حدود.
 *
 * ملاحظة: ملفات الصوت بتتقدّم من الشبكة مباشرة (المتصفح بيتعامل مع الـ range
 * بنفسه)، والـ worker مابيعترضهاش.
 */

// ─── الإصدار النهائي والمستقر ──────────────────────────────────────────────────
// ✅ BUILD_VERSION بيتحط وقت البناء (scripts/stamp-sw.mjs) بـ commit hash.
// كل نشر بياخد اسم كاش جديد، فالـ activate يقدر يميّز كاشات النسخة القديمة ويمسحها.
const BUILD_VERSION = "__SW_BUILD_VERSION__";

const CACHE_VERSION = `esmo-erof-stable-${BUILD_VERSION}`;

// كاش المحتوى — بيفضل عبر الإصدارات (صور الهزات اللي اتحمّلت)
const IMAGE_CACHE = "esmo-erof-permanent-images";

// كاش التسجيلات الصوتية — بيفضل عبر الإصدارات كمان: التسجيل اللي المستخدم
// سمعه مرة يفضل متاح بدون نت حتى بعد ما ينزل تحديث للبرنامج.
const AUDIO_CACHE = "esmo-erof-permanent-audio";

// كاشات البناء — اسمها بيتغيّر مع كل إصدار وبتتمسح عند التحديث
const STATIC_CACHE = `esmo-erof-static-${BUILD_VERSION}`;
const FONT_CACHE = `esmo-erof-fonts-${BUILD_VERSION}`;

const VALID_CACHES = [STATIC_CACHE, FONT_CACHE, IMAGE_CACHE, AUDIO_CACHE];

// كل الكاشات اللي بتخص التطبيق — التنطيف ميمسحش كاشات تانية على نفس الدومين
const CACHE_PREFIX = "esmo-erof-";

// ─── حدود التخزين (بالبايت) ──────────────────────────────────────────────────
const MAX_IMAGE_CACHE_SIZE = 100 * 1024 ** 2; // 100 MB
const MAX_STATIC_CACHE_SIZE = 50 * 1024 ** 2; // 50 MB
const MAX_FONT_CACHE_SIZE = 10 * 1024 ** 2; // 10 MB

// ─── الصفحات والأصول للتخزين المسبق ─────────────────────────────────────────
const PAGES_TO_PRECACHE = [
  "/",
  "/melodies",
  "/about",
  "/preparatory",
  "/help",
  "/index.html",
  "/melodies/index.html",
  "/about/index.html",
  "/preparatory/index.html",
  "/help/index.html",
];
const CRITICAL_ASSETS = ["/", "/index.html"];
const GOOGLE_FONTS = [
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+Coptic&family=Noto+Sans+Arabic:wght@400;700&display=swap",
];

// ─── BroadcastChannel ────────────────────────────────────────────────────────
const broadcast =
  "BroadcastChannel" in self
    ? new BroadcastChannel("sw-updates")
    : { postMessage() {} };

// ─── IndexedDB للـ LRU ────────────────────────────────────────────────────────
const IDB_NAME = "sw-lru-store";
const IDB_VERSION = 1;
const IDB_STORE = "lru";
let _idb = null;

async function getIDB() {
  if (_idb) return _idb;
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        const store = db.createObjectStore(IDB_STORE, { keyPath: "key" });
        store.createIndex("ts", "ts", { unique: false });
      }
    };
    req.onsuccess = (e) => {
      _idb = e.target.result;
      resolve(_idb);
    };
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(cacheName, url) {
  try {
    const db = await getIDB();
    const key = `${cacheName}:${url}`;
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put({ key, cacheName, url, ts: Date.now() });
  } catch {
    /* تجاهل */
  }
}

async function idbGetLRU(cacheName, count) {
  try {
    const db = await getIDB();
    const tx = db.transaction(IDB_STORE, "readonly");
    const index = tx.objectStore(IDB_STORE).index("ts");
    const items = [];
    return new Promise((resolve) => {
      const req = index.openCursor();
      req.onsuccess = (e) => {
        const cursor = e.target.result;
        if (!cursor) {
          resolve(items);
          return;
        }
        if (cursor.value.cacheName === cacheName) items.push(cursor.value);
        if (items.length < count) cursor.continue();
        else resolve(items);
      };
      req.onerror = () => resolve(items);
    });
  } catch {
    return [];
  }
}

async function idbDelete(cacheName, url) {
  try {
    const db = await getIDB();
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).delete(`${cacheName}:${url}`);
  } catch {
    /* تجاهل */
  }
}

// ─── Min-Heap Priority Queue ──────────────────────────────────────────────────
class MinHeap {
  constructor() {
    this._data = [];
  }
  push(item) {
    this._data.push(item);
    this._bubbleUp(this._data.length - 1);
  }
  pop() {
    if (!this._data.length) return null;
    const top = this._data[0];
    const last = this._data.pop();
    if (this._data.length) {
      this._data[0] = last;
      this._sinkDown(0);
    }
    return top;
  }
  peek() {
    return this._data[0] ?? null;
  }
  get size() {
    return this._data.length;
  }
  _bubbleUp(i) {
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this._data[p].priority <= this._data[i].priority) break;
      [this._data[p], this._data[i]] = [this._data[i], this._data[p]];
      i = p;
    }
  }
  _sinkDown(i) {
    const n = this._data.length;
    while (true) {
      let min = i,
        l = 2 * i + 1,
        r = 2 * i + 2;
      if (l < n && this._data[l].priority < this._data[min].priority) min = l;
      if (r < n && this._data[r].priority < this._data[min].priority) min = r;
      if (min === i) break;
      [this._data[min], this._data[i]] = [this._data[i], this._data[min]];
      i = min;
    }
  }
}

const prewarmHeap = new MinHeap();
const prewarmInSet = new Set();
let prewarmActive = false;

// ─── فحص جودة الشبكة ─────────────────────────────────────────────────────────
function isSlowNetwork() {
  const conn = self.navigator?.connection;
  if (!conn) return false;
  return (
    ["slow-2g", "2g"].includes(conn.effectiveType) || conn.saveData === true
  );
}

// ─── تثبيت Service Worker ────────────────────────────────────────────────────
self.addEventListener("install", (event) => {
  console.log(`[SW] تثبيت ${CACHE_VERSION}`);

  // ✅ skipWaiting الأول قبل أي await: لو اتأخر لآخر install، المتصفح ممكن
  //    يكون خلص التثبيت وحجز الـ worker في حالة waiting قبل ما العلم يوصل،
  //    فالنسخة الجديدة تفضل مستنية وما ينفعش التحديث.
  self.skipWaiting();

  event.waitUntil(
    (async () => {
      // 1. تخزين الأصول الحرجة
      const staticCache = await caches.open(STATIC_CACHE);
      await staticCache.addAll(CRITICAL_ASSETS).catch(() => {});

      // 3. تخزين الخطوط والصفحات بالتوازي
      const [fontCache] = await Promise.all([
        caches.open(FONT_CACHE),
        Promise.allSettled(
          PAGES_TO_PRECACHE.map((p) => staticCache.add(p).catch(() => {})),
        ),
      ]);

      await Promise.allSettled(
        GOOGLE_FONTS.map((url) =>
          fetch(url)
            .then((r) => fontCache.put(url, r))
            .catch(() => {}),
        ),
      );

      console.log("[SW] اكتمل التثبيت");
    })(),
  );
});

// ─── تفعيل Service Worker ───────────────────────────────────────────────────
self.addEventListener("activate", (event) => {
  console.log(`[SW] تفعيل النسخة الجديدة: ${CACHE_VERSION}`);
  event.waitUntil(
    (async () => {
      const allCaches = await caches.keys();

      await Promise.all(
        allCaches.map(async (name) => {
          // الكاشات الحالية — تفضل زي ما هي
          if (VALID_CACHES.includes(name)) return null;

          // مش كاش بتاعنا — منلمسوش
          if (!name.startsWith(CACHE_PREFIX)) return null;

          // كاش الفيديو القديم: التطبيق مابقاش فيه فيديو، فبنحرّره
          // (كان ممكن يكون واخد جيجابايتات من مساحة المستخدم)
          if (isLegacyVideoCache(name)) {
            console.log("[SW] حذف كاش الفيديو القديم:", name);
            return caches.delete(name);
          }

          // ✅ كاش الصور القديم: ننقل محتواه للكاش الدائم
          //    عشان المستخدم ميفقدش صور الهزات اللي حمّلها offline
          if (isContentCache(name)) return migrateContentCache(name);

          // ✅ أي كاش تاني (static/fonts) خاص بنسخة قديمة → يتحذف.
          //    ده اللي كان بيمنع النسخة الجديدة إنها تظهر: كان بيتعمل دمج
          //    لكاش الـ static القديم جوه الجديد، فالصفحات القديمة تفضل.
          console.log("[SW] حذف كاش نسخة قديمة:", name);
          return caches.delete(name);
        }),
      );

      await self.clients.claim();
      broadcast.postMessage({ type: "SW_ACTIVATED", version: CACHE_VERSION });
      console.log("[SW] تمت السيطرة على التطبيق بالنسخة الجديدة");
    })(),
  );
});

/** كاش صور قديم (لا كاش بناء) */
function isContentCache(name) {
  return /-images?(-|$)/.test(name);
}

/** كاش فيديو من نسخة قديمة — بقى ماله لازمة */
function isLegacyVideoCache(name) {
  return /-videos?(-|$)/.test(name);
}

/**
 * نقل الصور من كاش قديم إلى الكاش الدائم الحالي
 */
async function migrateContentCache(oldCacheName) {
  const targetCacheName = IMAGE_CACHE;

  const oldCache = await caches.open(oldCacheName);
  const targetCache = await caches.open(targetCacheName);
  const keys = await oldCache.keys();

  await Promise.all(
    keys.map(async (request) => {
      if (await targetCache.match(request)) return;
      const response = await oldCache.match(request);
      if (response) await targetCache.put(request, response);
    }),
  );

  console.log(`[SW] تم نقل محتويات ${oldCacheName} إلى ${targetCacheName}`);
  return caches.delete(oldCacheName);
}

// ─── اعتراض الطلبات ──────────────────────────────────────────────────────────
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (!url.protocol.startsWith("http")) return;
  if (url.pathname.includes("manifest.json")) return;
  if (url.hostname.includes("api.countapi.xyz")) return;
  if (request.method !== "GET") return;

  if (
    url.hostname.includes("fonts.googleapis.com") ||
    url.hostname.includes("fonts.gstatic.com")
  ) {
    event.respondWith(handleFontRequest(request));
    return;
  }
  if (isAudioRequest(request)) {
    event.respondWith(handleAudioRequest(request));
    return;
  }
  if (isImageRequest(request)) {
    event.respondWith(handleImageRequest(request));
    return;
  }
  if (isStaticAsset(request)) {
    event.respondWith(handleStaticRequest(request));
    return;
  }
  if (isPageRequest(request)) {
    event.respondWith(handlePageRequest(request));
    return;
  }

  event.respondWith(
    fetch(request).catch(() => new Response(null, { status: 503 })),
  );
});

// ─── الملفات الثابتة — Stale-While-Revalidate ────────────────────────────────
async function handleStaticRequest(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  idbPut(STATIC_CACHE, request.url);

  if (cached) {
    fetch(request)
      .then((r) => r.ok && cache.put(request, r.clone()))
      .catch(() => {});
    return cached;
  }

  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    return new Response(null, { status: 503 });
  }
}

// ─── الصور — Cache-First + SWR ───────────────────────────────────────────────
async function handleImageRequest(request) {
  const cache = await caches.open(IMAGE_CACHE);
  const cached = await cache.match(request);
  idbPut(IMAGE_CACHE, request.url);

  if (cached) {
    fetch(request)
      .then((r) => r.ok && cache.put(request, r.clone()))
      .catch(() => {});
    return cached;
  }

  try {
    const response = await fetch(request);
    if (response.ok) {
      const withinLimit = await isWithinQuota(MAX_IMAGE_CACHE_SIZE);
      if (withinLimit) cache.put(request, response.clone());
    }
    return response;
  } catch {
    return new Response(
      Uint8Array.from(
        atob("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"),
        (c) => c.charCodeAt(0),
      ),
      { headers: { "Content-Type": "image/gif" } },
    );
  }
}

/**
 * جلب صورة وتخزينها — بيستخدمه التحميل المسبق
 */
async function fetchAndCacheImage(url, cache, cleanReq) {
  try {
    const response = await fetch(
      new Request(url, { mode: "cors", credentials: "omit" }),
    );
    if (!response.ok) return;
    if (!(await isWithinQuota(MAX_IMAGE_CACHE_SIZE))) return;
    await cache.put(cleanReq, response);
    await idbPut(IMAGE_CACHE, url);
  } catch {
    /* تجاهل */
  }
}

// ─── الخطوط — Cache-First دائم ───────────────────────────────────────────────
async function handleFontRequest(request) {
  const cache = await caches.open(FONT_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    return new Response(null, { status: 503 });
  }
}

// ─── التسجيلات الصوتية — تتخزن أول تشغيل وتشتغل من الكاش بعد كده ───────────────

/**
 * مفتاح الكاش: نفس الرابط بدون هيدر Range.
 * المتصفح بيطلب الصوت بـ Range، ولو خزّناه بالطلب الأصلي مش هيتطابق
 * مع أي طلب تاني، فبنستخدم مفتاح ثابت.
 */
function audioCacheKey(url) {
  return new Request(url, { mode: "cors", credentials: "omit" });
}

async function handleAudioRequest(request) {
  const cache = await caches.open(AUDIO_CACHE);
  const key = audioCacheKey(request.url);
  const cached = await cache.match(key, { ignoreVary: true });

  if (cached) {
    idbPut(AUDIO_CACHE, request.url);
    // لو فيه نت: نتأكد في الخلفية إن الملف ما اتغيّرش على السيرفر
    if (navigator.onLine) revalidateAudio(key, cached);
    return sliceCachedAudio(cached, request);
  }

  // مش متخزن: نمرر الطلب للشبكة زي ما هو (البث العادي)
  try {
    return await fetch(request);
  } catch {
    return new Response(null, { status: 503 });
  }
}

/**
 * الرد المتخزن كامل، والطلب ممكن يكون Range. بنقطعه بنفسنا ونرد 206
 * عشان Safari على الآيفون ما يقبلش 200 على طلب Range.
 */
async function sliceCachedAudio(cached, request) {
  const range = request.headers.get("range");
  if (!range) return cached;

  const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!match) return cached;

  let body;
  try {
    body = await cached.clone().arrayBuffer();
  } catch {
    // رد opaque مينفعش يتقرأ — بنرجّعه زي ما هو
    return cached;
  }

  const total = body.byteLength;
  const startRaw = match[1];
  const endRaw = match[2];
  let start = startRaw ? parseInt(startRaw, 10) : 0;
  let end = endRaw ? parseInt(endRaw, 10) : total - 1;

  // "bytes=-500" معناها آخر 500 بايت
  if (!startRaw && endRaw) {
    start = Math.max(total - parseInt(endRaw, 10), 0);
    end = total - 1;
  }

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 0 ||
    start >= total ||
    start > end
  ) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${total}` },
    });
  }

  end = Math.min(end, total - 1);
  const chunk = body.slice(start, end + 1);

  return new Response(chunk, {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Type": cached.headers.get("content-type") || "audio/mpeg",
      "Content-Length": String(chunk.byteLength),
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Accept-Ranges": "bytes",
    },
  });
}

const audioRevalidating = new Set();

/**
 * تحديث نسخة مخزنة لو الملف اتغيّر على السيرفر (طلب شرطي بالـ ETag).
 * النتيجة: اللي اتخزن بيتبدل بالجديد، والملف اللي ما اتغيّرش بيتساب زي ما هو.
 */
function revalidateAudio(key, cached) {
  const url = key.url;
  const etag = cached.headers.get("etag");
  if (!etag || audioRevalidating.has(url)) return;

  audioRevalidating.add(url);
  fetch(
    new Request(url, {
      mode: "cors",
      credentials: "omit",
      cache: "no-store",
      headers: { "If-None-Match": etag },
    }),
  )
    .then(async (response) => {
      if (!response.ok) return; // 304 أو خطأ: النسخة المخزنة سليمة
      const cache = await caches.open(AUDIO_CACHE);
      await cache.put(key, response);
    })
    .catch(() => {})
    .finally(() => audioRevalidating.delete(url));
}

const audioCaching = new Set();

/**
 * تحميل التسجيل كامل وتخزينه — بيتنادى أول ما المستخدم يشغّل اللحن.
 * مابيعطّلش التشغيل: التشغيل شغال من الشبكة في نفس الوقت.
 */
async function cacheAudio(url) {
  if (!url || audioCaching.has(url)) return;
  audioCaching.add(url);

  try {
    const cache = await caches.open(AUDIO_CACHE);
    const key = audioCacheKey(url);
    if (await cache.match(key, { ignoreVary: true })) return;

    const response = await fetch(
      new Request(url, { mode: "cors", credentials: "omit", cache: "no-store" }),
    );
    if (!response.ok) return;

    const size = Number(response.headers.get("content-length") || 0);
    if (size && !(await isWithinQuota(size))) {
      console.log("[SW] مفيش مساحة كافية لتخزين التسجيل:", url);
      return;
    }

    await cache.put(key, response);
    await idbPut(AUDIO_CACHE, url);
    console.log("[SW] اتخزن التسجيل للاستخدام بدون إنترنت:", url);
  } catch {
    // الكاش ما كمّلش — التشغيل نفسه مش متأثر
  } finally {
    audioCaching.delete(url);
  }
}

// ─── الصفحات — الشبكة أولاً مع Fallback للكاش (للعمل offline) ───────────────────────────
async function handlePageRequest(request) {
  const cache = await caches.open(STATIC_CACHE);

  // ✅ الشبكة أولاً: الـ HTML بيحدد أي build هيتحمّل، فمانقدموش من الكاش وإحنا أونلاين
  if (navigator.onLine && !isSlowNetwork()) {
    try {
      const response = await fetch(request);
      if (response.ok) {
        cache.put(request, response.clone()).catch(() => {});
        return response;
      }
      // رد مش ناجح → نكمل للكاش
    } catch {
      // الشبكة وقعت → نكمل للكاش
    }
  }

  const cached = await cache.match(request);
  if (cached) {
    // تحديث الكاش في الخلفية لو فيه إنترنت
    if (navigator.onLine) {
      fetch(request)
        .then((r) => r.ok && cache.put(request, r))
        .catch(() => {});
    }
    return cached;
  }

  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    return (await caches.match("/")) ?? new Response(null, { status: 503 });
  }
}

// ─── Min-Heap Prewarm ─────────────────────────────────────────────────────────
function enqueuePrewarm(url, priority = 5) {
  if (!url || prewarmInSet.has(url)) return;
  prewarmInSet.add(url);
  prewarmHeap.push({ url, priority });
}

async function processPrewarmQueue() {
  if (prewarmActive) return;
  prewarmActive = true;

  try {
    const imageCache = await caches.open(IMAGE_CACHE);
    const CONCURRENT = isSlowNetwork() ? 1 : 3;

    while (prewarmHeap.size > 0) {
      const batch = [];
      for (let i = 0; i < CONCURRENT && prewarmHeap.size > 0; i++) {
        batch.push(prewarmHeap.pop().url);
      }

      await Promise.allSettled(
        batch.map(async (rawUrl) => {
          try {
            const cache = imageCache;
            const cleanReq = new Request(rawUrl, {
              mode: "cors",
              credentials: "omit",
            });

            const exists = await cache.match(cleanReq);
            if (!exists) {
              await fetchAndCacheImage(rawUrl, cache, cleanReq);
            }
          } catch {
            /* تجاهل */
          } finally {
            prewarmInSet.delete(rawUrl);
          }
        }),
      );

      if (prewarmHeap.size > 0) await sleep(100);
    }
  } finally {
    prewarmActive = false;
    enforceLRULimit(IMAGE_CACHE, MAX_IMAGE_CACHE_SIZE).catch(() => {});
  }
}

// ─── معالجة رسائل التطبيق ────────────────────────────────────────────────────
self.addEventListener("message", (event) => {
  const { data, ports } = event;
  if (!data?.type) return;

  switch (data.type) {
    case "SKIP_WAITING":
      self.skipWaiting();
      break;

    case "CLEAR_CACHES":
      event.waitUntil(clearAllCaches());
      break;

    case "PREWARM_IMAGES": {
      const urls = toStringArray(data.urls);
      if (urls.length) {
        event.waitUntil(
          (async () => {
            urls.forEach((u) => enqueuePrewarm(u, 5));
            await processPrewarmQueue();
          })(),
        );
      }
      break;
    }

    case "PREWARM_IMAGES_PRIORITY": {
      const urls = toStringArray(data.urls);
      if (urls.length) {
        event.waitUntil(
          (async () => {
            urls.forEach((u) => enqueuePrewarm(u, 0));
            await processPrewarmQueue();
          })(),
        );
      }
      break;
    }

    case "EVICT_IMAGE": {
      const urlToEvict = data.url;
      event.waitUntil(
        (async () => {
          try {
            const cache = await caches.open(IMAGE_CACHE);
            const target = new URL(urlToEvict);
            const keys = await cache.keys();
            await Promise.all(
              keys.map(async (req) => {
                const rUrl = new URL(req.url);
                if (
                  rUrl.origin === target.origin &&
                  rUrl.pathname === target.pathname
                ) {
                  await cache.delete(req);
                  await idbDelete(IMAGE_CACHE, req.url);
                }
              }),
            );
          } catch {
            /* تجاهل */
          }
        })(),
      );
      break;
    }

    case "GET_CACHE_SIZE": {
      if (!ports[0]) break;
      Promise.all([
        getCacheSize(STATIC_CACHE),
        getCacheSize(IMAGE_CACHE),
        getCacheSize(FONT_CACHE),
      ]).then(([s, img, f]) => {
        ports[0].postMessage({
          type: "CACHE_SIZE",
          static: formatBytes(s),
          image: formatBytes(img),
          font: formatBytes(f),
          total: formatBytes(s + img + f),
          rawBytes: { static: s, image: img, font: f },
        });
      });
      break;
    }

    // ✅ طلب إعادة فحص حالة الـ persist
    case "CHECK_PERSIST": {
      event.waitUntil(
        (async () => {
          try {
            const persisted = await self.navigator.storage?.persisted();
            ports[0]?.postMessage({
              type: "PERSIST_STATUS",
              persisted: persisted ?? false,
            });
          } catch {
            ports[0]?.postMessage({ type: "PERSIST_STATUS", persisted: false });
          }
        })(),
      );
      break;
    }

    // ✅ تخزين تسجيل صوتي أول ما يتشغّل، عشان يشتغل بدون نت بعد كده
    case "CACHE_AUDIO": {
      const url = typeof data.url === "string" ? data.url : "";
      if (url) event.waitUntil(cacheAudio(url));
      break;
    }

    default:
      break;
  }
});

// ─── دوال مساعدة ──────────────────────────────────────────────────────────────

function isAudioRequest(req) {
  if (req.destination === "audio") return true;
  return /\.(mp3|m4a|aac|ogg)(\?|$)/i.test(req.url);
}
function isImageRequest(req) {
  return /\.(jpg|jpeg|png|webp|gif|svg|ico|avif)(\?|$)/i.test(req.url);
}
function isStaticAsset(req) {
  return (
    /\.(css|js|woff2?|ttf|eot)(\?|$)/i.test(req.url) ||
    req.url.includes("/assets/")
  );
}
function isPageRequest(req) {
  const url = new URL(req.url);
  return (
    req.headers.get("accept")?.includes("text/html") ||
    ["/", "/melodies", "/about", "/preparatory"].includes(url.pathname)
  );
}

function toStringArray(val) {
  return Array.isArray(val) ? val.filter((u) => typeof u === "string") : [];
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function isWithinQuota(needed) {
  try {
    const { quota, usage } = await self.navigator.storage.estimate();
    return quota - usage > needed * 0.1;
  } catch {
    return true;
  }
}

async function getCacheSize(cacheName) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    let total = 0;
    let unknownCount = 0;

    for (const key of keys) {
      const resp = await cache.match(key, { ignoreVary: true });
      if (!resp) continue;
      const cl = resp.headers.get("content-length");
      if (cl) {
        total += parseInt(cl, 10);
      } else if (unknownCount++ < 20) {
        try {
          const blob = await resp.clone().blob();
          total += blob.size;
        } catch {
          /* تجاهل */
        }
      }
    }
    return total;
  } catch {
    return 0;
  }
}

async function enforceLRULimit(cacheName, maxBytes) {
  try {
    let size = await getCacheSize(cacheName);
    if (size <= maxBytes) return;

    const cache = await caches.open(cacheName);
    const victims = await idbGetLRU(cacheName, 20);

    for (const item of victims) {
      if (size <= maxBytes * 0.9) break;
      const req = new Request(item.url);
      await cache.delete(req);
      await idbDelete(cacheName, item.url);
      size = await getCacheSize(cacheName);
    }

    if (size > maxBytes) {
      const keys = await cache.keys();
      for (const key of keys) {
        await cache.delete(key);
        await idbDelete(cacheName, key.url);
        size = await getCacheSize(cacheName);
        if (size <= maxBytes * 0.9) break;
      }
    }
  } catch {
    /* تجاهل */
  }
}

async function clearAllCaches() {
  const names = await caches.keys();
  await Promise.all(names.map((n) => caches.delete(n)));
  try {
    const db = await getIDB();
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).clear();
  } catch {
    /* تجاهل */
  }
  broadcast.postMessage({ type: "CACHES_CLEARED" });
  console.log("[SW] تم مسح جميع الكاشات");
}

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / 1024 ** i).toFixed(2)} ${units[i]}`;
}
