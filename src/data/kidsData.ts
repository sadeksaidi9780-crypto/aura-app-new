import { KidsLangId } from "../types";

export interface AnimalCardItem {
  id: string;
  emoji: string;
  colorClass: string;
  names: Record<KidsLangId, string>;
  facts: Record<KidsLangId, string>;
}

export const ANIMAL_CARDS: AnimalCardItem[] = [
  {
    id: "lion",
    emoji: "🦁",
    colorClass: "from-amber-500/25 to-orange-500/15 border-amber-400/40",
    names: { English: "Lion", Arabic: "الأسد", French: "Lion", Spanish: "León", German: "Löwe" },
    facts: {
      English: "A lion's roar can be heard up to 8 kilometers away!",
      Arabic: "يمكن سماع زئير الأسد من مسافة تصل إلى 8 كيلومترات!",
      French: "Le rugissement du lion s'entend jusqu'à 8 kilomètres !",
      Spanish: "¡El rugido de un león puede escucharse a 8 kilómetros!",
      German: "Das Brüllen eines Löwen kann bis zu 8 Kilometer weit gehört werden!",
    },
  },
  {
    id: "elephant",
    emoji: "🐘",
    colorClass: "from-sky-500/25 to-blue-500/15 border-sky-400/40",
    names: { English: "Elephant", Arabic: "الفيل", French: "Éléphant", Spanish: "Elefante", German: "Elefant" },
    facts: {
      English: "Elephants use their trunks like gentle hands to hug and paint!",
      Arabic: "يستخدم الفيل خرطومه الطويل للشرب واللعب والتحية بلطف!",
      French: "L'éléphant utilise sa trompe pour boire et saluer ses amis !",
      Spanish: "¡Los elefantes usan su trompa para beber agua y saludar!",
      German: "Elefanten benutzen ihren Rüssel wie sanfte Hände zum Umarmen!",
    },
  },
  {
    id: "dolphin",
    emoji: "🐬",
    colorClass: "from-cyan-500/25 to-teal-500/15 border-cyan-400/40",
    names: { English: "Dolphin", Arabic: "الدلفين", French: "Dauphin", Spanish: "Delfín", German: "Delfin" },
    facts: {
      English: "Dolphins give each other special whistles like names!",
      Arabic: "تستخدم الدلافين صفارات مميزة لتنادي بعضها مثل الأسماء!",
      French: "Les dauphins s'appellent entre eux par des sifflements uniques !",
      Spanish: "¡Los delfines tienen silbidos especiales como nombres propios!",
      German: "Delfine geben sich gegenseitig einzigartige Pfeiftöne als Namen!",
    },
  },
  {
    id: "butterfly",
    emoji: "🦋",
    colorClass: "from-violet-500/25 to-fuchsia-500/15 border-violet-400/40",
    names: { English: "Butterfly", Arabic: "الفراشة", French: "Papillon", Spanish: "Mariposa", German: "Schmetterling" },
    facts: {
      English: "Butterflies taste sweet flowers using tiny sensors on their feet!",
      Arabic: "تتذوق الفراشة رحيق الأزهار اللذيذ بواسطة أقدامها الصغيرة!",
      French: "Les papillons goûtent les fleurs grâce à leurs pattes !",
      Spanish: "¡Las mariposas saborean las flores con sus patitas!",
      German: "Schmetterlinge schmecken süße Blumen mit ihren Füßchen!",
    },
  },
  {
    id: "panda",
    emoji: "🐼",
    colorClass: "from-emerald-500/25 to-green-500/15 border-emerald-400/40",
    names: { English: "Panda", Arabic: "الباندا", French: "Panda", Spanish: "Panda", German: "Panda" },
    facts: {
      English: "Giant pandas spend up to 12 hours a day munching fresh bamboo!",
      Arabic: "تقضي الباندا العملاقة حتى 12 ساعة يومياً في أكل الخيزران اللذيذ!",
      French: "Le panda géant passe jusqu'à 12 heures par jour à manger du bambou !",
      Spanish: "¡Los pandas pasan hasta 12 horas al día comiendo bambú!",
      German: "Riesenpandas knabbern bis zu 12 Stunden am Tag frischen Bambus!",
    },
  },
  {
    id: "owl",
    emoji: "🦉",
    colorClass: "from-indigo-500/25 to-purple-500/15 border-indigo-400/40",
    names: { English: "Owl", Arabic: "البومة", French: "Hibou", Spanish: "Búho", German: "Eule" },
    facts: {
      English: "Owls can fly almost completely silently through the night sky!",
      Arabic: "تستطيع البومة الطيران في السماء ليلاً بصمت تام تقريباً!",
      French: "Le hibou vole la nuit dans un silence presque total !",
      Spanish: "¡Los búhos vuelan en la noche casi sin hacer runtime!",
      German: "Eulen fliegen fast lautlos durch den geheimnisvollen Nachthimmel!",
    },
  },
  {
    id: "giraffe",
    emoji: "🦒",
    colorClass: "from-yellow-500/25 to-amber-500/15 border-yellow-400/40",
    names: { English: "Giraffe", Arabic: "الزرافة", French: "Girafe", Spanish: "Jirafa", German: "Giraffe" },
    facts: {
      English: "Every giraffe has a one-of-a-kind spot pattern, just like fingerprints!",
      Arabic: "لكل زرافة نقش بقع فريد خاص بها تماماً مثل بصمة الإصبع!",
      French: "Chaque girafe possède un motif de taches unique au monde !",
      Spanish: "¡Cada jirafa tiene manchas únicas como huellas dactilares!",
      German: "Jede Giraffe hat ein einzigartiges Fleckenmuster wie ein Fingerabdruck!",
    },
  },
  {
    id: "penguin",
    emoji: "🐧",
    colorClass: "from-blue-500/25 to-sky-500/15 border-blue-400/40",
    names: { English: "Penguin", Arabic: "البطريق", French: "Pingouin", Spanish: "Pingüino", German: "Pinguin" },
    facts: {
      English: "Penguins love sliding on their bellies across snowy ice hills!",
      Arabic: "يحب البطريق التزلج على بطنه فوق التلال الجليدية البيضاء!",
      French: "Les pingouins adorent glisser sur le ventre sur la glace !",
      Spanish: "¡A los pingüinos les encanta deslizarse sobre la nieve!",
      German: "Pinguine lieben es, auf ihren Bäuchen über Schneeberge zu rodeln!",
    },
  },
  {
    id: "fox",
    emoji: "🦊",
    colorClass: "from-rose-500/25 to-orange-500/15 border-rose-400/40",
    names: { English: "Fox", Arabic: "الثعلب", French: "Renard", Spanish: "Zorro", German: "Fuchs" },
    facts: {
      English: "Foxes use their fluffy tails as warm blankets while sleeping!",
      Arabic: "يستخدم الثعلب ذيله الكثيف الدافئ كغطاء مريح أثناء النوم!",
      French: "Le renard utilise sa queue touffue comme couverture pour dormir !",
      Spanish: "¡Los zorros usan su cola esponjosa como manta para dormir!",
      German: "Füchse wärmen sich beim Schlafen mit ihrem kuscheligen Schwanz!",
    },
  },
  {
    id: "rabbit",
    emoji: "🐰",
    colorClass: "from-pink-500/25 to-rose-500/15 border-pink-400/40",
    names: { English: "Rabbit", Arabic: "الأرنب", French: "Lapin", Spanish: "Conejo", German: "Hase" },
    facts: {
      English: "Happy rabbits do joyful mid-air twists called binkies!",
      Arabic: "عندما يفرح الأرنب يقفز في الهواء قفزات مرحة ومضحكة!",
      French: "Quand le lapin est heureux, il fait des petits bonds joyeux !",
      Spanish: "¡Cuando un conejo está feliz da saltitos alegres en el aire!",
      German: "Glückliche Häschen machen lustige Luftsprünge vor Freude!",
    },
  },
  {
    id: "turtle",
    emoji: "🐢",
    colorClass: "from-teal-500/25 to-emerald-500/15 border-teal-400/40",
    names: { English: "Turtle", Arabic: "السلحفاة", French: "Tortue", Spanish: "Tortuga", German: "Schildkröte" },
    facts: {
      English: "Sea turtles can travel thousands of miles and still find home!",
      Arabic: "تسبح السلحفاة البحرية آلاف الكيلومترات وتعود بسلام لبيتها!",
      French: "Les tortues marines parcourent des milliers de kilomètres !",
      Spanish: "¡Las tortugas marinas viajan miles de kilómetros en el océano!",
      German: "Meeresschildkröten reisen tausende Kilometer und finden immer heim!",
    },
  },
  {
    id: "cat",
    emoji: "🐱",
    colorClass: "from-purple-500/25 to-sky-500/15 border-purple-400/40",
    names: { English: "Cat", Arabic: "القطة", French: "Chat", Spanish: "Gato", German: "Katze" },
    facts: {
      English: "Cats purr softly to say they feel cozy, safe, and happy!",
      Arabic: "تصدر القطة صوت خرخرة ناعماً عندما تشعر بالسعادة والأمان!",
      French: "Les chats ronronnent doucement quand ils se sentent heureux !",
      Spanish: "¡Los gatos ronronean suavemente cuando están felices y cómodos!",
      German: "Katzen schnurren sanft, wenn sie sich wohl und geliebt fühlen!",
    },
  },
];
