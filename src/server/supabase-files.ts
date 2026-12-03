/**
 * FileStore adapter — Supabase Storage (production).
 *
 * The bucket `vendor-documents` is private (migrations); bytes only ever
 * move between this server-side adapter and the streaming route
 * `GET /api/documents/[id]/file`. The browser never sees storage URLs.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type { FileStore, StoredFile } from './ports';

export class SupabaseFiles implements FileStore {
  private client: SupabaseClient;
  private bucket: string;

  constructor(options: { client: SupabaseClient; bucket?: string }) {
    this.client = options.client;
    this.bucket = options.bucket ?? 'vendor-documents';
  }

  async put(path: string, bytes: Uint8Array, contentType: string): Promise<void> {
    const { error } = await this.client.storage
      .from(this.bucket)
      .upload(path, bytes, { contentType, upsert: true });
    if (error) throw new Error(`supabase_file_put: ${error.message}`);
  }

  async get(path: string): Promise<StoredFile | null> {
    const { data, error } = await this.client.storage
      .from(this.bucket)
      .download(path);
    if (error || !data) return null;
    const buffer = await data.arrayBuffer();
    return {
      bytes: new Uint8Array(buffer),
      contentType: data.type || 'application/octet-stream',
    };
  }

  async remove(path: string): Promise<void> {
    const { error } = await this.client.storage.from(this.bucket).remove([path]);
    if (error) throw new Error(`supabase_file_remove: ${error.message}`);
  }
}