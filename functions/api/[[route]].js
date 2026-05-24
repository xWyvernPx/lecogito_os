/**
 * Cloudflare Pages Function — API proxy
 *
 * Forwards every request matching /api/* to the backend server,
 * preserving the HTTP method, headers, and body.
 * This replaces the _redirects 200-proxy which only works for GET.
 */
export async function onRequest({ request }) {
  const url = new URL(request.url);

  // Build the target URL by replacing the origin with the API server
  const targetUrl = `https://lecogito-api.wyvernp.id.vn${url.pathname}${url.search}`;

  // new Request(url, init) – passing the original request as init copies
  // method, headers, and body automatically.
  const proxyRequest = new Request(targetUrl, request);

  return fetch(proxyRequest);
}
