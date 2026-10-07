# خطة: إخفاء سلس لشريط تغيير اللغة عند السكرول

## السياق
- شريط اللغات (عربي / قبطي معرب / قبطي) = `.hymn-language-underbar` داخل مودال كلمات اللحن:
  - `app/routes/melodies.tsx:756-779`
  - `app/routes/preparatory.tsx:883-906`
- منطق الإخفاء موجود وشغال أصلاً: `onScroll={(e) => setShowLanguageBar(e.currentTarget.scrollTop <= 8)}` على `.hymn-scroll-area` (`melodies.tsx:784` و `preparatory.tsx:911`).
- المشكلة: `{showLanguageBar && (...)}` بيفصل الـ DOM فوراً → قفزة مفاجئة في الصفحة بدل السلاسة.
- المطلوب: الشريط يختفي بسلاسة مع السكرول، ويرجع بسلاسة عند الوصول لأول الصفحة.

## التعديلات

### 1. `app/styles/melodies.css`
- على `.hymn-language-underbar` (سطر 247):
  - إضافة `overflow: hidden;` و `transition: max-height 0.3s ease, opacity 0.3s ease, padding 0.3s ease;`
  - الحالة الظاهرة: `max-height: 64px; opacity: 1;` (64px أكبر من ارتفاع الشريط الحقيقي ~40px عشان مفيش قصّ).
- كلاس جديد `.hymn-language-underbar--hidden`:
  - `max-height: 0; opacity: 0; padding-top: 0; padding-bottom: 0; pointer-events: none;`

### 2. `app/routes/melodies.tsx` و `app/routes/preparatory.tsx` (نفس التعديل في الاتنين)
- استبدال `{showLanguageBar && <div className="hymn-language-underbar">...}`  بـ div دايماً موجود:
  ```tsx
  <div
    className={`hymn-language-underbar ${showLanguageBar ? "" : "hymn-language-underbar--hidden"}`}
    aria-hidden={!showLanguageBar}
    inert={!showLanguageBar || undefined}
  >
  ```
- منطق `onScroll` وكل أزرار اللغات وشرط `visibleColumns === 1` يفضلوا زي ما هم.
- ملاحظة: `inert` نوعه متعلن بالفعل في `Header.tsx:12-16` (augmentation global) — مفيش حاجة إضافية.

## ما يتغيرش
- منطق الإخفاء نفسه (`scrollTop <= 8`) — عشان الشريط يرجع بس في أول الصفحة زي ما المستخدم عايز.
- باقي أجزاء المودال (هيدر الترس، حجم الخط، الفيديو المصغّر).

## التحقق
1. افتح أي لحن (صفحة الألحان والتمهيدي) → سكرول نزول: الشطار بيختبئ بانزلاق سلس بدون قفزة.
2. ارجع لأول الصفحة: الشريط بيظهر بانزلاق سلس.
3. بدّل اللغات (عربي/قبطي معرب/قبطي) والتزامن مع `visibleColumns === 1` شغال.
4. لوحة الترس وحجم الخط ما تتأثرش.
5. جرّب موبايل (لمس) + ديسكتوب.

## مخاطر
- لو `max-height` أصغر من ارتفاع الشطار الحقيقي → محتوى مقطوع؛ 64px آمن.
- لو ظهرت صفحات جديدة بنفس الشريط، تطبق نفس النمط.
