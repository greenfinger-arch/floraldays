const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const { marked } = require('marked');

const SITE_URL = 'https://floraldays.com';
const SITE_NAME = '플로럴데이즈';
const ROOT_DIR = __dirname;
const POSTS_DIR = path.join(ROOT_DIR, 'posts');
const POST_OUT_DIR = path.join(ROOT_DIR, 'post');

const CATEGORY_MAP = {
  '나무의사·국가자격증 스터디': 'study',
  '수목진료 및 병해충 실무 SOP': 'sop',
  '식물 트렌드 & 스마트 가드닝': 'trend',
  '홈가드닝 & 반려식물 클리닉': 'homecare',
  '도시숲, 생태 및 나무 인문학': 'ecostory',
  '식물 창업·전업 & 매장 리뉴얼': 'biz'
};

const CATEGORY_PAGES = [
  'study.html',
  'sop.html',
  'trend.html',
  'homecare.html',
  'ecostory.html',
  'biz.html'
];

const POLICY_PAGES = [
  'about.html',
  'contact.html',
  'privacy.html',
  'terms.html'
];

marked.setOptions({ gfm: true, breaks: true });

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { meta: {}, body: String(raw || '').trim() };
  }
  let meta = {};
  try {
    meta = yaml.load(match[1]) || {};
  } catch (err) {
    console.warn('YAML 프론트매터 파싱 경고:', err.message);
    meta = {};
  }
  const body = (match[2] || '').trim();
  return { meta, body };
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeSlug(slug) {
  return String(slug || '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/^post\//i, '')
    .replace(/\.html$/i, '');
}

function buildArticleUrl(slug) {
  const cleanSlug = normalizeSlug(slug);
  if (!cleanSlug) return '/';
  return `/post/${cleanSlug.split('/').map(part => encodeURIComponent(part)).join('/')}.html`;
}

function parsePublishDate(rawValue) {
  if (!rawValue) return new Date(0);
  if (rawValue instanceof Date) {
    return Number.isNaN(rawValue.getTime()) ? new Date(0) : rawValue;
  }

  const str = String(rawValue).trim();
  const dateOnlyMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]) - 1;
    const day = Number(dateOnlyMatch[3]);
    return new Date(year, month, day, 0, 0, 0, 0);
  }

  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? new Date(0) : parsed;
}

function formatDateStr(rawValue, parsedDate) {
  if (rawValue) {
    const str = String(rawValue).trim();
    const dateOnlyMatch = str.match(/^(\d{4}-\d{2}-\d{2})/);
    if (dateOnlyMatch) return dateOnlyMatch[1];
  }
  return parsedDate && parsedDate.getTime() > 0
    ? parsedDate.toISOString().slice(0, 10)
    : '';
}

function normalizeThumbnail(thumb) {
  if (!thumb) return `${SITE_URL}/images/logo.png`;
  const trimmed = String(thumb).trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
  return `${SITE_URL}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

function extractSummaryFromBody(body = '', maxLen = 100) {
  if (!body) return '';

  let text = String(body)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*([-*+]|\d+\.)\s+/gm, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/^-{3,}$/gm, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) return '';
  if (text.length <= maxLen) return text;

  const sliced = text.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxLen * 0.65) ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.trim()}…`;
}

function resolveSummary(meta = {}, body = '', fallbackTitle = '') {
  const explicit = String(meta.excerpt || meta.summary || meta.description || '').trim();
  if (explicit) return explicit;

  const autoSummary = extractSummaryFromBody(body, 100);
  if (autoSummary) return autoSummary;

  return String(fallbackTitle || '').trim();
}

function replaceElementInnerHtml(htmlContent, id, innerHtml) {
  const openTagRegex = new RegExp(`(<([a-zA-Z0-9]+)\\b[^>]*\\bid=["']${id}["'][^>]*>)`, 'i');
  const openMatch = openTagRegex.exec(htmlContent);
  if (!openMatch) return htmlContent;

  const openTag = openMatch[1];
  const tagName = openMatch[2];
  const contentStart = openMatch.index + openTag.length;
  const tagScanner = new RegExp(`<(\\/)?${tagName}\\b[^>]*>`, 'gi');
  tagScanner.lastIndex = contentStart;

  let depth = 1;
  let match;
  while ((match = tagScanner.exec(htmlContent)) !== null) {
    if (match[1]) {
      depth -= 1;
      if (depth === 0) {
        const updatedOpenTag = openTag.replace(/\s*style=["'][^"']*display\s*:\s*none[^"']*["']/i, '');
        return (
          htmlContent.slice(0, openMatch.index) +
          updatedOpenTag +
          `\n${innerHtml}\n` +
          htmlContent.slice(match.index)
        );
      }
    } else if (!match[0].endsWith('/>')) {
      depth += 1;
    }
  }
  return htmlContent;
}

function renderCardsHtml(articles) {
  if (!articles.length) {
    return '<p style="grid-column: 1 / -1; color: var(--text-muted); padding: 40px 0; text-align: center;">등록된 기사가 곧 업데이트될 예정입니다.</p>';
  }

  return articles.map(article => {
    const thumb = escapeHtml(normalizeThumbnail(article.thumbnail));
    const title = escapeHtml(article.title);
    const category = escapeHtml(article.category);
    const summary = escapeHtml(article.summary || article.title);
    const dateStr = escapeHtml(article.dateStr);
    const url = buildArticleUrl(article.slug);

    return `
      <article class="info-card">
        <div class="card-image">
          <span class="badge badge-green">${category}</span>
          <img src="${thumb}" alt="${title}" loading="lazy">
        </div>
        <div class="card-body">
          <h3 class="card-title"><a href="${url}">${title}</a></h3>
          <p class="card-text">${summary}</p>
          <div class="card-meta">
            <span>${dateStr}</span>
            <a href="${url}" class="read-more">자세히 보기 &rarr;</a>
          </div>
        </div>
      </article>
    `.trim();
  }).join('\n');
}

function renderFooterCardHtml(article, options = {}) {
  const { badgeText = '', dirLabel = '', isPlaceholder = false } = options;

  if (isPlaceholder || !article) {
    return `
      <div class="footer-link-card is-empty">
        <div class="footer-link-body">
          <span class="footer-link-kicker">${escapeHtml(badgeText || '이어 읽기')}</span>
          <strong class="footer-link-title">${escapeHtml(dirLabel || '전체 아카이브 보기')}</strong>
        </div>
      </div>
    `.trim();
  }

  const thumb = escapeHtml(normalizeThumbnail(article.thumbnail));
  const title = escapeHtml(article.title);
  const url = buildArticleUrl(article.slug);

  return `
    <a href="${url}" class="footer-link-card">
      <div class="footer-link-thumb">
        <img src="${thumb}" alt="${title}" loading="lazy">
      </div>
      <div class="footer-link-body">
        <div class="footer-link-meta">
          ${badgeText ? `<span class="footer-link-kicker">${escapeHtml(badgeText)}</span>` : ''}
          ${dirLabel ? `<span class="footer-link-dir">${escapeHtml(dirLabel)}</span>` : ''}
        </div>
        <h3 class="footer-link-title">${title}</h3>
      </div>
    </a>
  `.trim();
}

function buildFooterLinkBarHtml(articles, article) {
  const seriesName = String(article.series || '').trim();

  if (seriesName) {
    const sameSeries = articles
      .filter(item => String(item.series || '').trim() === seriesName)
      .sort((a, b) => String(a.dateStr || '').localeCompare(String(b.dateStr || '')));

    const idx = sameSeries.findIndex(item => item.slug === article.slug);
    const prevArticle = idx > 0 ? sameSeries[idx - 1] : null;
    const nextArticle = idx >= 0 && idx < sameSeries.length - 1 ? sameSeries[idx + 1] : null;

    if (!prevArticle && !nextArticle) return '';

    const leftCard = prevArticle
      ? renderFooterCardHtml(prevArticle, { badgeText: seriesName, dirLabel: '← 이전 글' })
      : renderFooterCardHtml(null, { badgeText: seriesName, dirLabel: '시리즈 첫 글', isPlaceholder: true });

    const rightCard = nextArticle
      ? renderFooterCardHtml(nextArticle, { badgeText: seriesName, dirLabel: '다음 글 →' })
      : renderFooterCardHtml(null, { badgeText: seriesName, dirLabel: '시리즈 마지막 글', isPlaceholder: true });

    return `
      <div class="footer-link-section">
        <div class="footer-link-heading">
          <span class="footer-link-badge">기획 연재</span>
          <strong>${escapeHtml(seriesName)}</strong>
        </div>
        <div class="footer-link-grid is-series">${leftCard}${rightCard}</div>
      </div>
    `.trim();
  }

  const sameCategory = articles.filter(
    item => item.slug !== article.slug && item.categoryKey === article.categoryKey
  );
  const fallback = articles.filter(
    item => item.slug !== article.slug && item.categoryKey !== article.categoryKey
  );
  const picked = [...sameCategory, ...fallback].slice(0, 3);
  if (!picked.length) return '';

  const cardsHtml = picked.map((item, idx) =>
    renderFooterCardHtml(item, {
      badgeText: item.category || '관련 기사',
      dirLabel: `0${idx + 1}`
    })
  ).join('\n');

  return `
    <div class="footer-link-section">
      <div class="footer-link-heading">
        <span class="footer-link-badge">관련 기사</span>
        <strong>함께 읽으면 좋은 리포트</strong>
      </div>
      <div class="footer-link-grid is-related">${cardsHtml}</div>
    </div>
  `.trim();
}

function buildArticlePage(templateHtml, article, articles) {
  const canonicalUrl = `${SITE_URL}${buildArticleUrl(article.slug)}`;
  const fullTitle = `${article.title} | ${SITE_NAME}`;
  const description = article.summary || article.title;
  const ogImage = normalizeThumbnail(article.thumbnail);
  const categoryName = article.category || '가이드';
  const categoryUrl = article.categoryKey
    ? `${SITE_URL}/${article.categoryKey}.html`
    : `${SITE_URL}/study.html`;

  let htmlBody = marked.parse(article.body);
  htmlBody = htmlBody.replace(/<img(?![^>]*loading=)/g, '<img loading="lazy"');

  const postingNode = {
    '@type': 'BlogPosting',
    headline: article.title,
    description,
    image: article.thumbnail ? [ogImage] : [],
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl
    },
    author: {
      '@type': 'Organization',
      name: article.author || SITE_NAME,
      url: SITE_URL
    },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE_URL
    }
  };
  if (article.dateStr) postingNode.datePublished = article.dateStr;
  if (article.updatedStr) postingNode.dateModified = article.updatedStr;

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      postingNode,
      {
        '@type': 'BreadcrumbList',
        '@id': `${canonicalUrl}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '홈', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: categoryName, item: categoryUrl },
          { '@type': 'ListItem', position: 3, name: article.title, item: canonicalUrl }
        ]
      }
    ]
  }).replace(/</g, '\\u003c');

  const seoHeadTags = `
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${canonicalUrl}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="${escapeHtml(SITE_NAME)}">
  <meta property="og:title" content="${escapeHtml(fullTitle)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:image" content="${escapeHtml(ogImage)}">
  <meta property="og:url" content="${canonicalUrl}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(article.title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(ogImage)}">
  <script type="application/ld+json">${jsonLd}</script>
  `.trim();

  let out = templateHtml.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(fullTitle)}</title>`);
  out = out.replace(/<\/head>/i, `${seoHeadTags}\n</head>`);

  out = out.replace(/<div id="postStatus"[^>]*>[\s\S]*?<\/div>/i, '');
  out = replaceElementInnerHtml(out, 'crumbTitle', escapeHtml(article.title));
  out = replaceElementInnerHtml(out, 'postCategory', escapeHtml(categoryName));
  out = replaceElementInnerHtml(out, 'postTitle', escapeHtml(article.title));
  out = replaceElementInnerHtml(out, 'postDate', escapeHtml(article.dateStr));
  out = replaceElementInnerHtml(out, 'postAuthor', escapeHtml(article.author || `${SITE_NAME} 편집부`));
  out = out.replace(
    /<img\b[^>]*\bid=["']articleThumb["'][^>]*>/i,
    article.thumbnail
      ? `<img id="articleThumb" class="article-thumb" src="${escapeHtml(ogImage)}" alt="${escapeHtml(article.title)}" loading="lazy">`
      : ''
  );
  out = replaceElementInnerHtml(out, 'postContent', `<div class="article-body">\n${htmlBody}\n</div>`);

  const footerLinkBarHtml = buildFooterLinkBarHtml(articles, article);
  if (footerLinkBarHtml) {
    out = replaceElementInnerHtml(out, 'articleFooterLinkBar', footerLinkBarHtml);
  }

  return out;
}

function buildSitemap(publishedArticles) {
  const staticUrls = [
    { loc: `${SITE_URL}/`, priority: '1.0' },
    ...CATEGORY_PAGES.map(page => ({ loc: `${SITE_URL}/${page}`, priority: '0.8' })),
    ...POLICY_PAGES.map(page => ({ loc: `${SITE_URL}/${page}`, priority: '0.5' }))
  ];

  const postUrls = publishedArticles.map(a => ({
    loc: `${SITE_URL}${buildArticleUrl(a.slug)}`,
    lastmod: a.updatedStr || a.dateStr || '',
    priority: '0.7'
  }));

  const xmlEntries = [
    ...staticUrls.map(u => `  <url>\n    <loc>${escapeHtml(u.loc)}</loc>\n    <priority>${u.priority}</priority>\n  </url>`),
    ...postUrls.map(u => {
      const lastmodTag = u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : '';
      return `  <url>\n    <loc>${escapeHtml(u.loc)}</loc>${lastmodTag}\n    <priority>${u.priority}</priority>\n  </url>`;
    })
  ].join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xmlEntries}\n</urlset>\n`;
}

function run() {
  if (!fs.existsSync(POSTS_DIR)) {
    console.error('posts 폴더를 찾을 수 없습니다:', POSTS_DIR);
    process.exit(1);
  }

  const now = new Date();
  const files = fs.readdirSync(POSTS_DIR).filter(f => f.endsWith('.md'));

  const published = files
    .map(file => {
      const raw = fs.readFileSync(path.join(POSTS_DIR, file), 'utf8');
      const { meta, body } = parseFrontmatter(raw);
      if (meta.draft === true || String(meta.draft).toLowerCase() === 'true') {
        return null;
      }

      const rawDate = parsePublishDate(meta.date);
      const updatedDate = parsePublishDate(meta.updated || meta.lastmod);
      const slug = normalizeSlug(
        meta.slug || file.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/\.md$/i, '')
      );
      if (!slug || slug.includes('..')) return null;

      const title = String(meta.title || slug).trim();
      const category = String(meta.category || '가이드').trim();
      const categoryKey = String(meta.categoryKey || CATEGORY_MAP[category] || 'study').trim();

      return {
        file,
        slug,
        title,
        category,
        categoryKey,
        series: String(meta.series || '').trim(),
        featured: meta.featured === true || String(meta.featured).toLowerCase() === 'true',
        recommended: meta.recommended === true || String(meta.recommended).toLowerCase() === 'true',
        author: String(meta.author || `${SITE_NAME} 편집부`).trim(),
        summary: resolveSummary(meta, body, title),
        thumbnail: String(meta.thumbnail || '').trim(),
        rawDate,
        dateStr: formatDateStr(meta.date, rawDate),
        updatedStr: formatDateStr(meta.updated || meta.lastmod, updatedDate),
        body
      };
    })
    .filter(item => item && item.rawDate <= now)
    .sort((a, b) => b.rawDate - a.rawDate);

  const listPages = ['index.html', ...CATEGORY_PAGES];
  for (const pageName of listPages) {
    const pagePath = path.join(ROOT_DIR, pageName);
    if (!fs.existsSync(pagePath)) continue;

    let html = fs.readFileSync(pagePath, 'utf8');
    const gridMatch = html.match(/id=["']articleGrid["'][^>]*data-category=["']([^"']+)["']/);
    const catFilter = gridMatch ? gridMatch[1] : 'all';

    const filtered = (!catFilter || catFilter === 'all')
      ? published
      : published.filter(item => item.categoryKey === catFilter || CATEGORY_MAP[item.category] === catFilter);

    html = replaceElementInnerHtml(html, 'articleGrid', renderCardsHtml(filtered));
    fs.writeFileSync(pagePath, html, 'utf8');
  }

  const templatePath = path.join(ROOT_DIR, 'article.html');
  if (fs.existsSync(templatePath)) {
    fs.mkdirSync(POST_OUT_DIR, { recursive: true });
    const templateHtml = fs.readFileSync(templatePath, 'utf8');
    for (const article of published) {
      const outFile = path.join(POST_OUT_DIR, `${article.slug}.html`);
      fs.mkdirSync(path.dirname(outFile), { recursive: true });
      fs.writeFileSync(outFile, buildArticlePage(templateHtml, article, published), 'utf8');
    }
  }

  const lightIndex = published.map(({ body, file, rawDate, ...rest }) => rest);
  fs.writeFileSync(
    path.join(ROOT_DIR, 'posts-data.json'),
    JSON.stringify(lightIndex, null, 2),
    'utf8'
  );

  fs.writeFileSync(path.join(ROOT_DIR, 'sitemap.xml'), buildSitemap(published), 'utf8');
  console.log(`빌드 완료: 발행 글 ${published.length}개 처리, post/*.html 생성 완료.`);
}

run();
