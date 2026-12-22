import { findLanguageOption } from "../data/worldLanguages";

export type SmartLensTranslationKey =
  | "title"
  | "subtitle"
  | "mode_medical"
  | "mode_medical_desc"
  | "mode_study"
  | "mode_study_desc"
  | "mode_food"
  | "mode_food_desc"
  | "mode_mechanic"
  | "mode_mechanic_desc"
  | "mode_tech"
  | "mode_tech_desc"
  | "badge_new"
  | "close_aria"
  | "take_photo"
  | "choose_gallery"
  | "empty_title"
  | "empty_desc"
  | "preview_alt"
  | "choose_action"
  | "analyzing"
  | "result_fallback"
  | "copy_answer"
  | "copied"
  | "invalid_image_error"
  | "analyze_error"
  | "process_error"
  | "choose_source_title"
  | "cancel";

export const lensTranslations: Record<
  string,
  Record<SmartLensTranslationKey, string>
> = {
  ar: {
    title: "صوّر وافهم",
    subtitle: "عدسة AI Chat الذكية للفحص الطبي، تحليل الصور، وحل التمارين",
    mode_medical: "🩺 الفحص الطبي والجلدي",
    mode_medical_desc: "فحص تغيرات الجلد، التورم، وقراءة التحاليل الطبية",
    mode_study: "📚 شرح وحل التمارين",
    mode_study_desc: "حل الواجبات، تلخيص المستندات، واستخراج النصوص",
    mode_food: "🥗 حساب السعرات",
    mode_food_desc: "معرفة السعرات والقيمة الغذائية لأي وجبة",
    mode_mechanic: "🔧 خبير ميكانيك السيارات",
    mode_mechanic_desc: "فحص أعطال المحرك، قطع الغيار، وطريقة التركيب والإصلاح",
    mode_tech: "📱 صيانة الهواتف والأنظمة",
    mode_tech_desc: "حل مشاكل الشاشة، الأكواد المعقدة، وأعطال الهواتف خطوة بخطوة",
    badge_new: "جديد",
    close_aria: "إغلاق",
    take_photo: "التقط صورة بالكاميرا",
    choose_gallery: "اختر من المعرض",
    empty_title: "التقط صورة أو اخترها من المعرض للبدء",
    empty_desc:
      "بمجرد اختيار الصورة ستبقى محفوظة أمامك تلقائياً لتختار الفحص الطبي والجلدي، أو شرح وحل التمارين، أو حساب السعرات بلمسة واحدة.",
    preview_alt: "معاينة الصورة",
    choose_action: "اختر نوع التحليل الفوري:",
    analyzing: "جاري التحليل الفوري بالذكاء الاصطناعي...",
    result_fallback: "النتيجة",
    copy_answer: "نسخ الإجابة",
    copied: "تم النسخ",
    invalid_image_error: "يرجى اختيار ملف صورة صالح (JPG, PNG, WebP).",
    analyze_error: "تعذّر تحليل الصورة حالياً.",
    process_error: "حدث خطأ أثناء معالجة الصورة.",
    choose_source_title: "اختر مصدر الصورة للبدء بالتحليل فوراً",
    cancel: "إلغاء",
  },
  en: {
    title: "Snap & Understand",
    subtitle: "AI Chat Smart Lens for medical checks, image analysis, and study help",
    mode_medical: "🩺 Medical & Skin Check",
    mode_medical_desc: "Analyze skin conditions, swelling, and medical lab reports",
    mode_study: "📚 Explain & Solve",
    mode_study_desc: "Solve homework, summarize documents, and extract text",
    mode_food: "🥗 Calorie Counter",
    mode_food_desc: "Calculate calories and nutrition facts for any meal",
    mode_mechanic: "🔧 Auto Mechanic Expert",
    mode_mechanic_desc: "Diagnose engine issues, car parts, and step-by-step repair",
    mode_tech: "📱 Phone & Tech Support",
    mode_tech_desc: "Fix screen errors, complex codes, and phone issues step-by-step",
    badge_new: "NEW",
    close_aria: "Close",
    take_photo: "Take Photo",
    choose_gallery: "Choose from Gallery",
    empty_title: "Take a photo or choose one from your gallery to start",
    empty_desc:
      "Once selected, your image stays saved here automatically so you can run a Medical & Skin Check, Explain & Solve homework/text, or calculate Meal Calories in one tap.",
    preview_alt: "Image preview",
    choose_action: "Choose an instant analysis mode:",
    analyzing: "Analyzing instantly with AI...",
    result_fallback: "Result",
    copy_answer: "Copy Answer",
    copied: "Copied",
    invalid_image_error: "Please select a valid image file (JPG, PNG, WebP).",
    analyze_error: "Unable to analyze the image right now.",
    process_error: "An error occurred while processing the image.",
    choose_source_title: "Choose an image source to analyze right away",
    cancel: "Cancel",
  },
  fr: {
    title: "Capturer & Comprendre",
    subtitle: "Lentille intelligente AI Chat pour examen médical, analyse et exercices",
    mode_medical: "🩺 Examen Médical & Cutané",
    mode_medical_desc: "Analyser la peau, les gonflements et les bilans médicaux",
    mode_study: "📚 Expliquer & Résoudre",
    mode_study_desc: "Résoudre les devoirs et extraire le texte des images",
    mode_food: "🥗 Compteur de Calories",
    mode_food_desc: "Calculer les calories et nutriments de vos repas",
    mode_mechanic: "🔧 Expert Mécanique Auto",
    mode_mechanic_desc: "Diagnostic moteur, pièces auto et guide de réparation",
    mode_tech: "📱 Dépannage Mobile & Tech",
    mode_tech_desc: "Résoudre les erreurs d'écran, codes et pannes mobiles",
    badge_new: "NOUVEAU",
    close_aria: "Fermer",
    take_photo: "Prendre une photo",
    choose_gallery: "Choisir dans la galerie",
    empty_title: "Prenez une photo ou choisissez-en une dans la galerie pour commencer",
    empty_desc:
      "Une fois sélectionnée, votre image reste enregistrée automatiquement pour lancer un Examen Médical & Cutané, Expliquer & Résoudre ou calculer les Calories.",
    preview_alt: "Aperçu de l'image",
    choose_action: "Choisissez un mode d'analyse instantanée :",
    analyzing: "Analyse IA instantanée en cours...",
    result_fallback: "Résultat",
    copy_answer: "Copier la réponse",
    copied: "Copié",
    invalid_image_error: "Veuillez sélectionner un fichier image valide (JPG, PNG, WebP).",
    analyze_error: "Impossible d'analyser l'image pour le moment.",
    process_error: "Une erreur s'est produite lors du traitement de l'image.",
    choose_source_title: "Choisissez la source de l'image pour analyser",
    cancel: "Annuler",
  },
  es: {
    title: "Capturar y Entender",
    subtitle: "Lente inteligente AI Chat para revisión médica, análisis y estudio",
    mode_medical: "🩺 Revisión Médica y Piel",
    mode_medical_desc: "Analizar piel, inflamación y análisis médicos",
    mode_study: "📚 Explicar y Resolver",
    mode_study_desc: "Resolver tareas, resumir documentos y extraer texto",
    mode_food: "🥗 Contador de Calorías",
    mode_food_desc: "Calcular calorías y nutrientes de cualquier comida",
    mode_mechanic: "🔧 Experto Mecánica Auto",
    mode_mechanic_desc: "Diagnosticar motor, repuestos y reparación paso a paso",
    mode_tech: "📱 Soporte Móvil y Sistemas",
    mode_tech_desc: "Resolver errores de pantalla, códigos y fallos paso a paso",
    badge_new: "NUEVO",
    close_aria: "Cerrar",
    take_photo: "Tomar foto",
    choose_gallery: "Elegir de la galería",
    empty_title: "Toma una foto o elige una de tu galería para empezar",
    empty_desc:
      "Una vez seleccionada, tu imagen se guarda aquí automáticamente para realizar una revisión médica, resolver tareas o calcular calorías.",
    preview_alt: "Vista previa de la imagen",
    choose_action: "Elige un modo de análisis rápido:",
    analyzing: "Analizando al instante con IA...",
    result_fallback: "Resultado",
    copy_answer: "Copiar respuesta",
    copied: "Copiado",
    invalid_image_error: "Selecciona un archivo de imagen válido (JPG, PNG, WebP).",
    analyze_error: "No se puede analizar la imagen ahora.",
    process_error: "Ocurrió un error al procesar la imagen.",
    choose_source_title: "Elige el origen de la imagen para analizar",
    cancel: "Cancelar",
  },
  de: {
    title: "Foto & Verstehen",
    subtitle: "AI Chat Smart Lens für Medizin-Check, Bildanalyse und Lernhilfe",
    mode_medical: "🩺 Medizin- & Haut-Check",
    mode_medical_desc: "Hautveränderungen, Schwellungen und Laborberichte prüfen",
    mode_study: "📚 Erklären & Lösen",
    mode_study_desc: "Hausaufgaben lösen, Dokumente zusammenfassen & Text erkennen",
    mode_food: "🥗 Kalorienzähler",
    mode_food_desc: "Kalorien und Nährwerte jeder Mahlzeit berechnen",
    mode_mechanic: "🔧 Kfz-Mechanik-Experte",
    mode_mechanic_desc: "Motorschäden, Autoteile und Reparatur Schritt für Schritt",
    mode_tech: "📱 Handy- & System-Support",
    mode_tech_desc: "Bildschirmfehler, komplexe Codes & Handyprobleme lösen",
    badge_new: "NEU",
    close_aria: "Schließen",
    take_photo: "Foto aufnehmen",
    choose_gallery: "Aus Galerie wählen",
    empty_title: "Foto aufnehmen oder aus der Galerie wählen",
    empty_desc:
      "Nach der Auswahl bleibt Ihr Bild gespeichert für Medizin-Check, Lernhilfe oder Kalorienanalyse.",
    preview_alt: "Bildvorschau",
    choose_action: "Analysemodus auswählen:",
    analyzing: "KI analysiert sofort...",
    result_fallback: "Ergebnis",
    copy_answer: "Antwort kopieren",
    copied: "Kopiert",
    invalid_image_error: "Bitte wählen Sie eine gültige Bilddatei (JPG, PNG, WebP).",
    analyze_error: "Bild konnte derzeit nicht analysiert werden.",
    process_error: "Fehler bei der Verarbeitung des Bildes.",
    choose_source_title: "Bildquelle für die sofortige Analyse wählen",
    cancel: "Abbrechen",
  },
};

export function resolveShortLangCode(currentLang: string): string {
  const raw = (currentLang || "").trim();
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

export function tSmartLens(
  key: SmartLensTranslationKey,
  currentLang: string
): string {
  const langCode = resolveShortLangCode(currentLang);
  return lensTranslations[langCode]?.[key] || lensTranslations.en[key];
}
