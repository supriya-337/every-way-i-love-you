# Every Way I Love You

A quiet, cinematic second-anniversary piece. A hundred and sixty-three ways to
say “I love you”, from twenty-nine writing systems, drift across a dark room,
gather into a closed rosebud, bloom into a layered three-dimensional rose made
entirely of sentences — every petal is written with the phrases and clipped by
its outline, like ASCII art — then let go into rising dust and leave a short
serif message, a date, and a live countdown. Ten gold “I love you”s and ten
gold “मुझे तुमसे प्यार है”s are printed upright onto the front petals as the
rose opens, so she can read every one, and lift away when it lets go.

One full-screen Canvas 2D artwork, one GSAP master timeline (50 seconds), no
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

Everything adjustable lives in [`src/config.js`](src/config.js). The shipped
defaults are already personalised: the message addresses **madam sahiba**
(Supriya Mandal), the date is **18 December 2024**, and ten gold copies each of
“I love you” (English) and “मुझे तुमसे प्यार है” (Hindi) are seated on the front
petals.

| What | Where |
| --- | --- |
| The message, date, and replay label | `ending.line1`, `ending.line2`, `ending.date`, `ending.replay` |
| The anniversary counter | `anniversary` (month, day, start year, IST offset, labels) |
| The phrases that glow gold, and how many copies of each | `featuredPhrases`, `words.featuredCount` (use any `id` from `PHRASES`) |
| Page title, meta description, OG copy | `title`, `description` (and the matching tags in `index.html`) |
| Gate wording | `gate.line`, `gate.preparationLine`, `gate.noteLabel` |
| Phase timings | `timings` |
| Word counts and fade levels | `counts`, `words` |
| Colours | `palette` |
| Rose shape, bud, petal layers | `rose` |
| Music file, volume, fade-in | `audio` |

When the ending lines change length, the end card reflows on its own
(`text-wrap: balance` and a width cap of 15–24 characters).

### The anniversary counter

Under the date, the end card shows a live countdown computed from the viewer's
clock in **IST (UTC+05:30, no daylight saving)** by `src/countdown.js`:

- **Before 18 December:** `the day returns in` followed by the time left to
  midnight at the start of the 18th, e.g. `12 days · 06 : 41 : 09`, or
  `06 : 41 : 09` during the last day.
- **On 18 December (IST):** switches to `today is the day` / `18 december`.
- **From 00:00 on 19 December (IST):** retargets the next year's 18 December
  and counts down again (`364 days · 00 : 00 : 00` and falling).

It refreshes four times a second but only touches the DOM when a displayed
value changes, so it never competes with the canvas loop. The ticking text is
`aria-hidden`; the live region announces the count once when the card appears
(“1 day to go.” / “Today is the day.”). All strings and the date live in
`config.anniversary`.

### The phrases

`PHRASES` holds 163 phrases from around the world, each with the typeface group
that draws it (`script`) and its reading direction (`dir`). There are 112 Latin
phrases plus 28 other scripts: Cyrillic, Greek, Arabic (Arabic, Persian, Urdu,
Pashto, Sorani Kurdish), Hebrew (Hebrew, Yiddish), Devanagari (Hindi, Marathi,
Nepali, Sanskrit, Bhojpuri), Bengali (Bengali, Assamese), Odia, Gurmukhi,
Gujarati, Tamil, Telugu, Kannada, Malayalam, Sinhala, Tibetan, Han (simplified
and traditional), Japanese, Hangul, Thai, Lao, Khmer, Myanmar, Georgian,
Armenian, Ethiopic, Cherokee, and Canadian Aboriginal syllabics.

To swap or add a phrase, add `{ id, text, script, dir }` to `PHRASES`. Use an
existing `script` (see `SCRIPT_FONTS` at the bottom of `config.js`) or add one
with a Google Fonts family in its `google` field; fonts are fetched per script
with `text=` so only the glyphs actually used are downloaded. Right-to-left
languages need `dir: "rtl"`. Everything else — the drift, the bud, the rose,
the whirl — re-balances automatically, because every phrase appears once in the
drift before the word count multiplies.

### Music

- **With a file:** drop an MP3 at `public/music.mp3` (one is already there).
  The build (or dev server start) detects the file, and before the gate appears
  the app confirms it is served as audio. If so, the file loops and fades in
  from the tap, and the sound control toggles it. Restart `npm run dev` after
  swapping the file.
- **Without a file:** nothing 404s. The build skips the probe, and the app
  silently starts its generative Web Audio pad instead: a warm, slowly
  breathing chord (D major, five voices, a detuned triangle, a low-pass filter,
  and a synthetic reverb tail).
- The round speaker control mutes and unmutes either source. `?skip` and
  `?t=` start muted; tapping the speaker unmutes and starts audio.

## URL parameters

| Parameter | Effect |
| --- | --- |
| `?skip` | Bypass the gate and land on the finished end card, silently |
| `?t=27` | Start the timeline at 27 seconds and keep playing |
| `?t=27&pause` | Hold the frame at 27 seconds, the full bloom (for screenshots or inspection) |
| `?t=abc` | Not a number, so the gate plays as normal |

`t` is clamped to the timeline. These are handy for checking a specific frame
without waiting a minute. `?t=45` plays on into the finished end card.

## How it works

- **`src/main.js`** builds the GSAP master timeline, wires the gate, sound
  control, end card, counter, and replay, pauses on tab hide, and runs the
  frame loop through `gsap.ticker`.
- **`src/scene.js`** draws one frame per tick: a low glow, bokeh, the written
  rose, the release dust, the gold declarations, and ambient motes. Passing
  phrases drift, spiral gently into the bud and vanish there; the featured
  declarations print onto their petals as the flower opens and lift off
  upward when it lets go. The words are pre-rendered sprites, not `fillText`
  calls per frame.
- **`src/rose.js`** builds a procedural 3D rose: 48 petals (36 on phones)
  placed by the golden angle, each a cupped, rounded sheet sampled on a
  `(u, v)` grid, projected through a shallow perspective camera and painted
  back to front. The camera starts almost level with the closed bud and rises
  as the flower opens, so the spiral heart turns up toward the viewer; petals
  unfurl from the outside in. While closed, each petal lies on the surface of
  an egg and wraps around it, which is what makes the bud a smooth rounded
  bud instead of a cone.
- **The rose is written, not filled.** The shaded rose is painted offscreen in
  `#buildAscii` at five moments of the bloom purely as a colour-and-silhouette
  source: rows of **all 163 phrases** are written over the whole box in tight,
  staggered lines, cut to the rose outline, and filled with the rose's own
  colours and shading. Each snapshot is then laid over a dim (38%) copy of
  itself, so the gaps between the lines stay deep red velvet instead of black
  and the petal layers read from a distance. The result is a red rose that,
  close up, is nothing but sentences — and each frame draws one cached snapshot
  (cross-faded between two during the bloom), so the animation stays smooth.
- **The 20 featured declarations** (ten “I love you”, ten “मुझे तुमसे प्यार है”)
  are seated separately by `#pickSpecialSeats` in `scene.js`: front-facing
  petals only, measured at full bloom, upright, over a soft dark halo bed, and
  greedily de-overlapped so they stay readable on top of the written petals.
- **`src/sprites.js`** renders each phrase once per colour role into an
  offscreen canvas at 2x, sized from real text metrics — 815 sprites for 163
  phrases, plus a crisp white `mask` sprite per phrase that stencils the
  typographic rose; all sprites are painted behind the gate before
  `tap to begin` appears (about two seconds), so nothing is ever drawn lazily
  mid-animation.
- **`src/fonts.js`** loads Cormorant Garamond and only the Google Noto subsets
  each script actually needs (via `text=`), waits for them with timeouts, and
  skips any phrase whose glyphs failed to load rather than showing tofu.
- **`src/countdown.js`** is the pure IST anniversary-countdown maths described
  above.
- **`src/audio.js`** is the file-plus-pad soundtrack described above.
- **`src/noise.js`** holds the seeded RNG, value noise/fbm, and easing helpers.

### Timeline

The normal timeline is 50 seconds. The labels are added from `config.timings`:

| Label | Default time | What happens |
| --- | --- | --- |
| `drift` | 0 s | All 163 phrases fade in by ~6 s, then multiply toward 460 (desktop), 360 (tablet), or 280 (mobile) words |
| `gather` | 7.5 s | Each phrase curls inward and is absorbed at the bud's rim, fading into it; the closed, rounded bud is formed by 14.5 s |
| `rose` | 14.5 s | Closed bud held alone until 18 s |
| `bloom` | 18 s | Petals open from the outside in until 25.6 s; as each petal opens, its gold declaration is printed onto it upright (no flying in from the margins); full rose held until 29.5 s |
| `whirl` | 29.5 s | The rose dims with a slow quarter-turn; the gold declarations lift straight up off their petals and fade while dust rises gently, all settled by 36.5 s |
| `end` | 38 s | Dust settles; message, date, counter, and replay fade in from 39.2 s, last at 43.5 s |

The end-card fade-in times are `timings.line1At`, `line2At`, `dateAt`,
`countAt`, and `replayAt`, so you can retime them without touching `main.js`.

### Behaviour worth knowing

- **Reduced motion:** with `prefers-reduced-motion: reduce`, the drift, bloom,
  and whirl are skipped. The finished 3D rose fades up with the gold phrases
  upright on it, holds, and hands over to the end card in about 22.5 seconds.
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
  main.js           timeline, UI, input, counter tick, query params
  config.js         every tunable, all 163 phrases, script fonts
  countdown.js      IST anniversary counter maths and formatting
  scene.js          Canvas 2D renderer
  rose.js           3D petal model, bud egg surface, projection, word seats
  sprites.js        pre-rendered word sprites
  fonts.js          subset font loading and tofu guard
  audio.js          /music.mp3 with generative pad fallback
  noise.js          seeded RNG, noise, easing
  style.css         gate, chrome, end card, counter, grain, vignette
public/
  favicon.svg       rose mark
  og.jpg            1200x630 share image, captured at full bloom
  music.mp3         the song; loops and fades in from the tap
vercel.json         static caching headers for mp3, woff2, svg, jpg
```

`og.jpg` can be regenerated any time by opening `?t=27&pause` in a
1200x630 viewport and capturing the canvas (the chrome hidden). The Open Graph
URLs in `index.html` point at the live site
(`https://madam-ji-18.vercel.app/og.jpg`); if you move to a custom domain,
update `og:url`, `og:image`, `twitter:image`, and the canonical link to match.

## Live

<https://madam-ji-18.vercel.app/>

A domain label cannot contain an underscore, so “madam_ji” is live as
`madam-ji-18.vercel.app` (`madam-ji.vercel.app` and `madamji.vercel.app` were
already taken). The repository is
<https://github.com/supriya-337/every-way-i-love-you>.

The deployment was made with the Vercel CLI against the Vercel account for
`dikhyantsatpathy@gmail.com`. Auto-deploy on push is not connected yet, so
after an edit run `vercel deploy --prod` (or connect the repo in the Vercel
dashboard).

## Deploy to Vercel

The project is a plain static Vite build. `vercel.json` only adds long-lived
cache headers for audio, fonts, SVG, and the share image; no rewrites or server
functions are needed.

### Option A: Git (recommended)

1. Push this folder to GitHub (already done for this repo).
2. Open [vercel.com/new](https://vercel.com/new) and import the repository
   (for this repo:
   <https://vercel.com/new/import?s=https://github.com/supriya-337/every-way-i-love-you>).
3. Accept the defaults Vercel detects: framework preset **Vite**, build command
   `npm run build`, output directory `dist`, install command `npm install`.
4. Click **Deploy**. Every later push to `master` redeploys automatically.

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
- Run `/?skip` to check the end card, the counter, and the replay button on a
  real device.
- Share the link in a chat app once to confirm the OG image resolves; the head
  tags already use the absolute `https://madam-ji-18.vercel.app/og.jpg`.

## Notes

- Fonts are loaded from Google Fonts (Cormorant Garamond and 28 Noto subsets
  across 27 families, all under the SIL Open Font License). If Google Fonts is blocked or
  slow, the piece falls back to system serif faces for whatever loads and skips
  phrases whose glyphs never arrive rather than showing missing-glyph boxes.
- All timings, counts, colours, and copy are in `src/config.js`; the README's
  numbers describe the shipped defaults.
