import { Router } from "express";
import { desc, eq } from "drizzle-orm";
import { db } from "../db/client.js";
import { categoriesTable, listingsTable } from "../db/schema/index.js";
import { categoryUrlSlug } from "../lib/categories.js";
import { PUBLIC_SITE_ORIGIN, publicUrl } from "../lib/public-site.js";

const router = Router();

const SITEMAP_MAX_URLS = 50_000;

const STATIC_PATHS = [
  "/",
  "/how-it-works",
  "/trade-in-singapore",
  "/carousell-alternative",
  "/free-items",
  "/privacy",
  "/terms",
  "/delete-account",
] as const;

const ROBOTS_TXT = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /inbox/
Disallow: /users/
Sitemap: ${PUBLIC_SITE_ORIGIN}/sitemap.xml
`;

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function lastmodDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function urlEntry(loc: string, lastmod?: string): string {
  const lastmodXml = lastmod ? `\n    <lastmod>${xmlEscape(lastmod)}</lastmod>` : "";
  return `  <url>
    <loc>${xmlEscape(loc)}</loc>${lastmodXml}
  </url>`;
}

async function buildSitemapXml(): Promise<string> {
  const [categoryRows, listingRows] = await Promise.all([
    db
      .selectDistinct({ slug: categoriesTable.slug })
      .from(listingsTable)
      .innerJoin(categoriesTable, eq(listingsTable.categoryId, categoriesTable.id))
      .where(eq(listingsTable.status, "active")),
    db
      .select({
        id: listingsTable.id,
        updatedAt: listingsTable.updatedAt,
      })
      .from(listingsTable)
      .where(eq(listingsTable.status, "active"))
      .orderBy(desc(listingsTable.updatedAt)),
  ]);

  const entries: string[] = STATIC_PATHS.map((path) => urlEntry(publicUrl(path)));

  for (const row of categoryRows) {
    entries.push(urlEntry(publicUrl(`/trade/${categoryUrlSlug(row.slug)}`)));
  }

  for (const row of listingRows) {
    entries.push(
      urlEntry(publicUrl(`/listings/${row.id}`), lastmodDate(row.updatedAt)),
    );
  }

  const capped = entries.slice(0, SITEMAP_MAX_URLS);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${capped.join("\n")}
</urlset>
`;
}

// ─── GET /robots.txt ──────────────────────────────────────────────────────────
router.get("/robots.txt", (_req, res) => {
  res.type("text/plain").send(ROBOTS_TXT);
});

// ─── GET /sitemap.xml ─────────────────────────────────────────────────────────
router.get("/sitemap.xml", async (_req, res) => {
  const xml = await buildSitemapXml();
  res.type("application/xml").send(xml);
});

export default router;
