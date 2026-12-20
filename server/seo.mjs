import { getSection } from './db.mjs';

export function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

export function scoreSeoContent({ title = '', seoTitle = '', seoDescription = '', content = '', focusKeyword = '', ogImage = '' }) {
  const plain = stripHtml(content);
  const words = plain ? plain.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const kw = focusKeyword.trim().toLowerCase();
  const effectiveTitle = (seoTitle || title || '').trim();
  const desc = (seoDescription || '').trim();

  const checks = [];
  let score = 0;

  // 1. SEO Title length (ideal 35-65)
  const titleLen = effectiveTitle.length;
  const titleGood = titleLen >= 35 && titleLen <= 65;
  checks.push({
    label: 'SEO Title length (35 to 65 chars)',
    ok: titleGood,
    value: `${titleLen} chars`,
  });
  if (titleGood) score += 18;
  else if (titleLen >= 20) score += 9;

  // 2. Meta description length (ideal 120-160)
  const descLen = desc.length;
  const descGood = descLen >= 120 && descLen <= 165;
  checks.push({
    label: 'Meta Description length (120 to 165 chars)',
    ok: descGood,
    value: `${descLen} chars`,
  });
  if (descGood) score += 18;
  else if (descLen >= 60) score += 9;

  // 3. Focus keyword in title & intro
  if (kw) {
    const inTitle = effectiveTitle.toLowerCase().includes(kw);
    const intro = plain.slice(0, 350).toLowerCase();
    const inIntro = intro.includes(kw);
    const inDesc = desc.toLowerCase().includes(kw);
    checks.push({ label: 'Focus keyword in Title', ok: inTitle, value: inTitle ? 'Yes' : 'Missing' });
    checks.push({ label: 'Focus keyword in Opening Paragraph', ok: inIntro, value: inIntro ? 'Yes' : 'Missing' });
    checks.push({ label: 'Focus keyword in Meta Description', ok: inDesc, value: inDesc ? 'Yes' : 'Missing' });
    if (inTitle) score += 16;
    if (inIntro) score += 12;
    if (inDesc) score += 10;
  } else {
    checks.push({ label: 'Focus keyword configured', ok: false, value: 'Not set' });
  }

  // 4. Headings & Structure (H2/H3)
  const hasH2 = /<h2[\s>]/i.test(content || '');
  checks.push({ label: 'Structured H2 subheadings used', ok: hasH2, value: hasH2 ? 'Present' : 'Add H2 sections' });
  if (hasH2) score += 10;

  // 5. Word count & readability
  const goodLength = wordCount >= 180;
  checks.push({ label: 'Article depth (180+ words recommended)', ok: goodLength, value: `${wordCount} words` });
  if (goodLength) score += 10;
  else if (wordCount >= 80) score += 5;

  // 6. Social / OG image
  const hasImage = Boolean(ogImage && ogImage.trim());
  checks.push({ label: 'Featured / OG Image set', ok: hasImage, value: hasImage ? 'Set' : 'Missing' });
  if (hasImage) score += 6;

  score = Math.min(100, score);
  const titleSuggestions = kw
    ? [
        `${title || focusKeyword}: Calm Guide by Rashi Dhingra`,
        `How to Approach ${focusKeyword} With Clarity and Confidence`,
        `${focusKeyword} Explained: Practical Coaching Steps That Work`,
      ]
    : [];

  return {
    score,
    grade: score >= 80 ? 'Strong' : score >= 55 ? 'Fair' : 'Needs Work',
    wordCount,
    readTime: `${Math.max(1, Math.ceil(wordCount / 180))} min read`,
    checks,
    titleSuggestions,
  };
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function getPublicOrigin(req, db) {
  const globalSeo = getSection(db, 'seo-global', {});
  const host = req?.headers?.host;
  if (host) {
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
    const proto = forwardedProto || (host.includes('localhost') || host.startsWith('127.') ? 'http' : 'https');
    return `${proto}://${host}`;
  }
  return (globalSeo.siteUrl || 'https://therashidhingra.com').replace(/\/+$/, '');
}

export function buildSitemapIndexXml(origin) {
  const today = new Date().toISOString().slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${escapeXml(`${origin}/sitemap-pages.xml`)}</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${escapeXml(`${origin}/sitemap-blog.xml`)}</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
</sitemapindex>`;
}

export function buildPagesSitemapXml(db, origin) {
  const globalSeo = getSection(db, 'seo-global', { siteIndexable: true });
  if (globalSeo.siteIndexable === false) {
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>`;
  }

  const staticRoutes = [
    { slug: 'home', path: '/' },
    { slug: 'about', path: '/about.html' },
    { slug: 'coaching', path: '/coaching.html' },
    { slug: 'booking', path: '/booking.html' },
    { slug: 'blog', path: '/blog.html' },
    { slug: 'clarity-check', path: '/clarity-check.html' },
    { slug: 'stories', path: '/stories.html' },
    { slug: 'faqs', path: '/faqs.html' },
    { slug: 'contact', path: '/contact.html' },
  ];

  const today = new Date().toISOString().slice(0, 10);
  const urls = [];

  for (const r of staticRoutes) {
    const seo = getSection(db, `seo:${r.slug}`, { index: true, sitemap: true });
    if (seo.index === false || seo.sitemap === false) continue;
    urls.push({
      loc: `${origin}${r.path}`,
      lastmod: (seo.updatedAt || today).slice(0, 10),
      priority: r.slug === 'home' ? '1.0' : '0.8',
    });
  }

  const cms = getSection(db, 'cms-pages', { pages: [] });
  for (const p of cms.pages || []) {
    if (p.status !== 'published') continue;
    const seo = getSection(db, `seo:${p.slug}`, { index: true, sitemap: true });
    if (seo.index === false || seo.sitemap === false) continue;
    urls.push({
      loc: `${origin}/p/${encodeURIComponent(p.slug)}`,
      lastmod: (p.updatedAt || today).slice(0, 10),
      priority: '0.7',
    });
  }

  const items = urls
    .map(
      (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <priority>${u.priority}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${items}
</urlset>`;
}

export function buildBlogSitemapXml(db, origin) {
  const globalSeo = getSection(db, 'seo-global', { siteIndexable: true });
  if (globalSeo.siteIndexable === false) {
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>`;
  }
  const blogData = getSection(db, 'blog', { posts: [] });
  const today = new Date().toISOString().slice(0, 10);
  const items = (blogData.posts || [])
    .filter((p) => p.status === 'published')
    .map((p) => {
      const loc = `${origin}/blog.html?slug=${encodeURIComponent(p.slug)}`;
      const lastmod = (p.publishedAt || today).slice(0, 10);
      return `  <url>
    <loc>${escapeXml(loc)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
    <priority>0.7</priority>
  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${items}
</urlset>`;
}

export function buildRobotsTxt(db, origin) {
  const globalSeo = getSection(db, 'seo-global', { siteIndexable: true });
  if (globalSeo.siteIndexable === false) {
    return `User-agent: *\nDisallow: /\n`;
  }
  return `User-agent: *
Allow: /
Disallow: /admin.html
Disallow: /portal.html
Disallow: /api/

Sitemap: ${origin}/sitemap.xml
`;
}
