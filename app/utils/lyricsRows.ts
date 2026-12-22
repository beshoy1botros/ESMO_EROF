import type { Video } from "../data/melodiesData";

/**
 * صف واحد في شاشة اللحن.
 * الشكل نفسه بيتعرض من LyricsModal، والحسابات هنا بس.
 */
export type LyricRow = {
  key: number;
  className: string;
  showQuarter: boolean;
  badge: number | null;
  arabic: string;
  copticArabic: string;
  coptic: string;
  isSectionHeader: boolean;
};

const getNumberFromTitle = (title: string): number | null => {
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

const isPsaliTitle = (title?: string) =>
  !!title && (title.includes("ابصالية") || title.includes("إبصالية"));

const splitLyrics = (lyrics: Video) => {
  const coptic = (lyrics.copticcoptic || "").split(/\n\s*\n/);
  const copticAr = (lyrics.copticArabic || "").split(/\n\s*\n/);
  const arabic = (lyrics.arabicTranslation || "").split(/\n\s*\n/);
  const maxParts = Math.max(coptic.length, copticAr.length, arabic.length);
  return { coptic, copticAr, arabic, maxParts };
};

const evenRowFor = (
  colorReferenceNumber: number | null,
  isPsali: boolean,
): boolean => {
  if (colorReferenceNumber === null) return false;
  if (isPsali) {
    return Math.floor((colorReferenceNumber - 1) / 2) % 2 === 1;
  }
  return colorReferenceNumber % 2 === 0;
};

// ====== المكتبة ======
export function buildMelodyRows(lyrics: Video): LyricRow[] {
  const { coptic, copticAr, arabic, maxParts } = splitLyrics(lyrics);

  const allLyricsText =
    (lyrics.arabicTranslation || "") +
    (lyrics.copticArabic || "") +
    (lyrics.copticcoptic || "");

  const afEranavRegex = /ايراناف|إيراناف|يليق\s*ل[اإأآ]لهنا/i;
  const hasAfEranav = afEranavRegex.test(allLyricsText);

  const isKhatamTasbeha =
    lyrics.title &&
    lyrics.title.includes("ختام التسبحة السنوي (افنوتي ناي نان)");

  const isMokadematKiahk =
    lyrics.title &&
    (lyrics.title.includes("مقدمة الذكصولوجيات بالنغمه الكيهكي") ||
      lyrics.title.includes("مقدمة الذكصولوجيات الكهيكي السريعة كاملة"));

  const skipFirstQuarter = isKhatamTasbeha || isMokadematKiahk;
  const disableQuarterNumbers =
    !hasAfEranav && maxParts <= 3 && !skipFirstQuarter;

  let currentQuarter = 0;

  const rows: LyricRow[] = [];

  for (let i = 0; i < maxParts; i += 1) {
    const arText = (arabic[i] || "").trim();
    const caText = (copticAr[i] || "").trim();
    const cText = (coptic[i] || "").trim();

    if (!arText && !caText && !cText) continue;

    const combinedRowText = `${arText} ${caText} ${cText}`;
    const isAfEranav = afEranavRegex.test(combinedRowText);

    const headerSource = arText || caText || cText;
    const isSectionHeader =
      !isAfEranav &&
      (headerSource.includes("القطعة") || headerSource.includes("(المزمور"));

    if (!disableQuarterNumbers) {
      if (isSectionHeader) {
        currentQuarter = 0;
      } else if (!isAfEranav) {
        currentQuarter += 1;
      }
    }

    // For special melodies: skip first quarter, start numbering from second quarter as 1
    let displayQuarter: number | null = currentQuarter;
    if (skipFirstQuarter && currentQuarter !== null && currentQuarter > 0) {
      displayQuarter = currentQuarter === 1 ? null : currentQuarter - 1;
    }

    // إخفاء آخر ربع (16) من الليلويا التوزيع الكيهكي
    const isAlleluiaKiahk =
      lyrics?.title?.includes("الليلويا التوزيع الكيهكي") ||
      lyrics?.title?.includes("التوزيع الكيهكي قبطيا كاملا + اللي كيه نين");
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

    const isEvenRow = evenRowFor(
      colorReferenceNumber,
      isPsaliTitle(lyrics.title),
    );
    const quarterColorClass = isEvenRow ? "lyrics-row-even" : "lyrics-row-odd";

    rows.push({
      key: i,
      className: `lyrics-row ${
        isSectionHeader ? "lyrics-row-section" : ""
      } ${quarterColorClass} ${disableQuarterNumbers ? "lyrics-row-no-numbering" : ""}`,
      showQuarter: !!displayQuarter || isAfEranav,
      badge: !!displayQuarter && !isAfEranav ? displayQuarter : null,
      arabic: arabic[i] || "",
      copticArabic: copticAr[i] || "",
      coptic: coptic[i] || "",
      isSectionHeader,
    });
  }

  return rows;
}

// ====== التمهيدي ======
export function buildPreparatoryRows(lyrics: Video): LyricRow[] {
  const { coptic, copticAr, arabic, maxParts } = splitLyrics(lyrics);

  const isPsalm150Full =
    !!lyrics.title &&
    lyrics.title.includes("المزمور ال150") &&
    lyrics.title.includes("الهوس الرابع");

  const disableQuarterNumbers = !isPsalm150Full && maxParts <= 3;

  let currentQuarter = 0;

  const rows: LyricRow[] = [];

  for (let i = 0; i < maxParts; i += 1) {
    const arText = arabic[i] || "";
    const caText = copticAr[i] || "";
    const cText = coptic[i] || "";
    const headerSource = arText || caText || cText;

    const isAfEranav =
      isPsalm150Full &&
      (headerSource.includes("اف ايراناف") ||
        headerSource.includes("Ⲉϥⲉ̀ⲣⲁⲛⲁϥ"));

    const isSectionHeader =
      !isAfEranav &&
      (headerSource.includes("القطعة") || headerSource.includes("(المزمور"));

    if (!disableQuarterNumbers) {
      if (isSectionHeader) {
        currentQuarter = 0;
      } else if (!isAfEranav) {
        currentQuarter += 1;
      }
    }

    const quarterNumber =
      disableQuarterNumbers || isSectionHeader || isAfEranav
        ? null
        : currentQuarter;

    const colorReferenceNumber = isSectionHeader
      ? getNumberFromTitle(arabic[i] || "")
      : quarterNumber;

    const isEvenRow = evenRowFor(
      colorReferenceNumber,
      isPsaliTitle(lyrics.title),
    );

    const quarterColorClass =
      colorReferenceNumber === null
        ? ""
        : isEvenRow
          ? "lyrics-row-even"
          : "lyrics-row-odd";

    rows.push({
      key: i,
      className: `lyrics-row ${
        isSectionHeader ? "lyrics-row-section" : ""
      } ${quarterColorClass} ${disableQuarterNumbers ? "lyrics-row-no-numbering" : ""}`,
      showQuarter: quarterNumber !== null,
      badge: quarterNumber,
      arabic: arText,
      copticArabic: caText,
      coptic: cText,
      isSectionHeader,
    });
  }

  return rows;
}
