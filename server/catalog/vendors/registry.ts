import type { VendorAdapter } from '../types.js';
import { prosmmAdapter, smmV2Adapter } from './smm.js';
import { prodsellerAdapter } from './digital.js';
import { secondNumberAdapter } from './numbers.js';

/**
 * Adapter registry. To support a new supplier type, implement VendorAdapter and add it here;
 * instances (vendors rows) are then created and configured from the admin panel. A new panel
 * that speaks an existing protocol (e.g. SMM API v2) needs no code at all.
 */
export const ADAPTERS: Record<string, VendorAdapter> = {
  [prosmmAdapter.id]: prosmmAdapter,
  [smmV2Adapter.id]: smmV2Adapter,
  [prodsellerAdapter.id]: prodsellerAdapter,
  [secondNumberAdapter.id]: secondNumberAdapter,
};

export function getAdapter(id: string): VendorAdapter | null {
  return ADAPTERS[id] ?? null;
}
