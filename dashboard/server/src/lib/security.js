// Local-only hardening. The server is bound to 127.0.0.1, but a malicious website could
// still try "DNS rebinding" or cross-site requests from the user's browser.
// We therefore accept only localhost Host headers and same-origin state-changing calls.

const ALLOWED_HOSTS = new Set([
  'localhost:3000',
  '127.0.0.1:3000',
  'localhost:3001',
  '127.0.0.1:3001',
]);
const ALLOWED_ORIGINS = new Set(['http://localhost:3000', 'http://127.0.0.1:3000']);

export function localOnly(req, res, next) {
  const host = String(req.headers.host || '').toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) {
    return res.status(403).json({ error: { code: 'FORBIDDEN_HOST', message: 'Invalid host' } });
  }
  const origin = req.headers.origin;
  if (req.method !== 'GET' && req.method !== 'HEAD' && origin && !ALLOWED_ORIGINS.has(origin)) {
    return res.status(403).json({ error: { code: 'FORBIDDEN_ORIGIN', message: 'Invalid origin' } });
  }
  next();
}

export function securityHeaders(_req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
  next();
}
