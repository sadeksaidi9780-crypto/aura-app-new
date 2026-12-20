export interface MonetizationCopy {
  topBar: {
    lockedBadge: string;
    singleUseBadge: (count: number) => string;
    proBadge: string;
    proTooltip: string;
    lockedTooltip: string;
  };
  paywall: {
    brandBadge: string;
    title: string;
    subtitle: string;
    priceValue: string;
    priceLabel: string;
    includedHeading: string;
    tools: Array<{
      id: "cv" | "writer" | "animals" | "vault";
      title: string;
      desc: string;
    }>;
    privacyNote: string;
    payUnlockBtn: string;
    processingPayBtn: string;
    unlockedBanner: string;
    watchAdBtn: string;
    watchingAdLabel: (seconds: number) => string;
    adGrantedBanner: string;
    activeProTitle: string;
    activeProDesc: string;
    closeAria: string;
    continueBtn: string;
  };
  lockedGate: {
    badge: string;
    title: string;
    desc: string;
    unlockBtn: string;
    watchAdBtn: string;
    watchingAdLabel: (seconds: number) => string;
    singleUseActiveNote: string;
  };
  devBypassToast: string;
  localPrivacyBadge: string;
  featureUnlockedToast: (featureName: string) => string;
}

const EN: MonetizationCopy = {
  topBar: {
    lockedBadge: "Unlock",
    singleUseBadge: (count) => `${count} Use`,
    proBadge: "Unlocked",
    proTooltip: "Aura AI Full Access Unlocked",
    lockedTooltip: "Unlock Aura AI ($4.99 Full Access)",
  },
  paywall: {
    brandBadge: "Aura AI · Full Suite",
    title: "Unlock All 4 Pro AI Tools",
    subtitle:
      "Chat Friend is free for everyone. Unlock CV Builder, AI Writer, Fun & Art, and Secret Vault—100% stored on your device.",
    priceValue: "$4.99",
    priceLabel: "Full Unlock · One-Time Payment",
    includedHeading: "4 Locked Pro Tools Included",
    tools: [
      {
        id: "cv",
        title: "CV Builder",
        desc: "ATS-ready resumes in Arabic, English, French & more",
      },
      {
        id: "writer",
        title: "AI Smart Writer & Translator",
        desc: "Instant translation, summarizer, emails & social ideas",
      },
      {
        id: "animals",
        title: "Fun & Art Studio",
        desc: "Talking animal discovery cards & finger drawing canvas",
      },
      {
        id: "vault",
        title: "Secret Vault",
        desc: "PIN-protected private notes, addresses & diary",
      },
    ],
    privacyNote:
      "Maximum Privacy: All your chats, CVs, drawings, and Secret Vault data remain strictly stored locally on your device.",
    payUnlockBtn: "Pay & Unlock Now · $4.99",
    processingPayBtn: "Processing Purchase...",
    unlockedBanner: "Full Access Unlocked! Welcome to Aura AI.",
    watchAdBtn: "Watch Short Ad for 1 Single Use",
    watchingAdLabel: (seconds) => `Playing short ad... ${seconds}s`,
    adGrantedBanner: "1 Single Use unlocked!",
    activeProTitle: "Full Access Active",
    activeProDesc: "Chat Friend plus all 4 Pro tools are unlocked with unlimited on-device usage and zero ads.",
    closeAria: "Close paywall",
    continueBtn: "Continue to App",
  },
  lockedGate: {
    badge: "Premium Access Required",
    title: "Unlock Aura AI to Continue",
    desc: "This tool requires a Full Unlock ($4.99) or 1 Single Use via a short ad. Zero free trials—everything runs privately on your device.",
    unlockBtn: "Pay & Unlock Now ($4.99)",
    watchAdBtn: "Watch Short Ad for 1 Single Use",
    watchingAdLabel: (seconds) => `Playing short ad... ${seconds}s`,
    singleUseActiveNote: "1 Single Use pass active for your next AI action.",
  },
  devBypassToast: "Developer Bypass: Full App Unlocked",
  localPrivacyBadge: "Stored strictly locally on your device",
  featureUnlockedToast: (name) => `${name} unlocked! Enjoy using it.`,
};

const AR: MonetizationCopy = {
  topBar: {
    lockedBadge: "تفعيل",
    singleUseBadge: (count) => `${count} استخدام`,
    proBadge: "مفتوح",
    proTooltip: "أورا AI مفتوح بالكامل",
    lockedTooltip: "افتح أورا AI بالكامل ($4.99)",
  },
  paywall: {
    brandBadge: "أورا AI · النسخة الكاملة",
    title: "افتح الأدوات الأربعة الاحترافية",
    subtitle:
      "صديق الدردشة مجاني للجميع. افتح صانع السيرة الذاتية والمساعد الذكي ورسومات وحيوانات والخزنة السرية مع حفظ بياناتك على جهازك فقط.",
    priceValue: "$4.99",
    priceLabel: "فتح كامل للأدوات · دفعة واحدة",
    includedHeading: "الأدوات الأربعة المشمولة",
    tools: [
      {
        id: "cv",
        title: "صانع السيرة الذاتية",
        desc: "سير ذاتية احترافية بالعربية والإنجليزية والفرنسية وغيرها",
      },
      {
        id: "writer",
        title: "المساعد الذكي والترجمة",
        desc: "ترجمة احترافية، تلخيص، كتابة رسائل ومنشورات",
      },
      {
        id: "animals",
        title: "رسومات وحيوانات",
        desc: "بطاقات حيوانات ناطقة ولوحة رسم وتلوين للأطفال",
      },
      {
        id: "vault",
        title: "الخزنة السرية",
        desc: "مذكرات وعناوين ويوميات محمية برمز PIN",
      },
    ],
    privacyNote:
      "خصوصية قصوى: جميع ملفاتك وسيرك الذاتية وبيانات الخزنة السرية محفوظة محلياً على جهازك فقط.",
    payUnlockBtn: "ادفع وافتح الآن · $4.99",
    processingPayBtn: "جارٍ تأكيد الشراء...",
    unlockedBanner: "تم فتح التطبيق بالكامل! أهلاً بك في أورا AI.",
    watchAdBtn: "شاهد إعلاناً قصيراً لاستخدام واحد",
    watchingAdLabel: (seconds) => `جارٍ تشغيل الإعلان... ${seconds} ث`,
    adGrantedBanner: "تم منحك استخداماً واحداً!",
    activeProTitle: "جميع الأدوات مفتوحة",
    activeProDesc: "صديق الدردشة وجميع الأدوات الأربعة الاحترافية مفتوحة الآن بدون إعلانات.",
    closeAria: "إغلاق نافذة الدفع",
    continueBtn: "متابعة إلى التطبيق",
  },
  lockedGate: {
    badge: "الوصول المدفوع مطلوب",
    title: "افتح أورا AI للمتابعة",
    desc: "يتطلب هذا القسم الفتح الكامل ($4.99) أو مشاهدة إعلان قصير لاستخدام واحد. جميع بياناتك تبقى محلياً على جهازك.",
    unlockBtn: "ادفع وافتح الآن ($4.99)",
    watchAdBtn: "شاهد إعلاناً قصيراً لاستخدام واحد",
    watchingAdLabel: (seconds) => `جارٍ تشغيل الإعلان... ${seconds} ث`,
    singleUseActiveNote: "لديك تذكرة استخدام واحد جاهزة للخطوة القادمة.",
  },
  devBypassToast: "وضع المطور: تم فتح التطبيق بالكامل",
  localPrivacyBadge: "محفوظ محلياً على جهازك فقط",
  featureUnlockedToast: (name) => `تم فتح ${name} بنجاح! استمتع بالاستخدام.`,
};

const FR: MonetizationCopy = {
  ...EN,
  topBar: {
    lockedBadge: "Débloquer",
    singleUseBadge: (count) => `${count} Essai`,
    proBadge: "Débloqué",
    proTooltip: "Aura AI Accès Complet",
    lockedTooltip: "Débloquer Aura AI ($4.99)",
  },
  paywall: {
    ...EN.paywall,
    brandBadge: "Aura AI · Suite Complète",
    title: "Débloquez les 4 Outils IA Pro",
    subtitle:
      "Ami Chat est gratuit pour tous. Débloquez Créateur de CV, Rédacteur IA, Jeux & Art et Coffre Secret sur votre appareil.",
    priceValue: "$4.99",
    priceLabel: "Déblocage Complet · Paiement Unique",
    includedHeading: "4 outils pro inclus",
    tools: [
      { id: "cv", title: "Créateur de CV", desc: "CV professionnels prêts pour les recruteurs" },
      { id: "writer", title: "Rédacteur & Traducteur IA", desc: "Traduction, résumés, e-mails et réseaux" },
      { id: "animals", title: "Jeux & Art", desc: "Animaux parlants et dessin au doigt" },
      { id: "vault", title: "Coffre Secret", desc: "Notes, adresses et journal protégés par PIN" },
    ],
    privacyNote:
      "Confidentialité maximale : vos CV, fichiers et données du Coffre Secret restent stockés localement sur votre appareil.",
    payUnlockBtn: "Payer et Débloquer · $4.99",
    processingPayBtn: "Traitement en cours...",
    unlockedBanner: "Accès complet débloqué !",
    watchAdBtn: "Voir une courte pub pour 1 utilisation",
    watchingAdLabel: (seconds) => `Lecture de la pub... ${seconds}s`,
    adGrantedBanner: "1 utilisation débloquée !",
    activeProTitle: "Accès Complet Actif",
    activeProDesc: "Ami Chat et les 4 outils pro sont débloqués sans publicité.",
    closeAria: "Fermer",
    continueBtn: "Continuer",
  },
  lockedGate: {
    badge: "Accès Payant Requis",
    title: "Débloquez Aura AI pour continuer",
    desc: "Cet outil nécessite le déblocage complet ($4.99) ou une courte pub pour 1 utilisation.",
    unlockBtn: "Payer et Débloquer ($4.99)",
    watchAdBtn: "Voir une courte pub pour 1 utilisation",
    watchingAdLabel: (seconds) => `Lecture de la pub... ${seconds}s`,
    singleUseActiveNote: "1 utilisation unique prête pour votre prochaine action.",
  },
  devBypassToast: "Mode Développeur : Application débloquée",
  localPrivacyBadge: "Stocké strictement sur votre appareil",
  featureUnlockedToast: (name) => `${name} débloqué ! Profitez-en.`,
};

const ES: MonetizationCopy = {
  ...EN,
  topBar: {
    lockedBadge: "Desbloquear",
    singleUseBadge: (count) => `${count} Uso`,
    proBadge: "Activo",
    proTooltip: "Aura AI Acceso Completo",
    lockedTooltip: "Desbloquear Aura AI ($4.99)",
  },
  paywall: {
    ...EN.paywall,
    brandBadge: "Aura AI · Suite Completa",
    title: "Desbloquea las 4 Herramientas Pro",
    subtitle:
      "Amigo Chat es gratis para todos. Desbloquea Creador de CV, Redactor IA, Arte y Fauna y Bóveda Secreta en tu dispositivo.",
    priceValue: "$4.99",
    priceLabel: "Desbloqueo Total · Pago Único",
    includedHeading: "4 Herramientas Pro Incluidas",
    tools: [
      { id: "cv", title: "Creador de CV", desc: "Currículums profesionales listos para copiar" },
      { id: "writer", title: "Redactor y Traductor IA", desc: "Traducción, resúmenes, correos e ideas" },
      { id: "animals", title: "Arte y Fauna", desc: "Animales parlantes y lienzo táctil" },
      { id: "vault", title: "Bóveda Secreta", desc: "Notas, direcciones y diario con PIN" },
    ],
    privacyNote:
      "Máxima privacidad: tus chats, CVs y datos de la Bóveda Secreta permanecen almacenados localmente en tu dispositivo.",
    payUnlockBtn: "Pagar y Desbloquear · $4.99",
    processingPayBtn: "Procesando pago...",
    unlockedBanner: "¡Acceso completo desbloqueado!",
    watchAdBtn: "Ver anuncio corto por 1 uso",
    watchingAdLabel: (seconds) => `Viendo anuncio... ${seconds}s`,
    adGrantedBanner: "¡1 uso desbloqueado!",
    activeProTitle: "Acceso Completo Activo",
    activeProDesc: "Amigo Chat y las 4 herramientas pro están desbloqueadas y sin anuncios.",
    closeAria: "Cerrar",
    continueBtn: "Continuar a la app",
  },
  lockedGate: {
    badge: "Acceso de Pago Requerido",
    title: "Desbloquea Aura AI para continuar",
    desc: "Esta herramienta requiere el desbloqueo total ($4.99) o ver un anuncio corto por 1 uso.",
    unlockBtn: "Pagar y Desbloquear ($4.99)",
    watchAdBtn: "Ver anuncio corto por 1 uso",
    watchingAdLabel: (seconds) => `Viendo anuncio... ${seconds}s`,
    singleUseActiveNote: "1 uso único disponible para tu próxima acción.",
  },
  devBypassToast: "Acceso Desarrollador: App desbloqueada",
  localPrivacyBadge: "Guardado solo en tu dispositivo",
  featureUnlockedToast: (name) => `¡${name} desbloqueado! Disfrútalo.`,
};

export function getMonetizationCopy(selectedLanguage: string): MonetizationCopy {
  switch (selectedLanguage) {
    case "Arabic":
      return AR;
    case "French":
      return FR;
    case "Spanish":
      return ES;
    default:
      return EN;
  }
}
