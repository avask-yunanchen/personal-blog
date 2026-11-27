import type { APIRoute } from 'astro';
import { searchPublishedPosts } from '../../lib/db';

export const GET: APIRoute = async ({ url, locals }) => {
  const q = (url.searchParams.get('q') || '').trim();
  if (!q) {
    return new Response(JSON.stringify({ results: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const { DB } = locals.runtime.env;
  const results = await searchPublishedPosts(DB, q, 20);
  return new Response(JSON.stringify({ results }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
};
