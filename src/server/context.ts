/**
 * Env-driven wiring — the only place that knows which adapters are live.
 *
 *   VENORA_STORE=memory    → MemoryStore + LocalFiles + demo seed (dev/sandbox)
 *   VENORA_STORE=supabase  → SupabaseStore + SupabaseFiles (production)
 *
 * The seed guard runs once per process; pages and actions simply await
 * `getApp()`. Nothing above this file reads env vars.
 */

import { accessSync, constants, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { CompositeExtractor } from './extractor';
import { LocalFiles } from './local-files';
import { MemoryStore } from './memory-store';
import { seedDemoData } from './seed';
import { DocumentService } from './service';
import {
  SupabaseFiles,
} from './supabase-files';
import { SupabaseStore, createSupabaseClient } from './supabase-store';
import type { FileStore, VenoraStore } from './ports';

export interface AppDeps {
  store: VenoraStore;
  files: FileStore;
  service: DocumentService;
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

  const extractor = new CompositeExtractor({
    apiKey: process.env.VENORA_AI_API_KEY || undefined,
    model: process.env.VENORA_AI_MODEL || undefined,
  });

  if (mode === 'supabase') {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!url || !key) {
      throw new Error(
        'VENORA_STORE=supabase requires SUPABASE_URL and SUPABASE_SECRET_KEY (server-side only).',
      );
    }
    const client = createSupabaseClient(url, key);
    const store = new SupabaseStore({ client });
    const files = new SupabaseFiles({ client });
    const service = new DocumentService({ store, files, extractor });
    return { store, files, service, mode, seeded: false };
  }

  const dataDir = resolveDataDir();
  const store = new MemoryStore({
    persistPath: path.join(dataDir, 'store.json'),
  });
  const files = new LocalFiles(path.join(dataDir, 'files'));
  const service = new DocumentService({ store, files, extractor });

  let seeded = false;
  const seedMode = process.env.VENORA_SEED ?? 'demo';
  if (seedMode !== 'off' && (await store.listVendors()).length === 0) {
    await seedDemoData({ store, files, service });
    seeded = true;
  }
  return { store, files, service, mode, seeded };
}