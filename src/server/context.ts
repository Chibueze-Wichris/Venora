/**
 * Env-driven wiring — the only place that knows which adapters are live.
 *
 *   VENORA_STORE=memory    → MemoryStore + demo seed (dev/sandbox)
 *   VENORA_STORE=supabase  → SupabaseMarketplace (production)
 *
 * The seed guard runs once per process; pages and actions simply await
 * `getApp()`. Nothing above this file reads store env vars.
 */

import { accessSync, constants, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { MemoryStore } from './memory-store';
import { seedDemoData } from './seed';
import { VenueService } from './service';
import {
  SupabaseMarketplace,
  createSupabaseClient,
} from './supabase-store';
import type { MarketplaceStore } from './ports';

export interface AppDeps {
  store: MarketplaceStore;
  service: VenueService;
  mode: 'memory' | 'supabase';
  seeded: boolean;
}

let ready: Promise<AppDeps> | null = null;

export function getApp(): Promise<AppDeps> {
  if (!ready) ready = build();
  return ready;
}

/** Test seam: drop the memoised instance (used by nothing in prod code). */
export function resetApp(): void {
  ready = null;
}

/**
 * Writable data dir for memory mode: repo-local by default, overridden by
 * VENORA_DATA_DIR, falling back to the OS tmpdir on read-only filesystems
 * (serverless). Production runs in supabase mode and never touches this.
 */
function resolveDataDir(): string {
  const override = process.env.VENORA_DATA_DIR;
  if (override) return override;
  const local = path.join(process.cwd(), '.venora-data');
  try {
    mkdirSync(local, { recursive: true });
    accessSync(local, constants.W_OK);
    return local;
  } catch {
    return path.join(tmpdir(), 'venora-data');
  }
}

async function build(): Promise<AppDeps> {
  const mode = (process.env.VENORA_STORE ?? 'memory') === 'supabase'
    ? 'supabase'
    : 'memory';

  const seedMode = process.env.VENORA_SEED ?? 'demo';

  if (mode === 'supabase') {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!url || !key) {
      throw new Error(
        'VENORA_STORE=supabase requires SUPABASE_URL and SUPABASE_SECRET_KEY (server-side only).',
      );
    }
    const client = createSupabaseClient(url, key);
    const store = new SupabaseMarketplace({ client });
    const service = new VenueService({ store });

    // Same seed guard as memory mode: curated launch supply lands in
    // Postgres on the first request against an empty venues table, unless
    // VENORA_SEED=off. Idempotent — an empty-list check, never a truncate.
    let seeded = false;
    if (seedMode !== 'off' && (await store.listVenues()).length === 0) {
      await seedDemoData({ store });
      seeded = true;
    }
    return { store, service, mode, seeded };
  }

  const dataDir = resolveDataDir();
  const store = new MemoryStore({
    // Distinct file from the pre-pivot store.json — old snapshots hold a
    // retired schema and must never be read by the marketplace store.
    persistPath: path.join(dataDir, 'marketplace.json'),
  });
  const service = new VenueService({ store });

  let seeded = false;
  if (seedMode !== 'off' && (await store.listVenues()).length === 0) {
    await seedDemoData({ store });
    seeded = true;
  }
  return { store, service, mode, seeded };
}