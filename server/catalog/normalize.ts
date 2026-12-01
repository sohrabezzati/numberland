import crypto from 'node:crypto';
import { stripSupplierTerms } from './glossary.js';
import type { NormalizedItem } from './types.js';

export const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

/** Stable JSON: keys sorted, so identical content always hashes identically. */
export function stableJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .filter((k) => obj[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${stableJson(obj[k])}`)
    .join(',')}}`;
}

const clean = (s: string | null | undefined) =>
  stripSupplierTerms(
    String(s ?? '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/[​﻿]/g, '')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
  );

export interface SanitizedItem extends NormalizedItem {
  sourceTitle: string;
  sourceGroup: string | null;
  sourceDescription: string | null;
  sourceInstructions: string | null;
  sourceHash: string;
  priceHash: string;
}

/**
 * Brand-strips every customer-facing field, then fingerprints:
 *  - sourceHash: the translatable text only → a change re-queues translation.
 *  - priceHash: price / stock / limits only → updates in place, never re-translates.
 */
export function sanitizeItem(item: NormalizedItem): SanitizedItem {
  const sourceTitle = clean(item.sourceTitle) || String(item.vendorItemId);
  const sourceGroup = item.sourceGroup ? clean(item.sourceGroup) || null : null;
  const sourceDescription = item.sourceDescription ? clean(item.sourceDescription) || null : null;
  const sourceInstructions = item.sourceInstructions ? clean(item.sourceInstructions) || null : null;
  const vendorTranslations: Record<string, Partial<Record<string, string>>> = {};
  for (const [loc, fields] of Object.entries(item.vendorTranslations || {})) {
    const f: Partial<Record<string, string>> = {};
    for (const [k, v] of Object.entries(fields)) if (v) f[k] = clean(v);
    vendorTranslations[loc] = f;
  }
  return {
    ...item,
    sourceTitle,
    sourceGroup,
    sourceDescription,
    sourceInstructions,
    vendorTranslations,
    sourceHash: textHash({ title: sourceTitle, group: sourceGroup, description: sourceDescription, instructions: sourceInstructions }),
    priceHash: sha256(
      stableJson({
        w: Math.round(item.wholesaleMicros),
        c: item.currency || 'USD',
        min: item.minQty ?? null,
        max: item.maxQty ?? null,
        s: item.stock ?? null,
        a: item.attrs || {},
      }),
    ),
  };
}

export function textHash(fields: Record<string, string | null | undefined>): string {
  const norm: Record<string, string> = {};
  for (const [k, v] of Object.entries(fields)) if (v) norm[k] = v;
  return sha256(stableJson(norm));
}

/** Hash for translation memory: one source string (case/space-insensitive) per field. */
export function memoryHash(field: string, text: string): string {
  return sha256(`${field}\u0000${text.trim().replace(/\s+/g, ' ').toLowerCase()}`);
}

export const usdToMicros = (usd: unknown) => {
  const n = Number(usd);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 1_000_000) : 0;
};
export const microsToUsd = (m: number) => Number(m || 0) / 1_000_000;
