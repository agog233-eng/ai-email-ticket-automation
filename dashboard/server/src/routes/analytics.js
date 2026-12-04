// GET /api/analytics?range=today|7d|30d|all - measured from the live log.
import { Router } from 'express';
import { getLog } from '../services/sheets.js';
import { computeAnalytics, ANALYTICS_RANGES } from '../lib/analytics.js';
import { AppError } from '../lib/errors.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const range = String(req.query.range || '7d');
    if (!ANALYTICS_RANGES.includes(range)) {
      throw new AppError(
        'INVALID_RANGE',
        `range must be one of: ${ANALYTICS_RANGES.join(', ')}`,
        400,
      );
    }
    const log = await getLog();
    res.json({
      ...computeAnalytics(log.rows, range),
      updatedAt: new Date(log.loadedAt).toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
