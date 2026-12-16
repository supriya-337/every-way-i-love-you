import { PHRASES, SCRIPT_FONTS } from "./config.js";

const GOOGLE_FAMILIES = {
  arabic: "Noto Naskh Arabic",
  devanagari: "Noto Serif Devanagari",
  bengali: "Noto Serif Bengali",
  oriya: "Noto Serif Oriya",
  tamil: "Noto Serif Tamil",
  telugu: "Noto Serif Telugu",
  kannada: "Noto Serif Kannada",
  malayalam: "Noto Serif Malayalam",
  gujarati: "Noto Serif Gujarati",
  japanese: "Noto Serif JP",
  chinese: "Noto Serif SC",
  hangul: "Noto Serif KR",
  thai: "Noto Serif Thai",
};

const SUBSET_SCRIPTS = Object.keys(GOOGLE_FAMILIES);

function withTimeout(promise, milliseconds) {
  return Promise.race([
    promise,
    new Promise((resolve) => window.setTimeout(resolve, milliseconds)),
  ]);
}

function scriptText(script) {
  const seen = new Set();
  const pieces = [];
  for (const phrase of PHRASES) {
    if (phrase.script !== script) continue;
    if (seen.has(phrase.text)) continue;
    seen.add(phrase.text);
    pieces.push(phrase.text);
  }
  return pieces.join(" ");
}

function addStylesheet(href) {
  return new Promise((resolve) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.onload = resolve;
    link.onerror = resolve;
    document.head.appendChild(link);
  });
}

function googleUrl(script, text) {
  const family = GOOGLE_FAMILIES[script].replaceAll(" ", "+");
  const subset = encodeURIComponent(text);
  return `https://fonts.googleapis.com/css2?family=${family}:wght@400&display=swap&text=${subset}`;
}

/**
 * Waits for the display face and every script face that appears in the piece.
 * Fonts are subset with `text=` where possible, so forty languages do not
 * become a twenty-megabyte download.
 */
export async function prepareFonts() {
  const pending = [];

  const displayText = PHRASES.filter((phrase) =>
    ["latin"].includes(phrase.script),
  )
    .map((phrase) => phrase.text)
    .join(" ");

  pending.push(
    withTimeout(
      document.fonts.load('300 32px "Cormorant Garamond"', displayText),
      7000,
    ),
  );
  pending.push(
    withTimeout(
      document.fonts.load('400 32px "Cormorant Garamond"', displayText),
      7000,
    ),
  );

  for (const script of SUBSET_SCRIPTS) {
    const text = scriptText(script);
    if (!text) continue;

    pending.push(
      addStylesheet(googleUrl(script, text)).then(() =>
        withTimeout(
          document.fonts.load(
            `400 32px "${SCRIPT_FONTS[script].family}"`,
            text,
          ),
          7000,
        ),
      ),
    );
  }

  await withTimeout(Promise.allSettled(pending), 9000);
  await withTimeout(document.fonts.ready, 2500);

  return findUnsupportedPhrases();
}

/**
 * A last, cheap guard against tofu. If every visible glyph in a phrase has
 * the same width as the font's missing-glyph box, we leave that phrase out
 * rather than letting an empty rectangle reach the rose.
 */
export function findUnsupportedPhrases() {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: false });
  if (!context) return [];

  const unsupported = [];

  for (const phrase of PHRASES) {
    const font = SCRIPT_FONTS[phrase.script];
    context.font = `${font.weight} 48px ${font.stack}`;
    context.direction = phrase.dir === "rtl" ? "rtl" : "ltr";

    const notdef = context.measureText("\uFFFD").width;
    if (!notdef) continue;

    const visible = Array.from(phrase.text.replace(/\p{M}/gu, "")).filter(
      (character) => character.trim(),
    );

    if (visible.length < 1) continue;

    const allMissing = visible.every((character) => {
      const width = context.measureText(character).width;
      return Math.abs(width - notdef) < 0.18;
    });

    if (allMissing) unsupported.push(phrase.id);
  }

  return unsupported;
}
