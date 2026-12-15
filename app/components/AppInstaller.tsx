import { useCallback, useEffect, useRef, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

interface IOSNavigator extends Navigator {
  standalone?: boolean;
}

interface LegacyWindow extends Window {
  MSStream?: unknown;
}

interface EsmoInstallWindow extends Window {
  __esmoDeferredInstallPrompt?: BeforeInstallPromptEvent | null;
  esmoFeatures?: {
    triggerInstallPrompt?: () => boolean | void;
  };
}

type InstallGuide = "ios" | "android" | "desktop" | "browser";

const APP_INSTALLED_KEY = "esmo-erof-app-installed";
// رفض التثبيت: لا يظهر الطلب مرة أخرى أبداً على هذا المتصفح
const INSTALL_DISMISSED_KEY = "esmo-erof-install-dismissed";
// تم عرض الطلب مرة واحدة: لا يظهر مرة أخرى تلقائياً
const INSTALL_SHOWN_KEY = "esmo-erof-install-shown";
// حدث يُطلق عند فتح أول لحن — إشارة تفاعل المستخدم
const MELODY_OPENED_EVENT = "esmo-melody-opened";
// حدث يُطلق عند إغلاق اللحن — الشاشة الكاملة تحجب الشريط، فننتظر خروج المستخدم منها
const MELODY_CLOSED_EVENT = "esmo-melody-closed";
// أو بعد هذه المدة من التصفح دون فتح لحن
const ENGAGEMENT_DELAY_MS = 30_000;

function isStandaloneDisplayMode() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as IOSNavigator).standalone === true
  );
}

function isIOSDevice() {
  return (
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) &&
    !(window as LegacyWindow).MSStream
  );
}

function getInstallGuide(): InstallGuide {
  const ua = navigator.userAgent;

  if (isIOSDevice()) return "ios";
  if (/Android/i.test(ua)) return "android";
  if (/Windows|Macintosh|Mac OS X|Linux|CrOS/i.test(ua)) return "desktop";

  return "browser";
}

function readFlag(key: string) {
  try {
    return localStorage.getItem(key) === "true";
  } catch {
    return false;
  }
}

function writeFlag(key: string) {
  try {
    localStorage.setItem(key, "true");
  } catch {
    // التخزين قد يكون مغلقاً؛ يبقى الحفظ داخل الجلسة الحالية فقط
  }
}

function getKnownInstalled() {
  return readFlag(APP_INSTALLED_KEY);
}

function setKnownInstalled() {
  writeFlag(APP_INSTALLED_KEY);
}

const GUIDE_HINT: Record<InstallGuide, string> = {
  ios: 'من Safari: اضغط زر المشاركة ← "إضافة إلى الشاشة الرئيسية" ← "إضافة".',
  android: 'من قائمة Chrome: اختر "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية".',
  desktop:
    'استخدم أيقونة التثبيت في شريط العنوان أو قائمة المتصفح ثم اختر "Install app".',
  browser:
    'من قائمة المتصفح اختر "تثبيت التطبيق" أو "Add to Home screen".',
};

export function AppInstaller() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [guide, setGuide] = useState<InstallGuide | null>(null);
  const [showHint, setShowHint] = useState(false);
  const hasRevealedRef = useRef(false);
  const hasEngagedRef = useRef(false);
  const isMelodyOpenRef = useRef(false);

  const dismiss = useCallback(() => {
    writeFlag(INSTALL_DISMISSED_KEY);
    setShowHint(false);
    setIsVisible(false);
  }, []);

  const handleInstall = useCallback(async () => {
    if (!deferredPrompt) {
      const fallbackPrompt = (window as EsmoInstallWindow).esmoFeatures
        ?.triggerInstallPrompt;

      if (fallbackPrompt && fallbackPrompt()) return;

      setShowHint(true);
      return;
    }

    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;

      (window as EsmoInstallWindow).__esmoDeferredInstallPrompt = null;
      setDeferredPrompt(null);

      if (outcome === "accepted") {
        setKnownInstalled();
        setIsInstalled(true);
        setIsVisible(false);
        return;
      }

      setShowHint(true);
    } catch {
      (window as EsmoInstallWindow).__esmoDeferredInstallPrompt = null;
      setDeferredPrompt(null);
      setShowHint(true);
    }
  }, [deferredPrompt]);

  useEffect(() => {
    if (isStandaloneDisplayMode() || getKnownInstalled()) {
      if (isStandaloneDisplayMode()) setKnownInstalled();
      setIsInstalled(true);
      return;
    }

    // عرض مرة واحدة فقط لكل متصفح، ولا يعود بعد الرفض
    if (readFlag(INSTALL_DISMISSED_KEY) || readFlag(INSTALL_SHOWN_KEY)) return;

    const currentGuide = getInstallGuide();

    // على الكمبيوتر لا يظهر الطلب إطلاقاً
    if (currentGuide === "desktop") return;

    setGuide(currentGuide);

    const cachedPrompt = (window as EsmoInstallWindow)
      .__esmoDeferredInstallPrompt;
    if (cachedPrompt) setDeferredPrompt(cachedPrompt);

    // لا يظهر عند الوصول: ينتظر تفاعلاً حقيقياً من المستخدم،
    // ولا يظهر فوق شاشة اللحن المفتوحة (تلك الشاشة تغطي كل المحتوى)
    const reveal = () => {
      if (!hasEngagedRef.current || isMelodyOpenRef.current) return;
      if (hasRevealedRef.current) return;
      hasRevealedRef.current = true;
      writeFlag(INSTALL_SHOWN_KEY);
      setIsVisible(true);
    };

    const showTimer = setTimeout(() => {
      hasEngagedRef.current = true;
      reveal();
    }, ENGAGEMENT_DELAY_MS);

    const handleMelodyOpened = () => {
      hasEngagedRef.current = true;
      isMelodyOpenRef.current = true;
    };

    const handleMelodyClosed = () => {
      isMelodyOpenRef.current = false;
      reveal();
    };

    const handleCapturedBeforeInstallPrompt = () => {
      const prompt = (window as EsmoInstallWindow).__esmoDeferredInstallPrompt;
      if (prompt) setDeferredPrompt(prompt);
    };

    const handleAppInstalled = () => {
      setKnownInstalled();
      setIsInstalled(true);
      setIsVisible(false);
      setDeferredPrompt(null);
      (window as EsmoInstallWindow).__esmoDeferredInstallPrompt = null;
    };

    window.addEventListener(MELODY_OPENED_EVENT, handleMelodyOpened);
    window.addEventListener(MELODY_CLOSED_EVENT, handleMelodyClosed);
    window.addEventListener("beforeinstallprompt", handleCapturedBeforeInstallPrompt);
    window.addEventListener(
      "esmo-beforeinstallprompt",
      handleCapturedBeforeInstallPrompt,
    );
    window.addEventListener("appinstalled", handleAppInstalled);
    window.addEventListener("esmo-appinstalled", handleAppInstalled);

    return () => {
      clearTimeout(showTimer);
      window.removeEventListener(MELODY_OPENED_EVENT, handleMelodyOpened);
      window.removeEventListener(MELODY_CLOSED_EVENT, handleMelodyClosed);
      window.removeEventListener(
        "beforeinstallprompt",
        handleCapturedBeforeInstallPrompt,
      );
      window.removeEventListener(
        "esmo-beforeinstallprompt",
        handleCapturedBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
      window.removeEventListener("esmo-appinstalled", handleAppInstalled);
    };
  }, []);

  if (isInstalled || !isVisible) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[70] px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
      dir="rtl"
    >
      <div
        role="region"
        aria-label="تثبيت التطبيق"
        className="
          pointer-events-auto mx-auto w-full max-w-xl overflow-hidden
          rounded-2xl border border-[#f59e0b]/35
          bg-[linear-gradient(150deg,rgba(15,32,72,0.98),rgba(4,11,29,0.98))]
          px-3 py-3 text-white
          shadow-[0_18px_45px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.08)]
          backdrop-blur-xl
          sm:px-4
          animate-fade-up
        "
      >
        <div className="flex items-center gap-3">
          <img
            src="/photos/icon-172.png"
            alt=""
            width="40"
            height="40"
            className="h-10 w-10 rounded-xl ring-1 ring-[#f59e0b]/30"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[0.58rem] font-bold uppercase tracking-[0.2em] text-[#f6c66b]/80">
              Coptic Hymns
            </p>
            <p className="truncate text-sm font-bold leading-6 text-white">
              ثبّت التطبيق على جهازك
            </p>
          </div>
        </div>

        {showHint && guide ? (
          <p className="mt-2 rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-[0.7rem] font-medium leading-5 text-white/75">
            {GUIDE_HINT[guide]}
          </p>
        ) : null}

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            data-pwa-install
            onClick={handleInstall}
            className="
              flex flex-1 items-center justify-center gap-2 rounded-xl
              bg-[linear-gradient(135deg,#f6c66b,#e0a02a)]
              px-3 py-2.5 text-sm font-black text-[#0b1a3a]
              shadow-[0_10px_24px_rgba(224,160,42,0.32)]
              transition active:scale-[0.98]
              hover:brightness-105
              focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f6c66b]
            "
            aria-label="تحميل التطبيق"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden
            >
              <path
                d="M12 3v11m0 0 4-4m-4 4-4-4"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>تحميل التطبيق</span>
          </button>

          <button
            type="button"
            onClick={dismiss}
            className="
              flex-1 rounded-xl border border-white/25 bg-white/[0.06]
              px-3 py-2.5 text-sm font-bold text-white/85
              transition hover:bg-white/12 hover:text-white active:scale-[0.98]
              focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40
            "
          >
            مش دلوقتي
          </button>
        </div>
      </div>
    </div>
  );
}
