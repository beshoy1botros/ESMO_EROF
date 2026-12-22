import Header from "../components/Header";
import Footer from "../components/Footer";
import OfflineManager from "../components/OfflineManager";
import {
  FaMusic,
  FaLayerGroup,
  FaFont,
  FaHeadphones,
  FaPlay,
  FaHandPaper,
  FaQuestionCircle,
  FaWifi,
  FaInfoCircle,
  FaMobileAlt,
  FaBookOpen,
} from "react-icons/fa";

const helpSections = [
  {
    title: "١. اختيار اللحن",
    icon: FaMusic,
    items: [
      {
        label: "اختيار المرحلة الدراسية",
        description:
          "في صفحة الألحان، اضغط على أحد أزرار المراحل الدراسية: حضانة، أولى و ثانية، ثالثة و رابعة، خامسة و سادسة، إعدادي، ثانوي، جامعة، خدام وخادمات، أو عرس قانا الجليل",
      },
      {
        label: "اختيار المستوى",
        description:
          "بعد اختيار المرحلة بتظهر المستويات: الأول والثاني في كل المراحل ما عدا عرس قانا الجليل، ومستوى الموهوبين في المراحل من حضانة لحد ثانوي بس. جامعة وخدام وخادمات فيهم الأول والثاني، وعرس قانا الجليل مفيش فيه مستويات — ألحانه بتظهر على طول",
      },
      {
        label: "فتح اللحن",
        description:
          "اضغط على اسم اللحن نفسه: السطر كله زرار، وبيفتح شاشة كاملة فيها الكلمات والتسجيل الصوتي",
      },
    ],
  },
  {
    title: "٢. البرنامج التمهيدي (طقس الألحان)",
    icon: FaBookOpen,
    items: [
      {
        label: "ما هو البرنامج التمهيدي؟",
        description:
          "هو برنامج يضم ألحاناً مخففة مخصصة للقرى الناشئة في الإيبارشية، لتبسيط عملية التعلم والحفظ.",
      },
      {
        label: "تقسيم المراحل في التمهيدي",
        description:
          "ينقسم البرنامج التمهيدي إلى أربع فئات: (حضانة)، (أولى وثانية وثالثة)، (رابعة وخامسة وسادسة)، و(إعدادي وثانوي).",
      },
      {
        label: "طقس الألحان",
        description:
          "يتوفر شرح الطقس والمعاني لمرحلتي: (رابعة وخامسة وسادسة) و(إعدادي وثانوي) فقط داخل البرنامج التمهيدي.",
      },
      {
        label: "التبديل بين الألحان والطقس",
        description:
          "بعد اختيار المرحلة، ستظهر لك أزرار التبديل في منتصف الصفحة أسفل أسماء المراحل مباشرة، حيث يمكنك الاختيار بين 'ألحان المرحلة' أو 'طقس الألحان'.",
      },
      {
        label: "صفحة طقس اللحن",
        description:
          "في القائمة فيه صفحة منفصلة اسمها 'طقس اللحن'. بتختار فيها المرحلة والمستوى وتقرا شرح الطقس والمعاني. متاحة لسبع مراحل: ثالثة ورابعة، خامسة وسادمة، إعدادي، ثانوي، جامعة، خدام وخادمات، وعرس قانا الجليل. ولو المحتوى لسه ما اتضاف بيظهر كارت 'قريباً'",
      },
    ],
  },
  {
    title: "٣. لوحة الإعدادات",
    icon: FaQuestionCircle,
    items: [
      {
        label: "فتح الإعدادات",
        description:
          "اضغط على أيقونة الترس (⚙️) في أعلى نافذة كلمات اللحن لفتح لوحة الإعدادات",
      },
      {
        label: "إغلاق الإعدادات",
        description:
          "اضغط على أيقونة الإغلاق (✕) في رأس لوحة الإعدادات أو اضغط في أي مكان خارجها لإغلاقها",
      },
    ],
  },
  {
    title: "٤. عرض كلمات اللحن",
    icon: FaLayerGroup,
    items: [
      {
        label: "فتح نافذة الكلمات",
        description:
          "اضغط على اسم اللحن في القائمة. السطر كله زرار، مفيش زرار منفصل للكلمات: الضغط على الاسم بيفتح نافذة كاملة فيها الكلمات بثلاث لغات والتسجيل الصوتي",
      },
      {
        label: "اللغات المتاحة",
        description:
          "يمكنك اختيار إظهار أو إخفاء كل لغة: اللغة العربية، القبطي المُعرَّب، واللغة القبطية",
      },
    ],
  },
  {
    title: "٥. القائمة الجانبية",
    icon: FaMobileAlt,
    items: [
      {
        label: "فتح القائمة",
        description:
          "على الموبايل، اسحب بإصبعك لليسار في أي مكان في الصفحة والقائمة الجانبية بتفتح مع إصبعك، أو اضغط زرار القائمة في الشريط العلوي",
      },
      {
        label: "إغلاق القائمة",
        description:
          "اسحب لليمين وانت جوا القائمة، أو اضغط في أي مكان براها",
      },
    ],
  },
  {
    title: "٦. التحكم في حجم الخط",
    icon: FaFont,
    items: [
      {
        label: "تكبير وتصغير الخط",
        description:
          "في لوحة الإعدادات، اسحب شريط الحجم بين A- و A+ لتكبير أو تصغير خط الكلمات. الرقم اللي فوق الشريط هو الحجم الحالي بالبكسل",
      },
      {
        label: "نطاق حجم الخط",
        description:
          "الحجم من 10px لحد 20px وانت مفعّل التلات لغات، وبيكبر 2px كل مرة تقفل لغة، لحد 24px لما تسيب لغة واحدة",
      },
    ],
  },
  {
    title: "٧. عرض الهزات",
    icon: FaHeadphones,
    items: [
      {
        label: "ظهور الهزات تلقائياً",
        description:
          "صور الهزات تظهر تلقائياً أسفل الكلمات داخل نافذة اللحن عند توفرها",
      },
    ],
  },
  {
    title: "٨. تشغيل التسجيل الصوتي",
    icon: FaPlay,
    items: [
      {
        label: "تشغيل وإيقاف التسجيل",
        description: (
          <span className="flex items-center flex-wrap gap-1">
            اضغط على الزر الدائري الكبير أسفل الشاشة لتشغيل التسجيل الصوتي،
            واضغط عليه مرة تانية للإيقاف المؤقت.
          </span>
        ),
      },
      {
        label: "شريط التقدم",
        description:
          "الشريط اللي فوق الزر بيوضح مدة التسجيل والوقت الحالي. اسحبه لأي مكان للرجوع أو التقديم.",
      },
      {
        label: "تقديم وتأخير ١٠ ثواني",
        description:
          "على جنب زرار التشغيل فيه زرارين: واحد بيرجّع ١٠ ثواني وواحد بيقدّم ١٠ ثواني",
      },
      {
        label: "سرعة التشغيل",
        description:
          "زرار السرعة على طرف المشغل بيغيّر السرعة مع كل دوسة: 0.75× ثم 1× ثم 1.25× ثم 1.5× ثم 2×",
      },
      {
        label: "التحكم والشاشة مقفولة",
        description:
          "التسجيل بيكمل شغال لو قفلت الشاشة أو خرجت من البرنامج، وأزرار التشغيل والإيقاف والتقديم والتأخير بتظهر على شاشة القفل وفي مركز التحكم.",
      },
    ],
  },
  {
    title: "٩. لما التسجيل ما يشتغلش",
    icon: FaHandPaper,
    items: [
      {
        label: "رسالة إن التسجيل غير متاح",
        description:
          "لو ملف اللحن لسه ما اترفعش، بتظهر رسالة واضحة مكان المشغل بدل ما تظهر أدوات مش شغالة.",
      },
      {
        label: "إعادة المحاولة",
        description:
          "لو النت فصل وقت التحميل، اضغط زرار 'إعادة المحاولة' بعد ما الاتصال يرجع.",
      },
      {
        label: "لو اللحن اتسمع قبل كده",
        description:
          "أول مرة تشغّل فيها اللحن، البرنامج بينزّل الملف ويحفظه على الجهاز. من بعدها اللحن ده بيشتغل بدون إنترنت، ورسالة الخطأ دي مش بتظهر أصلًا",
      },
    ],
  },
  {
    title: "١٠. العمل بدون إنترنت (التخزين المحلي)",
    icon: FaWifi,
    items: [
      {
        label: "الفكرة",
        description:
          "عند الدخول على البرنامج لأول مرة وأنت متصل بالإنترنت، يقوم البرنامج بتخزين الصفحات وصور الهزات على جهازك تلقائياً، حتى تتمكن من استخدامها لاحقاً بدون إنترنت",
      },
      {
        label: "كيف يعمل",
        description:
          "الصفحات وصور الهزات بتتخزن على الجهاز أول ما تفتحها وانت متصل. والتسجيل الصوتي بيتخزن أول مرة تشغّله: وقت التشغيل البرنامج بينزّل الملف كامل ويحفظه على الجهاز، ومن بعدها اللحن ده بيشتغل بدون إنترنت",
      },
      {
        label: "ما الذي يُخزَّن؟",
        description:
          "الصور والنصوص وصفحات البرنامج، وكل تسجيل شغّلته مرة واحدة على الأقل",
      },
      {
        label: "كيف تتأكد من التخزين؟",
        description:
          "شغّل اللحن مرة في البيت وانت متصل، وبعد كده جرّب تشغله وانت على وضع الطيران. لو اشتغل، يبقى متخزن",
      },
      {
        label: "إعادة التشغيل بدون نت",
        description:
          "بعد ما المحتوى يتخزن على جهازك، تقدر تقفل البرنامج وتفصل الإنترنت وتفتحه تاني: الصفحات والكلمات وصور الهزات هتفتح عادي، والألحان اللي شغلتها قبل كده هتشتغل. أما لحن ما شغلتوش قبل كده، هتظهر رسالة إن التسجيل مش بيتحمّل لحد ما الاتصال يرجع",
      },
      {
        label: "لو الملف اتغيّر على السيرفر",
        description:
          "وانت متصل، البرنامج بيتأكد إن التسجيل المخزن ما اتغيّرش، ولو اتغيّر بينزّل النسخة الجديدة اللي تشتغل من المرة اللي بعدها",
      },
      {
        label: "التخزين ممكن يتمسح امتى؟",
        description:
          "لو انت مسحت بيانات الموقع بنفسك، أو لو المتصفح ما وافقش على التخزين الدائم وكان الجهاز مضغوط في المساحة. البرنامج بيطلب التخزين الدائم من المتصفح تلقائيًا أول ما يفتح",
      },
    ],
  },
  {
    title: "١١. الأسئلة الشائعة (FAQ)",
    icon: FaInfoCircle,
    items: [
      {
        label: "هل يعمل التطبيق على جميع الأجهزة؟",
        description:
          "نعم، التطبيق مصمم ليعمل على جميع الهواتف الذكية والأجهزة اللوحية وأجهزة الكمبيوتر من خلال المتصفح.",
      },
      {
        label: "لماذا لا يعمل التسجيل الصوتي أحياناً؟",
        description:
          "لو اللحن ما اتسمعش قبل كده على الجهاز ومفيش نت، مش هيشتغل. أول مرة لازم يكون فيه اتصال عشان الملف يتنزّل ويتخزن، وبعدها بيشتغل بدون نت. لو ظهرت رسالة إن التسجيل غير متاح، اتأكد من الاتصال وجرّب زرار إعادة المحاولة.",
      },
    ],
  },
];

export default function Help() {
  return (
    <div className="min-h-screen flex flex-col font-sans">
      <Header />

      <main className="flex-1 relative overflow-hidden page-bg-setup bg-melodies">
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-[#060d1f]/75 to-[#060d1f]/95 z-0" />

        <div className="relative z-10 w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-14">
          <header className="text-center mb-10 sm:mb-14">
            <div className="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-blue-900/50 border border-blue-500/30 mb-4">
              <FaQuestionCircle className="w-8 h-8 sm:w-10 sm:h-10 text-blue-400" />
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-3">
              دليل استخدام برنامج الألحان
            </h1>
            <p className="text-gray-300 text-base sm:text-lg max-w-2xl mx-auto">
              شرح تفصيلي لجميع ميزات البرنامج وكيفية استخدامها
            </p>
          </header>

          <div className="space-y-6 sm:space-y-8">
            <section className="glass-card-dark p-5 sm:p-6 md:p-8 border-l-4 border-l-blue-500">
              <div className="flex items-center gap-3 mb-5">
                <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-blue-800/40 border border-blue-600/30">
                  <FaMobileAlt className="w-5 h-5 text-blue-400" />
                </div>
                <h2 className="text-xl font-bold text-blue-300">
                  تثبيت التطبيق على الهاتف
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-blue-950/30 border border-blue-800/20">
                  <h3 className="text-lg font-semibold text-white mb-2 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-blue-500 text-xs flex items-center justify-center">
                      1
                    </span>
                    أجهزة الأندرويد (Chrome)
                  </h3>
                  <p className="text-gray-300 text-sm leading-relaxed">
                    افتح الموقع في متصفح Chrome، اضغط على النقاط الثلاث (⋮) في
                    الأعلى، ثم اختر <b>"تثبيت التطبيق"</b>.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-blue-950/30 border border-blue-800/20">
                  <h3 className="text-lg font-semibold text-white mb-2 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-blue-500 text-xs flex items-center justify-center">
                      2
                    </span>
                    أجهزة الآيفون (Safari)
                  </h3>
                  <p className="text-gray-300 text-sm leading-relaxed">
                    افتح الموقع في Safari، اضغط على زر <b>"المشاركة"</b> (المربع
                    مع سهم للأعلى)، ثم اختر <b>"إضافة إلى الشاشة الرئيسية"</b>.
                  </p>
                </div>
              </div>
              <p className="text-gray-300 text-sm leading-relaxed mt-4">
                وكمان بيظهر شريط صغير أسفل الشاشة مرة واحدة بعد ما تفتح أول لحن
                أو تتصفح شوية، فيه زرار "تحميل التطبيق" وزرار "مش دلوقتي". لو
                دُست "مش دلوقتي" الشريط مش بيرجع تاني.
              </p>
            </section>

            {helpSections.map((section, sectionIndex) => (
              <section
                key={section.title}
                className="glass-card-dark p-5 sm:p-6 md:p-8"
                style={{
                  animationDelay: `${sectionIndex * 100}ms`,
                }}
              >
                <div className="flex items-center gap-3 mb-5">
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-blue-800/40 border border-blue-600/30">
                    <section.icon className="w-5 h-5 text-blue-400" />
                  </div>
                  <h2 className="text-xl font-bold text-blue-300">
                    {section.title}
                  </h2>
                </div>

                <div className="space-y-3">
                  {section.items.map((item) => (
                    <div
                      key={item.label}
                      className="p-4 rounded-xl bg-blue-950/30 border border-blue-800/20"
                    >
                      <h3 className="text-lg font-semibold text-white mb-2">
                        {item.label}
                      </h3>
                      <p className="text-gray-300 text-sm sm:text-base leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <section className="mt-8 sm:mt-12 glass-card border-blue-500/20 p-5 sm:p-6 md:p-8">
            <h2 className="text-xl font-bold text-blue-300 mb-5 text-center">
              هل تحتاج مساعدة إضافية؟
            </h2>
            <p className="text-gray-300 text-base leading-relaxed text-center">
              إذا كانت لديك أي استفسارات عن استخدام البرنامج، يمكنك التواصل معنا
              عبر الواتساب في أسفل الصفحة
            </p>
          </section>

          <section className="mt-8 sm:mt-12">
            <OfflineManager />
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
