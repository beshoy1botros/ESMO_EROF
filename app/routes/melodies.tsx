import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import Header from "../components/Header";
import Footer from "../components/Footer";
import AudioPlayer from "../components/AudioPlayer";
import {
  getLevelsForStage,
  mapArabicToEnglishLevel,
} from "../utils/stageUtils";
import { StageKey, loadStageVideos } from "../data/melodiesData";
import type { Video, LevelVideos } from "../data/melodiesData";
import "../styles/melodies.css";
import "../styles/mobile-improvements.css";
import { prewarmImages } from "../utils/swClient";
import { getMelodyAudioUrl } from "../utils/audioConfig";
import {
  clearSessionState,
  loadSessionState,
  saveSessionState,
} from "../utils/sessionState";
import { useBackHandler } from "../hooks/useBackHandler";
import { toArabicDigits } from "../utils/arabicNumerals";
import { loadFontSize, saveFontSize } from "../utils/displayPrefs";

// ====== مفتاح استعادة اللحن المفتوح بعد التحديث ======
const STORAGE_KEYS = {
  hymn: "esmo-melodies-hymn",
  lyricsScroll: "esmo-melodies-lyrics-scroll",
};

type SavedHymnContext = {
  stage: StageKey;
  level: string;
  id: string;
};

// --- مصفوفة البيانات (الألحان) - محدثة حسب المنهج 2026 ---

// --- 3. الدوال المساعدة ---

/**
 * رابط التسجيل الصوتي للحن.
 * نفس الترتيب القديم: المرحلة + المستوى + رقم اللحن جوه المستوى.
 * النمط: melodies/<stage>/<level>/<number>.mp3 (شوف app/utils/audioConfig.ts)
 */
function getMelodyAudioSrc(
  video: Video,
  stage: StageKey,
  stageData: LevelVideos,
  level: string,
): string | undefined {
  const englishLevel = mapArabicToEnglishLevel(level);
  const levelVideos = stageData[englishLevel];
  if (!levelVideos) return undefined;

  const index = levelVideos.findIndex((v) => v.id === video.id);
  if (index < 0) return undefined;

  return getMelodyAudioUrl(stage, englishLevel, index + 1);
}

/**
 * تسع مراحل: الكارت الأخير مايفضلش لوحده في صف فاضي.
 * على الموبايل (عمودين) بياخد عرض الصف كله، وعلى ٣ أعمدة (٩ ÷ ٣)
 * كل كارت في عموده، وعلى ٥ أعمدة بياخد عمودين فيكمّل الصف التاني.
 */
function getStageCardSpan(index: number, total: number): string {
  if (index !== total - 1) return "";
  return "col-span-2 md:col-span-1 lg:col-span-2";
}

/**
 * كروت المراحل بترتيبها في الشبكة. نفس المصفوفة بتغذي شريط الاختيار المضغوط
 * اللي بيظهر بعد ما المستخدم يختار، عشان الاسم مايتكررش في مكانين.
 */
const STAGE_CARDS: { key: StageKey; label: string }[] = [
  { key: StageKey.Kindergarten, label: "حضانة" },
  { key: StageKey.FirstSecond, label: "أولى و ثانية" },
  { key: StageKey.ThirdFourth, label: "ثالثة و رابعة" },
  { key: StageKey.FifthSixth, label: "خامسة و سادسة" },
  { key: StageKey.Middle, label: "إعدادي" },
  { key: StageKey.High, label: "ثانوي" },
  { key: StageKey.University, label: "جامعة" },
  { key: StageKey.Servants, label: "خدام وخادمات" },
  { key: StageKey.WeddingOfCana, label: "عرس قانا الجليل" },
];

function getVideos(stageData: LevelVideos | null, levelLabel: string): Video[] {
  if (!stageData || !levelLabel) return [];
  const englishLevel = mapArabicToEnglishLevel(levelLabel);
  return stageData[englishLevel] || [];
}

function getHazzatImages(video: Video): string[] {
  return [
    video.hazzatImage,
    video.hazzatImage٢,
    video.hazzatImage٣,
    video.hazzatImage٤,
    video.hazzatImage٥,
    video.hazzatImage٦,
    video.hazzatImage٧,
    video.hazzatImage٨,
    video.hazzatImage٩,
    video.hazzatImage١٠,
  ].filter((src): src is string => Boolean(src));
}

// --- 4. أيقونة الترس (Gear Icon SVG Component) - تصميم احترافي ---

function GearIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className} // هنا قمنا باستخدام المتغير
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
// --- 5. دالة اكتشاف iOS ---
function isIOSDevice() {
  const nav = window.navigator as Navigator & {
    maxTouchPoints?: number;
    platform?: string;
  };

  return (
    /iPad|iPhone|iPod/.test(nav.userAgent) ||
    (nav.platform === "MacIntel" && (nav.maxTouchPoints ?? 0) > 1)
  );
}

// --- 6. المكون الرئيسي ---

export default function MelodiesPage() {
  const [stage, setStage] = useState<StageKey | "">("");
  const [level, setLevel] = useState<string>("");
  const [stageData, setStageData] = useState<LevelVideos | null>(null);
  const [isStageLoading, setIsStageLoading] = useState(false);
  const [stageLoadError, setStageLoadError] = useState<string | null>(null);
  const [fullscreenLyrics, setFullscreenLyrics] = useState<Video | null>(null);
  const [isIOS, setIsIOS] = useState(false);

  // ====== خاصية التحكم في اللغات ======
  const [showCopticArabic, setShowCopticArabic] = useState(true);
  const [showArabic, setShowArabic] = useState(true);
  const [showCoptic, setShowCoptic] = useState(true);

  // ====== خاصية التحكم في حجم الخط ======
  // يبدأ بحجم أصغر، ويمكن تصغيره حتى 10px (بدلاً من 14px سابقاً)
  const [fontSize, setFontSize] = useState(12);

  // حجم الخط محفوظ في مفتاح مشترك مع التمهيدي
  useEffect(() => {
    setFontSize(loadFontSize());
  }, []);
  useEffect(() => {
    saveFontSize(fontSize);
  }, [fontSize]);

  const [isHazzatZoomed, setIsHazzatZoomed] = useState(false);

  // ====== شبكة المراحل وبيلز المستوى بيتطووا بعد الاختيار ======
  const [pickerOpen, setPickerOpen] = useState(true);
  // اختيار المرحلة/المستوى من جوه شاشة اللحن
  const [modalPickerOpen, setModalPickerOpen] = useState(false);

  const [showControlsPanel, setShowControlsPanel] = useState(false);
  // ====== Ref للإغلاق الذكي عند النقر خارج القائمة ======
  const controlsPanelRef = useRef<HTMLDivElement>(null);
  const lastPrewarmedUrls = useRef<Set<string>>(new Set());

  // ====== Refs لاستعادة اللحن المفتوح بعد التحديث ======
  const lyricsScrollRef = useRef<HTMLDivElement | null>(null);
  const lyricsScrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRestoreRef = useRef<{
    context: SavedHymnContext;
    lyricsScroll: number | null;
  } | null>(null);

  // ====== قراءة سياق اللحن المحفوظ مرة واحدة عند التحميل ======
  useEffect(() => {
    const savedHymn = loadSessionState<SavedHymnContext>(STORAGE_KEYS.hymn);
    const savedLyricsScroll = loadSessionState<number>(
      STORAGE_KEYS.lyricsScroll,
    );
    const isValidStage = (Object.values(StageKey) as string[]).includes(
      savedHymn?.stage ?? "",
    );
    pendingRestoreRef.current =
      savedHymn &&
      isValidStage &&
      typeof savedHymn.id === "string" &&
      typeof savedHymn.level === "string" &&
      savedHymn.level !== ""
        ? {
            context: savedHymn,
            lyricsScroll:
              typeof savedLyricsScroll === "number" ? savedLyricsScroll : null,
          }
        : null;
  }, []);

  // ====== حفظ سياق اللحن المفتوح ======
  useEffect(() => {
    if (fullscreenLyrics && stage && level) {
      saveSessionState(STORAGE_KEYS.hymn, {
        stage,
        level,
        id: fullscreenLyrics.id,
      });
    }
  }, [fullscreenLyrics, stage, level]);

  // ====== اكتشاف iOS ======
  useEffect(() => {
    setIsIOS(isIOSDevice());
  }, []);

  useEffect(() => {
    if (!stage) {
      setStageData(null);
      setStageLoadError(null);
      return;
    }

    let cancelled = false;
    setIsStageLoading(true);
    setStageLoadError(null);
    setStageData(null);

    loadStageVideos(stage)
      .then((data) => {
        if (cancelled) return;
        setStageData(data);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setStageLoadError(
          error instanceof Error ? error.message : "تعذر تحميل بيانات المرحلة",
        );
      })
      .finally(() => {
        if (!cancelled) setIsStageLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [stage]);

  const videos = useMemo(() => getVideos(stageData, level), [stageData, level]);

  // ====== استعادة اللحن المفتوح وموضع التمرير بعد التحديث ======
  useEffect(() => {
    const pending = pendingRestoreRef.current;
    if (!pending) return;

    // طبّق المرحلة والمستوى المحفوظين أولاً وانتظر تحميل بياناتهما
    if (stage !== pending.context.stage || level !== pending.context.level) {
      setStage(pending.context.stage);
      setLevel(pending.context.level);
      return;
    }

    if (!stageData) return;

    pendingRestoreRef.current = null;

    const video = videos.find((v) => v.id === pending.context.id);
    if (video) {
      setFullscreenLyrics(video);
      const scrollTop = pending.lyricsScroll ?? 0;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (lyricsScrollRef.current) {
            lyricsScrollRef.current.scrollTop = scrollTop;
          }
        });
      });
    }
  }, [stage, level, stageData, videos]);

  const filteredVideos = videos;

  const getCurrentAudioUrl = useCallback(
    (video: Video): string | undefined => {
      if (!stage || !stageData || !level) return undefined;
      return getMelodyAudioSrc(video, stage, stageData, level);
    },
    [level, stage, stageData],
  );

  // ====== useEffect لتحميل صور الهزات مسبقاً ======
  // التسجيلات الصوتية بتيجي من الشبكة وقت التشغيل، فمفيش تحميل مسبق ليها
  useEffect(() => {
    if (!stage || !stageData) return;
    const allUrlsToPrewarm: string[] = [];

    // جمع صور الهزات للمرحلة (فقط إذا لم يتم تحميلها من قبل في هذه الجلسة للمرحلة الحالية)
    Object.values(stageData).forEach((levelVideos: Video[] | undefined) => {
      levelVideos?.forEach((video) => {
        allUrlsToPrewarm.push(...getHazzatImages(video));
      });
    });

    // إرسال الكل في طلب واحد للـ SW
    if (allUrlsToPrewarm.length > 0) {
      // إزالة التكرار وفلترة الروابط التي تم طلبها بالفعل في هذه الجلسة
      const uniqueUrls = [...new Set(allUrlsToPrewarm)];
      const newUrls = uniqueUrls.filter(
        (url) => !lastPrewarmedUrls.current.has(url),
      );

      if (newUrls.length > 0) {
        console.log(
          `[Melodies] طلب تخزين مسبق لـ ${newUrls.length} صورة جديدة (من أصل ${uniqueUrls.length})`,
          { stage, level },
        );
        newUrls.forEach((url) => lastPrewarmedUrls.current.add(url));
        prewarmImages(newUrls);
      }
    }
  }, [stage, stageData]);

  // ====== useEffect للإغلاق الذكي (Click Outside to Close) ======
  useEffect(() => {
    if (!showControlsPanel) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (
        controlsPanelRef.current &&
        !controlsPanelRef.current.contains(event.target as Node)
      ) {
        setShowControlsPanel(false);
      }
    };

    // تأخير بسيط لتجنب التعارض مع حدث النقر على زر الفتح نفسه
    const timer = setTimeout(() => {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside);
    }, 100);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [showControlsPanel]);

  const levels = stage ? getLevelsForStage(stage as string) : [];
  const stageLabel = stage
    ? (STAGE_CARDS.find((card) => card.key === stage)?.label ?? "")
    : "";

  // ====== Memoized handlers for performance ======
  const handleStageChange = useCallback((newStage: StageKey) => {
    setStage(newStage);
    setPickerOpen(false);
    setModalPickerOpen(false);
    setLevel(newStage === StageKey.WeddingOfCana ? "الأول" : "");
    setFullscreenLyrics(null);
    pendingRestoreRef.current = null;
    clearSessionState(STORAGE_KEYS.hymn);
    clearSessionState(STORAGE_KEYS.lyricsScroll);
  }, []);

  const handleLevelChange = useCallback((newLevel: string) => {
    setLevel(newLevel);
    setPickerOpen(false);
    setModalPickerOpen(false);
    setFullscreenLyrics(null);
    pendingRestoreRef.current = null;
    clearSessionState(STORAGE_KEYS.hymn);
    clearSessionState(STORAGE_KEYS.lyricsScroll);
  }, []);

  const handleLyricsScroll = useCallback(
    (event: React.UIEvent<HTMLDivElement>) => {
      const scrollTop = event.currentTarget.scrollTop;
      if (lyricsScrollTimer.current !== null) {
        clearTimeout(lyricsScrollTimer.current);
      }
      lyricsScrollTimer.current = setTimeout(() => {
        saveSessionState(
          STORAGE_KEYS.lyricsScroll,
          Math.round(scrollTop),
        );
      }, 150);
    },
    [],
  );

  const openLyrics = useCallback(
    (video: Video) => {
      if (!stage || !level) return;
      pendingRestoreRef.current = null;
      setFullscreenLyrics(video);
      // إشارة تفاعل: أول لحن يفتحه المستخدم — يستخدمها طلب تثبيت التطبيق
      window.dispatchEvent(new Event("esmo-melody-opened"));
    },
    [level, stage],
  );

  // إبلاغ طلب تثبيت التطبيق عند مغادرة الصفحة أثناء فتح لحن
  useEffect(
    () => () => {
      window.dispatchEvent(new Event("esmo-melody-closed"));
    },
    [],
  );

  const closeLyricsModal = useCallback(() => {
    setFullscreenLyrics(null);
    window.dispatchEvent(new Event("esmo-melody-closed"));
    setShowControlsPanel(false);
    setModalPickerOpen(false);
    clearSessionState(STORAGE_KEYS.hymn);
    clearSessionState(STORAGE_KEYS.lyricsScroll);
  }, []);

  // ====== زر الرجوع في الهاتف: يُغلق العنصر المفتوح أولاً ======
  useBackHandler(!!fullscreenLyrics, closeLyricsModal);
  useBackHandler(showControlsPanel, () => setShowControlsPanel(false));

  // ====== Memoized computed values ======
  const visibleColumns = useMemo(
    () => [showCopticArabic, showArabic, showCoptic].filter(Boolean).length,
    [showCopticArabic, showArabic, showCoptic],
  );

  const disabledColumns = useMemo(() => 3 - visibleColumns, [visibleColumns]);

  const maxFontSize = useMemo(
    () => 20 + disabledColumns * 2,
    [disabledColumns],
  );

  useEffect(() => {
    // حافظ على حجم الخط داخل النطاق المسموح به
    setFontSize((prev) => Math.min(Math.max(prev, 10), maxFontSize));
  }, [maxFontSize]);

  const hazzatImagesCount = fullscreenLyrics
    ? [
        fullscreenLyrics.hazzatImage,
        fullscreenLyrics.hazzatImage٢,
        fullscreenLyrics.hazzatImage٣,
        fullscreenLyrics.hazzatImage٤,
        fullscreenLyrics.hazzatImage٥,
        fullscreenLyrics.hazzatImage٦,
        fullscreenLyrics.hazzatImage٧,
        fullscreenLyrics.hazzatImage٨,
        fullscreenLyrics.hazzatImage٩,
        fullscreenLyrics.hazzatImage١٠,
      ].filter(Boolean).length
    : 0;
  const fullscreenAudioUrl = fullscreenLyrics
    ? getCurrentAudioUrl(fullscreenLyrics)
    : undefined;
  const selectedStageLabel =
    {
      [StageKey.Kindergarten]: "حضانة",
      [StageKey.FirstSecond]: "أولى و ثانية",
      [StageKey.ThirdFourth]: "ثالثة و رابعة",
      [StageKey.FifthSixth]: "خامسة و سادسة",
      [StageKey.Middle]: "إعدادي",
      [StageKey.High]: "ثانوي",
      [StageKey.University]: "جامعة",
      [StageKey.Servants]: "خدام وخادمات",
      [StageKey.WeddingOfCana]: "عرس قانا الجليل",
    }[stage as StageKey] || "";

  return (
    <div className="min-h-screen flex flex-col bg-gray-950 text-white font-sans">
      <Header />

      <main className="flex-1 page-bg-setup bg-melodies relative">
        <div className="bg-overlay" />
        <div className="relative z-10 pb-10">
          <div className="bg-gradient-to-b from-blue-900/30 to-transparent py-10 px-4 text-center">
            <h1 className="text-4xl font-bold text-blue-400 mb-3">
              مكتبة الألحان
            </h1>
            <p className="text-gray-400">
              اختر المرحلة والمستوى لعرض المنهج الدراسي
            </p>
          </div>

          <div className="max-w-6xl mx-auto px-4">
            {/* شريط مضغوط: المرحلة والمستوى اللي اتختاروا، وزرار يرجع الشبكة */}
            {!pickerOpen && stage && (
              <div className="flex flex-wrap items-center justify-center gap-3 mb-6 animate-in fade-in duration-200">
                <span className="px-6 py-2.5 rounded-full border-2 border-blue-400 bg-blue-600 font-bold shadow-lg">
                  {stageLabel}
                  {level ? ` · ${level}` : ""}
                </span>
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="px-4 py-2 rounded-full border-2 border-slate-600/70 bg-slate-800 font-bold text-sm hover:border-slate-400 transition-colors"
                >
                  تغيير
                </button>
              </div>
            )}

            {/* Stage Selection */}
            {(pickerOpen || !stage) && (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 mb-10">
                {STAGE_CARDS.map((item, index, allStages) => (
                  <button
                    key={item.key}
                    onClick={() => handleStageChange(item.key)}
                    className={`p-4 rounded-xl border-2 transition-all font-bold ${getStageCardSpan(
                      index,
                      allStages.length
                    )} ${
                      stage === item.key
                        ? "bg-blue-600 border-blue-400 shadow-lg scale-95"
                        : "bg-slate-800 border-slate-600/70 shadow-md shadow-black/30 hover:border-slate-400"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}

            {/* اختيار المستوى - مخفي لعرس قانا الجليل */}
            {stage &&
              stage !== StageKey.WeddingOfCana &&
              (pickerOpen || !level) && (
                <div className="flex flex-wrap gap-4 mb-10 justify-center animate-in fade-in zoom-in duration-300">
                  {levels.map((lvl) => (
                    <button
                      key={lvl}
                      onClick={() => handleLevelChange(lvl)}
                      className={`px-10 py-3 rounded-full border-2 font-bold transition-all ${
                        level === lvl
                          ? "bg-blue-600 border-blue-400 shadow-lg"
                          : "bg-slate-800 border-slate-600/70 hover:border-slate-400"
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
            )}

            {/* Hymns List */}
            <div className="hymn-list">
              {filteredVideos.map((v, index) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => openLyrics(v)}
                  className="hymn-list-item"
                  aria-label={`عرض كلمات اللحن: ${v.title}`}
                >
                  <span className="hymn-list-item__number" aria-hidden="true">
                    {toArabicDigits(index + 1)}
                  </span>
                  <span className="hymn-list-item__body">
                    <span className="hymn-list-item__title">{v.title}</span>
                    <span className="hymn-list-item__meta">
                      <span className="hymn-list-item__lang">عربي وقبطي</span>
                      <svg
                        className="hymn-list-item__audio"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor" />
                        <path
                          d="M15.5 8.5a5 5 0 0 1 0 7"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                        <path
                          d="M18 6a8.5 8.5 0 0 1 0 12"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                  </span>
                  <span className="hymn-list-item__arrow" aria-hidden="true">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M15 18l-6-6 6-6" />
                    </svg>
                  </span>
                </button>
              ))}
            </div>
            {!stage && (
              <div className="py-10 text-center text-gray-400">
                اختر مرحلة من الأعلى للبدء
              </div>
            )}
            {!isStageLoading &&
              stage &&
              level &&
              filteredVideos.length === 0 && (
                <div className="py-10 text-center text-gray-400">
                  لا توجد ألحان مطابقة للاختيار الحالي.
                </div>
              )}
            {isStageLoading && (
              <div className="text-center text-blue-200 py-10">
                جاري تحميل بيانات المرحلة...
              </div>
            )}
            {stageLoadError && (
              <div className="text-center text-red-300 py-10">
                {stageLoadError}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* ================================================================
          مودال نصوص اللحن
      ================================================================ */}
      {fullscreenLyrics && (
        <div className="fixed inset-0 z-[100] bg-black flex flex-col overflow-hidden">
          {/* ============================================================
              الهيدر المُعدَّل - أيقونة الترس مع الأنيميشن والإغلاق الذكي
          ============================================================ */}
          <header
            className={`sticky z-[200] p-3 md:p-4 bg-gray-900 border-b border-white/10 flex items-center gap-2 ${isIOS ? "ios-safe-lyrics-header" : "top-0"}`}
          >
            <div className="flex items-center gap-2 flex-shrink-0">
              {/* حاوية الترس مع الـ Ref للإغلاق الذكي */}
              <div className="relative" ref={controlsPanelRef}>
                {/* زر أيقونة الترس مع أنيميشن الدوران */}
                <button
                  onClick={() => setShowControlsPanel((prev) => !prev)}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-all border active:scale-90 ${
                    showControlsPanel
                      ? "bg-blue-600/30 border-blue-400/60 text-blue-300 shadow-[0_0_20px_rgba(59,130,246,0.35)]"
                      : "bg-gray-900/90 border-blue-500/30 text-blue-400 hover:bg-gray-800 shadow-[0_0_15px_rgba(59,130,246,0.2)]"
                  }`}
                  aria-label="إعدادات العرض"
                  title="إعدادات العرض"
                >
                  {/* الترس يدور 90 درجة عند الفتح بـ spring animation */}
                  <motion.div
                    animate={{ rotate: showControlsPanel ? 90 : 0 }}
                    transition={{ type: "spring", damping: 12, stiffness: 180 }}
                  >
                    <GearIcon className="w-5 h-5" />
                  </motion.div>
                </button>

                {/* تعتيم خلف لوحة الإعدادات: بيفصلها عن الكلمات وبيقفلها بالضغط */}
                {showControlsPanel && (
                  <div
                    className="fixed inset-0 z-[110] bg-black/55"
                    onClick={() => setShowControlsPanel(false)}
                    aria-hidden="true"
                  />
                )}

                {/* القائمة المنسدلة مع التجاوب الكامل رأسي/أفقي */}
                <AnimatePresence>
                  {showControlsPanel && (
                    <motion.div
                      initial={{ opacity: 0, y: "100%" }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: "100%" }}
                      transition={{
                        type: "spring",
                        damping: 22,
                        stiffness: 320,
                      }}
                      className="
                        fixed inset-x-0 bottom-0 z-[120]
                        bg-gray-900/98 border border-blue-500/20 rounded-2xl
                        shadow-[0_20px_60px_rgba(0,0,0,0.6)] backdrop-blur-xl

                        flex flex-col gap-5 p-5
                        w-full max-w-none rounded-b-none
                        pb-[calc(1.25rem+env(safe-area-inset-bottom))]

                        [@media(orientation:landscape)]:flex-row
                        [@media(orientation:landscape)]:gap-4
                        [@media(orientation:landscape)]:p-4
                        [@media(orientation:landscape)]:w-[92vw]
                        [@media(orientation:landscape)]:max-w-[820px]
                        [@media(orientation:landscape)]:items-start
                        [@media(orientation:landscape)]:overflow-x-auto
                      "
                    >
                      {/* رأس القائمة */}
                      <div
                        className="
                        flex items-center justify-between border-b border-white/5 pb-3
                        [@media(orientation:landscape)]:border-b-0
                        [@media(orientation:landscape)]:border-r
                        [@media(orientation:landscape)]:pb-0
                        [@media(orientation:landscape)]:pr-4
                        [@media(orientation:landscape)]:flex-col
                        [@media(orientation:landscape)]:items-start
                        [@media(orientation:landscape)]:gap-2
                        [@media(orientation:landscape)]:flex-shrink-0
                      "
                      >
                        <div className="flex items-center gap-2">
                          {/* ترس صغير يدور باستمرار في رأس القائمة */}
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{
                              duration: 4,
                              repeat: Infinity,
                              ease: "linear",
                            }}
                          >
                            <GearIcon className="w-3.5 h-3.5 text-blue-400" />
                          </motion.div>
                          <span className="text-sm font-bold text-gray-100 tracking-wide whitespace-nowrap">
                            إعدادات العرض
                          </span>
                        </div>
                        <button
                          onClick={() => setShowControlsPanel(false)}
                          className="w-7 h-7 flex items-center justify-center rounded-full bg-gray-800 hover:bg-red-900/40 hover:text-red-400 transition-colors text-gray-400 text-xs"
                        >
                          ✕
                        </button>
                      </div>

                      {/* --- قسم اللغات وحجم الخط --- */}
                      <div className="display-settings">
                        <div className="display-settings__row">
                          <span className="display-settings__label">اللغات</span>
                          <div
                            className="display-settings__languages"
                            aria-label="اختيار لغات اللحن"
                          >
                            {[
                              { label: "قبطي", state: showCoptic, setter: setShowCoptic },
                              { label: "قبطي معرب", state: showCopticArabic, setter: setShowCopticArabic },
                              { label: "عربي", state: showArabic, setter: setShowArabic },
                            ].map((language) => (
                              <button
                                key={language.label}
                                type="button"
                                aria-pressed={language.state}
                                aria-disabled={language.state && visibleColumns === 1}
                                onClick={() => {
                                  if (language.state && visibleColumns === 1) return;
                                  language.setter(!language.state);
                                }}
                                className={`language-switcher__button ${language.state ? "is-active" : "is-off"} ${language.state && visibleColumns === 1 ? "is-required" : ""}`}
                              >
                                {language.label}
                                <span className="language-check" aria-hidden="true" />
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="display-settings__row display-settings__row--font">
                          <div className="display-settings__row-head">
                            <span className="display-settings__label">حجم الخط</span>
                            <span className="display-settings__value">
                              {toArabicDigits(fontSize)}px
                            </span>
                          </div>
                          <div className="font-size-control">
                            <button
                              type="button"
                              className="font-size-control__step"
                              onClick={() =>
                                setFontSize((v) => Math.max(10, v - 1))
                              }
                              aria-label="تصغير الخط"
                            >
                              A-
                            </button>
                            <input
                              type="range"
                              min="10"
                              max={maxFontSize}
                              value={fontSize}
                              onChange={(event) => setFontSize(Number(event.target.value))}
                              aria-label="حجم خط كلمات اللحن"
                            />
                            <button
                              type="button"
                              className="font-size-control__step font-size-control__step--large"
                              onClick={() =>
                                setFontSize((v) => Math.min(maxFontSize, v + 1))
                              }
                              aria-label="تكبير الخط"
                            >
                              A+
                            </button>
                          </div>
                        </div>
                      </div>

                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              {/* نهاية حاوية الترس */}

            </div>

            <div className="hymn-modal-heading">
              <button
                type="button"
                className="hymn-modal-heading__stage hymn-modal-heading__stage--button"
                onClick={() => setModalPickerOpen((open) => !open)}
                aria-expanded={modalPickerOpen}
                aria-label="تغيير المرحلة أو المستوى"
              >
                {selectedStageLabel} - {level}
                <span aria-hidden="true">▾</span>
              </button>
              <h2>{fullscreenLyrics.title}</h2>
            </div>

            <button
              onClick={closeLyricsModal}
              className="text-2xl md:text-3xl p-2 hover:bg-white/10 rounded-lg transition-colors flex-shrink-0"
              aria-label="إغلاق"
            >
              ✕
            </button>
          </header>
          {/* اختيار المرحلة والمستوى من جوه شاشة اللحن — نفس شبكة المكتبة */}
          {modalPickerOpen && (
            <div className="modal-stage-picker animate-in fade-in slide-in-from-top-2 duration-200">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 mb-3">
                {STAGE_CARDS.map((item, index, allStages) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      if (item.key === stage) {
                        setModalPickerOpen(false);
                        return;
                      }
                      handleStageChange(item.key);
                    }}
                    className={`p-3 rounded-xl border-2 transition-all font-bold ${getStageCardSpan(
                      index,
                      allStages.length
                    )} ${
                      stage === item.key
                        ? "bg-blue-600 border-blue-400 shadow-lg scale-95"
                        : "bg-slate-800 border-slate-600/70 shadow-md shadow-black/30 hover:border-slate-400"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {stage && stage !== StageKey.WeddingOfCana && (
                <div className="flex flex-wrap gap-4 justify-center">
                  {levels.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        if (lvl === level) {
                          setModalPickerOpen(false);
                          return;
                        }
                        handleLevelChange(lvl);
                      }}
                      className={`px-8 py-2.5 rounded-full border-2 font-bold transition-all ${
                        level === lvl
                          ? "bg-blue-600 border-blue-400 shadow-lg"
                          : "bg-slate-800 border-slate-600/70 hover:border-slate-400"
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {/* ============================================================
              نهاية الهيدر
          ============================================================ */}

          <div className="hymn-lyrics-shell relative flex flex-1 overflow-hidden">
            <div
              ref={lyricsScrollRef}
              className="hymn-scroll-area flex-1 overflow-y-auto bg-gray-950 p-2 md:p-6 relative scroll-smooth"
              onScroll={handleLyricsScroll}
            >
              <div className="w-full max-w-7xl mx-auto">
                {(() => {
                  const coptic = (fullscreenLyrics.copticcoptic || "").split(
                    /\n\s*\n/,
                  );
                  const copticAr = (fullscreenLyrics.copticArabic || "").split(
                    /\n\s*\n/,
                  );
                  const arabic = (
                    fullscreenLyrics.arabicTranslation || ""
                  ).split(/\n\s*\n/);
                  const maxParts = Math.max(
                    coptic.length,
                    copticAr.length,
                    arabic.length,
                  );

                  const getNumberFromTitle = (title: string) => {
                    if (!title) return null;
                    const digitMatch = title.match(/\d+/);
                    if (digitMatch) return parseInt(digitMatch[0]);

                    const arabicNumbers: Record<string, number> = {
                      الأولى: 1,
                      الأول: 1,
                      الثانية: 2,
                      الثاني: 2,
                      الثالثة: 3,
                      الثالث: 3,
                      الرابعة: 4,
                      الرابع: 4,
                      الخامسة: 5,
                      الخامس: 5,
                      السادسة: 6,
                      السادس: 6,
                      السابعة: 7,
                      السابع: 7,
                      الثامنة: 8,
                      الثامن: 8,
                      التاسعة: 9,
                      التاسع: 9,
                      العاشرة: 10,
                      العاشر: 10,
                    };

                    for (const [key, value] of Object.entries(arabicNumbers)) {
                      if (title.includes(key)) return value;
                    }
                    return null;
                  };

                  let currentQuarter = 0;

                  const allLyricsText =
                    (fullscreenLyrics.arabicTranslation || "") +
                    (fullscreenLyrics.copticArabic || "") +
                    (fullscreenLyrics.copticcoptic || "");

                  const afEranavRegex = /ايراناف|إيراناف|يليق\s*ل[اإأآ]لهنا/i;

                  const hasAfEranav = afEranavRegex.test(allLyricsText);

                  const isKhatamTasbeha =
                    fullscreenLyrics.title &&
                    fullscreenLyrics.title.includes(
                      "ختام التسبحة السنوي (افنوتي ناي نان)",
                    );

                  const isMokadematKiahk =
                    fullscreenLyrics.title &&
                    (fullscreenLyrics.title.includes(
                      "مقدمة الذكصولوجيات بالنغمه الكيهكي",
                    ) ||
                      fullscreenLyrics.title.includes(
                        "مقدمة الذكصولوجيات الكهيكي السريعة كاملة",
                      ));

                  const skipFirstQuarter = isKhatamTasbeha || isMokadematKiahk;

                  const disableQuarterNumbers =
                    !hasAfEranav && maxParts <= 3 && !skipFirstQuarter;

                  return Array.from({ length: maxParts }).map((_, i) => {
                    const arText = (arabic[i] || "").trim();
                    const caText = (copticAr[i] || "").trim();
                    const cText = (coptic[i] || "").trim();

                    if (!arText && !caText && !cText) return null;

                    const combinedRowText = `${arText} ${caText} ${cText}`;

                    const isAfEranav = afEranavRegex.test(combinedRowText);

                    const headerSource = arText || caText || cText;
                    const isSectionHeader =
                      !isAfEranav &&
                      (headerSource.includes("القطعة") ||
                        headerSource.includes("(المزمور"));
                    if (!disableQuarterNumbers) {
                      if (isSectionHeader) {
                        currentQuarter = 0;
                      } else if (!isAfEranav) {
                        currentQuarter += 1;
                      }
                    }

                    // For special melodies: skip first quarter, start numbering from second quarter as 1
                    let displayQuarter: number | null = currentQuarter;
                    if (
                      skipFirstQuarter &&
                      currentQuarter !== null &&
                      currentQuarter > 0
                    ) {
                      displayQuarter =
                        currentQuarter === 1 ? null : currentQuarter - 1;
                    }

                    // إخفاء آخر ربع (16) من الليلويا التوزيع الكيهكي
                    const isAlleluiaKiahk =
                      fullscreenLyrics?.title?.includes(
                        "الليلويا التوزيع الكيهكي",
                      ) ||
                      fullscreenLyrics?.title?.includes(
                        "التوزيع الكيهكي قبطيا كاملا + اللي كيه نين",
                      );
                    if (isAlleluiaKiahk && displayQuarter === 16) {
                      displayQuarter = null;
                    }

                    const quarterNumber =
                      disableQuarterNumbers || isSectionHeader || isAfEranav
                        ? null
                        : currentQuarter;

                    // استخدم آخر رقم معروف لتلوين الصفوف حتى لو لم نعرض رقم الربع (مثل حالات (اف ايراناف))
                    const colorReferenceNumber = isSectionHeader
                      ? getNumberFromTitle(arabic[i] || "")
                      : isAfEranav
                        ? currentQuarter || 1
                        : skipFirstQuarter
                          ? displayQuarter !== null
                            ? displayQuarter + 1
                            : quarterNumber
                          : quarterNumber;

                    const isPsali =
                      fullscreenLyrics.title &&
                      (fullscreenLyrics.title.includes("ابصالية") ||
                        fullscreenLyrics.title.includes("إبصالية"));

                    let isEvenRow = false;
                    if (colorReferenceNumber !== null) {
                      if (isPsali) {
                        isEvenRow =
                          Math.floor((colorReferenceNumber - 1) / 2) % 2 === 1;
                      } else {
                        isEvenRow = colorReferenceNumber % 2 === 0;
                      }
                    }

                    const quarterColorClass = isEvenRow
                      ? "lyrics-row-even"
                      : "lyrics-row-odd";

                    return (
                      <div
                        key={i}
                        className={`lyrics-row ${
                          isSectionHeader ? "lyrics-row-section" : ""
                        } ${quarterColorClass} ${disableQuarterNumbers ? "lyrics-row-no-numbering" : ""}`}
                        style={
                          {
                            "--grid-columns": visibleColumns,
                          } as React.CSSProperties & {
                            "--grid-columns": number;
                          }
                        }
                      >
                        {(!!displayQuarter || isAfEranav) && (
                          <div className="lyrics-quarter">
                            {!!displayQuarter && !isAfEranav && (
                              <div className="lyrics-quarter-badge">
                                {displayQuarter}
                              </div>
                            )}
                          </div>
                        )}

                        {showArabic && (
                          <div
                            dir="rtl"
                            lang="ar"
                            className={`lyrics-col lyrics-col-arabic ${
                              isSectionHeader ? "lyrics-section-text" : ""
                            }`}
                            style={
                              {
                                "--font-size": `${fontSize}px`,
                              } as React.CSSProperties & {
                                "--font-size": string;
                              }
                            }
                            dangerouslySetInnerHTML={{
                              __html: arabic[i] || "-",
                            }}
                          />
                        )}

                        {showCopticArabic && (
                          <div
                            dir="rtl"
                            lang="ar-EG"
                            className={`lyrics-col lyrics-col-coptic-arabic ${
                              isSectionHeader ? "lyrics-section-text" : ""
                            }`}
                            style={
                              {
                                "--font-size": `${fontSize}px`,
                              } as React.CSSProperties & {
                                "--font-size": string;
                              }
                            }
                            dangerouslySetInnerHTML={{
                              __html: copticAr[i] || "-",
                            }}
                          />
                        )}

                        {showCoptic && (
                          <div
                            dir="ltr"
                            lang="cop"
                            className={`lyrics-col lyrics-col-coptic ${
                              isSectionHeader ? "lyrics-section-text" : ""
                            }`}
                            style={
                              {
                                "--font-size": `${fontSize}px`,
                              } as React.CSSProperties & {
                                "--font-size": string;
                              }
                            }
                            dangerouslySetInnerHTML={{
                              __html: coptic[i] || "-",
                            }}
                          />
                        )}
                      </div>
                    );
                  });
                })()}

                {hazzatImagesCount > 0 && (
                  <div className="mt-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="bg-gradient-to-r from-purple-900/30 to-yellow-900/30 border border-purple-500/30 rounded-xl p-4 mb-6">
                      <h3 className="text-2xl font-bold text-center text-blue-300 flex items-center justify-center gap-3">
                        <span className="text-3xl">🎵</span>
                        هزات اللحن
                        <span className="text-3xl">🎵</span>
                      </h3>
                      <p className="text-center text-gray-400 text-sm mt-2"></p>
                    </div>

                    <div className="w-full bg-black/20 rounded-xl overflow-hidden">
                      <TransformWrapper
                        initialScale={1}
                        minScale={1}
                        maxScale={8}
                        centerOnInit={false}
                        initialPositionX={0}
                        initialPositionY={0}
                        onTransform={(ref) => {
                          const zoomed = ref.state.scale > 1.05;
                          if (zoomed !== isHazzatZoomed) {
                            setIsHazzatZoomed(zoomed);
                          }
                        }}
                        onZoomStop={(ref) => {
                          const zoomed = ref.state.scale > 1.05;
                          if (zoomed !== isHazzatZoomed) {
                            setIsHazzatZoomed(zoomed);
                          }
                        }}
                        panning={{
                          disabled: !isHazzatZoomed,
                          velocityDisabled: false,
                          allowLeftClickPan: true,
                          allowRightClickPan: true,
                          lockAxisX: false,
                          lockAxisY: false,
                          excluded: ["input", "button", "a"],
                        }}
                        pinch={{
                          disabled: false,
                        }}
                        doubleClick={{
                          disabled: false,
                          mode: "toggle",
                          step: 2.5,
                        }}
                        wheel={{ disabled: true }}
                      >
                        <TransformComponent
                          wrapperClass="!w-full !h-auto touch-pan-y"
                          contentClass="!w-full !h-auto"
                          wrapperStyle={{
                            width: "100%",
                            touchAction: isHazzatZoomed ? "none" : "pan-y",
                            overflow: "visible",
                          }}
                        >
                          <div className="flex flex-col items-stretch m-0 p-0 leading-[0] text-[0] w-full bg-black">
                            {fullscreenLyrics.hazzatImage && (
                              <img
                                src={fullscreenLyrics.hazzatImage}
                                alt="هزات اللحن - الصورة الأولى"
                                className="block w-full h-auto object-contain m-0 p-0 align-top"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                            {fullscreenLyrics.hazzatImage٢ && (
                              <img
                                src={fullscreenLyrics.hazzatImage٢}
                                alt="هزات اللحن - الصورة الثانية"
                                className="block w-full h-auto object-contain m-0 p-0 align-top -mt-[0.5px]"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                            {fullscreenLyrics.hazzatImage٣ && (
                              <img
                                src={fullscreenLyrics.hazzatImage٣}
                                alt="هزات اللحن - الصورة الثالثة"
                                className="block w-full h-auto object-contain m-0 p-0 align-top -mt-[0.5px]"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                            {fullscreenLyrics.hazzatImage٤ && (
                              <img
                                src={fullscreenLyrics.hazzatImage٤}
                                alt="هزات اللحن - الصورة الرابعة"
                                className="block w-full h-auto object-contain m-0 p-0 align-top -mt-[0.5px]"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                            {fullscreenLyrics.hazzatImage٥ && (
                              <img
                                src={fullscreenLyrics.hazzatImage٥}
                                alt="هزات اللحن - الصورة الخامسة"
                                className="block w-full h-auto object-contain m-0 p-0 align-top -mt-[0.5px]"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                            {fullscreenLyrics.hazzatImage٦ && (
                              <img
                                src={fullscreenLyrics.hazzatImage٦}
                                alt="هزات اللحن - الصورة السادسة"
                                className="block w-full h-auto object-contain m-0 p-0 align-top -mt-[0.5px]"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                            {fullscreenLyrics.hazzatImage٧ && (
                              <img
                                src={fullscreenLyrics.hazzatImage٧}
                                alt="هزات اللحن - الصورة السابعة"
                                className="block w-full h-auto object-contain m-0 p-0 align-top -mt-[0.5px]"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                            {fullscreenLyrics.hazzatImage٨ && (
                              <img
                                src={fullscreenLyrics.hazzatImage٨}
                                alt="هزات اللحن - الصورة الثامنة"
                                className="block w-full h-auto object-contain m-0 p-0 align-top -mt-[0.5px]"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                            {fullscreenLyrics.hazzatImage٩ && (
                              <img
                                src={fullscreenLyrics.hazzatImage٩}
                                alt="هزات اللحن - الصورة التاسعة"
                                className="block w-full h-auto object-contain m-0 p-0 align-top -mt-[0.5px]"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                            {fullscreenLyrics.hazzatImage١٠ && (
                              <img
                                src={fullscreenLyrics.hazzatImage١٠}
                                alt="هزات اللحن - الصورة العاشرة"
                                className="block w-full h-auto object-contain m-0 p-0 align-top -mt-[0.5px]"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                          </div>
                        </TransformComponent>
                      </TransformWrapper>
                    </div>
                  </div>
                )}

                <AudioPlayer
                  src={fullscreenAudioUrl}
                  title={fullscreenLyrics.title}
                  subtitle={`${selectedStageLabel} - ${level}`}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
