# خطة: حذف تحذير التخزين + الحفاظ على الحالة عند الريفرش

## المطلوب
1. حذف جملة «⚠️ التخزين غير دائم — أضف التطبيق للشاشة الرئيسية لضمان بقاء الملفات».
2. الريفرش يرجع لنفس المكان والصفحة (مش بيفتح الصفحة من الأول):
   - اختيار المرحلة/المستوى يفضل محفوظ.
   - مودال كلمات اللحن لو كان مفتوح — يرجع يفتح على نفس اللحن ونفس موضع السكرول جواه.
   - موضع سكرول الصفحة يفضل محفوظ.

## التحليل (الملفات المسؤولة)
- التحذير: `app/components/OfflineManager.tsx:144-152` — بلوك «Persistence Warning» + الكود اللي بيغذيه بس (`isPersistent`, `isAppInstalled`, `checkPersist`, كشف التثبيت) — لازم يتشال معاه لأن `tsconfig` فيه `noUnusedLocals: true`.
- الحالة المفقودة عند الريفرش (كلها `useState` بتمسى):
  - `app/routes/melodies.tsx:105-110` — `stage`, `level`, `fullscreenLyrics`.
  - `app/routes/preparatory.tsx:273-275` — `selectedStage`, `fullscreenLyrics`, `viewMode`.
- الرابط/الصفحة نفسه بيفضل تلقائيًا (React Router)، و`<ScrollRestoration />` موجود أصلًا في `root.tsx:229`.
- البيانات: `StageKey` string enum في `app/data/melodiesData.ts:31`، `Video` فيه `id`، بيانات التمهيدي static (`preparatoryVideos`).

## الحل
`sessionStorage` — بيبقى بعد الريفرش في نفس التاب ويتمسح عند قفل التاب (منطقتي للريدفرش بس).

### 1. ملف جديد `app/utils/sessionState.ts`
- `loadSessionState<T>(key)` / `saveSessionState(key, value)` (null أو undefined → `removeItem`) / `clearSessionState(key)` — كلهم بـ `try/catch` (ال storage ممكن يكون ممنوع).
- هوك `useSessionState<T>(key, initialValue)`: `useState(initialValue)` + restore effect بعد الـ hydration (عشان مفيش SSR hydration mismatch) + persist effect بيتجاوز أول run.

### 2. `app/components/OfflineManager.tsx`
- حذف بلوك Persistence Warning (144-152).
- حذف الكود الميت: `isPersistent` + `checkPersist` effect، `isAppInstalled` + effect كشف التثبيت + `handleAppInstalled`، `APP_INSTALLED_KEY`، `getKnownInstalled`، `setKnownInstalled`، `isStandaloneDisplayMode`، interface `IOSNavigator`.
- تنظيف الـ `<style>`: إزالة `.persistence-warning` من الـ selector المشترك والبلوك الخاص بيها.
- الـ status banner (الاتصال/انقطاع) يفضل كما هو.

### 3. `app/routes/melodies.tsx`
- `stage` → `useSessionState<StageKey | "">("esmo-melodies-stage", "")` — `level` → `useSessionState<string>("esmo-melodies-level", "")`.
- `handleStageChange` و `handleLevelChange`: `clearSessionState("esmo-melodies-scroll")` — عشان الريفرش بس هو اللي بيرجّع السكرول، مش اختيار المستخدم الطازة.
- `fullscreenLyrics`: effect يحفظ `fullscreenLyrics ? fullscreenLyrics.id : null` تحت `"esmo-melodies-hymn"`؛ effect ثاني (ref guard) بيرجّع اللحن لما `videos` تتحمّل أول مرة عبر `videos.find(v => v.id === savedId)`.
- سكرول الصفحة: effect يحفظ `window.scrollY` (throttled 150ms) تحت `"esmo-melodies-scroll"`؛ effect بيرجّعه بـ `window.scrollTo(0, saved)` لما `stageData` تتحمّل أول مرة وبعدين `clearSessionState`.
- سكرول المودال الداخلي (`.hymn-scroll-area` ~سطر 785): إضافة `lyricsScrollRef`، الحفظ جوه الـ `onScroll` الحالي تحت key باسم اللحن `` `esmo-melodies-lyrics-scroll-${fullscreenLyrics.id}` ``، ورجوعه بـ effect على `[fullscreenLyrics]` لما المودال يفتح.

### 4. `app/routes/preparatory.tsx`
- `selectedStage` → `useSessionState<string>("esmo-preparatory-stage", "")` — `viewMode` → `useSessionState<ViewMode>("esmo-preparatory-view-mode", "videos")`.
- `handleStageSelect` وأزرار تبديل الـ view mode: `clearSessionState("esmo-preparatory-scroll")`.
- `fullscreenLyrics`: نفس نمط الحفظ/الرجوع — بس البيانات static (`preparatoryVideos[selectedStage]`) فالرجوع بيحصل في effect على `selectedStage` (mount).
- سكرول الصفحة: حفظ throttled + رجوع بـ `requestAnimationFrame` في effect على mount (البيانات static فالقائمة بتظهر أول render).
- سكرول المودال الداخلي (~سطر 914): نفس نمط melodies بالظبط.

## ما يتغيرش
- البيانات، الـ URLs، الـ Service Worker، الـ AudioPlayer، الهزات، أزرار اللغات/حجم الخط، التنقل بين الصفحات، عرض «طقس الألحان».

## التحقق
- `npm run typecheck` نظيف + `npm test` 5/5.
- يدوي: `/melodies` → اختر مرحلة ومستوى → سكرول لأسفل → ريفرش → نفس الاختيار ونفس المكان.
- افتح لحن → سكرول الكلمات → ريفرش → المودال بيفتح على نفس اللحن ونفس المكان جواه.
- اقفل المودال → ريفرش → بيفضل مقفول.
- `/preparatory` → اختر مرحلة وبدّل view mode → ريفرش → كله مترجع.
- تحذير «التخزين غير دائم» مش بيظهر خالص.

## المخاطر
- `sessionStorage` ممنوع (وضع الخصوصية) → الـ try/catch بيغطي والتطبيق شغال عادي.
- مع SSR الحالة بترجع بعد الـ hydration (ممكن لقطة قصيرة من الحالة الافتراضية) — ده عمدي عشان مفيش hydration mismatch.
- الريفرش داخل المودال بيرجّع سكرول الصفحة خلف المودال كمان — ده مطلوب (القائمة بتفضل في مكانها لما تقفل المودال).
