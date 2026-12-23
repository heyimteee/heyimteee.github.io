---
title: How much memory does a notch app need?
summary: I measured four macOS notch apps the same way on the same MacBook. One of them is mine.
date: 2026-12-23
tags: [macos, performance, glance]
image: /assets/writing/notch-memory-og.png
draft: false
---

A notch app sits in your MacBook's notch all day, so it should cost almost nothing while you are not looking at it. I wanted a number for "almost nothing", so I measured [Glance](https://heyimteee.github.io/glance/), the notch app I build, next to three popular alternatives.

```scale
title: Memory at idle, one square per megabyte
unit: MB
Glance | 15.9
Boring Notch | 66.6
Alcove | 79.0
Atoll | 175.4
note: Point at or tap a name to see only that app.
```

## The method

Each app ran on its own, with every other notch app quit. I launched it, left it untouched for 90 seconds, then took three samples five seconds apart with `footprint -f bytes`. That is the same physical footprint Activity Monitor shows. Helper processes were measured the same way and added to the total.

```steps
title: How each app was measured
Quit every other notch app | one app at a time
Launch it in the background | `open -g`
Leave it alone | 90 seconds
Sample three times | 5 s apart, `footprint`
Report the median | main app + helpers
```

## The results

```chart
title: Physical memory at idle
unit: MB
legend: Main app, Helper processes
Glance 1.3.6 | 15.86 = 15.9 | 1× | no helpers
Boring Notch 2.7.3 | 52.28 + 14.36 = 66.6 | 4.2× | XPCHelper, Sparkle, perl
Alcove 1.7.11 | 75.27 + 3.78 = 79.0 | 5.0× | AlcoveHelper
Atoll 3.1.0 | 163.00 + 12.36 = 175.4 | 11.0× | log stream, sh, zsh
caption: One MacBook, macOS 27.2.1, 20 December 2026. Median of three samples. A single run, so your numbers will differ, but every app was measured the same way. Full method and limits: [benchmark notes](https://github.com/heyimteee/glance/blob/main/docs/benchmarks/notch-app-idle-memory.md).
```

The helpers are only part of the story. Counting the main app alone, the gap is still 3.3× for Boring Notch, 4.7× for Alcove and 10.3× for Atoll.

## Why the gap

Two things decide most of it: what keeps running when nothing is happening, and what stays allocated while the notch is closed.

Helper processes are the visible part. Every other app I measured kept at least one alive at idle, between 3.8 and 14.4 MB of them. Glance runs none at idle. Its only helper reads what is playing in your browser and other apps. It starts only after half a second of real audio and quits eight seconds after the audio stops.

Graphics memory is the hidden part. When I measured Glance's own renderer, a single live Metal device cost 45 to 55 MB of GPU driver memory. That is three times the whole app at idle.

```chart
title: What one graphics device costs
unit: MB
Glance at idle | 15.86 = 15.9 | | the whole app
One live Metal device | 45~55 | | GPU driver memory only
caption: From Glance's own renderer audit, December 2026 ([ADR 0015](https://github.com/heyimteee/glance/blob/main/docs/adr/0015-native-ui-foundation.md)).
```

So Glance does not keep one around. It prepares the drawing surface in the 100 ms between your pointer reaching the notch and the notch opening, and lets go of it after you leave.

```flow
title: What Glance holds, moment to moment
Notch closed | 15.9 MB | No drawing surface and no helpers.
Pointer reaches the notch | 100 ms | The surface is prepared during the hover delay.
Notch open | 27.6 MB | The main app with the notch expanded.
Media playing | +6.25 MB | The media helper, only while audio plays.
loop: notch closes: GPU released after 3 s, surface and caches after 60 s
```

With the notch open and media playing, Glance measured 33.9 MB in total. I could not confirm the open state for Alcove and Atoll, so I only compare idle numbers.

## Check it yourself

Glance shows its own live footprint in **Settings → Memory & Performance**. For any app, run `footprint -f bytes -p <pid>` in Terminal, or open Activity Monitor and read the Memory column. If you get very different numbers, I would like to hear about it.
