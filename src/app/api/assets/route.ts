import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { profile, publicOrigin } from '@/lib/auth';
import { hosted, Problem, transaction } from '@/lib/database';
import { dropMysqlMedia, saveMysqlMedia } from '@/lib/mysql-store';
import type { Asset } from '@/lib/model';
const types: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
};
const categories = [
  'Welcome banner',
  'Sponsor logo',
  'Sponsored video',
  'Promotional image',
  'Game asset',
];
export async function POST(request: Request) {
  try {
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin && origin !== publicOrigin(request.url))
      throw new Problem('Request origin is invalid.', 403);
    const user = await profile();
    if (!user || user.role !== 'Admin')
      throw new Problem('This operation requires an Admin account.', 403);
    const max = (hosted ? 4 : 12) * 1024 * 1024;
    if (Number(request.headers.get('content-length')) > max + 16384)
      throw new Problem('File must be at most 12 MB.', 413);
    const data = await request.formData();
    const file = data.get('file'),
      name = String(data.get('name') || '').trim(),
      category = String(data.get('category'));
    if (file instanceof File && file.size > max)
      throw new Problem('The media file exceeds the upload limit.', 413);
    if (
      !(file instanceof File) ||
      file.size < 12 ||
      !name ||
      name.length > 180 ||
      !categories.includes(category)
    )
      throw new Problem('Choose a valid file, name and category.');
    const extension = types[file.type];
    if (!extension) throw new Problem('Choose a PNG, JPEG, WebP, MP4 or WebM file.');
    const bytes = Buffer.from(await file.arrayBuffer());
    const valid =
      extension === 'png'
        ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        : extension === 'jpg'
          ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
          : extension === 'webp'
            ? bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
            : extension === 'mp4'
              ? bytes.toString('ascii', 4, 8) === 'ftyp'
              : bytes.readUInt32BE(0) === 0x1a45dfa3;
    if (!valid) throw new Problem('The uploaded file does not match its media type.');
    if ((category === 'Sponsored video') !== file.type.startsWith('video/'))
      throw new Problem('Select the appropriate image or video category.');
    const id = randomUUID(),
      filename = id + '.' + extension;
    const url = '/api/assets/' + filename;
    if (hosted) {
      await saveMysqlMedia(filename, file.type, bytes);
    } else {
      const dir = path.resolve(process.env.LOCAL_DATA_DIR || '.demo', 'uploads');
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, filename), bytes);
    }
    const asset: Asset = {
      id,
      name,
      category,
      url,
      kind: file.type.startsWith('video/') ? 'video' : 'image',
    };
    try {
      await transaction((state) => {
        state.assets.push(asset);
        state.audit.push({
          id: randomUUID(),
          actor: user.email,
          at: new Date().toISOString(),
          action: 'asset_uploaded',
          subject: id,
        });
      });
    } catch (error) {
      if (hosted) await dropMysqlMedia(filename).catch(() => undefined);
      throw error;
    }
    return NextResponse.json(asset);
  } catch (e) {
    if (e instanceof Problem) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: 'Media upload failed.' }, { status: 500 });
  }
}
