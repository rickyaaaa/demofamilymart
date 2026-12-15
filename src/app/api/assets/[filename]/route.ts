import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { hosted } from '@/lib/database';
import { readMysqlMedia } from '@/lib/mysql-store';
const types: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  mp4: 'video/mp4',
  webm: 'video/webm',
};
export async function GET(request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  if (!/^[0-9a-f-]{36}\.(png|jpg|webp|mp4|webm)$/.test(filename))
    return new Response(null, { status: 404 });
  try {
    const media = hosted
      ? await readMysqlMedia(filename)
      : await readFile(path.resolve(process.env.LOCAL_DATA_DIR || '.demo', 'uploads', filename));
    if (!media) return new Response(null, { status: 404 });
    const headers: Record<string, string> = {
      'Content-Type': types[filename.split('.').at(-1)!],
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=3600',
      'Accept-Ranges': 'bytes',
    };
    const range = request.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/);
    if (range) {
      const start = Number(range[1]),
        end = Math.min(range[2] ? Number(range[2]) : media.length - 1, media.length - 1);
      if (start > end)
        return new Response(null, {
          status: 416,
          headers: { 'Content-Range': 'bytes */' + media.length },
        });
      return new Response(new Uint8Array(media.subarray(start, end + 1)), {
        status: 206,
        headers: {
          ...headers,
          'Content-Range': 'bytes ' + start + '-' + end + '/' + media.length,
          'Content-Length': String(end - start + 1),
        },
      });
    }
    return new Response(new Uint8Array(media), {
      headers: { ...headers, 'Content-Length': String(media.length) },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
