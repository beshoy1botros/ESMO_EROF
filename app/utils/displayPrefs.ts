/**
 * تفضيلات العرض المشتركة بين المكتبة والتمهيدي.
 * حجم الخط بيتحفظ في مفتاح واحد، فالصفحتين بيقروا نفس القيمة.
 */
const FONT_SIZE_KEY = "esmo-display-font-size";
const DEFAULT_FONT_SIZE = 12;

export function loadFontSize(): number {
  if (typeof window === "undefined") return DEFAULT_FONT_SIZE;
  try {
    const raw = window.localStorage.getItem(FONT_SIZE_KEY);
    const value = Number(raw);
    if (raw !== null && Number.isFinite(value) && value >= 8 && value <= 40) {
      return Math.round(value);
    }
  } catch {
    /* التخزين مش متاح — نرجع للحجم الافتراضي */
  }
  return DEFAULT_FONT_SIZE;
}

export function saveFontSize(size: number): void {
  try {
    window.localStorage.setItem(FONT_SIZE_KEY, String(size));
  } catch {
    /* التخزين مش متاح — الحجم يفضل للجلسة بس */
  }
}
