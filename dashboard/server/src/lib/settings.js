// User-editable settings (no secrets). Stored in server/data/settings.json (git-ignored).
// Defaults come from .env (time saved) or built-in values.
import fs from 'node:fs/promises';
import path from 'node:path';
import config, { DATA_DIR } from '../config.js';
import { AppError } from './errors.js';

const FILE = path.join(DATA_DIR, 'settings.json');

/** Allowed settings: whole numbers within a range. Anything else is rejected. */
export const SETTINGS_SCHEMA = {
  timeSavedMinutesPerEmail: { min: 0, max: 120, default: () => config.timeSavedMinutesPerEmail },
  staleAfterHours: { min: 1, max: 720, default: () => 24 },
};

const valid = (key, v) => {
  const s = SETTINGS_SCHEMA[key];
  return Number.isInteger(v) && v >= s.min && v <= s.max;
};

export async function getSettings() {
  let saved = {};
  try {
    saved = JSON.parse(await fs.readFile(FILE, 'utf8')) || {};
  } catch {
    // no saved settings yet
  }
  return Object.fromEntries(
    Object.keys(SETTINGS_SCHEMA).map((k) => {
      const v = Number(saved[k]);
      return [k, valid(k, v) ? v : SETTINGS_SCHEMA[k].default()];
    }),
  );
}

/** Validates a partial update, merges it with the current settings and saves atomically. */
export async function updateSettings(patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    throw new AppError('INVALID_SETTINGS', 'Body must be a JSON object.', 400);
  }
  const unknown = Object.keys(patch).filter((k) => !Object.hasOwn(SETTINGS_SCHEMA, k));
  if (unknown.length)
    throw new AppError('INVALID_SETTINGS', `Unknown setting: ${unknown.join(', ')}`, 400);
  for (const [k, v] of Object.entries(patch)) {
    if (!valid(k, v)) {
      const s = SETTINGS_SCHEMA[k];
      throw new AppError(
        'INVALID_SETTINGS',
        `${k} must be a whole number between ${s.min} and ${s.max}.`,
        400,
      );
    }
  }
  const next = { ...(await getSettings()), ...patch };
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(next, null, 2));
  await fs.rename(tmp, FILE);
  return next;
}
