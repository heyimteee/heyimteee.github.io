---
title: How much memory does a notch app need?
summary: I measured four macOS notch apps the same way on the same MacBook. One of them is mine.
date: 2026-12-23
tags: [macos, performance, glance]
draft: false
---

A notch app sits in your MacBook's notch all day, so it should cost almost nothing while you are not looking at it. I wanted a number for "almost nothing", so I measured [Glance](https://heyimteee.github.io/glance/), the notch app I build, next to three popular alternatives.

## The method

Each app ran on its own, with every other notch app quit. I launched it, left it untouched for 90 seconds, then took three samples five seconds apart with `footprint -f bytes`, the same physical footprint Activity Monitor shows. Helper processes were measured the same way and added to the total.

## The results

| App | Total at idle | vs Glance |
| :--- | ---: | ---: |
| Glance 1.3.6 | 15.9 MB | 1× |
| Boring Notch 2.7.3 | 66.6 MB | 4.2× |
| Alcove 1.7.11 | 79.0 MB | 5.0× |
| Atoll 3.1.0 | 175.4 MB | 11.0× |

One MacBook, macOS 27.2.1, 20 December 2026. It is a single run, so your numbers will differ, but every app was measured the same way. The full method and limits are in the [benchmark notes](https://github.com/heyimteee/glance/blob/main/docs/benchmarks/notch-app-idle-memory.md).

## Why the gap

Most of the difference is what an app keeps running when nothing is happening. Helpers that stay alive at idle, a UI framework that holds its whole view tree, and graphics memory that is never released all add up. Glance is native Rust on AppKit and Metal, starts nothing it does not need, and parks its graphics memory when the notch is closed.
