import express from "express";
import { nanoid } from "nanoid";
import Url from "../models/Url.js";

const router = express.Router();

// POST /api/shorten
router.post("/api/shorten", async (req, res) => {
  const { originalUrl, customCode, expiryDays } = req.body;

  if (!originalUrl) return res.status(400).json({ message: "originalUrl required" });

  if (!/^https?:\/\//i.test(originalUrl))
    return res.status(400).json({ message: "URL must start with http:// or https://" });

  let shortCode = customCode?.trim() || nanoid(6);
  while (await Url.findOne({ shortCode })) shortCode = nanoid(6);

  const expiryDate = expiryDays
    ? new Date(Date.now() + Number(expiryDays) * 24 * 60 * 60 * 1000)
    : null;

  const doc = await Url.create({ shortCode, originalUrl, expiryDate });

  const base = process.env.BASE_URL || `${req.protocol}://${req.get("host")}`;
  res.json({
    shortUrl: `${base}/${shortCode}`,
    shortCode,
    originalUrl,
    expiryDate
  });
});

// GET /:code → redirect
router.get("/:code", async (req, res) => {
  const { code } = req.params;
  const url = await Url.findOne({ shortCode: code });

  if (!url) return res.status(404).send("Link not found");
  if (url.expiryDate && url.expiryDate < new Date())
    return res.status(410).send("Link expired");

  url.clicks += 1;
  await url.save();
  res.redirect(url.originalUrl);
});

// GET /api/stats/:code
router.get("/api/stats/:code", async (req, res) => {
  const url = await Url.findOne({ shortCode: req.params.code });
  if (!url) return res.status(404).json({ message: "Not found" });
  res.json({
    shortCode: url.shortCode,
    originalUrl: url.originalUrl,
    clicks: url.clicks,
    createdAt: url.createdAt,
    expiryDate: url.expiryDate
  });
});

export default router;