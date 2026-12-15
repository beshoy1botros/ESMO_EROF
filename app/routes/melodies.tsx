import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import Header from "../components/Header";
import Footer from "../components/Footer";
import LazyVideo from "../components/LazyVideo";
import AudioPlayer from "../components/AudioPlayer";
import {
  getLevelsForStage,
  mapArabicToEnglishLevel,
} from "../utils/stageUtils";
import {
  StageKey,
  loadStageVideos,
  stageVideoUrls,
} from "../data/melodiesData";
import type { Video, LevelVideos } from "../data/melodiesData";
import "../styles/melodies.css";
import "../styles/mobile-improvements.css";
import { prewarmVideos } from "../utils/swClient";
import {
  clearSessionState,
  loadSessionState,
  saveSessionState,
} from "../utils/sessionState";
import { useBackHandler } from "../hooks/useBackHandler";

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

function getVideoUrl(
  video: Video,
  stage: StageKey,
  stageData: LevelVideos,
  level: string,
): string | undefined {
  const englishLevel = mapArabicToEnglishLevel(level);
  if (!englishLevel) return undefined;

  const stageUrls = stageVideoUrls[stage];
  if (!stageUrls || !(englishLevel in stageUrls)) return undefined;

  const urls = stageUrls[englishLevel as keyof typeof stageUrls];
  if (!urls) return undefined;

  const levelVideos = stageData[englishLevel];
  if (!levelVideos) return undefined;

  const index = levelVideos.findIndex((v) => v.id === video.id);
  return urls[index] || undefined;
}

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

const PLACEHOLDER_AUDIO_URL = "https://cdn.example.com/melodies/placeholder.mp3";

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

  const [isHazzatZoomed, setIsHazzatZoomed] = useState(false);
  const [showVideoInModal, setShowVideoInModal] = useState(false);
  const [videoTime, setVideoTime] = useState<Record<string, number>>({});

  const [showControlsPanel, setShowControlsPanel] = useState(false);
  const [showLanguageBar, setShowLanguageBar] = useState(true);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);

  // ====== حالة تحريك الفيديو ======
  const [videoPosition, setVideoPosition] = useState({ x: 24, y: 24 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [, setWasJustDragging] = useState(false);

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
          setShowLanguageBar(scrollTop <= 8);
        });
      });
    }
  }, [stage, level, stageData, videos]);

  const filteredVideos = videos;

  const getCurrentVideoUrl = useCallback(
    (video: Video): string | undefined => {
      if (!stage || !stageData || !level) return undefined;
      return getVideoUrl(video, stage, stageData, level);
    },
    [level, stage, stageData],
  );

  // ====== useEffect لتحميل الفيديوهات وصور الهزات مسبقاً ======
  // يتم التحميل عند اختيار المرحلة أو المستوى أو تغير الفيديوهات
  useEffect(() => {
    if (!stage || !stageData) return;
    const allUrlsToPrewarm: string[] = [];

    // 1. جمع صور الهزات للمرحلة (فقط إذا لم يتم تحميلها من قبل في هذه الجلسة للمرحلة الحالية)
    Object.values(stageData).forEach((levelVideos: Video[] | undefined) => {
      levelVideos?.forEach((video) => {
        allUrlsToPrewarm.push(...getHazzatImages(video));
      });
    });

    // 2. جمع فيديوهات المستوى الحالي
    if (level && videos.length > 0) {
      videos.forEach((v) => {
        const url = getCurrentVideoUrl(v);
        if (url) allUrlsToPrewarm.push(url);
      });
    }

    // إرسال الكل في طلب واحد للـ SW
    if (allUrlsToPrewarm.length > 0) {
      // إزالة التكرار وفلترة الروابط التي تم طلبها بالفعل في هذه الجلسة
      const uniqueUrls = [...new Set(allUrlsToPrewarm)];
      const newUrls = uniqueUrls.filter(
        (url) => !lastPrewarmedUrls.current.has(url),
      );

      if (newUrls.length > 0) {
        console.log(
          `[Melodies] طلب تخزين مسبق لـ ${newUrls.length} مورد جديد (من أصل ${uniqueUrls.length})`,
          { stage, level },
        );
        newUrls.forEach((url) => lastPrewarmedUrls.current.add(url));
        prewarmVideos(newUrls);
      }
    }
  }, [getCurrentVideoUrl, level, stage, stageData, videos]);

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

  // ====== Memoized handlers for performance ======
  const handleStageChange = useCallback((newStage: StageKey) => {
    setStage(newStage);
    setLevel(newStage === StageKey.WeddingOfCana ? "الأول" : "");
    setFullscreenLyrics(null);
    setShowVideoInModal(false);
    pendingRestoreRef.current = null;
    clearSessionState(STORAGE_KEYS.hymn);
    clearSessionState(STORAGE_KEYS.lyricsScroll);
  }, []);

  const handleLevelChange = useCallback((newLevel: string) => {
    setLevel(newLevel);
    pendingRestoreRef.current = null;
  }, []);

  const handleLyricsScroll = useCallback(
    (event: React.UIEvent<HTMLDivElement>) => {
      const scrollTop = event.currentTarget.scrollTop;
      setShowLanguageBar(scrollTop <= 8);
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
    setShowVideoInModal(false);
    setIsMinimized(false);
    setIsVideoPlaying(false);
    setShowControlsPanel(false);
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

  // ====== دوال تحريك الفيديو ======
  const handleDragStart = (e: React.MouseEvent | React.TouchEvent) => {
    if (!("touches" in e)) {
      e.preventDefault();
    }
    e.stopPropagation();

    const clientX =
      "touches" in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY =
      "touches" in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;

    setDragOffset({
      x: clientX - videoPosition.x,
      y: clientY - videoPosition.y,
    });
    setIsDragging(true);
  };

  const handleDragMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDragging) return;

    if (!("touches" in e)) {
      e.preventDefault();
    }
    e.stopPropagation();

    const clientX =
      "touches" in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY =
      "touches" in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;

    const newX = clientX - dragOffset.x;
    const newY = clientY - dragOffset.y;

    const videoWidth = isMinimized
      ? 64
      : Math.min(window.innerWidth * 0.85, 320);
    const videoHeight = isMinimized ? 64 : 180;

    const padding = 10;
    const maxX = window.innerWidth - videoWidth - padding;
    const maxY = window.innerHeight - videoHeight - padding;

    setVideoPosition({
      x: Math.max(padding, Math.min(newX, maxX)),
      y: Math.max(padding, Math.min(newY, maxY)),
    });
  };

  const handleDragEnd = () => {
    if (isDragging) {
      setWasJustDragging(true);
      setTimeout(() => setWasJustDragging(false), 100);
    }
    setIsDragging(false);
  };

  const handleExpandVideo = () => {
    if (!isMinimized) return;
    if (isDragging) return;

    const videoWidth = Math.min(window.innerWidth * 0.85, 320);
    const videoHeight = 180;
    const padding = 10;

    let newX = videoPosition.x;
    let newY = videoPosition.y;

    const maxX = window.innerWidth - videoWidth - padding;
    const maxY = window.innerHeight - videoHeight - padding;

    if (newX > maxX) newX = maxX;
    if (newY > maxY) newY = maxY;

    if (newX !== videoPosition.x || newY !== videoPosition.y) {
      setVideoPosition({ x: newX, y: newY });
    }

    setIsMinimized(false);
  };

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
  const fullscreenVideoUrl = fullscreenLyrics
    ? getCurrentVideoUrl(fullscreenLyrics)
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
            {/* Stage Selection */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 mb-10">
              {[
                { key: StageKey.Kindergarten, label: "حضانة" },
                { key: StageKey.FirstSecond, label: "أولى و ثانية" },
                { key: StageKey.ThirdFourth, label: "ثالثة و رابعة" },
                { key: StageKey.FifthSixth, label: "خامسة و سادسة" },
                { key: StageKey.Middle, label: "إعدادي" },
                { key: StageKey.High, label: "ثانوي" },
                { key: StageKey.University, label: "جامعة" },
                { key: StageKey.Servants, label: "خدام وخادمات" },
                { key: StageKey.WeddingOfCana, label: "عرس قانا الجليل" },
              ].map((item) => (
                <button
                  key={item.key}
                  onClick={() => handleStageChange(item.key)}
                  className={`p-4 rounded-xl border-2 transition-all font-bold ${
                    stage === item.key
                      ? "bg-blue-600 border-blue-400 shadow-lg scale-95"
                      : "bg-gray-900 border-gray-800 hover:border-gray-600"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* اختيار المستوى - مخفي لعرس قانا الجليل */}
            {stage && stage !== StageKey.WeddingOfCana && (
              <div className="flex flex-wrap gap-4 mb-10 justify-center animate-in fade-in zoom-in duration-300">
                {levels.map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => handleLevelChange(lvl)}
                    className={`px-10 py-3 rounded-full border-2 font-bold transition-all ${
                      level === lvl
                        ? "bg-green-600 border-green-400"
                        : "bg-gray-800 border-gray-700"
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
                    {index + 1}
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

                      {/* --- قسم حجم الخط --- */}
                      <div
                        className="
                        flex flex-col gap-3
                        [@media(orientation:landscape)]:flex-shrink-0
                        [@media(orientation:landscape)]:min-w-[140px]
                      "
                      >
                        <label className="text-[11px] uppercase tracking-widest text-blue-400 font-bold px-1">
                          حجم الخط
                        </label>
                        <div className="font-size-control">
                          <span className="font-size-control__small">A-</span>
                          <input
                            type="range"
                            min="10"
                            max={maxFontSize}
                            value={fontSize}
                            onChange={(event) => setFontSize(Number(event.target.value))}
                            aria-label="حجم خط كلمات اللحن"
                          />
                          <span className="font-size-control__large">A+</span>
                        </div>
                        <p className="text-center text-xs text-gray-400">معاينة حجم الخط: {fontSize}px</p>
                      </div>

                      {/* --- قسم اللغات --- */}
                      <div
                        className="
                        flex flex-col gap-3 flex-1
                        [@media(orientation:landscape)]:min-w-[170px]
                        hidden
                      "
                      >
                        <label className="text-[11px] uppercase tracking-widest text-emerald-400 font-bold px-1">
                          اللغات المفعلة
                        </label>
                        <div className="grid grid-cols-1 gap-2">
                          {[
                            {
                              state: showArabic,
                              setter: setShowArabic,
                              label: "اللغة العربية",
                              activeClass:
                                "bg-blue-600/20 border-blue-500/50 text-blue-400 shadow-[inset_0_0_20px_rgba(0,0,0,0.2)]",
                              dotClass:
                                "bg-blue-400 shadow-[0_0_8px_rgba(59,130,246,0.5)]",
                            },
                            {
                              state: showCopticArabic,
                              setter: setShowCopticArabic,
                              label: "قبطي معرَّب",
                              activeClass:
                                "bg-emerald-600/20 border-emerald-500/50 text-emerald-400 shadow-[inset_0_0_20px_rgba(0,0,0,0.2)]",
                              dotClass:
                                "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]",
                            },
                            {
                              state: showCoptic,
                              setter: setShowCoptic,
                              label: "اللغة القبطية",
                              activeClass:
                                "bg-indigo-600/20 border-indigo-500/50 text-indigo-400 shadow-[inset_0_0_20px_rgba(0,0,0,0.2)]",
                              dotClass:
                                "bg-indigo-400 shadow-[0_0_8px_rgba(129,140,248,0.5)]",
                            },
                          ].map((lang) => (
                            <button
                              key={lang.label}
                              onClick={() => lang.setter(!lang.state)}
                              className={`flex items-center justify-between px-4 py-2.5 rounded-xl font-bold text-xs transition-all duration-300 border ${
                                lang.state
                                  ? lang.activeClass
                                  : "bg-gray-800/40 border-gray-700/50 text-gray-500 hover:bg-gray-800 hover:border-gray-600"
                              }`}
                            >
                              <span>{lang.label}</span>
                              <div
                                className={`w-2 h-2 rounded-full transition-all duration-300 ${
                                  lang.state ? lang.dotClass : "bg-gray-700"
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>

                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              {/* نهاية حاوية الترس */}

              {/* زر تشغيل الفيديو المدمج */}
              {false && fullscreenVideoUrl && (
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setShowVideoInModal((prev) => !prev)}
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                      showVideoInModal
                        ? "bg-red-600/20 border-red-500/50 text-red-400 shadow-[0_0_15px_rgba(239,68,68,0.2)]"
                        : "bg-blue-600/20 border-blue-500/50 text-blue-400 shadow-[0_0_15px_rgba(59,130,246,0.2)]"
                    } border active:scale-90`}
                    title={showVideoInModal ? "إخفاء الفيديو" : "تشغيل اللحن"}
                  >
                    <span className="text-base">
                      {showVideoInModal ? "✕" : "▶️"}
                    </span>
                  </button>
                </div>
              )}
            </div>

            <div className="hymn-modal-heading">
              <p className="hymn-modal-heading__stage">
                {selectedStageLabel} - {level}
              </p>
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
          {/* ============================================================
              نهاية الهيدر
          ============================================================ */}

          <div
            className={`hymn-language-underbar ${showLanguageBar ? "" : "hymn-language-underbar--hidden"}`}
            aria-hidden={!showLanguageBar}
            inert={!showLanguageBar || undefined}
          >
            <div className="language-switcher" aria-label="اختيار لغات اللحن">
              {[
                { label: "قبطي", tone: "coptic", state: showCoptic, setter: setShowCoptic },
                { label: "قبطي معرب", tone: "coptic-arabic", state: showCopticArabic, setter: setShowCopticArabic },
                { label: "عربي", tone: "arabic", state: showArabic, setter: setShowArabic },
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
                  className={`language-switcher__button language-switcher__button--${language.tone} ${language.state ? "is-active" : "is-off"} ${language.state && visibleColumns === 1 ? "is-required" : ""}`}
                >
                  {language.label}
                  <span className="language-check" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>

          <div className="relative flex flex-1 overflow-hidden">
            <div
              ref={lyricsScrollRef}
              className="hymn-scroll-area flex-1 overflow-y-auto bg-gray-950 p-2 md:p-6 relative scroll-smooth"
              onScroll={handleLyricsScroll}
            >
              <div className="w-full max-w-7xl mx-auto">
                <AnimatePresence mode="popLayout">
                  {showVideoInModal &&
                    fullscreenVideoUrl &&
                    fullscreenLyrics && (
                      <motion.div
                        layout
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{
                          opacity: 0,
                          scale: 0.5,
                          transition: { duration: 0.2 },
                        }}
                        transition={{
                          type: "spring",
                          damping: 30,
                          stiffness: 150,
                        }}
                        className={`fixed z-[60] shadow-2xl ${
                          isMinimized
                            ? "w-16 h-16 rounded-full cursor-pointer overflow-hidden border-2 border-blue-500 hover:scale-110 transition-all duration-300"
                            : "w-[70vw] max-w-[320px] md:max-w-[400px]"
                        } ${
                          isMinimized
                            ? isVideoPlaying
                              ? "animate-video-pulse-active"
                              : "animate-video-pulse-paused"
                            : ""
                        }`}
                        style={{
                          left: videoPosition.x,
                          top: videoPosition.y,
                          transition: isDragging ? "none" : "all 0.3s ease",
                          cursor: isDragging
                            ? "grabbing"
                            : isMinimized
                              ? "pointer"
                              : "grab",
                        }}
                        onMouseDown={handleDragStart}
                        onMouseMove={handleDragMove}
                        onMouseUp={handleDragEnd}
                        onMouseLeave={handleDragEnd}
                        onTouchStart={handleDragStart}
                        onTouchMove={handleDragMove}
                        onTouchEnd={handleDragEnd}
                        onClick={handleExpandVideo}
                        onTap={handleExpandVideo}
                      >
                        <div
                          className={`relative rounded-2xl overflow-hidden border border-blue-500/30 bg-black shadow-[0_0_30px_rgba(0,0,0,0.5)] group ${
                            isMinimized ? "aspect-square" : "aspect-video"
                          }`}
                        >
                          {!isMinimized && (
                            <div
                              className={`absolute top-2 right-2 z-20 opacity-50 hover:opacity-80 transition-opacity cursor-move ${
                                isDragging ? "opacity-80" : ""
                              }`}
                              title="اسحب لتحريك الفيديو"
                            >
                              <svg
                                className="w-5 h-5 text-white/70"
                                fill="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path d="M11 18c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2zm-2-8c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm6 4c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
                              </svg>
                            </div>
                          )}
                          <div
                            className={`w-full h-full ${
                              isMinimized
                                ? "absolute opacity-0 pointer-events-none"
                                : "block"
                            }`}
                          >
                            <LazyVideo
                              key={fullscreenLyrics.id}
                              src={fullscreenVideoUrl}
                              title={fullscreenLyrics.title}
                              startTime={videoTime[fullscreenLyrics.id] || 0}
                              onTimeUpdate={(time) =>
                                setVideoTime((prev) => ({
                                  ...prev,
                                  [fullscreenLyrics.id]: time,
                                }))
                              }
                              onPlayChange={setIsVideoPlaying}
                            />
                          </div>

                          {!isMinimized ? (
                            <>
                              <div className="absolute top-2 left-2 flex gap-2 z-10">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setIsMinimized(true);
                                  }}
                                  className="w-10 h-10 md:w-8 md:h-8 rounded-full bg-blue-600/80 md:bg-blue-600/60 backdrop-blur-md flex items-center justify-center text-white border border-white/20 hover:bg-blue-600/80 transition-colors"
                                  title="تصغير"
                                >
                                  <svg
                                    className="w-5 h-5 md:w-4 md:h-4"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth={2}
                                      d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                                    />
                                  </svg>
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setShowVideoInModal(false);
                                  }}
                                  className="w-10 h-10 md:w-8 md:h-8 rounded-full bg-red-600/80 md:bg-red-600/60 backdrop-blur-md flex items-center justify-center text-white border border-white/20 hover:bg-red-600/80 transition-colors"
                                  title="إغلاق"
                                >
                                  <svg
                                    className="w-5 h-5 md:w-4 md:h-4"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth={2}
                                      d="M6 18L18 6M6 6l12 12"
                                    />
                                  </svg>
                                </button>
                              </div>
                            </>
                          ) : (
                            <div
                              className={`w-full h-full flex items-center justify-center transition-colors duration-300 ${
                                isVideoPlaying
                                  ? "bg-blue-600/30"
                                  : "bg-gray-800/80 grayscale"
                              }`}
                            >
                              <span
                                className={`text-2xl transition-transform duration-300 ${
                                  isVideoPlaying
                                    ? "scale-110"
                                    : "scale-90 opacity-50"
                                }`}
                              >
                                {isVideoPlaying ? "🎶" : "▶️"}
                              </span>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                </AnimatePresence>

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
                                "--font-size": `${fontSize + 3}px`,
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
                      <h3 className="text-2xl font-bold text-center text-yellow-400 flex items-center justify-center gap-3">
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

                <AudioPlayer src={PLACEHOLDER_AUDIO_URL} />
              </div>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
