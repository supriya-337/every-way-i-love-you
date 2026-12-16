/**
 * The whole piece is tuned here.
 *
 * If you are giving this to someone, change the three lines in `ending`,
 * the date, and `featuredPhrases` first. Everything else is already balanced.
 */
export const config = {
  title: "Every Way I Love You",
  description:
    "A rose made from every way I know to say I love you. For our second anniversary.",

  gate: {
    line: "tap to begin",
    preparationLine: "opening",
    noteLabel: "sound on",
  },

  ending: {
    line1: "Happy 2nd anniversary, my love",
    line2:
      "Two years, and every ordinary day still softens at the edges when you are near.",
    date: "17 · 12 · 2024",
    replay: "replay",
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
    replayAt: 64.0,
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
   * The four phrases that should catch the light a little more.
   * Change these ids to her languages, or to the ones that are yours together.
   * Available ids are the `id` values in PHRASES below.
   */
  featuredPhrases: ["english", "odia", "hindi", "bengali"],
};

/**
 * Forty ways to say it. `script` selects the typeface; `dir` is used when
 * the phrase is painted into its sprite, so Arabic and Urdu keep their shaping.
 */
export const PHRASES = [
  { id: "english", text: "I love you", script: "latin", dir: "ltr" },
  { id: "spanish", text: "Te amo", script: "latin", dir: "ltr" },
  { id: "french", text: "Je t'aime", script: "latin", dir: "ltr" },
  { id: "italian", text: "Ti amo", script: "latin", dir: "ltr" },
  { id: "german", text: "Ich liebe dich", script: "latin", dir: "ltr" },
  { id: "portuguese", text: "Eu te amo", script: "latin", dir: "ltr" },
  { id: "dutch", text: "Ik hou van jou", script: "latin", dir: "ltr" },
  { id: "swedish", text: "Jag älskar dig", script: "latin", dir: "ltr" },
  { id: "finnish", text: "Rakastan sinua", script: "latin", dir: "ltr" },
  { id: "polish", text: "Kocham cię", script: "latin", dir: "ltr" },
  { id: "irish", text: "Tá grá agam duit", script: "latin", dir: "ltr" },
  { id: "welsh", text: "Rwy'n dy garu di", script: "latin", dir: "ltr" },
  { id: "latin", text: "Te amo", script: "latin", dir: "ltr" },
  { id: "greek", text: "Σ' αγαπώ", script: "latin", dir: "ltr" },
  { id: "russian", text: "Я тебя люблю", script: "latin", dir: "ltr" },
  { id: "turkish", text: "Seni seviyorum", script: "latin", dir: "ltr" },
  { id: "arabic", text: "أحبك", script: "arabic", dir: "rtl" },
  { id: "persian", text: "دوستت دارم", script: "arabic", dir: "rtl" },
  { id: "urdu", text: "مجھے تم سے محبت ہے", script: "arabic", dir: "rtl" },
  { id: "hindi", text: "मुझे तुमसे प्यार है", script: "devanagari", dir: "ltr" },
  { id: "bengali", text: "আমি তোমাকে ভালোবাসি", script: "bengali", dir: "ltr" },
  { id: "odia", text: "ମୁଁ ତୁମକୁ ଭଲ ପାଏ", script: "oriya", dir: "ltr" },
  { id: "tamil", text: "நான் உன்னை காதலிக்கிறேன்", script: "tamil", dir: "ltr" },
  { id: "telugu", text: "నేను నిన్ను ప్రేమిస్తున్నాను", script: "telugu", dir: "ltr" },
  { id: "kannada", text: "ನಾನು ನಿನ್ನನ್ನು ಪ್ರೀತಿಸುತ್ತೇನೆ", script: "kannada", dir: "ltr" },
  { id: "malayalam", text: "ഞാൻ നിന്നെ സ്നേഹിക്കുന്നു", script: "malayalam", dir: "ltr" },
  { id: "gujarati", text: "હું તને પ્રેમ કરું છું", script: "gujarati", dir: "ltr" },
  { id: "nepali", text: "म तिमीलाई माया गर्छु", script: "devanagari", dir: "ltr" },
  { id: "japanese", text: "愛してる", script: "japanese", dir: "ltr" },
  { id: "chinese", text: "我爱你", script: "chinese", dir: "ltr" },
  { id: "korean", text: "사랑해", script: "hangul", dir: "ltr" },
  { id: "thai", text: "ฉันรักเธอ", script: "thai", dir: "ltr" },
  { id: "vietnamese", text: "Anh yêu em", script: "latin", dir: "ltr" },
  { id: "indonesian", text: "Aku cinta kamu", script: "latin", dir: "ltr" },
  { id: "tagalog", text: "Mahal kita", script: "latin", dir: "ltr" },
  { id: "swahili", text: "Nakupenda", script: "latin", dir: "ltr" },
  { id: "hawaiian", text: "Aloha au iā 'oe", script: "latin", dir: "ltr" },
  { id: "czech", text: "Miluji tě", script: "latin", dir: "ltr" },
  { id: "danish", text: "Jeg elsker dig", script: "latin", dir: "ltr" },
  { id: "afrikaans", text: "Ek is lief vir jou", script: "latin", dir: "ltr" },
];

export const SCRIPT_FONTS = {
  latin: {
    family: "Cormorant Garamond",
    stack: '"Cormorant Garamond", "Noto Serif", Georgia, serif',
    weight: 400,
  },
  arabic: {
    family: "Noto Naskh Arabic",
    stack: '"Noto Naskh Arabic", "Noto Sans Arabic", serif',
    weight: 400,
  },
  devanagari: {
    family: "Noto Serif Devanagari",
    stack: '"Noto Serif Devanagari", "Nirmala UI", serif',
    weight: 400,
  },
  bengali: {
    family: "Noto Serif Bengali",
    stack: '"Noto Serif Bengali", "Nirmala UI", serif',
    weight: 400,
  },
  oriya: {
    family: "Noto Serif Oriya",
    stack: '"Noto Serif Oriya", "Nirmala UI", serif',
    weight: 400,
  },
  tamil: {
    family: "Noto Serif Tamil",
    stack: '"Noto Serif Tamil", "Nirmala UI", serif',
    weight: 400,
  },
  telugu: {
    family: "Noto Serif Telugu",
    stack: '"Noto Serif Telugu", "Nirmala UI", serif',
    weight: 400,
  },
  kannada: {
    family: "Noto Serif Kannada",
    stack: '"Noto Serif Kannada", "Nirmala UI", serif',
    weight: 400,
  },
  malayalam: {
    family: "Noto Serif Malayalam",
    stack: '"Noto Serif Malayalam", "Nirmala UI", serif',
    weight: 400,
  },
  gujarati: {
    family: "Noto Serif Gujarati",
    stack: '"Noto Serif Gujarati", "Nirmala UI", serif',
    weight: 400,
  },
  japanese: {
    family: "Noto Serif JP",
    stack: '"Noto Serif JP", "Yu Mincho", serif',
    weight: 400,
  },
  chinese: {
    family: "Noto Serif SC",
    stack: '"Noto Serif SC", "Songti SC", serif',
    weight: 400,
  },
  hangul: {
    family: "Noto Serif KR",
    stack: '"Noto Serif KR", "Apple SD Gothic Neo", serif',
    weight: 400,
  },
  thai: {
    family: "Noto Serif Thai",
    stack: '"Noto Serif Thai", "Thonburi", serif',
    weight: 400,
  },
};
