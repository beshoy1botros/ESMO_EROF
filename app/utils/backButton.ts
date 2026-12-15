// ====== مدير زر الرجوع في الهاتف (Android Hardware Back / Back Gesture) ======
// السلوك المطلوب:
// - في الصفحة الرئيسية: الرجوع يخرج من التطبيق فوراً، بدون أي نافذة تأكيد.
// - وأي عنصر مفتوح (Modal / Drawer / Bottom Sheet): الرجوع يُغلقه أولاً ويبقى
//   المستخدم في نفس الصفحة.
//
// الطريقة:
// - لا نضيف أي إدخال history في الصفحة الرئيسية. لا يوجد ما يُعترض، والرجوع في
//   أول إدخال بالسجل يخرج من التطبيق (سلوك المتصفح / الـ PWA المستقل نفسه).
//   السبب: في أول إدخال بالسجل لا يُطلق المتصفح أي حدث JS، فلا يمكن اعتراض
//   الضغطة أصلاً.
// - كل عنصر مفتوح يضيف إدخال history خاصاً به بنفس الـ URL، فالرجوع يستهلك هذا
//   الإدخال ويُغلق العنصر بدل الخروج من التطبيق.
// - العنصر لما يتقفل من واجهته، إدخاله بيفضل في السجل، فبنعلّمه "مستهلك".
//   أول ضغطة رجوع بعد كده بتستهلكه، وبنكملها بضغطة تانية تلقائياً في نفس
//   اللحظة، فالمستخدم بيشوف النتيجة المطلوبة بضغطة واحدة. الإدخال اللي تحت
//   الحارس بنفس الـ URL، فالتخطي مش بيغيّر الصفحة اللي يشوفها المستخدم.
// - مفيش أي تعديل على السجل وقت الإغلاق نفسه: التعديل وقت الإغلاق كان بيلغي
//   التنقل اللي بيحصل في نفس الضغطة (زي روابط القائمة).
// - الرجوع يمر للمتصفح عندما لا يوجد عنصر مفتوح: لا اعتراض ولا تأكيد.

type BrowserHistoryState = {
  idx?: number;
  key?: string;
  usr?: Record<string, unknown>;
};

type OverlayEntry = {
  token: string;
  onBack: () => void;
};

const OVERLAY_GUARD_KEY = "__esmoOverlayGuard";

let overlayStack: OverlayEntry[] = [];
let overlayTokenSeq = 0;
// إدخالات حراسة اتقفلت عناصرها لكنها لسه موجودة في السجل
let spentGuardTokens = new Set<string>();
// إدخال الحراسة اللي إحنا واقفين عليه دلوقتي (null لو إدخال عادي)
let currentGuardToken: string | null = null;
let currentIdx = 0;
let listenerInstalled = false;

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.history !== "undefined";
}

function readHistoryState(): BrowserHistoryState {
  const state = window.history.state;
  return state && typeof state === "object"
    ? (state as BrowserHistoryState)
    : {};
}

function guardTokenOf(state: BrowserHistoryState): string | null {
  const token = state.usr?.[OVERLAY_GUARD_KEY];
  return typeof token === "string" ? token : null;
}

function readIdx(state: BrowserHistoryState): number {
  return typeof state.idx === "number" ? state.idx : currentIdx;
}

// إضافة إدخال history مميز للعنصر المفتوح، بنفس الـ URL الحالي
function pushOverlayGuard(token: string): void {
  const state = readHistoryState();
  const nextIdx = readIdx(state) + 1;
  window.history.pushState(
    {
      ...state,
      usr: { ...(state.usr ?? {}), [OVERLAY_GUARD_KEY]: token },
      key: typeof state.key === "string" ? state.key : "default",
      idx: nextIdx,
    },
    "",
    window.location.href,
  );
  currentGuardToken = token;
  currentIdx = nextIdx;
}

// نُبلّغ المدير إن التطبيق انتقل لصفحة تانية (إدخال جديد في السجل بدون حارس)
export function notifyLocationChange(): void {
  if (!isBrowser()) return;
  const state = readHistoryState();
  currentGuardToken = guardTokenOf(state);
  currentIdx = readIdx(state);
}

function handlePopState(): void {
  const state = readHistoryState();
  const landedToken = guardTokenOf(state);
  const landedIdx = readIdx(state);
  const departedToken = currentGuardToken;
  const departedIdx = currentIdx;

  currentGuardToken = landedToken;
  currentIdx = landedIdx;

  // التقدّم للأمام مش ضغطة رجوع
  if (landedIdx >= departedIdx) return;

  // 1) فيه عنصر مفتوح: الرجوع يقفله
  const entry = overlayStack.pop();
  if (entry) {
    entry.onBack();
    return;
  }

  // 2) الإدخال اللي طلعناه منه أو اللي وصلنا له حارس مستهلك: نكمّل الضغطة
  const staleToken =
    departedToken && spentGuardTokens.has(departedToken)
      ? departedToken
      : landedToken && spentGuardTokens.has(landedToken)
        ? landedToken
        : null;

  if (!staleToken) return;

  spentGuardTokens.delete(staleToken);
  window.history.back();
}

// تُركَّب مرة واحدة من الـ root
export function installBackNavigation(): () => void {
  if (!isBrowser() || listenerInstalled) return () => {};

  const state = readHistoryState();
  currentGuardToken = guardTokenOf(state);
  currentIdx = readIdx(state);

  window.addEventListener("popstate", handlePopState);
  listenerInstalled = true;

  return () => {
    window.removeEventListener("popstate", handlePopState);
    listenerInstalled = false;
  };
}

// ====== مكدس العناصر المفتوحة (LIFO) ======
export function registerOverlayHandler(onBack: () => void): () => void {
  if (!isBrowser()) return () => {};

  overlayTokenSeq += 1;
  const token = `overlay-${overlayTokenSeq}`;
  overlayStack.push({ token, onBack });
  pushOverlayGuard(token);

  return () => {
    const index = overlayStack.findIndex((entry) => entry.token === token);
    if (index !== -1) {
      overlayStack.splice(index, 1);
    }
    // إدخال الحارس بيفضل في السجل، بنعلّمه مستهلك بدل ما نعدّل السجل هنا
    spentGuardTokens.add(token);
  };
}

export function getOverlayStackSize(): number {
  return overlayStack.length;
}
