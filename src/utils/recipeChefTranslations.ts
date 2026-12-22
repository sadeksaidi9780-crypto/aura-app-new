import { findLanguageOption } from "../data/worldLanguages";

export interface RecipeChefTranslation {
  tabLabel: string;
  title: string;
  description: string;
  photoTitle: string;
  photoHint: string;
  photoCameraBtn: string;
  photoGalleryBtn: string;
  photoRemoveBtn: string;
  photoReadyBadge: string;
  photoInvalidError: string;
  photoOrDivider: string;
  dishLabel: string;
  dishPlaceholder: string;
  quickDishesLabel: string;
  quickDishes: string[];
  servingsLabel: string;
  personsUnit: string;
  generateBtn: string;
  generatingBtn: string;
  photoGeneratingBtn: string;
  savedBookBtn: string;
  savedBookTitle: string;
  savedBookEmpty: string;
  openSavedBtn: string;
  deleteSavedBtn: string;
  saveRecipeBtn: string;
  savedRecipeBtn: string;
  identifiedBadge: string;
  ingredientsTitle: string;
  ingredientsReady: string;
  stepsTitle: string;
  stepByStepModeBtn: string;
  fullViewModeBtn: string;
  prevStepBtn: string;
  nextStepBtn: string;
  stepCounterLabel: string;
  doneCookingBadge: string;
  chefTipTitle: string;
  prepTimeLabel: string;
  cookTimeLabel: string;
  emptyError: string;
  generateError: string;
}

const CHEF_COPY: Record<string, RecipeChefTranslation> = {
  ar: {
    tabLabel: "الشيف",
    title: "👨‍🍳 شيف الوصفات العالمي",
    description:
      "موسوعة طبخ عالمية شاملة لجميع الأطباق والحلويات بالكتابة أو بصورة الطبق",
    photoTitle: "📸 شفت أكلة في تيك توك أو يوتيوب؟ ارفع صورتها هنا",
    photoHint:
      "ارفع لقطة شاشة أو صوّر أي طبق أو حلوى ليتعرف الشيف على اسمها ويخرج لك مقاديرها الأصلية وطريقة تحضيرها",
    photoCameraBtn: "التقط بالكاميرا",
    photoGalleryBtn: "اختر من المعرض",
    photoRemoveBtn: "حذف الصورة",
    photoReadyBadge: "تم إرفاق الصورة — اضغط لعرض اسم الأكلة ووصفتها الأصلية",
    photoInvalidError: "يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).",
    photoOrDivider: "أو اكتب اسم الأكلة أو الحلوى",
    dishLabel: "اسم الأكلة أو الحلوى",
    dishPlaceholder:
      "مثلاً: كسكس جزائري، محاجب، كبسة، كنافة نابلسية، بيتزا نابولي، تيراميسو...",
    quickDishesLabel: "أطباق وحلويات مقترحة:",
    quickDishes: [
      "شخشوخة جزائرية",
      "كبسة دجاج",
      "بقلاوة تركية",
      "تيراميسو إيطالي",
      "كريب فرنسي",
      "رامن ياباني",
    ],
    servingsLabel: "عدد الأشخاص",
    personsUnit: "أشخاص",
    generateBtn: "👨‍🍳 أعطني الوصفة الآن",
    generatingBtn: "جاري تحضير الوصفة الأصلية...",
    photoGeneratingBtn: "جاري التعرف على الطبق من الصورة واستخراج الوصفة...",
    savedBookBtn: "وصفاتي المحفوظة",
    savedBookTitle: "دفتر وصفاتي المحفوظة",
    savedBookEmpty: "لا توجد وصفات محفوظة بعد. اضغط على «حفظ الوصفة» لإضافة أي وصفة هنا.",
    openSavedBtn: "فتح الوصفة",
    deleteSavedBtn: "حذف",
    saveRecipeBtn: "❤️ حفظ الوصفة",
    savedRecipeBtn: "تم الحفظ في دفتري",
    identifiedBadge: "تم التعرف عليها من الصورة",
    ingredientsTitle: "المكونات والمقادير المنزلية",
    ingredientsReady: "جاهز",
    stepsTitle: "طريقة التحضير خطوة بخطوة",
    stepByStepModeBtn: "👣 الطبخ خطوة بخطوة",
    fullViewModeBtn: "عرض الوصفة كاملة",
    prevStepBtn: "السابق",
    nextStepBtn: "التالي",
    stepCounterLabel: "الخطوة",
    doneCookingBadge: "أتممت جميع الخطوات — بالصحة والعافية!",
    chefTipTitle: "سر الشيف لنجاح الوصفة",
    prepTimeLabel: "التحضير",
    cookTimeLabel: "الطبخ",
    emptyError: "يرجى رفع صورة طبق أو كتابة اسم الأكلة أولاً.",
    generateError: "تعذّر جلب الوصفة حالياً، يرجى المحاولة مرة أخرى.",
  },
  en: {
    tabLabel: "Chef",
    title: "👨‍🍳 Global Recipe Chef",
    description:
      "A global cooking & pastry encyclopedia supporting both dish names and photos",
    photoTitle: "📸 Saw a dish on TikTok/YouTube? Upload photo",
    photoHint:
      "Upload a screenshot or snap any meal or dessert and Chef will identify it and give you the authentic recipe",
    photoCameraBtn: "Take Photo",
    photoGalleryBtn: "Choose from Gallery",
    photoRemoveBtn: "Remove Photo",
    photoReadyBadge: "Photo attached — tap below to identify and get the recipe",
    photoInvalidError: "Please choose a valid image file (JPG, PNG, or WebP).",
    photoOrDivider: "Or type the dish or dessert name",
    dishLabel: "Dish or Dessert Name",
    dishPlaceholder:
      "e.g., Algerian Couscous, Kabsa, Kunafa, Neapolitan Pizza, Tiramisu...",
    quickDishesLabel: "Popular suggestions:",
    quickDishes: [
      "Algerian Couscous",
      "Chicken Kabsa",
      "Turkish Baklava",
      "Italian Tiramisu",
      "French Crêpes",
      "Japanese Ramen",
    ],
    servingsLabel: "Servings",
    personsUnit: "people",
    generateBtn: "👨‍🍳 Get Recipe Now",
    generatingBtn: "Preparing authentic recipe...",
    photoGeneratingBtn: "Identifying dish from photo and extracting recipe...",
    savedBookBtn: "Saved Recipes",
    savedBookTitle: "My Saved Recipe Book",
    savedBookEmpty: "No saved recipes yet. Tap Save Recipe to keep your favorites here.",
    openSavedBtn: "Open Recipe",
    deleteSavedBtn: "Delete",
    saveRecipeBtn: "❤️ Save Recipe",
    savedRecipeBtn: "Saved in My Book",
    identifiedBadge: "Identified from Photo",
    ingredientsTitle: "Ingredients & Home Measurements",
    ingredientsReady: "ready",
    stepsTitle: "Step-by-Step Instructions",
    stepByStepModeBtn: "👣 Cook Step-by-Step",
    fullViewModeBtn: "Full Recipe View",
    prevStepBtn: "Previous",
    nextStepBtn: "Next",
    stepCounterLabel: "Step",
    doneCookingBadge: "All steps complete — enjoy your meal!",
    chefTipTitle: "Chef's Secret Tip",
    prepTimeLabel: "Prep",
    cookTimeLabel: "Cook",
    emptyError: "Please upload a dish photo or enter a recipe name first.",
    generateError: "Unable to get the recipe right now. Please try again.",
  },
  fr: {
    tabLabel: "Chef",
    title: "👨‍🍳 Chef Recettes Mondial",
    description:
      "Encyclopédie culinaire mondiale de plats et pâtisseries par texte ou par photo",
    photoTitle: "📸 Vu un plat sur TikTok/YouTube ? Envoyez la photo",
    photoHint:
      "Importez une capture d'écran ou prenez un plat en photo pour obtenir son nom et sa recette authentique",
    photoCameraBtn: "Prendre une photo",
    photoGalleryBtn: "Choisir dans la galerie",
    photoRemoveBtn: "Supprimer la photo",
    photoReadyBadge: "Photo jointe — appuyez ci-dessous pour découvrir la recette",
    photoInvalidError: "Veuillez choisir une image valide (JPG, PNG ou WebP).",
    photoOrDivider: "Ou tapez le nom du plat ou dessert",
    dishLabel: "Nom du plat ou dessert",
    dishPlaceholder:
      "ex : Couscous algérien, Kabsa, Kunafa, Pizza napolitaine, Tiramisu...",
    quickDishesLabel: "Suggestions populaires :",
    quickDishes: [
      "Couscous algérien",
      "Kabsa au poulet",
      "Baklava turc",
      "Tiramisu italien",
      "Crêpes françaises",
      "Ramen japonais",
    ],
    servingsLabel: "Nombre de personnes",
    personsUnit: "pers.",
    generateBtn: "👨‍🍳 Obtenir la recette",
    generatingBtn: "Préparation de la recette originale...",
    photoGeneratingBtn: "Identification du plat sur la photo...",
    savedBookBtn: "Mes recettes",
    savedBookTitle: "Mon carnet de recettes",
    savedBookEmpty:
      "Aucune recette enregistrée. Appuyez sur Sauvegarder pour garder vos favorites.",
    openSavedBtn: "Ouvrir",
    deleteSavedBtn: "Supprimer",
    saveRecipeBtn: "❤️ Sauvegarder",
    savedRecipeBtn: "Enregistrée",
    identifiedBadge: "Identifié par photo",
    ingredientsTitle: "Ingrédients & Mesures maison",
    ingredientsReady: "prêts",
    stepsTitle: "Préparation étape par étape",
    stepByStepModeBtn: "👣 Cuisiner étape par étape",
    fullViewModeBtn: "Vue complète",
    prevStepBtn: "Précédent",
    nextStepBtn: "Suivant",
    stepCounterLabel: "Étape",
    doneCookingBadge: "Toutes les étapes sont terminées — bon appétit !",
    chefTipTitle: "Le secret du Chef",
    prepTimeLabel: "Prép.",
    cookTimeLabel: "Cuisson",
    emptyError: "Veuillez importer une photo ou saisir un nom de plat.",
    generateError:
      "Impossible de récupérer la recette pour le moment. Réessayez.",
  },
  es: {
    tabLabel: "Chef",
    title: "👨‍🍳 Chef de Recetas Global",
    description:
      "Enciclopedia mundial de cocina y repostería por nombre o por foto",
    photoTitle: "📸 ¿Viste un plato en TikTok/YouTube? Sube la foto",
    photoHint:
      "Sube una captura o foto de cualquier plato o postre para identificarlo y obtener su receta original",
    photoCameraBtn: "Tomar foto",
    photoGalleryBtn: "Elegir de galería",
    photoRemoveBtn: "Eliminar foto",
    photoReadyBadge: "Foto adjunta — pulsa abajo para ver la receta",
    photoInvalidError: "Elige una imagen válida (JPG, PNG o WebP).",
    photoOrDivider: "O escribe el nombre del plato o postre",
    dishLabel: "Nombre del plato o postre",
    dishPlaceholder: "ej.: Cuscús argelino, Kabsa, Pizza napolitana, Tiramisú...",
    quickDishesLabel: "Sugerencias populares:",
    quickDishes: [
      "Cuscús argelino",
      "Kabsa de pollo",
      "Baklava turco",
      "Tiramisú italiano",
      "Crepas francesas",
      "Ramen japonés",
    ],
    servingsLabel: "Porciones",
    personsUnit: "personas",
    generateBtn: "👨‍🍳 Ver receta ahora",
    generatingBtn: "Preparando la receta auténtica...",
    photoGeneratingBtn: "Identificando el plato desde la foto...",
    savedBookBtn: "Recetas guardadas",
    savedBookTitle: "Mi cuaderno de recetas",
    savedBookEmpty: "Aún no hay recetas guardadas.",
    openSavedBtn: "Abrir",
    deleteSavedBtn: "Eliminar",
    saveRecipeBtn: "❤️ Guardar receta",
    savedRecipeBtn: "Guardada",
    identifiedBadge: "Identificado por foto",
    ingredientsTitle: "Ingredientes y medidas caseras",
    ingredientsReady: "listos",
    stepsTitle: "Preparación paso a paso",
    stepByStepModeBtn: "👣 Cocinar paso a paso",
    fullViewModeBtn: "Vista completa",
    prevStepBtn: "Anterior",
    nextStepBtn: "Siguiente",
    stepCounterLabel: "Paso",
    doneCookingBadge: "¡Listo — buen provecho!",
    chefTipTitle: "Secreto del Chef",
    prepTimeLabel: "Prep.",
    cookTimeLabel: "Cocción",
    emptyError: "Sube una foto o escribe el nombre de un plato primero.",
    generateError: "No se pudo obtener la receta. Inténtalo de nuevo.",
  },
  de: {
    tabLabel: "Chef",
    title: "👨‍🍳 Welt-Rezept-Chef",
    description:
      "Globale Koch- und Backenzyklopädie per Texteingabe oder Gerichtfoto",
    photoTitle: "📸 Gericht auf TikTok/YouTube gesehen? Foto hochladen",
    photoHint:
      "Lade einen Screenshot oder ein Foto hoch, um das Gericht zu erkennen und das Originalrezept zu erhalten",
    photoCameraBtn: "Foto aufnehmen",
    photoGalleryBtn: "Aus Galerie wählen",
    photoRemoveBtn: "Foto entfernen",
    photoReadyBadge: "Foto angehängt — tippe unten für das Rezept",
    photoInvalidError: "Bitte wähle ein gültiges Bild (JPG, PNG oder WebP).",
    photoOrDivider: "Oder Namen des Gerichts eingeben",
    dishLabel: "Gericht oder Dessert",
    dishPlaceholder: "z. B. Couscous, Kabsa, Baklava, Pizza, Tiramisu...",
    quickDishesLabel: "Beliebte Ideen:",
    quickDishes: [
      "Couscous",
      "Kabsa",
      "Türkisches Baklava",
      "Italienisches Tiramisu",
      "Französische Crêpes",
      "Japanisches Ramen",
    ],
    servingsLabel: "Portionen",
    personsUnit: "Personen",
    generateBtn: "👨‍🍳 Rezept anzeigen",
    generatingBtn: "Originalrezept wird erstellt...",
    photoGeneratingBtn: "Gericht wird erkannt...",
    savedBookBtn: "Gespeichert",
    savedBookTitle: "Mein Rezeptbuch",
    savedBookEmpty: "Noch keine Rezepte gespeichert.",
    openSavedBtn: "Öffnen",
    deleteSavedBtn: "Löschen",
    saveRecipeBtn: "❤️ Rezept speichern",
    savedRecipeBtn: "Gespeichert",
    identifiedBadge: "Per Foto erkannt",
    ingredientsTitle: "Zutaten & Haushaltsmaße",
    ingredientsReady: "bereit",
    stepsTitle: "Schritt-für-Schritt-Anleitung",
    stepByStepModeBtn: "👣 Schritt-für-Schritt kochen",
    fullViewModeBtn: "Vollansicht",
    prevStepBtn: "Zurück",
    nextStepBtn: "Weiter",
    stepCounterLabel: "Schritt",
    doneCookingBadge: "Alle Schritte fertig — guten Appetit!",
    chefTipTitle: "Geheimtipp des Chefs",
    prepTimeLabel: "Vorb.",
    cookTimeLabel: "Kochzeit",
    emptyError: "Bitte lade ein Foto hoch oder gib ein Gericht ein.",
    generateError: "Rezept konnte nicht geladen werden. Bitte erneut versuchen.",
  },
  tr: {
    tabLabel: "Şef",
    title: "👨‍🍳 Dünya Tarifleri Şefi",
    description:
      "İsimle veya yemek fotoğrafıyla çalışan kapsamlı dünya yemek ve tatlı ansiklopedisi",
    photoTitle: "📸 TikTok/YouTube'da bir yemek mi gördünüz? Fotoğrafını yükleyin",
    photoHint:
      "Bir ekran görüntüsü veya yemek fotoğrafı yükleyin; Şef yemeğin adını tanıyıp orijinal tarifini hazırlasın",
    photoCameraBtn: "Fotoğraf Çek",
    photoGalleryBtn: "Galeriden Seç",
    photoRemoveBtn: "Fotoğrafı Kaldır",
    photoReadyBadge: "Fotoğraf eklendi — tarifi görmek için aşağıdaki düğmeye basın",
    photoInvalidError: "Lütfen geçerli bir görsel dosyası seçin (JPG, PNG veya WebP).",
    photoOrDivider: "Veya yemek ya da tatlı adını yazın",
    dishLabel: "Yemek veya Tatlı Adı",
    dishPlaceholder: "ör.: İskender, Baklava, Pizza Margherita, Tiramisu, Kuskus...",
    quickDishesLabel: "Popüler öneriler:",
    quickDishes: [
      "Cezayir Kuskusu",
      "Tavuklu Kabsa",
      "Türk Baklavası",
      "İtalyan Tiramisu",
      "Fransız Krep",
      "Japon Ramen",
    ],
    servingsLabel: "Kişi Sayısı",
    personsUnit: "kişi",
    generateBtn: "👨‍🍳 Tarifi Getir",
    generatingBtn: "Orijinal tarif hazırlanıyor...",
    photoGeneratingBtn: "Fotoğraftan yemek tanınıyor ve tarif çıkarılıyor...",
    savedBookBtn: "Kayıtlı Tarifler",
    savedBookTitle: "Kayıtlı Tarif Defterim",
    savedBookEmpty: "Henüz kayıtlı tarif yok. Favorilerinizi buraya eklemek için Tarifi Kaydet'e dokunun.",
    openSavedBtn: "Tarifi Aç",
    deleteSavedBtn: "Sil",
    saveRecipeBtn: "❤️ Tarifi Kaydet",
    savedRecipeBtn: "Deftere Kaydedildi",
    identifiedBadge: "Fotoğraftan Tanındı",
    ingredientsTitle: "Malzemeler ve Ev Ölçüleri",
    ingredientsReady: "hazır",
    stepsTitle: "Adım Adım Hazırlanışı",
    stepByStepModeBtn: "👣 Adım Adım Pişir",
    fullViewModeBtn: "Tüm Tarifi Gör",
    prevStepBtn: "Önceki",
    nextStepBtn: "Sonraki",
    stepCounterLabel: "Adım",
    doneCookingBadge: "Tüm adımlar tamamlandı — afiyet olsun!",
    chefTipTitle: "Şefin Sırrı",
    prepTimeLabel: "Hazırlık",
    cookTimeLabel: "Pişirme",
    emptyError: "Lütfen önce bir yemek fotoğrafı yükleyin veya tarif adı yazın.",
    generateError: "Tarif şu anda alınamadı. Lütfen tekrar deneyin.",
  },
};

export function resolveRecipeChefLangCode(selectedLanguage: string): string {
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

export function getRecipeChefCopy(selectedLanguage: string): RecipeChefTranslation {
  const code = resolveRecipeChefLangCode(selectedLanguage);
  return CHEF_COPY[code] || CHEF_COPY.en;
}
