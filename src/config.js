/**
 * The whole piece is tuned here.
 *
 * If you are giving this to someone, change the three lines in `ending`,
 * the date, `anniversary`, and `featuredPhrases` first. Everything else is
 * already balanced.
 */
export const config = {
  title: "Every Way I Love You",
  description:
    "A rose made from a hundred and sixty-three ways to say I love you. For Supriya, on our second anniversary.",

  gate: {
    line: "tap to begin",
    preparationLine: "opening",
    noteLabel: "sound on",
  },

  ending: {
    line1: "Happy 2nd anniversary, madam sahiba",
    line2:
      "Two years, and every ordinary day still softens at the edges when you are near.",
    date: "18 · 12 · 2024",
    replay: "replay",
  },

  /**
   * The live counter under the date. All calendar maths happens in IST
   * (UTC+05:30, no daylight saving).
   *
   * - Before 18 December: counts down to midnight at the start of the 18th.
   * - On 18 December (IST): shows `todayLabel` / `todayValue`.
   * - From 19 December (IST): counts down to next year's 18 December.
   */
  anniversary: {
    month: 12,
    day: 18,
    startYear: 2024,
    utcOffsetMinutes: 330,
    countdownLabel: "the day returns in",
    todayLabel: "today is the day",
    todayValue: "18 december",
  },

  timings: {
    duration: 70,
    driftStart: 0,
    gatherStart: 12,
    gatherEnd: 26,
    bloomStart: 32,
    bloomEnd: 43,
    whirlStart: 45.5,
    whirlEnd: 58,
    endStart: 58,
    line1At: 59.6,
    line2At: 61.2,
    dateAt: 62.8,
    countAt: 63.4,
    replayAt: 64.5,
    reducedEnd: 24,
  },

  counts: {
    desktop: 460,
    tablet: 360,
    mobile: 280,
    floor: 180,
    autoReduceStep: 40,
  },

  palette: {
    ground: "#0b0608",
    groundDeep: "#070304",
    ivory: "#f2e7dd",
    ivorySoft: "rgba(242, 231, 221, 0.66)",
    crimson: "#a52340",
    crimsonDeep: "#6d1027",
    rose: "#cf6579",
    blush: "#e9aeb5",
    gold: "#d6b27a",
  },

  rose: {
    centerY: 0.465,
    radiusFactor: 0.402,
    // The closed bud. Every layer folds onto its own wrap around the centre,
    // an upright egg given as [rx, ry] relative to the rose radius R. Only
    // `show` of a layer's words stay lit on the wrap; the rest fold out of
    // sight and come back as the rose opens, so the bud stays legible.
    // `budScale*` sizes the faint petal wash underneath the bud.
    budScaleMobile: 0.46,
    budScaleTablet: 0.5,
    budScaleDesktop: 0.56,
    budWordScale: 0.74,
    budWordScaleDesktop: 0.82,
    budCore: { rx: 0.07, ry: 0.115, show: 0.5, alpha: 0.95 },
    breath: 0.014,
    breathSpeed: 0.72,
    glow: 0.19,
    // `offset` lifts the rhodonea so each layer becomes a ring of petals.
    layers: [
      { k: 3, scale: 0.31, offset: 1.22, rotation: 0.34, color: "crimson", share: 0.08, bud: { rx: 0.15, ry: 0.27, show: 0.36, alpha: 0.95 } },
      { k: 2, scale: 0.445, offset: 1.28, rotation: 2.4, color: "crimson", share: 0.13, bud: { rx: 0.235, ry: 0.42, show: 0.3, alpha: 0.9 } },
      { k: 5 / 3, scale: 0.585, offset: 1.34, rotation: 4.8, color: "rose", share: 0.14, bud: { rx: 0.31, ry: 0.54, show: 0.3, alpha: 0.86 } },
      { k: 3, scale: 0.73, offset: 1.42, rotation: 0.95, color: "rose", share: 0.17, bud: { rx: 0.365, ry: 0.63, show: 0.26, alpha: 0.8 } },
      { k: 2, scale: 0.875, offset: 1.5, rotation: 3.35, color: "blush", share: 0.22, bud: { rx: 0.405, ry: 0.69, show: 0.22, alpha: 0.72 } },
      { k: 5 / 3, scale: 1, offset: 1.56, rotation: 5.75, color: "blush", share: 0.26, bud: { rx: 0.43, ry: 0.72, show: 0.2, alpha: 0.62 } },
    ],
    coreShare: 0.08,
    handDrawn: 0.04,
  },

  words: {
    baseSizeDesktop: 13,
    baseSizeTablet: 11.5,
    baseSizeMobile: 9.6,
    driftAlphaMin: 0.14,
    driftAlphaMax: 0.56,
    gatherAlpha: 0.76,
    featuredAlpha: 0.98,
    featuredScale: 1.22,
    spriteBaseSize: 24,
    spriteDpr: 2,
  },

  audio: {
    src: "/music.mp3",
    volume: 0.23,
    fadeIn: 3,
  },

  /**
   * The phrases that should catch the light a little more. Two words of each
   * are lit gold in the drift and in the rose. Available ids are the `id`
   * values in PHRASES below.
   */
  featuredPhrases: [
    "english",
    "odia",
    "hindi",
    "bengali",
    "sanskrit",
    "punjabi",
  ],
};

/**
 * A hundred and sixty-three ways to say it, from every corner of the map.
 * `script` selects the typeface (see SCRIPT_FONTS); `dir` is used when the
 * phrase is painted into its sprite, so Arabic, Hebrew, Persian and Urdu keep
 * their shaping. Add or swap entries freely; everything else adapts.
 */
export const PHRASES = [
  // Europe
  { id: "english", text: "I love you", script: "latin", dir: "ltr" },
  { id: "spanish", text: "Te amo", script: "latin", dir: "ltr" },
  { id: "french", text: "Je t'aime", script: "latin", dir: "ltr" },
  { id: "italian", text: "Ti amo", script: "latin", dir: "ltr" },
  { id: "german", text: "Ich liebe dich", script: "latin", dir: "ltr" },
  { id: "portuguese", text: "Eu te amo", script: "latin", dir: "ltr" },
  { id: "dutch", text: "Ik hou van jou", script: "latin", dir: "ltr" },
  { id: "swedish", text: "Jag älskar dig", script: "latin", dir: "ltr" },
  { id: "norwegian", text: "Jeg elsker deg", script: "latin", dir: "ltr" },
  { id: "danish", text: "Jeg elsker dig", script: "latin", dir: "ltr" },
  { id: "finnish", text: "Rakastan sinua", script: "latin", dir: "ltr" },
  { id: "icelandic", text: "Ég elska þig", script: "latin", dir: "ltr" },
  { id: "faroese", text: "Eg elski teg", script: "latin", dir: "ltr" },
  { id: "polish", text: "Kocham cię", script: "latin", dir: "ltr" },
  { id: "czech", text: "Miluji tě", script: "latin", dir: "ltr" },
  { id: "slovak", text: "Ľúbim ťa", script: "latin", dir: "ltr" },
  { id: "hungarian", text: "Szeretlek", script: "latin", dir: "ltr" },
  { id: "romanian", text: "Te iubesc", script: "latin", dir: "ltr" },
  { id: "slovenian", text: "Ljubim te", script: "latin", dir: "ltr" },
  { id: "croatian", text: "Volim te", script: "latin", dir: "ltr" },
  { id: "bosnian", text: "Volim te", script: "latin", dir: "ltr" },
  { id: "serbian", text: "Волим те", script: "cyrillic", dir: "ltr" },
  { id: "macedonian", text: "Те сакам", script: "cyrillic", dir: "ltr" },
  { id: "bulgarian", text: "Обичам те", script: "cyrillic", dir: "ltr" },
  { id: "ukrainian", text: "Я тебе кохаю", script: "cyrillic", dir: "ltr" },
  { id: "belarusian", text: "Я цябе кахаю", script: "cyrillic", dir: "ltr" },
  { id: "russian", text: "Я тебя люблю", script: "cyrillic", dir: "ltr" },
  { id: "greek", text: "Σ' αγαπώ", script: "greek", dir: "ltr" },
  { id: "turkish", text: "Seni seviyorum", script: "latin", dir: "ltr" },
  { id: "albanian", text: "Të dua", script: "latin", dir: "ltr" },
  { id: "estonian", text: "Ma armastan sind", script: "latin", dir: "ltr" },
  { id: "latvian", text: "Es mīlu tevi", script: "latin", dir: "ltr" },
  { id: "lithuanian", text: "Aš tave myliu", script: "latin", dir: "ltr" },
  { id: "maltese", text: "Inħobbok", script: "latin", dir: "ltr" },
  { id: "catalan", text: "T'estimo", script: "latin", dir: "ltr" },
  { id: "basque", text: "Maite zaitut", script: "latin", dir: "ltr" },
  { id: "galician", text: "Quérote", script: "latin", dir: "ltr" },
  { id: "asturian", text: "Quiérote", script: "latin", dir: "ltr" },
  { id: "aragonese", text: "T'aimo", script: "latin", dir: "ltr" },
  { id: "occitan", text: "T'aimi", script: "latin", dir: "ltr" },
  { id: "corsican", text: "Ti tengu cara", script: "latin", dir: "ltr" },
  { id: "friulian", text: "Ti vuei ben", script: "latin", dir: "ltr" },
  { id: "sicilian", text: "Ti vogghiu beni", script: "latin", dir: "ltr" },
  { id: "neapolitan", text: "Te voglio bene", script: "latin", dir: "ltr" },
  { id: "bavarian", text: "I mog di", script: "latin", dir: "ltr" },
  { id: "lowgerman", text: "Ik heff di leef", script: "latin", dir: "ltr" },
  { id: "luxembourgish", text: "Ech hunn dech gär", script: "latin", dir: "ltr" },
  { id: "frisian", text: "Ik hâld fan dy", script: "latin", dir: "ltr" },
  { id: "irish", text: "Tá grá agam duit", script: "latin", dir: "ltr" },
  { id: "welsh", text: "Rwy'n dy garu di", script: "latin", dir: "ltr" },
  { id: "scottishgaelic", text: "Tha gaol agam ort", script: "latin", dir: "ltr" },
  { id: "breton", text: "Da garan a ran", script: "latin", dir: "ltr" },
  { id: "cornish", text: "My a'th kar", script: "latin", dir: "ltr" },
  { id: "manx", text: "Ta graih aym ort", script: "latin", dir: "ltr" },
  { id: "northernsami", text: "Mun ráhkistán du", script: "latin", dir: "ltr" },
  { id: "karelian", text: "Rakastan sinuu", script: "latin", dir: "ltr" },
  { id: "ladino", text: "Te quero", script: "latin", dir: "ltr" },
  { id: "romani", text: "Kamav tut", script: "latin", dir: "ltr" },
  { id: "esperanto", text: "Mi amas vin", script: "latin", dir: "ltr" },
  { id: "latin", text: "Te amo", script: "latin", dir: "ltr" },

  // Caucasus and Central Asia
  { id: "azerbaijani", text: "Səni sevirəm", script: "latin", dir: "ltr" },
  { id: "kazakh", text: "Мен сені жақсы көремін", script: "cyrillic", dir: "ltr" },
  { id: "kyrgyz", text: "Мен сени жакшы көрөм", script: "cyrillic", dir: "ltr" },
  { id: "uzbek", text: "Men seni sevaman", script: "latin", dir: "ltr" },
  { id: "turkmen", text: "Men seni söýýärin", script: "latin", dir: "ltr" },
  { id: "tatar", text: "Мин сине яратам", script: "cyrillic", dir: "ltr" },
  { id: "bashkir", text: "Мин һине яратам", script: "cyrillic", dir: "ltr" },
  { id: "chuvash", text: "Эпĕ сана юрататăп", script: "cyrillic", dir: "ltr" },
  { id: "sakha", text: "Мин эйигин таптыыбын", script: "cyrillic", dir: "ltr" },
  { id: "mongolian", text: "Би чамд хайртай", script: "cyrillic", dir: "ltr" },
  { id: "tajik", text: "Ман туро дӯст медорам", script: "cyrillic", dir: "ltr" },
  { id: "georgian", text: "მე შენ მიყვარხარ", script: "georgian", dir: "ltr" },
  { id: "armenian", text: "Ես քեզ սիրում եմ", script: "armenian", dir: "ltr" },
  { id: "kurdishkurmanji", text: "Ez te hez dikim", script: "latin", dir: "ltr" },
  { id: "kurdishsorani", text: "خۆشم دەوێت", script: "arabic", dir: "rtl" },
  { id: "persian", text: "دوستت دارم", script: "arabic", dir: "rtl" },
  { id: "pashto", text: "زه تا سره مینه لرم", script: "arabic", dir: "rtl" },
  { id: "arabic", text: "أحبك", script: "arabic", dir: "rtl" },
  { id: "hebrew", text: "אני אוהב אותך", script: "hebrew", dir: "rtl" },
  { id: "yiddish", text: "איך האב דיך ליב", script: "hebrew", dir: "rtl" },
  { id: "amharic", text: "እወድሻለሁ", script: "ethiopic", dir: "ltr" },

  // Africa
  { id: "somali", text: "Waan ku jeclahay", script: "latin", dir: "ltr" },
  { id: "swahili", text: "Nakupenda", script: "latin", dir: "ltr" },
  { id: "hausa", text: "Ina sonki", script: "latin", dir: "ltr" },
  { id: "yoruba", text: "Mo nífẹ̀ẹ́ rẹ", script: "latin", dir: "ltr" },
  { id: "igbo", text: "A hụrụ m gị n'anya", script: "latin", dir: "ltr" },
  { id: "zulu", text: "Ngiyakuthanda", script: "latin", dir: "ltr" },
  { id: "xhosa", text: "Ndiyakuthanda", script: "latin", dir: "ltr" },
  { id: "swati", text: "Ngiyakutsandza", script: "latin", dir: "ltr" },
  { id: "tsonga", text: "Ndzi ku rhandza", script: "latin", dir: "ltr" },
  { id: "venda", text: "Ndi a ni funa", script: "latin", dir: "ltr" },
  { id: "shona", text: "Ndinokuda", script: "latin", dir: "ltr" },
  { id: "chichewa", text: "Ndimakukonda", script: "latin", dir: "ltr" },
  { id: "sesotho", text: "Kea u rata", script: "latin", dir: "ltr" },
  { id: "setswana", text: "Ke a go rata", script: "latin", dir: "ltr" },
  { id: "kinyarwanda", text: "Ndakukunda", script: "latin", dir: "ltr" },
  { id: "kikuyu", text: "Nĩngwendete", script: "latin", dir: "ltr" },
  { id: "luo", text: "Aherani", script: "latin", dir: "ltr" },
  { id: "malagasy", text: "Tiako ianao", script: "latin", dir: "ltr" },
  { id: "lingala", text: "Nalingi yo", script: "latin", dir: "ltr" },
  { id: "wolof", text: "Bëgg naa la", script: "latin", dir: "ltr" },
  { id: "bambara", text: "N'b'i fè", script: "latin", dir: "ltr" },
  { id: "twi", text: "Me dɔ wo", script: "latin", dir: "ltr" },
  { id: "ewe", text: "Melɔ̃ wò", script: "latin", dir: "ltr" },
  { id: "afrikaans", text: "Ek is lief vir jou", script: "latin", dir: "ltr" },
  { id: "seychellois", text: "Mon kontan ou", script: "latin", dir: "ltr" },
  { id: "haitiancreole", text: "Mwen renmen ou", script: "latin", dir: "ltr" },
  { id: "papiamento", text: "Mi ta stima bo", script: "latin", dir: "ltr" },
  { id: "sranantongo", text: "Mi lobi jo", script: "latin", dir: "ltr" },
  { id: "greenlandic", text: "Asavakkit", script: "latin", dir: "ltr" },

  // South Asia
  { id: "hindi", text: "मुझे तुमसे प्यार है", script: "devanagari", dir: "ltr" },
  { id: "urdu", text: "مجھے تم سے محبت ہے", script: "arabic", dir: "rtl" },
  { id: "bengali", text: "আমি তোমাকে ভালোবাসি", script: "bengali", dir: "ltr" },
  { id: "odia", text: "ମୁଁ ତୁମକୁ ଭଲ ପାଏ", script: "oriya", dir: "ltr" },
  { id: "assamese", text: "মই তোমাক ভাল পাওঁ", script: "bengali", dir: "ltr" },
  { id: "punjabi", text: "ਮੈਂ ਤੈਨੂੰ ਪਿਆਰ ਕਰਦਾ ਹਾਂ", script: "gurmukhi", dir: "ltr" },
  { id: "gujarati", text: "હું તને પ્રેમ કરું છું", script: "gujarati", dir: "ltr" },
  { id: "marathi", text: "मला तुझ्यावर प्रेम आहे", script: "devanagari", dir: "ltr" },
  { id: "nepali", text: "म तिमीलाई माया गर्छु", script: "devanagari", dir: "ltr" },
  { id: "sanskrit", text: "अहं त्वां कामयामि", script: "devanagari", dir: "ltr" },
  { id: "bhojpuri", text: "हम तोहसे प्यार करेनी", script: "devanagari", dir: "ltr" },
  { id: "tamil", text: "நான் உன்னை காதலிக்கிறேன்", script: "tamil", dir: "ltr" },
  { id: "telugu", text: "నేను నిన్ను ప్రేమిస్తున్నాను", script: "telugu", dir: "ltr" },
  { id: "kannada", text: "ನಾನು ನಿನ್ನನ್ನು ಪ್ರೀತಿಸುತ್ತೇನೆ", script: "kannada", dir: "ltr" },
  { id: "malayalam", text: "ഞാൻ നിന്നെ സ്നേഹിക്കുന്നു", script: "malayalam", dir: "ltr" },
  { id: "sinhala", text: "මම ඔයාට ආදරෙයි", script: "sinhala", dir: "ltr" },
  { id: "tibetan", text: "ང་ཁྱེར་དགའ་པོ་ཡོད", script: "tibetan", dir: "ltr" },

  // East Asia, Southeast Asia and the Pacific
  { id: "chinese", text: "我爱你", script: "chinese", dir: "ltr" },
  { id: "chinesetc", text: "我愛你", script: "chinesetc", dir: "ltr" },
  { id: "japanese", text: "愛してる", script: "japanese", dir: "ltr" },
  { id: "korean", text: "사랑해", script: "hangul", dir: "ltr" },
  { id: "vietnamese", text: "Anh yêu em", script: "latin", dir: "ltr" },
  { id: "thai", text: "ฉันรักเธอ", script: "thai", dir: "ltr" },
  { id: "lao", text: "ຂ້ອຍຮັກເຈົ້າ", script: "lao", dir: "ltr" },
  { id: "khmer", text: "ខ្ញុំស្រឡាញ់អ្នក", script: "khmer", dir: "ltr" },
  { id: "burmese", text: "မင်းကိုချစ်တယ်", script: "myanmar", dir: "ltr" },
  { id: "indonesian", text: "Aku cinta kamu", script: "latin", dir: "ltr" },
  { id: "malay", text: "Saya cintakan awak", script: "latin", dir: "ltr" },
  { id: "javanese", text: "Aku tresna kowe", script: "latin", dir: "ltr" },
  { id: "sundanese", text: "Abdi bogoh ka anjeun", script: "latin", dir: "ltr" },
  { id: "tagalog", text: "Mahal kita", script: "latin", dir: "ltr" },
  { id: "cebuano", text: "Gihigugma ko ikaw", script: "latin", dir: "ltr" },
  { id: "ilocano", text: "Ay-ayaten ka", script: "latin", dir: "ltr" },
  { id: "tetum", text: "Hau hadomi o", script: "latin", dir: "ltr" },
  { id: "hawaiian", text: "Aloha au iā 'oe", script: "latin", dir: "ltr" },
  { id: "maori", text: "Kei te aroha au ki a koe", script: "latin", dir: "ltr" },
  { id: "samoan", text: "Ou te alofa ia oe", script: "latin", dir: "ltr" },
  { id: "tongan", text: "ʻOfa atu", script: "latin", dir: "ltr" },
  { id: "fijian", text: "Au lomani iko", script: "latin", dir: "ltr" },
  { id: "tahitian", text: "Ua here au ia oe", script: "latin", dir: "ltr" },
  { id: "chamorro", text: "Hu guaiya hao", script: "latin", dir: "ltr" },
  { id: "kiribati", text: "I tangiriko", script: "latin", dir: "ltr" },
  { id: "tokpisin", text: "Mi lavim yu", script: "latin", dir: "ltr" },
  { id: "bislama", text: "Mi lavem yu", script: "latin", dir: "ltr" },

  // The Americas and the Arctic
  { id: "navajo", text: "Ayóó ánóshní", script: "latin", dir: "ltr" },
  { id: "quechua", text: "Kuyayki", script: "latin", dir: "ltr" },
  { id: "guarani", text: "Rohayhu", script: "latin", dir: "ltr" },
  { id: "nahuatl", text: "Nimitztlazohtla", script: "latin", dir: "ltr" },
  { id: "inuktitut", text: "ᓇᒡᓕᒋᕙᒋᑦ", script: "canadian", dir: "ltr" },
  { id: "cherokee", text: "ᏥᎨᏳᎢ", script: "cherokee", dir: "ltr" },
  { id: "cree", text: "Kisâkihitin", script: "latin", dir: "ltr" },
  { id: "ojibwe", text: "Gizhawenimin", script: "latin", dir: "ltr" },
  { id: "lakota", text: "Techíhila", script: "latin", dir: "ltr" },
];

/**
 * `google` is the family requested from Google Fonts with a `text=` subset;
 * scripts without it are either loaded from index.html (latin) or never
 * leave the system stack. `stack` is the canvas font fallback chain.
 */
export const SCRIPT_FONTS = {
  latin: {
    family: "Cormorant Garamond",
    stack: '"Cormorant Garamond", "Noto Serif", Georgia, serif',
    weight: 400,
  },
  cyrillic: {
    family: "Noto Serif",
    google: "Noto Serif",
    stack: '"Noto Serif", Georgia, serif',
    weight: 400,
  },
  greek: {
    family: "Noto Serif",
    google: "Noto Serif",
    stack: '"Noto Serif", Georgia, serif',
    weight: 400,
  },
  arabic: {
    family: "Noto Naskh Arabic",
    google: "Noto Naskh Arabic",
    stack: '"Noto Naskh Arabic", "Noto Sans Arabic", serif',
    weight: 400,
  },
  hebrew: {
    family: "Noto Serif Hebrew",
    google: "Noto Serif Hebrew",
    stack: '"Noto Serif Hebrew", "David", serif',
    weight: 400,
  },
  devanagari: {
    family: "Noto Serif Devanagari",
    google: "Noto Serif Devanagari",
    stack: '"Noto Serif Devanagari", "Nirmala UI", serif',
    weight: 400,
  },
  bengali: {
    family: "Noto Serif Bengali",
    google: "Noto Serif Bengali",
    stack: '"Noto Serif Bengali", "Nirmala UI", serif',
    weight: 400,
  },
  oriya: {
    family: "Noto Serif Oriya",
    google: "Noto Serif Oriya",
    stack: '"Noto Serif Oriya", "Nirmala UI", serif',
    weight: 400,
  },
  gurmukhi: {
    family: "Noto Serif Gurmukhi",
    google: "Noto Serif Gurmukhi",
    stack: '"Noto Serif Gurmukhi", "Nirmala UI", serif',
    weight: 400,
  },
  gujarati: {
    family: "Noto Serif Gujarati",
    google: "Noto Serif Gujarati",
    stack: '"Noto Serif Gujarati", "Nirmala UI", serif',
    weight: 400,
  },
  tamil: {
    family: "Noto Serif Tamil",
    google: "Noto Serif Tamil",
    stack: '"Noto Serif Tamil", "Nirmala UI", serif',
    weight: 400,
  },
  telugu: {
    family: "Noto Serif Telugu",
    google: "Noto Serif Telugu",
    stack: '"Noto Serif Telugu", "Nirmala UI", serif',
    weight: 400,
  },
  kannada: {
    family: "Noto Serif Kannada",
    google: "Noto Serif Kannada",
    stack: '"Noto Serif Kannada", "Nirmala UI", serif',
    weight: 400,
  },
  malayalam: {
    family: "Noto Serif Malayalam",
    google: "Noto Serif Malayalam",
    stack: '"Noto Serif Malayalam", "Nirmala UI", serif',
    weight: 400,
  },
  sinhala: {
    family: "Noto Serif Sinhala",
    google: "Noto Serif Sinhala",
    stack: '"Noto Serif Sinhala", "Iskoola Pota", serif',
    weight: 400,
  },
  tibetan: {
    family: "Noto Serif Tibetan",
    google: "Noto Serif Tibetan",
    stack: '"Noto Serif Tibetan", "Microsoft Himalaya", serif',
    weight: 400,
  },
  japanese: {
    family: "Noto Serif JP",
    google: "Noto Serif JP",
    stack: '"Noto Serif JP", "Yu Mincho", serif',
    weight: 400,
  },
  chinese: {
    family: "Noto Serif SC",
    google: "Noto Serif SC",
    stack: '"Noto Serif SC", "Songti SC", serif',
    weight: 400,
  },
  chinesetc: {
    family: "Noto Serif TC",
    google: "Noto Serif TC",
    stack: '"Noto Serif TC", "PMingLiU", serif',
    weight: 400,
  },
  hangul: {
    family: "Noto Serif KR",
    google: "Noto Serif KR",
    stack: '"Noto Serif KR", "Apple SD Gothic Neo", serif',
    weight: 400,
  },
  thai: {
    family: "Noto Serif Thai",
    google: "Noto Serif Thai",
    stack: '"Noto Serif Thai", "Thonburi", serif',
    weight: 400,
  },
  lao: {
    family: "Noto Serif Lao",
    google: "Noto Serif Lao",
    stack: '"Noto Serif Lao", "Lao UI", serif',
    weight: 400,
  },
  khmer: {
    family: "Noto Serif Khmer",
    google: "Noto Serif Khmer",
    stack: '"Noto Serif Khmer", "Khmer UI", serif',
    weight: 400,
  },
  myanmar: {
    family: "Noto Serif Myanmar",
    google: "Noto Serif Myanmar",
    stack: '"Noto Serif Myanmar", "Myanmar Text", serif',
    weight: 400,
  },
  georgian: {
    family: "Noto Serif Georgian",
    google: "Noto Serif Georgian",
    stack: '"Noto Serif Georgian", "Sylfaen", serif',
    weight: 400,
  },
  armenian: {
    family: "Noto Serif Armenian",
    google: "Noto Serif Armenian",
    stack: '"Noto Serif Armenian", "Sylfaen", serif',
    weight: 400,
  },
  ethiopic: {
    family: "Noto Serif Ethiopic",
    google: "Noto Serif Ethiopic",
    stack: '"Noto Serif Ethiopic", "Nyala", serif',
    weight: 400,
  },
  cherokee: {
    family: "Noto Sans Cherokee",
    google: "Noto Sans Cherokee",
    stack: '"Noto Sans Cherokee", "Gadugi", sans-serif',
    weight: 400,
  },
  canadian: {
    family: "Noto Sans Canadian Aboriginal",
    google: "Noto Sans Canadian Aboriginal",
    stack: '"Noto Sans Canadian Aboriginal", "Euphemia", sans-serif',
    weight: 400,
  },
};
