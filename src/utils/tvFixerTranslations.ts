import { findLanguageOption } from "../data/worldLanguages";

export interface TvFixerTranslation {
  tabLabel: string;
  title: string;
  description: string;
  photoCardTitle: string;
  cameraBtn: string;
  galleryBtn: string;
  removePhotoBtn: string;
  photoReadyBadge: string;
  invalidImageError: string;
  problemLabel: string;
  problemPlaceholder: string;
  quickIssuesLabel: string;
  quickIssues: string[];
  fixBtn: string;
  fixingBtn: string;
  emptyError: string;
  generateError: string;
  diagnosisLabel: string;
  stepsLabel: string;
  followUpBoxTitle: string;
  followUpPlaceholder: string;
  followUpPhotoBtn: string;
  followUpCameraBtn: string;
  followUpSendBtn: string;
  followUpSendingBtn: string;
  newIssueBtn: string;
  historyYouLabel: string;
  historyTechLabel: string;
  photoAttachedTag: string;
  defaultFollowUpQuestion: string;
}

const TV_FIXER_COPY: Record<string, TvFixerTranslation> = {
  ar: {
    tabLabel: "صيانة TV",
    title: "📺 مساعد تصليح التلفاز والريسيفر",
    description:
      "الأطفال خربوا إعدادات التلفاز أو اختفت القنوات؟ صوّر شاشة التلفاز أو الريموت وسنرشدك أين تضغط خطوة بخطوة حتى يتصلح",
    photoCardTitle: "صورة شاشة التلفاز أو الريموت كنترول",
    cameraBtn: "📸 صوّر شاشة التلفاز بالكاميرا",
    galleryBtn: "🖼️ اختر صورة من المعرض",
    removePhotoBtn: "حذف الصورة",
    photoReadyBadge: "تم إرفاق الصورة — اضغط على «أصلح التلفاز الآن» ليبدأ الفحص",
    invalidImageError: "يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).",
    problemLabel: "نوع المشكلة أو ماركة التلفاز/الريسيفر (اختياري)",
    problemPlaceholder:
      "اكتب نوع المشكلة أو ماركة التلفاز/الريسيفر إن أمكن (مثلاً: الشاشة مقلوبة، لا توجد إشارة، الصوت مختفي، قفل الأطفال...)",
    quickIssuesLabel: "أعطال شائعة:",
    quickIssues: [
      "لا توجد إشارة",
      "قفل الأطفال",
      "الشاشة مقلوبة",
      "الصوت مختفي",
      "اختفت القنوات",
      "وضع المكفوفين Voice Guide",
    ],
    fixBtn: "🔧 أصلح التلفاز الآن",
    fixingBtn: "جاري فحص العطل وإعداد خطوات الريموت...",
    emptyError: "يرجى تصوير شاشة التلفاز أو كتابة المشكلة أولاً.",
    generateError: "تعذّر تحليل المشكلة حالياً، يرجى المحاولة مرة أخرى.",
    diagnosisLabel: "تشخيص العطل",
    stepsLabel: "الخطوات بالريموت كنترول",
    followUpBoxTitle: "أكمل التصليح مع الفني",
    followUpPlaceholder: "اكتب ماذا ظهر على الشاشة الآن، أو أرفق صورة الشاشة الجديدة...",
    followUpPhotoBtn: "صورة جديدة",
    followUpCameraBtn: "تصوير",
    followUpSendBtn: "إرسال المتابعة",
    followUpSendingBtn: "جاري إعداد الخطوة التالية...",
    newIssueBtn: "🔄 فحص مشكلة جديدة",
    historyYouLabel: "أنت",
    historyTechLabel: "فني الصيانة",
    photoAttachedTag: "صورة مرفقة",
    defaultFollowUpQuestion:
      "هل ظهرت هذه القائمة أمامك أم تغيرت الشاشة؟ أخبرني أو صور لي الشاشة الجديدة لنكمل الخطوة التالية حتى يتصلح تماماً!",
  },
  en: {
    tabLabel: "TV Fix",
    title: "📺 Smart TV & Receiver Fixer",
    description:
      "Kids messed up the TV settings or channels disappeared? Take a photo of your TV screen or remote and we will guide you step by step until it is fixed.",
    photoCardTitle: "Photo of your TV screen or remote control",
    cameraBtn: "📸 Take TV Screen Photo",
    galleryBtn: "🖼️ Choose from Gallery",
    removePhotoBtn: "Remove Photo",
    photoReadyBadge: "Photo ready — tap “Fix My TV Now” to diagnose",
    invalidImageError: "Please choose a valid image file (JPG, PNG, or WebP).",
    problemLabel: "Problem type or TV/receiver brand (optional)",
    problemPlaceholder:
      "Describe the issue or TV/receiver brand if known (e.g., upside-down screen, No Signal, no sound, child lock...)",
    quickIssuesLabel: "Common issues:",
    quickIssues: [
      "No Signal",
      "Child Lock",
      "Upside-down screen",
      "No Sound",
      "Missing Channels",
      "Voice Guide On",
    ],
    fixBtn: "🔧 Fix My TV Now",
    fixingBtn: "Diagnosing issue and preparing remote steps...",
    emptyError: "Please upload a photo of your TV screen or describe the issue first.",
    generateError: "Unable to analyze the issue right now. Please try again.",
    diagnosisLabel: "Issue Diagnosis",
    stepsLabel: "Remote Control Steps",
    followUpBoxTitle: "Continue Fixing Step-by-Step",
    followUpPlaceholder: "Tell me what appeared on screen now, or upload a new photo...",
    followUpPhotoBtn: "New Photo",
    followUpCameraBtn: "Camera",
    followUpSendBtn: "Send Update",
    followUpSendingBtn: "Preparing next step...",
    newIssueBtn: "🔄 New Issue",
    historyYouLabel: "You",
    historyTechLabel: "TV Technician",
    photoAttachedTag: "Photo attached",
    defaultFollowUpQuestion:
      "Did this menu appear on your screen, or did the screen change? Tell me or take a photo of the new screen so we can complete the next step until it is completely fixed!",
  },
  fr: {
    tabLabel: "Dépannage TV",
    title: "📺 Réparation TV & Récepteur",
    description:
      "Les enfants ont déréglé la télé ou les chaînes ont disparu ? Photographiez l'écran ou la télécommande et nous vous guiderons étape par étape.",
    photoCardTitle: "Photo de l'écran TV ou de la télécommande",
    cameraBtn: "📸 Photographier l'écran TV",
    galleryBtn: "🖼️ Choisir dans la galerie",
    removePhotoBtn: "Supprimer la photo",
    photoReadyBadge: "Photo jointe — appuyez sur « Réparer la TV maintenant »",
    invalidImageError: "Veuillez choisir une image valide (JPG, PNG ou WebP).",
    problemLabel: "Type de panne ou marque TV/démo (optionnel)",
    problemPlaceholder:
      "Décrivez la panne ou la marque si possible (ex : écran à l'envers, pas de signal, plus de son, verrouillage enfant...)",
    quickIssuesLabel: "Pannes fréquentes :",
    quickIssues: [
      "Pas de signal",
      "Verrouillage enfant",
      "Écran à l'envers",
      "Plus de son",
      "Chaînes disparues",
      "Guide vocal activé",
    ],
    fixBtn: "🔧 Réparer la TV maintenant",
    fixingBtn: "Diagnostic et préparation des étapes télécommande...",
    emptyError: "Veuillez envoyer une photo ou décrire le problème d'abord.",
    generateError: "Impossible d'analyser la panne pour le moment. Réessayez.",
    diagnosisLabel: "Diagnostic",
    stepsLabel: "Étapes sur la télécommande",
    followUpBoxTitle: "Continuer le dépannage",
    followUpPlaceholder: "Indiquez ce qui s'affiche maintenant ou ajoutez une nouvelle photo...",
    followUpPhotoBtn: "Nouvelle photo",
    followUpCameraBtn: "Caméra",
    followUpSendBtn: "Envoyer",
    followUpSendingBtn: "Préparation de l'étape suivante...",
    newIssueBtn: "🔄 Nouvelle panne",
    historyYouLabel: "Vous",
    historyTechLabel: "Technicien TV",
    photoAttachedTag: "Photo jointe",
    defaultFollowUpQuestion:
      "Ce menu est-il apparu devant vous ou l'écran a-t-il changé ? Dites-le-moi ou prenez une photo du nouvel écran pour passer à l'étape suivante jusqu'à réparation complète !",
  },
  es: {
    tabLabel: "TV Fix",
    title: "📺 Reparador de TV y Receptor",
    description:
      "¿Se desconfiguró el televisor o desaparecieron los canales? Toma una foto de la pantalla o del control remoto y te guiamos paso a paso.",
    photoCardTitle: "Foto de la pantalla del TV o del control remoto",
    cameraBtn: "📸 Fotografiar la pantalla",
    galleryBtn: "🖼️ Elegir de la galería",
    removePhotoBtn: "Eliminar foto",
    photoReadyBadge: "Foto lista — pulsa «Reparar el TV ahora»",
    invalidImageError: "Elige una imagen válida (JPG, PNG o WebP).",
    problemLabel: "Tipo de problema o marca (opcional)",
    problemPlaceholder:
      "Describe el fallo o marca (ej.: sin señal, pantalla invertida, sin sonido, bloqueo infantil...)",
    quickIssuesLabel: "Fallos comunes:",
    quickIssues: [
      "Sin señal",
      "Bloqueo infantil",
      "Pantalla al revés",
      "Sin sonido",
      "Canales perdidos",
      "Guía de voz",
    ],
    fixBtn: "🔧 Reparar el TV ahora",
    fixingBtn: "Diagnosticando y preparando pasos...",
    emptyError: "Sube una foto o describe el problema primero.",
    generateError: "No se pudo analizar el problema. Inténtalo de nuevo.",
    diagnosisLabel: "Diagnóstico",
    stepsLabel: "Pasos en el control remoto",
    followUpBoxTitle: "Continuar reparación",
    followUpPlaceholder: "Cuéntame qué aparece ahora o sube una nueva foto...",
    followUpPhotoBtn: "Nueva foto",
    followUpCameraBtn: "Cámara",
    followUpSendBtn: "Enviar",
    followUpSendingBtn: "Preparando siguiente paso...",
    newIssueBtn: "🔄 Nuevo problema",
    historyYouLabel: "Tú",
    historyTechLabel: "Técnico TV",
    photoAttachedTag: "Foto adjunta",
    defaultFollowUpQuestion:
      "¿Apareció este menú o cambió la pantalla? Dime o toma una foto de la nueva pantalla para seguir hasta solucionarlo por completo.",
  },
  de: {
    tabLabel: "TV-Hilfe",
    title: "📺 TV- & Receiver-Reparaturhilfe",
    description:
      "Einstellungen verstellt oder Sender weg? Fotografiere den Bildschirm oder die Fernbedienung und wir führen dich Taste für Taste.",
    photoCardTitle: "Foto vom Fernseher oder der Fernbedienung",
    cameraBtn: "📸 TV-Bildschirm fotografieren",
    galleryBtn: "🖼️ Aus Galerie wählen",
    removePhotoBtn: "Foto entfernen",
    photoReadyBadge: "Foto bereit — tippe auf „TV jetzt reparieren“",
    invalidImageError: "Bitte wähle ein gültiges Bild (JPG, PNG oder WebP).",
    problemLabel: "Problem oder TV-/Receiver-Marke (optional)",
    problemPlaceholder:
      "Beschreibe das Problem (z. B. kein Signal, Bild auf dem Kopf, kein Ton, Kindersicherung...)",
    quickIssuesLabel: "Häufige Probleme:",
    quickIssues: [
      "Kein Signal",
      "Kindersicherung",
      "Bild steht Kopf",
      "Kein Ton",
      "Sender weg",
      "Sprachführung an",
    ],
    fixBtn: "🔧 TV jetzt reparieren",
    fixingBtn: "Fehler wird analysiert...",
    emptyError: "Bitte lade ein Foto hoch oder beschreibe das Problem.",
    generateError: "Analyse fehlgeschlagen. Bitte versuche es erneut.",
    diagnosisLabel: "Fehlerdiagnose",
    stepsLabel: "Schritte auf der Fernbedienung",
    followUpBoxTitle: "Reparatur fortsetzen",
    followUpPlaceholder: "Schreibe, was jetzt angezeigt wird, oder lade ein neues Foto hoch...",
    followUpPhotoBtn: "Neues Foto",
    followUpCameraBtn: "Kamera",
    followUpSendBtn: "Senden",
    followUpSendingBtn: "Nächster Schritt wird erstellt...",
    newIssueBtn: "🔄 Neues Problem",
    historyYouLabel: "Du",
    historyTechLabel: "TV-Techniker",
    photoAttachedTag: "Foto angehängt",
    defaultFollowUpQuestion:
      "Ist dieses Menü erschienen oder hat sich der Bildschirm geändert? Sag es mir oder fotografiere den neuen Bildschirm, damit wir weitermachen können!",
  },
  tr: {
    tabLabel: "TV Tamir",
    title: "📺 TV ve Uydu Alıcısı Tamir Yardımcısı",
    description:
      "Çocuklar TV ayarlarını mı bozdu veya kanallar mı kayboldu? Ekranın veya kumandanın fotoğrafını çekin, adım adım tamir edelim.",
    photoCardTitle: "TV ekranı veya kumanda fotoğrafı",
    cameraBtn: "📸 TV Ekranını Fotoğrafla",
    galleryBtn: "🖼️ Galeriden Seç",
    removePhotoBtn: "Fotoğrafı Kaldır",
    photoReadyBadge: "Fotoğraf hazır — teşhis için «TV'yi Şimdi Tamir Et» düğmesine basın",
    invalidImageError: "Lütfen geçerli bir görsel dosyası seçin (JPG, PNG veya WebP).",
    problemLabel: "Sorun türü veya TV/uydu markası (isteğe bağlı)",
    problemPlaceholder:
      "Sorunu veya markayı yazın (ör. sinyal yok, ekran ters, ses yok, çocuk kilidi...)",
    quickIssuesLabel: "Yaygın arızalar:",
    quickIssues: [
      "Sinyal Yok",
      "Çocuk Kilidi",
      "Ekran Ters",
      "Ses Yok",
      "Kanallar Kayıp",
      "Sesli Rehber Açık",
    ],
    fixBtn: "🔧 TV'yi Şimdi Tamir Et",
    fixingBtn: "Arıza inceleniyor ve kumanda adımları hazırlanıyor...",
    emptyError: "Lütfen önce bir TV ekranı fotoğrafı yükleyin veya sorunu yazın.",
    generateError: "Sorun şu anda analiz edilemedi. Lütfen tekrar deneyin.",
    diagnosisLabel: "Arıza Teşhisi",
    stepsLabel: "Kumanda Adımları",
    followUpBoxTitle: "Tamire Adım Adım Devam Et",
    followUpPlaceholder: "Ekranda şimdi ne göründüğünü yazın veya yeni bir fotoğraf ekleyin...",
    followUpPhotoBtn: "Yeni Fotoğraf",
    followUpCameraBtn: "Kamera",
    followUpSendBtn: "Gönder",
    followUpSendingBtn: "Sonraki adım hazırlanıyor...",
    newIssueBtn: "🔄 Yeni Sorun",
    historyYouLabel: "Siz",
    historyTechLabel: "TV Teknisyeni",
    photoAttachedTag: "Fotoğraf eklendi",
    defaultFollowUpQuestion:
      "Bu menü karşınıza çıktı mı yoksa ekran değişti mi? Bana yazın veya yeni ekranın fotoğrafını çekin, tamamen düzelene kadar devam edelim!",
  },
};

export function resolveTvFixerLangCode(selectedLanguage: string): string {
  const raw = (selectedLanguage || "").trim();
  if (!raw || raw.toLowerCase() === "auto") {
    try {
      const nav = typeof navigator !== "undefined" ? navigator.language : "en";
      return (nav || "en").slice(0, 2).toLowerCase();
    } catch {
      return "en";
    }
  }
  const opt = findLanguageOption(raw);
  if (opt && opt.id !== "auto" && opt.bcp47) {
    return opt.bcp47.slice(0, 2).toLowerCase();
  }
  return raw.slice(0, 2).toLowerCase();
}

export function getTvFixerCopy(selectedLanguage: string): TvFixerTranslation {
  const code = resolveTvFixerLangCode(selectedLanguage);
  return TV_FIXER_COPY[code] || TV_FIXER_COPY.en;
}
