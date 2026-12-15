/**
 * بيانات الألحان - ملف البيانات المنفصل
 * Melodies Data - Separated Data File
 * 
 * هذا الملف يحتوي على أنواع البيانات والتصدير
 * This file contains data types and exports
 */

// --- ١. التعريفات البرمجية (Types & Enums) ---

export interface Video {
  id: string;
  title: string;
  copticArabic: string;
  copticcoptic: string;
  arabicTranslation: string;
  hazzatImage?: string;
  hazzatImage٢?: string;
  hazzatImage٣?: string;
  hazzatImage٤?: string;
  hazzatImage٥?: string;
  hazzatImage٦?: string;
  hazzatImage٧?: string;
  hazzatImage٨?: string;
  hazzatImage٩?: string;
  hazzatImage١٠?: string;
}

export enum StageKey {
  Kindergarten = "kindergarten",
  FirstSecond = "firstSecond",
  ThirdFourth = "thirdFourth",
  FifthSixth = "fifthSixth",
  Middle = "middle",
  High = "high",
  University = "university",
  Servants = "servants",
  WeddingOfCana = "weddingOfCana",
}

export interface LevelVideos {
  first: Video[];
  second: Video[];
  gifted?: Video[];
}

export type VideoData = Record<StageKey, LevelVideos>;

type StageVideosModule = { default: LevelVideos };

const stageVideoLoaders: Record<StageKey, () => Promise<StageVideosModule>> = {
  [StageKey.Kindergarten]: () => import("./melodies/kindergarten"),
  [StageKey.FirstSecond]: () => import("./melodies/firstSecond"),
  [StageKey.ThirdFourth]: () => import("./melodies/thirdFourth"),
  [StageKey.FifthSixth]: () => import("./melodies/fifthSixth"),
  [StageKey.Middle]: () => import("./melodies/middle"),
  [StageKey.High]: () => import("./melodies/high"),
  [StageKey.University]: () => import("./melodies/university"),
  [StageKey.Servants]: () => import("./melodies/servants"),
  [StageKey.WeddingOfCana]: () => import("./melodies/weddingOfCana"),
};

export async function loadStageVideos(stage: StageKey): Promise<LevelVideos> {
  const loader = stageVideoLoaders[stage];
  if (!loader) {
    throw new Error(`No melody data loader configured for stage: ${stage}`);
  }

  const module = await loader();
  return module.default;
}

export async function loadAllVideoData(): Promise<VideoData> {
  const entries = await Promise.all(
    Object.values(StageKey).map(async (stage) => [stage, await loadStageVideos(stage)] as const),
  );

  return Object.fromEntries(entries) as VideoData;
}
