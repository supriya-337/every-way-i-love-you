import { SCRIPT_FONTS, config } from "./config.js";

const COLOR_ROLES = ["ivory", "crimson", "rose", "blush", "gold"];

export class SpriteBank {
  constructor(phrases) {
    this.phrases = phrases;
    this.cache = new Map();
    this.baseSize = config.words.spriteBaseSize;
    this.spriteDpr = config.words.spriteDpr;
  }

  build() {
    for (const phrase of this.phrases) {
      for (const role of COLOR_ROLES) {
        this.get(phrase, role);
      }
    }
  }

  get(phrase, role = "ivory") {
    const key = `${phrase.id}:${role}`;
    const cached = this.cache.get(key);
    if (cached) return cached;

    const font = SCRIPT_FONTS[phrase.script];
    const dpr = this.spriteDpr;
    const fontPixels = this.baseSize * dpr;
    const padding = Math.ceil(6 * dpr);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D is unavailable.");

    context.font = `${font.weight} ${fontPixels}px ${font.stack}`;
    context.direction = phrase.dir === "rtl" ? "rtl" : "ltr";
    context.textAlign = "center";
    context.textBaseline = "middle";

    const metrics = context.measureText(phrase.text);
    const ascent = metrics.actualBoundingBoxAscent || fontPixels * 0.72;
    const descent = metrics.actualBoundingBoxDescent || fontPixels * 0.26;
    const width = Math.ceil(metrics.width + padding * 2);
    const height = Math.ceil(ascent + descent + padding * 2);

    canvas.width = Math.max(1, width);
    canvas.height = Math.max(1, height);

    const color = role === "mask" ? "#ffffff" : config.palette[role] || config.palette.ivory;
    context.font = `${font.weight} ${fontPixels}px ${font.stack}`;
    context.direction = phrase.dir === "rtl" ? "rtl" : "ltr";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = color;
    if (role === "mask") {
      // Crisp, slightly boldened glyphs used as the stencil for the
      // typographic rose; the extra weight keeps the flower vivid once the
      // letters are filled with petal colour.
      context.globalAlpha = 1;
      context.lineJoin = "round";
      context.lineWidth = 0.9 * dpr;
      context.strokeStyle = color;
      context.strokeText(phrase.text, width / 2, padding + ascent);
      context.fillText(phrase.text, width / 2, padding + ascent);
    } else {
      context.shadowColor = color;
      context.shadowBlur = 4.5 * dpr;
      context.globalAlpha = 0.94;
      context.fillText(phrase.text, width / 2, padding + ascent);
      context.globalAlpha = 0.36;
      context.shadowBlur = 10 * dpr;
      context.fillText(phrase.text, width / 2, padding + ascent);
    }

    const sprite = {
      image: canvas,
      width: width / dpr,
      height: height / dpr,
      baselineOffset: (padding + ascent) / dpr,
      color,
      phrase,
      role,
    };

    this.cache.set(key, sprite);
    return sprite;
  }
}
