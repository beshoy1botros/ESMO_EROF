import type { CSSProperties, ReactNode, RefObject } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import AudioPlayer from "./AudioPlayer";
import type { Video } from "../data/melodiesData";
import type { LyricRow } from "../utils/lyricsRows";
import { toArabicDigits } from "../utils/arabicNumerals";


function GearIcon({
  className = "w-5 h-5",
  strokeWidth = 2,
}: {
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

export type LyricsModalProps = {
  lyrics: Video | null;
  audioUrl: string | undefined;
  audioSubtitle: string;
  rows: LyricRow[];
  renderHtml: boolean;
  fontSize: number;
  setFontSize: (updater: number | ((value: number) => number)) => void;
  maxFontSize: number;
  visibleColumns: number;
  showArabic: boolean;
  setShowArabic: (value: boolean) => void;
  showCoptic: boolean;
  setShowCoptic: (value: boolean) => void;
  showCopticArabic: boolean;
  setShowCopticArabic: (value: boolean) => void;
  showControlsPanel: boolean;
  setShowControlsPanel: (updater: boolean | ((value: boolean) => boolean)) => void;
  controlsPanelRef: RefObject<HTMLDivElement | null>;
  isHazzatZoomed: boolean;
  setIsHazzatZoomed: (value: boolean) => void;
  onClose: () => void;
  onScroll: (event: React.UIEvent<HTMLDivElement>) => void;
  scrollRef: RefObject<HTMLDivElement | null>;
  stageLabel: string;
  pickerOpen: boolean;
  setPickerOpen: (updater: boolean | ((value: boolean) => boolean)) => void;
  stageGridClass: string;
  stageItems: { key: string; label: string }[];
  selectedStageKey: string;
  onPickStage: (key: string) => void;
  cardSpanClass?: (index: number, total: number) => string;
  levels: string[];
  selectedLevel?: string;
  onPickLevel: (level: string) => void;
  hazzatImagesCount: number;
  hazatNotice?: ReactNode;
  showHazatSubtitle?: boolean;
  gearStrokeWidth?: number;
  isIOS?: boolean;
};

export default function LyricsModal({
  lyrics,
  audioUrl,
  audioSubtitle,
  rows,
  renderHtml,
  fontSize,
  setFontSize,
  maxFontSize,
  visibleColumns,
  showArabic,
  setShowArabic,
  showCoptic,
  setShowCoptic,
  showCopticArabic,
  setShowCopticArabic,
  showControlsPanel,
  setShowControlsPanel,
  controlsPanelRef,
  isHazzatZoomed,
  setIsHazzatZoomed,
  onClose,
  onScroll,
  scrollRef,
  stageLabel,
  pickerOpen,
  setPickerOpen,
  stageGridClass,
  stageItems,
  selectedStageKey,
  onPickStage,
  cardSpanClass,
  levels,
  selectedLevel,
  onPickLevel,
  hazzatImagesCount,
  hazatNotice,
  showHazatSubtitle = true,
  gearStrokeWidth = 2,
  isIOS,
}: LyricsModalProps) {
  return (
    <>
      {lyrics && (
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
                    <GearIcon className="w-5 h-5" strokeWidth={gearStrokeWidth} />
                  </motion.div>
                </button>

                {/* تعتيم خلف لوحة الإعدادات: بيفصلها عن الكلمات وبيقفلها بالضغط */}
                {showControlsPanel && (
                  <div
                    className="fixed inset-0 z-[110] bg-black/55"
                    onClick={() => setShowControlsPanel(false)}
                    aria-hidden="true"
                  />
                )}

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
                            <GearIcon className="w-3.5 h-3.5 text-blue-400" strokeWidth={gearStrokeWidth} />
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

                      {/* --- قسم اللغات وحجم الخط --- */}
                      <div className="display-settings">
                        <div className="display-settings__row">
                          <span className="display-settings__label">اللغات</span>
                          <div
                            className="display-settings__languages"
                            aria-label="اختيار لغات اللحن"
                          >
                            {[
                              { label: "قبطي", state: showCoptic, setter: setShowCoptic },
                              { label: "قبطي معرب", state: showCopticArabic, setter: setShowCopticArabic },
                              { label: "عربي", state: showArabic, setter: setShowArabic },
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
                                className={`language-switcher__button ${language.state ? "is-active" : "is-off"} ${language.state && visibleColumns === 1 ? "is-required" : ""}`}
                              >
                                {language.label}
                                <span className="language-check" aria-hidden="true" />
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="display-settings__row display-settings__row--font">
                          <div className="display-settings__row-head">
                            <span className="display-settings__label">حجم الخط</span>
                            <span className="display-settings__value">
                              {toArabicDigits(fontSize)}px
                            </span>
                          </div>
                          <div className="font-size-control">
                            <button
                              type="button"
                              className="font-size-control__step"
                              onClick={() =>
                                setFontSize((v) => Math.max(10, v - 1))
                              }
                              aria-label="تصغير الخط"
                            >
                              A-
                            </button>
                            <input
                              type="range"
                              min="10"
                              max={maxFontSize}
                              value={fontSize}
                              onChange={(event) => setFontSize(Number(event.target.value))}
                              aria-label="حجم خط كلمات اللحن"
                            />
                            <button
                              type="button"
                              className="font-size-control__step font-size-control__step--large"
                              onClick={() =>
                                setFontSize((v) => Math.min(maxFontSize, v + 1))
                              }
                              aria-label="تكبير الخط"
                            >
                              A+
                            </button>
                          </div>
                        </div>
                      </div>

                      {hazzatImagesCount > 0 && hazatNotice}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              {/* نهاية حاوية الترس */}

            </div>

            <div className="hymn-modal-heading">
              <button
                type="button"
                className="hymn-modal-heading__stage hymn-modal-heading__stage--button"
                onClick={() => setPickerOpen((open) => !open)}
                aria-expanded={pickerOpen}
                aria-label="تغيير المرحلة أو المستوى"
              >
                {stageLabel}
                <span aria-hidden="true">▾</span>
              </button>
              <h2>{lyrics.title}</h2>
            </div>

            <button
              onClick={onClose}
              className="text-2xl md:text-3xl p-2 hover:bg-white/10 rounded-lg transition-colors flex-shrink-0"
              aria-label="إغلاق"
            >
              ✕
            </button>
          </header>
          {/* اختيار المرحلة والمستوى من جوه شاشة اللحن — نفس شبكة المكتبة */}
          {pickerOpen && (
            <div className="modal-stage-picker animate-in fade-in slide-in-from-top-2 duration-200">
              <div className={stageGridClass}>
                {stageItems.map((item, index, allStages) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      if (item.key === selectedStageKey) {
                        setPickerOpen(false);
                        return;
                      }
                      onPickStage(item.key);
                    }}
                    className={`p-3 rounded-xl border-2 transition-all font-bold ${cardSpanClass ? cardSpanClass(index, allStages.length) : ""} ${
                      selectedStageKey === item.key
                        ? "bg-blue-600 border-blue-400 shadow-lg scale-95"
                        : "bg-slate-800 border-slate-600/70 shadow-md shadow-black/30 hover:border-slate-400"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {levels.length > 0 && (
                <div className="flex flex-wrap gap-4 justify-center">
                  {levels.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        if (lvl === selectedLevel) {
                          setPickerOpen(false);
                          return;
                        }
                        onPickLevel(lvl);
                      }}
                      className={`px-8 py-2.5 rounded-full border-2 font-bold transition-all ${
                        selectedLevel === lvl
                          ? "bg-blue-600 border-blue-400 shadow-lg"
                          : "bg-slate-800 border-slate-600/70 hover:border-slate-400"
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {/* ============================================================
              نهاية الهيدر
          ============================================================ */}

          <div className="hymn-lyrics-shell relative flex flex-1 overflow-hidden">
            <div
              ref={scrollRef}
              className="hymn-scroll-area flex-1 overflow-y-auto bg-gray-950 p-2 md:p-6 relative scroll-smooth"
              onScroll={onScroll}
            >
              <div className="w-full max-w-7xl mx-auto">
                {rows.map((row) => (
                  <div
                    key={row.key}
                    className={row.className}
                    style={
                      {
                        "--grid-columns": visibleColumns,
                      } as CSSProperties & {
                        "--grid-columns": number;
                      }
                    }
                  >
                    {row.showQuarter && (
                      <div className="lyrics-quarter">
                        {row.badge !== null && (
                          <div className="lyrics-quarter-badge">
                            {row.badge}
                          </div>
                        )}
                      </div>
                    )}

                    {showArabic && (
                      <div
                        dir="rtl"
                        lang="ar"
                        className={`lyrics-col lyrics-col-arabic ${
                          row.isSectionHeader ? "lyrics-section-text" : ""
                        }`}
                        style={
                          {
                            "--font-size": `${fontSize}px`,
                          } as CSSProperties & {
                            "--font-size": string;
                          }
                        }
                        {...(renderHtml
                          ? { dangerouslySetInnerHTML: { __html: row.arabic || "-" } }
                          : { children: row.arabic || "-" })}
                      />
                    )}

                    {showCopticArabic && (
                      <div
                        dir="rtl"
                        lang="ar-EG"
                        className={`lyrics-col lyrics-col-coptic-arabic ${
                          row.isSectionHeader ? "lyrics-section-text" : ""
                        }`}
                        style={
                          {
                            "--font-size": `${fontSize}px`,
                          } as CSSProperties & {
                            "--font-size": string;
                          }
                        }
                        {...(renderHtml
                          ? {
                              dangerouslySetInnerHTML: {
                                __html: row.copticArabic || "-",
                              },
                            }
                          : { children: row.copticArabic || "-" })}
                      />
                    )}

                    {showCoptic && (
                      <div
                        dir="ltr"
                        lang="cop"
                        className={`lyrics-col lyrics-col-coptic ${
                          row.isSectionHeader ? "lyrics-section-text" : ""
                        }`}
                        style={
                          {
                            "--font-size": `${fontSize}px`,
                          } as CSSProperties & {
                            "--font-size": string;
                          }
                        }
                        {...(renderHtml
                          ? {
                              dangerouslySetInnerHTML: {
                                __html: row.coptic || "-",
                              },
                            }
                          : { children: row.coptic || "-" })}
                      />
                    )}
                  </div>
                ))}

                {hazzatImagesCount > 0 && (
                  <div className="mt-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="bg-gradient-to-r from-purple-900/30 to-yellow-900/30 border border-purple-500/30 rounded-xl p-4 mb-6">
                      <h3 className="text-2xl font-bold text-center text-blue-300 flex items-center justify-center gap-3">
                        <span className="text-3xl">🎵</span>
                        هزات اللحن
                        <span className="text-3xl">🎵</span>
                      </h3>
                      {showHazatSubtitle && (
                        <p className="text-center text-gray-400 text-sm mt-2"></p>
                      )}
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
                            {lyrics.hazzatImage && (
                              <img
                                src={lyrics.hazzatImage}
                                alt="هزات اللحن - الصورة الأولى"
                                className="block w-full h-auto object-contain m-0 p-0 align-top"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                            {lyrics.hazzatImage٢ && (
                              <img
                                src={lyrics.hazzatImage٢}
                                alt="هزات اللحن - الصورة الثانية"
                                className="block w-full h-auto object-contain m-0 p-0 align-top -mt-[0.5px]"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                            {lyrics.hazzatImage٣ && (
                              <img
                                src={lyrics.hazzatImage٣}
                                alt="هزات اللحن - الصورة الثالثة"
                                className="block w-full h-auto object-contain m-0 p-0 align-top -mt-[0.5px]"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                            {lyrics.hazzatImage٤ && (
                              <img
                                src={lyrics.hazzatImage٤}
                                alt="هزات اللحن - الصورة الرابعة"
                                className="block w-full h-auto object-contain m-0 p-0 align-top -mt-[0.5px]"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                            {lyrics.hazzatImage٥ && (
                              <img
                                src={lyrics.hazzatImage٥}
                                alt="هزات اللحن - الصورة الخامسة"
                                className="block w-full h-auto object-contain m-0 p-0 align-top -mt-[0.5px]"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                            {lyrics.hazzatImage٦ && (
                              <img
                                src={lyrics.hazzatImage٦}
                                alt="هزات اللحن - الصورة السادسة"
                                className="block w-full h-auto object-contain m-0 p-0 align-top -mt-[0.5px]"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                            {lyrics.hazzatImage٧ && (
                              <img
                                src={lyrics.hazzatImage٧}
                                alt="هزات اللحن - الصورة السابعة"
                                className="block w-full h-auto object-contain m-0 p-0 align-top -mt-[0.5px]"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                            {lyrics.hazzatImage٨ && (
                              <img
                                src={lyrics.hazzatImage٨}
                                alt="هزات اللحن - الصورة الثامنة"
                                className="block w-full h-auto object-contain m-0 p-0 align-top -mt-[0.5px]"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                            {lyrics.hazzatImage٩ && (
                              <img
                                src={lyrics.hazzatImage٩}
                                alt="هزات اللحن - الصورة التاسعة"
                                className="block w-full h-auto object-contain m-0 p-0 align-top -mt-[0.5px]"
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            )}
                            {lyrics.hazzatImage١٠ && (
                              <img
                                src={lyrics.hazzatImage١٠}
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

                <AudioPlayer
                  src={audioUrl}
                  title={lyrics.title}
                  subtitle={audioSubtitle}
                />
              </div>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
