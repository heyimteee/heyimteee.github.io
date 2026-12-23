// Refreshes data/repos.json from the public GitHub and npm APIs.
// Runs daily in GitHub Actions; uses GITHUB_TOKEN when present to avoid rate limits.
import { readFile, writeFile } from "node:fs/promises";

const cfg = JSON.parse(await readFile(new URL("../site.config.json", import.meta.url), "utf8"));
const user = cfg.profile.github;
const headers = { Accept: "application/vnd.github+json", "User-Agent": "portfolio-build" };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function gh(path) {
  const res = await fetch(`https://api.github.com${path}`, { headers });
  if (!res.ok) throw new Error(`GitHub ${path}: ${res.status}`);
  return res.json();
}

const repos = [];
for (let page = 1; ; page++) {
  const batch = await gh(`/users/${user}/repos?per_page=100&type=owner&sort=pushed&page=${page}`);
  repos.push(...batch);
  if (batch.length < 100) break;
}

// Repos that live outside the profile (for example in an organisation) but are still mine.
for (const full of cfg.external || []) {
  try { repos.push(await gh(`/repos/${full}`)); } catch (e) { console.warn(`skip ${full}: ${e.message}`); }
}

const out = [];
for (const r of repos) {
  if (r.fork || r.private || r.archived && !cfg.projects[r.name]) continue;
  const item = {
    name: r.name,
    description: r.description || "",
    language: r.language || null,
    stars: r.stargazers_count,
    forks: r.forks_count,
    homepage: r.homepage || null,
    url: r.html_url,
    topics: r.topics || [],
    size: r.size,
    created: r.created_at,
    pushed: r.pushed_at,
    archived: r.archived,
  };
  if (cfg.projects[r.name]?.releases) {
    try { const rel = await gh(`/repos/${r.full_name}/releases/latest`); item.release = { tag: rel.tag_name, date: rel.published_at, url: rel.html_url }; } catch {}
  }
  out.push(item);
}

const npm = {};
for (const [key, pkg] of Object.entries(cfg.npm || {})) {
  try {
    const res = await fetch(`https://api.npmjs.org/downloads/point/last-month/${pkg}`);
    if (res.ok) npm[key] = (await res.json()).downloads;
    const meta = await fetch(`https://registry.npmjs.org/${pkg}/latest`);
    if (meta.ok) npm[key + "@version"] = (await meta.json()).version;
  } catch {}
}

const data = { fetched: new Date().toISOString(), repos: out, npm };
await writeFile(new URL("../data/repos.json", import.meta.url), JSON.stringify(data, null, 2) + "\n");
console.log(`fetched ${out.length} repos, npm: ${JSON.stringify(npm)}`);
