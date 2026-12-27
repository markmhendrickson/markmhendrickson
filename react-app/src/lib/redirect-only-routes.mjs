/**
 * Routes whose only element is a client-side <Navigate>. App.tsx builds these routes from this list, so the
 * route table and this list cannot drift apart. Their prerendered HTML is an empty shell, so server.js keeps
 * them out of sitemap.xml and scripts/verify-sitemap-pages.mjs fails the build if one is listed.
 * `path` is the locale-free route suffix; `to` is the locale-free target that localizePath() prefixes.
 */
export const REDIRECT_ONLY_ROUTES = [
  { path: '/about', to: '/' },
  { path: '/schedule', to: '/meet' },
  { path: '/posts/customer-development-with-agents', to: '/posts/customer-research-through-agents' },
  { path: '/posts/personalized-customer-research-with-agents', to: '/posts/customer-research-through-agents' },
]

const REDIRECT_ONLY_PATHS = new Set(REDIRECT_ONLY_ROUTES.map((route) => route.path))

/** True when `pathname` (optionally prefixed by one of `localePrefixes`, trailing slash ignored) is redirect-only. */
export function isRedirectOnlyPath(pathname, localePrefixes) {
  let p = String(pathname || '/').replace(/\/+$/, '') || '/'
  const first = p.split('/')[1]
  if (first && localePrefixes.includes(first)) p = p.slice(first.length + 1) || '/'
  return REDIRECT_ONLY_PATHS.has(p)
}
