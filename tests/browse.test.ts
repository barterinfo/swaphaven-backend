import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { eq } from "drizzle-orm";
import { app } from "./helpers/app.js";
import { createGiveaway, createListing, registerUser } from "./helpers/fixtures.js";
import { testDb } from "./helpers/db.js";
import { listingsTable, userWantsTable } from "../src/db/schema/index.js";
import { recommendSearch } from "../src/lib/barter-ai.js";
import { categoryIdBySlug } from "../src/lib/categories.js";

vi.mock("../src/lib/barter-ai.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/lib/barter-ai.js")>();
  return {
    ...actual,
    recommendSearch: vi.fn(async () => ({ skipped: true })),
    scheduleListingEmbed: vi.fn(),
    embedListingAwait: vi.fn(async () => undefined),
  };
});

const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
const ids = (items: Array<{ id: string }>) => items.map((i) => i.id);

beforeEach(() => {
  vi.mocked(recommendSearch).mockReset();
  vi.mocked(recommendSearch).mockResolvedValue({ skipped: true });
});

describe("GET /api/browse/home", () => {
  it("serves guests a slim, cacheable catalog", async () => {
    const owner = await registerUser();
    const listing = await createListing(owner.accessToken, { description: "long text" });
    const res = await request(app).get("/api/browse/home");
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("public, max-age=30");
    expect(res.body.quota).toBeNull();
    expect(res.body.recommended).toEqual([]);
    expect(ids(res.body.feed.items)).toEqual([listing.id]);
    expect(ids(res.body.trending)).toEqual([listing.id]);
    expect(res.body.feed.items[0]).not.toHaveProperty("description");
  });

  it("ranks wants before taste before closet matches", async () => {
    const owner = await registerUser();
    const viewer = await registerUser();
    await createListing(viewer.accessToken, { category: "books" });
    const popular = await createListing(owner.accessToken, { title: "Lamp" });
    const closet = await createListing(owner.accessToken, { title: "Chair" });
    await testDb.update(listingsTable).set({ wantedCategories: ["Books"] }).where(eq(listingsTable.id, closet.id));
    const taste = await createListing(owner.accessToken, { title: "Lens" });
    const want = await createListing(owner.accessToken, { title: "Standing fan", category: "home_kitchen" });
    await testDb.insert(userWantsTable).values({
      userId: viewer.user.id,
      queryText: "standing fan",
      queryNormalized: "standing fan",
      categorySlug: "home_kitchen",
    });
    vi.mocked(recommendSearch).mockResolvedValue({
      skipped: false,
      items: [{ listingId: taste.id, score: 0.9, reason: "Because you keep looking at cameras" }],
    });

    const res = await request(app).get("/api/browse/home").set(auth(viewer.accessToken));
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("private, no-store");
    expect(res.body.quota).toMatchObject({ streak_days: 0, superlikes_remaining: expect.any(Number) });
    expect(ids(res.body.recommended)).toEqual([want.id, taste.id, closet.id, popular.id]);
    expect(res.body.recommended.map((c: { reason: string }) => c.reason)).toEqual([
      "You asked for standing fan",
      "Because you keep looking at cameras",
      "You have items in Books",
      "Popular near you",
    ]);
    expect(vi.mocked(recommendSearch).mock.calls[0]![0]).toMatchObject({ tasteOnly: true });
  });

  it("hides swiped cards from the deck only", async () => {
    const owner = await registerUser();
    const viewer = await registerUser();
    const listing = await createListing(owner.accessToken);
    await request(app).post("/api/swipe").set(auth(viewer.accessToken)).send({ listingId: listing.id, direction: "left" });
    await request(app).post(`/api/saved/${listing.id}`).set(auth(viewer.accessToken));

    const home = await request(app).get("/api/browse/home").set(auth(viewer.accessToken));
    expect(home.body.recommended).toEqual([]);
    expect(home.body.quota.streak_days).toBe(1);
    expect(home.body.feed.items[0]).toMatchObject({ id: listing.id, is_saved: true });

    const all = await request(app).get("/api/browse/recommended").set(auth(viewer.accessToken));
    expect(ids(all.body.items)).toEqual([listing.id]);
  });
});

describe("GET /api/browse/feed", () => {
  it.each(["", "&lat=1.35&lng=103.8&radius=20"])("pages by cursor without gaps (%s)", async (geo) => {
    const owner = await registerUser();
    const created = [];
    for (let i = 0; i < 5; i++) {
      const l = await createListing(owner.accessToken);
      await testDb
        .update(listingsTable)
        .set({ locationLat: String(1.35 + (i % 3) * 0.01), locationLng: "103.8", locationCountry: "SG" })
        .where(eq(listingsTable.id, l.id));
      created.push(l.id);
    }
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const res: request.Response = await request(app).get(
        `/api/browse/feed?limit=2${geo}${cursor ? `&cursor=${cursor}` : ""}`,
      );
      expect(res.status).toBe(200);
      seen.push(...ids(res.body.items));
      cursor = res.body.next_cursor;
    } while (cursor);
    expect(seen.sort()).toEqual(created.sort());
  });

  it("filters by category and giveaway, and rejects bad cursors", async () => {
    const owner = await registerUser();
    const book = await createListing(owner.accessToken, { categoryId: categoryIdBySlug("books") });
    const free = await createGiveaway(owner.accessToken);
    expect(ids((await request(app).get("/api/browse/feed?category=books")).body.items)).toEqual([book.id]);
    expect(ids((await request(app).get("/api/browse/feed?giveaway=true")).body.items)).toEqual([free.id]);
    expect((await request(app).get("/api/browse/feed?cursor=nope")).status).toBe(400);
  });
});

describe("GET /api/browse/recommended", () => {
  it("requires auth and pages", async () => {
    expect((await request(app).get("/api/browse/recommended")).status).toBe(401);
    const owner = await registerUser();
    const viewer = await registerUser();
    for (let i = 0; i < 3; i++) await createListing(owner.accessToken);
    const first = await request(app).get("/api/browse/recommended?limit=2").set(auth(viewer.accessToken));
    const second = await request(app)
      .get(`/api/browse/recommended?limit=2&cursor=${first.body.next_cursor}`)
      .set(auth(viewer.accessToken));
    expect(second.body.items).toHaveLength(1);
    expect(second.body.next_cursor).toBeNull();
    expect(new Set(ids([...first.body.items, ...second.body.items])).size).toBe(3);
  });
});
