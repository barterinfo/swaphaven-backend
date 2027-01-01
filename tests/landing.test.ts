import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "./helpers/app.js";

describe("GET /", () => {
  it("returns the landing page HTML for browser requests", async () => {
    const res = await request(app)
      .get("/")
      .set("Accept", "text/html,application/xhtml+xml");

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/html/);
    expect(res.text).toContain("<h1>Barter app in Singapore</h1>");
    expect(res.text).toContain("<title>Barter app Singapore · Trade unused items nearby</title>");
    expect(res.text).toContain('rel="canonical" href="https://www.bartersg.com/"');
    expect(res.text).toContain("application/ld+json");
    expect(res.text).toContain('"@type":"MobileApplication"');
    expect(res.text).toContain("Barter is a Singapore app for trading unused and preloved items nearby.");
    expect(res.text).toContain('href="/how-it-works"');
    expect(res.text).toContain('href="/trade-in-singapore"');
    expect(res.text).toContain('href="/carousell-alternative"');
    expect(res.text).toContain('href="/free-items"');
    expect(res.text).toContain("Download the app");
    expect(res.text).toContain("Download Barter and trade what you have.");
    expect(res.text).toContain("App Store");
    expect(res.text).toContain("Google Play");
    expect(res.text).toContain(
      "https://play.google.com/store/apps/details?id=com.barter.app.barter_mobile&amp;hl=en_SG",
    );
    expect(res.text).toContain(
      "https://apps.apple.com/sg/app/barter-exchange/id6801009687",
    );
    expect(res.text).not.toContain("store-btn--apple store-btn--disabled");
    expect(res.text).toContain('href="/privacy"');
    expect(res.text).toContain('href="/terms"');
    expect(res.text).toContain('href="/delete-account"');
    expect(res.text).toContain('href="/landing/landing.css"');
    expect(res.text).toContain('src="/landing/landing.js"');
    expect(res.text).toContain('aria-label="Barter home"');
    expect(res.text).toContain("topnav__brand-name");
    expect(res.text).toContain('data-listing-mosaic');
    expect(res.text).toContain('data-spotlight-row');
    expect(res.text).toContain("On Barter now");
    expect(res.headers["content-security-policy"]).toContain("img-src 'self' https: data:");
    expect(res.text).toContain('id="swipe"');
    expect(res.text).toContain('id="nearby"');
    expect(res.text).toContain('id="offers"');
    expect(res.text).toContain('id="chat"');
    expect(res.text).toContain("Interested → make an offer");
    expect(res.text).toContain("Bugis MRT");
  });

  it("shows only the App Store button on iPhone", async () => {
    const res = await request(app)
      .get("/")
      .set("Accept", "text/html,application/xhtml+xml")
      .set(
        "User-Agent",
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
      );

    expect(res.status).toBe(200);
    expect(res.text).toContain("App Store");
    expect(res.text).toContain("store-btn--apple");
    expect(res.text).not.toContain("Google Play");
    expect(res.text).not.toContain("store-btn--google");
  });

  it("shows only the Google Play button on Android", async () => {
    const res = await request(app)
      .get("/")
      .set("Accept", "text/html,application/xhtml+xml")
      .set(
        "User-Agent",
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124.0.0.0 Mobile Safari/537.36",
      );

    expect(res.status).toBe(200);
    expect(res.text).toContain("Google Play");
    expect(res.text).toContain("store-btn--google");
    expect(res.text).not.toContain("App Store");
    expect(res.text).not.toContain("store-btn--apple");
  });

  it("serves landing CSS and JS as static assets", async () => {
    const css = await request(app).get("/landing/landing.css");
    expect(css.status).toBe(200);
    expect(css.headers["content-type"]).toMatch(/text\/css/);
    expect(css.text).toContain("--amber");

    const js = await request(app).get("/landing/landing.js");
    expect(js.status).toBe(200);
    expect(js.headers["content-type"]).toMatch(/javascript|ecmascript/);
    expect(js.text).toContain("IntersectionObserver");
    expect(js.text).toContain("/api/listings/spotlight");
    expect(js.text).toContain("data-spotlight-track");
    expect(js.text).toContain("/listings/");
  });

  it("returns JSON when the client explicitly requests application/json", async () => {
    const res = await request(app)
      .get("/")
      .set("Accept", "application/json");

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.body).toMatchObject({
      service: "swaphaven-api",
      health: "/api/healthz",
      ready: "/api/readyz",
    });
  });
});
