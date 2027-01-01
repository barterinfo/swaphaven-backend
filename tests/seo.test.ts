import { describe, it, expect } from "vitest";
import request from "supertest";
import { eq } from "drizzle-orm";
import { app } from "./helpers/app.js";
import { registerUser, createListing, createGiveaway } from "./helpers/fixtures.js";
import { testDb } from "./helpers/db.js";
import { listingsTable } from "../src/db/schema/index.js";

describe("GET /robots.txt", () => {
  it("allows the homepage and points at the sitemap", async () => {
    const res = await request(app).get("/robots.txt");

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/plain/);
    expect(res.text).toContain("User-agent: *");
    expect(res.text).toContain("Allow: /");
    expect(res.text).toContain("Disallow: /api/");
    expect(res.text).toContain("Disallow: /users/");
    expect(res.text).toContain("Sitemap: https://www.bartersg.com/sitemap.xml");
  });
});

describe("GET /sitemap.xml", () => {
  it("returns XML with the homepage and an active listing", async () => {
    const { accessToken } = await registerUser();
    const listing = await createListing(accessToken, {
      title: "Sitemap Active Camera",
      category: "cameras",
    });

    const res = await request(app).get("/sitemap.xml");

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/xml/);
    expect(res.text).toContain("<urlset");
    expect(res.text).toContain("<loc>https://www.bartersg.com/</loc>");
    expect(res.text).toContain("<loc>https://www.bartersg.com/how-it-works</loc>");
    expect(res.text).toContain("<loc>https://www.bartersg.com/trade-in-singapore</loc>");
    expect(res.text).toContain("<loc>https://www.bartersg.com/carousell-alternative</loc>");
    expect(res.text).toContain(`<loc>https://www.bartersg.com/listings/${listing.id}</loc>`);
    expect(res.text).toContain("<loc>https://www.bartersg.com/trade/cameras</loc>");
    expect(res.text).not.toContain("/users/");
  });

  it("omits deleted listings", async () => {
    const { accessToken } = await registerUser();
    const listing = await createListing(accessToken, {
      title: "Sitemap Deleted Guitar",
    });

    await testDb
      .update(listingsTable)
      .set({ status: "deleted" })
      .where(eq(listingsTable.id, listing.id));

    const res = await request(app).get("/sitemap.xml");

    expect(res.status).toBe(200);
    expect(res.text).not.toContain(`/listings/${listing.id}`);
  });
});

describe("public marketing pages", () => {
  it("serves how-it-works with a canonical tag", async () => {
    const res = await request(app).get("/how-it-works");

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/html/);
    expect(res.text).toContain("How to trade items in Singapore");
    expect(res.text).toContain('rel="canonical" href="https://www.bartersg.com/how-it-works"');
    expect(res.text).toContain("App Store");
    expect(res.text).toContain("Google Play");
  });

  it("shows only the App Store button on iPhone marketing pages", async () => {
    const res = await request(app)
      .get("/how-it-works")
      .set(
        "User-Agent",
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
      );

    expect(res.status).toBe(200);
    expect(res.text).toContain("App Store");
    expect(res.text).not.toContain("Google Play");
  });

  it("shows only the Google Play button on Android marketing pages", async () => {
    const res = await request(app)
      .get("/how-it-works")
      .set(
        "User-Agent",
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124.0.0.0 Mobile Safari/537.36",
      );

    expect(res.status).toBe(200);
    expect(res.text).toContain("Google Play");
    expect(res.text).not.toContain("App Store");
  });

  it("serves trade-in-singapore with category links", async () => {
    const res = await request(app).get("/trade-in-singapore");

    expect(res.status).toBe(200);
    expect(res.text).toContain("Trade unused items in Singapore");
    expect(res.text).toContain("<title>Trade unused items in Singapore · Barter app</title>");
    expect(res.text).toContain('href="/trade/baby-kids"');
    expect(res.text).toContain('href="/carousell-alternative"');
    expect(res.text).toContain('rel="canonical" href="https://www.bartersg.com/trade-in-singapore"');
    expect(res.text).toContain("FAQPage");
  });

  it("serves an honest Carousell alternative page", async () => {
    const res = await request(app).get("/carousell-alternative");

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/html/);
    expect(res.text).toContain("A Carousell alternative for trading in Singapore");
    expect(res.text).toContain("Carousell is Singapore");
    expect(res.text).toContain("Barter does not try to be a cash marketplace");
    expect(res.text).toContain("Many people keep both apps");
    expect(res.text).toContain('rel="canonical" href="https://www.bartersg.com/carousell-alternative"');
    expect(res.text).toContain("FAQPage");
  });

  it("lists active giveaways on /free-items", async () => {
    const { accessToken } = await registerUser();
    const giveaway = await createGiveaway(accessToken, {
      title: "Free Kids Books SEO",
    });

    const res = await request(app).get("/free-items");

    expect(res.status).toBe(200);
    expect(res.text).toContain("Free items in Singapore");
    expect(res.text).toContain("Free Kids Books SEO");
    expect(res.text).toContain(`/listings/${giveaway.id}`);
    expect(res.headers["content-security-policy"]).toContain("img-src 'self' https: data:");
  });

  it("serves a category page for a hyphenated slug", async () => {
    const { accessToken } = await registerUser();
    const listing = await createListing(accessToken, {
      title: "Baby Crib Trade SEO",
      category: "baby_kids",
    });

    const res = await request(app).get("/trade/baby-kids");

    expect(res.status).toBe(200);
    expect(res.text).toContain("Trade baby &amp; kids items in Singapore");
    expect(res.text).toContain("Baby Crib Trade SEO");
    expect(res.text).toContain(`/listings/${listing.id}`);
    expect(res.text).toContain('name="robots" content="index, follow"');
    expect(res.headers["content-security-policy"]).toContain("img-src 'self' https: data:");
  });

  it("returns 404 for an unknown category slug", async () => {
    const res = await request(app).get("/trade/not-a-category");

    expect(res.status).toBe(404);
    expect(res.text).toContain("Category not found");
  });
});
