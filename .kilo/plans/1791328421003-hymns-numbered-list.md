# خطة: تحويل قائمة الألحان إلى قائمة رأسية مرقمة

## السياق والتحليل (نقطة 11 من الطلب)
- **الشاشة في الصورة الأولى** موجودة في ملفين بنفس النمط:
  - `app/routes/melodies.tsx:471-493` — «مكتبة الألحان»: بعد اختيار المرحلة + المستوى.
  - `app/routes/preparatory.tsx:554-574` — «المنهج التمهيدي»: فرع `viewMode === "videos"` بعد اختيار المرحلة.
- **المكوّن المسؤول عن كارد «عرض كلمات اللحن»**: كارد `div.bg-gray-900.rounded-3xl` داخل `filteredVideos.map` (melodies) و`preparatoryVideos[selectedStage].map` (preparatory) — فيه `h3` للاسم + زر كبير «عرض كلمات اللحن».
- **مصدر البيانات**: `filteredVideos` من `getVideos(stageData, level)` (melodies) و`preparatoryVideos[selectedStage]` من `app/utils/preparatoryData.ts` — الأسماء والبيانات تفضل كما هي (نقطة 4).
- **الـ Navigation**: `openLyrics(v)` (melodies) و`setFullscreenLyrics(video)` (preparatory) يفتحان مودال كلمات اللحن — نفس الوظيفة بالضبط (نقطة 5).
- **قرارات متفق عليها مع المستخدم**: التطبيق على الشاشتين معًا؛ أيقونة السماعات وشريحة «عربي وقبطي» عناصر ثابتة غير تفاعلية (مفيش زر صوت ولا اختيار لغات في القائمة دلوقتي — دول جوه المودال فقط، ومفيش روابط صوت لكل لحن في البيانات).

## التعديلات (نقطة 12: تعديل الموجود مش شاشة بديلة)

### 1. `app/styles/melodies.css` (مستورد من الاتنين — أنماط مشتركة)
أضف في آخر الملف:
- `.hymn-list`: `display:flex; flex-direction:column; gap:0.75rem;`
- `.hymn-list-item`: flex row (الصفحة RTL)، `width:100%`، خلفية أفتح قليلًا من الخلفية `rgba(15,23,42,0.75)`، حد خفيف `1px solid rgba(148,163,184,0.15)`، `border-radius:1rem`، `padding:0.875rem 1rem`، hover يوضح الخلفية/الحد، `active:scale(0.99)`.
- `.hymn-list-item__number`: دائرة `2.25rem`، خلفية داكنة جدًا `rgba(2,6,23,0.9)`، حد ذهبي `1px solid rgba(217,154,36,0.55)`، نص ذهبي `#d99a24`، bold.
- `.hymn-list-item__title`: أبيض `#f8fafc`، bold، `word-break:break-word`.
- `.hymn-list-item__lang`: أزرق `#60a5fa`، حجم صغير `0.75rem`.
- أيقونة السماعات: SVG داخلي صغير رمادي فاتح `#94a3b8` بجانب الشريحة.
- `.hymn-list-item__arrow`: شيفرون يشول لليسار ‹ رمادي `#64748b` في أقصى اليسار.
- `@media (min-width:640px)`: padding وخط أكبر شوية.

### 2. `app/routes/melodies.tsx` — استبدال الـ Videos Grid (471-493)
```tsx
<div className="hymn-list">
  {filteredVideos.map((v, index) => (
    <button
      key={v.id}
      type="button"
      onClick={() => openLyrics(v)}
      className="hymn-list-item"
      aria-label={`عرض كلمات اللحن: ${v.title}`}
    >
      <span className="hymn-list-item__number" aria-hidden="true">{index + 1}</span>
      <span className="hymn-list-item__body">
        <span className="hymn-list-item__title">{v.title}</span>
        <span className="hymn-list-item__meta">
          <span className="hymn-list-item__lang">عربي وقبطي</span>
          {/* أيقونة سماعات SVG */}
        </span>
      </span>
      <span className="hymn-list-item__arrow" aria-hidden="true">{/* شيفرون ‹ */}</span>
    </button>
  ))}
</div>
```
- الترقيم ديناميكي `index + 1` (نقطة 3) وبيتجدد تلقائيًا مع تغيير المرحلة/المستوى.
- الكارد كله `button` يفتح اللحن — نفس وظيفة الزر القديم (نقطة 5/6).

### 3. `app/routes/preparatory.tsx` — استبدال فرع الفيديوهات (555-574)
نفس الأنماط مع `preparatoryVideos[selectedStage]?.map((video, index) => ...)` و`onClick={() => setFullscreenLyrics(video)}`.

## ما يتغيرش (نقطة 13)
- اختيار المرحلة/المستوى/تبويبات المراحل/تبديل «فيديوهات الألحان ↔ طقس الألحان».
- عرض «طقس الألحان» (rites) في preparatory — فرع منفصل متعلقش بالتصميم ده.
- حالات التحميل/الخطأ/القائمة الفارغة.
- مودال كلمات اللحن بالكامل (الترس، شريط اللغات، حجم الخط، AudioPlayer، الهزات).
- البيانات، التحميل المسبق، Service Worker، Header/Footer.

## اختياري
- تحديث نص المساعدة `app/routes/help.tsx:89` («اضغط على زر 'عرض كلمات اللحن' أسفل كل لحن») ليعكس إن الكارد كله قابل للضغط.

## التحقق (بعد التنفيذ)
- `npm run typecheck` نظيف و`npm test` 5/5.
- `/melodies` → اختر مرحلة ومستوى → قائمة مرقمة 1، 2، 3...؛ ضغط أي كارد → مودال كلمات اللحن بيفتح زي قبل.
- `/preparatory` → اختر مرحلة → نفس السلوك.
- تغيير المستوى بيجدد الترقيم تلقائيًا.
- موبايل: الكارد بيمتلئ العرض، الرقم في أقصى اليمين، السهم في أقصى اليسار، الاسم والـ«عربي وقبطي» والسماعات في النص.

## المخاطر
- الصورتين المرجعيتين متشافوش (النموذج مش بيدعم صور) — التصميم مبني على الوصف النصي التفصيلي؛ ممكن يحتاج ضبط بسيط للألوان/الارتفاع/الـ border-radius بعد رؤية النتيجة الفعلية.
