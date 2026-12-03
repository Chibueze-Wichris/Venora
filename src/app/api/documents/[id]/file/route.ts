import { NextResponse } from 'next/server';
import { getApp } from '@/server/context';

/**
 * The only path to stored bytes: server-side lookup, then streaming
 * (PLAN §6 — files are never public; Supabase bucket stays private and
 * local mode never exposes `.venora-data/` over HTTP).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { store, files } = await getApp();

  const document = await store.getDocument(id);
  if (!document) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const stored = await files.get(document.storagePath);
  if (!stored) {
    return NextResponse.json({ error: 'file_missing' }, { status: 404 });
  }

  return new Response(new Uint8Array(stored.bytes), {
    headers: {
      'content-type': document.contentType,
      'content-length': String(document.sizeBytes || stored.bytes.byteLength),
      'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(document.title)}`,
      'cache-control': 'private, no-store',
    },
  });
}