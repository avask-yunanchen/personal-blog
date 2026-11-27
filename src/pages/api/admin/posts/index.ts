import type { APIRoute } from 'astro';
import { createPost, listAllPostsAdmin, normalizeSlug } from '../../../../lib/db';

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

export const GET: APIRoute = async ({ url, locals }) => {
  const { DB } = locals.runtime.env;
  const status = url.searchParams.get('status') || undefined;
  const query = url.searchParams.get('q') || undefined;
  const posts = await listAllPostsAdmin(DB, { status, query });
  return jsonResponse({ posts });
};

export const POST: APIRoute = async ({ request, locals }) => {
  const { DB } = locals.runtime.env;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: '无效的 JSON 请求体' }, 400);
  }

  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const content = typeof body.content === 'string' ? body.content : '';
  if (!title) {
    return jsonResponse({ error: '文章标题不能为空' }, 400);
  }
  if (!content.trim()) {
    return jsonResponse({ error: '文章正文不能为空' }, 400);
  }

  const slug = normalizeSlug(typeof body.slug === 'string' && body.slug.trim() ? body.slug : title);
  const summary = typeof body.summary === 'string' ? body.summary : '';
  const category = typeof body.category === 'string' ? body.category : '未分类';
  const cover_image = typeof body.cover_image === 'string' ? body.cover_image : null;
  const status = body.status === 'published' ? 'published' : 'draft';
  const published_at = typeof body.published_at === 'string' && body.published_at.trim()
    ? body.published_at.trim()
    : null;
  const tags = Array.isArray(body.tags)
    ? body.tags.map(String)
    : typeof body.tags === 'string'
      ? body.tags.split(/[,，]/).map((t) => t.trim()).filter(Boolean)
      : [];

  try {
    const post = await createPost(DB, {
      slug,
      title,
      summary,
      content,
      cover_image,
      category,
      tags,
      status,
      published_at,
    });
    return jsonResponse({ post }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('UNIQUE') || message.includes('unique')) {
      return jsonResponse({ error: `Slug「${slug}」已存在，请更换一个唯一路径` }, 409);
    }
    return jsonResponse({ error: '创建文章失败: ' + message }, 500);
  }
};
