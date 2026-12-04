// Optional n8n public API: workflow active state + recent executions (read-only).
import config from '../config.js';
import { cached } from '../lib/cache.js';
import { AppError, toAppError } from '../lib/errors.js';

async function request(pathname, query = {}) {
  if (!config.configured.n8n) {
    throw new AppError(
      'N8N_NOT_CONFIGURED',
      'n8n status not configured (N8N_API_KEY / N8N_WORKFLOW_ID).',
      503,
    );
  }
  const url = new URL(`${config.n8n.baseUrl}/api/v1${pathname}`);
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
  let res;
  try {
    res = await fetch(url, {
      headers: { 'X-N8N-API-KEY': config.n8n.apiKey, Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
  } catch (err) {
    throw toAppError(err, 'n8n');
  }
  if (!res.ok) throw toAppError({ status: res.status }, 'n8n');
  return res.json();
}

export function getWorkflow() {
  return cached('n8n:workflow', 15_000, async () => {
    const wf = await request(`/workflows/${encodeURIComponent(config.n8n.workflowId)}`);
    return {
      id: wf.id,
      name: wf.name,
      active: Boolean(wf.active),
      updatedAt: wf.updatedAt ?? null,
    };
  });
}

export function getExecutions(limit = 20) {
  return cached(`n8n:executions:${limit}`, 15_000, async () => {
    const data = await request('/executions', {
      workflowId: config.n8n.workflowId,
      limit: String(limit),
    });
    return (data.data || []).map((e) => ({
      id: String(e.id),
      status: e.status ?? (e.finished ? 'success' : 'unknown'),
      mode: e.mode ?? null,
      startedAt: e.startedAt ?? null,
      stoppedAt: e.stoppedAt ?? null,
      url: `${config.n8n.baseUrl}/workflow/${config.n8n.workflowId}/executions/${e.id}`,
    }));
  });
}
