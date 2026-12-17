import gsap from "gsap";
import "./style.css";
import { config, PHRASES } from "./config.js";
import { prepareFonts } from "./fonts.js";
import { Scene } from "./scene.js";
import { Soundtrack } from "./audio.js";
import {
  anniversaryCountdown,
  describeCountdown,
  formatCountdown,
} from "./countdown.js";

const dom = {
  canvas: document.querySelector("#stage"),
  gate: document.querySelector("#gate"),
  gateLabel: document.querySelector("#gate-label"),
  gateNote: document.querySelector("#gate-note"),
  chrome: document.querySelector("#chrome"),
  mute: document.querySelector("#mute"),
  endcard: document.querySelector("#endcard"),
  line1: document.querySelector("#end-line-1"),
  line2: document.querySelector("#end-line-2"),
  date: document.querySelector("#end-date"),
  count: document.querySelector("#end-count"),
  countLabel: document.querySelector("#end-count-label"),
  countValue: document.querySelector("#end-count-value"),
  replay: document.querySelector("#replay"),
  live: document.querySelector("#live"),
  title: document.querySelector("#page-title"),
  heading: document.querySelector("#page-heading"),
  description: document.querySelector('meta[name="description"]'),
  ogTitle: document.querySelector('meta[property="og:title"]'),
  ogDescription: document.querySelector('meta[property="og:description"]'),
  themeColor: document.querySelector('meta[name="theme-color"]'),
};

const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const state = {
  reducedAlpha: 0,
};

let scene;
let sound;
let master;
let ready = false;
let started = false;
let endVisible = false;
let endAnnounced = false;
let endStartTime = config.timings.endStart;
let replayAtTime = config.timings.replayAt;
let qualityDrops = 0;
let frameAverage = 16.7;
let qualityClock = 0;
let wasPlaying = false;

const END_CARD_DURATIONS = [1.7, 1.5, 1.2, 1.0, 0.9];
const REDUCED_END_OFFSETS = [0, 1.55, 3.1, 4.25, 5.2];
let counterKey = "";

function setMeta() {
  document.title = config.title;
  dom.title.textContent = config.title;
  dom.heading.textContent = config.title;
  dom.description.setAttribute("content", config.description);
  dom.ogTitle.setAttribute("content", config.title);
  dom.ogDescription.setAttribute("content", config.description);
  dom.themeColor.setAttribute("content", config.palette.ground);
}

function fillCopy() {
  dom.gateLabel.textContent = config.gate.preparationLine;
  dom.gateNote.textContent = config.gate.noteLabel;
  dom.line1.textContent = config.ending.line1;
  dom.line2.textContent = config.ending.line2;
  dom.date.textContent = config.ending.date;
  dom.replay.textContent = config.ending.replay;
  updateCounter(true);
}

/**
 * Refreshes the anniversary counter from the real clock in IST. Runs on a
 * light interval and only touches the DOM when a displayed value changes.
 */
function updateCounter(force = false) {
  const count = anniversaryCountdown(new Date(), config.anniversary);
  const key = `${count.mode}:${count.year}:${count.days}:${count.hours}:${count.minutes}:${count.seconds}`;
  if (!force && key === counterKey) return;
  counterKey = key;
  const today = count.mode === "today";
  dom.countLabel.textContent = today
    ? config.anniversary.todayLabel
    : config.anniversary.countdownLabel;
  dom.countValue.textContent = today
    ? config.anniversary.todayValue
    : formatCountdown(count);
}

function resetEndcard() {
  gsap.set([dom.line1, dom.line2, dom.date, dom.count, dom.replay], {
    autoAlpha: 0,
    y: 18,
    filter: "blur(6px)",
  });
  dom.replay.style.pointerEvents = "none";
  dom.endcard.classList.remove("is-active");
  dom.endcard.setAttribute("aria-hidden", "true");
  endVisible = false;
  endAnnounced = false;
}

function addEndCardTweens(timeline, times, reduced = false) {
  const distance = reduced ? 0 : 18;
  const blur = reduced ? 0 : 6;
  const elements = [dom.line1, dom.line2, dom.date, dom.count, dom.replay];

  elements.forEach((element, index) => {
    timeline.fromTo(
      element,
      { autoAlpha: 0, y: distance, filter: `blur(${blur}px)` },
      {
        autoAlpha: 1,
        y: 0,
        filter: "blur(0px)",
        duration: END_CARD_DURATIONS[index],
        ease: "power2.out",
        immediateRender: true,
      },
      times[index],
    );
  });
}

function buildTimeline() {
  const reduced = motionQuery.matches;
  const timings = config.timings;
  scene.setReduced(reduced);

  if (reduced) {
    // No drift, no bloom, no whirl: the finished rose fades up, holds, then
    // hands over to the words. Short enough to sit through politely.
    endStartTime = 16.2;
    const firstLine = endStartTime + 0.4;
    replayAtTime = firstLine + REDUCED_END_OFFSETS[REDUCED_END_OFFSETS.length - 1];
    master = gsap.timeline({
      paused: true,
      defaults: { ease: "sine.inOut" },
    });
    master.to(state, { reducedAlpha: 1, duration: 2.4 }, 0.35);
    master.to({}, { duration: timings.reducedEnd, ease: "none" }, 0);
    addEndCardTweens(
      master,
      REDUCED_END_OFFSETS.map((offset) => firstLine + offset),
      true,
    );
    master.to(state, { reducedAlpha: 0, duration: 2.0 }, firstLine + 0.2);
  } else {
    endStartTime = timings.endStart;
    replayAtTime = timings.replayAt;
    master = gsap.timeline({
      paused: true,
      defaults: { ease: "sine.inOut" },
    });
    master.to({}, { duration: timings.duration, ease: "none" }, 0);
    master.addLabel("drift", timings.driftStart);
    master.addLabel("gather", timings.gatherStart);
    master.addLabel("rose", timings.gatherEnd);
    master.addLabel("bloom", timings.bloomStart);
    master.addLabel("whirl", timings.whirlStart);
    master.addLabel("end", timings.endStart);
    addEndCardTweens(
      master,
      [
        timings.line1At,
        timings.line2At,
        timings.dateAt,
        timings.countAt,
        timings.replayAt,
      ],
      false,
    );
  }

  master.eventCallback("onUpdate", updateEndState);
  master.eventCallback("onComplete", () => {
    updateEndState();
  });
}

function showChrome() {
  dom.chrome.classList.add("is-visible");
}

function updateMuteUi() {
  dom.mute.classList.toggle("is-muted", sound ? sound.muted : true);
  dom.mute.setAttribute(
    "aria-label",
    sound && !sound.muted ? "Mute sound" : "Unmute sound",
  );
}

function revealGate() {
  ready = true;
  dom.gateLabel.textContent = config.gate.line;
  dom.gate.removeAttribute("aria-busy");
  dom.gate.disabled = false;
  dom.gate.classList.add("is-ready");
  updateMuteUi();
  handleQuery();
}

function begin() {
  if (!ready || started) return;
  started = true;
  document.body.classList.add("has-started");
  showChrome();

  // Still inside the click, so the browser lets the audio start.
  sound.start();

  gsap.to(dom.gate, {
    autoAlpha: 0,
    duration: motionQuery.matches ? 0.4 : 1.25,
    ease: "sine.inOut",
    onComplete: () => {
      dom.gate.hidden = true;
    },
  });

  master.play(0);
}

/**
 * Used by `?skip`, `?t=` and `?t=&pause`. The gate never appears and the
 * sound starts muted so the browser's autoplay rules are never tested.
 */
function startWithoutGate(time, { pause = false } = {}) {
  if (!ready) return;
  started = true;
  document.body.classList.add("has-started", "is-auto-start");
  dom.gate.hidden = true;
  showChrome();
  sound.muted = true;
  updateMuteUi();
  master.time(time);
  updateEndState();
  if (pause) {
    master.pause();
  } else {
    master.play();
  }
}

function updateEndState() {
  if (!master) return;
  const time = master.time();
  const shouldShow = time >= endStartTime + 1.1;

  if (shouldShow !== endVisible) {
    endVisible = shouldShow;
    dom.endcard.classList.toggle("is-active", shouldShow);
    dom.endcard.setAttribute("aria-hidden", shouldShow ? "false" : "true");
    if (shouldShow && !endAnnounced) {
      const count = anniversaryCountdown(new Date(), config.anniversary);
      dom.live.textContent = `${config.ending.line1}. ${config.ending.line2} ${config.ending.date}. ${describeCountdown(count)}`;
      endAnnounced = true;
    }
  }

  // The button is invisible until its own line arrives, so it must not be
  // clickable before then either.
  const replayPointer =
    shouldShow && time >= replayAtTime ? "auto" : "none";
  if (dom.replay.style.pointerEvents !== replayPointer) {
    dom.replay.style.pointerEvents = replayPointer;
  }
}

function handleQuery() {
  const params = new URLSearchParams(window.location.search);
  if (params.has("skip")) {
    startWithoutGate(config.timings.duration - 0.08, { pause: true });
    return;
  }
  if (params.has("t")) {
    const raw = Number.parseFloat(params.get("t"));
    if (Number.isFinite(raw)) {
      const time = Math.min(
        config.timings.duration - 0.05,
        Math.max(0, raw),
      );
      startWithoutGate(time, { pause: params.has("pause") });
    }
  }
}

async function toggleSound() {
  if (!sound.started) {
    await sound.start();
    sound.setMuted(false);
    dom.mute.classList.remove("is-muted");
    dom.mute.setAttribute("aria-label", "Mute sound");
    return;
  }
  sound.setMuted(!sound.muted);
  updateMuteUi();
}

function replay() {
  if (!master) return;
  resetEndcard();
  state.reducedAlpha = 0;
  scene.setReducedAlpha(0);
  dom.endcard.classList.remove("is-active");
  dom.endcard.setAttribute("aria-hidden", "true");
  if (!sound.started) {
    sound.muted = true;
    updateMuteUi();
  }
  master.restart();
  started = true;
  document.body.classList.remove("is-auto-start");
  showChrome();
}

function onVisibilityChange() {
  if (!master) return;
  if (document.hidden) {
    wasPlaying = master.isActive();
    if (wasPlaying) master.pause();
    sound.suspend();
  } else if (wasPlaying) {
    wasPlaying = false;
    master.play();
    sound.resume();
  } else {
    sound.resume();
  }
}

function handleResize() {
  if (!scene) return;
  scene.resize();
}

function watchPerformance(deltaMs, time) {
  if (!started || motionQuery.matches || document.hidden) return;
  if (time < 0.2 || time > config.timings.endStart - 0.5) return;
  frameAverage = frameAverage * 0.94 + deltaMs * 0.06;
  qualityClock += deltaMs;
  if (qualityClock < 2400) return;
  qualityClock = 0;
  if (frameAverage > 20.5 && qualityDrops < 2) {
    if (scene.reduceQuality()) qualityDrops += 1;
  }
}

function frame(_time, deltaMs) {
  if (!ready || !scene) return;
  if (document.hidden) return;
  const timelineTime = master ? master.time() : 0;
  scene.setReducedAlpha(state.reducedAlpha);
  scene.tick(deltaMs || 16.7, timelineTime, {
    reduced: motionQuery.matches,
  });
  updateEndState();
  watchPerformance(deltaMs || 16.7, timelineTime);
}

async function boot() {
  setMeta();
  fillCopy();
  resetEndcard();

  scene = new Scene(dom.canvas);
  sound = new Soundtrack();
  updateMuteUi();

  const fontTask = prepareFonts().catch(() => []);
  const audioTask = sound.preflight().catch(() => {});

  const [unsupported] = await Promise.all([fontTask, audioTask]);
  const available = PHRASES.filter((phrase) => !unsupported.includes(phrase.id));

  scene.prepare(available);
  buildTimeline();
  resetEndcard();

  if (motionQuery.matches) {
    scene.setReducedAlpha(0);
    scene.setReduced(true);
  }

  gsap.ticker.add(frame);
  // Keeps the countdown honest even if the tab slept through midnight IST.
  updateCounter(true);
  window.setInterval(updateCounter, 250);
  revealGate();

  // Development-only probe used by the browser QA scripts. Vite strips it
  // from production builds.
  if (import.meta.env.DEV) {
    window.__piece = {
      scene,
      sound,
      get master() {
        return master;
      },
    };
  }
}

dom.gate.addEventListener("click", () => {
  if (!ready) return;
  begin();
});

dom.mute.addEventListener("click", () => {
  toggleSound();
});

dom.replay.addEventListener("click", () => {
  replay();
});

document.addEventListener("visibilitychange", onVisibilityChange);
window.addEventListener("resize", handleResize, { passive: true });
window.addEventListener("orientationchange", () => {
  window.setTimeout(handleResize, 120);
});

if (motionQuery.addEventListener) {
  motionQuery.addEventListener("change", () => {
    if (!started) {
      buildTimeline();
      scene.setReduced(motionQuery.matches);
    }
  });
}

boot().catch((error) => {
  void error;
  dom.gate.classList.add("has-failed");
  dom.gateLabel.textContent =
    "This piece needs a browser with Canvas 2D and JavaScript enabled.";
  dom.gate.removeAttribute("aria-busy");
  dom.gate.classList.add("is-ready");
  dom.gateNote.textContent = "";
  dom.gate.disabled = true;
});
