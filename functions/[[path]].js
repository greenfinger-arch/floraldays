export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const pathname = url.pathname;

  // 1. GET/HEAD 외 요청은 그대로 전달
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return env.ASSETS.fetch(request);
  }

  // 2. 확장자가 있는 정적 파일(.html, .css, .js, .png, .json, .xml 등)은 그대로 서빙
  const hasExtension = /\.[a-zA-Z0-9]+$/.test(pathname);

  // 3. 카테고리, 정책 및 고정 페이지 경로 목록
  const staticPaths = [
    '/',
    '/study', '/study.html',
    '/sop', '/sop.html',
    '/trend', '/trend.html',
    '/homecare', '/homecare.html',
    '/ecostory', '/ecostory.html',
    '/biz', '/biz.html',
    '/about', '/about.html',
    '/contact', '/contact.html',
    '/privacy', '/privacy.html',
    '/terms', '/terms.html',
    '/index.html',
    '/article.html',
    '/404.html'
  ];

  // 4. 메인, 카테고리, 정적 자원, 관리자/API 경로는 그대로 통과
  if (
    staticPaths.includes(pathname) ||
    hasExtension ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/images') ||
    pathname.startsWith('/js')
  ) {
    return env.ASSETS.fetch(request);
  }

  // 5. build.js가 생성한 /post/<slug>.html 우선 응답
  const cleanSlug = pathname.replace(/^\/+|\/+$/g, '').replace(/^post\//i, '').replace(/\.html$/i, '');
  if (cleanSlug && !cleanSlug.includes('..')) {
    const postHtmlUrl = new URL(`/post/${cleanSlug}.html`, url.origin);
    const postHtmlRes = await env.ASSETS.fetch(postHtmlUrl.toString());
    if (postHtmlRes.ok) {
      return postHtmlRes;
    }
  }

  // 6. 없는 경로는 404.html을 404 상태로 반환
  const notFoundUrl = new URL('/404.html', url.origin);
  const notFoundRes = await env.ASSETS.fetch(notFoundUrl.toString());
  return new Response(notFoundRes.body, {
    status: 404,
    headers: notFoundRes.headers
  });
}
