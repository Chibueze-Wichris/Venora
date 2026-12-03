/**
 * Upload → text. The single place that knows about PDF parsing.
 *
 * `unpdf` is imported lazily so the (small) pdf.js machinery only loads in
 * server contexts that actually need it, and a parse failure degrades to
 * `null` ("no text layer — send it to review") instead of throwing.
 */

export function isPdf(contentType: string): boolean {
  return /pdf/i.test(contentType);
}

export function isTextual(contentType: string): boolean {
  return /text\/|markdown|csv|json/i.test(contentType);
}

export function isImage(contentType: string): boolean {
  return /^image\//i.test(contentType);
}

export async function extractTextFromUpload(
  contentType: string,
  bytes: Uint8Array,
): Promise<string | null> {
  if (isTextual(contentType)) {
    const text = new TextDecoder().decode(bytes);
    return text.trim() ? text : null;
  }
  if (isPdf(contentType)) {
    try {
      const { getDocumentProxy, extractText } = await import('unpdf');
      const doc = await getDocumentProxy(bytes);
      const { text } = await extractText(doc, { mergePages: true });
      return text.trim() ? text : null;
    } catch {
      return null; // corrupt or unsupported PDF → manual review path
    }
  }
  return null; // images and anything else: the AI adapter's territory
}

/** Decode upload bytes for storage round-trips (multipart → Uint8Array). */
export async function formDataToBytes(
  form: FormData,
  field = 'file',
): Promise<{ bytes: Uint8Array; contentType: string; filename: string } | null> {
  const value = form.get(field);
  if (typeof value === 'string') return null; // no file chosen
  const file = value as File;
  if (!file || file.size === 0) return null;
  const buffer = await file.arrayBuffer();
  return {
    bytes: new Uint8Array(buffer),
    contentType: file.type || 'application/octet-stream',
    filename: file.name || 'document',
  };
}