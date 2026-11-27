import type { APIRoute } from 'astro';
import { deletePost, getPostById, normalizeSlug, updatePost } from '../../../../lib/db';

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

export const GET: APIRoute = async ({ params, locals }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return jsonResponse({ error: '无效的文章 ID' }, 400);
  }
  const { DB } = locals.runtime.env;
  const post = await getPostById(DB, id);
  if (!post) {
    return jsonResponse({ error: '文章不存在' }, 404);
  }
  return jsonResponse({ post });
};

export const PATCH: APIRoute = async ({ params, request, locals }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return jsonResponse({ error: '无效的文章 ID' }, 400);
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: '无效的 JSON 请求体' }, 400);
  }

  const updateData: Record<string, unknown> = {};
  if (typeof body.title === 'string') {
    if (!body.title.trim()) return jsonResponse({ error: '文章标题不能为空' }, 400);
    updateData.title = body.title.trim();
  }
  if (typeof body.slug === 'string') {
    updateData.slug = normalizeSlug(body.slug);
  }
  if (typeof body.summary === 'string') updateData.summary = body.summary;
  if (typeof body.content === 'string') updateData.content = body.content;
  if (body.cover_image === null || typeof body.cover_image === 'string') {
    updateData.cover_image = body.cover_image;
  }
  if (typeof body.category === 'string') updateData.category = body.category;
  if (body.status === 'draft' || body.status === 'published') updateData.status = body.status;
  if (body.published_at === null || typeof body.published_at === 'string') {
    updateData.published_at = body.published_at;
  }
  if (Array.isArray(body.tags)) {
    updateData.tags = body.tags.map(String);
  } else if (typeof body.tags === 'string') {
    updateData.tags = body.tags.split(/[,，]/).map((t) => t.trim()).filter(Boolean);
  }

  const { DB } = locals.runtime.env;
  try {
    const post = await updatePost(DB, id, updateData);
    if (!post) {
      return jsonResponse({ error: '文章不存在' }, 404);
    }
    return jsonResponse({ post });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('UNIQUE') || message.includes('unique')) {
      return jsonResponse({ error: '该 Slug 已被其他文章占用，请更换' }, 409);
    }
    return jsonResponse({ error: '更新文章失败: ' + message }, 500);
  }
};

export const DELETE: APIRoute = async ({ params, locals }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return jsonResponse({ error: '无效的文章 ID' }, 400);
  }

  const { DB } = locals.runtime.env;
  const deleted = await deletePost(DB, id);
  if (!deleted) {
    return jsonResponse({ error: '文章不存在或已删除' }, 404);
  }
  return jsonResponse({ ok: true });
};
