import { config, PHRASES } from "./config.js";
import { SpriteBank } from "./sprites.js";
import {
  ROSE_RIM,
  buildRoseTargets,
  computeRoseFrame,
  createRose,
  samplePetalPoint,
} from "./rose.js";
import {
  clamp,
  easeInOutSine,
  easeOutCubic,
  fbm2,
  lerp,
  lerpAngle,
  mulberry32,
  readableAngle,
  smoothstep,
} from "./noise.js";

const TAU = Math.PI * 2;
const DOT_PX = 64;

function hexToRgba(hex, alpha) {
  const value = hex.replace("#", "");
  const full =
    value.length === 3
      ? value
          .split("")
          .map((character) => character + character)
          .join("")
      : value;
  const number = Number.parseInt(full, 16);
  const r = (number >> 16) & 255;
  const g = (number >> 8) & 255;
  const b = number & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Deterministic 0..1 noise from an integer key, used to vary the ink and
// weight of each word inside a petal without touching the seeded RNG per frame.
function hash01(n) {
  const value = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function tracePath(context, outX, outY) {
  const n = outX.length;
  context.beginPath();
  context.moveTo((outX[n - 1] + outX[0]) / 2, (outY[n - 1] + outY[0]) / 2);
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    context.quadraticCurveTo(
      outX[i],
      outY[i],
      (outX[i] + outX[j]) / 2,
      (outY[i] + outY[j]) / 2,
    );
  }
  context.closePath();
}

function shuffle(array, rng) {
  const copy = array.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function initialCapacity() {
  const width = window.innerWidth;
  if (width < 620) return config.counts.mobile;
  if (width < 980) return config.counts.tablet;
  return config.counts.desktop;
}

function wordBaseSize(width) {
  if (width < 620) return config.words.baseSizeMobile;
  if (width < 980) return config.words.baseSizeTablet || 11.5;
  return config.words.baseSizeDesktop;
}

export class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d", { alpha: true });
    this.availablePhrases = PHRASES;
    this.sprites = null;
    this.words = [];
    this.targets = [];
    this.rose = null;
    this.roseFrame = null;
    this.capacity = initialCapacity();
    this.width = 1;
    this.height = 1;
    this.dpr = 1;
    this.R = 1;
    this.cx = 0;
    this.cy = 0;
    this.baseSize = 13;
    this.ambient = 0;
    this.reduced = false;
    this.reducedAlpha = 1;
    this.lowPower = false;
    this.reducedMode = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    this.motes = [];
    this.whirlDust = [];
    this.bokeh = [];
    this.dots = null;
    this.layoutSeed = 0x5eeda11;
    this.lastFrame = 0;
    this.seat = new Float64Array(4);
    this.seatNext = new Float64Array(4);
    this.seatPrev = new Float64Array(4);
    this.seatLeft = new Float64Array(4);
    this.seatRight = new Float64Array(4);
    this.seatInfo = { x: 0, y: 0, scale: 1, angle: 0 };
    this.haloCache = new Map();
  }

  prepare(availablePhrases) {
    this.availablePhrases =
      availablePhrases.length >= 24 ? availablePhrases : PHRASES;
    this.sprites = new SpriteBank(this.availablePhrases);
    this.sprites.build();
    this.#createWords();
    this.resize();
  }

  #createWords() {
    const rng = mulberry32(0x51e1a);
    const unique = shuffle(this.availablePhrases, rng).map((phrase, index) => ({
      phrase,
      intro: true,
      introOrder: index,
    }));
    const words = [];
    const timings = config.timings;
    // Every language says hello once during the drift, whatever their number.
    const introWindow = Math.max(2.6, timings.gatherStart * 0.58);
    const introStagger = Math.min(0.155, introWindow / Math.max(1, unique.length));
    const extraStart = introWindow + 0.7;
    const extraWindow = Math.max(1.2, timings.gatherStart - 0.7 - extraStart);

    for (let i = 0; i < this.capacity; i += 1) {
      const isIntro = i < unique.length;
      const phrase = isIntro
        ? unique[i].phrase
        : this.availablePhrases[
            Math.floor(rng() * this.availablePhrases.length) %
              this.availablePhrases.length
          ];
      const depth = Math.pow(rng(), 1.15);
      const driftRoleRoll = rng();
      const driftRole =
        driftRoleRoll < 0.56
          ? "ivory"
          : driftRoleRoll < 0.82
            ? "rose"
            : driftRoleRoll < 0.95
              ? "blush"
              : "gold";

      words.push({
        phrase,
        intro: Boolean(isIntro),
        introOrder: isIntro ? unique[i].introOrder : 0,
        special: false,
        depth,
        homeNX: 0.055 + rng() * 0.89,
        homeNY: 0.055 + rng() * 0.89,
        driftPhase: rng() * TAU,
        driftPhase2: rng() * TAU,
        driftAmp: 9 + rng() * 28,
        driftRot: (rng() - 0.5) * 0.32,
        driftRole,
        driftAlpha: lerp(
          config.words.driftAlphaMin,
          config.words.driftAlphaMax,
          Math.pow(depth, 0.9),
        ),
        gatherDelay: 0.04 + rng() * 0.95,
        curveSide: rng() < 0.5 ? -1 : 1,
        curveAmount: 0.13 + rng() * 0.19,
        alphaJitter: rng(),
        angleJitter: (rng() - 0.5) * 0.1,
        revealAt: isIntro
          ? unique[i].introOrder * introStagger + rng() * 0.08
          : extraStart + rng() * extraWindow,
        revealDuration: 0.6 + rng() * 0.6,
        seed: rng() * 900 + 17,
        target: null,
        targetX: 0,
        targetY: 0,
        targetAngle: 0,
        driftX: 0,
        driftY: 0,
        driftSize: 0,
      });
    }

    // The two lines that must be read: ten English and ten Hindi declarations
    // of love. Repeat words are re-lettered with those phrases and marked, so
    // the gold thread runs through the drift and the bloom.
    const featured = config.featuredPhrases
      .map((id) => this.availablePhrases.find((phrase) => phrase.id === id))
      .filter(Boolean);
    const perPhrase = config.words.featuredCount ?? 10;
    const used = new Set();

    for (const phrase of featured) {
      let made = 0;
      for (const word of words) {
        if (made >= perPhrase) break;
        if (word.intro || used.has(word) || word.special) continue;
        if (word.phrase.id === phrase.id) {
          word.special = true;
          used.add(word);
          made += 1;
        }
      }
      for (const word of words) {
        if (made >= perPhrase) break;
        if (word.intro || used.has(word) || word.special) continue;
        if (featured.some((entry) => entry.id === word.phrase.id)) continue;
        word.phrase = phrase;
        word.special = true;
        used.add(word);
        made += 1;
      }
    }

    this.words = words;
  }

  layout() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    const physicalWidth = Math.round(this.width * this.dpr);
    const physicalHeight = Math.round(this.height * this.dpr);
    if (this.canvas.width !== physicalWidth) this.canvas.width = physicalWidth;
    if (this.canvas.height !== physicalHeight) this.canvas.height = physicalHeight;
    this.context.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.context.imageSmoothingEnabled = true;
    this.context.imageSmoothingQuality = "high";

    this.baseSize = wordBaseSize(this.width);
    // Width-capped so the flower fills a tall phone screen, height-capped so
    // it never crops in landscape.
    this.R = Math.min(
      this.width * 0.64,
      this.height * config.rose.radiusFactor,
    );
    this.cx = this.width / 2;
    this.cy = this.height * config.rose.centerY;

    const rng = mulberry32(this.layoutSeed + this.words.length * 31);
    const petalCount =
      this.width < 620
        ? config.rose.petalCountMobile
        : config.rose.petalCountDesktop;
    this.rose = createRose({
      roseConfig: config.rose,
      palette: config.palette,
      count: petalCount,
      rng,
    });
    this.targets = buildRoseTargets({
      count: this.words.length,
      rose: this.rose,
      rng,
    });

    const specialWords = this.words.filter((word) => word.special);
    const specialSeats = this.#pickSpecialSeats(specialWords, rng);
    const specialSet = new Set(specialSeats.values());
    const normalTargets = shuffle(
      this.targets.filter((target) => !specialSet.has(target)),
      rng,
    );

    let normalCursor = 0;
    const marginX = Math.max(24, Math.min(70, this.width * 0.045));
    const marginY = Math.max(38, Math.min(88, this.height * 0.055));

    for (const word of this.words) {
      word.homeX = marginX + word.homeNX * (this.width - marginX * 2);
      word.homeY = marginY + word.homeNY * (this.height - marginY * 2);
      word.target = word.special
        ? specialSeats.get(word)
        : normalTargets[normalCursor++ % Math.max(1, normalTargets.length)];

      if (!word.target) {
        word.target =
          this.targets[0] || {
            petalIndex: 0,
            petalT: 0.5,
            u: 0.5,
            v: 0,
            color: "ivory",
            sizeFactor: 1,
            alphaJitter: 0.5,
          };
      }

      word.targetSize =
        this.baseSize *
        (word.target.sizeFactor || 1) *
        (word.special
          ? config.words.featuredScale * (this.width < 620 ? 0.8 : 1)
          : word.target.ambient
            ? 0.82
            : 1);
      word.driftSize =
        this.baseSize *
        (0.68 + word.depth * 0.58) *
        (word.special ? (config.words.featuredDriftScale ?? 1.3) : 1);
    }

    this.#makeGlow();
    this.#makeDust();
    this.#makeBokeh();
    this.#makeDots();
    this.#buildAscii();
  }

  resize() {
    this.layout();
  }

  /**
   * Finds a legible seat for every featured declaration of love: front-facing
   * petals only, upright, and never overlapping the one before it. The boxes
   * are measured at the full bloom, where the words are meant to be read.
   */
  #pickSpecialSeats(words, rng) {
    const seats = new Map();
    if (words.length === 0) return seats;

    computeRoseFrame(this.rose, {
      cx: this.cx,
      cy: this.cy,
      R: this.R,
      pitch: config.rose.cameraPitch,
      yaw: 0.12,
      distance: config.rose.cameraDistance,
      zPivot: config.rose.zPivot,
      bloomP: 1,
      scale: 1,
    });

    const candidates = [];
    let maxDepth = -Infinity;
    for (const target of this.targets) {
      if (target.petalT < 0.26 || target.u < 0.28 || target.u > 0.9) continue;
      if (Math.abs(target.v) > 0.82) continue;
      samplePetalPoint(
        this.rose,
        target.petalIndex,
        target.u,
        target.v,
        this.seat,
      );
      const x = this.seat[0];
      const y = this.seat[1];
      const scale = this.seat[3];
      const depth = this.seat[2];
      if (depth > maxDepth) maxDepth = depth;
      candidates.push({ target, x, y, scale, depth });
    }
    const cutoff = maxDepth - 1.15;
    const pool = candidates.filter((candidate) => candidate.depth >= cutoff);
    for (const candidate of pool) {
      candidate.score =
        candidate.depth +
        candidate.target.petalT * 0.35 +
        candidate.target.sizeFactor * 0.2 +
        rng() * 0.3;
    }
    pool.sort((a, b) => b.score - a.score);

    const placed = [];
    const margin = Math.max(8, this.baseSize * (this.width < 620 ? 1.0 : 1.4));
    const halfSpan = Math.max(40, Math.min(this.cx - 10, this.R * 1.02));
    const left = this.cx - halfSpan + 6;
    const right = this.cx + halfSpan - 6;
    const top = Math.max(10, this.cy - this.R * 0.92);
    const bottom = Math.min(this.height - 10, this.cy + this.R * 1.06);
    const base = config.words.spriteBaseSize;

    for (const word of words) {
      const sprite = this.sprites.get(word.phrase, "gold");
      let best = null;
      let bestFallback = null;
      let bestFallbackOverlap = Infinity;
      let anyFallback = null;
      let anyFallbackOverlap = Infinity;

      for (const candidate of pool) {
        const target = candidate.target;
        if (seats.has(target)) continue;
        const size =
          this.baseSize *
          (target.sizeFactor || 1) *
          config.words.featuredScale *
          (this.width < 620 ? 0.8 : 1) *
          candidate.scale;
        // Keep in step with word.targetSize set in layout().
        const boxW = (sprite.width * size) / base;
        const boxH = (sprite.height * size) / base;
        const x0 = candidate.x - boxW / 2;
        const x1 = candidate.x + boxW / 2;
        const y0 = candidate.y - boxH / 2;
        const y1 = candidate.y + boxH / 2;
        const inFrame = x0 >= left && x1 <= right && y0 >= top && y1 <= bottom;

        let overlap = 0;
        for (const box of placed) {
          const ox =
            Math.min(x1 + margin * 0.5, box.x1 + margin * 0.5) -
            Math.max(x0 - margin * 0.5, box.x0 - margin * 0.5);
          const oy =
            Math.min(y1 + margin * 0.42, box.y1 + margin * 0.42) -
            Math.max(y0 - margin * 0.42, box.y0 - margin * 0.42);
          if (ox > 0 && oy > 0) overlap += ox * oy;
        }

        if (inFrame && overlap === 0 && !best) {
          best = { candidate, boxW, boxH };
        }
        if (inFrame && overlap < bestFallbackOverlap) {
          bestFallbackOverlap = overlap;
          bestFallback = { candidate, boxW, boxH };
        }
        if (overlap < anyFallbackOverlap) {
          anyFallbackOverlap = overlap;
          anyFallback = { candidate, boxW, boxH };
        }
        if (best && candidate.score < best.candidate.score - 0.9) break;
      }

      const chosen = best ||
        bestFallback ||
        anyFallback || {
          candidate: pool[0] || candidates[0],
          boxW: 0,
          boxH: 0,
        };
      if (!chosen || !chosen.candidate) continue;
      const target = chosen.candidate.target;
      target.readAngle = (rng() - 0.5) * 0.16;
      target.ambient = false;
      seats.set(word, target);
      placed.push({
        x0: chosen.candidate.x - chosen.boxW / 2,
        x1: chosen.candidate.x + chosen.boxW / 2,
        y0: chosen.candidate.y - chosen.boxH / 2,
        y1: chosen.candidate.y + chosen.boxH / 2,
      });
    }

    // If the flower was too small for every declaration, share the remaining
    // ones among the seats already chosen rather than dropping them.
    if (seats.size < words.length) {
      const chosen = [...seats.values()];
      let cursor = 0;
      for (const word of words) {
        if (seats.has(word)) continue;
        seats.set(word, chosen[cursor++ % chosen.length]);
      }
    }
    return seats;
  }

  #makeGlow() {
    const context = this.context;
    const glow = context.createRadialGradient(
      this.cx,
      this.cy,
      this.R * 0.02,
      this.cx,
      this.cy,
      this.R * 1.32,
    );
    glow.addColorStop(0, hexToRgba(config.palette.crimson, 0.3));
    glow.addColorStop(0.28, hexToRgba(config.palette.crimsonDeep, 0.2));
    glow.addColorStop(0.62, hexToRgba(config.palette.crimsonDeep, 0.08));
    glow.addColorStop(1, "rgba(11, 6, 8, 0)");
    this.glow = glow;

    const core = context.createRadialGradient(
      this.cx,
      this.cy,
      0,
      this.cx,
      this.cy,
      this.R * 0.46,
    );
    core.addColorStop(0, "rgba(255, 221, 199, 0.2)");
    core.addColorStop(0.24, hexToRgba(config.palette.gold, 0.1));
    core.addColorStop(1, "rgba(214, 178, 122, 0)");
    this.coreGlow = core;

    // A warm key from the upper left, the light the petals are painted by.
    const back = context.createRadialGradient(
      this.cx - this.R * 0.34,
      this.cy - this.R * 0.58,
      0,
      this.cx - this.R * 0.34,
      this.cy - this.R * 0.58,
      this.R * 1.34,
    );
    back.addColorStop(0, "rgba(255, 214, 188, 0.16)");
    back.addColorStop(0.42, "rgba(214, 178, 122, 0.06)");
    back.addColorStop(1, "rgba(214, 178, 122, 0)");
    this.backGlow = back;
  }

  #makeDots() {
    const palette = config.palette;
    const colors = {
      ivory: palette.ivory,
      gold: palette.gold,
      blush: palette.blush,
      rose: palette.rose,
      crimson: palette.crimson,
    };
    this.dots = {};
    for (const [name, hex] of Object.entries(colors)) {
      const canvas = document.createElement("canvas");
      canvas.width = DOT_PX;
      canvas.height = DOT_PX;
      const context = canvas.getContext("2d");
      const gradient = context.createRadialGradient(
        DOT_PX / 2,
        DOT_PX / 2,
        0,
        DOT_PX / 2,
        DOT_PX / 2,
        DOT_PX / 2,
      );
      gradient.addColorStop(0, hexToRgba(hex, 0.95));
      gradient.addColorStop(0.35, hexToRgba(hex, 0.42));
      gradient.addColorStop(0.72, hexToRgba(hex, 0.09));
      gradient.addColorStop(1, hexToRgba(hex, 0));
      context.fillStyle = gradient;
      context.fillRect(0, 0, DOT_PX, DOT_PX);
      this.dots[name] = canvas;
    }
  }

  #makeDust() {
    const rng = mulberry32(0xc0ffee);
    const whirlCount = this.width < 620 ? 145 : 245;
    const moteCount = this.width < 620 ? 28 : 48;

    this.whirlDust = Array.from({ length: whirlCount }, (_, index) => {
      const roll = rng();
      return {
        id: index,
        angle: rng() * TAU,
        radius: 0.035 + rng() * 1.02,
        delay: rng() * 0.36,
        spin: 0.35 + rng() * 1.55,
        size: 0.45 + rng() * 1.55,
        phase: rng() * TAU,
        color:
          roll < 0.34
            ? "gold"
            : roll < 0.67
              ? "blush"
              : roll < 0.86
                ? "rose"
                : "ivory",
      };
    });

    this.motes = Array.from({ length: moteCount }, () => ({
      nx: rng(),
      ny: rng(),
      size: 0.5 + rng() * 1.7,
      speed: 0.002 + rng() * 0.009,
      sway: 0.002 + rng() * 0.009,
      phase: rng() * TAU,
      alpha: 0.14 + rng() * 0.34,
      color: rng() < 0.34 ? "gold" : rng() < 0.66 ? "blush" : "ivory",
    }));

    this.ambientSeed = Math.random() * 1000;
  }

  #makeBokeh() {
    const rng = mulberry32(0xb0c4e);
    const count = this.width < 620 ? 10 : 16;
    this.bokeh = Array.from({ length: count }, () => ({
      nx: rng(),
      ny: rng(),
      radius: 9 + rng() * 26,
      alpha: 0.045 + rng() * 0.075,
      speed: 0.0016 + rng() * 0.005,
      sway: 0.002 + rng() * 0.006,
      phase: rng() * TAU,
      color: rng() < 0.45 ? "gold" : rng() < 0.72 ? "blush" : "rose",
    }));
  }

  setReduced(reduced) {
    this.reduced = reduced;
  }

  setReducedAlpha(value) {
    this.reducedAlpha = clamp(value, 0, 1);
  }

  reduceQuality() {
    if (this.words.length <= config.counts.floor) return false;
    const next = Math.max(
      config.counts.floor,
      this.words.length - config.counts.autoReduceStep,
    );
    this.words = this.words.slice(0, next);
    this.layout();
    return true;
  }

  tick(deltaMs, time, options = {}) {
    if (document.hidden) return;
    const dt = Math.min(deltaMs, 50);
    this.ambient += dt / 1000;
    this.context.clearRect(0, 0, this.width, this.height);

    if (this.reducedMode || options.reduced) {
      this.#drawReduced(time);
      return;
    }

    if (time <= 0.001) {
      return;
    }

    const state = this.#roseState(time);
    this.roseFrame = computeRoseFrame(this.rose, {
      cx: this.cx,
      cy: this.cy + lerp(-this.R * 0.02, this.R * 0.08, state.bloomP),
      R: this.R,
      pitch: state.pitch,
      yaw: state.yaw,
      distance: config.rose.cameraDistance,
      zPivot: config.rose.zPivot,
      bloomP: state.bloomP,
      scale: state.scale,
    });

    this.#drawGlow(time, state);
    this.#drawBokeh(time, state);
    this.#drawRose(time, state);
    this.#drawWhirlDust(time);
    this.#drawWords(time, state);
    this.#drawMotes(time);
  }

  #roseState(time) {
    const timings = config.timings;
    const gather = smoothstep(
      timings.gatherStart + 0.8,
      timings.gatherEnd - 0.4,
      time,
    );
    const whirlRaw = clamp(
      (time - timings.whirlStart) /
        Math.max(0.01, timings.whirlEnd - timings.whirlStart),
      0,
      1,
    );
    const whirl = easeInOutSine(whirlRaw);
    const presence = gather * (1 - smoothstep(0.08, 0.9, whirlRaw));
    const bloomRaw = clamp(
      (time - timings.bloomStart) /
        Math.max(0.01, timings.bloomEnd - timings.bloomStart),
      0,
      1,
    );
    const bloomP = easeInOutSine(bloomRaw);
    const spin = easeOutCubic(whirlRaw) * 1.35;
    const yaw =
      0.15 * Math.sin(time * 0.31) +
      0.045 * Math.sin(time * 0.77) +
      spin;
    const breath =
      1 +
      config.rose.breath *
        Math.sin(time * config.rose.breathSpeed) *
        gather *
        (1 - whirlRaw * 0.5);
    const scale = breath * (1 + whirlRaw * 0.08);
    const pitch = lerp(
      config.rose.cameraPitchBud ?? 0.18,
      config.rose.cameraPitch,
      easeInOutSine(bloomRaw),
    );

    return { presence, bloomP, yaw, scale, whirl, pitch };
  }

  #drawGlow(time, state) {
    if (!state || state.presence <= 0.001) return;
    const context = this.context;
    context.save();
    context.globalCompositeOperation = "lighter";
    context.globalAlpha = state.presence * (0.42 + state.bloomP * 0.5);
    context.fillStyle = this.glow;
    context.fillRect(
      this.cx - this.R * 1.4,
      this.cy - this.R * 1.4,
      this.R * 2.8,
      this.R * 2.8,
    );
    context.globalAlpha =
      state.presence * state.bloomP * config.rose.glow;
    context.fillStyle = this.coreGlow;
    context.fillRect(
      this.cx - this.R * 0.6,
      this.cy - this.R * 0.6,
      this.R * 1.2,
      this.R * 1.2,
    );
    context.globalAlpha =
      state.presence * (0.14 + state.bloomP * 0.2);
    context.fillStyle = this.backGlow;
    context.fillRect(
      this.cx - this.R * 1.4,
      this.cy - this.R * 1.4,
      this.R * 2.8,
      this.R * 2.8,
    );
    context.restore();
  }

  #drawBokeh(time, state) {
    const context = this.context;
    const driftTime = time + this.ambient * 0.22;
    context.save();
    context.globalCompositeOperation = "lighter";
    for (const light of this.bokeh) {
      const y = ((light.ny + driftTime * light.speed) % 1) * this.height;
      const x =
        light.nx * this.width +
        Math.sin(driftTime * 0.06 + light.phase) * this.width * light.sway;
      const alpha = light.alpha * (0.5 + (state ? state.bloomP * 0.5 : 0.2));
      context.globalAlpha = alpha;
      const size = light.radius;
      context.drawImage(this.dots[light.color], x - size, y - size, size * 2, size * 2);
    }
    context.restore();
  }

  #drawRose(time, state) {
    if (!this.ascii || !state || state.presence <= 0.002) return;
    const context = this.context;
    const snaps = this.ascii.snaps;
    const p = clamp(state.bloomP, 0, 1);
    let index = 0;
    while (index < snaps.length - 2 && p > snaps[index + 1].p) index += 1;
    const from = snaps[index];
    const to = snaps[index + 1] || from;
    const mix =
      to === from
        ? 0
        : clamp((p - from.p) / Math.max(0.0001, to.p - from.p), 0, 1);
    const centerY = this.cy + lerp(-this.R * 0.02, this.R * 0.08, p);
    const rotation = (state.yaw ?? 0.15) - 0.15;
    const scale = state.scale ?? 1;

    context.save();
    context.translate(this.cx, centerY);
    context.rotate(rotation);
    context.scale(scale, scale);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    if (mix <= 0.001) {
      context.globalAlpha = state.presence;
      context.drawImage(
        from.canvas,
        -from.boxW / 2,
        -from.boxH / 2,
        from.boxW,
        from.boxH,
      );
    } else {
      context.globalAlpha = state.presence * (1 - mix);
      context.drawImage(
        from.canvas,
        -from.boxW / 2,
        -from.boxH / 2,
        from.boxW,
        from.boxH,
      );
      context.globalAlpha = state.presence * mix;
      context.drawImage(
        to.canvas,
        -to.boxW / 2,
        -to.boxH / 2,
        to.boxW,
        to.boxH,
      );
    }
    context.restore();
  }

  /**
   * Paints the rose as a solid, shaded flower into the light buffer. This is
   * never shown to anyone: it only supplies the light map and the silhouette
   * that the ASCII rose is cut from.
   */
  #paintSolidPetal(context, frame) {
    const petal = frame.petal;
    const outX = frame.outX;
    const outY = frame.outY;
    const shade = frame.shade;

    tracePath(context, outX, outY);
    // The writing covers only part of each petal, so the light buffer runs a
    // little hotter than the old solid rose to keep the flower vivid.
    const lit = clamp(shade, 0.25, 1.05) * 1.22;
    const lean = 0.34;
    const fill = context.createLinearGradient(
      frame.baseX + (frame.rightX - frame.leftX) * lean,
      frame.baseY + (frame.rightY - frame.leftY) * lean,
      frame.tipX - (frame.rightX - frame.leftX) * lean,
      frame.tipY - (frame.rightY - frame.leftY) * lean,
    );
    for (let s = 0; s < petal.stops.length; s += 1) {
      const [position, rgb] = petal.stops[s];
      fill.addColorStop(
        position,
        `rgb(${Math.min(255, Math.round(rgb[0] * lit * 1.25))}, ${Math.min(
          255,
          Math.round(rgb[1] * lit * 1.25),
        )}, ${Math.min(255, Math.round(rgb[2] * lit * 1.25))})`,
      );
    }
    context.globalAlpha = 1;
    context.fillStyle = fill;
    context.fill();

    // A dark seam around the whole petal carves the petal boundaries into the
    // light buffer, so the rows of words trace every petal edge.
    context.strokeStyle = "rgba(10, 1, 4, 0.62)";
    context.lineWidth = Math.max(1.4, frame.tipScale * this.R * 0.008);
    context.lineJoin = "round";
    context.stroke();

    // Light the rim so the upper edges of the petals show up as brighter ink.
    context.globalAlpha = clamp((shade - 0.42) * 0.95, 0.15, 0.66);
    context.strokeStyle = "rgba(255, 168, 178, 0.9)";
    context.lineWidth = Math.max(1.1, frame.tipScale * this.R * 0.0045);
    context.lineJoin = "round";
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(outX[ROSE_RIM.start], outY[ROSE_RIM.start]);
    for (let i = ROSE_RIM.start + 1; i < ROSE_RIM.end; i += 1) {
      const mx = (outX[i] + outX[i + 1]) / 2;
      const my = (outY[i] + outY[i + 1]) / 2;
      context.quadraticCurveTo(outX[i], outY[i], mx, my);
    }
    context.lineTo(outX[ROSE_RIM.end], outY[ROSE_RIM.end]);
    context.stroke();
    context.globalAlpha = 1;
  }

  /**
   * Builds the typographic rose: snapshots at successive moments of the bloom.
   * Each snapshot paints the shaded rose once to supply its colour and
   * silhouette, writes rows of every phrase over the whole box with crisp
   * glyphs, cuts the writing to the rose outline and fills the letters with the
   * rose's own colours. So the flower is nothing but sentences: from afar it
   * reads as a red rose, up close every petal is lines of type. Drawing a
   * frame later costs a single blit per snapshot.
   */
  #buildAscii() {
    const levels = [0, 0.25, 0.5, 0.75, 1];
    const boxW = Math.max(140, this.R * 1.8);
    const boxH = Math.max(140, this.R * 1.6);
    const snapDpr = Math.min(2, Math.max(1, this.dpr || 1));
    const canvasW = Math.ceil(boxW * snapDpr);
    const canvasH = Math.ceil(boxH * snapDpr);
    const base = config.words.spriteBaseSize;
    const phrases = this.availablePhrases;
    const phraseCount = phrases.length;
    const rowFont = clamp(this.baseSize * 0.8, 7.2, 11.5);
    const rowStep = rowFont * 0.98;
    const gap = rowFont * 0.24;
    const wordScale = rowFont / base;

    const solid = document.createElement("canvas");
    solid.width = canvasW;
    solid.height = canvasH;
    const sctx = solid.getContext("2d");

    const snaps = levels.map((bloomP, snapIndex) => {
      // 1. The solid rose, at full snapshot resolution: silhouette and colour.
      sctx.setTransform(snapDpr, 0, 0, snapDpr, 0, 0);
      sctx.clearRect(0, 0, boxW, boxH);
      computeRoseFrame(this.rose, {
        cx: boxW / 2,
        cy: boxH / 2,
        R: this.R,
        pitch: lerp(
          config.rose.cameraPitchBud ?? 0.18,
          config.rose.cameraPitch,
          easeInOutSine(bloomP),
        ),
        yaw: 0.15,
        distance: config.rose.cameraDistance,
        zPivot: config.rose.zPivot,
        bloomP,
        scale: 1,
      });
      for (const frame of this.rose.order) {
        this.#paintSolidPetal(sctx, frame);
      }

      // 2. Write every phrase across the box in tight, staggered rows.
      const sheet = document.createElement("canvas");
      sheet.width = canvasW;
      sheet.height = canvasH;
      const g = sheet.getContext("2d");
      g.scale(snapDpr, snapDpr);
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = "high";
      let cursor = snapIndex * 37;
      for (let row = 0; row * rowStep < boxH + rowStep; row += 1) {
        const y = row * rowStep + rowStep / 2;
        let x = -rowFont * (1.2 + hash01(snapIndex * 91 + row * 5.3) * 2.2);
        while (x < boxW) {
          const phrase = phrases[cursor % phraseCount];
          cursor += 1;
          const sprite = this.sprites.get(phrase, "mask");
          const sw = sprite.width * wordScale;
          const sh = sprite.height * wordScale;
          g.drawImage(sprite.image, x, y - sh / 2, sw, sh);
          x += sw + gap;
        }
      }

      // 3. Cut the writing to the rose's silhouette...
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = "destination-in";
      g.drawImage(solid, 0, 0);
      // 4. ...then fill the letters with the rose's own colour and shading.
      g.globalCompositeOperation = "source-atop";
      g.drawImage(solid, 0, 0);
      g.globalCompositeOperation = "source-over";

      // 5. Lay the written rose over a dim, shadowed copy of itself: the gaps
      //    between the lines stay deep red velvet instead of black, so the
      //    petal shapes and the spiral heart read clearly from a distance.
      const canvas = document.createElement("canvas");
      canvas.width = canvasW;
      canvas.height = canvasH;
      const out = canvas.getContext("2d");
      out.globalAlpha = 0.38;
      out.drawImage(solid, 0, 0);
      out.globalAlpha = 1;
      out.drawImage(sheet, 0, 0);

      return { p: bloomP, canvas, boxW, boxH };
    });

    this.ascii = { snaps };
  }

  #sampleSeat(target, upright = false) {
    samplePetalPoint(
      this.rose,
      target.petalIndex,
      target.u,
      target.v,
      this.seat,
    );
    samplePetalPoint(
      this.rose,
      target.petalIndex,
      Math.min(1, target.u + 0.05),
      target.v,
      this.seatNext,
    );
    const info = this.seatInfo;
    info.x = this.seat[0];
    info.y = this.seat[1];
    info.scale = this.seat[3];
    info.angle = upright
      ? target.readAngle ?? 0
      : readableAngle(
          Math.atan2(
            this.seatNext[1] - this.seat[1],
            this.seatNext[0] - this.seat[0],
          ),
        );
    return info;
  }

  #drawWords(time, state) {
    const context = this.context;
    const timings = config.timings;
    const bloomP = state ? state.bloomP : 0;

    for (const word of this.words) {
      if (!word.target) continue;
      if (time < word.revealAt) continue;

      const reveal = smoothstep(
        word.revealAt,
        word.revealAt + word.revealDuration,
        time,
      );
      if (reveal <= 0) continue;

      const target = word.target;
      const visible = word.special || target.ambient;
      // The declarations of love wait in the drift while the bud closes, then
      // land on the petals as the flower opens, where they can be read.
      const gatherStartAt = word.special
        ? timings.bloomStart -
          0.2 +
          word.gatherDelay * (timings.bloomEnd - timings.bloomStart - 3.4)
        : timings.gatherStart +
          word.gatherDelay * (timings.gatherEnd - timings.gatherStart - 4.4);
      const gatherDuration = Math.max(
        1.7,
        word.special
          ? timings.bloomEnd -
              timings.bloomStart -
              0.4 -
              word.gatherDelay * 2.4
          : timings.gatherEnd - timings.gatherStart - 0.3 - word.gatherDelay * 3.2,
      );
      const gatherP = easeInOutSine(
        clamp((time - gatherStartAt) / gatherDuration, 0, 1),
      );

      const drift = this.#driftPosition(word, time);
      let x = drift.x;
      let y = drift.y;
      let angle =
        word.driftRot + Math.sin(time * 0.19 + word.driftPhase) * 0.035;
      let size = word.driftSize;
      let driftAlpha = word.driftAlpha * reveal;
      let targetAlpha = 0;
      let settleShimmer = 0;

      const bloomSize = word.special
        ? lerp(0.6, 1, bloomP)
        : lerp(0.78, 1, bloomP);

      if (gatherP > 0) {
        const seat = this.#sampleSeat(target, word.special);
        const tx = seat.x;
        const ty = seat.y;
        const startX = drift.x;
        const startY = drift.y;
        const dx = tx - startX;
        const dy = ty - startY;
        const distance = Math.hypot(dx, dy) || 1;
        const perpX = -dy / distance;
        const perpY = dx / distance;
        const bend =
          word.curveSide *
          Math.min(190, distance * word.curveAmount) *
          Math.sin(Math.PI * gatherP);
        const controlX = (startX + tx) / 2 + perpX * bend;
        const controlY = (startY + ty) / 2 + perpY * bend;
        const inverse = 1 - gatherP;

        x =
          inverse * inverse * startX +
          2 * inverse * gatherP * controlX +
          gatherP * gatherP * tx;
        y =
          inverse * inverse * startY +
          2 * inverse * gatherP * controlY +
          gatherP * gatherP * ty;
        angle = lerpAngle(angle, seat.angle, easeOutCubic(gatherP));

        const seatSize = word.targetSize * seat.scale * bloomSize;
        size = lerp(word.driftSize, seatSize, gatherP);
        driftAlpha = word.driftAlpha * reveal * (1 - gatherP);
        const landFade = visible ? 1 : 1 - smoothstep(0.68, 0.97, gatherP);
        targetAlpha =
          roseAlpha(word, target, bloomP) * landFade * gatherP * reveal;

        const finishAt = gatherStartAt + gatherDuration;
        settleShimmer =
          smoothstep(0.9, 1, gatherP) *
          (1 - smoothstep(finishAt, finishAt + 0.7, time));
      }

      if (gatherP >= 0.999) {
        const seat = this.#sampleSeat(target, word.special);
        x = seat.x;
        y = seat.y;
        size = word.targetSize * seat.scale * bloomSize;
        angle = seat.angle;
        driftAlpha = 0;
        targetAlpha = visible
          ? roseAlpha(word, target, bloomP) * reveal
          : 0;
      }

      if (time > timings.whirlStart) {
        const spiral = this.#whirlAmount(time, target);
        if (spiral.p > 0) {
          const seat = this.#sampleSeat(target, word.special);
          if (!visible) {
            // The words absorbed by the petals return as the flower lets go.
            const materialize = smoothstep(0.0, 0.3, spiral.p);
            targetAlpha = Math.max(
              targetAlpha,
              0.46 * reveal * materialize,
            );
            if (targetAlpha > 0.002) {
              size = word.targetSize * 0.82 * bloomSize;
              angle = seat.angle;
            }
          }
          const spin =
            Math.pow(spiral.p, 1.65) *
            (2.1 + target.petalT * 4.4) *
            Math.PI;
          const baseRadius =
            Math.hypot(seat.x - this.cx, seat.y - this.cy) || this.R * 0.3;
          const radius =
            baseRadius *
            (1 + Math.pow(spiral.p, 1.5) * (1.65 + target.petalT * 0.9));
          const flow = fbm2(
            target.theta * 1.7 + time * 0.07,
            target.petalT * 4.2 - time * 0.045,
            2,
          );
          const baseAngle = Math.atan2(seat.y - this.cy, seat.x - this.cx);
          const angleSpiral = baseAngle + spin + (flow - 0.5) * 0.65;
          const turbulence = Math.pow(spiral.p, 1.2) * this.R * 0.07;
          x =
            this.cx +
            Math.cos(angleSpiral) * radius +
            (flow - 0.5) * turbulence;
          y =
            this.cy +
            Math.sin(angleSpiral) * radius +
            (fbm2(target.petalT * 7 + 4, time * 0.05, 2) - 0.5) *
              turbulence;
          angle += spin * 0.55 + (flow - 0.5) * 0.8;
          const whirlScale = 1 - Math.pow(spiral.p, 1.15) * 0.84;
          const whirlAlpha = 1 - smoothstep(0.25, 0.95, spiral.p);
          size *= whirlScale;
          driftAlpha *= whirlAlpha;
          targetAlpha *= whirlAlpha;
          settleShimmer = 0;
        }
      }

      const alpha = Math.max(driftAlpha, targetAlpha);
      if (alpha <= 0.002) continue;

      context.save();
      context.translate(x, y);
      context.rotate(angle);

      if (driftAlpha > 0.002) {
        this.#paintWord(
          word,
          word.special ? "gold" : word.driftRole,
          driftAlpha,
          size,
        );
      }
      if (targetAlpha > 0.002) {
        this.#paintWord(
          word,
          word.special ? "gold" : target.color,
          targetAlpha,
          size,
          word.special,
        );
      }
      context.restore();

      if (settleShimmer > 0.01) {
        this.#drawShimmer(x, y, settleShimmer, word.special);
      }

      // The declarations of love carry their own small halo once they are on
      // the flower, so they stay legible against the velvet petals.
      if (word.special && targetAlpha > 0.02) {
        this.#drawShimmer(
          x,
          y,
          0.32 + 0.16 * Math.sin(time * 0.9 + word.driftPhase),
          true,
        );
      }
    }
  }

  #paintWord(word, role, alpha, size, halo = false) {
    const sprite = this.sprites.get(word.phrase, role);
    const context = this.context;
    const scale = size / config.words.spriteBaseSize;
    const width = sprite.width * scale;
    const height = sprite.height * scale;
    const a = clamp(alpha, 0, 1);
    if (halo) {
      // A soft dark bed under the gold letters so they stay crisp on the
      // brightest petals. It is baked once, so drawing it is just one blit.
      let bed = this.haloCache.get(word.phrase.id);
      if (!bed) {
        const glyph = document.createElement("canvas");
        glyph.width = sprite.image.width;
        glyph.height = sprite.image.height;
        const gx = glyph.getContext("2d");
        gx.drawImage(sprite.image, 0, 0);
        gx.globalCompositeOperation = "source-in";
        gx.fillStyle = "rgba(12, 1, 5, 0.96)";
        gx.fillRect(0, 0, glyph.width, glyph.height);

        const pad = Math.max(6, Math.round(sprite.image.height * 0.22));
        const canvas = document.createElement("canvas");
        canvas.width = glyph.width + pad * 2;
        canvas.height = glyph.height + pad * 2;
        const g = canvas.getContext("2d");
        g.shadowColor = "rgba(9, 1, 4, 0.98)";
        g.shadowBlur = pad * 1.7;
        g.drawImage(glyph, pad, pad);
        g.shadowBlur = pad * 0.7;
        g.drawImage(glyph, pad, pad);
        g.shadowColor = "transparent";
        g.shadowBlur = 0;
        g.drawImage(glyph, pad, pad);
        const dpr = sprite.image.width / Math.max(1, sprite.width);
        bed = { canvas, pad: pad / dpr };
        this.haloCache.set(word.phrase.id, bed);
      }
      const padWidth = (sprite.width + bed.pad * 2) * scale;
      const padHeight = (sprite.height + bed.pad * 2) * scale;
      context.globalAlpha = a * 0.95;
      context.drawImage(
        bed.canvas,
        -padWidth / 2,
        -padHeight / 2,
        padWidth,
        padHeight,
      );
    }
    context.globalAlpha = a;
    context.drawImage(sprite.image, -width / 2, -height / 2, width, height);
    context.globalAlpha = 1;
  }

  #drawShimmer(x, y, strength, special) {
    const context = this.context;
    const radius = (special ? 16 : 9) * (0.5 + strength);
    context.save();
    context.globalCompositeOperation = "lighter";
    context.globalAlpha = strength * (special ? 0.16 : 0.2);
    const glow = context.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, "rgba(255, 228, 203, 0.75)");
    glow.addColorStop(0.32, hexToRgba(config.palette.gold, 0.28));
    glow.addColorStop(1, "rgba(214, 178, 122, 0)");
    context.fillStyle = glow;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    context.restore();
  }

  #driftPosition(word, time) {
    const nx = word.homeX / Math.max(180, this.width);
    const ny = word.homeY / Math.max(300, this.height);
    const flowX =
      fbm2(nx * 2.5 + word.seed * 0.01, ny * 2.5 + time * 0.024, 3) - 0.5;
    const flowY =
      fbm2(nx * 2.5 + 7.2, ny * 2.5 + time * 0.021 + word.seed * 0.01, 3) -
      0.5;
    const breathe = Math.sin(time * 0.23 + word.driftPhase);

    return {
      x:
        word.homeX +
        flowX * word.driftAmp * 2.2 +
        Math.sin(time * 0.11 + word.driftPhase2) * 5,
      y:
        word.homeY +
        flowY * word.driftAmp * 1.8 +
        breathe * word.driftAmp * 0.22,
    };
  }

  #whirlAmount(time, target) {
    const { whirlStart, whirlEnd } = config.timings;
    const w = clamp((time - whirlStart) / (whirlEnd - whirlStart), 0, 1);
    const centerLag = (1 - clamp(target.petalT, 0, 1)) * 0.24;
    const start = 0.04 + centerLag;
    return {
      p: easeOutCubic(clamp((w - start) / Math.max(0.05, 1 - start), 0, 1)),
      w,
    };
  }

  #drawWhirlDust(time) {
    const { whirlStart, whirlEnd } = config.timings;
    if (time < whirlStart - 0.2 || time > whirlEnd + 4) return;

    const w = clamp((time - whirlStart) / (whirlEnd - whirlStart), 0, 1);
    const context = this.context;
    context.save();
    context.globalCompositeOperation = "lighter";

    for (const particle of this.whirlDust) {
      const local = smoothstep(
        particle.delay,
        1,
        clamp((w - particle.delay) / Math.max(0.08, 1 - particle.delay), 0, 1),
      );
      if (local <= 0) continue;
      const angle =
        particle.angle +
        Math.pow(local, 1.35) * particle.spin * TAU +
        Math.sin(time * 0.12 + particle.phase) * 0.28;
      const radius =
        this.R *
        particle.radius *
        (1 + Math.pow(local, 1.2) * (1.55 + particle.spin * 0.4));
      const turbulence =
        Math.sin(time * 0.17 + particle.phase) * this.R * 0.018 * local;
      const x = this.cx + Math.cos(angle) * radius + turbulence;
      const y = this.cy + Math.sin(angle) * radius + turbulence * 0.65;
      const fade =
        (1 - smoothstep(0.34, 1, local)) *
        (1 - smoothstep(whirlEnd, whirlEnd + 4, time));
      const alpha = fade * (0.16 + particle.size * 0.3);
      const size = particle.size * (1.4 + local * 2.1);
      context.globalAlpha = alpha;
      context.drawImage(
        this.dots[particle.color],
        x - size,
        y - size,
        size * 2,
        size * 2,
      );
    }
    context.restore();
  }

  #drawMotes(time) {
    const endness = smoothstep(
      config.timings.endStart,
      config.timings.endStart + 7,
      time,
    );
    const context = this.context;
    const driftTime = time + this.ambient * 0.68;
    context.save();
    context.globalCompositeOperation = "lighter";

    for (const mote of this.motes) {
      const cyclingY = (mote.ny + driftTime * mote.speed) % 1;
      const x =
        mote.nx * this.width +
        Math.sin(driftTime * 0.08 + mote.phase) * this.width * mote.sway;
      const y = cyclingY * this.height;
      const nearEdge = 1 - smoothstep(0.02, 0.12, Math.min(cyclingY, 1 - cyclingY));
      context.globalAlpha =
        mote.alpha * (0.22 + endness * 0.62) * (1 - nearEdge);
      const size = mote.size * (1.1 + endness * 1.3);
      context.drawImage(
        this.dots[mote.color],
        x - size,
        y - size,
        size * 2,
        size * 2,
      );
    }
    context.restore();
  }

  #drawReduced(time) {
    if (this.reducedAlpha <= 0.001) return;
    const alpha = this.reducedAlpha;
    const state = { presence: alpha, bloomP: 1, yaw: 0.24, scale: 1 };
    this.roseFrame = computeRoseFrame(this.rose, {
      cx: this.cx,
      cy: this.cy,
      R: this.R,
      pitch: config.rose.cameraPitch,
      yaw: state.yaw,
      distance: config.rose.cameraDistance,
      zPivot: config.rose.zPivot,
      bloomP: 1,
      scale: 1,
    });

    this.#drawGlow(time, { presence: alpha, bloomP: 1 });
    this.#drawRose(time, state);

    const context = this.context;
    context.save();
    for (const word of this.words) {
      if (!word.target) continue;
      if (!word.special && !word.target.ambient) continue;
      samplePetalPoint(
        this.rose,
        word.target.petalIndex,
        word.target.u,
        word.target.v,
        this.seat,
      );
      samplePetalPoint(
        this.rose,
        word.target.petalIndex,
        Math.min(1, word.target.u + 0.05),
        word.target.v,
        this.seatNext,
      );
      context.save();
      context.translate(this.seat[0], this.seat[1]);
      context.rotate(
        word.special
          ? word.target.readAngle ?? 0
          : readableAngle(
              Math.atan2(
                this.seatNext[1] - this.seat[1],
                this.seatNext[0] - this.seat[0],
              ),
            ),
      );
      this.#paintWord(
        word,
        word.special ? "gold" : word.target.color,
        roseAlpha(word, word.target, 1) * alpha,
        word.targetSize * this.seat[3],
        word.special,
      );
      context.restore();
    }
    context.restore();

    this.#drawMotes(time);
  }
}

function roseAlpha(word, target, bloomP = 1) {
  const base = 0.4 + target.petalT * 0.3 + word.alphaJitter * 0.12;
  const finalAlpha = word.special
    ? config.words.featuredAlpha
    : Math.min(0.82, base) * (target.ambient ? 0.62 : 1);
  // In the bud the inner petals hide one another, so their words wait in
  // shadow until the flower opens.
  const budFade = lerp(0.5 + target.petalT * 0.5, 1, clamp(bloomP, 0, 1));
  return finalAlpha * budFade;
}
