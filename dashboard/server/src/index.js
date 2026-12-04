// MailFlow AI backend. Local only (127.0.0.1). Holds all secrets; the browser only sees /api/*.
import express from 'express';
import config, { logConfigSummary } from './config.js';
import { startGoogleAuth, googleCallback } from './auth/google.js';
import healthRouter from './routes/health.js';
import overviewRouter from './routes/overview.js';
import inboxRouter from './routes/inbox.js';
import ticketsRouter from './routes/tickets.js';
import settingsRouter from './routes/settings.js';
import draftsRouter from './routes/drafts.js';
import analyticsRouter from './routes/analytics.js';
import logsRouter from './routes/logs.js';
import { errorHandler } from './lib/errors.js';
import { localOnly, securityHeaders } from './lib/security.js';

const HOST = '127.0.0.1'; // never exposed to the network

const app = express();
app.disable('x-powered-by');
app.use(securityHeaders);
app.use(localOnly);
app.use(express.json({ limit: '10kb' }));

// Google OAuth (one-time consent; token stored in server/.tokens/)
app.get('/auth/google', startGoogleAuth);
app.get('/auth/google/callback', googleCallback);

// Liveness check: is the backend process running?
app.get('/api/ping', (_req, res) => {
  res.json({
    ok: true,
    service: 'mailflow-server',
    version: '1.0.0',
    time: new Date().toISOString(),
  });
});

app.use('/api/health', healthRouter);
app.use('/api/overview', overviewRouter);
app.use('/api/inbox', inboxRouter);
app.use('/api/tickets', ticketsRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/drafts', draftsRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/logs', logsRouter);

// Unknown API routes -> consistent error shape
app.use('/api', (_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Unknown API endpoint' } });
});

// Everything else (the frontend is served by Vite on :3000, not here)
app.use((_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } });
});

app.use(errorHandler);

app.listen(config.port, HOST, () => {
  console.log(`[server] MailFlow AI backend listening on http://${HOST}:${config.port}`);
  logConfigSummary();
});
