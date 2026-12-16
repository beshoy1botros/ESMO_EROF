import { useEffect, useRef } from "react";
import type { RefObject } from "react";

import { getOverlayStackSize } from "../utils/backButton";

// ====== سحب القائمة الجانبية بالإصبع ======
// - السحب لليسار في أي مكان في الصفحة بيفتح القائمة، والسحب لليمين جوه القائمة
//   نفسها بيقفلها.
// - القائمة بتتحرك مع الإصبع من أول كام بكسل: onDrag بيرجّع نسبة الفتح
//   (0 = مقفولة، 1 = مفتوحة).
// - الخبطة السريعة الصغيرة بتفتح أو تقفل على طول من غير ما تعدّي نص المسافة،
//   والسحب البطيء اللي ماوصلش لنسبة الفتح بيرجع مكانه.
// - مش بناخد السحب من أي حاجة بتتحرك أفقي بنفسها (سلايدر، جدول بيسكرول أفقي)،
//   ولا من صفحة فيها عنصر تاني مفتوح فوقها، ولا بنمنع الـ scroll الرأسي.

/** أقل مسافة (بكسل) بنستناها قبل ما نقرر إن السحب أفقي */
const DIRECTION_SLOP = 5;
/** لازم الحركة الأفقية تكون أكبر من الرأسية بالقد ده عشان نمسك السحب */
const HORIZONTAL_RATIO = 1.2;
/** نسبة عرض القائمة اللي بعدها السحب البطيء بيكمّل في اتجاهه */
const SETTLE_RATIO = 0.25;
/** سرعة الإصبع (بكسل/مللي ثانية) اللي بتتحسب خبطة سريعة */
const FLICK_VELOCITY = 0.3;
/** أقل مسافة (بكسل) بعدها الحركة السريعة تتحسب سحب مقصود */
const FLICK_DISTANCE = 12;

type DrawerSwipeOptions = {
  /** القائمة مفتوحة ولا مقفولة */
  isOpen: boolean;
  /** عنصر القائمة نفسه: بنقيس عرضه، وبنعرف منه إذا اللمسة جواه */
  drawerRef: RefObject<HTMLDivElement | null>;
  /** نسبة الفتح أثناء السحب، أو null لو مفيش سحب */
  onDrag: (progress: number | null) => void;
  /** القرار النهائي بعد ما الإصبع يتشال */
  onSettle: (open: boolean) => void;
};

/** بنلف على الآباء وندور على أي عنصر بيسكرول أفقي بنفسه */
function hasHorizontalScroller(node: Element): boolean {
  for (let el: Element | null = node; el; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth + 1) {
      const { overflowX } = getComputedStyle(el);
      if (overflowX === "auto" || overflowX === "scroll") return true;
    }
  }
  return false;
}

export function useDrawerSwipe({
  isOpen,
  drawerRef,
  onDrag,
  onSettle,
}: DrawerSwipeOptions): void {
  const onDragRef = useRef(onDrag);
  const onSettleRef = useRef(onSettle);

  useEffect(() => {
    onDragRef.current = onDrag;
    onSettleRef.current = onSettle;
  }, [onDrag, onSettle]);

  useEffect(() => {
    const drawer = drawerRef.current;
    if (!drawer) return;

    let startX = 0;
    let startY = 0;
    let width = 0;
    let progress = 0;
    let dragging = false;
    // آخر حركتين ووقتهم، بنحسب منهم سرعة الإصبع لحظة ما بيتشال
    let lastX = 0;
    let lastTime = 0;
    let prevX = 0;
    let prevTime = 0;

    const stopListening = () => {
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
    };

    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!touch) return;
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;

      if (!dragging) {
        // لسه مش عارفين نية الإصبع: بنستنى حركة واضحة الأول
        if (Math.abs(dx) < DIRECTION_SLOP && Math.abs(dy) < DIRECTION_SLOP) {
          return;
        }
        // الحركة رأسية أكتر → دي صفحة بتتعمل scroll، مش سحب للقائمة
        if (Math.abs(dy) >= Math.abs(dx)) {
          stopListening();
          return;
        }
        // أفقي، بس لسه مش واضح كفاية: بنستنى حركة أكتر
        if (Math.abs(dx) < Math.abs(dy) * HORIZONTAL_RATIO) return;
        // اتجاه مش في صالح القائمة: الفتح لليسار، والقفل لليمين
        if (isOpen ? dx < 0 : dx > 0) {
          stopListening();
          return;
        }
        dragging = true;
      }

      // من هنا إحنا ماسكين الحركة، فبنمنع الصفحة إنها تسكرول
      event.preventDefault();
      progress = Math.min(
        Math.max(isOpen ? 1 - dx / width : -dx / width, 0),
        1,
      );
      onDragRef.current(progress);

      prevX = lastX;
      prevTime = lastTime;
      lastX = touch.clientX;
      lastTime = Date.now();
    };

    const onTouchEnd = () => {
      stopListening();
      if (!dragging) return;
      dragging = false;

      // سرعة الإصبع في آخر لحظة (بكسل/مللي ثانية). لو الإصبع وقف قبل ما
      // يتشال، مفيش سرعة، والسحب بيتحسب بالمسافة بس.
      const now = Date.now();
      const velocity =
        now - lastTime < 80 && lastTime > prevTime
          ? (lastX - prevX) / (lastTime - prevTime)
          : 0;

      // المسافة اللي اتقطعت في اتجاه القائمة، والسرعة في نفس الاتجاه
      const distance = (isOpen ? 1 - progress : progress) * width;
      const speed = isOpen ? velocity : -velocity;

      // عدّت نسبة الفتح المطلوبة، أو خبطة سريعة عدّت الحد الأدنى؟ تكمّل.
      const settled =
        distance > width * SETTLE_RATIO ||
        (speed > FLICK_VELOCITY && distance > FLICK_DISTANCE);

      onDragRef.current(null);
      onSettleRef.current(isOpen ? !settled : settled);
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      const touch = event.touches[0];
      const target = event.target;
      if (!touch || !(target instanceof Element)) return;

      // القائمة بتظهر على الموبايل بس (md:hidden في الهيدر)
      if (window.innerWidth >= 768) return;

      // مفيش فتح والقائمة مقفولة وفي عنصر تاني مفتوح فوق الصفحة
      if (
        !isOpen &&
        (getOverlayStackSize() > 0 || document.body.style.overflow === "hidden")
      ) {
        return;
      }

      // القفل بسحب جوه القائمة نفسها
      if (isOpen && !drawer.contains(target)) return;

      // مش بناخد السحب من سلايدر أو من حاجة بتتحرك أفقي بنفسها
      if (target.closest("input, textarea, select")) return;
      if (hasHorizontalScroller(target)) return;

      startX = touch.clientX;
      startY = touch.clientY;
      lastX = touch.clientX;
      prevX = touch.clientX;
      lastTime = Date.now();
      prevTime = lastTime;
      width = drawer.getBoundingClientRect().width || window.innerWidth;
      progress = isOpen ? 0 : 1;
      dragging = false;

      window.addEventListener("touchmove", onTouchMove, { passive: false });
      window.addEventListener("touchend", onTouchEnd);
      window.addEventListener("touchcancel", onTouchEnd);
    };

    document.addEventListener("touchstart", onTouchStart, { passive: true });

    return () => {
      document.removeEventListener("touchstart", onTouchStart);
      stopListening();
    };
  }, [isOpen, drawerRef]);
}
