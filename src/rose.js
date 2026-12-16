import { clamp, lerp, lerpAngle, readableAngle } from "./noise.js";

const TAU = Math.PI * 2;

/**
 * A rhodonea needs 2pi for integer k, and 6pi for k = 5/3.
 * The curve is lifted by `offset` so the petals have a heart instead of all
 * collapsing into the centre: r = a * (offset + cos(k * theta)).
 */
function periodFor(k) {
  return Number.isInteger(k) ? TAU : TAU * 3;
}

function handWobble(angle, handDrawn, seed) {
  return (
    1 +
    handDrawn *
      (Math.sin(angle * 3.1 + seed * 1.7) * 0.55 +
        Math.cos(angle * 5.3 - seed * 0.9) * 0.45) +
    0.009 * Math.sin(angle * 11 + seed)
  );
}

function curvePoint(layer, R, seed, handDrawn, angle, q = 1) {
  const offset = layer.offset ?? 1.5;
  const amplitude = (layer.scale * R) / (offset + 1);
  const radial = (offset + q * Math.cos(layer.k * angle)) * handWobble(angle, handDrawn, seed);
  const a = angle + layer.rotation;
  return {
    x: Math.cos(a) * radial * amplitude,
    y: Math.sin(a) * radial * amplitude,
  };
}

function tangentAt(layer, R, seed, handDrawn, angle, q = 1) {
  const d = 0.0025;
  const a = curvePoint(layer, R, seed, handDrawn, angle - d, q);
  const b = curvePoint(layer, R, seed, handDrawn, angle + d, q);
  return Math.atan2(b.y - a.y, b.x - a.x);
}

function arcSamples(layer, R, seed, handDrawn, steps) {
  const period = periodFor(layer.k);
  const points = [];
  let total = 0;
  let previous = null;

  for (let i = 0; i <= steps; i += 1) {
    const angle = (i / steps) * period;
    const point = curvePoint(layer, R, seed, handDrawn, angle);
    if (previous) {
      total += Math.hypot(point.x - previous.x, point.y - previous.y);
    }
    points.push({ x: point.x, y: point.y, distance: total, angle });
    previous = point;
  }

  return { points, total };
}

function pointOnArc(arc, distance) {
  const { points, total } = arc;
  const target = distance * total;
  let low = 0;
  let high = points.length - 1;

  while (low < high - 1) {
    const mid = (low + high) >> 1;
    if (points[mid].distance < target) low = mid;
    else high = mid;
  }

  const a = points[low];
  const b = points[high];
  const span = b.distance - a.distance || 1;
  const t = clamp((target - a.distance) / span, 0, 1);
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    angle: a.angle + (b.angle - a.angle) * t,
  };
}

function makeTarget({
  x,
  y,
  tangent,
  layerIndex,
  layerCount,
  color,
  rng,
  R,
  ring,
  budVisible,
  spiralCore = false,
}) {
  const radius = Math.hypot(x, y);
  const theta = Math.atan2(y, x);
  const layerNorm = layerCount <= 1 ? 0.5 : layerIndex / (layerCount - 1);
  const openAngle = readableAngle(tangent);

  // In the bud each layer folds onto its own wrap, an upright egg around the
  // centre. Each wrap turns by its own offset and the words lie tangent to
  // it, so a wrap reads as a band of script rather than a knot of lines.
  const swirl = spiralCore ? 0.3 : 0.35 + layerIndex * 0.62;
  const phi = theta + swirl;
  const band = (rng() - 0.5) * 0.07 * R;
  const rx = ring.rx * R + band;
  const ry = ring.ry * R + band * 1.25;
  const taper = 0.82 + 0.18 * (Math.sin(phi) + 1) * 0.5;
  const tangentAngle = Math.atan2(ry * Math.cos(phi), -rx * Math.sin(phi));
  const bud = {
    x: Math.cos(phi) * rx * taper,
    y: Math.sin(phi) * ry,
    angle: readableAngle(tangentAngle + (rng() - 0.5) * 0.1),
  };

  return {
    layerIndex,
    layerNorm,
    core: spiralCore,
    color,
    x,
    y,
    radius,
    radiusNorm: radius / R,
    theta,
    openAngle,
    bud,
    budPresence: budVisible ? ring.alpha : 0.025,
    breathPhase: rng() * TAU,
    sizeFactor: spiralCore
      ? 0.62 + rng() * 0.1
      : (0.83 + layerNorm * 0.24) * (0.87 + rng() * 0.25),
  };
}

/** Picks `visibleCount` of `amount` words, spread evenly through the layer. */
function makeBudPicker(amount, visibleCount) {
  let index = 0;
  return () => {
    const before = Math.floor((index * visibleCount) / amount);
    const after = Math.floor(((index + 1) * visibleCount) / amount);
    index += 1;
    return after !== before;
  };
}

function addCoreTargets(targets, count, layerCount, rng, R, roseConfig) {
  const ring = roseConfig.budCore;
  const visibleCount = Math.max(1, Math.round(count * ring.show));
  const pickBud = makeBudPicker(count, visibleCount);
  const turns = 2.3;
  const inner = R * 0.014;
  const outer = R * 0.18;

  for (let i = 0; i < count; i += 1) {
    const t = count <= 1 ? 0 : (i + 0.5) / count;
    const theta = t * turns * TAU + 0.55 + (rng() - 0.5) * 0.06;
    const radius = inner + (outer - inner) * Math.pow(t, 0.92);
    const wobble = 1 + (rng() - 0.5) * 0.045;
    const x = Math.cos(theta) * radius * wobble;
    const y = Math.sin(theta) * radius * wobble;
    const tangent = theta + Math.PI / 2;

    targets.push(
      makeTarget({
        x,
        y,
        tangent,
        layerIndex: 0,
        layerCount,
        color: "crimson",
        rng,
        R,
        ring,
        budVisible: pickBud(),
        spiralCore: true,
      }),
    );
  }
}

/**
 * Builds the complete set of word targets for one viewport.
 * Coordinates are relative to the rose centre, in CSS pixels.
 */
export function buildRoseTargets({ count, R, roseConfig, rng }) {
  const targets = [];
  const layers = roseConfig.layers;
  const layerCount = layers.length;
  const coreCount = Math.max(14, Math.round(count * roseConfig.coreShare));
  addCoreTargets(targets, coreCount, layerCount, rng, R, roseConfig);

  const shareTotal = layers.reduce((sum, layer) => sum + layer.share, 0);
  const remaining = count - coreCount;
  let assigned = 0;

  layers.forEach((layer, layerIndex) => {
    const layerNorm = layerCount <= 1 ? 0.5 : layerIndex / (layerCount - 1);
    const isLast = layerIndex === layerCount - 1;
    const amount = isLast
      ? remaining - assigned
      : Math.round((remaining * layer.share) / shareTotal);
    assigned += amount;

    const ring = layer.bud;
    const pickBud = makeBudPicker(
      amount,
      Math.max(1, Math.round(amount * ring.show)),
    );
    const seed = 4.7 + layerIndex * 2.37;
    const period = periodFor(layer.k);
    const steps = Math.ceil((period / TAU) * 1500);
    const arc = arcSamples(layer, R, seed, roseConfig.handDrawn, steps);

    // A 5/3 curve winds through three turns, so it needs more of its words
    // on the edge to keep the petal silhouette unbroken.
    const edgeRatio = Number.isInteger(layer.k)
      ? 0.5 + (1 - layerNorm) * 0.08
      : 0.7;
    const edgeCount = Math.round(amount * edgeRatio);
    let created = 0;

    // Even samples by arc length: these draw the petal edges.
    for (let i = 0; i < edgeCount && arc.total > 0; i += 1) {
      const distance = (i + 0.5) / edgeCount;
      const point = pointOnArc(arc, distance);
      const tangent = tangentAt(
        layer,
        R,
        seed,
        roseConfig.handDrawn,
        point.angle,
      );
      targets.push(
        makeTarget({
          x: point.x,
          y: point.y,
          tangent,
          layerIndex,
          layerCount,
          color: layer.color,
          rng,
          R,
          ring,
          budVisible: pickBud(),
        }),
      );
      created += 1;
    }

    // Interior points follow the same rhodonea at a smaller radius, so the
    // petals have body rather than reading as wire outlines.
    let guard = 0;
    while (created < amount && guard < amount * 20) {
      guard += 1;
      const angle = rng() * period;
      const q = 0.42 + rng() * 0.58;
      const point = curvePoint(layer, R, seed, roseConfig.handDrawn, angle, q);
      const tangent = tangentAt(
        layer,
        R,
        seed,
        roseConfig.handDrawn,
        angle,
        q,
      );
      targets.push(
        makeTarget({
          x: point.x,
          y: point.y,
          tangent,
          layerIndex,
          layerCount,
          color: layer.color,
          rng,
          R,
          ring,
          budVisible: pickBud(),
        }),
      );
      created += 1;
    }
  });

  return targets;
}

/** Where a target sits during a given bloom amount (0 = bud, 1 = open). */
export function targetPositionAtBloom(target, layerBloom) {
  const p = clamp(layerBloom, 0, 1);
  const x = lerp(target.bud.x, target.x, p);
  const y = lerp(target.bud.y, target.y, p);
  return {
    x,
    y,
    angle: readableAngle(lerpAngle(target.bud.angle, target.openAngle, p)),
    radius: Math.hypot(x, y),
  };
}
