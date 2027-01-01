import { Router } from "express";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "../db/client.js";
import { listingImagesTable, listingsTable } from "../db/schema/index.js";
import { env } from "../config/env.js";
import {
  CANONICAL_CATEGORIES,
  categoryFromUrlSlug,
  categoryUrlSlug,
} from "../lib/categories.js";
import { filterListingImageUrls } from "../lib/media.js";
import { publicUrl } from "../lib/public-site.js";
import { escapeHtml, serializeJsonLd, storePlatformForUserAgent } from "../lib/share-preview.js";
import { p } from "../lib/route-helpers.js";

const router = Router();

const LISTING_CARD_LIMIT = 24;

// Listing photos are HTTPS S3/CDN URLs; default Helmet img-src is 'self' only.
const MARKETING_PAGE_CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "connect-src 'self'",
  "font-src 'self' https: data:",
  "frame-ancestors 'self'",
  "img-src 'self' https: data:",
  "object-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
].join("; ");

router.use((_req, res, next) => {
  res.setHeader("Content-Security-Policy", MARKETING_PAGE_CSP);
  next();
});

type ListingCard = {
  id: string;
  title: string;
  imageUrl: string | null;
  locationCity: string;
};

const STYLES = `
    :root { color-scheme: dark; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      margin: 0; padding: 0; background: #0f0f12; color: #f5f5f7;
      line-height: 1.6;
    }
    .wrap { max-width: 46rem; margin: 0 auto; padding: 2rem 1.5rem 4rem; }
    nav.top { display: flex; flex-wrap: wrap; gap: 0.75rem 1rem; margin-bottom: 2rem; font-size: 0.9rem; }
    h1 { font-size: 1.85rem; margin: 0 0 0.75rem; letter-spacing: -0.03em; }
    h2 { font-size: 1.15rem; margin-top: 2rem; }
    p, li { color: #d4d4d8; font-size: 0.98rem; }
    a { color: #a78bfa; }
    .lead { font-size: 1.05rem; color: #e4e4e7; }
    .stores { display: flex; flex-wrap: wrap; gap: 0.75rem; margin: 1.25rem 0 0.5rem; }
    .store {
      display: inline-block; padding: 0.7rem 1rem; border-radius: 0.75rem;
      background: #7c3aed; color: #fff; text-decoration: none; font-weight: 700;
    }
    .store:hover { text-decoration: none; filter: brightness(1.08); }
    .cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.85rem; margin-top: 1rem; }
    @media (min-width: 640px) { .cards { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    .card { color: inherit; text-decoration: none; }
    .card img, .card .ph {
      width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 0.75rem;
      background: #27272a; display: block;
    }
    .card span { display: block; margin-top: 0.4rem; font-size: 0.88rem; font-weight: 600; }
    .card small { display: block; color: #a1a1aa; font-size: 0.78rem; }
    .cats { display: flex; flex-wrap: wrap; gap: 0.5rem; padding: 0; list-style: none; }
    .cats a {
      display: inline-block; padding: 0.35rem 0.7rem; border-radius: 999px;
      border: 1px solid #3f3f46; color: #e4e4e7; text-decoration: none; font-size: 0.85rem;
    }
    footer { margin-top: 2.5rem; color: #a1a1aa; font-size: 0.85rem; }
    footer a { color: #a1a1aa; }
    .faq h3 { font-size: 1rem; margin: 1.1rem 0 0.35rem; color: #f5f5f7; }
`;

function storeButtons(platform: "ios" | "android" | "both"): string {
  const ios = platform === "android" ? null : env.IOS_APP_STORE_URL;
  const android = platform === "ios" ? null : env.ANDROID_PLAY_STORE_URL;
  const buttons: string[] = [];
  if (ios) {
    buttons.push(`<a class="store" href="${escapeHtml(ios)}" rel="noopener noreferrer">App Store</a>`);
  }
  if (android) {
    buttons.push(`<a class="store" href="${escapeHtml(android)}" rel="noopener noreferrer">Google Play</a>`);
  }
  return buttons.length ? `<div class="stores">${buttons.join("")}</div>` : "";
}

function requestPlatform(userAgent: string | undefined): "ios" | "android" | "both" {
  return storePlatformForUserAgent(String(userAgent ?? ""));
}

function categoryListHtml(): string {
  const items = CANONICAL_CATEGORIES.map(
    (c) =>
      `<li><a href="/trade/${escapeHtml(categoryUrlSlug(c.slug))}">${escapeHtml(c.name)}</a></li>`,
  ).join("");
  return `<ul class="cats">${items}</ul>`;
}

function listingCardsHtml(items: ListingCard[]): string {
  if (!items.length) return "";
  const cards = items
    .map((item) => {
      const photo = item.imageUrl
        ? `<img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.title)}" loading="lazy" referrerpolicy="no-referrer" />`
        : `<div class="ph" aria-hidden="true"></div>`;
      const area = item.locationCity.trim() || "Singapore";
      return `<a class="card" href="/listings/${escapeHtml(item.id)}">
  ${photo}
  <span>${escapeHtml(item.title)}</span>
  <small>${escapeHtml(area)}</small>
</a>`;
    })
    .join("");
  return `<div class="cards">${cards}</div>`;
}

function pageHtml(opts: {
  title: string;
  description: string;
  canonicalPath: string;
  robots: string;
  bodyHtml: string;
  platform: "ios" | "android" | "both";
  jsonLd?: unknown;
}): string {
  const canonical = publicUrl(opts.canonicalPath);
  const jsonLd = opts.jsonLd
    ? `<script type="application/ld+json">${serializeJsonLd(opts.jsonLd)}</script>`
    : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(opts.title)}</title>
  <meta name="description" content="${escapeHtml(opts.description)}" />
  <meta name="robots" content="${escapeHtml(opts.robots)}" />
  <link rel="canonical" href="${escapeHtml(canonical)}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${escapeHtml(opts.title)}" />
  <meta property="og:description" content="${escapeHtml(opts.description)}" />
  <meta property="og:url" content="${escapeHtml(canonical)}" />
  ${jsonLd}
  <style>${STYLES}</style>
</head>
<body>
  <div class="wrap">
    <nav class="top" aria-label="Barter pages">
      <a href="/">Home</a>
      <a href="/how-it-works">How it works</a>
      <a href="/trade-in-singapore">Trade in Singapore</a>
      <a href="/carousell-alternative">Carousell alternative</a>
      <a href="/free-items">Free items</a>
    </nav>
    ${opts.bodyHtml}
    ${storeButtons(opts.platform)}
    <footer>
      <a href="/">Home</a> ·
      <a href="/privacy">Privacy</a> ·
      <a href="/terms">Terms</a> ·
      <a href="/delete-account">Delete account</a>
    </footer>
  </div>
</body>
</html>`;
}

async function loadListingCards(opts: {
  categoryId?: string;
  giveawayOnly?: boolean;
}): Promise<ListingCard[]> {
  const cover = db
    .selectDistinctOn([listingImagesTable.listingId], {
      listingId: listingImagesTable.listingId,
      url: listingImagesTable.url,
    })
    .from(listingImagesTable)
    .orderBy(asc(listingImagesTable.listingId), asc(listingImagesTable.position))
    .as("cover");

  const conditions = [eq(listingsTable.status, "active")];
  if (opts.categoryId) conditions.push(eq(listingsTable.categoryId, opts.categoryId));
  if (opts.giveawayOnly) conditions.push(eq(listingsTable.isGiveaway, true));

  const rows = await db
    .select({
      id: listingsTable.id,
      title: listingsTable.title,
      locationCity: listingsTable.locationCity,
      imageUrl: cover.url,
    })
    .from(listingsTable)
    .leftJoin(cover, eq(cover.listingId, listingsTable.id))
    .where(and(...conditions))
    .orderBy(desc(listingsTable.createdAt))
    .limit(LISTING_CARD_LIMIT);

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    locationCity: row.locationCity,
    imageUrl: row.imageUrl ? (filterListingImageUrls([row.imageUrl])[0] ?? null) : null,
  }));
}

router.get("/how-it-works", (req, res) => {
  res.type("html").send(
    pageHtml({
      title: "How to trade items in Singapore · Barter",
      description:
        "List what you have, say what you want back, find nearby items, make an offer, and meet locally. Barter is the exchange app for unused items in Singapore.",
      canonicalPath: "/how-it-works",
      robots: "index, follow",
      platform: requestPlatform(req.headers["user-agent"]),
      bodyHtml: `
    <h1>How to trade items in Singapore</h1>
    <p class="lead">Barter is the app for trading unused items with people nearby in Singapore. Make your unused item your currency.</p>
    <p>You list what you have, say what you want back, and meet locally. The unused item is what you bring to the trade.</p>
    <h2>1. List what you have</h2>
    <p>Add photos, condition, and a public area. Other traders see the item and a nearby place name, not a street address.</p>
    <h2>2. Say what you want back</h2>
    <p>Pick the categories you want in exchange. A small cash top-up can even a trade when values differ.</p>
    <h2>3. Find nearby items</h2>
    <p>Swipe listings or open Nearby to see preloved items around you.</p>
    <h2>4. Make an offer</h2>
    <p>Offer one item or a bundle from your closet. Chat opens after you are aligned.</p>
    <h2>5. Meet locally</h2>
    <p>Arrange a public meetup, often at an MRT station or mall, complete the trade, and leave a sealed review. Barter does not ship items.</p>
    <p>Next: <a href="/trade-in-singapore">Barter app Singapore</a> · <a href="/carousell-alternative">Carousell alternative</a> · <a href="/free-items">Free items</a></p>
`,
    }),
  );
});

router.get("/trade-in-singapore", (req, res) => {
  const faqs = [
    {
      q: "Is Barter a barter app in Singapore?",
      a: "Yes. Barter is a Singapore app for trading unused and preloved items with people nearby. You list what you have, say what you want back, and meet locally.",
    },
    {
      q: "Do I need cash to trade on Barter?",
      a: "The unused item is what you bring to the trade. A small cash top-up can even a trade when values differ.",
    },
    {
      q: "Where do Barter meetups happen?",
      a: "After an offer is accepted, you arrange a public meetup, often at an MRT station or mall. Barter does not ship items.",
    },
    {
      q: "What can I trade in Singapore?",
      a: "People trade clothing, electronics, furniture, books, baby items, and other unused household goods. Browse the category pages to see current listings.",
    },
    {
      q: "Is Barter free to use?",
      a: "Yes. Download Barter on iOS or Android, list unused items, and trade with people nearby.",
    },
    {
      q: "Can I give an item away for free?",
      a: "Yes. Some listings are giveaways. Open Free items to see current giveaways, then arrange a local pickup in the app.",
    },
  ];

  res.type("html").send(
    pageHtml({
      title: "Trade unused items in Singapore · Barter app",
      description:
        "Trade unused and preloved items in Singapore with Barter. List what you have, say what you want back, and meet at a public place nearby.",
      canonicalPath: "/trade-in-singapore",
      robots: "index, follow",
      platform: requestPlatform(req.headers["user-agent"]),
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.q,
          acceptedAnswer: { "@type": "Answer", text: faq.a },
        })),
      },
      bodyHtml: `
    <h1>Trade unused items in Singapore</h1>
    <p class="lead">Barter is a Singapore trade app for unused and preloved items. List what you have, find nearby items, and meet locally. Make your unused item your currency.</p>
    <p>People use Barter when they want to trade clothing, electronics, furniture, books, baby items, and more. The unused item is what you bring to the exchange.</p>
    <h2>Why nearby trading works in Singapore</h2>
    <p>Singapore is compact, so a local handover is usually a short MRT ride. HDB and condo storage is limited, which is why unused items pile up quickly. Trading nearby lets those items move on without shipping.</p>
    <h2>What people trade in Singapore</h2>
    <p>Clothing, electronics, furniture, books, baby and kids items, cameras, sports gear, and household goods are common. Open a category page to see current listings, then continue in the app to make an offer.</p>
    <h2>Nearby listings and public meetups</h2>
    <p>Nearby shows listings around your area. After an offer is accepted, you arrange a public meetup, often at an MRT station or mall. Other traders see a nearby place name, not a street address. Barter does not ship items.</p>
    <h2>How trading works</h2>
    <p>List what you have, say what you want back, make an offer from your closet, then chat and meet. A small cash top-up can even a trade when values differ. Read the full steps on <a href="/how-it-works">how Barter works</a>.</p>
    <h2>Stay safe when you meet</h2>
    <p>Keep the conversation in the app, meet in a public place, and check the item before you complete the trade. Barter does not take in-app payments. You and the other trader arrange the handover in person.</p>
    <h2>Looking for a Carousell alternative?</h2>
    <p>Carousell is built around buying and selling. Barter is for trading unused items with someone nearby. See <a href="/carousell-alternative">Barter as a Carousell alternative</a>.</p>
    <h2>Browse by category</h2>
    ${categoryListHtml()}
    <h2>Questions about trading in Singapore</h2>
    <div class="faq">
      ${faqs.map((faq) => `<h3>${escapeHtml(faq.q)}</h3><p>${escapeHtml(faq.a)}</p>`).join("")}
    </div>
    <p>Also see <a href="/free-items">free items</a>.</p>
`,
    }),
  );
});

router.get("/carousell-alternative", (req, res) => {
  const faqs = [
    {
      q: "Is Barter a Carousell alternative in Singapore?",
      a: "Barter is an alternative when you want to trade an unused item for something you want back. Carousell remains a marketplace for buying and selling.",
    },
    {
      q: "Can I still use Carousell?",
      a: "Yes. Barter does not replace Carousell. Use Barter when you want to trade what you have for something you want back.",
    },
    {
      q: "How is trading on Barter different?",
      a: "You list what you have, say what you want back, offer an item or a bundle, then meet locally. A small cash top-up can even a trade when values differ.",
    },
    {
      q: "Does Barter ship items like some Carousell deals?",
      a: "No. Barter is for local meetups in Singapore. You arrange a public handover, often at an MRT station or mall.",
    },
    {
      q: "Can I give items away on Barter?",
      a: "Yes. Some listings are giveaways. See Free items, then arrange pickup in the app.",
    },
  ];

  res.type("html").send(
    pageHtml({
      title: "Carousell alternative for trading in Singapore · Barter",
      description:
        "Looking for a Carousell alternative in Singapore? Barter is the app for trading unused items nearby. List what you have, say what you want back, and meet locally.",
      canonicalPath: "/carousell-alternative",
      robots: "index, follow",
      platform: requestPlatform(req.headers["user-agent"]),
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.q,
          acceptedAnswer: { "@type": "Answer", text: faq.a },
        })),
      },
      bodyHtml: `
    <h1>A Carousell alternative for trading in Singapore</h1>
    <p class="lead">Carousell is Singapore’s well-known marketplace for buying and selling. Barter is for people who want to trade an unused item for something they want back.</p>
    <p>If you searched for a Carousell alternative because you want to trade, Barter is built for that. You list what you have, say what you want back, and meet nearby.</p>
    <h2>When Barter is the better fit</h2>
    <p>Use Barter when the item still has life left and you want to trade it for something else. You say what you have and what you want back. The unused item is your currency. You can offer one item or a bundle from your closet.</p>
    <h2>When Carousell is the better fit</h2>
    <p>Use Carousell when you want to sell an item for money, or buy something with cash. Barter does not try to be a cash marketplace. Many people keep both apps: Carousell for cash deals, Barter for trades.</p>
    <h2>How trading on Barter works</h2>
    <p>List photos, condition, and a public area. Nearby traders can find the item. You offer one item or a bundle from your closet, chat after you are aligned, then meet at a public place such as an MRT station or mall. Read <a href="/how-it-works">how Barter works</a> or browse <a href="/trade-in-singapore">trade unused items in Singapore</a>.</p>
    <h2>What stays the same in Singapore</h2>
    <p>Meet in public, check the item, and keep the chat in the app. Other traders see a nearby place name, not a street address. Barter does not ship items and does not take in-app payments.</p>
    <h2>Questions about Barter and Carousell</h2>
    <div class="faq">
      ${faqs.map((faq) => `<h3>${escapeHtml(faq.q)}</h3><p>${escapeHtml(faq.a)}</p>`).join("")}
    </div>
`,
    }),
  );
});

router.get("/free-items", async (req, res) => {
  const items = await loadListingCards({ giveawayOnly: true });
  const list = items.length
    ? listingCardsHtml(items)
    : `<p>No free items are listed right now. Open Barter to give something away or check back later.</p>`;

  res.type("html").send(
    pageHtml({
      title: "Free items in Singapore · Barter",
      description:
        "Find free items nearby in Singapore. Barter giveaways let people pass unused items on without a trade.",
      canonicalPath: "/free-items",
      robots: items.length ? "index, follow" : "noindex, follow",
      platform: requestPlatform(req.headers["user-agent"]),
      bodyHtml: `
    <h1>Free items in Singapore</h1>
    <p class="lead">Giveaways on Barter are unused items people want to pass on. Open a listing, then continue in the app to arrange a local pickup.</p>
    ${list}
    <p>Looking to trade instead? See <a href="/trade-in-singapore">trade unused items in Singapore</a> or <a href="/how-it-works">how it works</a>.</p>
`,
    }),
  );
});

router.get("/trade/:slug", async (req, res) => {
  const slug = p(req.params["slug"]);
  const category = categoryFromUrlSlug(slug);
  if (!category) {
    return res.status(404).type("html").send("<!DOCTYPE html><title>Not found</title><h1>Category not found</h1>");
  }

  const items = await loadListingCards({ categoryId: category.id });
  const urlSlug = categoryUrlSlug(category.slug);
  const name = category.name;
  const list = items.length
    ? listingCardsHtml(items)
    : `<p>No active ${escapeHtml(name.toLowerCase())} listings right now. Download Barter to list one, or browse <a href="/trade-in-singapore">all categories</a>.</p>`;

  return res.type("html").send(
    pageHtml({
      title: `Trade ${name.toLowerCase()} items in Singapore · Barter`,
      description: `Trade unused and preloved ${name.toLowerCase()} items nearby in Singapore. Browse current Barter listings and continue in the app.`,
      canonicalPath: `/trade/${urlSlug}`,
      robots: items.length ? "index, follow" : "noindex, follow",
      platform: requestPlatform(req.headers["user-agent"]),
      bodyHtml: `
    <h1>Trade ${escapeHtml(name.toLowerCase())} items in Singapore</h1>
    <p class="lead">Preloved ${escapeHtml(name.toLowerCase())} listings on Barter. Open an item, then trade in the app with someone nearby.</p>
    ${list}
    <h2>Other categories</h2>
    ${categoryListHtml()}
    <p><a href="/trade-in-singapore">Trade in Singapore</a> · <a href="/how-it-works">How it works</a></p>
`,
    }),
  );
});

export default router;
