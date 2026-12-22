/**
 * أرقام عربية-هندية (٠١٢٣) للواجهة.
 * التطبيق بيخلط الأرقام: الألحان والمشغل كانوا بالأرقام اللاتينية، والمراجع
 * والبادجات بالعربية-الهندية. دي الدالة الواحدة اللي بتوحدهم.
 */
const ARABIC_INDIC = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

export function toArabicDigits(input: string | number): string {
  return String(input).replace(/\d/g, (digit) => ARABIC_INDIC[Number(digit)]);
}
