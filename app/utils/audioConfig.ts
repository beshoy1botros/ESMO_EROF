/**
 * إعدادات التسجيلات الصوتية للألحان
 * Melody audio configuration
 *
 * كل التسجيلات بتتقدّم من مكان واحد، واسم الملف بيتبع نمط ثابت.
 * يعني كل اللي محتاج تعمله إنك ترفع ملفات mp3 بنفس الأسماء دي.
 *
 * ١. الرابط الأساسي: MELODY_AUDIO_BASE_URL
 *    تقدر تغيّره من هنا، أو تحط متغير بيئة VITE_MELODY_AUDIO_BASE_URL وقت البناء.
 *
 * ٢. نمط مسار الألحان: melodies/<stage>/<level>/<number>.mp3
 *    مثال: melodies/middle/second/3.mp3
 *    - stage  : kindergarten | firstSecond | thirdFourth | fifthSixth | middle | high |
 *               university | servants | weddingOfCana
 *    - level  : first | second | gifted
 *    - number : رقم اللحن جوه المستوى، يبدأ من 1
 *
 * ٣. نمط مسار ألحان صفحة الطقس: melodies/preparatory/<stage>/<number>.mp3
 *    مثال: melodies/preparatory/hadana/2.mp3
 */

const DEFAULT_AUDIO_BASE_URL =
  "https://pub-25e727cf0c0e49799268f333275e7cf2.r2.dev";

const ENV_AUDIO_BASE_URL = (
  import.meta.env?.VITE_MELODY_AUDIO_BASE_URL ?? ""
).trim();

/** الرابط الأساسي اللي كل التسجيلات الصوتية بتتحمّل منه */
export const MELODY_AUDIO_BASE_URL = (
  ENV_AUDIO_BASE_URL || DEFAULT_AUDIO_BASE_URL
).replace(/\/+$/, "");

/** نمط مسار ملف اللحن — للتوثيق وللاختبارات */
export const MELODY_AUDIO_PATH_PATTERN =
  "melodies/{stage}/{level}/{number}.mp3";

/** نمط مسار ملف ألحان صفحة الطقس */
export const PREPARATORY_AUDIO_PATH_PATTERN =
  "melodies/preparatory/{stage}/{number}.mp3";

export type MelodyAudioLevel = "first" | "second" | "gifted";

/**
 * رابط التسجيل الصوتي للحن.
 * @param stage  مفتاح المرحلة (زي "middle")
 * @param level  المستوى بالإنجليزي ("first" | "second" | "gifted")
 * @param number رقم اللحن جوه المستوى، يبدأ من 1
 */
export function getMelodyAudioUrl(
  stage: string,
  level: MelodyAudioLevel,
  number: number,
): string {
  return `${MELODY_AUDIO_BASE_URL}/melodies/${stage}/${level}/${number}.mp3`;
}

/**
 * رابط التسجيل الصوتي لألحان صفحة الطقس.
 * @param stageSlug اسم المرحلة بالإنجليزي (زي "hadana")
 * @param number    رقم اللحن جوه المرحلة، يبدأ من 1
 */
export function getPreparatoryAudioUrl(
  stageSlug: string,
  number: number,
): string {
  return `${MELODY_AUDIO_BASE_URL}/melodies/preparatory/${stageSlug}/${number}.mp3`;
}
