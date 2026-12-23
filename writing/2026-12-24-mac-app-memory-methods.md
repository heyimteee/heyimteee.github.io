---
title: How to make your Mac app weigh almost nothing at idle
summary: Ten methods from Glance, my notch app that idles at 15.9 MB. Each one works on your app too.
date: 2026-12-24
tags: [macos, performance, guide]
image: /assets/writing/mac-app-memory/og.png
---

[Glance](https://heyimteee.github.io/glance/), my free notch app, uses 15.9 MB of memory at idle. Three other popular notch apps, measured the same way on the same MacBook, use 66.6 to 175.4 MB. There was no single trick behind the gap, just ten habits. Here they are as methods you can apply to your own app, with Glance's numbers as the proof that each one is worth it.

```chart
title: Physical memory at idle
unit: MB
highlight: Glance 1.3.6
Glance 1.3.6 | 15.9
Boring Notch 2.7.3 | 66.6
Alcove 1.7.11 | 79.0
Atoll 3.1.0 | 175.4
caption: One MacBook, macOS 27.2.1, 20 December 2026. Median of three samples after 90 seconds idle, helper processes included. [How it was measured](/writing/measuring-notch-app-memory/).
```

## 1. Measure what macOS actually bills you for

Before you optimize anything, pick the right number. The one your users see is **physical footprint**: it's what Activity Monitor's Memory column shows. RSS and "real memory" tell a different story, and you can't improve a number that disagrees with the one your users see.

Then measure it the same way every time:

```steps
title: A repeatable idle measurement
Quit what competes | other apps of the same kind
Launch in the background | `open -g -a YourApp`
Hands off | 90 seconds
Sample three times | `footprint -f bytes -p $PID`, 5 s apart
Report the median | with the method next to it
```

**Try it:** publish the method next to every number: tool, wait, samples, machine and OS. A number without a method is just marketing.

## 2. Write the budget down, and let it block the release

A memory goal that lives in someone's head drifts. Glance keeps every limit in one committed file that the release gate compiles in. Each limit is a range: a **floor** you build towards and a **maximum** that blocks the release. No environment variable can raise it, and changing it takes a written, dated decision.

```toml
[notch.memory]
deep_dormant_floor_mb = 18.0   # build for this
deep_dormant_mb       = 23.0   # the release is blocked above this
```

The last certified gate (v1.3.5) measured Glance at 15.38 MB in that phase, under the floor.

**Try it:** keep your limits in one file, fail CI above the maximum, and make changing a limit a reviewed decision, never a quiet edit.

## 3. Don't create the GPU until someone looks

Graphics memory is the hidden cost. When I measured Glance's own renderer, one live Metal device cost 45 to 55 MB of GPU driver memory: three times the whole app at idle.

```chart
title: What one GPU device costs
unit: MB
Glance at idle | 15.86 = 15.9 | | the whole app
One live Metal device | 45~55 | | GPU driver memory only
caption: From Glance's renderer audit, December 2026.
```

Glance used to create that device at launch, hours before you might hover over the notch. Since v1.3.6 it launches without one.

**Try it:** list everything your app builds at launch, like GPU devices, caches, web views and big buffers, and create each one on first use instead.

## 4. Prepare inside a wait you already have, then give it back

Lazy creation has a cost: the first use is slower. The way out is a delay the user already sits through. Glance opens 100 ms after your pointer reaches the notch, so it builds its drawing surface inside that delay. If you leave before it opens, the surface is released again.

```flow
title: Borrow, then return
Pointer arrives | 0 ms | The drawing surface is prepared during the hover delay.
Notch open | 27.6 MB | Content on screen.
You leave | +3 s | The GPU device is released first.
Fully idle | +60 s | Surface released and caches trimmed: back to 15.9 MB.
loop: next hover: prepared again within the same 100 ms
```

**Try it:** look for a hover, an animation or a network request your users already wait through, and prepare there. Free the expensive part fast and the caches later.

## 5. Draw ordinary UI with the system's own views

Glance's Settings window started on the same custom GPU renderer as the notch. Moving it to native AppKit, then to plain layers with no GPU device at all, cut it by three quarters.

```chart
title: The same Settings window, open
unit: MB
highlight: Plain layers, no GPU device
Custom GPU renderer | 114 = ~114 | v1.2
Native AppKit | 38 = ~38 | v1.3
Plain layers, no GPU device | 27 = ~27 | v1.3.3 | 0.00 MB graphics
caption: Development measurements per version.
```

**Try it:** save custom rendering for what really needs it. Buttons, lists and settings are much cheaper as AppKit or SwiftUI views.

## 6. Start helpers on demand, and give each one an exit

Helper processes are the visible part of idle memory. Every other notch app I measured kept between 3.8 and 14.4 MB of them alive while nothing was happening. Glance keeps zero:

- The media helper, which reads what your browser is playing, starts only after half a second of real audio and quits 8 seconds after the audio stops.
- AirDrop and Quick Look run in a one-shot helper that exits as soon as it's done.

```flow
title: The media helper's whole life
Silence | 0 helpers | Nothing running beside the app.
Audio starts | +0.5 s | The helper starts once the sound is real.
Audio stops | +8 s | A short grace period for the next track.
Silence again | 0 helpers | The helper has quit.
loop: next song: the same cycle again
```

**Try it:** while your app idles, run `pgrep -fl YourApp`. Every process listed should have a reason to be alive right now.

## 7. Check what macOS starts on your behalf

Some processes aren't yours, but you still pay for them. Glance has no login or payment forms, yet the moment its notch took keyboard focus, macOS started an `AutoFill (Glance)` helper for it. The notch's view was a text input client, so focusing it activated the whole text system.

The fix was one property: a view whose input context is `nil` never starts the text system, and no helper spawns. In Swift it looks like this:

```swift
// A view that takes keys but never types text
override var inputContext: NSTextInputContext? { nil }
```

**Try it:** search Activity Monitor for your app's name. Every "(YourApp)" process you didn't write is a cost worth explaining.

## 8. Measure only while someone is watching

Glance's Memory page shows live allocation counts, which needs a counting allocator. It used to count every allocation all day, a few atomic operations on each one, to feed a page almost nobody had open. Now counting is off by default, at zero per-allocation cost, and turns on only while that page is on screen.

The same rule applies to everything that runs when nothing changes. With music playing in the compact pill, the last certified gate (v1.3.5) measured **0 frames drawn, 0 wake-ups and 0.0235% CPU** across its idle window.

**Try it:** put debug counters, telemetry and timers behind the screen that shows them. When nothing changes, your app should do nothing.

## 9. Test every fix, and ship only the ones that win

Not everything worked. In long sessions Glance settled higher than at a fresh launch: each GPU start-up makes tens of thousands of small allocations, and freeing them left the heap full of holes. In a 20-minute soak, 77.7% of the default malloc zone was fragmented. Three fixes were tried and measured:

1. **Swapping in mimalloc** didn't beat the floor.
2. **Keeping the GPU device alive** didn't beat the floor.
3. **Extra malloc pressure relief** didn't beat the floor.

None of them shipped.

**Try it:** keep a change only if the number moves, and write down the ones that didn't, so nobody tries them blind again.

## 10. When every tweak hits the same floor, change the design

Three failed fixes pointed at the real cause: the floor came from the architecture, not from tuning. So Glance's next notch drops Metal entirely and draws with Core Animation, the way macOS draws itself. The prototype, which so far covers the notch shell and the Now tab, peaked at **16.4 MB** and ran at 120 fps, dropping 0 of 1,863 frames.

**Try it:** profile first. If the same floor survives every fix, redesign the layer that owns it.

## The short version

- Measure footprint, the same way every time.
- Write the budget down and let it block releases.
- Create expensive things late, prepare them during waits, and release them on timers.
- Use the platform's views, keep zero idle processes, and check what the OS starts for you.
- Count only when someone is looking, keep only the fixes that move the number, and change the design when tuning stops working.

```screens
title: The same ten methods, as slides
frame: none
/assets/writing/mac-app-memory/slide-cover.webp | Cover slide: 15.9 MB, how to make your Mac app weigh almost nothing at idle
/assets/writing/mac-app-memory/slide-borrow.webp | Slide for method 4: prepare inside a wait, give it back on a timer
```

Glance is free and open source. Install it with `brew install --cask heyimteee/tap/glance`, or get it from [the website](https://heyimteee.github.io/glance/), and check its live footprint yourself in **Settings → Memory & Performance**.
