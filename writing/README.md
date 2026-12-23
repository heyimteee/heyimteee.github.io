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
