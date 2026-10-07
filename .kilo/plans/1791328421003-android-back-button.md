# دعم زر الرجوع في الهاتف (Android Hardware Back / Back Gesture)

## نتائج فحص المشروع (المطلوبة قبل التنفيذ)

- **Framework**: React 19 + **React Router v7.15** (Framework mode، routing ملفّي في `app/routes/`)، PWA مع Service Worker، Tailwind CSS v4.
- **نظام Navigation**: 5 مسارات فقط — `/` (home.tsx)، `/melodies`، `/preparatory`، `/help`، `/about`. الـ root layout في `app/root.tsx` يعرض `<Outlet />`. التنقل عبر `<Link>` / `useNavigate`. **لا توجد أزرار رجوع داخلية** (لا `navigate(-1)` ولا `goBack`) ولا أي معالجة سابقة لـ `popstate`/`useBlocker`/`beforeunload` في أي ملف.
- **لا توجد loaders/actions** في أي مسار → التعديلات على الـ history لن تُعيد تشغيل أي loader.
- **الملف المسؤول عن Navigation**: `app/root.tsx` (الـ Layout والـ App الجذري).
- **أفضل مكان للمنطق**: `useBlocker` من `react-router` (تصدير مستقر في v7.15 — تم التحقق من المصدر) + مدير وحدوي (module-level) واحد.

## الآلية المختارة (الطريقة الصحيحة لـ Framework المستخدم)

### أ) الرجوع خطوة واحدة (المطلوب 1 و 3)
هذا هو السلوك الأصلي لـ React Router مع `popstate` — لا حاجة لبناء أي شيء. الشرط الوحيد: **عدم** اعتراض الـ POP ما لم يكن هناك عنصر مفتوح أو كنا في حالة الخروج من Home. أي ضغطة Back بلا عناصر مفتوحة تمر للـ Router مباشرة → ترجع خطوة واحدة بالضبط (`delta = -1`).

### ب) العناصر المفتوحة أولاً (المطلوب 4)
`useBlocker` يعترض ضغطة الرجوع أصلياً: عند حظر POP، يقوم الـ Router نفسه بـ `history.go(delta * -1)` لعكس تغيير السجل (تحققت من كود react-router المُثبّت `chunk-AM3XM4LS.js` سطر 1573-1598)، ثم يضبط `blocker.state = "blocked"`. لا حاجة لأي تلاعب يدوي بالـ history للمودالات.

**ملاحظة حرجة**: الـ Router لا يدعم إلا **Blocker واحد فقط** في الوقت نفسه (`shouldBlockNavigation` يستخدم آخر دالة مسجلة فقط). لذلك لن نستخدم `useBlocker` في كل صفحة، بل **Blocker واحد في `root.tsx`** يستشير **مكدس وحدوي (module-level stack)** لمعالجات إغلاق العناصر المفتوحة (LIFO: لوحة الإعدادات تُغلق قبل المودال، والمودال قبل القائمة الجانبية).

### ج) تأكيد الخروج في Home/Root (المطلوب 2)
في أول إدخال بالسجل (`idx = 0`)، ضغطة الرجوع **لا تُطلق أي حدث JS** (المتصفح/PWA يُغلق مباشرة) — لا يمكن اعتراضها أصلاً. الحل الوحيد المتاح على الويب: عند التحميل في `/` نُضيف عبر `history.pushState` **إدخالاً إضافياً بنفس الـ URL** مميزاً بعلامة `usr.__esmoRootBackIntercept = true` (بصيغة حالة الـ Router نفسها `{ usr, key, idx }` — تم التحقق منها من مصدر الحزمة). بهذا تصبح ضغطة الرجوع حدث `POP` قابلاً للاعتراض:
- الـ Blocker يعمل فقط عندما **الإدخال الحالي في المتصفح هو الإدخال المميز** (يُقرأ من `window.history.state`) **وكانت الضغطة رجوعاً للخلف لا للأمام** (مقارنة `idx` الهدف مع `idx` الحالي المسجّل في المتتبع).
- عند الحظر: الـ Router يعكس التغيير تلقائياً → نعرض نافذة تأكيد الخروج.
- **إلغاء** → `blocker.reset()` (البقاء في Home — والإدخال المميز لا يزال حاليّاً فتظهر النافذة مجدداً عند ضغطة Back تالية، كما طُلب).
- **خروج** → `blocker.reset()` فقط (لا توجد واجهة برمجية لإغلاق PWA — انظر التحذيرات).
- عند التنقل من Home لأي صفحة (Link push) أو العودة إليها، يُعاد المزامنة وتُعاد إضافة الإدخال المميز إن لزم (تأثير `useLocation` في الـ root).

## الملفات المُعدَّلة (أقل عدد ممكن)

### 1. ملف جديد: `app/utils/backButton.ts` (مدير وحدوي)
- `overlayStack: Array<() => void>` — مكدس LIFO لمعالجات إغلاق العناصر المفتوحة.
- متتبع حالة السجل: `currentIdx` و `currentIsRootIntercept` (يُزامَن من `window.history.state`).
- `syncHistoryTracker()` — قراءة `window.history.state` ({ idx, usr }).
- `pushRootBackIntercept()` — `history.pushState({ usr: { __esmoRootBackIntercept: true }, key: <الحالي>, idx: <الحالي+1> }, "", window.location.href)` ثم مزامنة المتتبع. **خاضع لشرط SSR** (`typeof window !== "undefined"`).
- `registerOverlayHandler(handler)` — يُضيف للمكدس ويعيد دالة إزالة (تُستخدم في cleanup).
- `popOverlayHandler()` / `getOverlayStackSize()` / `isRootBackInterceptActive()` / `isBackPress()` (هدف الضغطة `idx` < `currentIdx`).
- **لا يحتوي على أي popstate listener** — المتتبع يُزامَن عبر تأثير `useLocation` في الـ root (تم التحقق: الـ Router يعكس POP المحظور دون تغيير الـ location، فلا حاجة لاستماع إضافي، وبذلك لا يوجد خطر تسريب أو تسجيل مكرر).

### 2. ملف جديد: `app/hooks/useBackHandler.ts`
```tsx
// hook: يسجّل معالج إغلاق عنصر مفتوح طوال فترة فتحه
export function useBackHandler(active: boolean, onBack: () => void)
```
- يستخدم `useRef` لمعالج `onBack` (استقرار الهوية) و`useEffect` بـ `registerOverlayHandler` مع cleanup تلقائي عند إغلاق العنصر أو unmount (المطلوب 5).

### 3. تعديل: `app/root.tsx` (المكوّن `App` فقط — باقي الملف كما هو)
- استيراد `useBlocker` من `react-router`، و`useLocation`، ومدير backButton، ومكوّن التأكيد.
- تأثير `useLocation`: مزامنة المتتبع + عند `pathname === "/"` والإدخال الحالي غير مميز → `pushRootBackIntercept()`.
- `const blocker = useBlocker(useCallback(({ historyAction }) => historyAction === "POP" && (getOverlayStackSize() > 0 || (isRootBackInterceptActive() && isBackPress())), []))` — **POP فقط** (نقرات Links تعمل طبيعياً حتى مع فتح عناصر).
- تأثير على `blocker.state === "blocked"`:
  - لو المكدس غير فارغ → `popOverlayHandler()` وإغلاق العنصر الأعلى + `blocker.reset()`.
  - وإلا → `setShowExitDialog(true)` (يبقى محظوراً بانتظار اختيار المستخدم).
- **نافذة تأكيد الخروج** (عنصر ثابت فوق الشاشة، RTL):
  - العنوان: "الخروج من التطبيق"
  - الرسالة: "هل أنت متأكد أنك تريد الخروج من التطبيق؟"
  - زر "إلغاء" → `setShowExitDialog(false)` + `blocker.reset()`
  - زر "خروج" → `setShowExitDialog(false)` + `blocker.reset()` فقط — **لا توجد واجهة برمجية رسمية لإغلاق تطبيق PWA مثبت على الويب**، ولن نستخدم `window.close()` كتحايل غير فعّال (انظر التحذيرات)
  - `role="alertdialog"` + `aria-modal` + `autoFocus` على "إلغاء".

### 4. تعديل: `app/components/Header.tsx`
- `useBackHandler(isMenuOpen, closeMenu)` — ضغطة Back تُغلق القائمة الجانبية أولاً بدل الانتقال.

### 5. تعديل: `app/routes/melodies.tsx`
- `useBackHandler(!!fullscreenLyrics, closeLyricsModal)` — نفس منطق زر ✕ (إعادة `fullscreenLyrics` و`showVideoInModal` و`isMinimized` و`isVideoPlaying` و`showControlsPanel` لقيمها + مسح مفاتيح sessionStorage).
- `useBackHandler(showControlsPanel, () => setShowControlsPanel(false))` — لوحة الإعدادات تُغلق قبل المودال (LIFO).

### 6. تعديل: `app/routes/preparatory.tsx`
- نفس التعديلين أعلاه.

## لا شيء يتغير (المطلوب 6)
المسارات، أسماء الصفحات، Navigation Stack الحقيقي، تدفق التنقل، State Management، الوظائف الحالية — كلها كما هي. الإدخال المُميز في Home **بنفس الـ URL** (لا navigation ظاهر، لا إعادة تحميل، لا إعادة تشغيل loaders — لا توجد أصلاً).

## تغطية حالات الاختبار (المطلوب 8)
| الحالة | المسار | النتيجة |
|---|---|---|
| 1 | Home → Back | ظهور نافذة تأكيد الخروج (الإدخال المميز يحوّل الضغطة إلى POP قابل للاعتراض) |
| 2 | Home → A → Back | عودة لـ Home بدون نافذة (الإدخال الحالي غير مميز → الـ Blocker معطّل → POP طبيعي) |
| 3 | Home → A → B → Back | عودة لـ A فقط (POP أصلي بخطوة واحدة) |
| 4 | Home → A → B → C → Back | عودة لـ B فقط (delta = -1 دائماً) |
| 5 | Home → Back → إلغاء | بقاء في Home؛ ضغطة Back لاحقة تُظهر النافذة مجدداً (الإدخال المميز ما زال حالياً بعد reset) |
| 6 | Home → Back → خروج | تُغلق نافذة التأكيد ويبقى المستخدم في Home — منصة الويب/PWA لا توفر API لإغلاق التطبيق برمجياً (حدّ منصّة موثّق، وليس خطأً في Back Handler) |
| 7 | عنصر مفتوح (Modal/Drawer/Panel) | Back يُغلق العنصر الأعلى أولاً ولا ينتقل؛ الضغطة التالية تُغلق التالي (LIFO)؛ وبعد إغلاق الكل تعمل الرجوع العادية خطوة بخطوة |

## التحذيرات والملاحظات (المطلوب 9)
1. **لا توجد واجهة برمجية لإغلاق PWA مثبت**: منصة الويب لا توفر أي API رسمي لإغلاق التطبيق برمجياً — `window.close()` لا تعمل إلا للنوافذ المفتوحة عبر سكربت، ولن تُستخدم كتحايل غير فعّال. لذلك زر "خروج" يُغلق نافذة التأكيد ويُبقي المستخدم في Home، ويُغلق التطبيق فعلياً عبر زر الرجوع/قائمة التطبيقات الأخيرة في النظام. **هذا حدّ منصّة ولا يُعد خطأً في تنفيذ Back Handler** — سلوك الـ Back نفسه صحيح (Back من Home → تأكيد، Back من أي شاشة أخرى → رجوع خطوة واحدة).
2. إدخال الـ Home المُميز يضيف إدخالاً واحداً بنفس URL أثناء التواجد في Home؛ زر التقدم (Forward) من ذلك الإدخال **يعمل بشكل صحيح** (المطلوب يميز بين الرجوع والتقدم عبر مقارنة `idx`).
3. التنقل بـ Link من Home إلى "/" (نفس الصفحة) يُضيف إدخالاً عادياً ثم يُعاد المزامنة ويُضاف المميز — سلوك طبيعي بلا أثر ظاهر.
4. الـ `useBlocker` الوحيد مسجّل في الـ root ويُحذف تلقائياً عند unmount عبر `router.deleteBlocker` (المطلوب 5)، ولا يوجد أي listener إضافي لـ popstate (صفر خطر تسريب أو تنفيذ مزدوج).

## ملفات التنفيذ
- جديد: `app/utils/backButton.ts`، `app/hooks/useBackHandler.ts`
- تعديل: `app/root.tsx`، `app/components/Header.tsx`، `app/routes/melodies.tsx`، `app/routes/preparatory.tsx`
- تحقق بعد التنفيذ: `npm run typecheck` + `npm test` + `npm run build`

## حالة الإنجاز ✅ (مُنفَّذ ومُتحقق)

- **التحقق من مصدر react-router 7.15 المثبت** (`node_modules/react-router/dist/development/chunk-5KNZJZUH.mjs`):
  - `getUrlBasedHistory` (سطر 273): `push` يحسب `index = getIndex() + 1` من `window.history.state.idx` العام → صيغة `pushState` الخام `{ usr, key, idx }` متوافقة تماماً مع سجل الراوتر.
  - `handlePop` (سطر 287): يحسب `delta = nextIndex - index` من `state.idx` → `isBackPress()` (هدف الضغطة < الحالي) صحيح، وضغطات التقدم (delta > 0) لا تُحظر.
  - مستمع الـ Router (سطر 1557-1598): عند حظر POP يستدعي `init.history.go(delta * -1)` لعكس السجل ثم يضبط `blocker.state = "blocked"`؛ `reset()` تُعيد IDLE_BLOCKER؛ و`unblockBlockerHistoryUpdate` يستهلك popstate العكس دون إعادة حظر (لا حلقة لا نهائية).
  - `IDLE_BLOCKER.reset === undefined` → معالجا أزرار نافذة التأكيد يضيّقان النوع بـ `if (blocker.state === "blocked")` قبل `reset()` (مطلوب لـ typecheck وأمان وقت التشغيل).
- **النتائج**: `npm run typecheck` ✅ — `npm test` 5/5 ✅ (4 ملفات) — `npm run build` ✅ (شريحة `backButton-CKZBwd6p.js` 0.74 kB ضمن المخرجات).
- **حالات الاختبار السبع**: تم تتبعها يدوياً ضد آلية السجل الفعلية (انظر جدول التغطية أعلاه) — كلها تتحقق.
- **إجمالي الملفات**: 2 جديد + 4 معدّلة. لا تغيير في المسارات/الـ loaders/الحالة/قاعدة البيانات.
