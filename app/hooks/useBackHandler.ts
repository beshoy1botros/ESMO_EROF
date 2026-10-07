import { useEffect, useRef } from "react";

import { registerOverlayHandler } from "../utils/backButton";

// يسجّل معالج إغلاق عنصر مفتوح (Modal / Drawer / Bottom Sheet) طوال فترة
// فتحه؛ ضغطة زر الرجوع في الهاتف تُغلق العنصر الأعلى أولاً بدل الانتقال
export function useBackHandler(active: boolean, onBack: () => void): void {
  const onBackRef = useRef(onBack);

  useEffect(() => {
    onBackRef.current = onBack;
  }, [onBack]);

  useEffect(() => {
    if (!active) return;
    return registerOverlayHandler(() => onBackRef.current());
  }, [active]);
}
