import {
  PremiumModuleId,
  SmartWriterMode,
  SmartWriterTone,
  VaultCategoryId,
} from "./types";
import { findLanguageOption, isRtlLanguage } from "./data/worldLanguages";

export interface AppTranslations {
  isRtl: boolean;
  langCode: string;
  brand: string;
  tabs: {
    chat: string;
    cv: string;
    writer: string;
    animals: string;
    vault: string;
  };
  topBar: {
    languageLabel: string;
    smartLensLabel: string;
    chatColorsLabel: string;
    fullScreenThemeTitle: string;
  };
  unlockModal: {
    oneTimeBadge: string;
    selectPayment: string;
    googlePlay: string;
    auraCard: string;
    authorizing: string;
    payAndUnlock: (price: number) => string;
    unlockedToast: (title: string) => string;
    simulatedNotice: string;
    closeAria: string;
    products: Record<
      PremiumModuleId,
      {
        title: string;
        subtitle: string;
        highlights: string[];
      }
    >;
  };
  chat: {
    title: string;
    autoDetectReady: string;
    voiceReady: string;
    voiceOn: string;
    muted: string;
    tapToTalk: string;
    stopMic: string;
    transcribing: string;
    stopVoice: string;
    tryAnyLanguage: string;
    companionHeader: string;
    subtitleHeader: string;
    newChat: string;
    replying: string;
    listen: string;
    placeholder: string;
    send: string;
    welcomeMessage: string;
    micUnsupported: string;
    micDenied: string;
    starters: Array<{ label: string; lang: string }>;
  };
  cv: {
    lockedBadge: string;
    priceTag: string;
    title: string;
    lockedDesc: string;
    lockedBullets: string[];
    unlockBtn: string;
    subtitle: string;
    nameLabel: string;
    namePlaceholder: string;
    jobTitleLabel: string;
    jobTitlePlaceholder: string;
    skillsLabel: string;
    skillsPlaceholder: string;
    experienceLabel: string;
    experiencePlaceholder: string;
    targetLangLabel: string;
    generateBtn: string;
    generatingBtn: string;
    typingLabel: string;
    outputTitle: string;
    copyBtn: string;
    copiedBtn: string;
    clearBtn: string;
    emptyResult: string;
    sampleBtnLabel: string;
    sampleProfile: {
      fullName: string;
      jobTitle: string;
      skills: string;
      experience: string;
    };
  };
  writer: {
    title: string;
    subtitle: string;
    modesLabel: string;
    modes: Record<
      SmartWriterMode,
      {
        title: string;
        shortDesc: string;
        inputLabel: string;
        placeholder: string;
        sampleText: string;
      }
    >;
    targetLangLabel: string;
    toneLabel: string;
    tones: Record<SmartWriterTone, string>;
    sampleBtn: string;
    generateBtn: string;
    generatingBtn: string;
    typingLabel: string;
    outputTitle: string;
    copyBtn: string;
    copiedBtn: string;
    listenBtn: string;
    stopBtn: string;
    clearBtn: string;
    emptyResult: string;
  };
  animals: {
    lockedBadge: string;
    priceTag: string;
    title: string;
    lockedDesc: string;
    lockedBullets: string[];
    unlockBtn: string;
    subtitle: string;
    animalsTabLabel: string;
    canvasTabLabel: string;
    tapToHear: string;
    funFactLabel: string;
    pronounceBtn: string;
    brushColorLabel: string;
    brushSizeLabel: string;
    eraserBtn: string;
    undoBtn: string;
    clearCanvasBtn: string;
    saveDrawingBtn: string;
    canvasHint: string;
  };
  vault: {
    lockedBadge: string;
    priceTag: string;
    title: string;
    lockedDesc: string;
    lockedBullets: string[];
    unlockBtn: string;
    subtitle: string;
    createPinTitle: string;
    createPinDesc: string;
    confirmPinTitle: string;
    confirmPinDesc: string;
    enterPinTitle: string;
    enterPinDesc: string;
    pinMismatch: string;
    wrongPin: string;
    backspaceBtn: string;
    clearPinBtn: string;
    lockNowBtn: string;
    changePinBtn: string;
    resetVaultBtn: string;
    resetConfirmText: string;
    categoryAll: string;
    categories: Record<VaultCategoryId, string>;
    searchPlaceholder: string;
    addEntryTitle: string;
    editEntryTitle: string;
    titleLabel: string;
    titlePlaceholder: string;
    contentLabel: string;
    contentPlaceholder: string;
    saveBtn: string;
    cancelEditBtn: string;
    copyBtn: string;
    copiedBtn: string;
    deleteBtn: string;
    emptyVault: string;
    itemsCountLabel: (count: number) => string;
  };
}

const EN: AppTranslations = {
  isRtl: false,
  langCode: "en-US",
  brand: "AI Chat",
  tabs: {
    chat: "Chat",
    cv: "CV",
    writer: "Write",
    animals: "Art",
    vault: "Vault",
  },
  topBar: {
    languageLabel: "Assistant Language",
    smartLensLabel: "Snap & Understand",
    chatColorsLabel: "Chat Colors",
    fullScreenThemeTitle: "Full-Screen Theme",
  },
  unlockModal: {
    oneTimeBadge: "One-Time Lifetime Unlock",
    selectPayment: "Select Payment Method",
    googlePlay: "Google Play",
    auraCard: "AI Chat •••• 4291",
    authorizing: "Authorizing One-Time Purchase...",
    payAndUnlock: (price) => `Pay $${price}.00 & Unlock`,
    unlockedToast: (title) => `Unlocked! Launching ${title}`,
    simulatedNotice: "Simulated Store Checkout · No Real Charge",
    closeAria: "Close payment dialog",
    products: {
      cv: {
        title: "CV Builder",
        subtitle: "Executive Multilingual Resume Generator",
        highlights: [
          "Enter name, job title, skills & experience for instant ATS-ready formatting",
          "Generates tailored CVs in Arabic, English, French, Spanish, or German",
          "One-tap Copy ready for job portals and recruiters",
        ],
      },
      animals: {
        title: "Kids Fun & Animals",
        subtitle: "Talking Animal Cards & Finger Drawing Studio",
        highlights: [
          "Interactive wildlife cards with friendly facts and voice pronunciation",
          "Smooth multi-color Finger Drawing & Coloring Canvas for touch & mouse",
          "Brush sizes, eraser, undo, and one-tap artwork download",
        ],
      },
      vault: {
        title: "Secret Vault",
        subtitle: "PIN-Protected Private Notes, Addresses & Diary",
        highlights: [
          "4-digit PIN lock protecting your personal safe locally on your device",
          "Organize Private Notes, Important Addresses, and Personal Diary entries",
          "Instant search, one-tap copy, and quick lock button anytime",
        ],
      },
    },
  },
  chat: {
    title: "Chat Friend",
    autoDetectReady: "Auto-Detect Ready",
    voiceReady: "Voice Ready",
    voiceOn: "Voice On",
    muted: "Muted",
    tapToTalk: "Tap to Talk",
    stopMic: "Stop Mic",
    transcribing: "Transcribing...",
    stopVoice: "Stop Voice",
    tryAnyLanguage: "Try Any Language",
    companionHeader: "AI Chat",
    subtitleHeader: "Multilingual Text & Voice",
    newChat: "New Chat",
    replying: "AI Chat is typing...",
    listen: "Listen",
    placeholder: "Ask AI Chat anything in any language...",
    send: "Send",
    welcomeMessage:
      "Welcome! I'm AI Chat, your smart assistant. Text or tap the microphone in any language—English, Arabic, French, Spanish, and more—and I'll reply right back.",
    micUnsupported: "Microphone access is not supported in this browser.",
    micDenied: "Microphone permission was denied. You can still type to chat!",
    starters: [
      { label: "Plan a calm, productive evening", lang: "English" },
      { label: "مرحباً AI Chat، ساعدني في تنظيم يومي", lang: "Arabic" },
      { label: "Bonjour AI Chat, donne-moi une idée créative", lang: "French" },
      { label: "Hola AI Chat, ¿cómo puedo mantener la motivación?", lang: "Spanish" },
    ],
  },
  cv: {
    lockedBadge: "Locked Premium Tool",
    priceTag: "$10 One-Time Purchase",
    title: "CV Builder",
    lockedDesc:
      "Create a standout, job-ready Resume or CV in seconds. Enter your role, skills, and experience, pick your target company language, and copy your polished CV immediately.",
    lockedBullets: [
      "Professional ATS-friendly layout in Arabic, English, French, Spanish & German",
      "Real-time streaming tailored to your exact target job title",
      "One-tap Copy button ready for LinkedIn or email applications",
    ],
    unlockBtn: "Unlock for $10",
    subtitle: "ATS-Ready Resume · Multilingual Job Applications",
    nameLabel: "Full Name",
    namePlaceholder: "e.g., Sarah Al-Mansoor",
    jobTitleLabel: "Target Job Title",
    jobTitlePlaceholder: "e.g., Senior Product Designer",
    skillsLabel: "Key Skills",
    skillsPlaceholder: "e.g., UI/UX Design, Figma, Design Systems, Agile, React",
    experienceLabel: "Experience & Achievements",
    experiencePlaceholder:
      "e.g., 5 years leading mobile app redesigns, boosted retention by 32%, mentored 4 junior designers...",
    targetLangLabel: "Target Company Language",
    generateBtn: "Build Professional CV",
    generatingBtn: "Drafting CV...",
    typingLabel: "AI Chat is typing...",
    outputTitle: "Formatted Resume / CV",
    copyBtn: "Copy CV",
    copiedBtn: "Copied!",
    clearBtn: "Clear",
    emptyResult: "Fill in your profile details to generate a clean, ready-to-send CV.",
    sampleBtnLabel: "Fill Sample Profile",
    sampleProfile: {
      fullName: "Adam Kareem",
      jobTitle: "Full-Stack Software Engineer",
      skills: "TypeScript, React, Node.js, PostgreSQL, Cloud Architecture, REST & GraphQL",
      experience:
        "5 years building high-traffic SaaS platforms; reduced API latency by 45%; led cross-functional launches for 250k+ monthly users.",
    },
  },
  writer: {
    title: "AI Smart Writer & Translator",
    subtitle: "Translate, summarize, draft messages, and create captions in seconds",
    modesLabel: "Choose Quick Action",
    modes: {
      translate: {
        title: "Professional Translator",
        shortDesc: "Arabic · English · French · Spanish",
        inputLabel: "Text to Translate",
        placeholder: "Paste or type any sentence, paragraph, or message to translate naturally...",
        sampleText: "Hello! I would love to schedule a quick call tomorrow morning to discuss our upcoming project launch.",
      },
      summarize: {
        title: "Text Summarizer",
        shortDesc: "Long text into clear bullet points",
        inputLabel: "Long Text or Article",
        placeholder: "Paste a long article, meeting notes, or study text to distill into clear bullet points...",
        sampleText: "Remote collaboration works best when teams establish clear communication windows, keep documentation updated in one shared place, run short daily check-ins, and protect focused deep-work blocks without unnecessary meetings.",
      },
      email: {
        title: "Message & Email Writer",
        shortDesc: "Formal or friendly messages & emails",
        inputLabel: "What do you want to say?",
        placeholder: "Describe the message or email you need (e.g., follow up on a job application, thank a client, politely decline an invitation)...",
        sampleText: "Follow up politely with the hiring manager about my Product Designer interview last Tuesday and express enthusiasm for the role.",
      },
      social: {
        title: "Social Captions & Ideas",
        shortDesc: "Posts, hooks & content ideas",
        inputLabel: "Topic or Product",
        placeholder: "Enter your topic, photo idea, or announcement to get engaging captions and content ideas...",
        sampleText: "Launching our new handmade organic coffee blend roasted fresh every Monday morning.",
      },
    },
    targetLangLabel: "Output Language",
    toneLabel: "Tone & Style",
    tones: {
      formal: "Formal",
      friendly: "Friendly",
      persuasive: "Persuasive",
      concise: "Concise",
    },
    sampleBtn: "Try Example",
    generateBtn: "Generate",
    generatingBtn: "Generating...",
    typingLabel: "AI Chat is typing...",
    outputTitle: "Result",
    copyBtn: "Copy Result",
    copiedBtn: "Copied!",
    listenBtn: "Listen",
    stopBtn: "Stop",
    clearBtn: "Clear",
    emptyResult: "Pick a mode, enter your text or idea, and tap Generate.",
  },
  animals: {
    lockedBadge: "Locked Kids Zone",
    priceTag: "$7 One-Time Purchase",
    title: "Kids Fun & Animals",
    lockedDesc:
      "A joyful creative playground combining talking animal discovery cards (with fun facts in every language) and a colorful Finger Drawing & Coloring Canvas.",
    lockedBullets: [
      "12 friendly animals with voice pronunciation & kid-friendly facts",
      "Responsive touch & mouse Finger Drawing Canvas with bright crayons",
      "Brush sizes, eraser, undo, and Save Artwork PNG button",
    ],
    unlockBtn: "Unlock for $7",
    subtitle: "Talking Animals & Finger Coloring Studio",
    animalsTabLabel: "Animal Friends",
    canvasTabLabel: "Finger Drawing",
    tapToHear: "Tap an animal to hear its name & fun fact!",
    funFactLabel: "Fun Fact",
    pronounceBtn: "Listen",
    brushColorLabel: "Colors",
    brushSizeLabel: "Brush Size",
    eraserBtn: "Eraser",
    undoBtn: "Undo",
    clearCanvasBtn: "Clear",
    saveDrawingBtn: "Save Art",
    canvasHint: "Draw freely with your finger or mouse!",
  },
  vault: {
    lockedBadge: "Locked Private Safe",
    priceTag: "$15 One-Time Purchase",
    title: "Secret Vault",
    lockedDesc:
      "Your personal PIN-protected vault stored privately on your device. Safely lock away private notes, important addresses, and personal diary entries.",
    lockedBullets: [
      "Protected by your custom 4-digit PIN lock stored locally",
      "Organize Private Notes, Important Addresses & Personal Diary",
      "Instant search, one-tap copy, and instant Lock Vault control",
    ],
    unlockBtn: "Unlock for $15",
    subtitle: "Private PIN-Protected Notes, Addresses & Diary",
    createPinTitle: "Set Your 4-Digit Vault PIN",
    createPinDesc: "Choose a 4-digit PIN to protect your notes, addresses, and diary on this device.",
    confirmPinTitle: "Confirm Your 4-Digit PIN",
    confirmPinDesc: "Re-enter the same 4 digits to lock in your Secret Vault.",
    enterPinTitle: "Enter Vault PIN",
    enterPinDesc: "Enter your 4-digit PIN to unlock your private records.",
    pinMismatch: "PINs didn't match. Please choose a 4-digit PIN again.",
    wrongPin: "Incorrect PIN. Please try again.",
    backspaceBtn: "Delete",
    clearPinBtn: "Clear",
    lockNowBtn: "Lock Vault",
    changePinBtn: "Change PIN",
    resetVaultBtn: "Reset Vault",
    resetConfirmText: "Erase PIN & all saved vault items?",
    categoryAll: "All Items",
    categories: {
      note: "Private Notes",
      address: "Important Addresses",
      diary: "Personal Diary",
    },
    searchPlaceholder: "Search notes, addresses, diary...",
    addEntryTitle: "New Vault Item",
    editEntryTitle: "Edit Vault Item",
    titleLabel: "Title",
    titlePlaceholder: "e.g., Home Wi-Fi, Passport Office, Today's Thought...",
    contentLabel: "Details / Address / Note",
    contentPlaceholder: "Write your private details safely here...",
    saveBtn: "Save to Vault",
    cancelEditBtn: "Cancel",
    copyBtn: "Copy",
    copiedBtn: "Copied!",
    deleteBtn: "Delete",
    emptyVault: "Your Secret Vault is empty. Add your first note, address, or diary entry!",
    itemsCountLabel: (count) => `${count} ${count === 1 ? "saved item" : "saved items"}`,
  },
};

const AR: AppTranslations = {
  isRtl: true,
  langCode: "ar-SA",
  brand: "AI Chat",
  tabs: {
    chat: "الدردشة",
    cv: "السيرة",
    writer: "الكتابة",
    animals: "الرسومات",
    vault: "الخزنة",
  },
  topBar: {
    languageLabel: "لغة المساعد",
    smartLensLabel: "صوّر وافهم",
    chatColorsLabel: "ألوان الدردشة",
    fullScreenThemeTitle: "تغيير لون الشاشة بالكامل",
  },
  unlockModal: {
    oneTimeBadge: "فتح مدى الحياة بدفعة واحدة",
    selectPayment: "اختر وسيلة الدفع",
    googlePlay: "جوجل بلاي",
    auraCard: "بطاقة AI Chat •••• 4291",
    authorizing: "جارٍ تأكيد عملية الشراء...",
    payAndUnlock: (price) => `ادفع $${price}.00 وافتح الميزة`,
    unlockedToast: (title) => `تم الفتح! جارٍ تشغيل ${title}`,
    simulatedNotice: "محاكاة دفع تجريبية · لا توجد رسوم حقيقية",
    closeAria: "إغلاق نافذة الدفع",
    products: {
      cv: {
        title: "صانع السيرة الذاتية",
        subtitle: "إنشاء سيرة ذاتية احترافية متعددة اللغات",
        highlights: [
          "أدخل الاسم والمسمى والمهارات والخبرة لتنسيق احترافي فوري",
          "صياغة السيرة بالعربية أو الإنجليزية أو الفرنسية أو الإسبانية أو الألمانية",
          "زر نسخ سريع جاهز للتقديم على الوظائف فوراً",
        ],
      },
      animals: {
        title: "رسومات وحيوانات",
        subtitle: "بطاقات حيوانات ناطقة ولوحة رسم وتلوين بالأصابع",
        highlights: [
          "12 بطاقة حيوانات لطيفة مع حقائق ممتعة ونطق صوتي بكل اللغات",
          "لوحة رسم وتلوين حرة باللمس أو الفأرة بألوان زاهية",
          "أحجام فرشاة وممحاة وتراجع وحفظ الرسمة كصورة",
        ],
      },
      vault: {
        title: "خزنة المذكرات والعناوين",
        subtitle: "خزنة شخصية محمية برمز PIN على جهازك",
        highlights: [
          "قفل آمن برمز سري من 4 أرقام محفوظ محلياً على جهازك",
          "تنظيم المذكرات الخاصة والعناوين المهمة واليوميات الشخصية",
          "بحث فوري ونسخ سريع وقفل الخزنة بضغطة واحدة",
        ],
      },
    },
  },
  chat: {
    title: "صديق الدردشة",
    autoDetectReady: "كشف تلقائي للغة جاهز",
    voiceReady: "الصوت جاهز",
    voiceOn: "الصوت مفعّل",
    muted: "صامت",
    tapToTalk: "اضغط للتحدث",
    stopMic: "إيقاف المايك",
    transcribing: "جارٍ تحويل الصوت...",
    stopVoice: "إيقاف الصوت",
    tryAnyLanguage: "جرّب أي لغة",
    companionHeader: "AI Chat",
    subtitleHeader: "محادثة نصية وصوتية متعددة اللغات",
    newChat: "محادثة جديدة",
    replying: "AI Chat يكتب الآن...",
    listen: "استماع",
    placeholder: "اسأل AI Chat أي شيء بأي لغة...",
    send: "إرسال",
    welcomeMessage:
      "مرحباً بكم. أنا AI Chat، مساعدكم الذكي. يمكنكم الكتابة أو استخدام الميكروفون بأي لغة—العربية أو الإنجليزية أو الفرنسية أو الإسبانية—وستحصلون على إجابة مباشرة وواضحة.",
    micUnsupported: "الميكروفون غير مدعوم في هذا المتصفح.",
    micDenied: "تم رفض إذن الميكروفون. لا يزال بإمكانك الكتابة للدردشة!",
    starters: [
      { label: "مرحباً AI Chat، ساعدني في تنظيم يومي", lang: "العربية" },
      { label: "اقترح لي روتيناً مسائياً هادئاً ومنتجاً", lang: "العربية" },
      { label: "Plan a calm, productive evening", lang: "English" },
      { label: "Bonjour AI Chat, donne-moi une idée créative", lang: "Français" },
    ],
  },
  cv: {
    lockedBadge: "أداة مميزة مقفلة",
    priceTag: "دفعة واحدة $10",
    title: "صانع السيرة الذاتية",
    lockedDesc:
      "أنشئ سيرة ذاتية احترافية وجاهزة للتقديم في ثوانٍ. أدخل اسمك ومسمى الوظيفة ومهاراتك وخبراتك واختر لغة الشركة المستهدفة لتنسخ سيرتك فوراً.",
    lockedBullets: [
      "تنسيق احترافي متوافق مع أنظمة التوظيف بالعربية والإنجليزية والفرنسية وغيرها",
      "توليد متدفق وفوري مخصص للوظيفة التي تستهدفها",
      "زر نسخ بلمسة واحدة جاهز للإرسال للشركات",
    ],
    unlockBtn: "افتح مقابل $10",
    subtitle: "سيرة ذاتية احترافية · جاهزة لطلبات التوظيف",
    nameLabel: "الاسم الكامل",
    namePlaceholder: "مثال: سارة المنصور",
    jobTitleLabel: "المسمى الوظيفي المستهدف",
    jobTitlePlaceholder: "مثال: مصممة منتجات أولى",
    skillsLabel: "المهارات الأساسية",
    skillsPlaceholder: "مثال: تصميم واجهات المستخدم، Figma، إدارة المشاريع، React",
    experienceLabel: "الخبرات والإنجازات",
    experiencePlaceholder:
      "مثال: خبرة 5 سنوات في تصميم تطبيقات الجوال، رفع تفاعل المستخدمين بنسبة 32%...",
    targetLangLabel: "لغة الشركة المستهدفة",
    generateBtn: "أنشئ السيرة الذاتية",
    generatingBtn: "جارٍ الصياغة...",
    typingLabel: "AI Chat يكتب الآن...",
    outputTitle: "السيرة الذاتية المنسّقة",
    copyBtn: "نسخ السيرة",
    copiedBtn: "تم النسخ!",
    clearBtn: "مسح",
    emptyResult: "أدخل بياناتك المهنية لتوليد سيرة ذاتية مرتبة وجاهزة للنسخ.",
    sampleBtnLabel: "تعبئة مثال جاهز",
    sampleProfile: {
      fullName: "آدم كريم",
      jobTitle: "مهندس برمجيات متكامل (Full-Stack)",
      skills: "TypeScript، React، Node.js، PostgreSQL، الحوسبة السحابية",
      experience:
        "خبرة 5 سنوات في تطوير منصات الويب السريعة؛ تقليل زمن استجابة الخوادم بنسبة 45%؛ قيادة إطلاق منتجات لأكثر من 250 ألف مستخدم.",
    },
  },
  writer: {
    title: "المساعد الذكي والترجمة",
    subtitle: "ترجمة فورية، تلخيص نصوص، كتابة رسائل ومنشورات احترافية",
    modesLabel: "اختر الأداة السريعة",
    modes: {
      translate: {
        title: "ترجمة فورية احترافية",
        shortDesc: "العربية · الإنجليزية · الفرنسية · الإسبانية",
        inputLabel: "النص المراد ترجمته",
        placeholder: "اكتب أو الصق أي جملة أو فقرة أو رسالة لترجمتها بأسلوب طبيعي واحترافي...",
        sampleText: "مرحباً! يسعدني تحديد مكالمة سريعة صباح الغد لمناقشة تفاصيل إطلاق مشروعنا الجديد.",
      },
      summarize: {
        title: "تلخيص النصوص الطويلة",
        shortDesc: "تحويل النص إلى نقاط واضحة ومرتبة",
        inputLabel: "النص الطويل أو المقال",
        placeholder: "الصق مقالاً طويلاً أو ملاحظات اجتماع أو نصاً دراسياً لتلخيصه في نقاط واضحة...",
        sampleText: "ينجح العمل الجماعي عن بُعد عندما يحدد الفريق أوقات تواصل واضحة، ويحفظ الوثائق في مكان مشترك ومحدّث دائماً، ويعقد اجتماعات قصيرة وسريعة مع حماية ساعات التركيز اليومية من المقاطعات.",
      },
      email: {
        title: "كتابة الرسائل والإيميلات",
        shortDesc: "بأسلوب رسمي أو ودود جاهز للإرسال",
        inputLabel: "ما الذي تريد كتابته؟",
        placeholder: "اكتب فكرة الرسالة أو الإيميل (مثال: متابعة طلب وظيفة، شكر عميل، اعتذار لطيف عن موعد)...",
        sampleText: "كتابة إيميل متابعة مهذب لمدير التوظيف بخصوص مقابلة العمل التي أجريتها يوم الثلاثاء الماضي مع إظهار الحماس للانضمام للفريق.",
      },
      social: {
        title: "منشورات وأفكار للمحتوى",
        shortDesc: "كابشن جذاب وأفكار منشورات",
        inputLabel: "الموضوع أو المنتج",
        placeholder: "أدخل موضوع المنشور أو الفكرة للحصول على نصوص جذابة وأفكار محتوى جاهزة للنشر...",
        sampleText: "إطلاق خلطة القهوة العضوية المحمصة طازجاً كل صباح يوم جمعة.",
      },
    },
    targetLangLabel: "لغة النتيجة",
    toneLabel: "الأسلوب والنبرة",
    tones: {
      formal: "رسمي",
      friendly: "ودود",
      persuasive: "مقنع",
      concise: "مختصر",
    },
    sampleBtn: "تعبئة مثال",
    generateBtn: "توليد النتيجة",
    generatingBtn: "جارٍ التوليد...",
    typingLabel: "AI Chat يكتب الآن...",
    outputTitle: "النتيجة الجاهزة",
    copyBtn: "نسخ النتيجة",
    copiedBtn: "تم النسخ!",
    listenBtn: "استماع",
    stopBtn: "إيقاف",
    clearBtn: "مسح",
    emptyResult: "اختر إحدى الأدوات الأربع، أدخل النص أو الفكرة، ثم اضغط توليد النتيجة.",
  },
  animals: {
    lockedBadge: "منطقة أطفال مقفلة",
    priceTag: "دفعة واحدة $7",
    title: "رسومات وحيوانات",
    lockedDesc:
      "مساحة ممتعة للأطفال تجمع بين بطاقات الحيوانات الناطقة (مع معلومات لطيفة بكل اللغات) ولوحة رسم وتلوين حرة بالأصابع.",
    lockedBullets: [
      "12 بطاقة حيوانات مع الاسم والمعلومة الممتعة والنطق الصوتي",
      "لوحة رسم وتلوين ملونة تدعم اللمس بالإصبع أو الفأرة",
      "تغيير حجم الفرشاة، ممحاة، تراجع، وحفظ الرسمة",
    ],
    unlockBtn: "افتح مقابل $7",
    subtitle: "حيوانات ناطقة ولوحة رسم وتلوين بالأصابع",
    animalsTabLabel: "أصدقاء الحيوانات",
    canvasTabLabel: "لوحة الرسم",
    tapToHear: "اضغط على أي حيوان لسماع اسمه ومعلومة ممتعة!",
    funFactLabel: "هل تعلم؟",
    pronounceBtn: "استماع",
    brushColorLabel: "الألوان",
    brushSizeLabel: "حجم القلم",
    eraserBtn: "ممحاة",
    undoBtn: "تراجع",
    clearCanvasBtn: "مسح اللوحة",
    saveDrawingBtn: "حفظ الرسمة",
    canvasHint: "ارسم ولوّن بحرية بإصبعك أو الفأرة!",
  },
  vault: {
    lockedBadge: "خزنة خاصة مقفلة",
    priceTag: "دفعة واحدة $15",
    title: "خزنة المذكرات والعناوين",
    lockedDesc:
      "خزنة شخصية محمية برمز PIN محفوظة محلياً على جهازك فقط. احفظ مذكراتك الخاصة وعناوينك المهمة ويومياتك بأمان وخصوصية.",
    lockedBullets: [
      "حماية برمز سري من 4 أرقام على جهازك",
      "تصنيف للمذكرات الخاصة والعناوين المهمة واليوميات الشخصية",
      "بحث فوري وزر نسخ سريع وقفل الخزنة في أي لحظة",
    ],
    unlockBtn: "افتح مقابل $15",
    subtitle: "مذكرات خاصة، عناوين مهمة، ويوميات محمية برمز سري",
    createPinTitle: "أنشئ رمز PIN من 4 أرقام",
    createPinDesc: "اختر رمزاً من 4 أرقام لحماية مذكراتك وعناوينك على هذا الجهاز.",
    confirmPinTitle: "أكّد الرمز السري",
    confirmPinDesc: "أعد إدخال نفس الـ 4 أرقام لتفعيل الخزنة السرية.",
    enterPinTitle: "أدخل رمز الخزنة السرية",
    enterPinDesc: "أدخل الرمز المكون من 4 أرقام لفتح ملفاتك الخاصة.",
    pinMismatch: "الرمزان غير متطابقين. حاول تعيين رمز جديد.",
    wrongPin: "الرمز السري غير صحيح. حاول مرة أخرى.",
    backspaceBtn: "حذف",
    clearPinBtn: "مسح",
    lockNowBtn: "قفل الخزنة",
    changePinBtn: "تغيير الرمز",
    resetVaultBtn: "إعادة تعيين",
    resetConfirmText: "هل تريد مسح الرمز وجميع العناصر المحفوظة؟",
    categoryAll: "الكل",
    categories: {
      note: "مذكرات خاصة",
      address: "عناوين مهمة",
      diary: "يوميات شخصية",
    },
    searchPlaceholder: "ابحث في المذكرات والعناوين...",
    addEntryTitle: "إضافة عنصر جديد",
    editEntryTitle: "تعديل العنصر",
    titleLabel: "العنوان",
    titlePlaceholder: "مثال: عنوان المنزل، كلمة واي فاي، مذكرة اليوم...",
    contentLabel: "التفاصيل / العنوان / المذكرة",
    contentPlaceholder: "اكتب تفاصيلك الخاصة بأمان هنا...",
    saveBtn: "حفظ في الخزنة",
    cancelEditBtn: "إلغاء",
    copyBtn: "نسخ",
    copiedBtn: "تم النسخ!",
    deleteBtn: "حذف",
    emptyVault: "خزنتك فارغة حالياً. أضف أول مذكرة أو عنوان مهم أو يومية!",
    itemsCountLabel: (count) => `${count} عناصر محفوظة`,
  },
};

const FR: AppTranslations = {
  isRtl: false,
  langCode: "fr-FR",
  brand: "AI Chat",
  tabs: {
    chat: "Chat",
    cv: "CV",
    writer: "Écrire",
    animals: "Art",
    vault: "Coffre",
  },
  topBar: {
    languageLabel: "Langue",
    smartLensLabel: "Capturer & Comprendre",
    chatColorsLabel: "Couleurs du chat",
    fullScreenThemeTitle: "Thème d'écran complet",
  },
  unlockModal: {
    oneTimeBadge: "Accès à vie · Paiement unique",
    selectPayment: "Moyen de paiement",
    googlePlay: "Google Play",
    auraCard: "AI Chat •••• 4291",
    authorizing: "Validation...",
    payAndUnlock: (price) => `Payer ${price},00 $ et débloquer`,
    unlockedToast: (title) => `Débloqué ! Lancement de ${title}`,
    simulatedNotice: "Paiement simulé · Aucun débit réel",
    closeAria: "Fermer",
    products: {
      cv: {
        title: "Créateur de CV",
        subtitle: "CV professionnel multilingue prêt à copier",
        highlights: [
          "Mise en page moderne adaptée aux recruteurs",
          "Disponible en arabe, anglais, français, espagnol et allemand",
          "Bouton Copier en un clic",
        ],
      },
      animals: {
        title: "Jeux & Animaux",
        subtitle: "Cartes animaux parlantes et toile de dessin",
        highlights: [
          "12 animaux avec anecdotes et prononciation vocale",
          "Toile tactile de dessin et coloriage aux doigts",
          "Couleurs vives, gomme et sauvegarde en image",
        ],
      },
      vault: {
        title: "Coffre Secret",
        subtitle: "Notes, adresses et journal protégés par PIN",
        highlights: [
          "Code PIN à 4 chiffres enregistré localement",
          "Catégories Notes privées, Adresses importantes et Journal",
          "Recherche rapide et verrouillage instantané",
        ],
      },
    },
  },
  chat: {
    ...EN.chat,
    title: "Ami Chat",
    autoDetectReady: "Détection auto prête",
    voiceReady: "Voix prête",
    voiceOn: "Voix activée",
    muted: "Muet",
    tapToTalk: "Parler",
    stopMic: "Stop micro",
    transcribing: "Transcription...",
    stopVoice: "Couper voix",
    tryAnyLanguage: "Essayer une langue",
    companionHeader: "AI Chat",
    subtitleHeader: "Texte & Voix Multilingue",
    newChat: "Nouveau chat",
    replying: "AI Chat écrit...",
    listen: "Écouter",
    placeholder: "Demandez n'importe quoi à AI Chat...",
    send: "Envoyer",
    welcomeMessage:
      "Bienvenue ! Je suis AI Chat, votre assistant intelligent. Écrivez ou parlez dans n'importe quelle langue et je vous réponds tout de suite.",
  },
  cv: {
    ...EN.cv,
    lockedBadge: "Outil Premium Verrouillé",
    priceTag: "10 $ · Achat unique",
    title: "Créateur de CV",
    unlockBtn: "Débloquer pour 10 $",
    subtitle: "CV Professionnel · Multilingue",
    nameLabel: "Nom complet",
    jobTitleLabel: "Poste visé",
    skillsLabel: "Compétences clés",
    experienceLabel: "Expérience et réussites",
    targetLangLabel: "Langue de l'entreprise",
    generateBtn: "Générer mon CV",
    generatingBtn: "Rédaction du CV...",
    typingLabel: "AI Chat écrit...",
    outputTitle: "CV Formaté",
    copyBtn: "Copier le CV",
    copiedBtn: "Copié !",
    clearBtn: "Effacer",
    sampleBtnLabel: "Remplir un exemple",
  },
  writer: {
    ...EN.writer,
    title: "Rédacteur & Traducteur IA",
    subtitle: "Traduisez, résumez, rédigez vos messages et créez du contenu",
    modesLabel: "Action rapide",
    modes: {
      translate: {
        title: "Traducteur Professionnel",
        shortDesc: "Arabe · Anglais · Français · Espagnol",
        inputLabel: "Texte à traduire",
        placeholder: "Collez ou saisissez votre texte à traduire naturellement...",
        sampleText: "Bonjour ! Serait-il possible de planifier un court appel demain matin pour discuter du lancement ?",
      },
      summarize: {
        title: "Résumé de Texte",
        shortDesc: "Points clés clairs et structurés",
        inputLabel: "Texte long ou article",
        placeholder: "Collez un article long ou des notes pour obtenir un résumé en puces...",
        sampleText: "Le travail d'équipe à distance fonctionne mieux avec une documentation claire, des points quotidiens brefs et des plages de concentration protégées.",
      },
      email: {
        title: "Messages & E-mails",
        shortDesc: "Ton formel ou amical",
        inputLabel: "Objet du message",
        placeholder: "Décrivez le message ou l'e-mail souhaité...",
        sampleText: "Relancer poliment le recruteur après mon entretien de mardi pour confirmer ma motivation.",
      },
      social: {
        title: "Légendes & Idées Réseaux",
        shortDesc: "Publications et idées créatives",
        inputLabel: "Sujet ou produit",
        placeholder: "Entrez votre sujet pour générer des légendes et idées de contenu...",
        sampleText: "Lancement de notre nouveau café artisanal bio torréfié chaque semaine.",
      },
    },
    targetLangLabel: "Langue de sortie",
    toneLabel: "Ton & Style",
    tones: {
      formal: "Formel",
      friendly: "Amical",
      persuasive: "Persuasif",
      concise: "Concis",
    },
    sampleBtn: "Exemple",
    generateBtn: "Générer",
    generatingBtn: "Rédaction...",
    typingLabel: "AI Chat écrit...",
    outputTitle: "Résultat",
    copyBtn: "Copier le résultat",
    copiedBtn: "Copié !",
    listenBtn: "Écouter",
    stopBtn: "Stop",
    clearBtn: "Effacer",
    emptyResult: "Choisissez un mode, entrez votre texte et cliquez sur Générer.",
  },
  animals: {
    ...EN.animals,
    lockedBadge: "Zone Enfants Verrouillée",
    priceTag: "7 $ · Achat unique",
    title: "Jeux & Animaux",
    unlockBtn: "Débloquer pour 7 $",
    subtitle: "Animaux parlants et dessin au doigt",
    animalsTabLabel: "Animaux",
    canvasTabLabel: "Dessin au doigt",
    tapToHear: "Touchez un animal pour écouter son nom et une anecdote !",
    funFactLabel: "Le saviez-vous ?",
    pronounceBtn: "Écouter",
    brushColorLabel: "Couleurs",
    brushSizeLabel: "Taille",
    eraserBtn: "Gomme",
    undoBtn: "Annuler",
    clearCanvasBtn: "Effacer",
    saveDrawingBtn: "Sauvegarder",
    canvasHint: "Dessinez librement avec le doigt ou la souris !",
  },
  vault: {
    ...EN.vault,
    lockedBadge: "Coffre Privé Verrouillé",
    priceTag: "15 $ · Achat unique",
    title: "Coffre Secret",
    unlockBtn: "Débloquer pour 15 $",
    subtitle: "Notes privées, adresses et journal protégés par PIN",
    createPinTitle: "Créer un code PIN à 4 chiffres",
    confirmPinTitle: "Confirmer le code PIN",
    enterPinTitle: "Entrer le code PIN",
    lockNowBtn: "Verrouiller",
    changePinBtn: "Changer PIN",
    resetVaultBtn: "Réinitialiser",
    categoryAll: "Tout",
    categories: {
      note: "Notes privées",
      address: "Adresses importantes",
      diary: "Journal intime",
    },
    searchPlaceholder: "Rechercher...",
    addEntryTitle: "Nouvel élément",
    editEntryTitle: "Modifier",
    titleLabel: "Titre",
    contentLabel: "Détails / Adresse / Note",
    saveBtn: "Enregistrer",
    cancelEditBtn: "Annuler",
    copyBtn: "Copier",
    copiedBtn: "Copié !",
    deleteBtn: "Supprimer",
  },
};

const ES: AppTranslations = {
  isRtl: false,
  langCode: "es-ES",
  brand: "AI Chat",
  tabs: {
    chat: "Chat",
    cv: "CV",
    writer: "Escribir",
    animals: "Arte",
    vault: "Bóveda",
  },
  topBar: {
    languageLabel: "Idioma",
    smartLensLabel: "Escáner IA",
    chatColorsLabel: "Colores del chat",
    fullScreenThemeTitle: "Tema de pantalla completa",
  },
  unlockModal: {
    oneTimeBadge: "Desbloqueo único de por vida",
    selectPayment: "Método de pago",
    googlePlay: "Google Play",
    auraCard: "AI Chat •••• 4291",
    authorizing: "Autorizando...",
    payAndUnlock: (price) => `Pagar $${price}.00 y desbloquear`,
    unlockedToast: (title) => `¡Desbloqueado! Iniciando ${title}`,
    simulatedNotice: "Pago simulado · Sin cargo real",
    closeAria: "Cerrar",
    products: {
      cv: {
        title: "Creador de CV",
        subtitle: "Currículum profesional multilingüe listo para copiar",
        highlights: [
          "Formato limpio compatible con filtros de empleo",
          "En árabe, inglés, francés, español o alemán",
          "Botón de copia directa en un toque",
        ],
      },
      animals: {
        title: "Arte y Animales",
        subtitle: "Animales parlantes y lienzo de dibujo táctil",
        highlights: [
          "12 animales con datos curiosos y pronunciación por voz",
          "Lienzo colorido para dibujar y pintar con los dedos",
          "Colores, borrador, deshacer y descarga en PNG",
        ],
      },
      vault: {
        title: "Bóveda Secreta",
        subtitle: "Notas, direcciones y diario protegidos por PIN",
        highlights: [
          "Bloqueo PIN de 4 dígitos guardado localmente",
          "Organiza notas privadas, direcciones y diario personal",
          "Búsqueda instantánea y bloqueo rápido",
        ],
      },
    },
  },
  chat: {
    ...EN.chat,
    title: "Amigo Chat",
    autoDetectReady: "Detección automática lista",
    voiceReady: "Voz lista",
    voiceOn: "Voz activada",
    muted: "Silenciado",
    tapToTalk: "Toca para hablar",
    stopMic: "Detener micro",
    transcribing: "Transcribiendo...",
    stopVoice: "Parar voz",
    tryAnyLanguage: "Prueba cualquier idioma",
    companionHeader: "AI Chat",
    subtitleHeader: "Texto y Voz Multilingüe",
    newChat: "Nuevo chat",
    replying: "AI Chat está escribiendo...",
    listen: "Escuchar",
    placeholder: "Pregúntale a AI Chat en cualquier idioma...",
    send: "Enviar",
    welcomeMessage:
      "¡Bienvenido! Soy AI Chat, tu asistente inteligente. Escribe o habla en cualquier idioma y te responderé al instante.",
  },
  cv: {
    ...EN.cv,
    lockedBadge: "Herramienta Premium",
    priceTag: "$10 Pago único",
    title: "Creador de CV",
    unlockBtn: "Desbloquear por $10",
    subtitle: "Currículum Profesional · Multilingüe",
    nameLabel: "Nombre completo",
    jobTitleLabel: "Puesto deseado",
    skillsLabel: "Habilidades clave",
    experienceLabel: "Experiencia y logros",
    targetLangLabel: "Idioma de la empresa",
    generateBtn: "Generar CV",
    generatingBtn: "Redactando CV...",
    typingLabel: "AI Chat está escribiendo...",
    outputTitle: "Currículum Formateado",
    copyBtn: "Copiar CV",
    copiedBtn: "¡Copiado!",
    clearBtn: "Limpiar",
    sampleBtnLabel: "Rellenar ejemplo",
  },
  writer: {
    ...EN.writer,
    title: "Redactor y Traductor IA",
    subtitle: "Traduce, resume textos, redacta correos y crea ideas al instante",
    modesLabel: "Elige una acción rápida",
    modes: {
      translate: {
        title: "Traductor Profesional",
        shortDesc: "Árabe · Inglés · Francés · Español",
        inputLabel: "Texto a traducir",
        placeholder: "Pega o escribe cualquier frase o mensaje para traducirlo con naturalidad...",
        sampleText: "¡Hola! Me gustaría programar una breve llamada mañana por la mañana para revisar el lanzamiento.",
      },
      summarize: {
        title: "Resumidor de Textos",
        shortDesc: "Texto largo en puntos claros",
        inputLabel: "Texto largo o artículo",
        placeholder: "Pega un artículo largo o apuntes para resumirlo en viñetas claras...",
        sampleText: "El trabajo remoto funciona mejor con horarios claros de comunicación, documentación centralizada y bloques diarios de concentración sin interrupciones.",
      },
      email: {
        title: "Mensajes y Correos",
        shortDesc: "Tono formal o cercano",
        inputLabel: "¿Qué quieres comunicar?",
        placeholder: "Describe el mensaje o correo que necesitas redactar...",
        sampleText: "Hacer seguimiento amable al responsable de selección tras mi entrevista del martes.",
      },
      social: {
        title: "Publicaciones e Ideas",
        shortDesc: "Textos atractivos e ideas de contenido",
        inputLabel: "Tema o producto",
        placeholder: "Escribe tu tema o idea para generar textos e ideas para redes sociales...",
        sampleText: "Lanzamiento de nuestra nueva mezcla de café orgánico tostado cada semana.",
      },
    },
    targetLangLabel: "Idioma de salida",
    toneLabel: "Tono y estilo",
    tones: {
      formal: "Formal",
      friendly: "Cercano",
      persuasive: "Persuasivo",
      concise: "Conciso",
    },
    sampleBtn: "Ejemplo",
    generateBtn: "Generar",
    generatingBtn: "Generando...",
    typingLabel: "AI Chat está escribiendo...",
    outputTitle: "Resultado",
    copyBtn: "Copiar resultado",
    copiedBtn: "¡Copiado!",
    listenBtn: "Escuchar",
    stopBtn: "Parar",
    clearBtn: "Limpiar",
    emptyResult: "Elige un modo, escribe tu texto y pulsa Generar.",
  },
  animals: {
    ...EN.animals,
    lockedBadge: "Zona Infantil",
    priceTag: "$7 Pago único",
    title: "Arte y Animales",
    unlockBtn: "Desbloquear por $7",
    subtitle: "Animales parlantes y pizarra para dibujar",
    animalsTabLabel: "Animales",
    canvasTabLabel: "Dibujo táctil",
    tapToHear: "¡Toca un animal para escuchar su nombre y un dato curioso!",
    funFactLabel: "Dato curioso",
    pronounceBtn: "Escuchar",
    brushColorLabel: "Colores",
    brushSizeLabel: "Grosor",
    eraserBtn: "Borrador",
    undoBtn: "Deshacer",
    clearCanvasBtn: "Limpiar",
    saveDrawingBtn: "Guardar",
    canvasHint: "¡Dibuja libremente con el dedo o el ratón!",
  },
  vault: {
    ...EN.vault,
    lockedBadge: "Caja Fuerte Privada",
    priceTag: "$15 Pago único",
    title: "Bóveda Secreta",
    unlockBtn: "Desbloquear por $15",
    subtitle: "Notas privadas, direcciones y diario con PIN",
    createPinTitle: "Crea tu PIN de 4 dígitos",
    confirmPinTitle: "Confirma tu PIN",
    enterPinTitle: "Ingresa tu PIN",
    lockNowBtn: "Bloquear",
    changePinBtn: "Cambiar PIN",
    resetVaultBtn: "Reiniciar",
    categoryAll: "Todos",
    categories: {
      note: "Notas privadas",
      address: "Direcciones clave",
      diary: "Diario personal",
    },
    searchPlaceholder: "Buscar notas o direcciones...",
    addEntryTitle: "Nuevo elemento",
    editEntryTitle: "Editar",
    titleLabel: "Título",
    contentLabel: "Detalles / Dirección / Nota",
    saveBtn: "Guardar",
    cancelEditBtn: "Cancelar",
    copyBtn: "Copiar",
    copiedBtn: "¡Copiado!",
    deleteBtn: "Eliminar",
  },
};

const DE: AppTranslations = {
  ...EN,
  langCode: "de-DE",
  tabs: {
    chat: "Chat",
    cv: "CV",
    writer: "Autor",
    animals: "Kunst",
    vault: "Tresor",
  },
  topBar: {
    languageLabel: "Sprache",
    smartLensLabel: "Foto-Scanner",
    chatColorsLabel: "Chat-Farben",
    fullScreenThemeTitle: "Vollbild-Design",
  },
  chat: {
    ...EN.chat,
    title: "Chat-Freund",
    autoDetectReady: "Auto-Erkennung bereit",
    voiceReady: "Stimme bereit",
    tapToTalk: "Sprechen",
    stopMic: "Mikro aus",
    companionHeader: "AI Chat Begleiter",
    subtitleHeader: "Text & Sprache weltweit",
    replying: "AI Chat schreibt...",
  },
};

const JA: AppTranslations = {
  ...EN,
  langCode: "ja-JP",
  tabs: {
    chat: "チャット友",
    cv: "履歴書作成",
    writer: "AIライター",
    animals: "動物とお絵かき",
    vault: "秘密の金庫",
  },
  topBar: {
    languageLabel: "言語",
    smartLensLabel: "撮って理解",
    chatColorsLabel: "チャットカラー",
    fullScreenThemeTitle: "全画面テーマ",
  },
  chat: {
    ...EN.chat,
    title: "チャット友",
    autoDetectReady: "言語自動認識",
    voiceReady: "音声準備完了",
    tapToTalk: "話す",
    stopMic: "停止",
    companionHeader: "AI Chat パートナー",
    subtitleHeader: "多言語テキスト＆音声",
    replying: "AI Chatが入力中...",
  },
};

const IT: AppTranslations = {
  ...EN,
  langCode: "it-IT",
  tabs: {
    chat: "Amico Chat",
    cv: "Creatore CV",
    writer: "Scrittore IA",
    animals: "Arte & Animali",
    vault: "Cassaforte",
  },
  topBar: {
    languageLabel: "Lingua",
    smartLensLabel: "Scatta e Capisci",
    chatColorsLabel: "Colori della chat",
    fullScreenThemeTitle: "Tema a schermo intero",
  },
  chat: {
    ...EN.chat,
    title: "Amico Chat",
    autoDetectReady: "Rilevamento automatico",
    voiceReady: "Voce pronta",
    tapToTalk: "Parla",
    stopMic: "Ferma",
    companionHeader: "Compagno AI Chat",
    subtitleHeader: "Testo e Voce Multilingue",
    replying: "AI Chat sta scrivendo...",
  },
};

const PT: AppTranslations = {
  ...EN,
  langCode: "pt-PT",
  tabs: {
    chat: "Amigo Chat",
    cv: "Criador CV",
    writer: "Escritor IA",
    animals: "Arte e Animais",
    vault: "Cofre Secreto",
  },
  topBar: {
    languageLabel: "Idioma",
    smartLensLabel: "Foto e Entenda",
    chatColorsLabel: "Cores do chat",
    fullScreenThemeTitle: "Tema de tela inteira",
  },
  chat: {
    ...EN.chat,
    title: "Amigo Chat",
    autoDetectReady: "Detecção automática",
    voiceReady: "Voz pronta",
    tapToTalk: "Falar",
    stopMic: "Parar",
    companionHeader: "Companheiro AI Chat",
    subtitleHeader: "Texto e Voz Multilíngue",
    replying: "AI Chat está digitando...",
  },
};

const RU: AppTranslations = {
  ...EN,
  langCode: "ru-RU",
  tabs: {
    chat: "Чат-друг",
    cv: "Резюме",
    writer: "ИИ-автор",
    animals: "Арт и звери",
    vault: "Сейф",
  },
  topBar: {
    languageLabel: "Язык",
    smartLensLabel: "Умная камера",
    chatColorsLabel: "Цвета чата",
    fullScreenThemeTitle: "Тема во весь экран",
  },
  chat: {
    ...EN.chat,
    title: "Чат-друг",
    autoDetectReady: "Автоопределение языка",
    voiceReady: "Голос готов",
    tapToTalk: "Говорить",
    stopMic: "Стоп",
    companionHeader: "Помощник AI Chat",
    subtitleHeader: "Текст и голос на любом языке",
    replying: "AI Chat печатает...",
  },
};

const ZH: AppTranslations = {
  ...EN,
  langCode: "zh-CN",
  tabs: {
    chat: "聊天伙伴",
    cv: "简历生成",
    writer: "AI 写作",
    animals: "绘画与动物",
    vault: "私密保险箱",
  },
  topBar: {
    languageLabel: "语言",
    smartLensLabel: "拍照即懂",
    chatColorsLabel: "聊天颜色",
    fullScreenThemeTitle: "全屏主题",
  },
  chat: {
    ...EN.chat,
    title: "聊天伙伴",
    autoDetectReady: "自动检测语言",
    voiceReady: "语音就绪",
    tapToTalk: "点击说话",
    stopMic: "停止",
    companionHeader: "AI Chat 智能伙伴",
    subtitleHeader: "支持全球语言文字与语音",
    replying: "AI Chat 正在输入...",
  },
};

const KO: AppTranslations = {
  ...EN,
  langCode: "ko-KR",
  tabs: {
    chat: "채팅 친구",
    cv: "이력서",
    writer: "AI 작가",
    animals: "그림과 동물",
    vault: "비밀 금고",
  },
  topBar: {
    languageLabel: "언어",
    smartLensLabel: "스마트 렌즈",
    chatColorsLabel: "채팅 색상",
    fullScreenThemeTitle: "전체 화면 테마",
  },
  chat: {
    ...EN.chat,
    title: "채팅 친구",
    autoDetectReady: "자동 언어 감지",
    voiceReady: "음성 준비됨",
    tapToTalk: "말하기",
    stopMic: "중지",
    companionHeader: "AI Chat 컴패니언",
    subtitleHeader: "전 세계 언어 지원",
    replying: "AI Chat 입력 중...",
  },
};

const TR: AppTranslations = {
  ...EN,
  langCode: "tr-TR",
  tabs: {
    chat: "Sohbet",
    cv: "CV",
    writer: "Yazı",
    animals: "Sanat",
    vault: "Kasa",
  },
  topBar: {
    languageLabel: "Dil",
    smartLensLabel: "Çek ve Anla",
    chatColorsLabel: "Sohbet Renkleri",
    fullScreenThemeTitle: "Tam Ekran Tema",
  },
  chat: {
    ...EN.chat,
    title: "Sohbet Dostu",
    autoDetectReady: "Otomatik Dil Algılama",
    voiceReady: "Ses Hazır",
    tapToTalk: "Konuş",
    stopMic: "Durdur",
    companionHeader: "AI Chat Asistan",
    subtitleHeader: "Tüm Dünya Dilleri Desteği",
    replying: "AI Chat yazıyor...",
  },
};

const HI: AppTranslations = {
  ...EN,
  langCode: "hi-IN",
  tabs: {
    chat: "चैट मित्र",
    cv: "सीवी निर्माता",
    writer: "AI लेखक",
    animals: "कला और पशु",
    vault: "गुप्त तिजोरी",
  },
  topBar: {
    languageLabel: "भाषा",
    smartLensLabel: "स्मार्ट लेंस",
    chatColorsLabel: "चैट रंग",
    fullScreenThemeTitle: "पूर्ण-स्क्रीन थीम",
  },
  chat: {
    ...EN.chat,
    title: "चैट मित्र",
    autoDetectReady: "स्वतः भाषा पहचान",
    voiceReady: "आवाज़ तैयार",
    tapToTalk: "बोलें",
    stopMic: "रोकें",
    companionHeader: "AI Chat साथी",
    subtitleHeader: "सभी विश्व भाषाएं समर्थित",
    replying: "AI Chat लिख रहा है...",
  },
};

const UR: AppTranslations = {
  ...AR,
  isRtl: true,
  langCode: "ur-PK",
  tabs: {
    chat: "چیٹ دوست",
    cv: "سی وی ساز",
    writer: "AI مصنف",
    animals: "ڈرائنگ اور جانور",
    vault: "خفیہ والٹ",
  },
  topBar: {
    languageLabel: "زبان",
    smartLensLabel: "تصویر اور سمجھ",
    chatColorsLabel: "چیٹ کے رنگ",
    fullScreenThemeTitle: "فل سکرین تھیم",
  },
  chat: {
    ...AR.chat,
    title: "چیٹ دوست",
    autoDetectReady: "خودکار زبان کی شناخت",
    voiceReady: "آواز تیار ہے",
    tapToTalk: "بولنے کے لیے دبائیں",
    stopMic: "مائیک روکیں",
    companionHeader: "AI Chat ساتھی",
    subtitleHeader: "دنیا کی تمام زبانیں",
    replying: "AI Chat لکھ رہا ہے...",
  },
};

const FA: AppTranslations = {
  ...AR,
  isRtl: true,
  langCode: "fa-IR",
  tabs: {
    chat: "دوست گفتگو",
    cv: "رزومه‌ساز",
    writer: "نویسنده هوشمند",
    animals: "نقاشی و حیوانات",
    vault: "گاو‌صندوق مخفی",
  },
  topBar: {
    languageLabel: "زبان",
    smartLensLabel: "عکس بگیر و بفهم",
    chatColorsLabel: "رنگ‌های چت",
    fullScreenThemeTitle: "تم تمام صفحه",
  },
  chat: {
    ...AR.chat,
    title: "دوست گفتگو",
    autoDetectReady: "تشخیص خودکار زبان",
    voiceReady: "صدا آماده است",
    tapToTalk: "برای صحبت ضربه بزنید",
    stopMic: "توقف میکروفون",
    companionHeader: "AI Chat",
    subtitleHeader: "پشتیبانی از تمام زبان‌های دنیا",
    replying: "AI Chat در حال نوشتن است...",
  },
};

const ID_LANG: AppTranslations = {
  ...EN,
  langCode: "id-ID",
  tabs: {
    chat: "Teman Chat",
    cv: "Pembuat CV",
    writer: "Penulis AI",
    animals: "Seni & Hewan",
    vault: "Brankas Rahasia",
  },
  topBar: {
    languageLabel: "Bahasa",
    smartLensLabel: "Foto & Pahami",
    chatColorsLabel: "Warna Chat",
    fullScreenThemeTitle: "Tema Layar Penuh",
  },
};

export function getTranslations(selectedLanguage: string): AppTranslations {
  const normalized = (selectedLanguage || "").trim();
  const shortFromAuto =
    !normalized || normalized.toLowerCase() === "auto"
      ? (typeof navigator !== "undefined" ? navigator.language || "en" : "en")
          .slice(0, 2)
          .toLowerCase()
      : "";
  const opt = findLanguageOption(normalized || "auto");
  const iso2 = (
    shortFromAuto ||
    (opt.id !== "auto" ? opt.bcp47 : normalized) ||
    "en"
  )
    .slice(0, 2)
    .toLowerCase();

  let base: AppTranslations;
  switch (normalized) {
    case "Arabic":
      base = AR;
      break;
    case "French":
      base = FR;
      break;
    case "Spanish":
      base = ES;
      break;
    case "German":
      base = DE;
      break;
    case "Japanese":
      base = JA;
      break;
    case "Italian":
      base = IT;
      break;
    case "Portuguese":
      base = PT;
      break;
    case "Russian":
      base = RU;
      break;
    case "Chinese":
    case "ChineseTraditional":
      base = ZH;
      break;
    case "Korean":
      base = KO;
      break;
    case "Turkish":
      base = TR;
      break;
    case "Hindi":
      base = HI;
      break;
    case "Urdu":
      base = UR;
      break;
    case "Persian":
      base = FA;
      break;
    case "Indonesian":
      base = ID_LANG;
      break;
    default: {
      const byIso2: Record<string, AppTranslations> = {
        ar: AR,
        fr: FR,
        es: ES,
        de: DE,
        ja: JA,
        it: IT,
        pt: PT,
        ru: RU,
        zh: ZH,
        ko: KO,
        tr: TR,
        hi: HI,
        ur: UR,
        fa: FA,
        id: ID_LANG,
        en: EN,
      };
      base = byIso2[iso2] || EN;
      break;
    }
  }

  const resolvedRtl =
    normalized === "auto"
      ? base.isRtl
      : Boolean(opt.isRtl || isRtlLanguage(normalized) || ["ar", "ur", "fa", "he", "ps", "ku"].includes(iso2));

  return {
    ...base,
    isRtl: resolvedRtl,
    langCode: normalized === "auto" ? base.langCode : opt.bcp47 || normalized,
  };
}

