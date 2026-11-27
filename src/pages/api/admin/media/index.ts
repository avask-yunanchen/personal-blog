import type { APIRoute } from 'astro';
import { createMediaRecord, listMedia } from '../../../../lib/db';

const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

export const GET: APIRoute = async ({ locals }) => {
  const { DB } = locals.runtime.env;
  const items = await listMedia(DB, 200);
  return jsonResponse({
    media: items.map((m) => ({
      ...m,
      url: `/api/media/${m.r2_key}`,
    })),
  });
};

export const POST: APIRoute = async ({ request, locals }) => {
  const { DB, MEDIA } = locals.runtime.env;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonResponse({ error: '请使用 multipart/form-data 上传图片' }, 400);
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return jsonResponse({ error: '缺少 file 字段' }, 400);
  }

  const ext = ALLOWED_MIME_EXT[file.type];
  if (!ext) {
    return jsonResponse(
      { error: '仅支持 PNG、JPG、WebP、GIF 或 AVIF 格式图片' },
      400
    );
  }

  if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
    return jsonResponse({ error: '图片大小须在 1B ~ 10MB 之间' }, 400);
  }

  const now = new Date();
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const key = `uploads/${yyyy}/${mm}/${crypto.randomUUID()}.${ext}`;

  const buffer = await file.arrayBuffer();
  await MEDIA.put(key, buffer, {
    httpMetadata: {
      contentType: file.type,
    },
  });

  const media = await createMediaRecord(DB, {
    r2_key: key,
    filename: file.name || `image.${ext}`,
    content_type: file.type,
    size: buffer.byteLength,
  });

  return jsonResponse(
    {
      media: {
        ...media,
        url: `/api/media/${media.r2_key}`,
      },
      url: `/api/media/${media.r2_key}`,
    },
    201
  );
};
