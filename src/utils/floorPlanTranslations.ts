import { findLanguageOption } from "../data/worldLanguages";

export type FloorPlanStyle = "bw" | "modern";

export interface FloorPlanTranslation {
  tabLabel: string;
  title: string;
  description: string;
  sketchTitle: string;
  sketchHint: string;
  sketchCameraBtn: string;
  sketchGalleryBtn: string;
  sketchRemoveBtn: string;
  sketchReadyBadge: string;
  sketchOrDivider: string;
  sketchGeneratingBtn: string;
  sketchInvalidImageError: string;
  dimensionsLabel: string;
  dimensionsPlaceholder: string;
  quickSizes: string[];
  roomsLabel: string;
  roomsPlaceholder: string;
  customLayoutLabel: string;
  customLayoutPlaceholder: string;
  sampleBtn: string;
  sampleDimensions: string;
  sampleRooms: string;
  sampleCustomLayout: string;
  styleLabel: string;
  styleBw: string;
  styleModern: string;
  generateBtn: string;
  generatingBtn: string;
  resultTitle: string;
  downloadBtn: string;
  editBtn: string;
  adviceTitle: string;
  zoomIn: string;
  zoomOut: string;
  resetZoom: string;
  zoomHint: string;
  emptyPromptError: string;
  generateError: string;
}

const FLOOR_PLAN_COPY: Record<string, FloorPlanTranslation> = {
  ar: {
    tabLabel: "المخططات",
    title: "🏗️ مهندس المخططات (البلو)",
    description:
      "اكتب مساحة أرضك والغرف التي تريدها واحصل على مخطط هندسي مفصل فوراً",
    sketchTitle: "✏️ حول رسمك اليدوي إلى مخطط هندسي (ارفع صورة رسمك)",
    sketchHint:
      "التقط صورة لكروكي مرسوم بالقلم على ورقة أو اخترها من المعرض لتحويله فوراً إلى مخطط معماري احترافي",
    sketchCameraBtn: "التقط بالكاميرا",
    sketchGalleryBtn: "اختر من المعرض",
    sketchRemoveBtn: "حذف الصورة",
    sketchReadyBadge: "تم إرفاق الرسم اليدوي — يمكنك الضغط على ارسم المخطط الآن",
    sketchOrDivider: "أو أدخل تفاصيل بيتك بالكتابة",
    sketchGeneratingBtn: "جاري تحليل الكروكي وإعادة رسمه هندسياً...",
    sketchInvalidImageError: "يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).",
    dimensionsLabel: "أبعاد الأرض (الطول × العرض)",
    dimensionsPlaceholder: "مثلاً: 12×12 متر، أو 10×15 متر",
    quickSizes: ["10×10 متر", "12×12 متر", "10×15 متر", "15×20 متر"],
    roomsLabel: "عدد الغرف والمرافق المطلوبة",
    roomsPlaceholder:
      "مثلاً: 3 غرف نوم، صالون كبير، مطبخ، حمامين، وفناء/حوش",
    customLayoutLabel: "📍 مواقع وتفاصيل خاصة حسب ذوقك (اختياري)",
    customLayoutPlaceholder:
      "مثال: الباب الرئيسي في الوسط، كراج للسيارات على اليمين، المطبخ في الخلف يطل على الحوش...",
    sampleBtn: "تعبئة مثال جاهز",
    sampleDimensions: "12×12 متر",
    sampleRooms: "3 غرف نوم، صالون كبير، مطبخ، حمامين، وفناء/حوش",
    sampleCustomLayout:
      "الباب الرئيسي في الوسط، كراج للسيارات على اليمين، المطبخ في الخلف يطل على الحوش",
    styleLabel: "نوع التصميم",
    styleBw: "مخطط هندسي أبيض وأسود (2D Blueprint)",
    styleModern: "مخطط ملون عصري (2D Modern)",
    generateBtn: "✨ ارسم المخطط الآن",
    generatingBtn: "جاري رسم المخطط الهندسي...",
    resultTitle: "المخطط المعماري ثنائي الأبعاد (2D)",
    downloadBtn: "تحميل المخطط كصورة",
    editBtn: "تعديل التصميم",
    adviceTitle: "نصيحة هندسية لتوزيع المساحة والتهوية",
    zoomIn: "تكبير المخطط",
    zoomOut: "تصغير المخطط",
    resetZoom: "إعادة ضبط الحجم",
    zoomHint: "استخدم أزرار (+ / -) أو إصبعين للتكبير وفحص التفاصيل",
    emptyPromptError:
      "يرجى رفع صورة رسم يدوي أو إدخال أبعاد الأرض والغرف المطلوبة أولاً.",
    generateError: "تعذّر رسم المخطط حالياً، يرجى المحاولة مرة أخرى.",
  },
  en: {
    tabLabel: "Plans",
    title: "🏗️ House Floor Plan Designer",
    description:
      "Enter your plot dimensions and desired rooms to generate a detailed architectural floor plan instantly",
    sketchTitle: "✏️ Convert Hand-Drawn Sketch to Floor Plan",
    sketchHint:
      "Snap a photo of your pen-and-paper house sketch or pick it from your gallery to transform it into a clean CAD plan",
    sketchCameraBtn: "Take Photo",
    sketchGalleryBtn: "Choose from Gallery",
    sketchRemoveBtn: "Remove Image",
    sketchReadyBadge: "Hand-drawn sketch attached — tap Draw Floor Plan Now",
    sketchOrDivider: "Or describe your floor plan below",
    sketchGeneratingBtn: "Analyzing sketch and redrawing as CAD plan...",
    sketchInvalidImageError: "Please choose a valid image file (JPG, PNG, or WebP).",
    dimensionsLabel: "Plot Dimensions (Length × Width)",
    dimensionsPlaceholder: "e.g., 12×12 meters, or 10×15 meters",
    quickSizes: ["10×10 m", "12×12 m", "10×15 m", "15×20 m"],
    roomsLabel: "Required Rooms & Facilities",
    roomsPlaceholder:
      "e.g., 3 bedrooms, large living room, kitchen, 2 bathrooms, courtyard",
    customLayoutLabel: "📍 Custom Layout & Positions (Optional)",
    customLayoutPlaceholder:
      "e.g., Main entrance in the center, car garage on the right, kitchen in the back facing the courtyard...",
    sampleBtn: "Fill Sample",
    sampleDimensions: "12×12 meters",
    sampleRooms: "3 bedrooms, large living room, kitchen, 2 bathrooms, courtyard",
    sampleCustomLayout:
      "Main entrance in the center, car garage on the right, kitchen in the back facing the courtyard",
    styleLabel: "Design Style",
    styleBw: "Black & White 2D CAD Blueprint",
    styleModern: "Modern Colored 2D Floor Plan",
    generateBtn: "✨ Draw Floor Plan Now",
    generatingBtn: "Drawing architectural floor plan...",
    resultTitle: "2D Architectural Floor Plan",
    downloadBtn: "Download Plan as Image",
    editBtn: "Edit Design",
    adviceTitle: "Architectural Layout & Ventilation Tip",
    zoomIn: "Zoom In",
    zoomOut: "Zoom Out",
    resetZoom: "Reset Zoom",
    zoomHint: "Use (+ / -) buttons or pinch with two fingers to inspect details",
    emptyPromptError:
      "Please upload a hand-drawn sketch or enter plot dimensions and desired rooms first.",
    generateError: "Unable to generate the floor plan right now. Please try again.",
  },
  fr: {
    tabLabel: "Plans",
    title: "🏗️ Architecte & Plan Maison",
    description:
      "Indiquez les dimensions de votre terrain et les pièces souhaitées pour obtenir un plan détaillé immédiatement",
    sketchTitle: "✏️ Convertir un croquis papier en plan",
    sketchHint:
      "Prenez en photo votre croquis dessiné au stylo sur papier ou choisissez une image pour le transformer en plan pro",
    sketchCameraBtn: "Prendre une photo",
    sketchGalleryBtn: "Choisir dans la galerie",
    sketchRemoveBtn: "Supprimer l'image",
    sketchReadyBadge: "Croquis joint — appuyez sur Dessiner le plan maintenant",
    sketchOrDivider: "Ou saisissez les détails par écrit",
    sketchGeneratingBtn: "Analyse du croquis et dessin du plan...",
    sketchInvalidImageError:
      "Veuillez sélectionner une image valide (JPG, PNG ou WebP).",
    dimensionsLabel: "Dimensions du terrain (Longueur × Largeur)",
    dimensionsPlaceholder: "ex : 12×12 mètres, ou 10×15 mètres",
    quickSizes: ["10×10 m", "12×12 m", "10×15 m", "15×20 m"],
    roomsLabel: "Pièces et équipements souhaités",
    roomsPlaceholder:
      "ex : 3 chambres, grand salon, cuisine, 2 salles de bain, cour",
    customLayoutLabel: "📍 Emplacements personnalisés (Optionnel)",
    customLayoutPlaceholder:
      "ex : Entrée au centre, garage à droite, cuisine à l'arrière donnant sur la cour...",
    sampleBtn: "Exemple rapide",
    sampleDimensions: "12×12 mètres",
    sampleRooms: "3 chambres, grand salon, cuisine, 2 salles de bain, cour",
    sampleCustomLayout:
      "Entrée au centre, garage à droite, cuisine à l'arrière donnant sur la cour",
    styleLabel: "Style du plan",
    styleBw: "Plan technique 2D Noir & Blanc (Blueprint)",
    styleModern: "Plan 2D Moderne en Couleur",
    generateBtn: "✨ Dessiner le plan maintenant",
    generatingBtn: "Création du plan d'architecture...",
    resultTitle: "Plan Architectural 2D",
    downloadBtn: "Télécharger le plan en image",
    editBtn: "Modifier le design",
    adviceTitle: "Conseil d'architecture et de ventilation",
    zoomIn: "Zoomer",
    zoomOut: "Dézoomer",
    resetZoom: "Réinitialiser le zoom",
    zoomHint: "Utilisez les boutons (+ / -) ou pincez à deux doigts pour inspecter les détails",
    emptyPromptError:
      "Veuillez importer un croquis papier ou saisir les dimensions et les pièces.",
    generateError:
      "Impossible de générer le plan pour le moment. Veuillez réessayer.",
  },
  es: {
    tabLabel: "Planos",
    title: "🏗️ Diseñador de Planos 2D",
    description:
      "Ingresa las medidas de tu terreno y las habitaciones deseadas para generar un plano arquitectónico al instante",
    sketchTitle: "✏️ Convertir boceto a mano en plano arquitectónico",
    sketchHint:
      "Toma una foto de tu boceto en papel o elígela de tu galería para convertirlo en un plano limpio",
    sketchCameraBtn: "Tomar foto",
    sketchGalleryBtn: "Elegir de galería",
    sketchRemoveBtn: "Eliminar imagen",
    sketchReadyBadge: "Boceto adjunto — pulsa Dibujar plano ahora",
    sketchOrDivider: "O describe tu diseño abajo",
    sketchGeneratingBtn: "Analizando boceto y redibujando plano...",
    sketchInvalidImageError: "Elige una imagen válida (JPG, PNG o WebP).",
    dimensionsLabel: "Medidas del terreno (Largo × Ancho)",
    dimensionsPlaceholder: "ej.: 12×12 metros o 10×15 metros",
    quickSizes: ["10×10 m", "12×12 m", "10×15 m", "15×20 m"],
    roomsLabel: "Habitaciones y áreas deseadas",
    roomsPlaceholder:
      "ej.: 3 dormitorios, sala grande, cocina, 2 baños, patio",
    customLayoutLabel: "📍 Ubicaciones personalizadas (Opcional)",
    customLayoutPlaceholder:
      "ej.: Entrada principal en el centro, garaje a la derecha, cocina atrás hacia el patio...",
    sampleBtn: "Usar ejemplo",
    sampleDimensions: "12×12 metros",
    sampleRooms: "3 dormitorios, sala grande, cocina, 2 baños, patio",
    sampleCustomLayout:
      "Entrada principal en el centro, garaje a la derecha, cocina atrás hacia el patio",
    styleLabel: "Estilo de diseño",
    styleBw: "Plano 2D Técnico Blanco y Negro",
    styleModern: "Plano 2D Moderno a Color",
    generateBtn: "✨ Dibujar plano ahora",
    generatingBtn: "Dibujando plano arquitectónico...",
    resultTitle: "Plano Arquitectónico 2D",
    downloadBtn: "Descargar plano como imagen",
    editBtn: "Editar diseño",
    adviceTitle: "Consejo de distribución y ventilación",
    zoomIn: "Acercar",
    zoomOut: "Alejar",
    resetZoom: "Restablecer zoom",
    zoomHint: "Usa los botones (+ / -) o pellizca con dos dedos para ver detalles",
    emptyPromptError: "Sube un boceto o ingresa medidas y habitaciones primero.",
    generateError: "No se pudo generar el plano ahora. Inténtalo de nuevo.",
  },
  de: {
    tabLabel: "Grundriss",
    title: "🏗️ Grundriss-Architekt 2D",
    description:
      "Geben Sie Grundstücksmaße und gewünschte Räume ein, um sofort einen detaillierten Bauplan zu erhalten",
    sketchTitle: "✏️ Handskizze in Grundriss umwandeln",
    sketchHint:
      "Fotografieren Sie Ihre Papierskizze oder wählen Sie ein Bild aus der Galerie für einen sauberen Bauplan",
    sketchCameraBtn: "Foto aufnehmen",
    sketchGalleryBtn: "Aus Galerie wählen",
    sketchRemoveBtn: "Bild entfernen",
    sketchReadyBadge: "Skizze angehängt — jetzt Grundriss zeichnen",
    sketchOrDivider: "Oder Details unten eingeben",
    sketchGeneratingBtn: "Skizze wird analysiert und gezeichnet...",
    sketchInvalidImageError: "Bitte ein gültiges Bild wählen (JPG, PNG oder WebP).",
    dimensionsLabel: "Grundstücksmaße (Länge × Breite)",
    dimensionsPlaceholder: "z. B. 12×12 Meter oder 10×15 Meter",
    quickSizes: ["10×10 m", "12×12 m", "10×15 m", "15×20 m"],
    roomsLabel: "Gewünschte Räume & Bereiche",
    roomsPlaceholder:
      "z. B. 3 Schlafzimmer, großes Wohnzimmer, Küche, 2 Bäder, Innenhof",
    customLayoutLabel: "📍 Individuelle Raumpositionen (Optional)",
    customLayoutPlaceholder:
      "z. B. Haupteingang mittig, Garage rechts, Küche hinten mit Zugang zum Innenhof...",
    sampleBtn: "Beispiel einfügen",
    sampleDimensions: "12×12 Meter",
    sampleRooms:
      "3 Schlafzimmer, großes Wohnzimmer, Küche, 2 Bäder, Innenhof",
    sampleCustomLayout:
      "Haupteingang mittig, Garage rechts, Küche hinten mit Zugang zum Innenhof",
    styleLabel: "Design-Stil",
    styleBw: "Schwarz-Weiß 2D-Architekturplan (Blueprint)",
    styleModern: "Moderner farbiger 2D-Grundriss",
    generateBtn: "✨ Grundriss jetzt zeichnen",
    generatingBtn: "Architekturplan wird erstellt...",
    resultTitle: "2D-Architektur-Grundriss",
    downloadBtn: "Plan als Bild herunterladen",
    editBtn: "Design bearbeiten",
    adviceTitle: "Architektur- & Belüftungstipp",
    zoomIn: "Vergrößern",
    zoomOut: "Verkleinern",
    resetZoom: "Zoom zurücksetzen",
    zoomHint: "Nutzen Sie (+ / -) oder Zwei-Finger-Zoom für Details",
    emptyPromptError: "Bitte Skizze hochladen oder Maße und Räume eingeben.",
    generateError:
      "Grundriss konnte derzeit nicht erstellt werden. Bitte erneut versuchen.",
  },
};

export function resolveFloorPlanLangCode(selectedLanguage: string): string {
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

export function getFloorPlanCopy(selectedLanguage: string): FloorPlanTranslation {
  const code = resolveFloorPlanLangCode(selectedLanguage);
  return FLOOR_PLAN_COPY[code] || FLOOR_PLAN_COPY.en;
}
