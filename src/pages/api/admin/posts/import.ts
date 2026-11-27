import type { APIRoute } from 'astro';
import { parseMarkdownWithFrontmatter } from '../../../../lib/frontmatter';

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as { raw?: unknown; filename?: unknown };
    const raw = typeof body.raw === 'string' ? body.raw : '';
    const filename = typeof body.filename === 'string' ? body.filename : '';

    if (!raw.trim()) {
      return new Response(JSON.stringify({ error: 'Markdown 文件内容为空' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    const parsed = parseMarkdownWithFrontmatter(raw, filename);
    return new Response(JSON.stringify({ parsed }), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  } catch {
    return new Response(JSON.stringify({ error: '解析 Markdown 文档失败' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
};
