import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import Header from "../components/Header";
import Footer from "../components/Footer";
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
import LyricsModal from "../components/LyricsModal";
import { buildMelodyRows } from "../utils/lyricsRows";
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

  // صفوف شاشة اللحن — الشكل نفسه في LyricsModal
  const lyricRows = useMemo(
    () => (fullscreenLyrics ? buildMelodyRows(fullscreenLyrics) : []),
    [fullscreenLyrics],
  );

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
      <LyricsModal
        lyrics={fullscreenLyrics}
        audioUrl={fullscreenAudioUrl}
        audioSubtitle={`${selectedStageLabel} - ${level}`}
        rows={lyricRows}
        renderHtml
        fontSize={fontSize}
        setFontSize={setFontSize}
        maxFontSize={maxFontSize}
        visibleColumns={visibleColumns}
        showArabic={showArabic}
        setShowArabic={setShowArabic}
        showCoptic={showCoptic}
        setShowCoptic={setShowCoptic}
        showCopticArabic={showCopticArabic}
        setShowCopticArabic={setShowCopticArabic}
        showControlsPanel={showControlsPanel}
        setShowControlsPanel={setShowControlsPanel}
        controlsPanelRef={controlsPanelRef}
        isHazzatZoomed={isHazzatZoomed}
        setIsHazzatZoomed={setIsHazzatZoomed}
        onClose={closeLyricsModal}
        onScroll={handleLyricsScroll}
        scrollRef={lyricsScrollRef}
        stageLabel={`${selectedStageLabel} - ${level}`}
        pickerOpen={modalPickerOpen}
        setPickerOpen={setModalPickerOpen}
        stageGridClass="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 mb-3"
        stageItems={STAGE_CARDS}
        selectedStageKey={stage}
        onPickStage={(key) => handleStageChange(key as StageKey)}
        cardSpanClass={getStageCardSpan}
        levels={stage === StageKey.WeddingOfCana ? [] : levels}
        selectedLevel={level}
        onPickLevel={handleLevelChange}
        hazzatImagesCount={hazzatImagesCount}
        isIOS={isIOS}
      />

      <Footer />
    </div>
  );
}
