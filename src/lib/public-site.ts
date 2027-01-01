/** Canonical public host for HTML pages, robots.txt, and the sitemap. */
export const PUBLIC_SITE_ORIGIN = "https://www.bartersg.com";

export function publicUrl(path: string): string {
  if (!path || path === "/") return `${PUBLIC_SITE_ORIGIN}/`;
  return `${PUBLIC_SITE_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}
