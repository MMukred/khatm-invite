/**
 * Cloudflare Worker — serves the khatm invitation at
 * https://www.athar.my/nusayba/
 *
 * GitHub Pages can only serve a custom domain at its root, so this Worker
 * proxies /nusayba/* to the GitHub Pages project site while the browser keeps
 * the athar.my URL. Nothing is stored here; RSVP submissions still go directly
 * to Google Apps Script.
 *
 * Deploy as a Worker in the athar.my zone with the route:
 *   www.athar.my/nusayba*
 */

const ORIGIN = 'https://mmukred.github.io';
const BASE_PATH = '/khatm-invite';
const PREFIX = '/nusayba';

/** Response headers worth keeping from GitHub Pages. */
const PASS_HEADERS = [
  'content-type',
  'etag',
  'last-modified',
  'cache-control',
  'expires',
  'accept-ranges',
  'content-range',
];

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', {
        status: 405,
        headers: { allow: 'GET, HEAD' },
      });
    }

    // /nusayba → /nusayba/ so relative asset paths resolve correctly.
    if (url.pathname === PREFIX) {
      return Response.redirect(url.origin + PREFIX + '/' + url.search, 301);
    }

    if (!url.pathname.startsWith(PREFIX + '/')) {
      return notFound();
    }

    const suffix = url.pathname.slice(PREFIX.length);
    if (suffix.includes('..') || suffix.includes('//')) {
      return notFound();
    }

    let target;
    try {
      target = new URL(ORIGIN + BASE_PATH + suffix);
      target.search = url.search;
    } catch {
      return notFound();
    }

    // Never let a crafted path escape the project site (for example %2e%2e).
    if (!target.pathname.startsWith(BASE_PATH + '/')) {
      return notFound();
    }

    let upstream;
    try {
      upstream = await fetch(target.toString(), {
        method: request.method,
        headers: {
          accept: request.headers.get('accept') || '*/*',
          'accept-language': request.headers.get('accept-language') || 'ar',
          'user-agent': request.headers.get('user-agent') || 'athar-nusayba-proxy',
          ...(request.headers.has('range') ? { range: request.headers.get('range') } : {}),
        },
        redirect: 'manual',
      });
    } catch {
      return errorPage(502, 'تعذّر الوصول إلى صفحة الدعوة. حاول مرة أخرى بعد قليل.');
    }

    // If a stale custom domain is still configured on the GitHub repository,
    // Pages redirects away from github.io. Follow same-site redirects only.
    if (upstream.status >= 300 && upstream.status < 400) {
      const location = upstream.headers.get('location') || '';
      let resolved;
      try {
        resolved = new URL(location, ORIGIN);
      } catch {
        resolved = null;
      }

      if (resolved && resolved.origin === ORIGIN && resolved.pathname.startsWith(BASE_PATH + '/')) {
        try {
          upstream = await fetch(resolved.toString(), {
            method: request.method,
            redirect: 'follow',
          });
        } catch {
          return errorPage(502, 'تعذّر الوصول إلى صفحة الدعوة. حاول مرة أخرى بعد قليل.');
        }
      } else {
        return errorPage(502, 'صفحة الدعوة غير متاحة مؤقتًا. يرجى التواصل مع المنظّمين.');
      }
    }

    const headers = new Headers();
    for (const name of PASS_HEADERS) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    headers.set('x-content-type-options', 'nosniff');
    headers.set('referrer-policy', 'strict-origin-when-cross-origin');
    headers.set('x-robots-tag', 'noindex, nofollow');

    return new Response(request.method === 'HEAD' ? null : upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers,
    });
  },
};

function notFound() {
  return new Response('Not Found', {
    status: 404,
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
}

function errorPage(status, message) {
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>الدعوة غير متاحة</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center;
         background: #101E36; color: #F7F1E4;
         font-family: "Tajawal", "Segoe UI", sans-serif; text-align: center; }
  main { padding: 32px; max-width: 420px; }
  h1 { font-size: 22px; margin: 0 0 10px; color: #D9B96E; }
  p { margin: 0; line-height: 1.8; opacity: .85; }
</style>
<main>
  <h1>الدعوة غير متاحة مؤقتًا</h1>
  <p>${message}</p>
</main>
</html>`;

  return new Response(html, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow',
    },
  });
}
