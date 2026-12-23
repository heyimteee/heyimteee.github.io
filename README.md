# heyimteee.github.io

Personal site and portfolio of teee (@heyimteee): projects ranked from flagship to everyday, plus writing.

- **Write an article:** add a Markdown file to [`writing/`](writing/README.md). It publishes on commit.
- **Edit projects:** `site.config.json` sets the pinned order, featured count, descriptions and hidden repos.
  Everything else is ranked automatically from GitHub.
- **Refresh:** a GitHub Action rebuilds the site on every push and once a day, re-fetching repo data and
  npm downloads.

Local preview:

```sh
npm ci
node scripts/fetch.mjs    # optional: refresh data/repos.json
npm run dev               # builds with drafts and serves on http://localhost:8080
```

Static HTML, CSS and a little JavaScript. No framework, no trackers. Hosted free on GitHub Pages.
