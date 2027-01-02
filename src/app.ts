import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env.js";
import { getOpenApiSpec, resolveApiServerUrl } from "./openapi/serverUrl.js";
import { notFoundHandler, errorHandler } from "./middleware/error.js";
import { listCategories } from "./routes/listings.js";
import authRouter from "./routes/auth.js";
import usersRouter from "./routes/users.js";
import listingsRouter from "./routes/listings.js";
import listingSuggestRouter from "./routes/listing-suggest.js";
import giveawaysRouter from "./routes/giveaways.js";
import swipeRouter from "./routes/swipe.js";
import offersRouter from "./routes/offers.js";
import cashOffersRouter from "./routes/cash-offers.js";
import tradesRouter from "./routes/trades.js";
import conversationsRouter from "./routes/conversations.js";
import inboxRouter from "./routes/inbox.js";
import notificationsRouter from "./routes/notifications.js";
import mediaRouter from "./routes/media.js";
import adsRouter from "./routes/ads.js";
import searchRouter from "./routes/search.js";
import browseRouter from "./routes/browse.js";
import wellKnownRouter from "./routes/wellKnown.js";
import listingPreviewRouter from "./routes/listingPreview.js";
import profilePreviewRouter from "./routes/profilePreview.js";
import savedRouter from "./routes/saved.js";
import legalRouter from "./routes/legal.js";
import landingRouter from "./routes/landing.js";
import seoRouter from "./routes/seo.js";
import marketingPagesRouter from "./routes/marketingPages.js";
import barterAiRouter from "./routes/barterAi.js";
import askRouter from "./routes/ask.js";
import safetyRouter from "./routes/safety.js";
import accountDeletionRouter from "./routes/account-deletion.js";
import geoRouter from "./routes/geo.js";
import placesRouter from "./routes/places.js";
import inboxEmailDeepLinkRouter from "./routes/inboxEmailDeepLink.js";
import presenceRouter from "./routes/presence.js";
import { sanitizeRequestUrlForLogs } from "./lib/request-log-privacy.js";

const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "public");

export function createApp(): express.Express {
  const app = express();

  // Railway / load balancers send X-Forwarded-For — required before rate limiting.
  if (env.TRUST_PROXY) {
    app.set("trust proxy", 1);
  }

  // ─── Security headers ────────────────────────────────────────────────────────
  // Landing page uses external /landing/*.css|js (script-src/style-src 'self').
  app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    contentSecurityPolicy: env.NODE_ENV === "production" ? undefined : false,
  }));

  // ─── CORS ────────────────────────────────────────────────────────────────────
  const allowedOrigins = env.CORS_ORIGINS.split(",").map((o) => o.trim());
  app.use(cors({
    origin: (origin, callback) => {
      // No origin = server-to-server or same-origin request (curl, Postman, etc.) — always allow
      if (!origin) return callback(null, true);
      // Wildcard or explicit match
      if (allowedOrigins.includes("*") || allowedOrigins.includes(origin)) return callback(null, true);
      // Unknown origin: silently deny CORS headers (don't throw — non-browser clients still work)
      callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-ID"],
  }));

  // ─── Logging ─────────────────────────────────────────────────────────────────
  morgan.token("safe-url", (req) =>
    sanitizeRequestUrlForLogs(req.url ?? "/"),
  );
  const logFormat = env.NODE_ENV === "production"
    ? ':remote-addr - :remote-user [:date[clf]] ":method :safe-url HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent"'
    : ":method :safe-url :status :response-time ms - :res[content-length]";
  app.use(morgan(logFormat));

  // ─── Request ID ──────────────────────────────────────────────────────────────
  app.use((req, res, next) => {
    const id = req.headers["x-request-id"] as string
      ?? Math.random().toString(36).slice(2);
    res.setHeader("X-Request-ID", id);
    next();
  });

  // ─── Body parsing ─────────────────────────────────────────────────────────────
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  // ─── Static marketing assets (landing CSS/JS) ─────────────────────────────────
  app.use("/landing", express.static(path.join(publicDir, "landing"), {
    maxAge: env.NODE_ENV === "production" ? "1h" : 0,
    index: false,
  }));

  // ─── Health checks (before rate limits — Railway / probes must not throw) ─────
  // Crawl files before landing so /robots.txt and /sitemap.xml are not swallowed.
  app.use("/", seoRouter);
  app.use("/", landingRouter);

  app.get("/health", (_req, res) => res.redirect(307, "/api/healthz"));

  app.get("/api/healthz", (_req, res) =>
    res.json({ status: "ok", service: "swaphaven-api", timestamp: new Date().toISOString() }),
  );

  app.get("/api/readyz", async (_req, res) => {
    try {
      const { pool } = await import("./db/client.js");
      await pool.query("SELECT 1");
      res.json({
        status: "ready",
        service: "swaphaven-api",
        database: "up",
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      console.error("[readyz] database check failed:", err);
      res.status(503).json({
        status: "not_ready",
        service: "swaphaven-api",
        database: "down",
        timestamp: new Date().toISOString(),
      });
    }
  });

  // ─── Rate limiting ────────────────────────────────────────────────────────────
  // Skip entirely in development so rapid local polling doesn't get throttled.
  const isDev = env.NODE_ENV === "development";

  const apiLimiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.API_RATE_LIMIT_MAX,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skip: () => isDev,
    message: { error: "too_many_requests", message: "Too many requests. Please try again later." },
  });

  const authLimiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.AUTH_RATE_LIMIT_MAX,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skip: () => isDev,
    message: { error: "too_many_requests", message: "Too many authentication attempts. Please try again later." },
  });

  app.use("/api/auth", authLimiter);
  app.use("/api", apiLimiter);

  // ─── OpenAPI docs (disabled in production unless ENABLE_API_DOCS=true) ─────────
  if (env.ENABLE_API_DOCS) {
    app.get("/api/openapi.json", (req, res) => {
      res.json(getOpenApiSpec(resolveApiServerUrl(req)));
    });
    app.use(
      "/api-docs",
      swaggerUi.serve,
      (req: express.Request, res: express.Response, next: express.NextFunction) => {
        swaggerUi.setup(
          getOpenApiSpec(resolveApiServerUrl(req)),
          {
            customSiteTitle: "SwapHaven API Docs",
            customCss: ".swagger-ui .topbar { background-color: #6366f1; }",
          },
        )(req, res, next);
      },
    );
  }

  // ─── Public share / deep-link hosts (outside /api — no rate limit / auth) ─────
  app.use("/.well-known", wellKnownRouter);
  app.use("/inbox", inboxEmailDeepLinkRouter);
  app.use("/listings", listingPreviewRouter);
  app.use("/users", profilePreviewRouter);
  app.use(marketingPagesRouter);
  app.use(legalRouter);

  // ─── Routes ───────────────────────────────────────────────────────────────────
  app.get("/api/categories", listCategories as express.RequestHandler);

  app.use("/api/auth",          authRouter);
  app.use("/api/users",         usersRouter);
  // Before listings so /suggest-from-images is not captured by /:listingId.
  app.use("/api/listings",      listingSuggestRouter);
  app.use("/api/listings",      listingsRouter);
  app.use("/api/giveaways",     giveawaysRouter);
  app.use("/api/swipe",         swipeRouter);
  app.use("/api/saved",         savedRouter);
  app.use("/api/offers",        offersRouter);
  app.use("/api/cash-offers",   cashOffersRouter);
  app.use("/api/trades",        tradesRouter);
  app.use("/api/conversations", conversationsRouter);
  app.use("/api/inbox",         inboxRouter);
  app.use("/api/notifications", notificationsRouter);
  app.use("/api/media", mediaRouter);
  app.use("/api/ads",           adsRouter);
  app.use("/api/search",        searchRouter);
  app.use("/api/browse",        browseRouter);
  app.use("/api/barter-ai",     barterAiRouter);
  app.use("/api/ask",           askRouter);
  app.use("/api/account",       accountDeletionRouter);
  app.use("/api/geo",           geoRouter);
  app.use("/api/places",        placesRouter);
  app.use("/api/presence",      presenceRouter);
  app.use("/api",               safetyRouter);

  // ─── Error handling ───────────────────────────────────────────────────────────
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
