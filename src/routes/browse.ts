import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import {
  FEED_PAGE_SIZE,
  RECOMMENDED_PAGE_SIZE,
  decodeFeedCursor,
  decodeRankCursor,
  feedCursorMatches,
  loadBrowseFeed,
  loadBrowseHome,
  loadBrowseRecommended,
  loadViewer,
  preloadWants,
} from "../lib/browse.js";
import { resolveRequestCountry } from "../lib/geo-country.js";

const router = Router();

const geoSchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  /** Miles. */
  radius: z.coerce.number().min(0.5).max(100).optional(),
});

const feedSchema = geoSchema.extend({
  category: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((v) => (!v || v.toLowerCase() === "all" ? undefined : v)),
  giveaway: z
    .enum(["true", "1", "false", "0"])
    .optional()
    .transform((v) => v === "true" || v === "1"),
  cursor: z.string().max(300).optional(),
  limit: z.coerce.number().int().min(1).max(40).default(FEED_PAGE_SIZE),
});

const recommendedSchema = geoSchema.extend({
  cursor: z.string().max(300).optional(),
  limit: z.coerce.number().int().min(1).max(40).default(RECOMMENDED_PAGE_SIZE),
});

function invalid(res: Response, message = "Invalid query") {
  return res.status(400).json({ error: "validation_error", message });
}

function setCache(req: Request, res: Response) {
  if (req.user) {
    res.setHeader("Cache-Control", "private, no-store");
  } else {
    // Results depend on the caller's country header.
    for (const h of ["Authorization", "cf-ipcountry", "cloudfront-viewer-country", "x-vercel-ip-country", "x-country-code"]) res.vary(h);
    res.setHeader("Cache-Control", "public, max-age=30");
  }
}

const country = (req: Request) => resolveRequestCountry(req).country ?? "SG";

// ─── GET /api/browse/home ─────────────────────────────────────────────────────
router.get("/home", optionalAuth, async (req, res) => {
  const parsed = geoSchema.safeParse(req.query);
  if (!parsed.success) return invalid(res, parsed.error.issues[0]?.message);
  const userId = req.user?.sub ?? null;
  const wants = preloadWants(userId);
  const viewer = await loadViewer(userId, country(req));
  const body = await loadBrowseHome(viewer, parsed.data, wants);
  setCache(req, res);
  return res.json(body);
});

// ─── GET /api/browse/feed ─────────────────────────────────────────────────────
router.get("/feed", optionalAuth, async (req, res) => {
  const parsed = feedSchema.safeParse(req.query);
  if (!parsed.success) return invalid(res, parsed.error.issues[0]?.message);
  const { cursor: raw, category, giveaway, limit, ...geo } = parsed.data;
  const cursor = raw ? decodeFeedCursor(raw) : undefined;
  if (cursor === null || (cursor && !feedCursorMatches(cursor, geo))) return invalid(res, "Invalid cursor");
  const viewer = await loadViewer(req.user?.sub ?? null, country(req));
  const body = await loadBrowseFeed(viewer, geo, { category, giveaway, cursor, limit });
  setCache(req, res);
  return res.json(body);
});

// ─── GET /api/browse/recommended ──────────────────────────────────────────────
router.get("/recommended", requireAuth, async (req, res) => {
  const parsed = recommendedSchema.safeParse(req.query);
  if (!parsed.success) return invalid(res, parsed.error.issues[0]?.message);
  const { cursor: raw, limit, ...geo } = parsed.data;
  const cursor = raw ? decodeRankCursor(raw) : undefined;
  if (cursor === null) return invalid(res, "Invalid cursor");
  const userId = req.user!.sub;
  const wants = preloadWants(userId);
  const viewer = await loadViewer(userId, country(req));
  const body = await loadBrowseRecommended(viewer, geo, wants, { cursor, limit });
  setCache(req, res);
  return res.json(body);
});

export default router;
