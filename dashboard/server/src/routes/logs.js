// GET /api/logs?range=&kind=&q= - errors tab + problem rows from the log + n8n executions (optional).
import { Router } from 'express';
import config from '../config.js';
import { getLog, getErrors } from '../services/sheets.js';
import { getExecutions } from '../services/n8n.js';
import { buildLogEvents, parseLogsQuery, queryLogEvents } from '../lib/logs.js';

const router = Router();
const settle = (p) =>
  p.then(
    (v) => ({ ok: true, v }),
    (e) => ({ ok: false, e }),
  );

router.get('/', async (req, res, next) => {
  try {
    const query = parseLogsQuery(req.query);
    const [log, errors, executions] = await Promise.all([
      getLog(),
      settle(getErrors()),
      config.configured.n8n ? settle(getExecutions(20)) : Promise.resolve(null),
    ]);

    const events = buildLogEvents(log.rows, errors.ok ? errors.v.rows : [], Date.now());
    const warnings = [];
    if (!errors.ok)
      warnings.push({ source: 'errors', message: `Errors tab unavailable: ${errors.e.message}` });

    res.json({
      ...queryLogEvents(events, log.rows, query),
      query,
      n8n: !config.configured.n8n
        ? { configured: false, executions: [] }
        : executions.ok
          ? { configured: true, executions: executions.v }
          : { configured: true, executions: [], error: executions.e.message },
      warnings,
      updatedAt: new Date(log.loadedAt).toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
