/**
 * FileStore adapter — local disk under the repo's ignored data directory.
 * DEEPENING.md category 2 (local-substitutable): the dev/test substitute for
 * Supabase Storage. Paths are sandbox-checked against traversal.
 */

import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import type { FileStore, StoredFile } from './ports';

export class LocalFiles implements FileStore {
  private root: string;

  constructor(root: string) {
    this.root = resolve(root);
  }

  private safePath(path: string): string {
    const full = resolve(this.root, path);
    if (full !== this.root && !full.startsWith(this.root + sep)) {
      throw new Error(`file_path_outside_root: ${path}`);
    }
    return full;
  }

  async put(path: string, bytes: Uint8Array, contentType: string): Promise<void> {
    const full = this.safePath(path);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, bytes);
    await writeFile(`${full}.meta`, JSON.stringify({ contentType }));
  }

  async get(path: string): Promise<StoredFile | null> {
    const full = this.safePath(path);
    try {
      const bytes = new Uint8Array(await readFile(full));
      let contentType = 'application/octet-stream';
      try {
        const meta = JSON.parse(await readFile(`${full}.meta`, 'utf8')) as {
          contentType?: string;
        };
        if (meta.contentType) contentType = meta.contentType;
      } catch {
        // meta sidecar optional
      }
      return { bytes, contentType };
    } catch {
      return null;
    }
  }

  async remove(path: string): Promise<void> {
    const full = this.safePath(path);
    await unlink(full).catch(() => undefined);
    await unlink(`${full}.meta`).catch(() => undefined);
  }
}