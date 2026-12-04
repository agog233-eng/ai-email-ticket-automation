// Consistent error type + mapping of upstream API failures to clear messages.

export class AppError extends Error {
  constructor(code, message, status = 500) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

/** Extracts an HTTP status from googleapis / fetch-style errors. */
function statusOf(err) {
  return err?.status ?? err?.code ?? err?.response?.status ?? null;
}

/**
 * Converts any upstream error into an AppError with a human-friendly message.
 * `service` is a display name such as "Google Sheets" or "Trello".
 */
export function toAppError(err, service) {
  if (err instanceof AppError) return err;

  const raw = String(err?.response?.data?.error ?? err?.message ?? '');
  if (/invalid_grant/i.test(raw) || err?.code === 'GOOGLE_RECONNECT') {
    return new AppError(
      'GOOGLE_RECONNECT',
      'Google authorization expired or was revoked. Click "Reconnect Google".',
      401,
    );
  }

  const status = Number(statusOf(err));
  if (status === 401)
    return new AppError(
      'UPSTREAM_UNAUTHORIZED',
      `${service}: credentials are invalid or expired.`,
      502,
    );
  if (status === 403)
    return new AppError(
      'UPSTREAM_FORBIDDEN',
      `${service}: access denied (check permissions / scopes / IDs).`,
      502,
    );
  if (status === 404)
    return new AppError(
      'UPSTREAM_NOT_FOUND',
      `${service}: resource not found (check the configured ID).`,
      404,
    );
  if (status === 429)
    return new AppError(
      'UPSTREAM_RATE_LIMIT',
      `${service}: rate limit reached. Try again in a minute.`,
      503,
    );
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError' || /timeout/i.test(raw))
    return new AppError('UPSTREAM_TIMEOUT', `${service}: request timed out.`, 504);
  if (/ECONNREFUSED|ENOTFOUND|fetch failed|ECONNRESET/i.test(raw + String(err?.cause?.code ?? '')))
    return new AppError('UPSTREAM_UNREACHABLE', `${service}: service is not reachable.`, 503);

  return new AppError(
    'UPSTREAM_ERROR',
    `${service}: unexpected error (${status || 'no status'}).`,
    502,
  );
}

/** Express error handler producing { error: { code, message } }. */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  const e = err instanceof AppError ? err : toAppError(err, 'Server');
  if (e.status >= 500) console.error(`[server] ${e.code}: ${e.message}`);
  res.status(e.status).json({ error: { code: e.code, message: e.message } });
}
