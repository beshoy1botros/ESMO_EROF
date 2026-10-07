// ====== مدير زر الرجوع في الهاتف (Android Hardware Back / Back Gesture) ======
// مدير وحدوي واحد يستخدمه الـ root فقط:
// - مكدس LIFO لمعالجات إغلاق العناصر المفتوحة (Modal / Drawer / Bottom Sheet)
// - متتبع لإدخال الـ history الحالي لاكتشاف ضغطات الرجوع في الصفحة الرئيسية

type RootBackInterceptState = {
  __esmoRootBackIntercept: true;
};

type BrowserHistoryState = {
  idx?: number;
  key?: string;
  usr?: RootBackInterceptState;
};

let overlayStack: Array<() => void> = [];

let currentIdx = 0;
let currentIsRootIntercept = false;

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

// مزامنة المتتبع مع إدخال الـ history الحالي في المتصفح
export function syncHistoryTracker(): void {
  if (!isBrowser()) return;
  const state = window.history.state as BrowserHistoryState | null;
  currentIdx = typeof state?.idx === "number" ? state.idx : 0;
  currentIsRootIntercept = !!state?.usr?.__esmoRootBackIntercept;
}

// إضافة إدخال مميز بنفس الـ URL في الصفحة الرئيسية؛ في أول إدخال بالسجل
// لا يُطلق المتصفح أي حدث JS عند ضغط الرجوع (يُغلق التطبيق مباشرة)،
// فبهذا يصبح للضغطة حدث POP قابلاً للاعتراض عبر useBlocker
export function pushRootBackIntercept(): void {
  if (!isBrowser()) return;
  const state = window.history.state as BrowserHistoryState | null;
  const nextIdx = (typeof state?.idx === "number" ? state.idx : 0) + 1;
  window.history.pushState(
    {
      usr: { __esmoRootBackIntercept: true },
      key: typeof state?.key === "string" ? state.key : "default",
      idx: nextIdx,
    },
    "",
    window.location.href,
  );
  syncHistoryTracker();
}

export function isRootBackInterceptActive(): boolean {
  return currentIsRootIntercept;
}

// هل ضغطة الـ POP الجارية رجوعاً للخلف (وليس تقدماً للأمام)؟
// أثناء معالجة الـ POP يكون window.history.state هو إدخال الهدف
export function isBackPress(): boolean {
  if (!isBrowser()) return false;
  const state = window.history.state as BrowserHistoryState | null;
  const targetIdx = typeof state?.idx === "number" ? state.idx : 0;
  return targetIdx < currentIdx;
}

// ====== مكدس العناصر المفتوحة (LIFO) ======
export function registerOverlayHandler(onBack: () => void): () => void {
  overlayStack.push(onBack);
  return () => {
    const index = overlayStack.indexOf(onBack);
    if (index !== -1) {
      overlayStack.splice(index, 1);
    }
  };
}

export function getOverlayStackSize(): number {
  return overlayStack.length;
}

export function popOverlayHandler(): (() => void) | null {
  return overlayStack.pop() ?? null;
}
