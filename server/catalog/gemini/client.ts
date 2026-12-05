import { db } from '../../db/index.js';
import { getNumSetting, getSetting } from '../../lib/store.js';
import { httpFetch } from '../../lib/http.js';

export const DEFAULT_MODEL = 'gemini-3.8-flash';
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export class GeminiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Seconds the API asked us to wait (429/503), if any. */
    readonly retryAfterSec: number | null = null,
  ) {
    super(message);
    this.name = 'GeminiError';
  }
  get retryable() {
    return this.status === 0 || this.status === 429 || this.status >= 500;
  }
}

export interface GeminiSettings {
  apiKey: string;
  model: string;
  temperature: number;
  timeoutMs: number;
  rpm: number;
  dailyCap: number;
  batchSize: number;
  concurrency: number;
  customInstructions: string;
  enabled: boolean;
}

export function geminiSettings(): GeminiSettings {
  return {
    apiKey: getSetting('gemini_api_key') || '',
    model: (getSetting('ai_model') || DEFAULT_MODEL).trim(),
    temperature: Math.min(1, getNumSetting('ai_temperature', 0.2, 0)),
    timeoutMs: getNumSetting('ai_timeout_sec', 150, 5) * 1000,
    rpm: getNumSetting('ai_rpm', 30, 1),
    dailyCap: getNumSetting('ai_daily_request_cap', 2000, 1),
    batchSize: Math.max(1, Math.min(50, getNumSetting('ai_batch_size', 6, 1))),
    concurrency: Math.max(1, Math.min(4, getNumSetting('ai_concurrency', 2, 1))),
    customInstructions: getSetting('ai_custom_instructions') || '',
    enabled: getSetting('ai_enabled') !== '0',
  };
}

const today = () => new Date().toISOString().slice(0, 10);

function recordUsage(model: string, input: number, output: number, failed: boolean) {
  db.prepare(
    `INSERT INTO ai_usage (day, model, requests, input_tokens, output_tokens, failures) VALUES (?, ?, 1, ?, ?, ?)
     ON CONFLICT(day, model) DO UPDATE SET requests = requests + 1, input_tokens = input_tokens + excluded.input_tokens,
       output_tokens = output_tokens + excluded.output_tokens, failures = failures + excluded.failures`,
  ).run(today(), model, input, output, failed ? 1 : 0);
}

export function requestsToday(): number {
  return Number((db.prepare('SELECT COALESCE(SUM(requests), 0) n FROM ai_usage WHERE day = ?').get(today()) as { n: number }).n);
}

// Simple spacing limiter: at most `rpm` requests per minute across this process.
let nextSlot = 0;
async function rateLimit(rpm: number) {
  const gap = 60_000 / Math.max(1, rpm);
  const now = Date.now();
  const at = Math.max(now, nextSlot);
  nextSlot = at + gap;
  if (at > now) await new Promise((r) => setTimeout(r, at - now));
}

/**
 * One structured-JSON generateContent call. Returns the parsed JSON (throws GeminiError on HTTP
 * errors, safety blocks or unparseable output). Never retried here — the worker owns retries.
 */
export async function generateJson<T>(opts: {
  system: string;
  user: string;
  schema: Record<string, unknown>;
  model?: string;
  settings?: GeminiSettings;
}): Promise<{ data: T; model: string; inputTokens: number; outputTokens: number }> {
  const s = opts.settings ?? geminiSettings();
  if (!s.apiKey) throw new GeminiError('Gemini API key is not set.', 400);
  const model = (opts.model || s.model).replace(/^models\//, '');
  await rateLimit(s.rpm);

  let res: Response;
  try {
    res = await httpFetch(
      `${API_BASE}/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': s.apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: opts.system }] },
          contents: [{ role: 'user', parts: [{ text: opts.user }] }],
          generationConfig: {
            temperature: s.temperature,
            responseMimeType: 'application/json',
            responseSchema: opts.schema,
          },
        }),
      },
      { timeoutMs: s.timeoutMs, retries: 0 },
    );
  } catch (err) {
    recordUsage(model, 0, 0, true);
    throw new GeminiError((err as Error).message, 0);
  }

  const text = await res.text();
  if (!res.ok) {
    recordUsage(model, 0, 0, true);
    let msg = `Gemini HTTP ${res.status}`;
    try {
      msg = String(JSON.parse(text)?.error?.message || msg);
    } catch {}
    const ra = Number(res.headers.get('retry-after'));
    throw new GeminiError(msg.slice(0, 300), res.status, Number.isFinite(ra) && ra > 0 ? ra : null);
  }

  let body: any;
  try {
    body = JSON.parse(text);
  } catch {
    recordUsage(model, 0, 0, true);
    throw new GeminiError('Gemini returned a non-JSON envelope.', 502);
  }
  const usage = body?.usageMetadata || {};
  const inputTokens = Number(usage.promptTokenCount || 0);
  const outputTokens = Number(usage.candidatesTokenCount || 0);
  const cand = body?.candidates?.[0];
  const out = (cand?.content?.parts || []).map((p: { text?: string }) => p.text || '').join('');
  if (!out) {
    recordUsage(model, inputTokens, outputTokens, true);
    const reason = cand?.finishReason || body?.promptFeedback?.blockReason || 'empty response';
    throw new GeminiError(`Gemini returned no content (${reason}).`, 422);
  }
  try {
    const data = JSON.parse(out) as T;
    recordUsage(model, inputTokens, outputTokens, false);
    return { data, model, inputTokens, outputTokens };
  } catch {
    recordUsage(model, inputTokens, outputTokens, true);
    throw new GeminiError(`Malformed JSON from model (finish: ${cand?.finishReason || 'unknown'}).`, 422);
  }
}

/** Admin "test connection": a tiny structured call. */
export async function testGemini(model?: string): Promise<{ ok: boolean; model: string; latencyMs: number; sample?: string; error?: string }> {
  const started = Date.now();
  const m = model || geminiSettings().model;
  try {
    const r = await generateJson<{ fa: string }>({
      system: 'You translate short storefront labels.',
      user: 'Translate "Instant delivery" into Persian. Respond as JSON {"fa": "..."}.',
      schema: { type: 'OBJECT', properties: { fa: { type: 'STRING' } }, required: ['fa'] },
      model: m,
    });
    return { ok: true, model: r.model, latencyMs: Date.now() - started, sample: r.data.fa };
  } catch (err) {
    return { ok: false, model: m, latencyMs: Date.now() - started, error: (err as Error).message };
  }
}
