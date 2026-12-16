const REVERSE_CATEGORY_MAP = {
  "study": "나무의사·국가자격증 스터디",
  "sop": "수목진료 및 병해충 실무 SOP",
  "trend": "식물 트렌드 & 스마트 가드닝",
  "homecare": "홈가드닝 & 반려식물 클리닉",
  "ecostory": "도시숲, 생태 및 나무 인문학",
  "biz": "식물 창업·전업 & 매장 리뉴얼"
};

const FEATURED_SLUGS = [
  // 대표 필독서로 고정할 글의 slug를 여기에 추가하세요.
];

const ITEMS_PER_PAGE = 9;

function escapeText(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanArticleTitle(article) {
  return String(article.title || article.slug || '').replace(
    /^\[(?:기획\s*연재|연재|시리즈)[^\]]*\]\s*/,
    ''
  );
}

function buildArticleUrl(slug) {
  const raw = String(slug || '').trim().replace(/^\/+/, '');
  if (!raw) return '/';
  return '/' + raw.split('/').map(part => encodeURIComponent(part)).join('/');
}

function getCurrentSlug() {
  const detailEl = document.querySelector('[data-slug]');
  if (detailEl && detailEl.dataset.slug) {
    return decodeURIComponent(detailEl.dataset.slug).trim().replace(/^\/+|\/+$/g, '');
  }
  const params = new URLSearchParams(window.location.search);
  const querySlug = params.get('slug');
  if (querySlug) {
    return decodeURIComponent(querySlug).trim().replace(/^\/+|\/+$/g, '');
  }
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '');
  if (!path || path.endsWith('.html')) return '';
  return decodeURIComponent(path).trim();
}

function renderCardHtml(article, options = {}) {
  const { badgeLabel = '', isFeatured = false } = options;
  const safeTitle = escapeText(cleanArticleTitle(article));
  const safeCategory = escapeText(article.category || '기타');
  const safeSummary = escapeText(article.summary || '');
  const safeDate = escapeText(article.dateStr || article.date || '');
  const safeThumb = escapeText(article.thumbnail || '/images/logo.png');
  const safeUrl = buildArticleUrl(article.slug);
  const seriesTag = article.series
    ? `<span class="card-series-tag">${escapeText(article.series)}</span>`
    : '';
  const featuredTag = isFeatured
    ? `<span class="featured-badge">${escapeText(badgeLabel || '대표 필독')}</span>`
    : '';

  return `
    <article class="info-card">
      <div class="card-image">
        <span class="badge badge-green">${safeCategory}</span>
        <img src="${safeThumb}" alt="${safeTitle}" loading="lazy">
      </div>
      <div class="card-body">
        ${featuredTag}
        ${seriesTag}
        <h3 class="card-title">
          <a href="${safeUrl}">${safeTitle}</a>
        </h3>
        <p class="card-text">${safeSummary}</p>
        <div class="card-meta">
          <span>${safeDate}</span>
          <a href="${safeUrl}" class="read-more">자세히 보기 &rarr;</a>
        </div>
      </div>
    </article>
  `;
}

function initFeaturedCuration(articles) {
  const sectionEl = document.getElementById('featuredCurationSection');
  const gridEl = document.getElementById('featuredGrid');
  if (!sectionEl || !gridEl || !Array.isArray(articles)) return;

  let picked = articles.filter(a => a.featured === true || a.recommended === true);
  if (picked.length === 0 && FEATURED_SLUGS.length > 0) {
    const slugSet = new Set(FEATURED_SLUGS);
    picked = articles.filter(a => slugSet.has(String(a.slug || '').trim()));
  }

  picked = picked.slice(0, 3);
  if (picked.length === 0) {
    sectionEl.style.display = 'none';
    return;
  }

  gridEl.innerHTML = picked.map(article => renderCardHtml(article, {
    isFeatured: true,
    badgeLabel: '대표 필독'
  })).join('');
  sectionEl.style.display = '';
}

function initSeriesPostNav(articles) {
  const navEl = document.getElementById('seriesPostNav');
  if (!navEl || !Array.isArray(articles)) return;

  const currentSlug = getCurrentSlug();
  if (!currentSlug) {
    navEl.style.display = 'none';
    return;
  }

  const currentArticle = articles.find(
    a => String(a.slug || '').trim().replace(/^\/+|\/+$/g, '') === currentSlug
  );
  const seriesName = currentArticle ? String(currentArticle.series || '').trim() : '';
  if (!currentArticle || !seriesName) {
    navEl.style.display = 'none';
    return;
  }

  const sameSeries = articles
    .filter(a => String(a.series || '').trim() === seriesName)
    .sort((a, b) => {
      const dateA = String(a.date || a.dateStr || '');
      const dateB = String(b.date || b.dateStr || '');
      return dateA.localeCompare(dateB);
    });

  const idx = sameSeries.findIndex(
    a => String(a.slug || '').trim().replace(/^\/+|\/+$/g, '') === currentSlug
  );
  if (idx === -1) {
    navEl.style.display = 'none';
    return;
  }

  const prevArticle = idx > 0 ? sameSeries[idx - 1] : null;
  const nextArticle = idx < sameSeries.length - 1 ? sameSeries[idx + 1] : null;

  if (!prevArticle && !nextArticle) {
    navEl.style.display = 'none';
    return;
  }

  const prevHtml = prevArticle
    ? `
      <a href="${buildArticleUrl(prevArticle.slug)}" class="series-nav-card prev-card">
        <span class="series-nav-dir">&larr; 이전 글 (${escapeText(seriesName)})</span>
        <span class="series-nav-title">${escapeText(cleanArticleTitle(prevArticle))}</span>
      </a>
    `
    : `<div></div>`;

  const nextHtml = nextArticle
    ? `
      <a href="${buildArticleUrl(nextArticle.slug)}" class="series-nav-card next-card">
        <span class="series-nav-dir">다음 글 (${escapeText(seriesName)}) &rarr;</span>
        <span class="series-nav-title">${escapeText(cleanArticleTitle(nextArticle))}</span>
      </a>
    `
    : `<div></div>`;

  navEl.innerHTML = prevHtml + nextHtml;
  navEl.style.display = 'grid';
}

document.addEventListener("DOMContentLoaded", async () => {
  const menuToggle = document.getElementById('menuToggle');
  const mainNav = document.getElementById('mainNav');
  if (menuToggle && mainNav) {
    menuToggle.addEventListener('click', () => mainNav.classList.toggle('open'));
  }

  const grid = document.getElementById('articleGrid');
  const paginationContainer = document.getElementById('paginationControls');
  const searchInput = document.getElementById('globalSearchInput');
  const searchBtn = document.getElementById('globalSearchBtn');
  const seriesTabsContainer = document.getElementById('seriesTabs');
  const filterStatusText = document.getElementById('filterStatusText');
  const hasSeriesNav = Boolean(document.getElementById('seriesPostNav'));
  const hasFeatured = Boolean(document.getElementById('featuredGrid'));

  if (!grid && !searchInput && !hasSeriesNav && !hasFeatured) return;

  const currentCategoryKey = grid ? (grid.dataset.category || 'all').trim() : 'all';
  const targetKoreanCategory = REVERSE_CATEGORY_MAP[currentCategoryKey] || null;

  let allArticles = [];
  let activeSeries = 'all';
  let searchQuery = '';
  let currentPage = 1;

  function matchesCategory(article) {
    if (!currentCategoryKey || currentCategoryKey === 'all') return true;
    const itemKey = String(article.categoryKey || '').trim();
    const itemCat = String(article.category || '').trim();
    return (
      itemKey === currentCategoryKey ||
      itemCat === targetKoreanCategory ||
      itemCat === currentCategoryKey
    );
  }

  function getFilteredArticles() {
    const query = searchQuery.trim().toLowerCase();
    return allArticles.filter(article => {
      if (!matchesCategory(article)) return false;

      const articleSeries = String(article.series || '').trim();
      const matchSeries = (activeSeries === 'all') || (articleSeries === activeSeries);
      const matchQuery = !query || [
        article.title,
        article.summary,
        article.category,
        article.series
      ].some(field => field && String(field).toLowerCase().includes(query));

      return matchSeries && matchQuery;
    });
  }

  function buildPageNumbers(current, total) {
    if (total <= 5) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    const pages = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);

    if (start > 2) pages.push('...');
    for (let p = start; p <= end; p++) pages.push(p);
    if (end < total - 1) pages.push('...');
    pages.push(total);
    return pages;
  }

  function renderPagination(totalItems) {
    if (!paginationContainer) return;
    const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE);

    if (totalPages <= 1) {
      paginationContainer.innerHTML = '';
      paginationContainer.style.display = 'none';
      return;
    }

    paginationContainer.style.display = 'flex';
    const pageItems = buildPageNumbers(currentPage, totalPages);

    const prevBtn = `<button type="button" class="page-btn" data-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''} aria-label="이전 페이지">&lsaquo; 이전</button>`;
    const nextBtn = `<button type="button" class="page-btn" data-page="${currentPage + 1}" ${currentPage === totalPages ? 'disabled' : ''} aria-label="다음 페이지">다음 &rsaquo;</button>`;

    const numberBtns = pageItems.map(item => {
      if (item === '...') {
        return `<span class="page-ellipsis">…</span>`;
      }
      const activeClass = item === currentPage ? ' active' : '';
      return `<button type="button" class="page-btn${activeClass}" data-page="${item}" ${item === currentPage ? 'aria-current="page"' : ''}>${item}</button>`;
    }).join('');

    paginationContainer.innerHTML = prevBtn + numberBtns + nextBtn;
  }

  function renderGrid(scrollToTop = false) {
    if (!grid) return;

    const query = searchQuery.trim();
    const isFiltering = Boolean(query) || (activeSeries && activeSeries !== 'all');
    const filtered = getFilteredArticles();
    const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
    if (currentPage > totalPages) currentPage = totalPages;

    if (filterStatusText) {
      filterStatusText.textContent = isFiltering
        ? `검색/필터 결과 ${filtered.length}개 리포트`
        : `총 ${filtered.length}개의 아카이브 리포트 (${currentPage}/${totalPages} 페이지)`;
    }

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: var(--text-muted);">
          <p style="font-size: 1.1rem; font-weight: 700; margin-bottom: 8px;">조건에 일치하는 리포트가 없습니다.</p>
          <p style="font-size: 0.92rem;">다른 검색어를 입력하거나 '전체 보기' 탭을 선택해 주세요.</p>
        </div>
      `;
      if (paginationContainer) paginationContainer.style.display = 'none';
      return;
    }

    const startIdx = (currentPage - 1) * ITEMS_PER_PAGE;
    const pageSlice = filtered.slice(startIdx, startIdx + ITEMS_PER_PAGE);

    grid.innerHTML = pageSlice.map(article => renderCardHtml(article)).join('');
    renderPagination(filtered.length);

    if (scrollToTop) {
      const target = document.querySelector('.series-filter-section') || grid;
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function initSeriesTabs(articles) {
    if (!seriesTabsContainer) return;

    const baseArticles = articles.filter(matchesCategory);
    const seriesSet = new Set();
    baseArticles.forEach(a => {
      const s = String(a.series || '').trim();
      if (s) seriesSet.add(s);
    });

    const sectionEl = seriesTabsContainer.closest('.series-filter-section') || seriesTabsContainer.parentElement;
    if (seriesSet.size === 0) {
      if (sectionEl) sectionEl.style.display = 'none';
      return;
    }
    if (sectionEl) sectionEl.style.display = '';

    const tabsHtml = [
      `<button type="button" class="series-tab active" data-series="all">전체 보기 (${baseArticles.length})</button>`,
      ...Array.from(seriesSet).map(seriesName => {
        const count = baseArticles.filter(a => String(a.series || '').trim() === seriesName).length;
        return `<button type="button" class="series-tab" data-series="${escapeText(seriesName)}">${escapeText(seriesName)} (${count})</button>`;
      })
    ].join('');

    seriesTabsContainer.innerHTML = tabsHtml;

    if (!seriesTabsContainer.dataset.bound) {
      seriesTabsContainer.dataset.bound = '1';
      seriesTabsContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('.series-tab');
        if (!btn) return;

        seriesTabsContainer.querySelectorAll('.series-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeSeries = btn.dataset.series || 'all';
        currentPage = 1;
        renderGrid();
      });
    }
  }

  function applySearchValue(value) {
    searchQuery = String(value || '');
    currentPage = 1;
    if (grid) {
      renderGrid();
    } else if (searchQuery.trim()) {
      window.location.href = `/?q=${encodeURIComponent(searchQuery.trim())}`;
    }
  }

  if (paginationContainer) {
    paginationContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('.page-btn');
      if (!btn || btn.disabled) return;
      const nextPage = Number(btn.dataset.page);
      if (!nextPage || nextPage === currentPage) return;
      currentPage = nextPage;
      renderGrid(true);
    });
  }

  try {
    const res = await fetch('/posts-data.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('posts-data.json 로드 실패');
    allArticles = await res.json();

    const params = new URLSearchParams(window.location.search);
    const initialQ = params.get('q');
    if (initialQ) {
      searchQuery = initialQ;
      if (searchInput) searchInput.value = initialQ;
    }

    initFeaturedCuration(allArticles);
    initSeriesTabs(allArticles);
    renderGrid();
    initSeriesPostNav(allArticles);

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        applySearchValue(e.target.value);
      });
      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          applySearchValue(searchInput.value);
        }
      });
    }

    if (searchBtn && searchInput) {
      searchBtn.addEventListener('click', () => {
        applySearchValue(searchInput.value);
      });
    }
  } catch (err) {
    console.error('아카이브 데이터 로딩 오류:', err);
    if (grid) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: var(--text-muted);">
          <p style="font-size: 1.05rem; font-weight: 700;">기사를 불러오는 중 오류가 발생했습니다.</p>
        </div>
      `;
    }
  }
});
