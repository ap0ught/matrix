[![Matrix screenshot](/screenshot.png?raw=true "Matrix's default appearance.")](https://ap0ught.github.io/matrix)

# [matrix](https://ap0ught.github.io/matrix) (web-based green code rain, made with love)

[![Latest release](https://img.shields.io/github/v/release/ap0ught/matrix)](https://github.com/ap0ught/matrix/releases/latest)
[![GitHub Actions](https://img.shields.io/github/actions/workflow/status/ap0ught/matrix/master-branch-protection.yml?branch=master)](https://github.com/ap0ught/matrix/actions/workflows/master-branch-protection.yml)

**_News Update September 2022:_** this project was [featured in Vice Motherboard](https://www.vice.com/en/article/88qvn3/coder-makes-matrix-green-rain-simulator-that-lilly-wachowski-says-is-better-than-the-original), along with insight into the effect from Lilly Wachowski.

## Quick Links

- [Classic Matrix code](https://ap0ught.github.io/matrix)
- [Starting from a blank screen (`skipIntro=false`)](https://ap0ught.github.io/matrix/?skipIntro=false) (which some people really like, but isn't the default mode)
- [3D mode](https://ap0ught.github.io/matrix?version=3d)
- Mirror mode, [with camera](https://ap0ught.github.io/matrix/?version=updated&effect=mirror&camera=true) and [without](https://ap0ught.github.io/matrix/?version=updated&effect=mirror). (Click to make ripples.)
- [Matrix Resurrections updated code](https://ap0ught.github.io/matrix?version=resurrections)
- [Trinity mode](https://ap0ught.github.io/matrix?version=trinity)
- [Operator Matrix code (with ripple effects)](https://ap0ught.github.io/matrix?version=operator)
- [Megacity Mode, as seen in Revolutions](https://ap0ught.github.io/matrix?version=megacity)

_Variants_

- [Code of the "Nightmare Matrix"](https://ap0ught.github.io/matrix?version=nightmare)
  - [(you know, this stuff).](http://matrix.wikia.com/wiki/Nightmare_Matrix)
- [Code of the "Paradise Matrix"](https://ap0ught.github.io/matrix?version=paradise)
  - [(AKA this stuff).](http://matrix.wikia.com/wiki/Paradise_Matrix)
- [A custom variant I call "Palimpsest"](https://ap0ught.github.io/matrix?version=palimpsest)
- [A custom variant I call "Twilight"](https://ap0ught.github.io/matrix?version=twilight)
- [Morpheus mode](https://ap0ught.github.io/matrix?version=morpheus)
- [Bugs mode](https://ap0ught.github.io/matrix?version=bugs)
- [Mathcode mode — mathematical symbols and arrows (∑∆∇∞≠≈∈∉ ←→↑↓↔↕⇒⇔ ඞ)](https://ap0ught.github.io/matrix?version=mathcode)
- [Mathcode + Latin alphabet (experimental Three.js column split)](https://ap0ught.github.io/matrix?version=mathcode_alphabet_three) — see [RENDERING_PIPELINE.md](RENDERING_PIPELINE.md)
- [Mathcode via p5.js (experimental 2D canvas rain)](https://ap0ught.github.io/matrix?version=mathcode_p5) — see [RENDERING_PIPELINE.md](RENDERING_PIPELINE.md)
- [Rainbow colors](https://ap0ught.github.io/matrix/?effect=rainbow)
- [Light spectrum colors](https://ap0ught.github.io/matrix/?effect=spectrum)
- [Custom stripes (`effect=stripes&stripeColors=R,G,B,R,G,B,R,G,B, etc`)](https://ap0ught.github.io/matrix/?effect=stripes&stripeColors=1,0,0,1,1,0,0,1,0)
- [Custom palette (`palette=R,G,B,%,R,G,B,%,R,G,B,%, etc`)](https://ap0ught.github.io/matrix/?palette=0.1,0,0.2,0,0.2,0.5,0,0.5,1,0.7,0,1)
- [Custom image (`url=www.website.com/picture.jpg`)](https://ap0ught.github.io/matrix/?effect=image&url=https://upload.wikimedia.org/wikipedia/commons/f/f5/EagleRock.jpg)
- [Debug view (`effect=none`)](https://ap0ught.github.io/matrix/?effect=none) (_epilepsy warning_: this once had lots of flickering)
- [Holographic version](https://ap0ught.github.io/matrix?version=holoplay) (requires a Looking Glass display and HoloPlay Service; see it in action [here](https://www.youtube.com/watch?v=gwA9hfq1Ing); integration notes: [HOLOPLAY.md](HOLOPLAY.md))

_Typography_

- [The free classic font (TrueType).](https://github.com/Rezmason/matrix/raw/master/assets/Matrix-Code.ttf)
- [The free _Resurrections_ font (TrueType).](https://github.com/Rezmason/matrix/raw/master/assets/Matrix-Resurrected.ttf)
- [The unofficial glyph database.](https://docs.google.com/spreadsheets/d/1NRJP88EzQlj_ghBbtjkGi-NbluZzlWpAqVIAq1MDGJc)

_Concept_

- [(t,i,x,y) => (1-(sin(x\*7)-(y/15)+(t+2))%1)/3)](<https://tixy.land/?code=(1-(sin(x*7)-(y%2F15)%2B(t%2B2))%251)%2F3>)
- [Educational version in Scratch](https://scratch.mit.edu/projects/575890996/editor)

## Contents

- [About](#about)
- [Goals](#goals)
- [Sidenote: other people's Matrix effects](#sidenote-other-peoples-matrix-effects)
- [Customization](#customization)
- [Troubleshooting](#troubleshooting)
- [Future directions](#future-directions)
- [Friends of the project](#friends-of-the-project)
- [Colophon](#colophon)
- [Other details](#other-details)

## About

This project is a web implementation of the raining green code seen in the _Matrix_ franchise. The WebGL path ([`js/webgl/`](js/webgl/)) currently uses [regl](https://www.npmjs.com/package/regl) (vendored to `lib/regl.min.js` after install) as a **temporary** runtime; **[DEPENDENCY_POLICY.md](DEPENDENCY_POLICY.md)** requires migrating off unmaintained third-party GL wrappers per [migration_repl.md](migration_repl.md). There is also a [WebGPU](https://github.com/gpuweb/gpuweb) implementation under [`js/webgpu/`](js/webgpu/). See [RENDERING.md](RENDERING.md) for how the two stacks relate. Its previous Three.js version is maintained in a separate branch.

This project runs right in the web browser; you can serve it with any HTTP/HTTPS server, with no additional setup. For example, on a Mac you can point a Terminal shell at a local copy of the project and run a simple HTTP server with Python: `cd /path/to/the/project ; python3 -m http.server`

### 📱 Progressive Web App (PWA)

**The Matrix Digital Rain is now installable and works offline!** After your first visit, the application caches all assets locally using a service worker, allowing you to:

- Use the effect without an internet connection
- Install it as a standalone app on desktop and mobile
- Experience faster load times after the initial visit

Perfect for use as a screensaver or ambient display, even when offline. See [PWA_README.md](PWA_README.md) for more details on installation and usage.

### 🖥️ Multi-Monitor Fullscreen

**Span the Matrix across multiple displays!** Using the Window Management API, you can now display the Matrix effect across all your connected monitors:

- **Independent Instances** - Each display shows its own unique Matrix variation
- **Uniform Config** - All displays start with the same settings and drift naturally over time

Double-click the canvas to enter multi-monitor fullscreen mode. See [MULTI_MONITOR.md](MULTI_MONITOR.md) for complete documentation and browser requirements.

## Goals

There are four kinds of Matrix effects people call ["digital rain"](http://matrix.wikia.com/wiki/Matrix_code):

1. The green symbols that "rain down" operators' screens endlessly
2. Scenes from within the simulation that depict green symbols streaking across everything
3. The films' opening title graphics, which dazzle viewers and then draw them into the world of the franchise
4. The "dialing" visualization at the opening of _The Matrix_ and _Resurrections_

A motivated fan can attempt to portray any of these. However, this project focuses specifically on #1 and #3— an endless effect, visually stunning and mystifying, that feels right at home on any screen.

The following criteria guided the development process:

- **Get the right glyphs**. Like the actual ones. By now everyone's heard how the Matrix glyphs are some treatment of [katakana](https://en.wikipedia.org/wiki/Katakana), but they also include a few characters from [Susan Kare's Chicago typeface](<https://en.wikipedia.org/wiki/Chicago_(typeface)>). The Matrix glyphs in _this_ project come from the source: cleaned up vectors [from an old SWF](https://web.archive.org/web/20070914173039/http://www.atari.com:80/thematrixpathofneo/) from the promotional site for an official Matrix product, archived back in 2007. That's how deep this rabbit hole goes, friends.
  (Please support the [Internet Archive!](https://archive.org/about/))
- **Get the new glyphs**. When _Resurrections_ hit theaters in December 2021, it debuted an expanded glyph set with a daunting _135 symbols_. Virtually all of them were recovered from the movie trailers for this project and uploaded before the film's release! ...But they were of relatively poor quality. Fortunately, in this age of 720p reference material and tie-in marketing, a decent sized sample of new glyphs were eventually reverse-engineered from [a sparkly watch ad](https://www.hamiltonwatch.com/en-int/thematrixresurrections), and the rest were lovingly synthesized from frames of a [behind-the-scenes VFX video](https://buf.com/films/the-matrix-resurrections).
- **Make it look sweet in 2D.** The most versatile, recognizable and mesmerizing manifestation of the code rain is when it seems to pour right down your screen like rain on a windowpane. While depth effects are cool, they can obscure the details that make the difference between a goodtrix and a _greatrix_.
- **Make it look sweet in 3D, too.** To facilitate future support of stereoscopic and holographic displays, it made sense to nail down a 3D variation, but it looks pretty on any kind of display.
- **The 2D glyphs are in a _fixed grid_ and _don't move_.** The "raindrops" we see in the effect are simply waves of illumination of stationary symbols that occupy a column. To get a better look at this, try setting the `fallSpeed` to a number close to 0.
- **Get the glow and color right.** Matrix symbols aren't just some shade of phosphorous green; they're first given a bloom effect, and then get tone-mapped to the green color palette.
- **Capture the proper rhythm of raindrops falling.** Multiple raindrops often occupy a column at the same time, and they may have different speeds, but they can never collide. This project achieves this with a [sawtooth wave](http://mathworld.wolfram.com/SawtoothWave.html), modulating the width of the teeth to keep things interesting. The tips of those teeth— the cells in the grid where the sawtooth dips— are where we put the "cursors" (or "tracers") at the bottom of each raindrop.
- **Capture the glyph cycling sequence.** The symbols in _Reloaded_ and _Revolutions_' opening titles, which were at one point the highest fidelity versions of the 2D effect, change according to a repeating sequence (see the [unofficial glyph database](https://docs.google.com/spreadsheets/d/1NRJP88EzQlj_ghBbtjkGi-NbluZzlWpAqVIAq1MDGJc)). This is only a technical detail, and no longer drives the glyph cycle in this project, but it can be used to analyze [promotional material](https://wwws.warnerbros.co.jp/matrix-movie/news/?id=5).
- **Whip up some artistic license and imagine the "previous" Matrix versions.** The sequels describe [a paradisiacal predecessor](https://ap0ught.github.io/matrix?version=paradise) to the Matrix that was too idyllic, [and another earlier, nightmarish Hobbesian version](https://ap0ught.github.io/matrix?version=nightmare) that proved too campy. They depict some programs running older, differently colored code. So, this project dares to speculate how these old Matrix versions looked and acted.
- **Support a broad range of customization options, and use them to produce other noncanonical variants.** See the list of links above for the full set of available versions, and see the list below to see all the ways you can personalize the effect for yourself.
- **Make it free, open source and web based.** The [MIT License](https://github.com/Rezmason/matrix/blob/master/LICENSE) permits distribution and modification of this project. Both are highly encouraged!
- **Support as many browsers and devices as possible.** For all the flack it receives, the web is the most ubiquitous and accessible platform for sharing graphics, or anything really. This project is built on the web stack so it can reach wherever the web goes.
- **Promote a progressive interpretation of the film franchise.** _The Matrix_ is an action film you can enjoy without critical analysis, but if you do read into it, you'll be rewarded. And let's be clear: **The Matrix is a story about transitioning, directed by two siblings who transitioned**. This is undeniable. Its franchise has plenty more themes, and plenty of room for interpretation, but the communities of misogynists and bigots who claim this imagery for their movements cannot be tolerated in any form. This is a chance to open minds, not shut them.

## Sidenote: other people's Matrix effects

The number of implementations out there of this effect is a testament to the size of the film's impact on popular culture. For decades, I've enjoyed searching for and comparing them from time to time. That's probably how you arrived here— it's _fun_ to see what kinds of solutions different people come up with to a problem, when the process is purely recreational and its success is subjective. I myself tried and failed to make the effect many times over.

Some of the [earliest](https://github.com/ppetr/xlockmore/blob/master/modes/matrix.c), [roughest](https://github.com/Zygo/xscreensaver/blob/d1f484cfa47f4a0862140421480bb536ad66ede9/hacks/xmatrix.c) versions were made after the film hit theaters in March, but before it was released on home media in October— people were recreating the effect purely from memory. Others probably used the official screensaver as a reference, which was made by the time-strappped developers of [the (excellent, defunct) official site](https://web.archive.org/web/*/http://whatisthematrix.com) from the images and multimedia tools they had available.

## 🎨 Gallery

_Explore the full range of Matrix shader variations:_

**[View Live Gallery Slideshow](https://ap0ught.github.io/matrix/?effect=gallery)**

| ![Classic Matrix](gallery/classic-matrix.png) | ![Matrix Resurrections](gallery/resurrections.png) | ![3D Volumetric Mode](gallery/3d-volumetric.png) |
| :-------------------------------------------: | :------------------------------------------------: | :----------------------------------------------: |
|              **Classic Matrix**               |              **Matrix Resurrections**              |              **3D Volumetric Mode**              |

| ![Operator Console](gallery/operator.png) | ![Nightmare Matrix](gallery/nightmare.png) | ![Paradise Matrix](gallery/paradise.png) |
| **Operator Console** | **Nightmare Matrix** | **Paradise Matrix** |

| ![Rainbow Spectrum](gallery/rainbow.png) | ![Light Spectrum](gallery/spectrum.png) | ![Custom Stripes (RGB)](gallery/stripes-rgb.png) |
| **Rainbow Spectrum** | **Light Spectrum** | **Custom Stripes (RGB)** |

| ![Trinity Mode](gallery/trinity.png) | ![Morpheus Mode](gallery/morpheus.png) | ![Megacity](gallery/megacity.png) |
| **Trinity Mode** | **Morpheus Mode** | **Megacity** |

| ![Palimpsest](gallery/palimpsest.png) | ![Twilight](gallery/twilight.png) | ![Debug View](gallery/debug.png) |
| **Palimpsest** | **Twilight** | **Debug View** |

## Customization

You can customize the digital rain quite a bit by stapling "URL variables" to its URL— by putting a '?' at the end of the link above, and then chaining together words, like this:

[https://ap0ught.github.io/matrix/?numColumns=100&fallSpeed=-0.1&slant=200&glyphRotation=180](https://ap0ught.github.io/matrix/?numColumns=100&fallSpeed=-0.1&slant=200&glyphRotation=180)

Now you know link fu. Here's a list of customization options:

- `version` - the version of the Matrix to simulate. Default is "classic".
  - "classic" is the Matrix code everyone knows and loves, mostly based on the sequels' opening title graphics.
  - "3d" is the classic code in 3D mode.
  - "megacity" is a variation of the classic code that includes the Megacity as a glyph, as is seen in the opening titles of _Revolutions_.
  - "operator" is more reminiscent of the matrix code as it appears in the first movie's opening titles, and on operators' screens: flatter, crowded, without a gradient, and with occasional effects (such as a square ripple).
  - "nightmare" is how the Matrix may have appeared in the Merovingian's heyday: flashy, foreboding, relentless.
  - "paradise" is how the Matrix's idyllic predecessor may have appeared: warm, simplistic, encompassing.
  - "resurrections" is the updated Matrix code
  - "palimpsest" is a custom version inspired by the art and sound of [Rob Dougan](https://en.wikipedia.org/wiki/Rob_Dougan)'s [Furious Angels](https://en.wikipedia.org/wiki/Furious_Angels).
- `skipIntro` - whether or not to start from a blank screen. Can be "true" or "false", default is _true_.
- `font` - the set of glyphs to draw. Current options are "matrixcode", "resurrections", "gothic", "coptic", "huberfishA", and "huberfishD".
- `numColumns` - the number of columns (and rows) to draw. Default is 80.
- `glyphFlip` - when set to "true", this flips the glyphs. Default is "false".
- `glyphRotation` - the angle to rotate the glyphs in-place, in degrees. Default is 0. I suggest angles that are multiples of 90°.
- `volumetric` - when set to "true", this renders the glyphs with depth, slowly approaching the eye. Default is "false".
- `density` - the number of 3D raindrops to draw, proportional to the default. Default is 1.0.
- `forwardSpeed` - the rate that the 3D raindrops approach. Default is 1.0.
- `slant` - the angle that the 2D raindrops fall, in degrees. Default is 0.
- `bloomSize` - the glow quality, from 0 to 1. Default is 0.4. Lowering this value may help the digital rain run smoother on your device.
- `bloomStrength` - the glow intensity, from 0 to 1. Default is 0.7.
- `ditherMagnitude` - the amount to randomly darken pixels, to conceal [banding](https://en.wikipedia.org/wiki/Colour_banding). Default is 0.05.
- `resolution` - the image size, relative to the window size. Default is 1. Lowering this value may improve your performance, especially on high pixel density displays.
- `raindropLength` - the vertical scale of "raindrops" in the columns. Can be any number.
- `animationSpeed` - the overall speed of the animation. Can be any number.
- `fallSpeed` - the speed of the rain's descent. Can be any number.
- `cycleSpeed` - the speed that the glyphs change their symbol. Can be any number.
- `effect` - alternatives to the default post-processing effect. Can be "plain", "rainbow", "spectrum", "stripes", "none", "image", "mirror", or "gallery".
  - ("none" displays the 'debug view', a behind-the-scenes look at the anatomy of the effect.)
  - ("gallery" launches an auto-playing slideshow of all Matrix shader variations.)
- `camera` - some effects, ie. the mirror effect, optionally support webcam input. Can be "true" or "false". Default is false.
- `stripeColors` - if you set the effect to "stripes", you can specify the colors of vertical stripes as alternating _R,G,B_ numeric values, like so: [https://ap0ught.github.io/matrix/?effect=stripes&stripeColors=1,0,0,1,1,0,0,1,0](https://ap0ught.github.io/matrix/?effect=stripes&stripeColors=1,0,0,1,1,0,0,1,0)
- `palette` — with the normal "palette" effect, you can specify the colors and placement of the colors along the color grade as alternating _R,G,B,%_ numeric values, like so: [https://ap0ught.github.io/matrix/?palette=0.1,0,0.2,0,0.2,0.5,0,0.5,1,0.7,0,1](https://ap0ught.github.io/matrix/?palette=0.1,0,0.2,0,0.2,0.5,0,0.5,1,0.7,0,1)
- `url` - if you set the effect to "image", this is how you specify which image to load. It doesn't work with any URL; I suggest grabbing them from Wikipedia: [https://ap0ught.github.io/matrix/?effect=image&url=https://upload.wikimedia.org/wikipedia/commons/f/f5/EagleRock.jpg](https://ap0ught.github.io/matrix/?effect=image&url=https://upload.wikimedia.org/wikipedia/commons/f/f5/EagleRock.jpg)
- `loops` - (WIP) if set to "true", this causes the effect to loop, so that it can be converted into a looping video.
- `fps` — the framerate of the effect. Can be any number between 0 and 60. Default is 60.
- `dateTimeOverlay` — the digital clock from the films: the current date and time appears on two lines at the top of the screen at the start of every minute, holds for ten seconds, then peels away character by character and falls at the same rate as the rain, re-rolling glyphs on the same cadence, shrinking onto the rain's own glyph grid and fading onto the mode's palette as it goes, until it is indistinguishable from the background. The characters let go in a shuffled order, re-seeded every minute, so the clock comes apart rather than sliding off in reading order.
  
  Every visual quantity is derived from the same config the rain reads — fall speed from the raindrop maths, colour sampled from the mode's own palette ramp, size and column from the glyph grid — so it follows the mode instead of being a fixed green pasted over the top.
  
  While it falls, each character is redrawn from the rain's own MSDF atlas (`js/msdfGlyphs.js`), using the
  same distance-field reconstruction as `shaders/glsl/rainPass.frag.glsl`, so the glyphs are literally the ones
  raining behind them. The running mode's atlas is used first and Megacity's second, because Megacity is the only
  mode with digit glyphs. What no atlas has — every Latin letter, and `6`, which is absent from every mode in this
  project — becomes a glitch rather than a substitute: drawing a `9` where the time says 6 would be a lie about the
  time, while reading as corruption is what is happening anyway. The ten-second hold stays in a real font, because a
  clock you cannot read is not a clock.
  
  Values: `"auto"` (default), `"true"`, `"false"`. **`auto` shows it on the phone layout (shortest viewport side ≤ 600px, either orientation) and only in fullscreen**, re-evaluated live as you rotate or leave fullscreen. A phone in a browser tab has chrome to look at, and a narrow desktop window is not a phone, so neither gets it.
  
  There is a **Date/Time Drop** toggle in the Matrix Mode panel that overrides `auto` and remembers your choice (localStorage). The checkbox tracks what is actually on screen, so it reads ticked on a phone in fullscreen and unticked on a desktop — tick it there to keep the clock everywhere. An explicit `?dateTimeOverlay=` in the URL beats the stored preference.
- `suppressWarnings` - if set to "true", this suppresses any warnings that would otherwise appear— when viewing the project on a device with no GPU, for example.

## Troubleshooting

There haven't been many reported issues yet that weren't quick fixes, but one has stood out: many visitors have previously _disabled hardware acceleration_ in their Chrome browsers, at the advice of well-meaning Internet websites.

What this does is cause Chrome to fall back to **SwiftShader**, a software renderer that runs projects like this one at a much slower rate. Because of this, if you are seeing serious performance issues on Chrome, it's recommended that you ensure hardware acceleration is enabled in your browser settings.

## Future directions

This project is still in active development, but some upcoming features are worth mentioning.

- **An audio element.** Things make sounds, don't they? Yes, they do, especially in movies. And while silence is precious, there are plans to provide a setting that introduces some kind of pleasant audio treatment to the effect.
- **A user interface that isn't a URL.** This project supports a lot of configurable options under the hood, and it would be wise to add a fun looking UI that exposes them all to visitors in an intuitive way.
- **CLI-Enhanced Development with CodeMachine-CLI.** Multi-agent AI orchestration could revolutionize how we develop Matrix variants, generate shaders, and automate testing workflows. See [CLI_INTEGRATION.md](CLI_INTEGRATION.md) for how [CodeMachine-CLI](https://github.com/moazbuilds/CodeMachine-CLI) could enhance this project's development experience.

## Friends of the project

- Vesuveus was gracious to [spend time discussing this project](https://anchor.fm/vesuveusmxo/episodes/Podcast-Episode-5---Rezmason--Matrix-Code-e1i3iia) and the effect that inspires it on his long-running podcast, [The Matrix Online Revisited with Vesuveus](https://anchor.fm/vesuveusmxo). Fandom is the interwoven story of people interacting with a piece of media, and Vesuveus keeps ours alive and gives them perspective.
- Alexi García's [stunning in-depth comparison](https://bit.ly/MatrixVersions) of the many home video releases of _The Matrix_ is a must-see for any fan of the franchise, and those curious about how a movie can subtly change over time. Alexi's diligence and familiarity with the material are to thank for the high-fidelity references and high-fidelity feedback that have helped shape this project. Visit [his main site](https://alxcia.wordpress.com/) for more information.
- GitHub user 57r31 produced a proof of concept that led to the [interactive mirror effect](https://rezmason.github.io/matrix/?version=updated&effect=mirror).

## Colophon

The Coptic glyphs in the "Paradise Matrix" version are derived from [George Douros's font "Symbola"](http://users.teilar.gr/~g1951d), due to their similarity to the script in [CG II of Nag Hammadi](https://en.wikipedia.org/wiki/Nag_Hammadi_Codex_II). If a 4th century Gnostic scribe trolled Athanasius over IRC, it might look like this.

The Gothic glyphs in the "Nightmare Matrix" version are derived from [Dr. jur. Robert Pfeffer's font "Silubur"](http://www.robert-pfeffer.net/gotica/englisch/index.html), which are inspired by the uncial script found in the [Codex Argenteus](https://en.wikipedia.org/wiki/Codex_Argenteus). If a werewolf emailed a vampire in the 6th century, it might look like this.

The glyphs used in the "Palimpsest" and "Twilight" versions are derived from [Teague Chrystie's font "Huberfish"](http://robotsoup.com/huberfish.html), a fictitious alphabet that comes in several styles. If a spacedock technician bought a soda from a vending machine in an cool utopian future that will never happen, it might look like this.

## Other details

The glyphs are formatted as a multi-channel distance field (or MSDF) via Victor Chlumsky's [msdfgen](https://github.com/Chlumsky/msdfgen). This format preserves the crisp edges and corners of vector graphics when rendered as textures. Chlumsky's thesis paper, which is in English and is also easy to read, is [available to download here](https://dspace.cvut.cz/handle/10467/62770).

The raindrops themselves are particles [computed on the GPU and stored in textures](https://threejs.org/examples/webgl_gpgpu_water.html), much smaller than the final render. The data sent from the CPU to the GPU every frame is negligible.

**Contributing / tests:** Install with `npm ci`, run `npm test` (Playwright + unit tests). **`npm run test:regression`** runs the WebGL **mode×effect** matrix plus **experimental renderer** checks (**`three-rain`**, **`p5-rain`**). See [tests/README.md](tests/README.md), [CONTRIBUTING.md](CONTRIBUTING.md), [DEV_README.md](DEV_README.md), and [RENDERING.md](RENDERING.md).
