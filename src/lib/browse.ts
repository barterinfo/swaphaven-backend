import { and, asc, desc, eq, gte, ilike, inArray, isNotNull, or, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { z } from "zod";
import { env } from "../config/env.js";
import { db } from "../db/client.js";
import {
  listingEmbeddingsTable,
  listingImagesTable,
  listingWantsTable,
  listingsTable,
  savedListingsTable,
  swipeStreaksTable,
  swipesTable,
  userProfilesTable,
  userWantsTable,
} from "../db/schema/index.js";
import { buildFilterConditions, haversineMilesSql } from "../search/queries.js";
import { getActiveNegotiationListingIds } from "./active-offer-listings.js";
import { recommendSearch } from "./barter-ai.js";
import { categoryById } from "./categories.js";
import { normalizeCountryCode } from "./geo-country.js";
import { computeMatchScore, isOpenToAnyCategory } from "./match-score.js";
import { filterListingImageUrls } from "./media.js";
import { hiddenOwnerIds } from "./user-blocks.js";
import { MATCH_THRESHOLD, scoreWantMatch } from "./want-match.js";

export const HOME_DECK_SIZE = 8;
export const FEED_PAGE_SIZE = 12;
export const HOME_TRENDING_SIZE = 8;
export const RECOMMENDED_PAGE_SIZE = 20;
const HOME_POOL_SIZE = 40;
const LIST_POOL_SIZE = 200;
const MAX_WANTS = 10;
const WANT_TTL_MS = 30 * 86_400_000;
/** barter-ai emits this prefix only when taste similarity is strong. */
const STRONG_TASTE_PREFIX = "Because you keep looking at";

export type BrowseCard = {
  id: string;
  title: string;
  image_url: string | null;
  condition: string;
  category: string;
  category_slug: string | null;
  estimated_value_cents: number;
  is_giveaway: boolean;
  distance_miles: number | null;
  interested_count: number;
  is_saved: boolean;
  reason: string | null;
  reason_kind: "want" | "taste" | "match" | "popular" | "seller_want" | null;
};

export type BrowsePage = { items: BrowseCard[]; next_cursor: string | null };

export type BrowseGeo = { lat?: number; lng?: number; radius?: number };

type Viewer = {
  userId: string | null;
  country: string;
  hiddenOwners: string[];
  negotiatingIds: string[];
  closetCategories: Set<string>;
  superlikesRemaining: number;
};

type Reason = Pick<BrowseCard, "reason" | "reason_kind">;

// ─── Cursors ──────────────────────────────────────────────────────────────────

const feedCursorSchema = z.object({
  /** Distance key (hundredths of a mile) or raw Postgres timestamp. */
  k: z.union([z.number().int(), z.string().regex(/^\d{4}-\d{2}-\d{2}[ T][\d:.]+$/)]),
  id: z.string().uuid(),
  /** True when the feed widened past the requested radius. */
  w: z.boolean().optional(),
});
const rankCursorSchema = z.object({
  i: z.number().int().min(0).max(LIST_POOL_SIZE * 2),
  id: z.string().uuid(),
});
export type FeedCursor = z.infer<typeof feedCursorSchema>;
export type RankCursor = z.infer<typeof rankCursorSchema>;

function encode(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function decode<T>(raw: string, schema: z.ZodType<T>): T | null {
  try {
    const parsed = schema.safeParse(JSON.parse(Buffer.from(raw, "base64url").toString()));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export const decodeFeedCursor = (raw: string) => decode(raw, feedCursorSchema);
export const decodeRankCursor = (raw: string) => decode(raw, rankCursorSchema);

// ─── Viewer context ───────────────────────────────────────────────────────────

function closetKey(category: string, categoryId: string | null): string[] {
  return [category, categoryById(categoryId)?.name ?? ""]
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
}

export async function loadViewer(userId: string | null, fallbackCountry: string): Promise<Viewer> {
  if (!userId) {
    return {
      userId,
      country: fallbackCountry,
      hiddenOwners: [],
      negotiatingIds: [],
      closetCategories: new Set(),
      superlikesRemaining: 0,
    };
  }
  const [profile, hiddenOwners, negotiatingIds, closet] = await Promise.all([
    db.query.userProfilesTable.findFirst({
      where: eq(userProfilesTable.id, userId),
      columns: { locationCountry: true, superlikesRemaining: true },
    }),
    hiddenOwnerIds(userId),
    getActiveNegotiationListingIds(userId),
    db
      .select({ category: listingsTable.category, categoryId: listingsTable.categoryId })
      .from(listingsTable)
      .where(
        and(
          eq(listingsTable.userId, userId),
          eq(listingsTable.status, "active"),
          eq(listingsTable.isGiveaway, false),
        ),
      ),
  ]);
  return {
    userId,
    country: normalizeCountryCode(profile?.locationCountry) ?? fallbackCountry,
    hiddenOwners,
    negotiatingIds,
    closetCategories: new Set(closet.flatMap((c) => closetKey(c.category, c.categoryId))),
    superlikesRemaining: profile?.superlikesRemaining ?? 2,
  };
}

async function loadQuota(viewer: Viewer & { userId: string }) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const [streak, [count]] = await Promise.all([
    db.query.swipeStreaksTable.findFirst({ where: eq(swipeStreaksTable.userId, viewer.userId) }),
    db
      .select({ value: sql<number>`count(*)::int` })
      .from(swipesTable)
      .where(and(eq(swipesTable.swiperId, viewer.userId), gte(swipesTable.createdAt, startOfDay))),
  ]);
  const limit = env.DAILY_SWIPE_LIMIT;
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const alive = streak?.lastSwipeDate === today || streak?.lastSwipeDate === yesterday;
  return {
    streak_days: alive ? streak!.currentStreak : 0,
    /** null means unlimited. */
    swipes_remaining: limit == null ? null : Math.max(0, limit - (count?.value ?? 0)),
    bonus_swipes: streak?.bonusSwipesRemaining ?? 0,
    superlikes_remaining: viewer.superlikesRemaining,
  };
}

// ─── Queries ──────────────────────────────────────────────────────────────────

function distanceFor(geo: BrowseGeo): SQL<number> | null {
  return geo.lat != null && geo.lng != null ? haversineMilesSql(geo.lat, geo.lng) : null;
}

function scope(
  viewer: Viewer,
  geo: BrowseGeo,
  filter: { category?: string; giveaway?: boolean } = {},
): SQL[] {
  const conditions = buildFilterConditions({
    category: filter.category,
    giveawayOnly: filter.giveaway,
    excludeUserId: viewer.userId ?? undefined,
    excludeOwnerIds: viewer.hiddenOwners,
    excludeListingIds: viewer.negotiatingIds,
    sort: "newest",
    limit: 1,
    offset: 0,
  });
  conditions.push(
    or(eq(listingsTable.locationCountry, viewer.country), eq(listingsTable.locationCountry, ""))!,
  );
  const distance = distanceFor(geo);
  if (distance && geo.radius) {
    const dLat = geo.radius / 69;
    const dLng = dLat / Math.max(Math.cos((geo.lat! * Math.PI) / 180), 0.01);
    conditions.push(
      sql`${listingsTable.locationLat} BETWEEN ${geo.lat! - dLat} AND ${geo.lat! + dLat}`,
      sql`${listingsTable.locationLng} BETWEEN ${geo.lng! - dLng} AND ${geo.lng! + dLng}`,
      sql`${distance} <= ${geo.radius}`,
    );
  }
  return conditions;
}

function selectRows(geo: BrowseGeo) {
  const distance = distanceFor(geo);
  return db
    .select({
      id: listingsTable.id,
      title: listingsTable.title,
      condition: listingsTable.condition,
      category: listingsTable.category,
      categoryId: listingsTable.categoryId,
      estimatedValueCents: listingsTable.estimatedValueCents,
      isGiveaway: listingsTable.isGiveaway,
      wantedCategories: listingsTable.wantedCategories,
      rightSwipeCount: listingsTable.rightSwipeCount,
      createdKey: sql<string>`${listingsTable.createdAt}::text`,
      distanceKey: distanceKeyFor(geo),
      distanceMiles: distance ?? sql<number | null>`NULL`,
    })
    .from(listingsTable);
}
type Row = Awaited<ReturnType<typeof selectRows>>[number];

/** Integer sort key so the cursor round-trips exactly; unknown distance sorts last. */
function distanceKeyFor(geo: BrowseGeo): SQL<number> {
  const distance = distanceFor(geo);
  return distance
    ? sql<number>`COALESCE(ROUND(${distance} * 100)::int, 2147483647)`
    : sql<number>`(0)::int`;
}

async function feedRows(
  viewer: Viewer,
  geo: BrowseGeo,
  opts: { category?: string; giveaway?: boolean; cursor?: FeedCursor; limit: number },
): Promise<{ rows: Row[]; nextCursor: string | null }> {
  const byDistance = distanceFor(geo) != null;
  let widened = opts.cursor?.w ?? false;

  const run = () => {
    const conditions = scope(viewer, widened ? { ...geo, radius: undefined } : geo, opts);
    const c = opts.cursor;
    if (byDistance) {
      const key = distanceKeyFor(geo);
      if (c) conditions.push(sql`(${key}, ${listingsTable.id}) > (${Number(c.k)}::int, ${c.id}::uuid)`);
      return selectRows(geo).where(and(...conditions)).orderBy(asc(key), asc(listingsTable.id)).limit(opts.limit + 1);
    }
    if (c) {
      conditions.push(sql`(${listingsTable.createdAt}, ${listingsTable.id}) < (${String(c.k)}::timestamp, ${c.id}::uuid)`);
    }
    return selectRows(geo)
      .where(and(...conditions))
      .orderBy(desc(listingsTable.createdAt), desc(listingsTable.id))
      .limit(opts.limit + 1);
  };

  let rows = await run();
  // Too little inside the radius: widen to the country so the catalog stays full.
  if (rows.length < Math.min(opts.limit, FEED_PAGE_SIZE) && !opts.cursor && geo.radius && byDistance) {
    widened = true;
    rows = await run();
  }
  const page = rows.slice(0, opts.limit);
  const last = page[page.length - 1];
  const nextCursor =
    rows.length > opts.limit && last
      ? encode({ k: byDistance ? Number(last.distanceKey) : last.createdKey, id: last.id, w: widened })
      : null;
  return { rows: page, nextCursor };
}

export function feedCursorMatches(cursor: FeedCursor, geo: BrowseGeo): boolean {
  return (distanceFor(geo) != null) === (typeof cursor.k === "number");
}

// ─── Hydration ────────────────────────────────────────────────────────────────

type Hydration = {
  covers: Map<string, string>;
  notes: Map<string, string>;
  saved: Set<string>;
};

async function hydrate(viewer: Viewer, ids: string[]): Promise<Hydration> {
  const out: Hydration = { covers: new Map(), notes: new Map(), saved: new Set() };
  const unique = [...new Set(ids)];
  if (!unique.length) return out;
  const [covers, notes, saved] = await Promise.all([
    db
      .selectDistinctOn([listingImagesTable.listingId], {
        id: listingImagesTable.listingId,
        url: listingImagesTable.url,
      })
      .from(listingImagesTable)
      .where(inArray(listingImagesTable.listingId, unique))
      .orderBy(asc(listingImagesTable.listingId), asc(listingImagesTable.position)),
    db
      .select({ id: listingWantsTable.listingId, text: listingWantsTable.freeText })
      .from(listingWantsTable)
      .where(and(inArray(listingWantsTable.listingId, unique), isNotNull(listingWantsTable.freeText))),
    viewer.userId
      ? db
          .select({ id: savedListingsTable.listingId })
          .from(savedListingsTable)
          .where(and(eq(savedListingsTable.userId, viewer.userId), inArray(savedListingsTable.listingId, unique)))
      : Promise.resolve([]),
  ]);
  for (const c of covers) {
    const url = filterListingImageUrls([c.url])[0];
    if (url) out.covers.set(c.id, url);
  }
  for (const n of notes) if (n.text?.trim()) out.notes.set(n.id, n.text.trim());
  for (const s of saved) out.saved.add(s.id);
  return out;
}

function closetMatch(viewer: Viewer, row: Row): string | null {
  if (row.isGiveaway) return null;
  const fit = computeMatchScore(row.wantedCategories ?? [], viewer.closetCategories);
  return fit.matchedWantedLabels.length ? `You have items in ${fit.matchedWantedLabels.join(", ")}` : null;
}

function catalogReason(viewer: Viewer, row: Row, h: Hydration): Reason {
  const match = closetMatch(viewer, row);
  if (match) return { reason: match, reason_kind: "match" };
  if (row.isGiveaway) return { reason: null, reason_kind: null };
  const note = h.notes.get(row.id);
  if (note) return { reason: `Wants ${note}`, reason_kind: "seller_want" };
  const wanted = row.wantedCategories ?? [];
  if (!wanted.length) return { reason: null, reason_kind: null };
  return {
    reason: isOpenToAnyCategory(wanted) ? "Open to any category" : `Wants ${wanted.slice(0, 3).join(", ")}`,
    reason_kind: "seller_want",
  };
}

function toCard(row: Row, h: Hydration, reason: Reason): BrowseCard {
  const cat = categoryById(row.categoryId);
  return {
    id: row.id,
    title: row.title,
    image_url: h.covers.get(row.id) ?? null,
    condition: row.condition,
    category: cat?.name ?? row.category,
    category_slug: cat?.slug ?? null,
    estimated_value_cents: row.estimatedValueCents,
    is_giveaway: row.isGiveaway,
    distance_miles: row.distanceMiles == null ? null : Math.round(Number(row.distanceMiles) * 10) / 10,
    interested_count: row.rightSwipeCount,
    is_saved: h.saved.has(row.id),
    ...reason,
  };
}

// ─── Recommendations ──────────────────────────────────────────────────────────

type Want = { queryText: string; categorySlug: string | null; embedding: number[] | null };
type Ranked = { row: Row } & Reason;

function loadWants(userId: string): Promise<Want[]> {
  return db
    .select({
      queryText: userWantsTable.queryText,
      categorySlug: userWantsTable.categorySlug,
      embedding: userWantsTable.embedding,
    })
    .from(userWantsTable)
    .where(
      and(
        eq(userWantsTable.userId, userId),
        eq(userWantsTable.status, "active"),
        gte(userWantsTable.createdAt, new Date(Date.now() - WANT_TTL_MS)),
      ),
    )
    .orderBy(desc(userWantsTable.createdAt))
    .limit(MAX_WANTS);
}

function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (m) => `\\${m}`);
}

async function candidatePool(
  viewer: Viewer & { userId: string },
  geo: BrowseGeo,
  wants: Want[],
  cap: number,
  excludeSwiped: boolean,
): Promise<Row[]> {
  const base = (g: BrowseGeo) => {
    const c = scope(viewer, g);
    if (excludeSwiped) {
      c.push(sql`NOT EXISTS (SELECT 1 FROM ${swipesTable} WHERE ${swipesTable.swiperId} = ${viewer.userId} AND ${swipesTable.listingId} = ${listingsTable.id})`);
    }
    return c;
  };
  const order = distanceFor(geo)
    ? [asc(distanceKeyFor(geo)), desc(listingsTable.createdAt)]
    : [desc(listingsTable.createdAt)];
  const wide = { ...geo, radius: undefined };

  // Reserve slots for likely want matches so a small pool does not miss them.
  const wantFilters = wants.flatMap((w) => {
    const f: SQL[] = [ilike(listingsTable.title, `%${escapeLike(w.queryText.trim())}%`)];
    if (w.categorySlug) {
      f.push(...buildFilterConditions({ category: w.categorySlug, sort: "newest", limit: 1, offset: 0 }).slice(1));
    }
    return f;
  });

  const [targeted, nearby] = await Promise.all([
    wantFilters.length
      ? selectRows(geo).where(and(...base(wide), or(...wantFilters))).orderBy(...order).limit(Math.floor(cap / 2))
      : Promise.resolve([] as Row[]),
    selectRows(geo).where(and(...base(geo))).orderBy(...order).limit(cap),
  ]);
  let general = nearby;
  if (geo.radius && nearby.length < Math.min(cap, HOME_DECK_SIZE)) {
    general = await selectRows(geo).where(and(...base(wide))).orderBy(...order).limit(cap);
  }
  const byId = new Map<string, Row>();
  for (const r of [...targeted, ...general]) if (!byId.has(r.id)) byId.set(r.id, r);
  return [...byId.values()].slice(0, cap);
}

/** Tiers: active wants, strong taste, closet match, nearby popular. */
async function rankRecommendations(
  viewer: Viewer & { userId: string },
  geo: BrowseGeo,
  wantsPromise: Promise<Want[]>,
  opts: { cap: number; deck: boolean },
): Promise<Ranked[]> {
  const wants = await wantsPromise;
  const pool = await candidatePool(viewer, geo, wants, opts.cap, opts.deck);
  if (!pool.length) return [];
  const ids = pool.map((r) => r.id);

  const [ranked, embeddings] = await Promise.all([
    recommendSearch({
      userId: viewer.userId,
      candidateIds: ids,
      excludeIds: [],
      excludeOwnerIds: [],
      country: viewer.country,
      limit: ids.length,
      tasteOnly: true,
    }),
    wants.some((w) => w.embedding?.length)
      ? db
          .select({ id: listingEmbeddingsTable.listingId, embedding: listingEmbeddingsTable.embedding })
          .from(listingEmbeddingsTable)
          .where(inArray(listingEmbeddingsTable.listingId, ids))
      : Promise.resolve([]),
  ]);
  const aiUp = !ranked.skipped && ranked.items.length > 0;
  const ai = new Map(ranked.skipped ? [] : ranked.items.map((i) => [i.listingId, i]));
  const emb = new Map(embeddings.map((e) => [e.id, e.embedding]));

  const scored = pool.map((row, index) => {
    let best: { want: Want; score: number } | null = null;
    for (const want of wants) {
      const embedding = emb.get(row.id);
      let score = scoreWantMatch(want, {
        title: row.title,
        category: row.category,
        categorySlug: categoryById(row.categoryId)?.slug,
        embedding,
      });
      // Without embeddings the shared score tops out at 0.7, so accept a title hit.
      const q = want.queryText.trim().toLowerCase();
      if ((!embedding?.length || !want.embedding?.length) && q && row.title.toLowerCase().includes(q)) {
        score = Math.max(score, MATCH_THRESHOLD);
      }
      if (score >= MATCH_THRESHOLD && (!best || score > best.score)) best = { want, score };
    }
    const item = ai.get(row.id);
    const tie = item?.score ?? 0;
    if (best) {
      return { row, tier: 0, score: best.score, index, reason: `You asked for ${best.want.queryText.trim()}`, reason_kind: "want" as const };
    }
    if (item?.reason?.startsWith(STRONG_TASTE_PREFIX)) {
      return { row, tier: 1, score: tie, index, reason: item.reason, reason_kind: "taste" as const };
    }
    const match = closetMatch(viewer, row);
    if (match) return { row, tier: 2, score: tie, index, reason: match, reason_kind: "match" as const };
    return { row, tier: 3, score: row.rightSwipeCount, index, reason: "Popular near you", reason_kind: "popular" as const };
  });
  scored.sort((a, b) => a.tier - b.tier || b.score - a.score || a.index - b.index);

  // The deck keeps only strong matches; later tiers fill it when those run short.
  const strong = scored.filter((s) => s.tier <= 1);
  const picked = !opts.deck
    ? scored
    : (aiUp && strong.length >= HOME_DECK_SIZE / 2 ? strong : scored).slice(0, HOME_DECK_SIZE);
  return picked.map(({ row, reason, reason_kind }) => ({ row, reason, reason_kind }));
}

// ─── Endpoints ────────────────────────────────────────────────────────────────

export async function loadBrowseHome(viewer: Viewer, geo: BrowseGeo, wants: Promise<Want[]>) {
  const signedIn = viewer.userId ? { ...viewer, userId: viewer.userId } : null;
  const [quota, recommended, feed, trending] = await Promise.all([
    signedIn ? loadQuota(signedIn) : null,
    signedIn
      ? rankRecommendations(signedIn, geo, wants, { cap: HOME_POOL_SIZE, deck: true }).catch((err) => {
          console.error("[browse/home] recommendations failed:", err);
          return [] as Ranked[];
        })
      : ([] as Ranked[]),
    feedRows(viewer, geo, { limit: FEED_PAGE_SIZE }),
    selectRows(geo)
      .where(and(...scope(viewer, { ...geo, radius: undefined })))
      .orderBy(desc(listingsTable.rightSwipeCount), desc(listingsTable.createdAt))
      .limit(HOME_TRENDING_SIZE),
  ]);
  const h = await hydrate(viewer, [
    ...recommended.map((r) => r.row.id),
    ...feed.rows.map((r) => r.id),
    ...trending.map((r) => r.id),
  ]);
  return {
    quota,
    recommended: recommended.map(({ row, ...reason }) => toCard(row, h, reason)),
    feed: { items: feed.rows.map((r) => toCard(r, h, catalogReason(viewer, r, h))), next_cursor: feed.nextCursor },
    trending: trending.map((r) => toCard(r, h, catalogReason(viewer, r, h))),
  };
}

export function preloadWants(userId: string | null): Promise<Want[]> {
  if (!userId) return Promise.resolve([]);
  return loadWants(userId).catch((err) => {
    console.error("[browse] wants lookup failed:", err);
    return [];
  });
}

export async function loadBrowseFeed(
  viewer: Viewer,
  geo: BrowseGeo,
  opts: { category?: string; giveaway?: boolean; cursor?: FeedCursor; limit: number },
): Promise<BrowsePage> {
  const feed = await feedRows(viewer, geo, opts);
  const h = await hydrate(viewer, feed.rows.map((r) => r.id));
  return { items: feed.rows.map((r) => toCard(r, h, catalogReason(viewer, r, h))), next_cursor: feed.nextCursor };
}

export async function loadBrowseRecommended(
  viewer: Viewer,
  geo: BrowseGeo,
  wants: Promise<Want[]>,
  opts: { cursor?: RankCursor; limit: number },
): Promise<BrowsePage> {
  const ranked = await rankRecommendations({ ...viewer, userId: viewer.userId! }, geo, wants, {
    cap: LIST_POOL_SIZE,
    deck: false,
  });
  let start = 0;
  if (opts.cursor) {
    const at = ranked.findIndex((r) => r.row.id === opts.cursor!.id);
    start = at >= 0 ? at + 1 : opts.cursor.i;
  }
  const page = ranked.slice(start, start + opts.limit);
  const end = start + page.length;
  const h = await hydrate(viewer, page.map((r) => r.row.id));
  return {
    items: page.map(({ row, ...reason }) => toCard(row, h, reason)),
    next_cursor: page.length && end < ranked.length ? encode({ i: end, id: page[page.length - 1]!.row.id }) : null,
  };
}
