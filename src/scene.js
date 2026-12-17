import { config, PHRASES } from "./config.js";
import { SpriteBank } from "./sprites.js";
import { buildRoseTargets, targetPositionAtBloom } from "./rose.js";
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
    this.capacity = initialCapacity();
    this.width = 1;
    this.height = 1;
    this.dpr = 1;
    this.R = 1;
    this.budScale = config.rose.budScaleMobile;
    this.budWordScale = config.rose.budWordScale;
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
    this.layoutSeed = 0x5eeda11;
    this.lastFrame = 0;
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
    // Every language says hello once during the drift, whatever their number.
    // With 40 phrases the stagger is the original 0.155 s; with 160+ all of
    // them still land inside the first six seconds, then the drift multiplies.
    const introStagger = Math.min(0.155, 5.9 / Math.max(1, unique.length));

    for (let i = 0; i < this.capacity; i += 1) {
      const isIntro = i < unique.length;
      const phrase = isIntro
        ? unique[i].phrase
        : this.availablePhrases[Math.floor(rng() * this.availablePhrases.length) % this.availablePhrases.length];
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
          ? unique[i].introOrder * introStagger + rng() * 0.09
          : 6.35 + rng() * 4.35,
        revealDuration: 0.7 + rng() * 0.7,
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

    // Let a few of the four chosen languages catch the light.
    const wanted = seedWordSpecials(words);
    let cursor = 0;
    for (const word of words) {
      if (!wanted.length) break;
      if (cursor >= words.length) break;
      if (word.special) {
        cursor += 1;
        continue;
      }
      if (word.phrase.id === wanted[0]) {
        word.special = true;
        wanted.shift();
      }
      cursor += 1;
    }
    // If the shuffle was unkind, mark whichever matching words are present.
    for (const id of wanted) {
      const word = words.find((entry) => entry.phrase.id === id && !entry.special);
      if (word) word.special = true;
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
    this.R = Math.min(this.width, this.height) * config.rose.radiusFactor;
    this.budScale =
      this.width < 620
        ? config.rose.budScaleMobile
        : this.width < 980
          ? config.rose.budScaleTablet
          : config.rose.budScaleDesktop;
    this.budWordScale =
      this.width < 980
        ? config.rose.budWordScale
        : config.rose.budWordScaleDesktop;
    this.cx = this.width / 2;
    this.cy = this.height * config.rose.centerY;

    const rng = mulberry32(this.layoutSeed + this.words.length * 31);
    this.targets = buildRoseTargets({
      count: this.words.length,
      R: this.R,
      roseConfig: config.rose,
      rng,
    });

    const specialTargets = pickSpecialTargets(
      this.targets,
      this.words.filter((word) => word.special).length,
      rng,
    );
    const normalTargets = shuffle(
      this.targets.filter((target) => !specialTargets.includes(target)),
      rng,
    );

    let normalCursor = 0;
    let specialCursor = 0;
    const marginX = Math.max(24, Math.min(70, this.width * 0.045));
    const marginY = Math.max(38, Math.min(88, this.height * 0.055));

    for (const word of this.words) {
      word.homeX = marginX + word.homeNX * (this.width - marginX * 2);
      word.homeY = marginY + word.homeNY * (this.height - marginY * 2);
      word.target = word.special
        ? specialTargets[specialCursor++ % Math.max(1, specialTargets.length)]
        : normalTargets[normalCursor++ % Math.max(1, normalTargets.length)];

      if (!word.target) {
        word.target = normalTargets[0] || this.targets[0] || {
          x: 0,
          y: 0,
          radius: this.R * 0.3,
          openAngle: 0,
          layerNorm: 0.5,
        };
      }

      word.targetAngle = readableAngle(
        word.target.openAngle + word.angleJitter,
      );
      word.targetSize =
        this.baseSize *
        (word.target.sizeFactor || 1) *
        (word.special ? config.words.featuredScale : 1);
      word.driftSize =
        this.baseSize *
        (0.68 + word.depth * 0.58) *
        (word.special ? 1.1 : 1);
    }

    this.#makeGlow();
    this.#makeDust();
  }

  resize() {
    this.layout();
  }

  #makeGlow() {
    const context = this.context;
    const glow = context.createRadialGradient(
      this.cx,
      this.cy,
      this.R * 0.02,
      this.cx,
      this.cy,
      this.R * 1.28,
    );
    glow.addColorStop(0, hexToRgba(config.palette.crimson, 0.32));
    glow.addColorStop(0.26, hexToRgba(config.palette.crimsonDeep, 0.19));
    glow.addColorStop(0.6, hexToRgba(config.palette.crimsonDeep, 0.075));
    glow.addColorStop(1, "rgba(11, 6, 8, 0)");
    this.glow = glow;

    const core = context.createRadialGradient(
      this.cx,
      this.cy,
      0,
      this.cx,
      this.cy,
      this.R * 0.42,
    );
    core.addColorStop(0, "rgba(255, 221, 199, 0.16)");
    core.addColorStop(0.24, hexToRgba(config.palette.gold, 0.09));
    core.addColorStop(1, "rgba(214, 178, 122, 0)");
    this.coreGlow = core;

    // Each petal layer gets a barely-there wash underneath the words. The
    // type stays the subject; the wash only gives the rose some body in the
    // dark. Paths are cached per layout and re-scaled during the bloom.
    this.petalPaths = config.rose.layers.map((layer) => {
      const path = new Path2D();
      const period = Number.isInteger(layer.k) ? TAU : TAU * 3;
      const amplitude = (layer.scale * this.R) / (layer.offset + 1);
      const steps = Math.ceil((period / TAU) * 300);
      for (let i = 0; i <= steps; i += 1) {
        const theta = (i / steps) * period;
        const radial = (layer.offset + Math.cos(layer.k * theta)) * amplitude;
        const angle = theta + layer.rotation;
        const x = this.cx + Math.cos(angle) * radial;
        const y = this.cy + Math.sin(angle) * radial;
        if (i === 0) path.moveTo(x, y);
        else path.lineTo(x, y);
      }
      path.closePath();
      return { path, layer };
    });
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
      size: 0.4 + rng() * 1.35,
      speed: 0.002 + rng() * 0.009,
      sway: 0.002 + rng() * 0.009,
      phase: rng() * TAU,
      alpha: 0.12 + rng() * 0.3,
      color: rng() < 0.34 ? "gold" : rng() < 0.66 ? "blush" : "ivory",
    }));

    this.ambientSeed = Math.random() * 1000;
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

    this.#drawGlow(time);
    this.#drawPetals(time);
    this.#drawWhirlDust(time);
    this.#drawWords(time);
    this.#drawMotes(time);
  }

  #drawPetals(time) {
    if (!this.petalPaths || !this.petalPaths.length) return;
    const { gatherStart, gatherEnd, bloomStart, bloomEnd, whirlStart, whirlEnd } =
      config.timings;
    const gathered = smoothstep(gatherStart + 4, gatherEnd, time);
    const whirlFade = 1 - smoothstep(whirlStart, whirlEnd, time);
    if (gathered <= 0 || whirlFade <= 0) return;

    const context = this.context;
    const breath =
      1 +
      config.rose.breath *
        Math.sin(time * config.rose.breathSpeed) *
        (1 - smoothstep(whirlStart, whirlStart + 5, time));

    context.save();
    context.globalCompositeOperation = "lighter";
    for (let index = this.petalPaths.length - 1; index >= 0; index -= 1) {
      const { path, layer } = this.petalPaths[index];
      const bloomP = layerBloomAmount(time, index, bloomStart, bloomEnd);
      const scale = lerp(this.budScale, 1, bloomP) * breath;
      const light = 0.55 + 0.45 * (index / Math.max(1, this.petalPaths.length - 1));
      context.globalAlpha = 0.026 * gathered * whirlFade * light;
      context.fillStyle = config.palette[layer.color] || config.palette.rose;
      context.save();
      context.translate(this.cx, this.cy);
      context.scale(scale, scale);
      context.translate(-this.cx, -this.cy);
      context.fill(path);
      context.restore();
    }
    context.restore();
  }

  #drawGlow(time) {
    const { gatherStart, gatherEnd, bloomStart, bloomEnd, whirlStart, whirlEnd } =
      config.timings;
    const gathered = smoothstep(gatherStart, gatherEnd, time);
    const bloom = smoothstep(bloomStart, bloomEnd, time);
    const whirlFade = 1 - smoothstep(whirlStart, whirlEnd + 1, time);
    const presence = gathered * whirlFade;
    if (presence <= 0) return;

    const context = this.context;
    context.save();
    context.globalCompositeOperation = "lighter";
    context.globalAlpha = presence * (0.48 + bloom * 0.52);
    context.fillStyle = this.glow;
    context.fillRect(
      this.cx - this.R * 1.4,
      this.cy - this.R * 1.4,
      this.R * 2.8,
      this.R * 2.8,
    );
    context.globalAlpha =
      presence *
      bloom *
      config.rose.glow *
      (1 - smoothstep(whirlStart, whirlEnd - 1, time));
    context.fillStyle = this.coreGlow;
    context.fillRect(
      this.cx - this.R * 0.6,
      this.cy - this.R * 0.6,
      this.R * 1.2,
      this.R * 1.2,
    );
    context.restore();
  }

  #drawWords(time) {
    const context = this.context;
    const { gatherStart, gatherEnd, bloomStart, bloomEnd, whirlStart, whirlEnd } =
      config.timings;
    const breath =
      1 +
      config.rose.breath *
        Math.sin(time * config.rose.breathSpeed) *
        smoothstep(gatherStart + 6, gatherEnd, time) *
        (1 - smoothstep(whirlStart, whirlStart + 5, time));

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
      const gatherStartAt =
        gatherStart + word.gatherDelay * (gatherEnd - gatherStart - 7.4);
      const gatherDuration = Math.max(2.2, gatherEnd - gatherStart - 0.45 - word.gatherDelay * 4.4);
      const gatherP = easeInOutSine(
        clamp((time - gatherStartAt) / gatherDuration, 0, 1),
      );

      const bloomP = layerBloomAmount(
        time,
        target.layerIndex,
        bloomStart,
        bloomEnd,
      );
      const layerLit = layerPresence(target, bloomP);
      const budSize = lerp(this.budWordScale, 1, bloomP);
      const targetPoint = targetPositionAtBloom(target, bloomP);
      const breathingPoint = {
        x: targetPoint.x * breath,
        y: targetPoint.y * breath,
        angle: targetPoint.angle,
        radius: targetPoint.radius * breath,
      };

      const drift = this.#driftPosition(word, time);
      let x = drift.x;
      let y = drift.y;
      let angle = word.driftRot + Math.sin(time * 0.19 + word.driftPhase) * 0.035;
      let size = word.driftSize;
      let alpha = word.driftAlpha * reveal;
      let driftAlpha = alpha;
      let targetAlpha = 0;
      let role = word.driftRole;
      let settleShimmer = 0;

      if (gatherP > 0) {
        const startX = drift.x;
        const startY = drift.y;
        const tx = this.cx + breathingPoint.x;
        const ty = this.cy + breathingPoint.y;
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
        angle = lerpAngle(
          angle,
          readableAngle(breathingPoint.angle),
          easeOutCubic(gatherP),
        );
        size = lerp(word.driftSize, word.targetSize * budSize, gatherP);
        alpha =
          lerp(word.driftAlpha, roseAlpha(word, target, bloomP, layerLit), gatherP) *
          reveal;
        targetAlpha = alpha * gatherP;
        driftAlpha = alpha * (1 - gatherP);
        role = word.special ? "gold" : target.color;

        const finishAt = gatherStartAt + gatherDuration;
        settleShimmer =
          smoothstep(0.91, 1, gatherP) *
          (1 - smoothstep(finishAt, finishAt + 0.85, time));
      } else {
        targetAlpha = 0;
      }

      if (gatherP >= 0.999) {
        angle = readableAngle(breathingPoint.angle);
        size = word.targetSize * budSize;
        alpha = roseAlpha(word, target, bloomP, layerLit);
        role = word.special ? "gold" : target.color;
        x = this.cx + breathingPoint.x;
        y = this.cy + breathingPoint.y;
        driftAlpha = 0;
        targetAlpha = alpha;

        const jitterX = Math.sin(time * 0.77 + word.driftPhase) * 0.55;
        const jitterY = Math.cos(time * 0.66 + word.driftPhase2) * 0.42;
        x += jitterX;
        y += jitterY;
      }

      let whirlScale = 1;
      let whirlAlpha = 1;
      if (time > whirlStart) {
        const spiral = this.#whirlAmount(time, target);
        if (spiral.p > 0) {
          const spin =
            Math.pow(spiral.p, 1.65) *
            (2.1 + target.radiusNorm * 4.4) *
            Math.PI;
          const radius =
            targetPoint.radius *
            (1 + Math.pow(spiral.p, 1.5) * (1.65 + target.radiusNorm * 0.9));
          const flow = fbm2(
            target.theta * 1.7 + time * 0.07,
            target.radiusNorm * 4.2 - time * 0.045,
            2,
          );
          const angleSpiral = target.theta + spin + (flow - 0.5) * 0.65;
          const turbulence = Math.pow(spiral.p, 1.2) * this.R * 0.07;
          x =
            this.cx +
            Math.cos(angleSpiral) * radius +
            (flow - 0.5) * turbulence;
          y =
            this.cy +
            Math.sin(angleSpiral) * radius +
            (fbm2(target.radiusNorm * 7 + 4, time * 0.05, 2) - 0.5) *
              turbulence;
          angle =
            breathingPoint.angle +
            spin * 0.55 +
            (flow - 0.5) * 0.8;
          whirlScale = 1 - Math.pow(spiral.p, 1.15) * 0.84;
          whirlAlpha = 1 - smoothstep(0.25, 0.95, spiral.p);
          size *= whirlScale;
          alpha *= whirlAlpha;
          targetAlpha *= whirlAlpha;
          driftAlpha = 0;
          settleShimmer = 0;
        }
      }

      if (alpha <= 0.002) continue;

      context.save();
      context.translate(x, y);
      context.rotate(angle);

      if (driftAlpha > 0.002) {
        this.#paintWord(word, word.driftRole, driftAlpha, size);
      }
      if (targetAlpha > 0.002) {
        this.#paintWord(word, role, targetAlpha, size);
      }
      context.restore();

      if (settleShimmer > 0.01) {
        this.#drawShimmer(x, y, settleShimmer, word.special);
      }
    }
  }

  #paintWord(word, role, alpha, size) {
    const sprite = this.sprites.get(word.phrase, role);
    const context = this.context;
    const scale = size / config.words.spriteBaseSize;
    const width = sprite.width * scale;
    const height = sprite.height * scale;
    context.globalAlpha = clamp(alpha, 0, 1);
    context.drawImage(sprite.image, -width / 2, -height / 2, width, height);
    context.globalAlpha = 1;
  }

  #drawShimmer(x, y, strength, special) {
    const context = this.context;
    const radius = (special ? 15 : 9) * (0.5 + strength);
    context.save();
    context.globalCompositeOperation = "lighter";
    context.globalAlpha = strength * (special ? 0.4 : 0.22);
    const glow = context.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, "rgba(255, 228, 203, 0.8)");
    glow.addColorStop(0.32, hexToRgba(config.palette.gold, 0.3));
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
    const centerLag = (1 - clamp(target.radiusNorm, 0, 1)) * 0.24;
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
      const turbulence = Math.sin(time * 0.17 + particle.phase) * this.R * 0.018 * local;
      const x = this.cx + Math.cos(angle) * radius + turbulence;
      const y = this.cy + Math.sin(angle) * radius + turbulence * 0.65;
      const fade =
        (1 - smoothstep(0.34, 1, local)) *
        (1 - smoothstep(whirlEnd, whirlEnd + 4, time));
      const alpha = fade * (0.18 + particle.size * 0.22);
      const color = config.palette[particle.color] || config.palette.ivory;
      context.globalAlpha = alpha;
      context.fillStyle = color;
      const size = particle.size * (0.7 + local * 0.8);
      context.beginPath();
      context.arc(x, y, size, 0, TAU);
      context.fill();
    }
    context.restore();
  }

  #drawMotes(time) {
    const endness = smoothstep(
      config.timings.endStart,
      config.timings.endStart + 8,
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
      context.fillStyle =
        config.palette[mote.color] || config.palette.ivory;
      context.beginPath();
      context.arc(x, y, mote.size * (0.8 + endness * 0.85), 0, TAU);
      context.fill();
    }
    context.restore();
  }

  #drawReduced(time) {
    if (this.reducedAlpha <= 0.001) return;
    const context = this.context;
    this.#drawGlow(30);
    context.save();
    context.globalCompositeOperation = "source-over";
    for (const word of this.words) {
      if (!word.target) continue;
      const point = targetPositionAtBloom(word.target, 1);
      const x = this.cx + point.x;
      const y = this.cy + point.y;
      context.save();
      context.translate(x, y);
      context.rotate(readableAngle(point.angle));
      this.#paintWord(
        word,
        word.special ? "gold" : word.target.color,
        roseAlpha(word, word.target, 1, 1) * this.reducedAlpha,
        word.targetSize,
      );
      context.restore();
    }
    context.restore();
    context.save();
    context.globalCompositeOperation = "lighter";
    context.globalAlpha = 0.2 * this.reducedAlpha;
    context.fillStyle = config.palette.gold;
    for (const mote of this.motes.slice(0, 14)) {
      const x = mote.nx * this.width + Math.sin(time * 0.05 + mote.phase) * 20;
      const y = mote.ny * this.height;
      context.beginPath();
      context.arc(x, y, mote.size * 0.8, 0, TAU);
      context.fill();
    }
    context.restore();
  }
}

function seedWordSpecials() {
  const wanted = [];
  for (const id of config.featuredPhrases) {
    wanted.push(id, id);
  }
  return wanted;
}

function pickSpecialTargets(targets, count, rng) {
  if (count <= 0) return [];
  const pool = targets.filter(
    (target) =>
      !target.core &&
      target.layerIndex >= Math.max(2, config.rose.layers.length - 3) &&
      target.radiusNorm > 0.48,
  );
  if (pool.length < count) {
    pool.push(...targets.filter((target) => !pool.includes(target)).slice(0, count));
  }
  return shuffle(pool, rng).slice(0, count);
}

function layerBloomAmount(time, layerIndex, bloomStart, bloomEnd) {
  if (time <= bloomStart) return 0;
  const start = bloomStart + layerIndex * 0.86;
  const end = bloomEnd - (5 - Math.min(5, layerIndex)) * 0.06;
  if (time >= end) return 1;
  return easeInOutSine(clamp((time - start) / Math.max(0.1, end - start), 0, 1));
}

function layerPresence(target, bloomP = 1) {
  return lerp(target.budPresence ?? 0.25, 1, clamp(bloomP, 0, 1));
}

function roseAlpha(word, target, bloomP = 1, presence = 1) {
  const base = 0.38 + target.layerNorm * 0.24 + word.alphaJitter * 0.12;
  const finalAlpha = word.special
    ? config.words.featuredAlpha
    : Math.min(0.82, base);
  return finalAlpha * presence;
}
