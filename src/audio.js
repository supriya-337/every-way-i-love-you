import gsap from "gsap";
import { config } from "./config.js";

const DEFAULT_SRC = "/music.mp3";

/**
 * Tries the optional /music.mp3 first. If there is no file (or it cannot
 * play), a small generative pad takes over. All audio starts on a gesture.
 */
export class Soundtrack {
  constructor() {
    this.started = false;
    this.muted = false;
    this.mode = null;
    this.audio = null;
    this.context = null;
    this.master = null;
    this.padStarted = false;
    this.startPromise = null;
    this.musicAvailable = false;
  }

  /**
   * This runs before the gate is revealed. Checking for a file here, rather
   * than inside the tap handler, keeps the first play inside the browser's
   * user-gesture window.
   */
  async preflight() {
    const src = config.audio.src;
    if (!src) return;
    // The default file is detected when the bundle is built. If it is absent,
    // skip the probe so production never logs a 404 for it. A custom URL, or
    // dev where the missing file is answered by the SPA fallback, still probes.
    if (src === DEFAULT_SRC && !__MUSIC_FILE__ && !import.meta.env.DEV) return;
    try {
      const response = await fetch(config.audio.src, {
        method: "HEAD",
        cache: "no-store",
      });
      const type = response.headers.get("content-type") || "";
      this.musicAvailable = response.ok && type.startsWith("audio/");
    } catch {
      this.musicAvailable = false;
    }
  }

  async start() {
    if (this.startPromise) return this.startPromise;
    this.started = true;
    this.startPromise = this.#begin();
    return this.startPromise;
  }

  async #begin() {
    if (this.musicAvailable && (await this.#startFile())) {
      if (this.muted) this.setMuted(true, 0);
      return;
    }
    this.#startPad();
    if (this.muted) this.setMuted(true, 0);
  }

  async #startFile() {
    try {
      const audio = new Audio(config.audio.src);
      audio.loop = true;
      audio.preload = "auto";
      audio.volume = 0;
      await audio.play();
      this.audio = audio;
      this.mode = "file";
      const target = this.muted ? 0 : config.audio.volume;
      gsap.to(audio, {
        volume: target,
        duration: config.audio.fadeIn,
        ease: "sine.out",
      });
      return true;
    } catch {
      return false;
    }
  }

  #startPad() {
    if (this.padStarted) return;
    this.padStarted = true;

    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;

    const context = new AudioContext();
    this.context = context;
    this.mode = "pad";
    // Normally created inside the tap, but if a music file failed to play
    // first this can land outside the gesture window; ask to resume anyway.
    if (context.state === "suspended") {
      context.resume().catch(() => {});
    }

    const master = context.createGain();
    master.gain.value = 0;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 620;
    filter.Q.value = 0.65;

    const reverb = context.createConvolver();
    reverb.buffer = this.#impulse(context, 3.4);

    const dry = context.createGain();
    const wet = context.createGain();
    dry.gain.value = 0.72;
    wet.gain.value = 0.34;

    filter.connect(dry);
    dry.connect(master);
    filter.connect(reverb);
    reverb.connect(wet);
    wet.connect(master);
    master.connect(context.destination);

    this.master = master;

    const chord = [73.42, 110.0, 146.83, 174.61, 261.63];
    const voices = [
      { type: "sine", gain: 0.12, detune: -4 },
      { type: "triangle", gain: 0.055, detune: 3 },
      { type: "sine", gain: 0.085, detune: 6 },
      { type: "sine", gain: 0.06, detune: -7 },
      { type: "sine", gain: 0.03, detune: 2 },
    ];

    const output = context.createGain();
    output.gain.value = 0.075;
    output.connect(filter);

    chord.forEach((frequency, index) => {
      const voice = voices[index];
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = voice.type;
      oscillator.frequency.value = frequency;
      oscillator.detune.value = voice.detune;
      gain.gain.value = voice.gain;
      oscillator.connect(gain);
      gain.connect(output);

      const lfo = context.createOscillator();
      const lfoGain = context.createGain();
      lfo.type = "sine";
      lfo.frequency.value = 0.035 + index * 0.013;
      lfoGain.gain.value = voice.gain * 0.45;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);

      oscillator.start();
      lfo.start();
    });

    const filterLfo = context.createOscillator();
    const filterDepth = context.createGain();
    filterLfo.type = "sine";
    filterLfo.frequency.value = 0.045;
    filterDepth.gain.value = 170;
    filterLfo.connect(filterDepth);
    filterDepth.connect(filter.frequency);
    filterLfo.start();

    const now = context.currentTime;
    const target = this.muted ? 0 : 0.22;
    master.gain.setValueAtTime(0, now);
    master.gain.linearRampToValueAtTime(target, now + config.audio.fadeIn);
  }

  #impulse(context, seconds) {
    const length = Math.floor(context.sampleRate * seconds);
    const buffer = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel += 1) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.8);
      }
    }
    return buffer;
  }

  setMuted(muted, fade = 0.5) {
    this.muted = muted;
    if (this.audio) {
      gsap.to(this.audio, {
        volume: muted ? 0 : config.audio.volume,
        duration: fade,
        ease: "sine.out",
      });
    }
    if (this.master && this.context) {
      const now = this.context.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(this.master.gain.value, now);
      this.master.gain.linearRampToValueAtTime(
        muted ? 0 : 0.22,
        now + Math.max(0.08, fade),
      );
    }
  }

  async suspend() {
    if (this.audio) this.audio.pause();
    if (this.context && this.context.state === "running") {
      try {
        await this.context.suspend();
      } catch {
        // A suspended context is a nicety, never a requirement.
      }
    }
  }

  async resume() {
    if (this.audio && !this.muted && this.started) {
      try {
        await this.audio.play();
      } catch {
        // The next gesture can try again.
      }
    }
    if (this.context && this.context.state === "suspended") {
      try {
        await this.context.resume();
      } catch {
        // Ignore a browser's autoplay protectiveness.
      }
    }
  }
}
