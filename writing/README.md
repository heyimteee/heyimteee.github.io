# Writing

Every Markdown file in this folder becomes an article at `/writing/<slug>/`.

## Write a new article

1. Add a file named `YYYY-MM-DD-your-title.md` here. You can do it on github.com
   (Add file → Create new file), even from your phone.
2. Start it with this header:

   ```markdown
   ---
   title: Your title
   summary: One sentence shown under the title and in lists.
   date: 2026-12-24
   tags: [rust, macos]
   draft: false
   ---

   Your article, in Markdown.
   ```

3. Commit. The site rebuilds and publishes in about a minute.

`draft: true` keeps an article off the site. Images go in `assets/` and are linked as
`/assets/your-image.webp`. The file name sets the address: `2026-12-24-hello-world.md`
becomes `/writing/hello-world/`.

## Share image

Add `image: /assets/writing/your-image.png` to the header (1200 × 630 px) and links shared on
X, LinkedIn or chat apps show it. Without it, the site's default card is used.

## Charts and diagrams

Write a fenced block with one of these names instead of a language. Lines like `title: …`
set options; every other line is a row, with cells separated by `|`. Optional for all:
`title:` (numbered "Fig. 1, 2 …" automatically) and `caption:` (small text underneath).
Inline Markdown such as `code`, **bold** and [links](https://example.com) works in cells.

**Bar chart.** Row: `label | value | badge | small note`. Stack values with `+`, show a
fixed total with `=`, and draw a range with `~`. The first row is highlighted in orange
(`highlight: none` turns that off; `highlight: Some label` picks another).

    ```chart
    title: Physical memory at idle
    unit: MB
    legend: Main app, Helpers
    Glance | 15.86 = 15.9 | 1× | no helpers
    Boring Notch | 52.28 + 14.36 = 66.6 | 4.2× | XPCHelper, Sparkle, perl
    Metal device | 45~55 | | driver memory only
    ```

**Unit grid**, one square per unit. Row: `label | value`. Readers can point at or tap a
name to see only that row.

    ```scale
    title: One square per megabyte
    unit: MB
    Glance | 15.9
    Atoll | 175.4
    note: Point at or tap a name to see only that app.
    ```

**Steps**, a numbered process. Row: `step | small note`.

    ```steps
    title: How each app was measured
    Quit other apps | one at a time
    Leave it alone | 90 seconds
    ```

**Flow**, states joined by arrows. Row: `name | big value | description`. `loop:` adds a
line that leads back to the start.

    ```flow
    title: What Glance holds
    Notch closed | 15.9 MB | No drawing surface.
    Notch open | 27.6 MB | Notch expanded.
    loop: notch closes: memory released again
    ```

**Screenshots**, one or two side by side. Row: `image path | alt text | small label`.
`frame:` is `window` (default, adds a title bar), `paper` or `none`. Two images of different
shapes leave a gap under the shorter one; `cols:` sets the column ratio so their heights
match: the ratio of the two images' width/height. Each image opens full size when clicked.
Phones stack them.

    ```screens
    title: The public verification page
    frame: window
    cols: 1.25fr 1fr
    /assets/writing/vera/verify-valid.webp | Verification page confirming a genuine quotation | genuine
    /assets/writing/vera/verify-mismatch.webp | Verification page flagging a changed total | total changed
    ```

Figures animate in as you scroll, and appear without animation when Reduce Motion is on.
