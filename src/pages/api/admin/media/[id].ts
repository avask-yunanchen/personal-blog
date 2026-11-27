import type { APIRoute } from 'astro';
import { deleteMediaRecord, getMediaById } from '../../../../lib/db';

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

export const DELETE: APIRoute = async ({ params, locals }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return jsonResponse({ error: '无效的媒体 ID' }, 400);
  }

  const { DB, MEDIA } = locals.runtime.env;
  const media = await getMediaById(DB, id);
  if (!media) {
    return jsonResponse({ error: '媒体文件不存在' }, 404);
  }

  await MEDIA.delete(media.r2_key);
  await deleteMediaRecord(DB, id);

  return jsonResponse({ ok: true });
};
