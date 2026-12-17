import { clamp, easeInOutSine, lerp } from "./noise.js";

const TAU = Math.PI * 2;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

// Enough samples that the silhouette reads as a smooth petal edge, few enough
// that 46 petals stay comfortably inside one 60fps frame.
const SEG = 16;
const EDGES = 20;
const TOPS = 10;
const OUTLINE = (EDGES + 1) * 2 + (TOPS - 1);
export const ROSE_RIM = { start: EDGES, end: EDGES + 1 + (TOPS - 1) };

const rawScratch = new Float64Array(3);
const projScratch = new Float64Array(4);

/**
 * A rose petal is a fan, not a leaf: a narrow claw at the base that opens
 * into a broad, almost flat shoulder with a rounded rim at the top.
 */
function shape(u) {
  const s = clamp(u, 0, 1);
  const rise = s * s * (3 - 2 * s);
  const rise2 = rise * rise;
  const shoulder = 1 - 0.24 * Math.max(0, (s - 0.5) / 0.5);
  return (0.1 + 0.9 * Math.pow(rise2 * (3 - 2 * rise), 0.85)) * shoulder;
}

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  const full =
    value.length === 3
      ? value
          .split("")
          .map((character) => character + character)
          .join("")
      : value;
  const number = Number.parseInt(full, 16);
  return [(number >> 16) & 255, (number >> 8) & 255, number & 255];
}

function mixRgb(a, b, t) {
  return [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t)),
  ];
}

function frac(value) {
  return value - Math.floor(value);
}

/**
 * Builds the static flower: petals spiralled by the golden angle from the
 * tight centre out to the open guards. Only proportions live here; the screen
 * projection and the opening animation happen in `computeRoseFrame`, so a
 * resize or a bloom costs no rebuild.
 */
export function createRose({ roseConfig, palette, count, rng }) {
  const petalCount = Math.max(12, count || roseConfig.petalCountDesktop);
  const shadow = hexToRgb(palette.petalShadow || "#160208");
  const deep = hexToRgb(palette.petalDeep || "#3a0514");
  const mid = hexToRgb(palette.petalMid || "#6d0b22");
  const light = hexToRgb(palette.petalLight || "#a31733");
  const rim = hexToRgb(palette.petalRim || "#d9556a");

  const petals = [];

  for (let i = 0; i < petalCount; i += 1) {
    const t = petalCount <= 1 ? 1 : i / (petalCount - 1);
    const theta =
      i * GOLDEN + (roseConfig.rotation || 0) + (rng() - 0.5) * 0.1;
    const length =
      lerp(roseConfig.lengthInner, roseConfig.lengthOuter, Math.pow(t, 0.86)) *
      (0.95 + rng() * 0.1);
    const width =
      length *
      lerp(roseConfig.widthInner, roseConfig.widthOuter, Math.pow(t, 0.6)) *
      (0.95 + rng() * 0.1);

    const open = (a, b, spread) => {
      const jitter = (rng() - 0.5) * spread;
      return lerp(a, b, Math.pow(t, 0.92)) + jitter;
    };

    petals.push({
      index: i,
      t,
      theta,
      cosT: Math.cos(theta),
      sinT: Math.sin(theta),
      length,
      width,
      anchorR: lerp(0.012, 0.085, t) + rng() * 0.008,
      anchorZ: lerp(0.17, 0.12, Math.pow(t, 0.7)) + (rng() - 0.5) * 0.02,
      openTilt: open(0.3, 0.98, 0.07),
      openCurl: open(-0.2, 0.34, 0.08),
      openCup: open(0.36, 0.15, 0.05),
      openWrap: open(0.66, 0.16, 0.05),
      notch: 0.024 + rng() * 0.02,
      wave: (0.008 + rng() * 0.026) * (0.35 + t),
      wavePhase: rng() * TAU,
      // The petal is lit along its length, shaded to the throat, with a warm
      // rim. Inner petals sit deeper in the flower, so they start darker.
      stops: [
        [0, mixRgb(shadow, deep, t * 0.8)],
        [0.32, mixRgb(deep, mid, t)],
        [0.66, mixRgb(mid, light, t)],
        [0.88, mixRgb(light, rim, t * 0.75)],
        [1, mixRgb(light, rim, 0.3 + t * 0.7)],
      ],
      // The furled bud is a separate, deliberately egg-shaped sheet: each
      // petal hugs the surface of an egg and spirals up to its shoulder.
      eggPeak: lerp(0.15, 0.26, Math.pow(t, 0.8)) + (rng() - 0.5) * 0.012,
      eggBase: 0.02 + rng() * 0.012,
      eggZ: lerp(0.08, 0.025, t) + (rng() - 0.5) * 0.012,
      eggH: length * 1.12,
      closedWidth: 0.28,
      frame: {
        outX: new Float32Array(OUTLINE),
        outY: new Float32Array(OUTLINE),
        rs: new Float32Array(SEG + 1),
        zs: new Float32Array(SEG + 1),
        crs: new Float32Array(SEG + 1),
        czs: new Float32Array(SEG + 1),
      },
    });
  }

  return {
    petals,
    spread: roseConfig.openSpread ?? 0.46,
    order: [],
    projector: null,
    petalCount,
  };
}

function project(proj, x, y, z, out) {
  const zRel = z - proj.zPivot;
  const xr = x * proj.cosY - y * proj.sinY;
  const yr = x * proj.sinY + y * proj.cosY;
  const depth = yr * proj.cosP + zRel * proj.sinP;
  const up = zRel * proj.cosP - yr * proj.sinP;
  const s = proj.distance / Math.max(0.6, proj.distance - depth);
  out[0] = proj.cx + xr * s * proj.scaleR;
  out[1] = proj.cy - up * s * proj.scaleR;
  out[2] = depth;
  out[3] = s;
  return out;
}

/**
 * One point of the petal sheet, in flower space (normalised so the outer
 * flower radius is about 0.8). `u` runs base to tip, `v` runs across the
 * petal from one edge to the other.
 */
function surfacePoint(petal, frame, u, v, out) {
  const vv = v * v;
  const uOpen = clamp(u, 0, 1);

  // --- The opened petal: a swept sheet in cylindrical coordinates. ---
  // Each column is a little shorter in the middle than at the edges, which
  // gives the top its soft heart notch.
  const dip = 1 - vv;
  const uu = uOpen * (1 - petal.notch * frame.open * dip * dip);
  const scaled = uu * SEG;
  let i0 = Math.floor(scaled);
  if (i0 >= SEG) i0 = SEG - 1;
  const f = scaled - i0;
  const r = frame.rs[i0] + (frame.rs[i0 + 1] - frame.rs[i0]) * f;
  const z = frame.zs[i0] + (frame.zs[i0 + 1] - frame.zs[i0]) * f;
  const sh = shape(uu);
  const halfWidth = petal.width * sh * frame.widthScale;
  const tang = v * halfWidth;
  const wrap = frame.wrap * ((tang * tang) / Math.max(r, 0.17)) * 0.5;
  const rad = Math.max(0.004, r - wrap - frame.cup * 0.14 * halfWidth * vv);
  const lift = frame.cup * 0.6 * halfWidth * vv;
  const ripple =
    petal.wave *
    Math.sin(uu * 5.4 + petal.wavePhase) *
    vv *
    (shape(uu) + 0.25) *
    0.7;
  const zz = z + lift + ripple;
  let ox = rad * petal.cosT - tang * petal.sinT;
  let oy = rad * petal.sinT + tang * petal.cosT;
  let oz = zz;

  if (frame.open < 0.999) {
    // --- The furled bud: the same petal lying on the surface of an egg and
    // wrapping round it in azimuth. ---
    const crs = frame.crs;
    const czs = frame.czs;
    const i0c = uOpen >= 1 ? SEG - 1 : Math.floor(uOpen * SEG);
    const fc = uOpen * SEG - i0c;
    const rC = crs[i0c] + (crs[i0c + 1] - crs[i0c]) * fc;
    const zC = czs[i0c] + (czs[i0c + 1] - czs[i0c]) * fc;
    const halfC = petal.width * petal.closedWidth * shape(uOpen);
    const angC = petal.theta + (v * halfC) / Math.max(0.05, rC);
    const radC = Math.max(
      0.004,
      rC + 0.24 * halfC * (1 - vv) + petal.wave * 0.35 * Math.sin(uOpen * 5 + petal.wavePhase) * (1 - vv),
    );
    const cx = radC * Math.cos(angC);
    const cy = radC * Math.sin(angC);
    const cz = zC;
    const keep = frame.open;
    ox = cx + (ox - cx) * keep;
    oy = cy + (oy - cy) * keep;
    oz = cz + (oz - cz) * keep;
  }

  out[0] = ox;
  out[1] = oy;
  out[2] = oz;
  return out;
}

function sampleInto(petal, frame, u, v, proj, out) {
  surfacePoint(petal, frame, u, v, rawScratch);
  return project(proj, rawScratch[0], rawScratch[1], rawScratch[2], out);
}

/**
 * Recomputes the whole flower for one frame. Returns the rose with its
 * projection cached; `rose.order` is the painter's-algorithm draw order.
 */
export function computeRoseFrame(rose, options) {
  const {
    cx,
    cy,
    R,
    pitch,
    yaw,
    distance,
    zPivot,
    bloomP,
    scale = 1,
  } = options;
  const proj = {
    cx,
    cy,
    scaleR: R * scale,
    cosP: Math.cos(pitch),
    sinP: Math.sin(pitch),
    cosY: Math.cos(yaw),
    sinY: Math.sin(yaw),
    distance,
    zPivot,
  };
  rose.projector = proj;
  const order = rose.order;
  order.length = 0;

  const toScreen = projScratch;

  for (const petal of rose.petals) {
    const frame = petal.frame;
    const delay = (1 - petal.t) * rose.spread;
    const local = clamp(
      (bloomP - delay) / Math.max(0.0001, 1 - delay),
      0,
      1,
    );
    const open = easeInOutSine(local);

    const tilt = petal.openTilt;
    const curl = petal.openCurl;
    frame.cup = petal.openCup;
    frame.wrap = petal.openWrap;
    frame.widthScale = 1;
    frame.open = open;

    let r = petal.anchorR;
    let z = petal.anchorZ;
    const rs = frame.rs;
    const zs = frame.zs;
    rs[0] = r;
    zs[0] = z;
    for (let k = 1; k <= SEG; k += 1) {
      const u = (k - 0.5) / SEG;
      const angle = tilt + curl * Math.pow(u, 1.35);
      r += (Math.sin(angle) * petal.length) / SEG;
      z += (Math.cos(angle) * petal.length) / SEG;
      rs[k] = r;
      zs[k] = z;
    }

    const crs = frame.crs;
    const czs = frame.czs;
    for (let k = 0; k <= SEG; k += 1) {
      const u = k / SEG;
      const wobble = Math.sin(Math.PI * Math.pow(u, 0.88));
      crs[k] = petal.eggBase + (petal.eggPeak - petal.eggBase) * wobble;
      czs[k] =
        petal.eggZ +
        petal.eggH * (0.6 * u + 0.4 * u * u * (3 - 2 * u));
    }

    let depthSum = 0;
    let idx = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let baseX = 0;
    let baseY = 0;
    let tipX = 0;
    let tipY = 0;
    let leftX = 0;
    let leftY = 0;
    let rightX = 0;
    let rightY = 0;

    const push = (u, v) => {
      sampleInto(petal, frame, u, v, proj, toScreen);
      frame.outX[idx] = toScreen[0];
      frame.outY[idx] = toScreen[1];
      if (toScreen[0] < minX) minX = toScreen[0];
      if (toScreen[0] > maxX) maxX = toScreen[0];
      if (toScreen[1] < minY) minY = toScreen[1];
      if (toScreen[1] > maxY) maxY = toScreen[1];
      depthSum += toScreen[2];
      idx += 1;
    };

    for (let i = 0; i <= EDGES; i += 1) push(i / EDGES, -1);
    for (let j = 1; j < TOPS; j += 1) push(1, -1 + (2 * j) / TOPS);
    for (let i = EDGES; i >= 0; i -= 1) push(i / EDGES, 1);

    sampleInto(petal, frame, 0.06, 0, proj, toScreen);
    baseX = toScreen[0];
    baseY = toScreen[1];
    sampleInto(petal, frame, 0.98, 0, proj, toScreen);
    tipX = toScreen[0];
    tipY = toScreen[1];
    const tipScale = toScreen[3];
    sampleInto(petal, frame, 0.6, -1, proj, toScreen);
    leftX = toScreen[0];
    leftY = toScreen[1];
    sampleInto(petal, frame, 0.6, 1, proj, toScreen);
    rightX = toScreen[0];
    rightY = toScreen[1];
    sampleInto(petal, frame, 0.55, 0, proj, toScreen);
    const centroidX = toScreen[0];
    const centroidY = toScreen[1];

    frame.baseX = baseX;
    frame.baseY = baseY;
    frame.tipX = tipX;
    frame.tipY = tipY;
    frame.leftX = leftX;
    frame.leftY = leftY;
    frame.rightX = rightX;
    frame.rightY = rightY;
    frame.centroidX = centroidX;
    frame.centroidY = centroidY;
    frame.bounds = { minX, maxX, minY, maxY };
    frame.depth = depthSum / OUTLINE;
    frame.tipScale = tipScale;
    frame.t = petal.t;
    frame.petal = petal;

    // Light falls from the upper left and from a warm key behind the flower:
    // petals at the back sit in shade, front petals catch the light.
    const depthNorm = clamp((frame.depth + 0.64) / 1.3, 0, 1);
    const sideLight =
      clamp(0.5 - (centroidX - cx) / Math.max(1, R * 3.2), 0, 1) * 0.09;
    frame.shade = clamp(0.42 + depthNorm * 0.66 + sideLight, 0, 1.06);

    order.push(frame);
  }

  order.sort((a, b) => a.depth - b.depth);
  return rose;
}

/**
 * Where a word lives on the flower right now. Words are painted onto petals
 * (u along the petal, v across it), so they travel with the flower as it
 * breathes and opens.
 */
export function samplePetalPoint(rose, petalIndex, u, v, out) {
  const petal = rose.petals[petalIndex % rose.petals.length];
  return sampleInto(
    petal,
    petal.frame,
    u,
    v,
    rose.projector,
    out,
  );
}

/**
 * Spreads `count` words over the petals in proportion to petal area and
 * remembers each word's (u, v) seat on the flower.
 */
export function buildRoseTargets({ count, rose, rng }) {
  const petals = rose.petals;
  const weights = petals.map(
    (petal) => petal.length * petal.width * (0.62 + petal.t * 0.75),
  );
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const counts = weights.map((weight) => Math.floor((count * weight) / total));
  let assigned = counts.reduce((sum, value) => sum + value, 0);

  // Hand the remainder to the widest petals first so the outer bloom is full.
  while (assigned < count) {
    let best = 0;
    for (let i = 1; i < petals.length; i += 1) {
      if (
        weights[i] * (counts[i] + 1) >
        weights[best] * (counts[best] + 1)
      ) {
        best = i;
      }
    }
    counts[best] += 1;
    assigned += 1;
  }

  const targets = [];
  for (let p = 0; p < petals.length; p += 1) {
    const petal = petals[p];
    for (let k = 0; k < counts[p]; k += 1) {
      const u = 0.2 + 0.68 * frac(k * 0.6180339887 + 0.17 + petal.t * 0.31);
      const v = -0.62 + 1.24 * frac(k * 0.7548776662 + 0.41 + petal.t * 0.53);
      const roll = rng();
      const color =
        roll < 0.47
          ? "ivory"
          : roll < 0.75
            ? "blush"
            : roll < 0.86
              ? "rose"
              : "ivory";

      targets.push({
        petalIndex: p,
        petalT: petal.t,
        front: Math.sin(petal.theta),
        theta: petal.theta,
        u,
        v,
        color,
        // Only a sparse scatter stays written on the opened flower; the rest
        // of the words are absorbed into the petals and return in the whirl.
        // The rose is made of type now, so no extra loose words need to rest on
    // its petals; the featured declarations are placed separately.
    ambient: rng() < 0.0000001,
        sizeFactor:
          lerp(0.74, 1.08, Math.pow(petal.t, 0.7)) * (0.9 + rng() * 0.2),
        alphaJitter: rng(),
        breathPhase: rng() * TAU,
      });
    }
  }

  return targets;
}
