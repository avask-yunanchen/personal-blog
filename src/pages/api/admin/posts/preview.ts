import type { APIRoute } from 'astro';
import { renderMarkdown } from '../../../../lib/markdown';

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as { content?: unknown };
    const content = typeof body.content === 'string' ? body.content : '';
    const { html, toc } = await renderMarkdown(content);
    return new Response(JSON.stringify({ html, toc }), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Markdown 预览渲染失败' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
};
