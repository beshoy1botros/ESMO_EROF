import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type BackModule = typeof import("../backButton");

let back: BackModule;
let uninstall: (() => void) | null = null;

// ننتظر مهام traversal في jsdom حتى تصل أحداث popstate
function settle(ms = 40): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// صفحة سابقة، ثم الصفحة الرئيسية كآخر إدخال في السجل
function seedHistory(): void {
  window.history.replaceState({ idx: 0 }, "", "/previous");
  window.history.pushState({ idx: 1 }, "", "/");
}

function guardToken(): string | null {
  const state = window.history.state as {
    usr?: Record<string, unknown>;
  } | null;
  const token = state?.usr?.__esmoOverlayGuard;
  return typeof token === "string" ? token : null;
}

beforeEach(async () => {
  vi.resetModules();
  back = await import("../backButton");
  seedHistory();
});

afterEach(() => {
  uninstall?.();
  uninstall = null;
});

describe("الرجوع في الصفحة الرئيسية", () => {
  it("لا يضيف أي إدخال في السجل، والرجوع يخرج من التطبيق بدون اعتراض", async () => {
    const historyLength = window.history.length;

    uninstall = back.installBackNavigation();

    // لا إدخال مميز ولا شيء يُعترض عند تحميل الصفحة الرئيسية
    expect(window.history.length).toBe(historyLength);
    expect(guardToken()).toBeNull();
    expect(back.getOverlayStackSize()).toBe(0);

    window.history.back();
    await settle();

    // الرجوع مرّ للمتصفح: خرجنا من الصفحة الرئيسية
    expect(window.location.pathname).toBe("/previous");
  });
});

describe("العناصر المفتوحة", () => {
  it("العنصر المفتوح يضيف إدخال history خاصاً به ويُغلق بالرجوع", async () => {
    uninstall = back.installBackNavigation();
    const historyLength = window.history.length;
    const onBack = vi.fn();

    back.registerOverlayHandler(onBack);

    expect(window.history.length).toBe(historyLength + 1);
    expect(guardToken()).not.toBeNull();
    expect(window.location.pathname).toBe("/");

    window.history.back();
    await settle();

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(back.getOverlayStackSize()).toBe(0);
    // المستخدم بقي في نفس الصفحة بعد إغلاق العنصر
    expect(window.location.pathname).toBe("/");
  });

  it("بعد إغلاق العنصر، الرجوع التالي يخرج من التطبيق", async () => {
    uninstall = back.installBackNavigation();
    const onBack = vi.fn();

    back.registerOverlayHandler(onBack);
    window.history.back();
    await settle();
    expect(onBack).toHaveBeenCalledTimes(1);

    window.history.back();
    await settle();

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(window.location.pathname).toBe("/previous");
  });

  it("يُغلق العنصر الأعلى أولاً (LIFO)", async () => {
    uninstall = back.installBackNavigation();
    const onBackFirst = vi.fn();
    const onBackSecond = vi.fn();

    back.registerOverlayHandler(onBackFirst);
    back.registerOverlayHandler(onBackSecond);
    expect(back.getOverlayStackSize()).toBe(2);

    window.history.back();
    await settle();

    expect(onBackSecond).toHaveBeenCalledTimes(1);
    expect(onBackFirst).not.toHaveBeenCalled();

    window.history.back();
    await settle();

    expect(onBackFirst).toHaveBeenCalledTimes(1);
    expect(back.getOverlayStackSize()).toBe(0);
    expect(window.location.pathname).toBe("/");
  });

  it("إغلاق العنصر من واجهته لا يستدعي معالج الرجوع، والضغطة التالية تخرج من التطبيق", async () => {
    uninstall = back.installBackNavigation();
    const onBack = vi.fn();

    const unregister = back.registerOverlayHandler(onBack);
    unregister();
    await settle();

    expect(onBack).not.toHaveBeenCalled();
    expect(back.getOverlayStackSize()).toBe(0);
    // الإغلاق ملمسش السجل
    expect(guardToken()).not.toBeNull();
    expect(window.location.pathname).toBe("/");

    // ضغطة واحدة كافية: بتستهلك الحارس المستهلك وتكمّل للخروج
    window.history.back();
    await settle(120);
    expect(window.location.pathname).toBe("/previous");
  });

  it("إغلاق عنصرين مع بعض لا يترك إدخالاً معلّقاً في السجل", async () => {
    uninstall = back.installBackNavigation();
    const onBackFirst = vi.fn();
    const onBackSecond = vi.fn();

    const unregisterFirst = back.registerOverlayHandler(onBackFirst);
    const unregisterSecond = back.registerOverlayHandler(onBackSecond);

    // الإغلاق من الواجهة: الاتنين بيتقفلوا في نفس دورة التحديث
    unregisterFirst();
    unregisterSecond();
    await settle(60);

    expect(back.getOverlayStackSize()).toBe(0);

    window.history.back();
    await settle(120);
    expect(window.location.pathname).toBe("/previous");
  });

  it("الانتقال لصفحة تانية والعنصر مفتوح لا يُلغى، والحارس القديم يُتخطّى", async () => {
    uninstall = back.installBackNavigation();
    const onBack = vi.fn();

    const unregister = back.registerOverlayHandler(onBack);
    // المستخدم اختار صفحة من القائمة والقائمة اتقفلت
    window.history.pushState({ idx: 2 }, "", "/melodies");
    unregister();
    await settle(60);

    expect(onBack).not.toHaveBeenCalled();
    // الانتقال حدث فعلاً ولم يُرجَع للخلف
    expect(window.location.pathname).toBe("/melodies");

    // الصفحة الجديدة أبلغت المدير بالانتقال زي ما بيعمل الـ root
    back.notifyLocationChange();

    window.history.back();
    await settle(120);

    // ضغطة واحدة رجّعت المستخدم للصفحة الرئيسية
    expect(window.location.pathname).toBe("/");
  });
});
