import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import "../styles/melodies.css";
import "../styles/mobile-improvements.css";
import { prewarmImages } from "../utils/swClient";
import { getPreparatoryAudioUrl } from "../utils/audioConfig";
import {
  preparatoryData,
  type PreparatoryItem,
} from "../utils/preparatoryData";
import { STAGE_KEYS } from "../utils/stageUtils";
import {
  clearSessionState,
  loadSessionState,
  saveSessionState,
} from "../utils/sessionState";
import { useBackHandler } from "../hooks/useBackHandler";
import { toArabicDigits } from "../utils/arabicNumerals";
import LyricsModal from "../components/LyricsModal";
import { buildPreparatoryRows } from "../utils/lyricsRows";
import { loadFontSize, saveFontSize } from "../utils/displayPrefs";

// ====== مفتاح استعادة اللحن المفتوح بعد التحديث ======
const STORAGE_KEYS = {
  hymn: "esmo-preparatory-hymn",
  lyricsScroll: "esmo-preparatory-lyrics-scroll",
};

type SavedHymnContext = {
  stage: string;
  id: string;
};

function toArabicNumerals(text: string): string {
  const western = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  const eastern = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  let result = text;
  for (let i = 0; i < western.length; i++) {
    result = result.split(western[i]).join(eastern[i]);
  }
  return result;
}

// CSS مخصص للنصوص القبطية
const copticStyles = `
  .coptic-content .coptic-inline {
    font-family: "copt-main", "copt-alt", "copt-youssef", "Noto Sans Coptic", sans-serif;
    color: #a78bfa;
    display: inline-block;
    direction: ltr;
    margin: 0 4px;
    font-size: 1.2em;
  }
  
  .coptic-content {
    font-family: "copt-main", "copt-alt", "copt-youssef", "Noto Sans Coptic", sans-serif;
    font-size: 1.5rem !important;
    line-height: 1.8 !important;
    text-align: right !important;
    direction: rtl !important;
    color: #d1d5db !important;
  }
  
  .coptic-content span[class*="coptic"] {
    font-family: "copt-main", "copt-alt", "copt-youssef", "Noto Sans Coptic", sans-serif;
  }

  @media (max-width: 768px) {
    .coptic-content {
      font-size: 1.3rem !important;
    }
  }
`;

// --- تعريفات الأنواع ---
interface Video {
  id: string;
  title: string;
  copticArabic: string;
  copticcoptic: string;
  arabicTranslation: string;
  hazzatImage?: string;
  hazzatImage2?: string;
  hazzatImage3?: string;
}

type StageVideos = Record<string, Video[]>;
type ViewMode = "videos" | "rites";

// --- المراحل المتاحة ---
const STAGES = [
  { key: "حضانة", label: "حضانة", slug: "hadana" },
  { key: "اولي وتانيه وثالثة", label: "أولى وثانية وثالثة", slug: "owla-tania-talta" },
  { key: "رابعة وخامسة وسادسة", label: "رابعة وخامسة وسادسة", slug: "rabaa-khamsa-satta" },
  { key: "اعدادي وثانوي", label: "إعدادي وثانوي", slug: "edadi-thanawi" },
];

// --- بيانات الفيديوهات ---
const preparatoryVideos: StageVideos = {
  حضانة: [
    {
      id: "k1",
      title: "لحن أجيوس السنوي",
      copticArabic:
        "أجيوس أوثيؤس أجيوس إسشيروس أجيوس أثاناطوس أو إكبارثينو جيننيتيس إليسون إيماس \n\nأجيوس أوثيؤس أجيوس إسشيروس أجيوس أثاناطوس أو إسطافروتيس ديماس إليسون إيماس\n\nأجيوس أوثيؤس أجيوس إسشيروس أجيوس أثاناطوس أو أناسطاس إكطون نيكرون كى أنيلثون إسطوس أورانوس إليسون إيماس \n\nذوكساباتري كى إيو كى أجيو بنفماتي كى نين كى آ إى كى إسطوس إى أوناس طون إى أونون أمين . أجيا إترياس إليسون إيماس ",
      copticcoptic:
        "+ Ⲁⲅⲓⲟⲥ ⲟ̀ Ⲑⲥ̅: ⲁⲅⲓⲟⲥ Ⲓⲥⲭⲩⲣⲟⲥ: ⲁⲅⲓⲟⲥ Ⲁ̀ⲑⲁⲛⲁⲧⲟⲥ: ⲟ̀ ⲉⲕ Ⲡⲁⲣⲑⲉⲛ­ⲟⲩ ⲅⲉⲛⲛⲉⲑ­ⲏⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n  Ⲁ̀ⲅⲓⲟⲥ ⲟ̀ Ⲑⲥ̅: ⲁⲅⲓⲟⲥ ⲓⲥⲭⲩⲣⲟⲥ: ⲁ̀ⲅⲓⲟⲥ ⲁⲑⲁⲛⲁⲧ­ⲟⲥ: ⲟ̀ⲥ̀ⲧⲁⲩⲣⲟⲑ­ⲓⲥ ⲇⲓ ⲏ̀ⲙⲁⲥ ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n Ⲁⲅⲓⲟⲥ ⲟ̀ Ⲑⲥ̅: ⲁⲅⲓⲟⲥ Ⲓⲥⲭⲩⲣⲟⲥ: ⲁⲅⲓⲟⲥ Ⲁ̀ⲑⲁⲛⲁⲧⲟⲥ: ⲟ̀ ⲁⲛⲁⲥⲧⲁⲥ ⲉⲕ ⲧⲱⲛⲛⲉⲕⲣⲱⲛ ⲕⲉ ⲁ̀ⲛⲉⲗⲑⲱⲛ ⲓⲥ ⲧⲟⲩⲥ ⲟⲩⲣⲁⲛⲟⲥ ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n + Ⲇⲟⲝⲁ ⲡⲁⲧⲣⲓ ⲕⲉ Ⲩⲓⲱ: ⲕⲉ ⲁ̀ⲅⲓⲱ Ⲡⲉⲛⲉⲩⲙ­ⲁⲧⲓ: ⲕⲉ ⲛⲩⲛ ⲕⲉ ⲁ̀Ⲓ̀: ⲕⲉ ⲓⲥ ⲧⲟⲩⲥ ⲉ̀ⲱ̀ⲛⲁⲥ ⲧⲱⲛ ⲉ̀ⲱ̀ⲛⲱⲛ Ⲁⲙ̅. Ⲁⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.",
      arabicTranslation:
        "قدوس الله قدوس القوي قدوس الحي الذي لا يموت الذي ولد من العذراء إرحمنا \n\nقدوس الله قدوس القوي قدوس الحي الذي لا يموت الذي صلب عنا إرحمنا \n\nقدوس الله قدوس القوي قدوس الحي الذي لا يموت الذي قام من الأموات وصعد إلى السموات إرحمنا \n\nالمجد للآب والإبن والروح القدس الآن وكل أوان وإلى دهر الدهور أمين أيها الثالوث القدوس إرحمنا ",
    },
    {
      id: "k2",
      title: "ذكصولوجية العذراء عشية بالنغمة السنوي (إيرى إبصول سيل إمماريام)",
      copticArabic:
        "إري إبسول سيل إم ماريام : خين ني فيؤوي إتصا إبشوي : صا أووينام إمبيس مينريت :إس طوبه إمموف إ إهري إجون\n\nكاطا إفريتي إطاف جوس :إنجيه دافيد خين بي بسالموس : جيه أس أوهي إراتس إنجيه تي أوورو :صا أووينام إمموك إب أوورو\n\nسولومون مووتي إروس :خين بي جو إنتيه ني جو :جيه طاسوني أووه طا إشفيري :طا بوليس إممي ييروساليم\n\nأفتي ميني غار إروس :خين هان ميش إنران إفتشوسي جيه أمي إفول خين بيكيبوس : أو ثي إتسوتب إن أروماطا\n\nشيري ني أو تي بارثينوس : تي أوورو إممي إن أليثيني : شيري إبشووشوو إنتيه بين جينوس : أري إجفو نان إن إممانوئيل\n\nتين تيهو أري بين ميفي : أوتي بروستاتيس إتينهوت : ناهرين بين تشويس إيسوس بي خريستوس : إنتيف كا نين نوفي نان إيفول",
      copticcoptic:
        "Ⲉ̀ⲣⲉ ⲡ̀ⲥⲟⲗⲥⲉⲗ ⲙ̀Ⲙⲁⲣⲓⲁⲙ: ϧⲉⲛ ⲛⲓⲫⲏⲟⲩⲓ̀ ⲉⲧ̀ⲥⲁ̀ⲡ̀ϣⲱⲓ ⲥⲁⲟⲩⲓ̀ⲛⲁⲙ ⲙ̀ⲡⲉⲥⲙⲉⲛⲣⲓⲧ: ⲉ̀ⲥⲧⲱⲃϩ ⲙ̀ⲙⲟϥ ⲉ̀ϩ̀ⲣⲏⲓ ⲉ̀ϫⲱⲛ.\n\n+ Ⲕⲁⲧⲁ ⲫ̀ⲣⲏϯ ⲉ̀ⲧⲁϥϫⲟⲥ: ⲛ̀ϫⲉ Ⲇⲁⲩⲓⲇ ϧⲉⲛ ⲡⲓⲯ̀ⲁⲗⲟⲙⲥ: ϫⲉ ⲁⲥⲟ̀ϩⲓ ⲉ̀ⲣⲁⲧⲥ ⲛ̀ϫⲉ ϯⲟⲩⲣⲱ: ⲥⲁⲟⲩⲓ̀ⲛⲁⲙ ⲙ̀ⲙⲟⲕ ⲡ̀Ⲟⲩⲣⲟ.\n\nⲤⲟⲗⲟⲙⲱⲛ ⲙⲟⲩϯ ⲉⲣⲟⲥ: ϧⲉⲛ ⲡⲓϫⲱ ⲛ̀ⲧⲉ ⲛⲓϫⲱ: ϫⲉ ⲧⲁⲥⲱⲛⲓ ⲟⲩⲟϩ ⲧⲁϣ̀ⲫⲉⲣⲓ: ⲧⲁⲡⲟⲗⲓⲥ ⲙ̀ⲙⲏⲓ Ⲓⲉⲣⲟⲩⲥⲁⲗⲏⲙ.\n\n+ Ⲁϥϯⲙⲏⲓⲛⲓ ⲅⲁⲣ ⲉ̀ⲣⲟⲥ: ϧⲉⲛ ϩⲁⲛⲙⲏϣ ⲛ̀ⲣⲁⲛ ⲉⲩϭⲟⲥⲓ: ϫⲉ ⲁ̀ⲙⲏ ⲉ̀ⲃⲟⲗϧⲉⲛ ⲡⲉⲕⲏ̀ⲡⲟⲥ: ⲱ̀ ⲑⲏⲉ̀ⲧⲁⲥⲱⲧⲡ ⲛ̀ⲁ̀ⲣⲱⲙⲁⲧⲁ.\n\nⲬⲉⲣⲉ ⲛⲉ ⲱ̀ ϯⲠⲁⲣⲑⲉⲛⲟⲥ: ϯⲟⲩⲣⲱ ⲙ̀ⲙⲏⲓ ⲛ̀ⲁ̀ⲗⲏⲑⲓⲛⲏ: ⲭⲉⲣⲉ ⲡ̀ϣⲟⲩϣⲟⲩ ⲛ̀ⲧⲉ ⲡⲉⲛⲅⲉⲛⲟⲥ: ⲁⲣⲉϫ̀ⲫⲟ ⲛⲁⲛ ⲛ̀Ⲉⲙⲙⲁⲛⲟⲩⲏⲗ.\n\n+ Ⲧⲉⲛϯϩⲟ ⲁ̀ⲣⲉⲡⲉⲛⲙⲉⲩⲓ̀: ⲱ̀ ϯⲡ̀ⲣⲟⲥⲧⲁⲧⲏⲥ ⲉ̀ⲧⲉⲛϩⲟⲧ: ⲛⲁϩⲣⲉⲛ ⲡⲉⲛⲟ̅ⲥ̅ Ⲓⲏ̅ⲥ̅ Ⲡⲭ̅ⲥ̅: ⲛ̀ⲧⲉϥⲭⲁ ⲛⲉⲛⲛⲟⲃⲓ ⲛⲁⲛ ⲉ̀ⲃⲟⲗ.",
      arabicTranslation:
        "زينة مريم في السموات العلوية عن يمين حبيبها تطلب منه عنا\n\nكما قال داود المرتل في المزمور: قامت الملكة عن يمينك أيها الملك\n\nسليمان دعاها في نشيد الأنشاد قائلاً أختي و صديقتي المدينة الحقيقية أورشليم\n\nلأنه أعطي علامة عنها بأسماء كثيرة عالية قائلاً: أخرجي من بستانك أيتها العنبر المختار\n\nالسلام لك أيتها العذراء الملكة الحقيقية الحقانية. السلام لفخر جنسنا ولدت لنا عمانوئيل\n\nنسألك أذكرينا أيتها الشفيعة المؤتمنة أمام ربنا يسوع المسيح ليغفر لنا خطايانا",
    },
    {
      id: "k3",
      title:
        "مرد إنجيل الأحد الأول والثاني لشهر كيهك (تين تي نيمبي + إثفي فاي تين تي أوؤوني)",
      copticArabic:
        " تين تي ني إمبي شيري تيسموس : نيم غابرييل بي آنجيلوس : جي شيري كي خاريتو : ميني أوكيريوس ميتاسو \n\nإثفي فاي تين تي أوؤوني : هوس ثيئوطوكوس إنسيو نيفين : ماتي هو إيه ابتشويس إي إهري إيجون : إنتيف كانين نوفي نان إيفول.",
      copticcoptic:
        "+ Ⲧⲉⲛϯ ⲛⲉ ⲙ̀ⲡⲓⲬⲉ̅­ⲧⲓⲥⲙⲟⲥ: ⲛⲉⲙ Ⲅⲁⲃⲣⲓⲏⲗ ⲡⲓⲁⲅⲅⲉ­ⲗⲟⲥ: ϫⲉ Ⲭⲉ̅ ⲕⲉⲭⲁⲣⲓ­ⲧⲱⲙⲉⲛⲏ: ⲟ̀ Ⲕⲥ̅ ⲙⲉⲧⲁ ⲥⲟⲩ.\n\n+ Ⲉⲑⲃⲉ ⲫⲁⲓ ⲧⲉⲛϯⲱ̀ⲟⲩ ⲛⲉ: ϩⲱⲥ Ⲑⲉⲟ̀ⲧⲟⲕⲟⲥ ⲛ̀ⲥⲏⲟⲩ ⲛⲓⲃⲉⲛ: ⲙⲁϯϩⲟ ⲉ̀Ⲡ̀⳪ ⲉ̀ϩ̀ⲣⲏⲓ ⲉ̀ϫⲱⲛ: ⲛ̀ⲧⲉϥⲭⲁ ⲛⲉⲛⲛⲟⲃⲓ ⲛⲁⲛ ⲉ̀ⲃⲟⲗ.",
      arabicTranslation:
        "نحن نعطيك السلام مع غبريال الملاك قائلين السلام لكِ يا ممتلئة نعمة الرب معك \n\nمن اجل هذا نمجدك كوالدة الإله كل حين أسألي الرب عنا ليغفر لنا خطايانا.",
    },
  ],
  "اولي وتانيه وثالثة": [
    {
      id: "p1",
      title: "ني شيروبيم (قبطي)",
      copticArabic:
        "ني شيروبيم سى أوأوشت : إمموك نيم ني سيرافيم سى تي أوأوو ناك : إفؤش إيفول إفجو إمموس : جى أجيوس أجيوس أجيوس كيريوس صاباؤوت : بلى ريس او أورانوس كى إيجي تيس أجياس سوذوكسيس",
      copticcoptic:
        "Ⲛⲓⲭⲉⲣⲟⲩⲃⲓⲙ ⲥⲉⲟⲩⲱϣⲧ ⲙ̀ⲙⲟⲕ: ⲛⲉⲙ Ⲛⲓⲥⲉⲣⲁⲫⲓⲙ ⲥⲉϯⲱ̀ⲟⲩ ⲛⲁⲕ: ⲉⲩⲱϣ ⲉ̀ⲃⲟⲗ ⲉⲩϫⲱ ⲙ̀ⲙⲟⲥ:Ϫⲉ ⲁ̀ⲅⲓⲟⲥ ⲁ̀ⲅⲓⲟⲥ ⲁ̀ⲅⲓⲟⲥ: Ⲕⲩⲣⲓⲟⲥ ⲥⲁⲃⲁⲱⲑ: ⲡⲗⲏⲣⲏⲥ ⲟ̀ ⲟⲩⲣⲁⲛⲟⲥ ⲕⲉ ⲏ̀ ⲅⲏ ⲧⲏⲥ ⲁ̀ⲅⲓⲁⲥ ⲥⲟⲩ ⲇⲟⲝⲏⲥ.",
      arabicTranslation:
        "الشاروبيم يسجدون لك والسيرافيم يمجدونك صارخين قائلين قدوس قدوس قدوس رب الصباؤوت السماء والأرض مملوءتان من مجدك الأقدس",
    },
    {
      id: "p2",
      title:
        "مرد إنجيل الأحد الثالث والرابع (تين تشيسي اممو + اثفي فاي تين + جى افسمارؤوت)",
      copticArabic:
        "تين تشيسى إممو خين أوو إم إبشا : نيم إليصابيت تى سينجينيس : جـى إتسماروؤوت إنثو خين نى هيومى : إف إسماروؤوت إنـجـى إب أوطاه إنتى تى نيـجـى \n\n اثفي فاي تين تي أوؤونى : هوس ثيئوطوكوس انسيو نيفين : ماتي هو ايه ابتشويس اى اهري ايجون : انتيف كانين نوفي نان ايفول \n\n جى افسمارؤوت انجى افيوت نيم ابشيري : نيم بي بنفما اثؤواب : تى ترياس اتجيك ايفول : تين اوؤشت امmوس تين تي أو أوناس",
      copticcoptic:
        "Ⲧⲉⲛϭⲓⲥⲓ ⲙ̀ⲙⲟ ϧⲉⲛ ⲟⲩⲉⲙⲡ̀ϣⲁ: ⲛⲉⲙ Ⲉⲗⲓⲥⲁⲃⲉⲧ ⲧⲉⲥⲩⲅⲅⲉⲛⲏⲥ: ϫⲉ ⲉⲧⲥ̀ⲙⲁⲣⲱⲟⲩⲧ ⲛ̀ⲑⲟ ϧⲉⲛ ⲛⲓϩⲓⲟⲙⲓ: ϥ̀ⲥ̀ⲙⲁⲣⲱⲟⲩⲧ ⲛ̀ϫⲉ ⲡ̀ⲟⲩⲧⲁϩ ⲛ̀ⲧⲉ ⲧⲉⲛⲉϫⲓ.\n\n Ⲉⲑⲃⲉ ⲫⲁⲓ ⲧⲉⲛϯⲱ̀ⲟⲩ ⲛⲉ: ϩⲱⲥ Ⲑⲉⲟ̀ⲧⲟⲕⲟⲥ ⲛ̀ⲥⲏⲟⲩ ⲛⲓⲃⲉⲛ: ⲙⲁϯϩⲟ ⲉ̀Ⲡ̀ϭⲟⲓⲥ ⲉ̀ϩ̀ⲣⲏⲓ ⲉ̀ϫⲱⲛ: ⲛ̀ⲧⲉϥⲭⲁ ⲛⲉⲛⲛⲟⲃⲓ ⲛⲁⲛ ⲉ̀ⲃⲟⲗ.\n\nϪⲉ ϥ̀ⲥ̀ⲙⲁⲣⲟⲩⲱⲧ ⲛ̀ϫⲉ Ⲫ̀ⲓⲱⲧ ⲛⲉⲙ Ⲡ̀ϣⲏⲣⲓ: ⲛⲉⲙ Ⲡⲓⲡ̀ⲛⲉⲩⲙⲁ ⲉ̀ⲑⲟⲩⲁⲃ ϯⲧ̀ⲣⲓⲁⲥ ⲉⲧϫⲏⲕ ⲉ̀ⲃⲟⲗ: ⲧⲉⲛⲟⲩⲱϣⲧ ⲙ̀ⲙⲟⲥ ⲧⲉⲛϯⲱ̀ⲟⲩ ⲛⲁⲥ.",
      arabicTranslation:
        "نعظمك باستحقاق : مع أليصابات نسيبتك : قائلين مباركة أنتِ فى النساء : و مباركة هى ثمرة بطنك \n\n من أجل هذا نمجدك كوالدة الإله كل حين إسالي الرب عنا ليغفر لنا خطايانا \n\n لأنه مبارك الآب والإبن والروح القدس الثالوث الكامل نسجد له ونمجده",
    },
    {
      id: "p3",
      title: "اخر ربعين في مقدمة الذكصولوجيات الكيهكي بالطريقه السريعة",
      copticArabic:
        "شيرى نى أوتى بارثينوس: تى أورو إممى إن آليثينى: شيرى إبشوشو إنتى بين جينوس: آرى إجفونان إن إممانوئيل\n\nتينتى هو آرى بين ميفئى: أوتى إبروس تاتيس إيتين هوت: ناهرين بين تشويس إيسوس بخرستوس: إنتيف كانين نوفى نان إيفول",
      copticcoptic:
        "+ Ⲭⲉ̅ ⲛⲉ ⲱ̀ ϯⲡ̅ⲁ̅ⲣ̅ⲑ̅: ϯⲟⲩⲣⲱ ⲙ̀ⲙⲏⲓ ⲛ̀ⲁ̀ⲗⲏⲑⲓⲛⲏ: Ⲭⲉ̅ ⲡ̀ϣⲟⲩϣⲟⲩ ⲛ̀ⲧⲉ ⲡⲉⲛⲅⲉⲛ­ⲟⲥ: ⲁⲣⲉϫ̀ⲫⲟ ⲛⲁⲛ ⲛ̀Ⲉⲙⲙⲁⲛⲟ­ⲩⲏⲗ.\n\n+ Ⲧⲉⲛϯϩⲟ ⲁ̀ⲣⲓⲡⲉⲛⲙ­ⲉⲩⲓ̀: ⲱ̀ ϯⲡ̀ⲣⲟⲥⲧⲁⲧ­ⲏⲥ ⲉ̀ⲧⲉⲛϩⲟⲧ: ⲛⲁϩⲣⲉⲛ Ⲡⲉⲛ⳪ Ⲓⲏ̅ⲥ̅ Ⲡⲭ̅ⲥ̅: ⲛ̀ⲧⲉϥⲭⲁ ⲛⲉⲛⲛⲟⲃⲓ ⲛⲁⲛ ⲉ̀ⲃⲟⲗ.",
      arabicTranslation:
        "السلام لك أيتها العذراء الملكة الحقيقية الحقانية السلام لفخر جنسنا ولدت لنا عمانوئيل\n\nنسألك أن تذكرينا أيتها الشفيعة المؤتمنة أمام ربنا يسوع المسيح ليغفر لنا خطايانا",
    },
  ],
  "رابعة وخامسة وسادسة": [
    {
      id: "s1",
      title: "أوشية المسافرين (قبطي + عربي)",
      copticArabic:
        "طوبه إيجين نينيوتى نيم نين إسنيو إيطاف شى إى إبشيممو يى نى إثميفئى إيشى خين ماى نيفين سوتون نومويت تيرو إيتى إيفول هيتين إفيوم يى نى ياروؤو يى نيليمنى يى نيمويت إمموش يى إفئيرى إمبو جينموشى إن ريتى نيفين هينا إنتى بى إخرستوس بيننوتى تاسطوؤو إى نيئتى نؤو إم ما إن شوبى خين أو هيرينى إنتيف كانين نوفى نان إيفول.",
      copticcoptic:
        "Ⲧⲱⲃϩ ⲉ̀ϫⲉⲛ ⲛⲉⲛⲓⲟϯ ⲛⲉⲙ ⲛⲉⲛⲥ̀ⲛⲏⲟⲩ ⲉ̀ⲧⲁⲩϣⲉ ⲉ̀ⲡ̀ϣⲉⲙⲙⲟ: ⲓⲉ ⲛⲏⲉⲑⲙⲉⲩⲓ ⲉ̀ϣⲉ ϧⲉⲛ ⲙⲁⲓ ⲛⲓⲃⲉⲛ: ⲥⲟⲩⲧⲱⲛ ⲛⲟⲩⲙⲱⲓⲧ ⲧⲏⲣⲟⲩ: ⲓ̀ⲧⲉ ⲉ̀ⲃⲟⲗ ϩⲓⲧⲉⲛ ⲫ̀ⲓⲟⲙ: ⲓⲉ ⲛⲓⲓⲁⲣⲱⲟⲩ: ⲓⲉ ⲛⲓⲗⲩⲙⲛⲏ ⲓⲉ ⲛⲓⲙⲱⲓⲧ ⲙ̀ⲙⲟϣⲓ: ⲓⲉ ⲡⲓⲁ̀ⲏⲣ ⲓⲉ ⲉⲩⲓ̀ⲣⲓ ⲙ̀ⲡⲟⲩϫⲓⲛⲙⲟϣⲓ ⲛ̀ⲣⲏϯ ⲛⲓⲃⲉⲛ: ϩⲓⲛⲁ ⲛ̀ⲧⲉ Ⲡⲓⲭ̀ⲣⲓⲥⲧⲟⲥ Ⲡⲉⲛⲛⲟⲩϯ ⲧⲁⲥⲑⲱⲟⲩ ⲉ̀ⲛⲏⲉ̀ⲧⲉ ⲛⲟⲩⲟⲩ ⲙ̀ⲙⲁ ⲛ̀ϣⲱⲛⲓ ϧⲉⲛ ⲟⲩϩⲓⲣⲏⲛⲏ: ⲛ̀ⲧⲉϥⲭⲁ ⲛⲉⲛⲛⲟⲃⲓ ⲛⲁⲛ ⲉ̀ⲃⲟⲗ.",
      arabicTranslation:
        "أُطلبوا عن آبائنا وإخوتنا المسافرين، والذين يضمرون السفر في كل موضع، لكي يُسهل طرقهم أجمعين إن كان في البحر أو الأنهار أو البحيرات أو الطرق المسلوكة أو الجو أو المسافرين بكل نوع، لكي المسيح إلهنا يردهم إلى مساكنهم سالمين، ويغفر لنا خطايانا.",
    },
    {
      id: "s2",
      title: "ذكصولوجية شهر كيهك كي غار (كاملة)",
      copticArabic:
        "كيه غار أيشان صاجي إثفيتي : أوبي هارما إن شيرووبيميكون : بالاس ناخيسي أن إينيه : تين إيرماكاريزين إممو \n\n جيه أوندوس غارتي نا شيني : شا ني أفليوو إنتيه إبئى إن دافيد : إنطاتشني إنؤو إسمي إيفول هيتوتف : إثري صاجي إمبيه طايو \n\n جيه أه إفنوتي أوهي إيراتف خين ني ثوش إنتيه تي يوذيآه : أفتي إنتيف إسمي خين أوثيليل : أه إتفيلي إن يوذا شوبف إيروس \n\n إتفيلي إن يوذا تي تي بارثينوس : ثي إيطاس ميسي إمبين صوتير : أووه أون مين إنصا إثريه ماسف : أسؤهي إسؤى إمبارثينوس \n\n إيفول غارهيتين تي فوني : إنتيه غاربييل بي أنجيلوس : تين تي نيه إمبي شيريه تيزموس : أوتي ثيؤطوكوس ماريا \n\n شيري ني إيفول هيتين إفنوتي : شيري ني إيفول هيتين غابرييل : شيري ني إيفول هيطوتين : جي شيري ني تين تشيسي إممو \n\n بي أنجيلوس إثؤواب غابرييل : أفهي شين نوفي إنتي بارثينوس : مين إنصا بي أسبازموس : أفطاجرو إمموس خين بيف صاجي \n\n جي إمبير إيرهوتي ماريام : أري جيمي غار إن أو إهموت : خاتين إفنوتي هيبي غار تيرا إيرفوكي : أووه إنتي ميسي إن أو شيري \n\n إف إيه تي ناف إنجي إبتشويس إفنوتي : إمبي إثرنوس إنتي دافيد بيف يوت : إفنا إيه أورو إيجين إبئى إن ياكوب : شا إينيه إنتي بي إينيه \n\n إثفيه فاي تين تي أوأوو ني : هوس ثيؤطوكوس إنسيو نيفين : ماتيهو إي إبتشويس إإهري إيجون : إنتيف كانين نوفي نان إيفول \n\n شيري ني أو تي بارثينوس  : تي أوورو إممي إن أليثيني  : شيري إبشوشو إنتي بين جينوس  : أري إجفو نان إن إممانوئيل \n\n تين تيهو أري بين ميفئي  : أوتي بروستاتيس إتينهوت  : ناهرين بين تشويس إيسوس بي خريستوس  : إنتيف كا نين نوفي نان إيفول",
      copticcoptic:
        "+ Ⲕⲉ ⲅⲁⲣ ⲁⲓϣⲁⲛⲥ­ⲁϫⲓ ⲉⲑⲃⲏϯ : ⲱ̀ ⲡⲓϩⲁⲣⲙⲁ ⲛ̀ⲭⲉⲣⲟⲩⲃ­ⲓⲙⲓⲕⲟⲛ : ⲡⲁⲗⲁⲥ ⲛⲁϧⲓⲥⲓ ⲁⲛ ⲉ̀ⲛⲉϩ : ⲧⲉⲛⲉⲣⲙ­ⲁⲕⲁⲣⲓⲍ­ⲓⲛ ⲙ̀ⲙⲟ.\n\n+ Ϫⲉ ⲟⲛⲧⲱⲥ ⲅⲁⲣ ϯⲛⲁϣⲉⲛ­ⲏⲓ : ϣⲁ ⲛⲓⲁⲩⲗⲉ­ⲏⲟⲩ ⲛ̀ⲧⲉ ⲡ̀ⲏⲓ ⲛ̀Ⲇⲁ̅ⲇ̅ : ⲛ̀ⲧⲁϭⲓ ⲛ̀ⲟⲩⲥ̀ⲙⲏ ⲉ̀ⲃⲟⲗ ϩⲓⲧⲟⲧϥ : ⲉⲑⲣⲓⲥⲁ­ϫⲓ ⲙ̀ⲡⲉⲧⲁⲓⲟ.\n\n+ Ϫⲉ ⲁ̀ Ⲫϯ ⲟ̀ϩⲓ ⲉ̀ⲣⲁⲧϥ : ϧⲉⲛ ⲛⲓⲑⲱϣ ⲛ̀ⲧⲉ Ϯⲓⲟⲩⲇⲉⲁ̀ : ⲁϥϯ ⲛ̀ⲧⲉϥⲥ̀ⲙⲏ ϧⲉⲛ ⲟⲩⲑⲉⲗⲏⲗ : ⲁ̀ ⲧ̀ⲫⲩⲗⲏ ⲛ̀Ⲓⲟⲩⲇⲁ ϣⲟⲡϥ ⲉ̀ⲣⲟⲥ.\n\n+ Ⲧ̀ⲫⲩⲗⲏ ⲛ̀Ⲓⲟⲩⲇⲁ ⲧⲉ Ϯⲡ̅ⲁ̅ⲣ̅ⲑ̅ : ⲑⲏⲉ̀ⲧⲁⲥⲙⲓⲥⲓ ⲙ̀Ⲡⲉⲛⲥ̅ⲱ̅ⲣ̅ : ⲟⲩⲟϩ ⲟⲛ ⲙⲉⲛⲉⲛⲥⲁ ⲑ̀ⲣⲉⲥⲙⲁⲥϥ : ⲁⲥⲟ̀ϩⲓ ⲉⲥⲟⲓ ⲙ̀ⲡ̅ⲁ̅ⲣ̅ⲑ̅.\n\n+ Ⲉ̀ⲃⲟⲗ ⲅⲁⲣ ϩⲓⲧⲉⲛ ϯⲫⲱⲛⲏ : ⲛ̀ⲧⲉ Ⲅⲁⲃⲣⲓⲏⲗ ⲡⲓⲁⲅⲅⲉ­ⲗⲟⲥ : ⲧⲉⲛϯ ⲛⲉ ⲙ̀ⲡⲓⲬⲉ̅­ⲧⲓⲥⲙⲟⲥ : ⲱ̀ Ϯⲑⲉⲟ̀ⲧⲟⲕⲟⲥ Ⲙⲁⲣⲓⲁ.\n\n+ Ⲭⲉ̅ ⲛⲉ ⲉ̀ⲃⲟⲗ ϩⲓⲧⲉⲛ Ⲫϯ : Ⲭⲉ̅ ⲛⲉ ⲉ̀ⲃⲟⲗ ϩⲓⲧⲉⲛ Ⲅⲁⲃⲣⲓⲏⲗ : Ⲭⲉ̅ ⲛⲉ ⲉ̀ⲃⲟⲗ ϩⲓⲧⲟⲧⲉⲛ : ϫⲉ Ⲭⲉ̅ ⲛⲉ ⲧⲉⲛϭⲓⲥⲓ ⲙ̀ⲙⲟ.\n\n+ Ⲡⲓⲁⲅⲅⲉ­ⲗⲟⲥ ⲉ̅ⲑ̅ⲩ̅ Ⲅⲁⲃⲣⲓⲏⲗ : ⲁϥϩⲓϣⲉ­ⲛⲛⲟⲩϥⲓ ⲛ̀Ϯⲡ̅ⲁ̅ⲣ̅ⲑ̅ : ⲙⲉⲛⲉⲛⲥⲁ ⲡⲓⲁⲥⲡⲁ­ⲥⲙⲟⲥ : ⲁϥⲧⲁϫⲣⲟ ⲙ̀ⲙⲟⲥ ϧⲉⲛ ⲡⲉϥⲥⲁϫⲓ.\n\n+ Ϫⲉ ⲙ̀ⲡⲉⲣⲉⲣϩ­ⲟϯ Ⲙⲁⲣⲓⲁⲙ : ⲁ̀ⲣⲉϫⲓⲙⲓ ⲅⲁⲣ ⲛ̀ⲟⲩϩ̀ⲙⲟⲧ : ϧⲁⲧⲉⲛ Ⲫϯ ϩⲏⲡⲡⲉ ⲅⲁⲣ ⲧⲉⲣⲁⲉⲣ­ⲃⲟⲕⲓ : ⲟⲩⲟϩ ⲛ̀ⲧⲉⲙⲓⲥⲓ ⲛ̀Ⲟⲩϣⲏⲣⲓ.\n\n+ Ⲉϥⲉ̀ϯ ⲛⲁϥ ⲛ̀ϫⲉ Ⲡ̀⳪ Ⲫϯ : ⲙ̀ⲡⲓⲑ̀ⲣⲟⲛⲟⲥ ⲛ̀ⲧⲉ Ⲇⲁ̅ⲇ̅ ⲡⲉϥⲓⲱⲧ : ϥ̀ⲛⲁⲉⲣⲟⲩ­ⲣⲟ ⲉ̀ϫⲉⲛ ⲡ̀ⲏⲓ ⲛ̀Ⲓⲁⲕⲱⲃ : ϣⲁ ⲉ̀ⲛⲉϩ ⲛ̀ⲧⲉ ⲡⲓⲉ̀ⲛⲉϩ.\n\n+ Ⲉⲑⲃⲉ ⲫⲁⲓ ⲧⲉⲛϯⲱ̀ⲟⲩ ⲛⲉ : ϩⲱⲥ Ⲑⲉⲟ̀ⲧⲟⲕⲟⲥ ⲛ̀ⲥⲏⲟⲩ ⲛⲓⲃⲉⲛ : ⲙⲁϯϩⲟ ⲉ̀Ⲡ̀⳪ ⲉ̀ϩ̀ⲣⲏⲓ ⲉ̀ϫⲱⲛ : ⲛ̀ⲧⲉϥⲭⲁ ⲛⲉⲛⲛⲟⲃⲓ ⲛⲁⲛ ⲉ̀ⲃⲟⲗ.\n\n+ Ⲭⲉ̅ ⲛⲉ ⲱ̀ Ϯⲡ̅ⲁ̅ⲣ̅ⲑ̅ : ϯⲟⲩⲣⲱ ⲙ̀ⲙⲏⲓ ⲛ̀ⲁ̀ⲗⲏⲑⲓⲛⲏ : Ⲭⲉ̅ ⲡ̀ϣⲟⲩϣⲟⲩ ⲛ̀ⲧⲉ ⲡⲉⲛⲅⲉⲛ­ⲟⲥ : ⲁ̀ⲣⲉϫ̀ⲫⲟ ⲛⲁⲛ ⲛ̀Ⲉⲙⲙⲁⲛⲟ­ⲩⲏⲗ.\n\n+ Ⲧⲉⲛϯϩⲟ ⲁ̀ⲣⲉⲡⲉⲛⲙ­ⲉⲩⲓ̀ : ⲱ̀ ϯⲡ̀ⲣⲟⲥⲧⲁⲧ­ⲏⲥ ⲉ̀ⲧⲉⲛϩⲟⲧ : ⲛⲁϩⲣⲉⲛ Ⲡⲉⲛ⳪ Ⲓⲏ̅ⲥ̅ Ⲡⲭ̅ⲥ̅ : ⲛ̀ⲧⲉϥⲭⲁ ⲛⲉⲛⲛⲟⲃⲓ ⲛⲁⲛ ⲉ̀ⲃⲟⲗ.",
      arabicTranslation:
        "لأني إذا ما تكلمت من أجلك ، أيتها المركبة الشاروبيمية ، لساني لا يتعب، أبداً نغبطك \n\n لأنني حقاً امضي ، إلي ديار بيت داود ، لآخذ صوتاً من قِبَله ، لكي انطق بكرامتك \n\n لأن الله وقف ، في حدود اليهودية ، وأعطي صوته بتهليل ، و سبط يهوذا قبله إليه \n\n سبط يهوذا هو العذراء ، التي ولدت مخلصنا ، و أيضاً بعد ما ولدته ، بقيت عذراء \n\n فمن قِبَل صوت ، غبريال الملاك ، نعطيك السلام ، يا والدة الإله مريم \n\n السلام لك من قبل الله ، السلام لك من قبل غبريال ، السلام لك من قبلنا ، قائلين السلام لك نرفعك \n\n الملاك القدس غبريال، بشر العذراء مريم ، و بعد السلام ، قواها بقوله \n\n لا تخافي يا مريم ، لأنك وجدت نعمة، عند الله ها ستحبلين ، و تلدبن ابنا \n\n ويعطيه الرب الإله ، كرسي داود أبيه ، و يملك علي بيت يعقوب ، إلي أبد الأبد \n\n من أجل هذا نمجدك ، كوالدة الإله كل حين ، إسألي الرب عنا ، ليغفر لنا خطايانا \n\n السلام لك أيتها العذراء ، الملكة الحقيقية ، السلام لفخر جنسنا ، ولدت لنا عمانوئيل \n\n نسألك أذكرينا أيتها الشفيعة المؤتمنة أمام ربنا يسوع المسيح ليغفر لنا خطايانا",
    },
    {
      id: "s3",
      title:
        "هيتنيات شهر كيهك كاملة (للملاك غبريال المبشر + يوحنا المعمدان نسيب عمانوئيل + زكريا الكاهن واليصابات + يواقيم وحنه)",
      copticArabic:
        "هيتين ني إبريسفيا إنتي بي أرشي آنجيليوس إثؤواب غابرييل بي فاي شينوفي إبتشويس ...\n\nهيتين ني إبريسفيا إنتي بي سينجينيس إن إممانوئيل يوأنس إبشيري إن زخارياس إبتشويس ...\n\nهيتين ني إفشي إنتي بي أوويب زخارياس نيم تيف إسهيمي إليصابيت إبتشويس ...\n\nهيتين ني إفشي إنتي ني خيللوي إت اسماروؤوت يواكيم نيم آنَّا إبتشويس ...",
      copticcoptic:
        "Ϩⲓⲧⲉⲛ ⲛⲓⲡ̀ⲣⲉⲥⲃⲓⲁ: ⲛ̀ⲧⲉ ⲡⲓⲁⲣⲭⲏⲁⲅⲅⲉⲗⲟⲥ ⲉⲑⲟⲩⲁⲃ: Ⲅⲁⲃⲣⲓⲏⲗ ⲡⲓϥⲁⲓϣⲉⲛⲛⲟⲩϥⲓ: Ⲡ̀ϭⲟⲓⲥ ....\n\nϨⲓⲧⲉⲛ ⲛⲓⲡ̀ⲣⲉⲥⲃⲓⲁ: ⲛ̀ⲧⲉ ⲡⲓⲥⲩⲅⲅⲉⲛⲏⲥ ⲛ̀Ⲉⲙⲙⲁⲛⲟⲩⲏⲗ: Ⲓⲱⲁⲛⲛⲏⲥ ⲡ̀ϣⲏⲣⲓ ⲛ̀Ⲍⲁⲭⲁⲣⲓⲁⲥ: Ⲡ̀ϭⲟⲓⲥ....\n\nϨⲓⲧⲉⲛ ⲛⲓⲉⲩⲭⲏ: ⲛ̀ⲧⲉ ⲡⲓⲟⲩⲏⲃ Ⲍⲁⲭⲁⲣⲓⲁⲥ: ⲛⲉⲙ ⲧⲉϥⲥ̀ϩⲓⲙⲓ Ⲉ̀ⲗⲓⲥⲁⲃⲉⲧ: Ⲡ̀ϭⲟⲓⲥ ....\n\nϨⲓⲧⲉⲛ ⲛⲓⲉⲩⲭⲏ: ⲛ̀ⲧⲉ ⲛⲓϧⲉⲗⲗⲟⲓ ⲧ̀ⲥ̀ⲙⲁⲣⲱⲟⲩⲧ: Ⲓⲱⲁ̀ⲕⲓⲙ ⲛⲉⲙ Ⲁⲛⲛⲁ: Ⲡ̀ϭⲟⲓⲥ ....",
      arabicTranslation:
        "بشفاعات رئيس الملائكة الطاهر غبريال المبشر، يا رب ...\n\nبشفاعات نسيب عمانوئيل، يوحنا إبن زكريا، يا رب ...\n\nبصلوات زكريا الكاهن و إمرأته أليصابات يا رب ...\n\nبصلوات الشيخين المباركين يواقيم وحنة، يا رب ...",
    },
  ],
  "اعدادي وثانوي": [
    {
      id: "hs1",
      title: "لحن طاي شوري",
      copticArabic:
        "طاى شورى إن نوب إن كاثاروس إت فاى خا بى أروماطا إت خين نين ﭼيج إن آآرون بى أوويب إفطالى أو إستوى نوفى إى إبشوى إيجين بى ما إن إرشوؤوشى",
      copticcoptic:
        "+ Ⲧⲁⲓϣⲟⲩ­ⲣⲏ ⲛ̀ⲛⲟⲩⲃ ⲛ̀ⲕⲁⲑⲁⲣⲟⲥ: ⲉⲧϥⲁⲓ ϧⲁ ⲡⲓⲁⲣⲱⲙ­ⲁⲧⲁ: ⲉⲧϧⲉⲛ ⲛⲉⲛϫⲓϫ ⲛ̀Ⲁⲁⲣⲱⲛ ⲡⲓⲟ̀ⲩⲏⲃ: ⲉϥⲧⲁⲗⲉ ⲟⲩⲥ̀ⲑⲟⲓⲛⲟⲩ­ϥⲓ ⲉ̀ⲡ̀ϣⲱⲓ ⲉ̀ϫⲉⲛ ⲡⲓⲙⲁⲛ̀ⲉⲣϣⲱⲟⲩ­ϣⲓ.",
      arabicTranslation:
        "هذه المجمرة الذهب النقى، الحاملة العنبر، التي في يدى هارون الكاهن، يرفع بخورا على المذبح",
      hazzatImage: "/photos/طاي شوري.png",
    },
    {
      id: "hs2",
      title: "ابصالية الهوس الثاني كاملة لشهر كيهك",
      copticArabic:
        "أباهيت نيم بالاس : هوس إتي إترياس : أجيا إترياس  : إليسون إيماس.\n\nفون نيفين سيهوس ناك : أووه سي إرفوك ناك : أجيا إترياس : إليسون إيماس.\n\nجي غار إنثوك بينوتي : بين سوتير أووه بي نيشتي : أجيا إترياس : إليسون إيماس.\n\nذيس بوذي كيريون : أفئي أفسوتي إممون : أجيا إترياس : إليسون إيماس.\n\nإثفي نيك هاب إممي : ماإتسافوي إنيك ميثمي : أجيا إترياس : إليسون إيماس.\n\nذي أوش بي بيك ناي : جيم بين شيني خين بيك أوجاي : أجيا إترياس : إليسون إيماس.\n\nيس هيبي أنوك : إي إفوت هاروك : أجيا إترياس : إليسون إيماس.\n\nثوك تي تي جوم نيم بي أوؤو : أو بي أورو إنتى إب أوؤو : أجيا إترياس : إليسون إيماس.\n\nإيسوس بي تين هيلبيس : خين نين إثليبسيس : أجيا إترياس : إليسون إيماس.\n\nإك إسماروؤوت إيوس ثيؤس : ناهمين خين ني بي رازموس : أجيا إترياس : إليسون إيماس.\n\nلاؤس نيفين سيهوس ناك : أو إبؤرو بخرستوس : أجيا إترياس : إليسون إيماس.\n\nموي نان إنتيك هيريني : ماطالتشو إن نين شوني : أجيا إترياس : إليسون إيماس.\n\nإنثوك أو ريف شينهيت : أووه إن نا إيت : أجيا إترياس : إليسون إيماس.\n\nإك إسماروؤوت إنثوك : تين هوس ناك إسمو إيروك : أجيا إترياس : إليسون إيماس.\n\nأونيشتي إنطا إفمي : بي ريفتي هاب إممي : أجيا إترياس : إليسون إيماس.\n\nبيك ران إت إسماروؤوت : أو بي لوغوس إنطا إفمي : أجيا إترياس : إليسون إيماس.\n\nرويس إيرون  : خين تيك ميت أغاثوس : أجيا إترياس: إليسون إيماس.\n\nسوتيم اي ني ارنوفي : خين نو أنانكي : أجيا إترياس : إليسون إيماس.\n\nطا إبسيشي نيم بانوس : أو لو إ أورانوس : أجيا إترياس : إليسون إيماس.\n\nإيوس ثيؤس بين نوتي : موي نان إن أوسوتي : أجيا إترياس : إليسون إيماس.\n\nإفنوتي بي نا إيت : بي ريف أوأو إن هيت : أجيا إترياس : إليسون إيماس.\n\nإكؤواب إكؤواب إكؤواب : إبشيري إم في إثؤواب : أجيا إترياس : إليسون إيماس.\n\nإبسيشي إنين يوتي : ما إمتون نوؤو أو بي ريف سوتي : أجيا إترياس : إليسون إيماس.\n\nأوبين نيب أري بين ميفئي : خين تيك ميت أورو إن نا نيفيؤوي : أجيا إترياس : إليسون إيماس.",
      copticcoptic:
        "+ Ⲁⲡⲁϩⲏⲧ ⲛⲉⲙ ⲡⲁⲗⲁⲥ: ϩⲱⲥ ⲉ̀ϯⲧⲣⲓⲁⲥ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲃⲟⲛ Ⲛⲓⲃⲉⲛ ⲥⲉϩⲱⲥ ⲛⲁⲕ: ⲟⲩⲟϩ ⲥⲉⲉⲣⲃⲱⲕ ⲛⲁⲕ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲅⲉ ⲅⲁⲣ ⲛ̀ⲑⲟⲕ Ⲡⲉⲛⲟⲩϯ: Ⲡⲉⲛⲥ̅ⲱ̅ⲣ̅ ⲟⲩⲟϩ ⲡⲓⲛⲓϣϯ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲇⲉⲥⲡⲟⲩ­ⲇⲉ ⲕⲩⲣⲓⲟⲛ: ⲁϥⲓ̀ ⲁϥⲥⲱϯ ⲙ̀ⲙⲟⲛ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲉⲑⲃⲉ ⲛⲉⲥⲕϩⲁⲡ ⲙ̀ⲙⲏⲓ: ⲙⲁⲧⲥⲁⲃ­ⲟⲓ ⲉ̀ⲛⲉⲕⲙⲉⲑ­ⲙⲏⲓ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲍⲉⲟϣ ⲡⲉ ⲡⲉⲕⲛⲁⲓ: ϫⲉⲙ ⲡⲉⲛϣⲓⲛⲓ ϧⲉⲛ ⲡⲉⲕⲟⲩϫ­ⲁⲓ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲏⲥ ϩⲏⲡⲡⲉ ⲁ̀ⲛⲟⲕ: ⲉⲓⲉ̀ⲫⲱⲧ ϩⲁⲣⲟⲕ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲑⲱⲕ ⲧⲉ ϯϫⲟⲙ ⲛⲉⲙ ⲡⲓⲱ̀ⲟⲩ: ⲱ ⲡⲓⲟⲩⲣⲟ ⲛ̀ⲧⲉ ⲡ̀ⲱ̀ⲟⲩ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲓⲏ̅ⲥ̅ ⲡⲉ ⲧⲉⲛϩⲉⲗ­ⲓⲥ: ϧⲉⲛ ⲛⲉⲛⲑ̀ⲗⲩⲫⲥⲓⲥ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲕ̀ⲥ̀ⲙⲁⲣⲟⲱⲧ Ⲩⲥ̅ Ⲑⲥ̅: ⲛⲁϩⲙⲉⲛ ϧⲉⲛ ⲛⲓⲡⲓⲣⲁ­ⲥⲙⲟⲥ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲗⲁⲟⲥ ⲛⲓⲃⲉⲛ ⲥⲉϩⲱⲥ ⲛⲁⲕ: ⲱ̀ ⲡ̀ⲟⲩⲣⲟ Ⲡⲭ̅ⲥ̅: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲙⲟⲓ ⲛⲁⲛ ⲛ̀ⲧⲉⲕϩⲓⲣ­ⲏⲛⲏ: ⲙⲁⲧⲁⲗϭⲟ ⲛ̀ⲛⲉⲛϣⲱⲛⲓ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲛ̀ⲑⲟⲕ ⲟⲩⲣⲉϥϣ­ⲉⲛϩⲏⲧ: ⲟⲩⲟϩ ⲛ̀ⲛⲁⲏⲧ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲝⲙⲁⲣⲱⲟ­ⲩⲧ ⲛ̀ⲑⲟⲕ: ⲧⲉⲛϩⲱⲥ ⲛⲁⲕ ⲥ̀ⲙⲟⲩ ⲉ̀ⲣⲟⲕ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲟⲩⲛⲓϣϯ ⲛ̀ⲧⲁⲫ̀ⲙⲏⲓ: ⲡⲓⲣⲉϥϯ­ϩⲁⲡ ⲙ̀ⲙⲏⲓ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲡⲉⲕⲣⲁⲛ ⲉⲧⲥ̀ⲙⲁⲣⲱⲟⲩⲧ: ⲱ̀ ⲡⲓⲗⲟⲅⲟⲥ ⲛ̀ⲧⲁⲫ̀ⲙⲏⲓ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲣⲱⲓⲥ ⲉ̀ⲡⲟⲛ ⲱ̀ Ⲡⲭ̅ⲥ̅: ϧⲉⲛ ⲧⲉⲕⲙⲉⲧⲁ̀ⲅⲁⲑⲟⲥ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲥⲱⲧⲉⲙ ⲉ̀ⲛⲓⲡⲉϥⲉ­ⲣⲛⲟⲃⲓ: ϧⲉⲛ ⲛⲟⲩⲁ̀ⲛⲁⲅⲕⲏ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲧⲁⲯⲩⲭⲏ ⲛⲉⲙ ⲡⲁⲛⲟⲩⲥ: ⲱ̀ⲗⲟⲩ ⲉⲟⲩⲣⲁⲛ­ⲟⲥ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲩⲥ̅ Ⲑⲥ̅ Ⲡⲉⲛⲛⲟⲩϯ: ⲙⲟⲓ ⲛⲁⲛ ⲛ̀ⲟⲩⲥⲱϯ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲫϯ ⲡⲓⲛⲁⲏⲧ: ⲡⲓⲣⲉϥⲱ­ⲟⲩⲛ̀ϩⲏⲧ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲭ̀ⲟⲩⲁⲃ ⲭⲭ̀ⲟⲩⲁⲃ ⲭ̀ⲭⲟⲩⲁⲃ: ⲡ̀ϣⲏⲣⲓ ⲙ̀Ⲫⲏ̅̅ⲉ̅ⲑ̅ⲩ̅: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲯⲩⲭ⏢ ⲛ̀ⲛⲉⲛⲓⲟϯ: ⲙⲁⲙ̀ⲧⲟⲛ ⲛⲱⲟⲩ ⲱ̀ ⲡⲓⲣⲉϥⲥ­ⲱϯ: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.\n\n+ Ⲱ ⲡⲉⲛⲛⲏⲃ ⲣ̀ⲓⲡⲉⲛⲙⲉ­ⲩⲓ̀: ϧⲉⲛ ⲧⲉⲕⲙⲉⲧ­ⲟⲩⲣⲟ ⲛ̀ⲛⲁ ⲛⲓⲫⲏⲟⲩⲓ̀: ⲁ̀ⲅⲓⲁ ⲧ̀ⲣⲓⲁⲥ: ⲉ̀ⲗⲉⲏ̀ⲥⲟⲛ ⲏ̀ⲙⲁⲥ.",
      arabicTranslation:
        "قلبي ولساني: للثالوث يسبحان : أيها الثالوث : القدوس إرحمنا.\n\nكل أحد يسبحك : ويتعبد لك : أيها الثالوث : القدوس إرحمنا.\n\nلأنك أنت إلهنا : مخلصنا العظيم: أيها الثالوث : القدوس إرحمنا.\n\nأيها السيد الرب: أتى وخلصنا : أيها الثالوث : القدوس إرحمنا.\n\nمن أجل أحكامك: الحقيقية علمني عدلك: أيها الثالوث : القدوس إرحمنا.\n\nكثيرة هي رحمتك: تعهدنا بخلاصك: أيها الثالوث : القدوس إرحمنا.\n\nهوذا أنا ألتجأت: إليك: أيها الثالوث : القدوس إرحمنا.\n\nلك القوة والمجد: يا ملك المجد: أيها الثالوث : القدوس إرحمنا.\n\nيسوع هو رجاؤنا: في شدائدنا: أيها الثالوث : القدوس إرحمنا.\n\nتباركت يا أبن الله: نجنا من التجارب: أيها الثالوث : القدوس إرحمنا.\n\nكل الشعوب تسبحك: ايها الملك المسيح: أيها الثالوث : القدوس إرحمنا.\n\nأعطنا سلامك: إشف أمراضنا: أيها الثالوث : القدوس إرحمنا.\n\nأنت المتحنن وأنت الرحوم: أيها الثالوث : القدوس إرحمنا.\n\nتباركت أنت نسبحك ونباركك: أيها الثالوث : القدوس إرحمنا.\n\nعظيم بالحقيقة: الديان العادل: أيها الثالوث : القدوس إرحمنا.\n\nإسمك مبارك: أيها الكلمة الحقيقي: أيها الثالوث : القدوس إرحمنا.\n\nأحرسنا أيها المسيح: بصلاحك: أيها الثالوث : القدوس إرحمنا.\n\nإسمع الخطاة: في شدائدهم: أيها الثالوث : القدوس إرحمنا.\n\nنفسي وعقلي: إرفعهما إلى السماء: أيها الثالوث : القدوس إرحمنا.\n\nيا إبن الله إلهنا: أعطنا خلاصًا: أيها الثالوث : القدوس إرحمنا.\n\nالله الرحوم: طويل الأناة: أيها الثالوث : القدوس إرحمنا.\n\nقدوس قدوس قدوس: يا أبن القدوس: أيها الثالوث : القدوس إرحمنا.\n\nأباؤنا الراقدون: نيحهم أيها المخلص: أيها الثالوث : القدوس إرحمنا.\n\nيا ملكنا أذكرنا: في ملكوتك السماوي : أيها الثالوث  : القدوس إرحمنا.",
    },
    {
      id: "hs3",
      title:
        "مرد الابركسيس الأحد الأول (شيري غابرييل بي نيشتي ان ارشي انجيلوس) ",
      copticArabic:
        "شيرى غابرييل : بى نيشتى إن أرشى أنجيلوس : شيرى فى إيطاف هى شينوفى : إم ماريا تى بارثينوس .",
      copticcoptic:
        "Ⲭⲉⲣⲉ Ⲅⲁⲃⲣⲓⲏⲗ: ⲡⲓⲛⲓϣϯ ⲛ̀ⲁⲣⲭⲏⲁⲅⲅⲉⲗⲟⲥ: ⲭⲉⲣⲉ ⲫⲏⲉ̀ⲧⲁϥϩⲓϣⲉⲛⲛⲟⲩϥⲓ: ⲙ̀Ⲙⲁⲣⲓⲁ Ϯⲡⲁⲣⲑⲉⲛⲟⲥ.",
      arabicTranslation:
        "السلام لغبريال ، رئيس الملائكة العظيم ، السلام للذى بشر ، مريم العذراء .",
      hazzatImage: "/photos/شيريه غابرييل بي نيشتي.png",
    },
  ],
};

// ======================================================================
// أيقونة الترس (Gear Icon SVG Component)
// ======================================================================

// --- دالة اكتشاف iOS ---
function isIOSDevice() {
  const nav = window.navigator as Navigator & {
    maxTouchPoints?: number;
    platform?: string;
  };

  return (
    /iPad|iPhone|iPod/.test(nav.userAgent) ||
    (nav.platform === "MacIntel" && (nav.maxTouchPoints ?? 0) > 1)
  );
}

// --- المكون الرئيسي ---
export default function PreparatoryPage() {
  const [selectedStage, setSelectedStage] = useState<string>("");
  const [fullscreenLyrics, setFullscreenLyrics] = useState<Video | null>(
    null,
  );
  const [viewMode, setViewMode] = useState<ViewMode>("videos");
  const [isIOS, setIsIOS] = useState(false);

  const [showCopticArabic, setShowCopticArabic] = useState(true);
  const [showArabic, setShowArabic] = useState(true);
  const [showCoptic, setShowCoptic] = useState(true);
  const [fontSize, setFontSize] = useState(12);

  // حجم الخط محفوظ في مفتاح مشترك مع المكتبة
  useEffect(() => {
    setFontSize(loadFontSize());
  }, []);
  useEffect(() => {
    saveFontSize(fontSize);
  }, [fontSize]);
  const [isHazzatZoomed, setIsHazzatZoomed] = useState(false);
  // ====== شبكة المراحل بتتطوى بعد الاختيار ======
  const [pickerOpen, setPickerOpen] = useState(true);
  // اختيار المرحلة من جوه شاشة اللحن
  const [modalPickerOpen, setModalPickerOpen] = useState(false);

  const [showControlsPanel, setShowControlsPanel] = useState(false);

  const [expandedIndices, setExpandedIndices] = useState<
    Record<number, boolean>
  >({});

  // ====== Ref للإغلاق الذكي عند النقر خارج القائمة ======
  const controlsPanelRef = useRef<HTMLDivElement>(null);
  const lastPrewarmedUrls = useRef<Set<string>>(new Set());

  // ====== Refs لاستعادة اللحن المفتوح بعد التحديث ======
  const lyricsScrollRef = useRef<HTMLDivElement | null>(null);
  const lyricsScrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRestoreRef = useRef<{
    context: SavedHymnContext;
    lyricsScroll: number | null;
  } | null>(null);

  // ====== قراءة سياق اللحن المحفوظ مرة واحدة عند التحميل ======
  useEffect(() => {
    const savedHymn = loadSessionState<SavedHymnContext>(STORAGE_KEYS.hymn);
    const savedLyricsScroll = loadSessionState<number>(
      STORAGE_KEYS.lyricsScroll,
    );
    const isValidStage = STAGES.some((s) => s.key === savedHymn?.stage);
    pendingRestoreRef.current =
      savedHymn && isValidStage && typeof savedHymn.id === "string"
        ? {
            context: savedHymn,
            lyricsScroll:
              typeof savedLyricsScroll === "number" ? savedLyricsScroll : null,
          }
        : null;
  }, []);

  // ====== حفظ سياق اللحن المفتوح ======
  useEffect(() => {
    if (fullscreenLyrics && selectedStage) {
      saveSessionState(STORAGE_KEYS.hymn, {
        stage: selectedStage,
        id: fullscreenLyrics.id,
      });
    }
  }, [fullscreenLyrics, selectedStage]);

  // ====== استعادة اللحن المفتوح وموضع التمرير بعد التحديث ======
  useEffect(() => {
    const pending = pendingRestoreRef.current;
    if (!pending) return;

    // طبّق المرحلة المحفوظة أولاً ثم ابحث عن اللحن
    if (selectedStage !== pending.context.stage) {
      setSelectedStage(pending.context.stage);
      return;
    }

    pendingRestoreRef.current = null;

    const stageVideos = preparatoryVideos[selectedStage] || [];
    const video = stageVideos.find((v) => v.id === pending.context.id);
    if (video) {
      setFullscreenLyrics(video);
      const scrollTop = pending.lyricsScroll ?? 0;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (lyricsScrollRef.current) {
            lyricsScrollRef.current.scrollTop = scrollTop;
          }
        });
      });
    }
  }, [selectedStage]);

  // ====== اكتشاف iOS ======
  useEffect(() => {
    setIsIOS(isIOSDevice());
  }, []);

  // ====== useEffect للإغلاق الذكي (Click Outside to Close) ======
  useEffect(() => {
    if (!showControlsPanel) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (
        controlsPanelRef.current &&
        !controlsPanelRef.current.contains(event.target as Node)
      ) {
        setShowControlsPanel(false);
      }
    };

    const timer = setTimeout(() => {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside);
    }, 100);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [showControlsPanel]);

  const hazzatImagesCount = useMemo(() => {
    if (!fullscreenLyrics) return 0;
    return [
      fullscreenLyrics.hazzatImage,
      fullscreenLyrics.hazzatImage2,
      fullscreenLyrics.hazzatImage3,
    ].filter(Boolean).length;
  }, [fullscreenLyrics]);

  // ====== useEffect لتحميل صور الهزات مسبقاً ======
  // التسجيلات الصوتية بتيجي من الشبكة وقت التشغيل، فمفيش تحميل مسبق ليها
  useEffect(() => {
    if (!selectedStage) return;

    const allUrlsToPrewarm: string[] = [];
    const videos = preparatoryVideos[selectedStage] || [];

    videos.forEach((v) => {
      if (v.hazzatImage) allUrlsToPrewarm.push(v.hazzatImage);
      if (v.hazzatImage2) allUrlsToPrewarm.push(v.hazzatImage2);
      if (v.hazzatImage3) allUrlsToPrewarm.push(v.hazzatImage3);
    });

    if (allUrlsToPrewarm.length > 0) {
      const uniqueUrls = [...new Set(allUrlsToPrewarm)];
      const newUrls = uniqueUrls.filter(
        (url) => !lastPrewarmedUrls.current.has(url),
      );

      if (newUrls.length > 0) {
        console.log(
          `[Preparatory] طلب تخزين مسبق لـ ${newUrls.length} مورد جديد (من أصل ${uniqueUrls.length})`,
          { selectedStage },
        );
        newUrls.forEach((url) => lastPrewarmedUrls.current.add(url));
        prewarmImages(newUrls);
      }
    }
  }, [selectedStage]);

  // ====== Memoized handlers for performance ======
  const handleStageSelect = useCallback((stageKey: string) => {
    setSelectedStage(stageKey);
    setPickerOpen(false);
    setModalPickerOpen(false);
    setFullscreenLyrics(null);
    setShowControlsPanel(false);
    setViewMode("videos");
    pendingRestoreRef.current = null;
    clearSessionState(STORAGE_KEYS.hymn);
    clearSessionState(STORAGE_KEYS.lyricsScroll);
  }, []);

  const handleLyricsScroll = useCallback(
    (event: React.UIEvent<HTMLDivElement>) => {
      const scrollTop = event.currentTarget.scrollTop;
      if (lyricsScrollTimer.current !== null) {
        clearTimeout(lyricsScrollTimer.current);
      }
      lyricsScrollTimer.current = setTimeout(() => {
        saveSessionState(
          STORAGE_KEYS.lyricsScroll,
          Math.round(scrollTop),
        );
      }, 150);
    },
    [],
  );

  const closeLyricsModal = useCallback(() => {
    setFullscreenLyrics(null);
    setShowControlsPanel(false);
    setModalPickerOpen(false);
    clearSessionState(STORAGE_KEYS.hymn);
    clearSessionState(STORAGE_KEYS.lyricsScroll);
  }, []);

  // ====== زر الرجوع في الهاتف: يُغلق العنصر المفتوح أولاً ======
  useBackHandler(!!fullscreenLyrics, closeLyricsModal);
  useBackHandler(showControlsPanel, () => setShowControlsPanel(false));

  const stageKey = useMemo(() => {
    if (!selectedStage) return null;
    if (selectedStage === "رابعة وخامسة وسادسة")
      return STAGE_KEYS.FOURTH_FIFTH_SIXTH;
    if (selectedStage === "اعدادي وثانوي") return STAGE_KEYS.MIDDLE_HIGH;
    return null;
  }, [selectedStage]);

  const riteContent = useMemo(() => {
    if (viewMode === "rites" && stageKey && preparatoryData[stageKey]) {
      return preparatoryData[stageKey].first || [];
    }
    return [];
  }, [viewMode, stageKey]);

  // ====== Memoized computed values ======
  const visibleColumns = useMemo(
    () => [showCopticArabic, showArabic, showCoptic].filter(Boolean).length,
    [showCopticArabic, showArabic, showCoptic],
  );

  const disabledColumns = useMemo(() => 3 - visibleColumns, [visibleColumns]);
  const selectedStageLabel = selectedStage
    ? (STAGES.find((stage) => stage.key === selectedStage)?.label ?? "")
    : "";

  // صفوف شاشة اللحن — الشكل نفسه في LyricsModal
  const lyricRows = useMemo(
    () => (fullscreenLyrics ? buildPreparatoryRows(fullscreenLyrics) : []),
    [fullscreenLyrics],
  );

  const maxFontSize = 20 + disabledColumns * 2;

  useEffect(() => {
    setFontSize((prev) => Math.min(Math.max(prev, 10), maxFontSize));
  }, [maxFontSize]);

  // ====== رابط التسجيل الصوتي للحن المفتوح ======
  const fullscreenAudioUrl = useMemo(() => {
    if (!fullscreenLyrics || !selectedStage) return undefined;
    const stage = STAGES.find((item) => item.key === selectedStage);
    const list = preparatoryVideos[selectedStage] ?? [];
    const index = list.findIndex((item) => item.id === fullscreenLyrics.id);
    if (!stage || index < 0) return undefined;
    return getPreparatoryAudioUrl(stage.slug, index + 1);
  }, [fullscreenLyrics, selectedStage]);

  const showRiteToggle =
    selectedStage === "رابعة وخامسة وسادسة" ||
    selectedStage === "اعدادي وثانوي";

  return (
    <div className="min-h-screen flex flex-col bg-gray-950 text-white font-sans">
      <style dangerouslySetInnerHTML={{ __html: copticStyles }} />
      <Header />
      <main className="flex-1 page-bg-setup bg-melodies relative">
        <div className="bg-overlay" />
        <div className="relative z-10 pb-10">
          <div className="bg-gradient-to-b from-blue-900/30 to-transparent py-10 px-4 text-center">
            <h1 className="text-4xl font-bold text-blue-400 mb-3">
              المنهج التمهيدي
            </h1>
            <p className="text-gray-400">
              اختر المرحلة لعرض المنهج الدراسي
            </p>
          </div>

          <div className="max-w-6xl mx-auto px-4">
            {/* شريط مضغوط: المرحلة اللي اتختارت، وزرار يرجع الشبكة */}
            {!pickerOpen && selectedStage && (
              <div className="flex flex-wrap items-center justify-center gap-3 mb-6 animate-in fade-in duration-200">
                <span className="px-6 py-2.5 rounded-full border-2 border-blue-400 bg-blue-600 font-bold shadow-lg">
                  {selectedStageLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="px-4 py-2 rounded-full border-2 border-slate-600/70 bg-slate-800 font-bold text-sm hover:border-slate-400 transition-colors"
                >
                  تغيير
                </button>
              </div>
            )}

            {/* Stage Tabs */}
            {(pickerOpen || !selectedStage) && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-10">
                {STAGES.map((stage) => (
                  <button
                    key={stage.key}
                    onClick={() => handleStageSelect(stage.key)}
                    className={`p-4 rounded-xl border-2 transition-all font-bold ${
                      selectedStage === stage.key
                        ? "bg-blue-600 border-blue-400 shadow-lg scale-95"
                        : "bg-slate-800 border-slate-600/70 shadow-md shadow-black/30 hover:border-slate-400"
                    }`}
                  >
                    {stage.label}
                  </button>
                ))}
              </div>
            )}

            {/* View Mode Toggle */}
            {showRiteToggle && (
              <div className="flex justify-center mb-10">
                <div className="flex bg-gray-900/50 p-1 rounded-2xl border border-white/5">
                  <button
                    onClick={() => setViewMode("videos")}
                    className={`px-6 py-2 rounded-xl font-bold transition-all ${
                      viewMode === "videos"
                        ? "bg-blue-600 text-white shadow-lg"
                        : "text-gray-400 hover:text-white"
                    }`}
                  >
                    ألحان المرحلة
                  </button>
                  <button
                    onClick={() => setViewMode("rites")}
                    className={`px-6 py-2 rounded-xl font-bold transition-all ${
                      viewMode === "rites"
                        ? "bg-blue-600 text-white shadow-lg"
                        : "text-gray-400 hover:text-white"
                    }`}
                  >
                    طقس الألحان
                  </button>
                </div>
              </div>
            )}

            {/* Content Area */}
            {!selectedStage ? (
              <div className="py-10 text-center text-gray-400">
                اختر مرحلة من الأعلى للبدء
              </div>
            ) : viewMode === "videos" ? (
              <div className="hymn-list">
                {preparatoryVideos[selectedStage]?.map((video, index) => (
                  <button
                    key={video.id}
                    type="button"
                    onClick={() => {
                      pendingRestoreRef.current = null;
                      setFullscreenLyrics(video);
                    }}
                    className="hymn-list-item"
                    aria-label={`عرض كلمات اللحن: ${video.title}`}
                  >
                    <span className="hymn-list-item__number" aria-hidden="true">
                      {toArabicDigits(index + 1)}
                    </span>
                    <span className="hymn-list-item__body">
                      <span className="hymn-list-item__title">
                        {video.title}
                      </span>
                      <span className="hymn-list-item__meta">
                        <span className="hymn-list-item__lang">
                          عربي وقبطي
                        </span>
                        <svg
                          className="hymn-list-item__audio"
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor" />
                          <path
                            d="M15.5 8.5a5 5 0 0 1 0 7"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                          />
                          <path
                            d="M18 6a8.5 8.5 0 0 1 0 12"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                          />
                        </svg>
                      </span>
                    </span>
                    <span className="hymn-list-item__arrow" aria-hidden="true">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M15 18l-6-6 6-6" />
                      </svg>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {riteContent.length === 0 ? (
                  <div className="col-span-full text-center p-8 bg-gray-800 rounded-xl border border-blue-500/30">
                    <div className="text-5xl mb-4">📖</div>
                    <p className="text-gray-400">لا يوجد محتوى لهذه المرحلة</p>
                  </div>
                ) : (
                  riteContent.map((item: PreparatoryItem, index: number) => (
                    <div
                      key={index}
                      className="bg-gray-900 rounded-3xl overflow-hidden border border-white/5 shadow-2xl hover:border-blue-500/30 transition-all flex flex-col"
                    >
                      <div className="p-6 flex flex-col h-full">
                        <h3 className="text-xl font-bold text-blue-400 mb-6 min-h-[3.5rem] flex items-center">
                          {item.title}
                        </h3>
                        <button
                          onClick={
                            item.content
                              ? () =>
                                  setExpandedIndices((prev) => ({
                                    ...prev,
                                    [index]: !prev[index],
                                  }))
                              : undefined
                          }
                          disabled={!item.content}
                          className={`w-full py-3 rounded-xl font-bold transition-all mb-4 ${
                            item.content
                              ? expandedIndices[index]
                                ? "bg-blue-600 text-white shadow-lg"
                                : "bg-blue-600/10 text-blue-400 border border-blue-600/30 hover:bg-blue-600/20"
                              : "bg-blue-600/10 text-blue-400 border border-blue-600/30 opacity-60 cursor-not-allowed"
                          }`}
                        >
                          {item.content
                            ? expandedIndices[index]
                              ? "إخفاء طقس اللحن"
                              : "عرض طقس اللحن"
                            : "⏳ قريباً"}
                        </button>
                        {expandedIndices[index] && item.content && (
                          <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                            <div className="h-px bg-white/10 mb-4" />
                            <p
                              className="text-gray-300 leading-relaxed whitespace-pre-line coptic-content"
                              dangerouslySetInnerHTML={{
                                __html: toArabicNumerals(item.content),
                              }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* ================================================================
          مودال نصوص اللحن
      ================================================================ */}
      <LyricsModal
        lyrics={fullscreenLyrics}
        audioUrl={fullscreenAudioUrl}
        audioSubtitle={selectedStage || "المنهج التمهيدي"}
        rows={lyricRows}
        renderHtml={false}
        fontSize={fontSize}
        setFontSize={setFontSize}
        maxFontSize={maxFontSize}
        visibleColumns={visibleColumns}
        showArabic={showArabic}
        setShowArabic={setShowArabic}
        showCoptic={showCoptic}
        setShowCoptic={setShowCoptic}
        showCopticArabic={showCopticArabic}
        setShowCopticArabic={setShowCopticArabic}
        showControlsPanel={showControlsPanel}
        setShowControlsPanel={setShowControlsPanel}
        controlsPanelRef={controlsPanelRef}
        isHazzatZoomed={isHazzatZoomed}
        setIsHazzatZoomed={setIsHazzatZoomed}
        onClose={closeLyricsModal}
        onScroll={handleLyricsScroll}
        scrollRef={lyricsScrollRef}
        stageLabel={selectedStageLabel || "التمهيدي"}
        pickerOpen={modalPickerOpen}
        setPickerOpen={setModalPickerOpen}
        stageGridClass="grid grid-cols-2 md:grid-cols-4 gap-3"
        stageItems={STAGES}
        selectedStageKey={selectedStage}
        onPickStage={handleStageSelect}
        levels={[]}
        onPickLevel={() => {}}
        hazzatImagesCount={hazzatImagesCount}
        showHazatSubtitle={false}
        gearStrokeWidth={1.8}
        hazatNotice={
          <div className="rounded-xl border border-slate-600/40 bg-slate-800/50 px-4 py-2.5 text-xs font-bold text-slate-300 text-center leading-relaxed">
            الهزات تظهر تلقائياً أسفل الكلمات عند توفرها
          </div>
        }
        isIOS={isIOS}
      />

      <Footer />
    </div>
  );
}
