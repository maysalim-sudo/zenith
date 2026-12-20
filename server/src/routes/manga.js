const express = require('express');
const { z } = require('zod');
const MangaTitle = require('../models/MangaTitle');
const MangaProgress = require('../models/MangaProgress');
const { validate } = require('../middleware/validate');
const { listManga, saveProgress, importManga } = require('../services/manga');

// The manga library (shelves) and reading progress. Mounted behind requireAuth and the database.
const router = express.Router();

const MAX_BATCH = 100;
const webUrl = z
  .string()
  .max(2048)
  .refine((v) => /^https?:\/\//i.test(v), 'must be a web address');
const titleRef = {
  source: z.string().min(1).max(64),
  url: webUrl,
  name: z.string().min(1).max(500),
  cover: z.string().max(2048).nullable(),
  genres: z.array(z.string().max(100)).max(50),
};
const title = z.object({
  ...titleRef,
  shelf: z.enum(MangaTitle.SHELVES),
  savedAt: z.number().int().min(0),
  knownChapters: z.number().int().min(0),
});
const progress = z.object({
  titleUrl: webUrl,
  chapterUrl: z.union([webUrl, z.literal('')]),
  chapterName: z.string().max(500),
  page: z.number().int().min(0).max(100000),
  readChapters: z.array(webUrl).max(10000),
  at: z.number().int().min(0),
  title: z.object(titleRef).optional(),
});

router.get('/', async (req, res) => {
  res.json(await listManga(req.userId));
});

router.put('/titles', validate({ body: title }), async (req, res) => {
  const t = req.valid.body;
  const saved = await MangaTitle.findOneAndUpdate({ userId: req.userId, url: t.url }, { $set: t }, { upsert: true, new: true, projection: { _id: 0, userId: 0, __v: 0 } }).lean();
  res.json({ title: saved });
});

router.delete('/titles', validate({ query: z.object({ url: webUrl }) }), async (req, res) => {
  await MangaTitle.deleteOne({ userId: req.userId, url: req.valid.query.url });
  res.json({ ok: true });
});

router.put('/progress', validate({ body: progress }), async (req, res) => {
  res.json({ progress: await saveProgress(req.userId, req.valid.body) });
});

router.delete('/progress', validate({ query: z.object({ titleUrl: webUrl }) }), async (req, res) => {
  await MangaProgress.deleteOne({ userId: req.userId, titleUrl: req.valid.query.titleUrl });
  res.json({ ok: true });
});

router.post(
  '/import',
  validate({ body: z.object({ titles: z.array(title).max(MAX_BATCH), progress: z.array(progress).max(MAX_BATCH) }) }),
  async (req, res) => {
    res.json(await importManga(req.userId, req.valid.body));
  }
);

module.exports = router;
