# Every Way I Love You

A quiet, cinematic second-anniversary piece. Forty ways to say “I love you” drift
across a dark room, gather into a closed rosebud, bloom into a rose made of
type, then whirl away into dust and leave a short serif message and a date.

One full-screen Canvas 2D artwork, one GSAP master timeline (~70 seconds), no
UI framework, no WebGL, and no runtime dependency besides GSAP.

## Run it locally

Requires Node 20 or newer.

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build in dist/
npm run preview   # serve the production build locally
```

On first load you get a black gate with `tap to begin`. Nothing animates and no
audio is created until you tap, so the browser's autoplay rules are never
tested.

## Make it yours

Everything adjustable lives in [`src/config.js`](src/config.js).

| What | Where |
| --- | --- |
| The message, date, and replay label | `ending.line1`, `ending.line2`, `ending.date`, `ending.replay` |
| The four phrases that glow gold | `featuredPhrases` (use any `id` from `PHRASES`) |
| Page title, meta description, OG copy | `title`, `description` (and the matching tags in `index.html`) |
| Gate wording | `gate.line`, `gate.preparationLine`, `gate.noteLabel` |
| Phase timings | `timings` |
| Word counts and fade levels | `counts`, `words` |
| Colours | `palette` |
| Rose shape, bud, petal layers | `rose` |
| Music file, volume, fade-in | `audio` |

The defaults are a placeholder for the two of you: edit `ending`, `date`, and
`featuredPhrases` before you deploy. When the ending lines change length, the
end card reflows on its own (`text-wrap: balance` and a width cap of 15–24
characters).

### The forty phrases

`PHRASES` holds the forty phrases, each with the typeface group that draws it
(`script`) and its reading direction (`dir`). The original list stopped at
thirty-seven, so Czech, Danish, and Afrikaans were added to reach forty. To
swap a phrase, change its `text`; keep the `id` if it is one of your
`featuredPhrases`.

### Music

- **With a file:** drop an MP3 at `public/music.mp3`. The build (or dev server
  start) detects the file, and before the gate appears the app confirms it is
  served as audio. If so, the file loops and fades in from the tap. Restart
  `npm run dev` after adding the file so the dev server notices it.
- **Without a file:** nothing 404s. The app silently starts its generative
  Web Audio pad instead: a warm, slowly breathing chord (D major, five voices,
  a detuned triangle, a low-pass filter, and a synthetic reverb tail).
- The round speaker control mutes and unmutes either source. `?skip` and
  `?t=` start muted; tapping the speaker unmutes and starts audio.

If you prefer to ship no MP3 at all, leave `audio.src` empty (`""`) to skip the
check entirely.

## URL parameters

| Parameter | Effect |
| --- | --- |
| `?skip` | Bypass the gate and land on the finished end card, silently |
| `?t=44` | Start the timeline at 44 seconds and keep playing |
| `?t=44&pause` | Hold the frame at 44 seconds (for screenshots or inspection) |
| `?t=abc` | Not a number, so the gate plays as normal |

`t` is clamped to the timeline. These are handy for checking a specific frame
without waiting a minute. `?t=63` plays on into the finished end card.

## How it works

- **`src/main.js`** builds the GSAP master timeline, wires the gate, sound
  control, end card, and replay, pauses on tab hide, and runs the frame loop
  through `gsap.ticker`.
- **`src/scene.js`** draws one frame per tick: a low glow, a barely-there petal
  wash, whirl dust, the words, and ambient motes. The words are pre-rendered
  sprites, not `fillText` calls per frame.
- **`src/rose.js`** generates the rose targets. Six petal layers use rhodonea
  curves (`k = 3`, `2`, and `5/3`, with `5/3` needing three turns) lifted by an
  `offset` so they become rings of petals instead of one collapsed spirograph.
  Words are sampled along arc length for the edges and inside the petals for
  body, then rotated to each petal's tangent and flipped so none are upside
  down. For the closed bud, the same words fold onto concentric egg-shaped
  wraps; only a share of each layer stays lit so the bud reads as a bud.
- **`src/sprites.js`** renders each phrase once per colour role into an
  offscreen canvas at 2x, sized from real text metrics.
- **`src/fonts.js`** loads Cormorant Garamond and only the Google Noto Serif
  subsets each script actually needs (via `text=`), waits for them with
  timeouts, and skips any phrase whose glyphs failed to load rather than
  showing tofu.
- **`src/audio.js`** is the file-plus-pad soundtrack described above.
- **`src/noise.js`** holds the seeded RNG, value noise/fbm, and easing helpers.

### Timeline

The normal timeline is 70 seconds. The labels are added from `config.timings`:

| Label | Default time | What happens |
| --- | --- | --- |
| `drift` | 0 s | Forty phrases fade in one by one, then multiply toward 460 (desktop), 360 (tablet), or 280 (mobile) words |
| `gather` | 12 s | Words curve in toward the centre along individual arcs and settle with a brief shimmer |
| `rose` | 26 s | Closed bud held until 32 s; the bud is woven from concentric wraps of script |
| `bloom` | 32 s | Layers open from the inside out, finishing at 43 s; the full rose is held until 45.5 s |
| `whirl` | 45.5 s | Words spiral outward, shrink, and dissolve into dust |
| `end` | 58 s | Dust settles; the serif message, date, and replay control fade in from 59.6 s |

The end-card fade-in times are `timings.line1At`, `line2At`, `dateAt`, and
`replayAt`, so you can retime them without touching `main.js`.

### Behaviour worth knowing

- **Reduced motion:** with `prefers-reduced-motion: reduce`, the drift, bloom,
  and whirl are skipped. The finished rose fades up, holds, and hands over to
  the end card in about 24 seconds.
- **Resolution:** the canvas backing store is capped at device pixel ratio 2,
  so a 3x phone does not pay for a 3x canvas.
- **Low frame rate:** if the rolling frame time stays above ~20 ms for over two
  seconds during the main act, the word count drops by 40 (down to a floor of
  180, at most twice) and the rose re-lays out. It never restarts the
  timeline.
- **Resize and rotation:** the canvas, rose targets, petal paths, and word
  positions are recomputed in place, preserving the current timeline time.
- **Hidden tab:** the timeline pauses and audio suspends; both resume when the
  tab is visible again.
- **Accessibility:** the canvas is `aria-hidden`; the end card is real text and
  is announced once through a polite live region when it appears; the gate,
  mute, and replay controls are real buttons with labels and focus outlines.
  Without JavaScript, a `<noscript>` message is shown.

## Project layout

```
index.html          meta, gate, canvas, end card, noscript
src/
  main.js           timeline, UI, input, query params
  config.js         every tunable and all forty phrases
  scene.js          Canvas 2D renderer
  rose.js           rose geometry, bud wraps, bloom interpolation
  sprites.js        pre-rendered word sprites
  fonts.js          subset font loading and tofu guard
  audio.js          /music.mp3 with generative pad fallback
  noise.js          seeded RNG, noise, easing
  style.css         gate, chrome, end card, grain, vignette
public/
  favicon.svg       rose mark
  og.jpg            1200x630 share image, captured at full bloom
  music.mp3         optional; add your own
vercel.json         static caching headers for mp3, woff2, svg, jpg
```

`og.jpg` can be regenerated any time by opening `?t=44.6&pause` in a
1200x630 viewport and capturing the canvas (the chrome hidden). The Open Graph
URLs in `index.html` point at the live site
(`https://madam-puce.vercel.app/og.jpg`); if you move to a custom domain, update
`og:url`, `og:image`, `twitter:image`, and the canonical link to match.

## Live

<https://madam-puce.vercel.app/>

That deployment was made with the Vercel CLI against the Vercel account for
`dikhyantsatpathy@gmail.com`; the repository is
<https://github.com/supriya-337/every-way-i-love-you>. Auto-deploy on push is
not connected yet, so after an edit run `vercel deploy --prod`.

## Deploy to Vercel

The project is a plain static Vite build. `vercel.json` only adds long-lived
cache headers for audio, fonts, SVG, and the share image; no rewrites or server
functions are needed.

### Option A: Git (recommended)

1. Create a repository on GitHub and push this folder:

   ```bash
   git remote add origin https://github.com/<you>/<repo>.git
   git push -u origin main
   ```

2. Open [vercel.com/new](https://vercel.com/new) and import that repository
   (for this repo: <https://vercel.com/new/import?s=https://github.com/supriya-337/every-way-i-love-you>).
3. Accept the defaults Vercel detects: framework preset **Vite**, build command
   `npm run build`, output directory `dist`, install command `npm install`.
4. Click **Deploy**. Every later push to the main branch redeploys
   automatically.

### Option B: CLI

```bash
npm install -g vercel
vercel          # first deploy, preview URL
vercel --prod   # production URL
```

Both routes use the same Node 20+ environment. The build output is only static
files plus `vercel.json`.

### After the first deploy

- Check the site on a phone with sound on: tap the gate, let the first few
  seconds play, and confirm the speaker control mutes and unmutes.
- Run `/?skip` to check the end card and the replay button on a real device.
- Share the link in a chat app once to confirm the OG image resolves; the head
  tags already use the absolute `https://madam-puce.vercel.app/og.jpg`.
- To use your own music, put the MP3 at `public/music.mp3`, push, and confirm
  the file loads in the Network tab instead of the pad starting.

## Notes

- Fonts are loaded from Google Fonts (Cormorant Garamond and Noto Serif
  subsets, all under the SIL Open Font License). If Google Fonts is blocked or
  slow, the piece falls back to system serif faces for whatever loads and skips
  phrases whose glyphs never arrive rather than showing missing-glyph boxes.
- All timings, counts, colours, and copy are in `src/config.js`; the README's
  numbers describe the shipped defaults.
