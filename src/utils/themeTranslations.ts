import { ThemePresetId } from "./theme";

export interface ThemeUiCopy {
  buttonAria: string;
  buttonLabel: string;
  modalTitle: string;
  modalSubtitle: string;
  presetsHeading: string;
  presets: Record<Exclude<ThemePresetId, "custom">, string>;
  customHeading: string;
  fields: {
    bg: string;
    surface: string;
    accent: string;
    text: string;
  };
  autoContrastNote: string;
  resetBtn: string;
  doneBtn: string;
  closeAria: string;
}

const EN_THEME: ThemeUiCopy = {
  buttonAria: "Theme and color settings",
  buttonLabel: "Theme",
  modalTitle: "App Screen Theme",
  modalSubtitle: "Choose a full-screen theme or customize colors",
  presetsHeading: "Full-Screen Themes",
  presets: {
    dark: "Pure Dark",
    light: "Clean Light",
    blue: "Deep Blue",
    purple: "Midnight Purple",
    white_black: "White & Black",
    yellow_blue: "Yellow & Blue",
    emerald: "Emerald Dark",
    warm_gray: "Warm Gray",
    night_rose: "Night Rose",
  },
  customHeading: "Custom Color Pickers",
  fields: {
    bg: "Main App Background",
    surface: "Cards, Chat & Input Surfaces",
    accent: "Primary Accent & Buttons",
    text: "Text Color",
  },
  autoContrastNote: "Auto-contrast active to keep text clearly readable on this background.",
  resetBtn: "Reset to Default",
  doneBtn: "Done",
  closeAria: "Close theme settings",
};

const AR_THEME: ThemeUiCopy = {
  buttonAria: "إعدادات المظهر والألوان",
  buttonLabel: "المظهر",
  modalTitle: "تغيير لون الشاشة بالكامل",
  modalSubtitle: "اختر ثيماً يغيّر خلفية التطبيق وأزراره وقوائمه بالكامل",
  presetsHeading: "ثيمات كاملة للشاشة",
  presets: {
    dark: "أسود",
    light: "أبيض",
    blue: "أزرق",
    purple: "بنفسجي",
    white_black: "أبيض وخط أسود",
    yellow_blue: "أصفر وخط أزرق",
    emerald: "أخضر زمردي",
    warm_gray: "رمادي دافئ",
    night_rose: "وردي ليلي",
  },
  customHeading: "اختيار ألوان مخصصة",
  fields: {
    bg: "خلفية التطبيق الرئيسية",
    surface: "البطاقات والدردشة وحقول الكتابة",
    accent: "اللون الأساسي والأزرار",
    text: "لون النص",
  },
  autoContrastNote: "تم تفعيل التباين التلقائي للحفاظ على وضوح النص على هذه الخلفية.",
  resetBtn: "إعادة للافتراضي",
  doneBtn: "تم",
  closeAria: "إغلاق إعدادات المظهر",
};

const FR_THEME: ThemeUiCopy = {
  buttonAria: "Paramètres de thème et couleurs",
  buttonLabel: "Thème",
  modalTitle: "Thème de l'écran complet",
  modalSubtitle: "Choisissez un thème ou personnalisez chaque couleur",
  presetsHeading: "Thèmes plein écran",
  presets: {
    dark: "Noir Pur",
    light: "Blanc Clair",
    blue: "Bleu Profond",
    purple: "Violet Minuit",
    white_black: "Blanc & Noir",
    yellow_blue: "Jaune & Bleu",
    emerald: "Vert Émeraude",
    warm_gray: "Gris Chaud",
    night_rose: "Rose Nuit",
  },
  customHeading: "Sélecteurs personnalisés",
  fields: {
    bg: "Arrière-plan principal",
    surface: "Cartes, Chat & Champs",
    accent: "Couleur d'accent & Boutons",
    text: "Couleur du texte",
  },
  autoContrastNote: "Contraste automatique activé pour garantir une lecture nette.",
  resetBtn: "Réinitialiser",
  doneBtn: "Terminé",
  closeAria: "Fermer les paramètres de thème",
};

const ES_THEME: ThemeUiCopy = {
  buttonAria: "Ajustes de tema y colores",
  buttonLabel: "Tema",
  modalTitle: "Tema de Pantalla Completa",
  modalSubtitle: "Elige un estilo o personaliza cada color al instante",
  presetsHeading: "Temas de pantalla completa",
  presets: {
    dark: "Negro Puro",
    light: "Blanco Claro",
    blue: "Azul Profundo",
    purple: "Púrpura Medianoche",
    white_black: "Blanco y Negro",
    yellow_blue: "Amarillo y Azul",
    emerald: "Esmeralda Oscuro",
    warm_gray: "Gris Cálido",
    night_rose: "Rosa Nocturno",
  },
  customHeading: "Selectores de color",
  fields: {
    bg: "Fondo principal",
    surface: "Tarjetas, Chat y Entradas",
    accent: "Acento principal y Botones",
    text: "Color del texto",
  },
  autoContrastNote: "Contraste automático activo para mantener la lectura clara.",
  resetBtn: "Restablecer",
  doneBtn: "Listo",
  closeAria: "Cerrar ajustes de tema",
};

const DE_THEME: ThemeUiCopy = {
  ...EN_THEME,
  buttonLabel: "Design",
  modalTitle: "Design & Farben",
  resetBtn: "Zurücksetzen",
  doneBtn: "Fertig",
};

const JA_THEME: ThemeUiCopy = {
  ...EN_THEME,
  buttonLabel: "テーマ",
  modalTitle: "テーマとカラー設定",
  resetBtn: "初期設定に戻す",
  doneBtn: "完了",
};

export function getThemeCopy(selectedLanguage: string): ThemeUiCopy {
  switch (selectedLanguage) {
    case "Arabic":
      return AR_THEME;
    case "French":
      return FR_THEME;
    case "Spanish":
      return ES_THEME;
    case "German":
      return DE_THEME;
    case "Japanese":
      return JA_THEME;
    default:
      return EN_THEME;
  }
}
