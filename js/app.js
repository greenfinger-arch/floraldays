const REVERSE_CATEGORY_MAP = {
  "study": "나무의사·국가자격증 스터디",
  "sop": "수목진료 및 병해충 실무 SOP",
  "trend": "식물 트렌드 & 스마트 가드닝",
  "homecare": "홈가드닝 & 반려식물 클리닉",
  "ecostory": "도시숲, 생태 및 나무 인문학",
  "biz": "식물 창업·전업 & 매장 리뉴얼"
};

function escapeText(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

document.addEventListener("DOMContentLoaded", async () => {
  // 1. 모바일 메뉴 토글
  const menuToggle = document.getElementById('menuToggle');
  const mainNav = document.getElementById('mainNav');
  if (menuToggle && mainNav) {
    menuToggle.addEventListener('click', () => mainNav.classList.toggle('open'));
  }

  const grid = document.getElementById('articleGrid');
  const searchInput = document.getElementById('globalSearchInput');
  const searchBtn = document.getElementById('globalSearchBtn');
  const seriesTabsContainer = document.getElementById('seriesTabs');
  const filterStatusText = document.getElementById('filterStatusText');

  if (!grid) return;

  const initialGridHtml = grid.innerHTML;
  const currentCategoryKey = (grid.dataset.category || 'all').trim();
  const targetKoreanCategory = REVERSE_CATEGORY_MAP[currentCategoryKey] || null;

  let allArticles = [];
  let activeSeries = 'all';
  let searchQuery = '';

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

  function renderFilteredGrid() {
    const query = searchQuery.trim().toLowerCase();
    const isFiltering = Boolean(query) || (activeSeries && activeSeries !== 'all');

    // 필터나 검색어가 없을 때는 build.js가 생성한 정적 HTML을 그대로 유지
    if (!isFiltering) {
      grid.innerHTML = initialGridHtml;
      if (filterStatusText) {
        const baseCount = allArticles.filter(matchesCategory).length;
        filterStatusText.textContent = `총 ${baseCount}개의 아카이브 리포트`;
      }
      return;
    }

    const filtered = allArticles.filter(article => {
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

    if (filterStatusText) {
      filterStatusText.textContent = `검색/필터 결과 ${filtered.length}개 리포트`;
    }

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: var(--text-muted);">
          <p style="font-size: 1.1rem; font-weight: 700; margin-bottom: 8px;">조건에 일치하는 리포트가 없습니다.</p>
          <p style="font-size: 0.92rem;">다른 검색어를 입력하거나 '전체 보기' 탭을 선택해 주세요.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered.map(article => {
      const cleanTitleRaw = String(article.title || article.slug || '').replace(
        /^\[(?:기획\s*연재|연재|시리즈)\]\s*/,
        ''
      );
      const safeTitle = escapeText(cleanTitleRaw);
      const safeCategory = escapeText(article.category || '기타');
      const safeSummary = escapeText(article.summary || '');
      const safeDate = escapeText(article.dateStr || article.date || '');
      const safeThumb = escapeText(article.thumbnail || '/images/logo.png');
      const safeUrl = `/${encodeURIComponent(article.slug)}`;
      const seriesTag = article.series
        ? `<span class="card-series-tag">📁 ${escapeText(article.series)}</span>`
        : '';

      return `
        <article class="info-card">
          <div class="card-image">
            <span class="badge badge-green">${safeCategory}</span>
            <img src="${safeThumb}" alt="${safeTitle}" loading="lazy">
          </div>
          <div class="card-body">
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
    }).join('');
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

    seriesTabsContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('.series-tab');
      if (!btn) return;

      seriesTabsContainer.querySelectorAll('.series-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeSeries = btn.dataset.series || 'all';
      renderFilteredGrid();
    });
  }

  try {
    const res = await fetch('/posts-data.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('posts-data.json 로드 실패');
    allArticles = await res.json();

    initSeriesTabs(allArticles);
    renderFilteredGrid();

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        renderFilteredGrid();
      });
    }

    if (searchBtn && searchInput) {
      searchBtn.addEventListener('click', () => {
        searchQuery = searchInput.value;
        renderFilteredGrid();
      });
    }
  } catch (err) {
    console.error('아카이브 데이터 로딩 오류:', err);
  }
});
