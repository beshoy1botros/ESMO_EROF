import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  Link,
  useBlocker,
  useLocation,
} from "react-router";

import type { BlockerFunction } from "react-router";
import type { Route } from "./+types/root";
import { useCallback, useEffect, useState } from "react";
import {
  getOverlayStackSize,
  isBackPress,
  isRootBackInterceptActive,
  popOverlayHandler,
  pushRootBackIntercept,
  syncHistoryTracker,
} from "./utils/backButton";
import { AppInstaller } from "./components/AppInstaller";
import { OfflineManager } from "./components/OfflineManager";
import { UpdateToast, useUpdateToast } from "./components/UpdateToast";
import {
  registerSW,
  requestPersistentStorage,
  subscribeSWEvents,
} from "./utils/swClient";
import "./app.css";
import "./styles/mobile-improvements.css";
import "./styles/mobile-advanced.css";

export const links: Route.LinksFunction = () => [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
  {
    rel: "preconnect",
    href: "https://pub-25e727cf0c0e49799268f333275e7cf2.r2.dev",
  },
  {
    rel: "canonical",
    href: "https://esmo-erof.vercel.app",
  },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+Coptic&family=Noto+Sans+Arabic:wght@400;700&display=swap",
  },
  {
    rel: "shortcut icon",
    href: "/photos/favicon.ico",
    type: "image/x-icon",
  },
  {
    rel: "icon",
    href: "/photos/favicon-96x96.png",
    type: "image/png",
    sizes: "96x96",
  },
  {
    rel: "apple-touch-icon",
    href: "/photos/apple-touch.png",
  },
  {
    rel: "manifest",
    href: "/manifest.json",
  },
];

export function meta() {
  return [
    {
      title: "ألحان مهرجان الكرازة لإيبارشية الشرقية ومدينة العاشر من رمضان",
    },
    { name: "og:site_name", content: "Coptic Hymns" },
    { charset: "utf-8" },
    {
      name: "viewport",
      content:
        "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover",
    },
    { name: "theme-color", content: "#1e3a8a" },
    { name: "mobile-web-app-capable", content: "yes" },
    { name: "apple-mobile-web-app-capable", content: "yes" },
    {
      name: "apple-mobile-web-app-status-bar-style",
      content: "black-translucent",
    },
    { name: "apple-mobile-web-app-title", content: "Coptic Hymns" },
    {
      name: "application-name",
      content: "Coptic Hymns",
    },
    { name: "format-detection", content: "telephone=no" },
    { name: "msapplication-tap-highlight", content: "no" },
    { name: "msapplication-TileColor", content: "#1e3a8a" },
    { name: "msapplication-TileImage", content: "/photos/icon-512.png" },
    { name: "android-app-link", content: "https://esmo-erof.vercel.app" },
    {
      name: "description",
      content:
        "Coptic Hymns - التطبيق الرسمي لألحان مهرجان الكرازة لإيبارشية الشرقية ومدينة العاشر من رمضان. تعلم الألحان القبطية الأرثوذكسية وطقوسها الكنسية بسهولة.",
    },
    {
      name: "keywords",
      content:
        "Coptic Hymns, ألحان مهرجان الكرازة, إيبارشية الشرقية, العاشر من رمضان, ألحان قبطية, تعليم ألحان, الكنيسة القبطية الأرثوذكسية, Coptic chants, Orthodox liturgy",
    },
    { name: "author", content: "Coptic Hymns" },
    { name: "robots", content: "index, follow" },
    {
      property: "og:title",
      content: "Coptic Hymns",
    },
    {
      property: "og:description",
      content:
        "Learn Coptic Orthodox hymns with the best educational app. Discover the beauty of Coptic liturgical chants.",
    },
    { property: "og:type", content: "website" },
    { property: "og:url", content: "https://esmo-erof.vercel.app" },
    {
      property: "og:image",
      content: "https://esmo-erof.vercel.app/photos/icon-512.png",
    },
    { name: "twitter:card", content: "summary_large_image" },
    {
      name: "twitter:title",
      content: "Coptic Hymns",
    },
    {
      name: "twitter:description",
      content:
        "Learn Coptic Orthodox hymns with the best educational app. Discover the beauty of Coptic liturgical chants.",
    },
    {
      name: "twitter:image",
      content: "https://esmo-erof.vercel.app/photos/icon-512.png",
    },
    { property: "al:ios:url", content: "https://esmo-erof.vercel.app" },
    { property: "al:ios:app_name", content: "Coptic Hymns" },
    { property: "al:android:url", content: "https://esmo-erof.vercel.app" },
    { property: "al:android:app_name", content: "Coptic Hymns" },
  ];
}

export function Layout({ children }: { children: React.ReactNode }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Coptic Hymns",
    alternateName: "ألحان مهرجان الكرازة - إيبارشية الشرقية والعاشر من رمضان",
    url: "https://esmo-erof.vercel.app",
    image: "https://esmo-erof.vercel.app/photos/icon-512.png",
    description:
      "تطبيق تعليمي متخصص في الألحان القبطية الأرثوذكسية وطقوسها الكنسية، يخدم إيبارشية الشرقية ومدينة العاشر من رمضان.",
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web, Android, iOS",
    author: {
      "@type": "Organization",
      name: "إيبارشية الشرقية والعاشر من رمضان",
      url: "https://esmo-erof.vercel.app",
    },
    publisher: {
      "@type": "Organization",
      name: "Coptic Hymns",
    },
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "EGP",
    },
  };

  return (
    <html lang="ar" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var root = document.documentElement;
                  root.style.setProperty('--safe-area-top', 'env(safe-area-inset-top)');
                  root.style.setProperty('--safe-area-bottom', 'env(safe-area-inset-bottom)');
                  root.style.setProperty('--safe-area-left', 'env(safe-area-inset-left)');
                  root.style.setProperty('--safe-area-right', 'env(safe-area-inset-right)');
                  if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
                    root.style.setProperty('--theme-color', '#0f172a');
                    root.classList.add('dark');
                  } else {
                    root.style.setProperty('--theme-color', '#ffffff');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                window.__esmoDeferredInstallPrompt = null;
                window.addEventListener('beforeinstallprompt', function(event) {
                  event.preventDefault();
                  window.__esmoDeferredInstallPrompt = event;
                  window.dispatchEvent(new Event('esmo-beforeinstallprompt'));
                });
                window.addEventListener('appinstalled', function() {
                  window.__esmoDeferredInstallPrompt = null;
                  try {
                    localStorage.setItem('esmo-erof-app-installed', 'true');
                  } catch (e) {}
                  window.dispatchEvent(new Event('esmo-appinstalled'));
                });
              })();
            `,
          }}
        />
        <Meta />
        <Links />
      </head>
      <body suppressHydrationWarning>
        {children}
        <ScrollRestoration />
        <Scripts />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                function loadMobileFeatures() {
                  var script = document.createElement('script');
                  script.src = '/scripts/mobile-features.js';
                  script.async = true;
                  document.head.appendChild(script);
                }
                if ('requestIdleCallback' in window) {
                  requestIdleCallback(loadMobileFeatures);
                } else {
                  setTimeout(loadMobileFeatures, 1000);
                }
              })();
            `,
          }}
        />
      </body>
    </html>
  );
}

export default function App() {
  const location = useLocation();
  const [showExitDialog, setShowExitDialog] = useState(false);
  const { visible: updateToastVisible, show: showUpdateToast } =
    useUpdateToast(2000);

  // ====== مزامنة متتبع السجل + إدخال الخروج المميز في الصفحة الرئيسية ======
  // في أول إدخال بالسجل لا يُطلق المتصفح حدث JS عند ضغط الرجوع،
  // لذلك نُضيف إدخالاً مميزاً بنفس الـ URL ليصبح للضغطة حدث POP قابلاً للاعتراض
  useEffect(() => {
    syncHistoryTracker();
    if (location.pathname === "/" && !isRootBackInterceptActive()) {
      pushRootBackIntercept();
    }
  }, [location]);

  // ====== حظر ضغطة الرجوع: عنصر مفتوح أولاً، أو تأكيد الخروج في Home ======
  const shouldBlockBack: BlockerFunction = useCallback(
    ({ historyAction }) =>
      historyAction === "POP" &&
      (getOverlayStackSize() > 0 ||
        (isRootBackInterceptActive() && isBackPress())),
    [],
  );

  const blocker = useBlocker(shouldBlockBack);

  useEffect(() => {
    if (blocker.state !== "blocked") return;

    const closeTopOverlay = popOverlayHandler();
    if (closeTopOverlay) {
      closeTopOverlay();
      blocker.reset();
      return;
    }

    setShowExitDialog(true);
  }, [blocker]);

  const handleExitDialogCancel = useCallback(() => {
    setShowExitDialog(false);
    if (blocker.state === "blocked") {
      blocker.reset();
    }
  }, [blocker]);

  // منصة الويب/PWA لا توفر واجهة برمجية رسمية لإغلاق التطبيق المثبت،
  // لذلك يقتصر "خروج" على إغلاق نافذة التأكيد — ويُغلق التطبيق فعلياً
  // عبر زر الرجوع/قائمة التطبيقات الأخيرة في النظام
  const handleExitDialogConfirm = useCallback(() => {
    setShowExitDialog(false);
    if (blocker.state === "blocked") {
      blocker.reset();
    }
  }, [blocker]);

  useEffect(() => {
    async function initializePwaRuntime() {
      try {
        if (
          navigator.storage?.persisted &&
          (await navigator.storage.persisted())
        ) {
          console.log("[App] التخزين الدائم مفعّل مسبقاً ✓");
        } else {
          await requestPersistentStorage();
        }
      } catch (err) {
        console.warn("[App] فشل طلب التخزين الدائم:", err);
      }

      await registerSW({});
    }

    if (document.readyState === "complete") {
      initializePwaRuntime();
      return;
    }

    window.addEventListener("load", initializePwaRuntime, { once: true });
    return () => window.removeEventListener("load", initializePwaRuntime);
  }, []);

  // ✅ Auto-skip waiting SW (تحديث تلقائي بدون مطالبة المستخدم)
  useEffect(() => {
    const unsubscribe = subscribeSWEvents((event) => {
      if (event.type === "SW_WAITING") {
        // إخبر SW لتخطي الانتظار وتفعيل نفسها فوراً
        navigator.serviceWorker.controller?.postMessage({
          type: "SKIP_WAITING",
        });
      } else if (event.type === "SW_ACTIVATED") {
        // تحديث تم بنجاح - عرض إشعار قصير
        showUpdateToast();
        console.log("[App] تم تحديث التطبيق إلى النسخة:", event.version);
      }
    });
    return unsubscribe;
  }, [showUpdateToast]);

  return (
    <div dir="rtl">
      <Outlet />

      <AppInstaller />

      {/* ✅ FIX 4: تفعيل OfflineManager — كان موجود في الكود بس مش متضمّن هنا */}
      {/* هو اللي بيعرض تحذير "أضف للشاشة الرئيسية" للمستخدم */}
      <OfflineManager />

      {/* ✅ عرض إشعار التحديث التلقائي */}
      <UpdateToast visible={updateToastVisible} />

      {/* نافذة تأكيد الخروج عند ضغط زر الرجوع في الصفحة الرئيسية */}
      {showExitDialog && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="esmo-exit-dialog-title"
          aria-describedby="esmo-exit-dialog-desc"
          onClick={handleExitDialogCancel}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-white/10 bg-gray-900 p-6 text-center shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2
              id="esmo-exit-dialog-title"
              className="mb-2 text-xl font-bold text-white"
            >
              الخروج من التطبيق
            </h2>
            <p
              id="esmo-exit-dialog-desc"
              className="mb-6 text-sm text-gray-300"
            >
              هل أنت متأكد أنك تريد الخروج من التطبيق؟
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                autoFocus
                onClick={handleExitDialogCancel}
                className="flex-1 rounded-xl border border-white/10 bg-gray-800 px-4 py-2.5 font-bold text-white transition-colors hover:bg-gray-700"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleExitDialogConfirm}
                className="flex-1 rounded-xl bg-red-600 px-4 py-2.5 font-bold text-white transition-colors hover:bg-red-500"
              >
                خروج
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "عذرًا!";
  let details = "حدث خطأ غير متوقع.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "خطأ";
    details =
      error.status === 404
        ? "الصفحة المطلوبة غير موجودة."
        : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="pt-16 p-4 container mx-auto text-center">
      <h1 className="text-4xl font-bold mb-4">{message}</h1>
      <p className="text-lg mb-8">{details}</p>
      {stack && (
        <pre className="w-full p-4 overflow-x-auto bg-gray-100 rounded-md text-left mb-8">
          <code>{stack}</code>
        </pre>
      )}
      <Link
        to="/"
        className="inline-block bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded"
      >
        العودة إلى الصفحة الرئيسية
      </Link>
    </main>
  );
}
