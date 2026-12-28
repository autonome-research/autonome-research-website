import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { hasDetailPage, renderMarkdown } from './content-utils.mjs';

const root = process.cwd();
const siteOrigin = 'https://autonomeresearch.com';
const font = 'https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Manrope:wght@300;400;500;600&family=Libre+Baskerville:wght@400;700&display=swap';

const escape = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const isoDate = date => date instanceof Date ? date.toISOString().slice(0, 10) : String(date);
const formatDate = date => new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${isoDate(date)}T00:00:00Z`));
const compactDate = date => isoDate(date).split('-').map(Number).join('-');

const manifestPath = path.join(root, '.generated-content.json');
const generatedMarker = '<!-- generated from content/**/*.md; do not edit -->';

const githubLink = `<div class="header-actions"><a class="github-link" href="https://github.com/autonome-research" target="_blank" rel="noreferrer" aria-label="Autonome Research on GitHub" title="GitHub"><svg viewBox="0 0 16 16" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg></a></div>`;

function shell({ title, description, active, main, pathname, article = null }) {
  const item = (href, label, key) => `<a${active === key ? ' class="active"' : ''} href="${href}">${label}</a>`;
  const pageTitle = `${title} — Autonome Research`;
  const canonical = `${siteOrigin}${pathname}`;
  const structuredData = article ? {
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: article.title,
    datePublished: isoDate(article.date), description, url: canonical,
    publisher: { '@type': 'Organization', name: 'Autonome Research', url: siteOrigin }
  } : { '@context': 'https://schema.org', '@type': 'Organization', name: 'Autonome Research', url: siteOrigin, email: 'hello@autonomeresearch.com' };
  return `${generatedMarker}\n<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><script>try{const t=localStorage.getItem('autonome-theme');const s=t==='light'||t==='dark'?t:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=s;document.documentElement.dataset.themeSource=t?'saved':'system'}catch{document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.themeSource='system'}</script><meta name="description" content="${escape(description)}"><title>${escape(pageTitle)}</title><link rel="canonical" href="${canonical}"><meta property="og:type" content="${article ? 'article' : 'website'}"><meta property="og:title" content="${escape(pageTitle)}"><meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${canonical}"><meta property="og:image" content="${siteOrigin}/original-mark.png"><meta name="twitter:card" content="summary"><meta name="twitter:title" content="${escape(pageTitle)}"><meta name="twitter:description" content="${escape(description)}"><script type="application/ld+json">${JSON.stringify(structuredData).replace(/</g, '\\u003c')}</script><link rel="icon" href="/favicon.svg"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="${font}" rel="stylesheet"><link rel="stylesheet" href="/src/style.css"></head><body><header class="site-header"><a class="wordmark" href="/">autonome <span>research</span></a><button class="menu-button" type="button" aria-label="Open navigation" aria-expanded="false" aria-controls="site-nav">menu</button><nav id="site-nav" aria-label="Main navigation">${item('/blog/','Blog','blog')}${item('/research/','Research','research')}${item('/oss/','OSS','oss')}${item('/about/','About','about')}</nav>${githubLink}</header>${main}<footer><img src="/mark.svg" alt=""><p>Autonome Research</p><p>Independent · Open · 2026</p></footer><script type="module" src="/src/main.js"></script></body></html>`;
}

async function collection(directory) {
  const files = (await fs.readdir(path.join(root, directory))).filter(file => file.endsWith('.md')).sort();
  return Promise.all(files.map(async file => {
    const relative = `${directory}/${file}`;
    const source = await fs.readFile(path.join(root, relative), 'utf8');
    try {
      const parsed = matter(source);
      return { ...parsed.data, body: parsed.content, source: relative, frontmatter: parsed.matter };
    } catch (error) {
      throw new Error(`${relative}: cannot parse front matter: ${error.message}`);
    }
  }));
}

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const requiredStrings = {
  blog: ['title', 'articleTitle', 'slug', 'summary'],
  research: ['title', 'slug', 'field', 'summary'],
  oss: ['title', 'slug', 'category', 'summary', 'status'],
};

function validateOss(entry) {
  const errors = [];
  for (const field of ['version', 'license']) {
    if (entry[field] !== undefined && (typeof entry[field] !== 'string' || entry[field].trim() === '')) errors.push(`${entry.source}: "${field}" must be a non-empty string (quote it if it looks like a number)`);
  }
  if (entry.source_url && !/^https:\/\/[^\s]+$/.test(entry.source_url)) errors.push(`${entry.source}: "source_url" must be an https:// address`);
  if (entry.icon && !(typeof entry.icon === 'string' && /^\/(?!\/)[^\s]+$/.test(entry.icon))) errors.push(`${entry.source}: "icon" must be a site path such as /uploads/icon.png`);
  if (entry.downloads === undefined) return errors;
  if (!Array.isArray(entry.downloads)) return [...errors, `${entry.source}: "downloads" must be a list`];
  entry.downloads.forEach((download, index) => {
    const label = `${entry.source}: download ${index + 1}`;
    for (const field of ['platform', 'detail']) {
      if (typeof download?.[field] !== 'string' || download[field].trim() === '') errors.push(`${label} requires a non-empty "${field}"`);
    }
    if (download?.url && !/^https:\/\/[^\s]+$/.test(download.url)) errors.push(`${label} "url" must be an https:// address`);
  });
  if (entry.downloads.length && !hasDetailPage('oss', entry.body)) errors.push(`${entry.source}: "downloads" need a Markdown body, because they appear on the detail page`);
  return errors;
}

async function filesUnder(directory, prefix = '') {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const relative = path.posix.join(prefix, entry.name);
    if (entry.isDirectory()) files.push(...await filesUnder(path.join(directory, entry.name), relative));
    else files.push(relative);
  }
  return files.sort();
}

function validateContent(collections, generatedPaths, publicFiles) {
  const errors = [];
  const slugs = new Map();
  const routes = new Map();
  const orders = new Map();
  const generated = new Set(generatedPaths);
  const publicRoutes = new Set(publicFiles);

  for (const [type, entries] of Object.entries(collections)) {
    for (const entry of entries) {
      for (const field of requiredStrings[type]) {
        if (typeof entry[field] !== 'string' || entry[field].trim() === '') errors.push(`${entry.source}: required "${field}" must be a non-empty string`);
      }
      if (typeof entry.published !== 'boolean') errors.push(`${entry.source}: required "published" must be true or false`);
      if (typeof entry.slug === 'string' && !slugPattern.test(entry.slug)) errors.push(`${entry.source}: "slug" must match ${slugPattern}`);

      if (typeof entry.slug === 'string') {
        const slugKey = `${type}/${entry.slug}`;
        if (slugs.has(slugKey)) errors.push(`${entry.source}: duplicate slug "${entry.slug}" (also used by ${slugs.get(slugKey)})`);
        else slugs.set(slugKey, entry.source);

        const route = `${type}/${entry.slug}/index.html`;
        if (routes.has(route)) errors.push(`${entry.source}: route /${type}/${entry.slug}/ conflicts with ${routes.get(route)}`);
        else routes.set(route, entry.source);

        const existingPage = path.join(root, route);
        if (publicRoutes.has(route)) errors.push(`${entry.source}: route /${type}/${entry.slug}/ conflicts with public/${route}`);
        if (!generated.has(route) && existsSync(existingPage)) errors.push(`${entry.source}: route /${type}/${entry.slug}/ conflicts with an existing authored page at ${route}`);
      }

      if (type === 'blog') {
        const dateLine = entry.frontmatter.match(/^date:\s*["']?([^"'\s]+)["']?\s*$/m);
        const dateText = dateLine?.[1];
        const match = dateText?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        const date = match && new Date(`${dateText}T00:00:00Z`);
        if (!match || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== dateText) errors.push(`${entry.source}: required "date" must be a real calendar date in YYYY-MM-DD format`);
      } else {
        if (!Number.isInteger(entry.order)) errors.push(`${entry.source}: required "order" must be an integer`);
        else if (orders.has(`${type}/${entry.order}`)) errors.push(`${entry.source}: duplicate ${type} order ${entry.order} (also used by ${orders.get(`${type}/${entry.order}`)})`);
        else orders.set(`${type}/${entry.order}`, entry.source);
      }
    }
  }
  errors.push(...collections.oss.flatMap(validateOss));
  if (errors.length) throw new Error(`Content validation failed:\n- ${errors.join('\n- ')}`);
}

// Only paths recorded by this generator are removable. This preserves authored static
// pages while allowing a clean build to retire routes whose Markdown was deleted or drafted.
let previousOutputs = [];
try {
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  previousOutputs = Array.isArray(manifest.outputs) ? manifest.outputs : [];
} catch (error) {
  if (error.code !== 'ENOENT') throw new Error(`Cannot read ${path.relative(root, manifestPath)}: ${error.message}`);
}

// Validate every document, including drafts, before touching generated output.
const allContent = {
  blog: await collection('content/blog'),
  research: await collection('content/research'),
  oss: await collection('content/oss'),
};
const publicFiles = await filesUnder(path.join(root, 'public'));
validateContent(allContent, previousOutputs, publicFiles);

for (const output of previousOutputs) {
  if (!/^(blog|research|oss)\/[^/]+\/index\.html$/.test(output)) {
    throw new Error(`Refusing to remove invalid generated path from manifest: ${output}`);
  }
  await fs.rm(path.dirname(path.join(root, output)), { recursive: true, force: true });
}

const generatedOutputs = [];
const posts = allContent.blog.filter(post => post.published).sort((a, b) =>
  isoDate(b.date).localeCompare(isoDate(a.date)) || a.slug.localeCompare(b.slug) || a.source.localeCompare(b.source)
);
const postRows = posts.map(post => `<a class="article-row" href="/blog/${escape(post.slug)}/"><time datetime="${isoDate(post.date)}">${formatDate(post.date)}</time><h1>${escape(post.title)}</h1><span aria-hidden="true">↗</span></a>`).join('');
await fs.mkdir(path.join(root, 'blog'), { recursive: true });
await fs.writeFile(path.join(root, 'blog/index.html'), shell({ title: 'Blog', description: 'Notes and essays from Autonome Research.', active: 'blog', pathname: '/blog/', main: `<main class="page-main blog-index"><section class="article-list">${postRows || '<div class="empty-note">Writing forthcoming.</div>'}</section></main>` }));

for (const post of posts) {
  const target = path.join(root, 'blog', post.slug);
  await fs.mkdir(target, { recursive: true });
  const body = renderMarkdown(post.body, post.source);
  const main = `<main class="page-main post"><article><header class="post-header"><a href="/blog/">← Blog</a><h1>${escape(post.title)}</h1><time datetime="${isoDate(post.date)}">${compactDate(post.date)}</time><p class="post-subtitle">${escape(post.articleTitle || '')}</p></header><div class="post-body">${body}</div></article></main>`;
  await fs.writeFile(path.join(target, 'index.html'), shell({ title: post.articleTitle || post.title, description: post.summary || post.title, active: 'blog', pathname: `/blog/${post.slug}/`, article: post, main }));
  generatedOutputs.push(`blog/${post.slug}/index.html`);
}

const research = allContent.research.filter(item => item.published).sort((a, b) =>
  a.order - b.order || a.slug.localeCompare(b.slug) || a.source.localeCompare(b.source)
);
const cards = research.map(item => `<article><a class="research-card" href="/research/${escape(item.slug)}/"><span>${escape(item.field)}</span><h2>${escape(item.title)}</h2><p>${escape(item.summary)}</p><small>${escape(item.status || 'Read research')}</small></a></article>`).join('');
await fs.mkdir(path.join(root, 'research'), { recursive: true });
await fs.writeFile(path.join(root, 'research/index.html'), shell({ title: 'Research', description: 'Research from Autonome Research.', active: 'research', pathname: '/research/', main: `<main class="page-main research-index"><section class="page-grid">${cards}</section></main>` }));

for (const item of research) {
  const target = path.join(root, 'research', item.slug);
  await fs.mkdir(target, { recursive: true });
  const main = `<main class="page-main post research-detail"><article><header class="post-header"><a href="/research/">← Research</a><dl class="research-meta"><div><dt>Field</dt><dd>${escape(item.field)}</dd></div><div><dt>Status</dt><dd>${escape(item.status || 'Research forthcoming')}</dd></div></dl><h1>${escape(item.title)}</h1><p class="post-subtitle">${escape(item.summary)}</p></header><div class="post-body">${renderMarkdown(item.body, item.source)}</div></article></main>`;
  await fs.writeFile(path.join(target, 'index.html'), shell({ title: item.title, description: item.summary, active: 'research', pathname: `/research/${item.slug}/`, main }));
  generatedOutputs.push(`research/${item.slug}/index.html`);
}

const applications = allContent.oss.filter(item => item.published).sort((a, b) => a.order - b.order);
const applicationPages = applications.filter(item => hasDetailPage('oss', item.body));
const definition = (term, value) => value ? `<div><dt>${term}</dt><dd>${escape(value)}</dd></div>` : '';
const applicationRows = applications.map(item => {
  const linked = applicationPages.includes(item);
  const content = `<span class="oss-category">${escape(item.category)}</span><div><h2>${escape(item.title)}</h2><p>${escape(item.summary)}</p></div><span class="oss-status">${escape(item.status)}${linked ? ' <span aria-hidden="true">↗</span>' : ''}</span>`;
  return `<li>${linked ? `<a class="oss-row" href="/oss/${escape(item.slug)}/">${content}</a>` : `<div class="oss-row">${content}</div>`}</li>`;
}).join('');
await fs.mkdir(path.join(root, 'oss'), { recursive: true });
await fs.writeFile(path.join(root, 'oss/index.html'), shell({ title: 'Open source', description: 'Open-source applications from Autonome Research, packaged to run on your own machine.', active: 'oss', pathname: '/oss/', main: `<main class="page-main oss-index"><header class="oss-intro"><h1>Open source</h1><p>Applications we build and package to run on your own machine.</p></header>${applicationRows ? `<ul class="oss-list">${applicationRows}</ul>` : '<div class="empty-note">Applications forthcoming.</div>'}</main>` }));

for (const item of applicationPages) {
  const target = path.join(root, 'oss', item.slug);
  await fs.mkdir(target, { recursive: true });
  const icon = item.icon ? `<img src="${escape(item.icon)}" alt="" width="256" height="256">` : '';
  const sourceLink = item.source_url ? `<div><dt>Source</dt><dd><a href="${escape(item.source_url)}" target="_blank" rel="noreferrer">GitHub <span aria-hidden="true">↗</span></a></dd></div>` : '';
  const downloads = item.downloads || [];
  const downloadRows = downloads.map(({ platform, detail, url }) => `<li><h3>${escape(platform)}</h3><p>${escape(detail)}</p>${url ? `<a href="${escape(url)}" aria-label="Download ${escape(item.title)} for ${escape(platform)}">Download ↓</a>` : '<span>Not yet available</span>'}</li>`).join('');
  const downloadSection = downloadRows ? `<section class="downloads" aria-labelledby="download"><h2 id="download">Download</h2><ul>${downloadRows}</ul></section>` : '';
  const main = `<main class="page-main post oss-detail"><article><header class="post-header"><a href="/oss/">← Open source</a><dl class="research-meta">${definition('Status', item.status)}${definition('Version', item.version)}${definition('License', item.license)}${sourceLink}</dl><h1${item.icon ? ' class="with-icon"' : ''}>${icon}${escape(item.title)}</h1><p class="post-subtitle">${escape(item.summary)}</p></header>${downloadSection}<div class="post-body">${renderMarkdown(item.body, item.source)}</div></article></main>`;
  await fs.writeFile(path.join(target, 'index.html'), shell({ title: item.title, description: item.summary, active: 'oss', pathname: `/oss/${item.slug}/`, main }));
  generatedOutputs.push(`oss/${item.slug}/index.html`);
}

generatedOutputs.sort();
await fs.writeFile(manifestPath, `${JSON.stringify({ outputs: generatedOutputs }, null, 2)}\n`);

const xmlEscape = value => escape(value).replace(/'/g, '&apos;');
const rssItems = posts.map(post => `<item><title>${xmlEscape(post.title)}</title><link>${siteOrigin}/blog/${post.slug}/</link><guid>${siteOrigin}/blog/${post.slug}/</guid><pubDate>${new Date(`${isoDate(post.date)}T00:00:00Z`).toUTCString()}</pubDate><description>${xmlEscape(post.summary)}</description></item>`).join('');
await fs.writeFile(path.join(root, 'public/feed.xml'), `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Autonome Research</title><link>${siteOrigin}/blog/</link><description>Notes and essays from Autonome Research.</description>${rssItems}</channel></rss>\n`);
const publicRoutes = ['/', '/about/', '/blog/', ...posts.map(post => `/blog/${post.slug}/`), '/research/', ...research.map(item => `/research/${item.slug}/`), '/oss/', ...applicationPages.map(item => `/oss/${item.slug}/`)];
const sitemapUrls = publicRoutes.map(route => `<url><loc>${siteOrigin}${route}</loc></url>`).join('');
await fs.writeFile(path.join(root, 'public/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sitemapUrls}</urlset>\n`);
await fs.writeFile(path.join(root, 'public/robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${siteOrigin}/sitemap.xml\n`);
console.log(`Generated ${posts.length} blog post(s), ${research.length} research field(s), ${applications.length} application(s), RSS, and sitemap.`);
